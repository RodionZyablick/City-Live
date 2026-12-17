import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { matchingPlaces, measurePath, traceWalk, walkTrack } from '../frontend/src/walk.js'

test('the walking marker follows distance along the path, including repeated junctions', () => {
  const track = walkTrack([
    [0, 0],
    [0, 1],
    [0, 1],
    [0, 4],
  ])
  assert.deepEqual(track.at(0), [0, 0])
  assert.deepEqual(track.at(0.5), [0, 2])
  assert.deepEqual(track.at(1), [0, 4])
  for (const tour of data('places').routes) {
    const line = walkTrack(tour.line)
    assert.deepEqual(line.at(0), tour.line[0])
    assert.deepEqual(line.at(1), tour.line.at(-1))
    assert.ok(line.at(0.73).every(Number.isFinite))
  }
})

const data = (name) =>
  JSON.parse(readFileSync(new URL('../content/poltava/' + name + '.json', import.meta.url)))
const city = data('city')
const district = data('ivanova-hora')

test('follow connected footways to the gate, stopping outside the house', () => {
  const { points, meters } = traceWalk(district, city.walk.segments)
  assert.equal(points.length, 11)
  assert.deepEqual(points[0], [34.569507, 49.581618])
  assert.deepEqual(points.at(-1), [34.567972, 49.581655])
  assert.ok(Math.abs(meters - 174.3) < 0.2)
  assert.ok(Math.abs(meters - measurePath([...points].reverse())) < 1e-8)
  assert.ok(points.every((p, i) => i === 0 || measurePath([points[i - 1], p]) > 1))
})

test('reject discontinuities, missing map features and invalid segment indices', () => {
  const ways = city.walk.segments
  assert.throws(() => traceWalk(district, [ways[0], ways.at(-1)]), /Disconnected/)
  for (const segment of [
    [0, 0, 1],
    [979340973, 0, 50],
    [101576227, 0, 1],
  ]) {
    assert.throws(() => traceWalk(district, [segment]), /Invalid footway/)
  }
  assert.throws(() => traceWalk(district, []), /Empty walk/)
})

test('match Ukrainian names, categories and favourites independently', () => {
  const saved = new Set(['estate'])
  const ids = (q, c) => matchingPlaces(city.locations, q, c, saved).map((p) => p.id)
  assert.deepEqual(ids('  КОТЛЯРЕВСЬКОГО ', ''), ['estate'])
  assert.deepEqual(ids('біла', 'saved'), [])
  assert.deepEqual(ids('', 'saved'), ['estate'])
  assert.deepEqual(ids('альтанка', 'Краєвиди'), ['altanka'])
  assert.deepEqual(ids('альтанка', 'Музеї'), [])
  assert.deepEqual(ids('волічка', ''), [])
})

test('every place, image and thumbnail has a usable local file and credit', () => {
  const inspect = (file) => {
    const bytes = readFileSync(
      new URL('../frontend/public/media/poltava/images/' + file, import.meta.url),
    )
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', file)
  }
  for (const photo of Object.values(city.photos)) {
    assert.match(photo.url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    assert.ok(photo.alt && photo.author && ['PDM', '3.0', '4.0'].includes(photo.license))
    inspect(photo.file)
  }
  for (const place of city.locations) {
    assert.ok(city.photos[place.photo] && place.id && place.name && place.category)
    inspect(place.thumbnail)
  }
})
