import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { buildAtlas, contains, scaleBar } from '../frontend/src/atlas.js'
import guide from '../content/poltava/places.json' with { type: 'json' }

const data = JSON.parse(gunzipSync(readFileSync('content/poltava/detail.geojson.gz')))
const atlas = buildAtlas(data.features)
test('university, museum and garden pins stay within surveyed footprints', () => {
  for (const id of [
    'nupp',
    'pnpu',
    'puet',
    'pdau',
    'pdmu',
    'aviation',
    'literature',
    'birch',
    'shevchenko',
  ]) {
    const place = guide.places.find((p) => p.id === id)
    const f = data.features.find((f) => 'way/' + f.id === place.osm)
    assert.equal(f.geometry.type, 'Polygon')
    assert.ok(contains(f.geometry.coordinates, [place.lon, place.lat]), id)
  }
})
test('offline map includes buildings, paths, transport, searchable Ukrainian addresses', () => {
  for (const [kind, min] of [
    ['building', 8000],
    ['path', 1500],
    ['stop', 200],
  ]) {
    assert.ok(data.features.filter((f) => f.properties.kind === kind).length >= min)
  }
  assert.equal(atlas.search('Соборності, 10')[0].id, 233093022)
  assert.equal(atlas.search('вул. соборності 10')[0].id, 233093022)
  assert.ok(atlas.search('корпусний').some((f) => f.properties.kind === 'stop'))
  assert.equal(atlas.search('   ').length, 0)
  assert.equal(atlas.search('Соборності').filter((f) => f.geometry.type === 'LineString').length, 1)
  const street = atlas.search('Соборності').find((f) => f.geometry.type === 'LineString')
  const parts = atlas.segments(street)
  assert.ok(parts.length > 5)
  assert.ok(
    parts.every(
      (f) => f.geometry.type === 'LineString' && f.properties.name === street.properties.name,
    ),
  )
})
test('church markers are inside the corresponding footprints and the guide has working OSM IDs', () => {
  for (const p of guide.places) assert.match(p.osm, /^(way|relation|node)\/\d+$/)
  for (const [id, osm] of [
    ['spaska', 233093022],
    ['uspensky', 114182804],
  ]) {
    const place = guide.places.find((p) => p.id === id)
    const nearby = atlas.visible([
      place.lon - 0.0001,
      place.lat - 0.0001,
      place.lon + 0.0001,
      place.lat + 0.0001,
    ])
    const church = nearby.find((f) => f.id === osm)
    assert.ok(contains(church.geometry.coordinates, [place.lon, place.lat]))
  }
  const court = [
    [
      [0, 0],
      [0, 3],
      [3, 3],
      [3, 0],
      [0, 0],
    ],
    [
      [1, 1],
      [1, 2],
      [2, 2],
      [2, 1],
      [1, 1],
    ],
  ]
  assert.ok(contains(court, [0.5, 0.5]))
  assert.ok(!contains(court, [1.5, 1.5]))
})
test('a rounded scale fits the measured line at city and street zoom', () => {
  assert.deepEqual(scaleBar(147, 100), { pixels: (100 / 147) * 100, label: '100 м' })
  assert.deepEqual(scaleBar(3300, 84), { pixels: (2000 / 3300) * 84, label: '2 км' })
})
