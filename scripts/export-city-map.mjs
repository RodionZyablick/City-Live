// Build the light city overview from OpenStreetMap: parks, woods, water and main streets.
// Usage: node scripts/export-city-map.mjs  (needs the network; writes content/poltava/city-map.json)
import { writeFileSync } from 'node:fs'

const bbox = [34.5, 49.555, 34.625, 49.645] // west, south, east, north
const [w, s, e, n] = bbox
const area = `${s},${w},${n},${e}`
const query = `[out:json][timeout:120];
(
  way["leisure"="park"](${area});
  relation["leisure"="park"](${area});
  way["landuse"="forest"](${area});
  way["natural"="wood"](${area});
  relation["natural"="wood"](${area});
  relation["landuse"="forest"](${area});
  way["natural"="water"](${area});
  relation["natural"="water"](${area});
  way["waterway"="river"](${area});
  way["highway"~"^(trunk|primary|secondary|tertiary)$"](${area});
);
out geom;`

const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
]

async function fetchOsm() {
  for (let attempt = 0; attempt < 12; attempt++) {
    const url = endpoints[attempt % endpoints.length]
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': 'citylive-map-export/0.1' },
        body: new URLSearchParams({ data: query }),
      })
      const text = await res.text()
      // A busy mirror may answer 200 with a partial result and a "remark"; never keep that.
      const data = res.ok && text.startsWith('{') ? JSON.parse(text) : null
      const parks = data?.elements.filter((el) => el.tags?.leisure === 'park').length
      if (data && !data.remark && parks > 10) return data
      console.warn(
        url,
        res.status,
        data ? `remark: ${data.remark}, parks: ${parks}` : text.slice(0, 80),
      )
    } catch (error) {
      console.warn(url, error.message)
    }
    await new Promise((r) => setTimeout(r, 15000))
  }
  throw Error('Overpass unavailable')
}

// Douglas–Peucker in local metres, then round to ~1 m.
const kx = 111320 * Math.cos((((s + n) / 2) * Math.PI) / 180)
const ky = 110540
function simplify(points, tolerance) {
  if (points.length < 3) return points
  const keep = new Uint8Array(points.length)
  keep[0] = keep[points.length - 1] = 1
  const stack = [[0, points.length - 1]]
  while (stack.length) {
    const [a, b] = stack.pop()
    const [ax, ay] = [points[a][0] * kx, points[a][1] * ky]
    const [bx, by] = [points[b][0] * kx, points[b][1] * ky]
    const len = Math.hypot(bx - ax, by - ay)
    let best = 0,
      index = -1
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [points[i][0] * kx, points[i][1] * ky]
      // A closed ring starts and ends on the same point: measure from that point instead.
      const d = len
        ? Math.abs((bx - ax) * (ay - py) - (ax - px) * (by - ay)) / len
        : Math.hypot(px - ax, py - ay)
      if (d > best) [best, index] = [d, i]
    }
    if (best > tolerance) {
      keep[index] = 1
      stack.push([a, index], [index, b])
    }
  }
  return points.filter((_, i) => keep[i]).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)])
}

const roadWidth = { trunk: 9, primary: 8, secondary: 6.5, tertiary: 5 }
function kindOf(tags) {
  if (tags.highway) return 'road'
  if (tags.waterway) return 'river'
  if (tags.natural === 'water') return 'water'
  if (tags.leisure === 'park') return 'park'
  return 'wood'
}

const areaOf = (ring) => {
  let sum = 0
  for (let i = 1; i < ring.length; i++)
    sum += ring[i - 1][0] * kx * (ring[i][1] * ky) - ring[i][0] * kx * (ring[i - 1][1] * ky)
  return Math.abs(sum / 2)
}

// Join the outer member ways of a multipolygon into closed rings.
function rings(members) {
  const parts = members
    .filter((m) => m.type === 'way' && m.role !== 'inner' && m.geometry)
    .map((m) => m.geometry.map((p) => [p.lon, p.lat]))
  const out = []
  while (parts.length) {
    let ring = parts.shift()
    let grown = true
    while (grown && (ring[0][0] !== ring.at(-1)[0] || ring[0][1] !== ring.at(-1)[1])) {
      grown = false
      for (let i = 0; i < parts.length; i++) {
        const p = parts[i]
        const end = ring.at(-1)
        if (p[0][0] === end[0] && p[0][1] === end[1]) ring = ring.concat(p.slice(1))
        else if (p.at(-1)[0] === end[0] && p.at(-1)[1] === end[1])
          ring = ring.concat(p.slice(0, -1).reverse())
        else continue
        parts.splice(i, 1)
        grown = true
        break
      }
    }
    if (ring.length > 3) out.push(ring)
  }
  return out
}

const osm = await fetchOsm()
const features = []
for (const el of osm.elements) {
  const kind = kindOf(el.tags || {})
  const line = kind === 'road' || kind === 'river'
  let shapes
  if (el.type === 'way') shapes = [el.geometry.map((p) => [p.lon, p.lat])]
  else shapes = rings(el.members || [])
  for (const raw of shapes) {
    if (!line && areaOf(raw) < 2500) continue // drop lawns smaller than 50 × 50 m
    const coords = simplify(raw, line ? 4 : 6)
    if (coords.length < (line ? 2 : 4)) continue
    const properties = { kind }
    if (kind === 'road') properties.width = roadWidth[el.tags.highway]
    if (kind === 'river') properties.width = 14
    if (el.tags?.name && (kind === 'park' || kind === 'river')) properties.name = el.tags.name
    features.push({
      type: 'Feature',
      id: el.id,
      properties,
      geometry: line
        ? { type: 'LineString', coordinates: coords }
        : { type: 'Polygon', coordinates: [coords] },
    })
  }
}
const order = ['wood', 'park', 'water', 'river', 'road']
features.sort((a, b) => order.indexOf(a.properties.kind) - order.indexOf(b.properties.kind))
const data = {
  type: 'FeatureCollection',
  bbox,
  source:
    '© OpenStreetMap contributors, ODbL 1.0. Exported ' + new Date().toISOString().slice(0, 10),
  features,
}
const json = JSON.stringify(data)
writeFileSync(new URL('../content/poltava/city-map.json', import.meta.url), json + '\n')
const counts = Object.fromEntries(
  order.map((k) => [k, features.filter((f) => f.properties.kind === k).length]),
)
console.log(counts, (json.length / 1024).toFixed(0) + ' KB')
