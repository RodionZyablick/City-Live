import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import cities from '../content/cities/guide.json' with { type: 'json' }
import { measurePath } from '../frontend/src/walk.js'
import { buildRoute } from '../scripts/city-routes.mjs'

for (const city of cities) {
  test(city.id + ' has attributed photos and a continuous walk near each stop', () => {
    const [south, west, north, east] = city.bbox.split(',').map(Number)
    const { features, route } = JSON.parse(
      gunzipSync(readFileSync('content/cities/' + city.id + '.geojson.gz')),
    )
    const edges = new Set()
    for (const { geometry, properties } of features) {
      if (properties.kind === 'building')
        assert.ok(properties.height > 0 && properties.height < 320)
      if (geometry.type !== 'LineString') continue
      const points = geometry.coordinates
      for (let i = 1; i < points.length; i++) edges.add(points[i - 1] + '|' + points[i])
    }
    assert.ok(measurePath(route) > 500)
    for (let i = 1; i < route.length; i++) {
      const a = route[i - 1],
        b = route[i]
      assert.ok(edges.has(a + '|' + b) || edges.has(b + '|' + a), 'route leaves the street graph')
    }
    assert.equal(city.stops.length, 3)
    for (const { lon, lat, photo, source } of city.stops) {
      assert.ok(lon >= west && lon <= east && lat >= south && lat <= north)
      assert.ok(route.some((p) => measurePath([p, [lon, lat]]) < 115))
      assert.ok(photo.author && photo.license)
      for (const url of [photo.licenseUrl, photo.url, source])
        assert.equal(new URL(url).protocol, 'https:')
      for (const file of [photo.local, photo.thumbnail]) {
        assert.equal(
          readFileSync('frontend/public/media/cities/' + file).toString('ascii', 8, 12),
          'WEBP',
        )
      }
    }
  })
}
test('walks avoid private shortcuts and do not join grade-separated crossings', () => {
  const way = (nodes, coords, access) => ({
    nodes,
    tags: { highway: 'footway', access },
    geometry: coords.map(([lon, lat]) => ({ lon, lat })),
  })
  const a = [30, 50],
    b = [30.001, 50.001],
    c = [30.002, 50],
    p = [30.001, 50]
  const ways = [
    way([1, 2, 3], [a, b, c]),
    way([1, 3], [a, c], 'private'),
    way([1, 4], [a, p]),
    way([5, 3], [p, c]),
  ]
  assert.deepEqual(
    buildRoute(ways, [
      { lon: a[0], lat: a[1] },
      { lon: c[0], lat: c[1] },
    ]),
    [a, b, c],
  )
})
