import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCanvas } from '@napi-rs/canvas'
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

test('the daylight source has no visible disc or concentrated white flare', (t) => {
  withCanvas(t)
  for (const [w, h] of [
    [390, 844],
    [1120, 700],
  ]) {
    const canvas = createCanvas(w, h)
    canvas.style = {}
    canvas.dataset = {}
    const draw = panorama(canvas, { matches: true })
    for (const time of [0, 1, 2]) {
      const [x, y] = draw('poltava', time, w, h, 0)
      const u = Math.round(((x - 0.5) / 1.07 + 0.5) * w)
      const v = Math.round(((y - 0.5) / 1.07 + 0.5) * h)
      const pixel = canvas.getContext('2d').getImageData(u, v, 1, 1).data
      assert.ok(Math.max(...pixel.slice(0, 3)) < 248, 'overexposed light source ' + pixel.join(','))
    }
  }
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
