// The small photo walks only need a local street plan, no online tile service.
import { readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { buildRoute } from './city-routes.mjs'
import { contains } from '../frontend/src/atlas.js'
import { measurePath } from '../frontend/src/walk.js'
import cities from '../content/cities/guide.json' with { type: 'json' }

function convert({ id, tags, geometry }, city) {
  const { building, highway, leisure, landuse, natural, name } = tags
  let kind
  if (building) kind = 'building'
  else if (leisure === 'park' || landuse === 'grass') kind = 'park'
  else if (natural === 'water') kind = 'water'
  else if (['primary', 'secondary', 'tertiary', 'trunk'].includes(highway)) kind = 'artery'
  else if (['pedestrian', 'living_street'].includes(highway)) kind = 'walkway'
  else if (['residential', 'unclassified', 'service'].includes(highway)) kind = 'road'
  else if (['steps', 'footway', 'path'].includes(highway)) kind = 'path'
  if (!kind || geometry.length < 2) return

  const coordinates = geometry.map((p) => [+p.lon.toFixed(6), +p.lat.toFixed(6)])
  const polygon = ['building', 'park', 'water'].includes(kind)
  if (polygon && (coordinates.length < 4 || String(coordinates[0]) !== String(coordinates.at(-1))))
    return
  const properties = { kind }
  if (!polygon || kind === 'park') properties.name = name
  if (kind === 'building') {
    if (city.stops.some((s) => contains([coordinates], [s.lon, s.lat]))) properties.cultural = true
    const height = parseFloat(tags.height),
      levels = Number(tags['building:levels'])
    const estimate =
      levels > 0
        ? levels * 3.2 + 1.5
        : ['garage', 'garages', 'shed'].includes(building)
          ? 3.5
          : properties.cultural
            ? 18
            : 10
    properties.height = height > 0 && height <= 310 ? height : Math.min(estimate, 160)
    if (tags['addr:housenumber']) properties.number = tags['addr:housenumber']
  }
  if (!polygon) properties.width = { artery: 8, walkway: 5, road: 4, path: 1.5 }[kind]
  return {
    id,
    type: 'Feature',
    properties,
    geometry: polygon
      ? { type: 'Polygon', coordinates: [coordinates] }
      : { type: 'LineString', coordinates },
  }
}
for (const city of cities) {
  const cache = '.tools/qa/cities/osm-' + city.id + '.json'
  let data
  if (process.argv.includes('--cached')) data = JSON.parse(readFileSync(cache))
  else {
    const query = ['building', 'highway', 'leisure=park', 'landuse=grass', 'natural=water']
      .map((t) => 'way[' + t + '](' + city.bbox + ');')
      .join('')
    const res = await fetch('https://overpass.openstreetmap.fr/api/interpreter', {
      method: 'POST',
      headers: { 'User-Agent': 'CityLiveTravel/0.4 (https://github.com/RodionZyablick/City-Live)' },
      body: new URLSearchParams({ data: '[out:json][timeout:60];(' + query + ');out geom;' }),
      signal: AbortSignal.timeout(90000),
    })
    if (!res.ok) throw Error(city.id + ' ' + res.status)
    data = await res.json()
  }
  if (data.remark || data.elements.length < 100) throw Error('Incomplete map ' + city.id)
  const features = data.elements.map((w) => convert(w, city)).filter(Boolean)
  const route = buildRoute(data.elements, city.stops)
  console.log(city.id, Math.round(measurePath(route)), 'm', route.length, 'nodes')
  const raw = {
    type: 'FeatureCollection',
    route,
    copyright: data.osm3s.copyright,
    date: data.osm3s.timestamp_osm_base,
    features,
  }
  const file = gzipSync(JSON.stringify(raw), { level: 9 })
  writeFileSync('content/cities/' + city.id + '.geojson.gz', file)
  console.log(city.id, features.length, file.length)
}
