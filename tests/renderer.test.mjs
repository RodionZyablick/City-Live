import assert from 'node:assert/strict'
import { afterEach, beforeEach, test } from 'node:test'
import { lights, renderer } from '../frontend/src/engine.js'

const view = {
  sunDisk: [0, 0],
  eye: [0, 5, 20],
  front: [0, 0, 1],
  right: [1, 0, 0],
  up: [0, 1, 0],
  shift: [0, 0],
  w: 800,
  h: 600,
  f: 700,
}
const triangle = [0, 0, 0, 0, 1, 0, 1, 1, 1, 1, 1]
const model = {
  scanGroup: 'city',
  isCity: true,
  geometry: () => Float32Array.from({ length: 66 }, (_, i) => triangle[i % 11] + (i % 11 ? 0 : i)),
}

// Only the calls that affect the control flow need real answers.
function fakeContext(state) {
  const names = { FRAMEBUFFER_COMPLETE: 1 }
  let next = 2
  return new Proxy(
    {},
    {
      get(_, key) {
        if (/^[A-Z][A-Z0-9_]+$/.test(key)) return (names[key] ??= next++)
        return (...args) => {
          state.calls.push(key)
          if (key === 'isContextLost') return state.lost
          if (key === 'getExtension')
            return state.parallel && args[0] === 'KHR_parallel_shader_compile'
              ? { COMPLETION_STATUS_KHR: 'completion' }
              : null
          if (key === 'getProgramParameter') {
            if (args[1] === 'completion') return state.linked
            state.statusReads++
            return !state.lost
          }
          if (key === 'getShaderParameter') return !state.lost
          if (key === 'checkFramebufferStatus') return names.FRAMEBUFFER_COMPLETE
          if (key === 'getParameter') return 4096
          if (key === 'linkProgram' && state.loseOnLink) state.lost = true
          if (key.startsWith('create')) return state.lost ? null : {}
          return key === 'getAttribLocation' ? 0 : undefined
        }
      },
    },
  )
}
function setup(options) {
  const state = { calls: [], statusReads: 0, linked: true, lost: false, replaced: 0, ...options }
  const gl = fakeContext(state)
  const listeners = {}
  const canvas = {
    width: 800,
    height: 600,
    clientWidth: 800,
    getContext: () => gl,
    addEventListener: (name, fn) => (listeners[name] = fn),
    removeEventListener() {},
    cloneNode: () => canvas,
    replaceWith: () => state.replaced++,
  }
  const sky = { dataset: { revision: '1' } }
  const render = renderer(
    canvas,
    () => {},
    () => {},
    {},
    sky,
  )
  return { state, listeners, render, draw: () => render.draw(view, lights[1], model) }
}

const { document: savedDocument, Image: savedImage } = globalThis
beforeEach(() => {
  globalThis.document = {
    createElement: () => ({ getContext: () => ({ drawImage() {} }) }),
  }
  globalThis.Image = class {
    decode() {
      return new Promise(() => {})
    }
  }
})
afterEach(() => {
  globalThis.document = savedDocument
  globalThis.Image = savedImage
})

test('keeps WebGL when the context is lost while a scene is being built', () => {
  const { state, listeners, draw } = setup({ loseOnLink: true })
  assert.equal(draw(), false)
  assert.equal(state.replaced, 0)

  listeners.webglcontextlost({ preventDefault() {} })
  state.lost = state.loseOnLink = false
  assert.equal(draw(), true)
  assert.ok(state.calls.includes('drawElements'))
})

test('waits for a background shader build without blocking on its status', () => {
  const { state, draw } = setup({ parallel: true, linked: false })
  assert.equal(draw(), false)
  assert.equal(draw(), false)
  assert.equal(state.calls.filter((name) => name === 'linkProgram').length, 1)
  assert.equal(state.statusReads, 0)
  assert.ok(!state.calls.includes('drawElements'))

  state.linked = true
  assert.equal(draw(), true)
  assert.ok(state.calls.includes('drawElements'))
})

test('builds a scene program ahead of time and reuses it for the first frame', () => {
  const { state, render, draw } = setup({ parallel: true })
  render.warm(model)
  assert.equal(draw(), true)
  assert.equal(state.calls.filter((name) => name === 'linkProgram').length, 1)
})
