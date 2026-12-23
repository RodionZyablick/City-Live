import assert from 'node:assert/strict'
import test from 'node:test'
import { gazeboGeometry, pose } from '../frontend/src/engine.js'
import { estateModel, estatePose } from '../frontend/src/estate.js'
import { halushkaModel, halushkaPose } from '../frontend/src/halushka.js'
import { architecturePose, museumModel, columnModel } from '../frontend/src/architecture.js'
import { cities, cityPose } from '../frontend/src/monuments/viewer.js'
import { composeCamera, silhouette } from '../frontend/src/framing.js'

const rest = { zoom: 1, tilt: 0, yaw: 0, target: [0, 0, 0], distance: 1, focus: 0 }
const overview = { t: 0, point: [0, 0, 0], angle: 0 }
const poltava = [
  [{ geometry: gazeboGeometry, stride: 11 }, pose, 0.69],
  [estateModel, estatePose, 1],
  [halushkaModel, halushkaPose, 1],
  [museumModel, architecturePose(museumModel), 1],
  [columnModel, architecturePose(columnModel), 1],
]
const scenes = poltava.map(([model, fn, t]) => [model, (w, h) => fn(t, rest, overview, w, h, true)])
for (const model of Object.values(cities).flat())
  scenes.push([model, (w, h) => cityPose(model, rest, w, h, true)])

for (const [w, h, area] of [
  [320, 480, { left: 13, right: 307, top: 132, bottom: 354 }],
  [568, 320, { left: 184, right: 503, top: 62, bottom: 261 }],
  [768, 1024, { left: 30, right: 738, top: 199, bottom: 882 }],
]) {
  test('fits the initial view of all landmarks between controls at ' + w + '×' + h, () => {
    for (const [model, camera] of scenes) {
      const motion = {}
      const mesh = model.geometry(true, [], motion)
      const measure = (view) => silhouette(view, mesh, model.stride, motion.offset)
      const box = measure(camera(390, 844))
      const view = camera(w, h)
      composeCamera(view, box, area)
      const actual = measure(view)
      const centerX = w / 2 + view.shift[0] + actual.x * view.f
      const centerY = h / 2 + view.shift[1] + actual.y * view.f
      assert.ok(Math.abs(centerX - (area.left + area.right) / 2) < 0.01)
      assert.ok(Math.abs(centerY - (area.top + area.bottom) / 2) < 0.01)
      assert.ok(actual.width * view.f <= area.right - area.left + 0.01)
      assert.ok(actual.height * view.f <= area.bottom - area.top + 0.01)
    }
  })
}
test('keeps markers on the 3D mesh after refitting the camera', () => {
  const view = cityPose(cities.kyiv[1], rest, 320, 480, true)
  const point = cities.kyiv[1].details[0][1]
  const [x, y] = view.project(point)
  const area = { left: 10, right: 310, top: 130, bottom: 350 }
  const f = view.f
  composeCamera(view, { width: 1, height: 1, x: 0, y: 0 }, area)
  const [u, v] = view.project(point)
  assert.ok(Math.abs(((x - 160) * 220) / f - (u - 160)) < 0.001)
  assert.ok(Math.abs(((y - 240 - 480 * 0.008) * 220) / f - (v - 240)) < 0.001)
})
