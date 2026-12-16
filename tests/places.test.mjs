import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'

const read = (name) =>
  JSON.parse(readFileSync(new URL('../content/poltava/' + name + '.json', import.meta.url)))
const data = read('places')
const city = read('city')
const assets = readFileSync(new URL('../docs/ASSETS.md', import.meta.url), 'utf8')
const licenses = ['CC BY-SA 4.0', 'CC BY-SA 3.0', 'CC BY-SA 2.0', 'Public domain']

test('every place and trip has a unique id, a sourced text and a licensed photo', () => {
  const ids = new Set(city.locations.map((p) => p.id))
  for (const place of [...data.places, ...data.trips]) {
    assert.ok(!ids.has(place.id), 'duplicate id ' + place.id)
    ids.add(place.id)
    assert.ok(place.name && place.category && place.copy.length > 80, place.id)
    assert.ok(place.sources.length > 0, place.id)
    for (const url of place.sources) assert.match(url, /^https:\/\/uk\.wikipedia\.org\/wiki\//)
    const { photo } = place
    assert.match(photo.url, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/)
    assert.ok(
      licenses.includes(photo.license) && photo.licenseUrl && photo.author && photo.alt,
      place.id,
    )
    for (const file of [photo.local, photo.thumbnail]) {
      const bytes = readFileSync(
        new URL('../frontend/public/media/poltava/images/' + file, import.meta.url),
      )
      assert.equal(bytes.toString('ascii', 8, 12), 'WEBP', file)
    }
    assert.ok(assets.includes('`' + photo.local + '`'), 'credit missing for ' + photo.local)
  }
})

test('city places lie inside Poltava and keep to a known time of day', () => {
  for (const place of data.places) {
    assert.ok(
      place.lat > 49.55 && place.lat < 49.65 && place.lon > 34.5 && place.lon < 34.6,
      place.id,
    )
    assert.ok(data.slots[place.slot], place.id)
  }
})

test('routes visit known places and their length is the sum of the walked legs', () => {
  const known = new Set([...data.places.map((p) => p.id), ...Object.keys(data.known)])
  for (const route of data.routes) {
    assert.ok(
      route.stops.every((id) => known.has(id)),
      route.id,
    )
    assert.equal(route.legs.length, route.stops.length - 1, route.id)
    assert.ok(
      route.legs.every((m) => m > 50),
      route.id,
    )
    assert.equal(
      route.meters,
      route.legs.reduce((a, b) => a + b, 0),
      route.id,
    )
    assert.ok(data.slots[route.slot], route.id)
  }
  for (const id of Object.keys(data.known))
    assert.ok(
      city.locations.some((p) => p.id === id),
      id,
    )
})
