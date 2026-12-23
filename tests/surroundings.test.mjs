import assert from 'node:assert/strict'
import test from 'node:test'
import { colonnade, gazeboGeometry } from '../frontend/src/engine.js'
import { stride } from '../frontend/src/mesh.js'

for (const lite of [true, false]) {
  test(
    'the ' + (lite ? 'lightweight' : 'full') + ' terrace has two working lamps and a clear entry',
    () => {
      const parts = [],
        motion = {}
      const scene = gazeboGeometry(lite, parts, motion)
      const start = parts.find((p) => p.name === 'Street details').first
      assert.equal(start * 10, colonnade(lite).length)
      assert.equal(motion.lamps.length, 6)
      const finishes = new Set()
      for (let i = start * stride; i < scene.length; i += stride) {
        const [x, y, z] = scene.subarray(i, i + 3)
        const material = scene[i + 10]
        finishes.add(material)
        if (z > 5.5 && y > -1.31) assert.ok(Math.abs(x) > 1, 'blocked terrace entry')
        if (material === 26) {
          const lamp = x < 0 ? 0 : 3
          const [a, b, c] = motion.lamps.subarray(lamp, lamp + 3)
          assert.ok(Math.hypot(x - a, y - b, z - c) < 0.5, 'light lies outside its lantern')
        }
      }
      for (const id of [20, 21, 22, 23, 24, 26]) assert.ok(finishes.has(id))
    },
  )
}
