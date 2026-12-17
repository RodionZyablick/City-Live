import { test } from 'node:test'
import assert from 'node:assert/strict'
import { architecturePose, museumModel, columnModel } from '../frontend/src/architecture.js'
import guide from '../content/poltava/places.json' with { type: 'json' }
import photos from '../content/poltava/detail-photos.json' with { type: 'json' }
import { matchingPlaces, nearestPlaces, accuracyRing } from '../frontend/src/walk.js'

for (const [id, model] of [
  ['krychevsky', museumModel],
  ['glory', columnModel],
]) {
  test(id + ' has solid meshes and three reachable detail views', () => {
    const { details } = guide.places.find((p) => p.id === id)
    assert.equal(details.length, 3)
    for (const lite of [true, false]) {
      const groups = []
      const data = model.geometry(lite, groups)
      assert.ok(data.length > 0 && data.length % (model.stride * 6) === 0)
      assert.ok(data.every(Number.isFinite))
      assert.ok(groups.length >= 4)
    }
    for (const [w, h] of [
      [320, 568],
      [390, 844],
      [1440, 900],
    ]) {
      const view = architecturePose(model)(
        1,
        { yaw: 0, tilt: 0, zoom: 1 },
        { t: 0, angle: 0, point: [0, 0, 0] },
        w,
        h,
        false,
      )
      for (const detail of details) {
        const [x, y, z] = view.project(detail.point)
        assert.ok(x > 18 && x < w - 18 && y > 60 && y < h - 68 && z > 0, detail.title)
        assert.ok(photos[detail.photo]?.licenseUrl)
      }
    }
  })
}
test('all five universities and six parks can be found and mapped', () => {
  const find = (q, c = '') => matchingPlaces(guide.places, q, c, new Set())
  assert.equal(find('', 'Університети').length, 5)
  assert.equal(find('', 'Парки й природа').length, 6)
  assert.equal(find('пует')[0].id, 'puet')
  assert.equal(find('Коваля')[0].id, 'puet')
  assert.equal(find('pnpu')[0].id, 'pnpu')
})
test('nearby places use straight-line distances, accuracy is in metres', () => {
  const origin = [34.542811, 49.594988]
  const nearby = nearestPlaces(guide.places, origin)
  assert.equal(nearby.length, 5)
  assert.equal(nearby[0].place.id, 'puet')
  assert.equal(nearby[0].meters, 0)
  assert.ok(nearby.every((item, i) => !i || item.meters >= nearby[i - 1].meters))
  const ring = accuracyRing(origin, 55)
  assert.ok(ring.length >= 24)
  for (const [lon, lat] of ring) {
    const [p] = nearestPlaces([{ lon, lat }], origin)
    assert.ok(Math.abs(p.meters - 55) < 0.01)
  }
})
