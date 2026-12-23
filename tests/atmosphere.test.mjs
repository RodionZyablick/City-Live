import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
import { park } from '../frontend/src/atmosphere.js'
import { lights } from '../frontend/src/engine.js'
import { panorama } from '../frontend/src/panorama.js'

function withCanvas(t) {
  const globals = { document: globalThis.document, devicePixelRatio: globalThis.devicePixelRatio }
  globalThis.document = { createElement: () => createCanvas(1, 1) }
  globalThis.devicePixelRatio = 1
  t.after(() => {
    for (const [key, value] of Object.entries(globals)) {
      if (value === undefined) delete globalThis[key]
      else globalThis[key] = value
    }
  })
}

test('the waterfront stays finite past the edges of the parallax crop', (t) => {
  withCanvas(t)
  const g = createCanvas(390, 844).getContext('2d')
  let count = 0
  g.drawImage = (_, ...rect) => {
    count++
    assert.ok(rect.every(Number.isFinite), rect.join(','))
  }
  park(g, 390, 844, 'odesa', 2, 464, 0.78, 19)
  assert.ok(count > 0)
})

test('the sky and the key light agree on the direction of dawn and sunset', (t) => {
  withCanvas(t)
  const canvas = createCanvas(320, 568)
  canvas.dataset = {}
  canvas.style = {}
  const draw = panorama(canvas, { matches: true })
  for (const time of [0, 1, 2, 3]) {
    const [x, y] = draw('poltava', time, 320, 568, 0)
    assert.ok(y > 0 && y < 0.5)
    assert.equal(Math.sign(x - 0.5), Math.sign(lights[time].sun[0]))
    assert.deepEqual(draw('poltava', time, 320, 568, 1), [x, y])
  }
})
