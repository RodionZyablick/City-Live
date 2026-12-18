import assert from 'node:assert/strict'
import test from 'node:test'
import guide from '../content/cities/guide.json' with { type: 'json' }
import { sub, cross, dot } from '../frontend/src/engine.js'
import { cities, cityPose } from '../frontend/src/monuments/viewer.js'
import { flights } from '../frontend/src/monuments/odesa.js'

// Check the actual sightline to each reward. A clickable overlay alone can
// pass a browser test even when a tree hides the item completely.
function blocked(mesh, end, stride, eye, point) {
  const dir = sub(point, eye)
  for (let i = 0; i < end; i += 3 * stride) {
    const vertex = (j) => mesh.subarray(i + stride * j, i + stride * j + 3)
    const a = vertex(0),
      ab = sub(vertex(1), a),
      ac = sub(vertex(2), a)
    const p = cross(dir, ac),
      det = dot(ab, p)
    if (Math.abs(det) < 1e-8) continue
    const delta = sub(eye, a),
      u = dot(delta, p) / det
    if (u < 0 || u > 1) continue
    const q = cross(delta, ab),
      v = dot(dir, q) / det
    if (v < 0 || u + v > 1) continue
    const t = dot(ac, q) / det
    if (t > 0.04 && t < 0.992) return true
  }
  return false
}
function overview() {
  return { yaw: 0, tilt: 0, zoom: 1, focus: 0, target: [0, 0, 0], distance: 1 }
}
for (const city of guide) {
  for (const [index, stop] of city.stops.entries()) {
    const model = cities[city.id][index]
    test(stop.name + ' fits the screen and has a clear guided view in both renderers', () => {
      const { stride, egg, details } = model
      assert.equal(details.length, 3)
      for (const lite of [true, false]) {
        const parts = [],
          motion = {},
          mesh = model.geometry(lite, parts, motion)
        const flying = motion.sample({ elapsed: 2.43, minutes: 842 })
        assert.equal(flying.length, mesh.length - motion.offset)
        assert.ok(flying.every(Number.isFinite))
        assert.notDeepEqual(flying, mesh.subarray(motion.offset))
        const nextMinute = motion.sample({ elapsed: 2.43, minutes: 843 })
        if (model.clock) assert.notDeepEqual(flying, nextMinute)
        assert.ok(mesh.every(Number.isFinite))
        assert.equal(mesh.length % (stride * 3), 0)
        const last = parts.at(-2)
        assert.equal(last.name, 'Hidden object')
        assert.ok(last.first * stride < mesh.length)
        const guided = cityPose(
          model,
          {
            ...overview(),
            target: egg.point,
            distance: 6.25,
            focus: 1,
            yaw: egg.yaw - model.yaw,
            tilt: egg.tilt - model.tilt,
          },
          390,
          844,
        )
        assert.equal(
          blocked(mesh, last.first * stride, stride, guided.eye, egg.point),
          false,
          'reward behind scenery',
        )
        for (const [w, h] of [
          [1120, 700],
          [390, 844],
          [740, 380],
        ]) {
          const view = cityPose(model, overview(), w, h)
          for (const [, point] of details) {
            const [x, y, z] = view.project(point)
            assert.ok(x > 0 && x < w && y > 0 && y < h && z > 0)
          }
          for (let i = 0; i < motion.offset; i += stride) {
            const [x, y, z] = view.project(mesh.subarray(i, i + 3))
            if (x < 0 || x > w || y < 0 || y > h || z < 1)
              assert.fail('model outside ' + w + '×' + h)
          }
        }
      }
    })
  }
}
test('each of the nine stops has a distinct model and collectible', () => {
  const models = Object.values(cities).flat()
  for (const key of [(m) => m.egg.id, (m) => m.egg.icon, (m) => m.build])
    assert.equal(new Set(models.map(key)).size, 9)
})
test('raised portcullises stay inside the gate church walls', () => {
  const model = cities.kyiv[0],
    motion = {}
  model.geometry(false, [], motion)
  const moving = motion.sample({ elapsed: 4 })
  for (let i = 0; i < moving.length; i += model.stride) {
    const y = moving[i + 1],
      z = moving[i + 2]
    if (y > 6.58 && y < 9.57) assert.ok(Math.abs(z) < 3.115, 'gate protrudes through the terrace')
  }
})
test('Potemkin stairs have 192 steps across ten flights', () => {
  assert.equal(flights.length, 10)
  assert.equal(
    flights.reduce((a, b) => a + b),
    192,
  )
})
