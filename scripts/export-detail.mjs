// Rebuild the offline district detail from OpenStreetMap via Overpass.
// Run from the project root. --cached reuses the three original JSON responses.
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const area = '49.555,34.5,49.645,34.625'
const centre = '49.566,34.539,49.600,34.587'
const north = '49.609,34.535,49.636,34.565'
const query = {
  streets: `way["highway"~"^(trunk|primary|secondary|tertiary|residential|living_street|pedestrian|unclassified|trunk_link|primary_link|secondary_link|tertiary_link)$"](${area});
    way["railway"="rail"](${area});node["place"~"^(neighbourhood|suburb|quarter)$"](${area});`,
  core: [centre, north]
    .map(
      (b) => `
    way["building"](${b});
    way["highway"~"^(service|steps|footway|path|track|cycleway)$"](${b});
    way["leisure"~"^(playground|pitch|garden|park|square)$"](${b});
    way["landuse"~"^(grass|recreation_ground|village_green|meadow|cemetery|orchard|flowerbed|forest)$"](${b});
    way["natural"~"^(water|wood|scrub|tree_row)$"](${b});
    node["highway"="bus_stop"](${b});node["natural"="tree"](${b});
    way["place"="square"](${b});node["place"="square"](${b});`,
    )
    .join(''),
  context: `relation(id:1594030,2175935);way(id:162133047,129018664,122743523);
    node(id:1260592834,2371940502);node[highway=bus_stop](${area});
    way[area=yes][highway](${centre});relation[building](${centre});`,
}
const cache = '.tools/qa/'
await mkdir(cache, { recursive: true })
async function obtain(key) {
  const path = cache + key + '.json'
  let raw
  if (process.argv.includes('--cached')) raw = await readFile(path, 'utf8')
  else {
    const res = await fetch('https://overpass.openstreetmap.fr/api/interpreter', {
      method: 'POST',
      headers: { 'User-Agent': 'CityLive-Poltava/0.2 (local neighbourhood map)' },
      body: new URLSearchParams({ data: '[out:json][timeout:90];(' + query[key] + ');out geom;' }),
      signal: AbortSignal.timeout(110000),
    })
    if (!res.ok) throw Error(key + ' HTTP ' + res.status)
    raw = await res.text()
  }
  const data = JSON.parse(raw)
  if (data.remark || data.elements.length < 100) throw Error(data.remark || 'Incomplete ' + key)
  if (!process.argv.includes('--cached')) await writeFile(path, raw)
  return data
}

const roadWidth = {
  trunk: 9,
  primary: 8,
  secondary: 6.5,
  tertiary: 5,
  residential: 5,
  unclassified: 4.5,
  living_street: 3.5,
  pedestrian: 5,
  service: 3.3,
  track: 2.7,
  steps: 1.7,
  footway: 1.7,
  path: 1.2,
  cycleway: 2,
}
const kinds = {
  trunk: 'artery',
  primary: 'artery',
  secondary: 'artery',
  tertiary: 'road',
  residential: 'road',
  unclassified: 'road',
  living_street: 'road',
  pedestrian: 'walkway',
  steps: 'steps',
  service: 'lane',
  track: 'lane',
}
const point = ({ lon, lat }) => [+lon.toFixed(6), +lat.toFixed(6)]
const same = (a, b) => a[0] === b[0] && a[1] === b[1]
const closed = (r) => r.length >= 4 && same(r[0], r.at(-1))
function rings(members) {
  const ways = members.filter((m) => m.geometry?.length > 1).map((m) => m.geometry.map(point))
  const result = []
  while (ways.length) {
    const r = ways.pop()
    while (!closed(r)) {
      const end = r.at(-1)
      const i = ways.findIndex((p) => same(p[0], end) || same(p.at(-1), end))
      if (i < 0) break
      const [next] = ways.splice(i, 1)
      if (!same(next[0], end)) next.reverse()
      r.push(...next.slice(1))
    }
    if (closed(r)) result.push(r)
  }
  return result
}
function polygon(el) {
  if (el.type === 'way') {
    const ring = el.geometry.map(point)
    if (closed(ring)) return [ring]
    return
  }
  const outer = rings(el.members.filter((m) => m.role !== 'inner'))
  if (outer.length === 1) return [...outer, ...rings(el.members.filter((m) => m.role === 'inner'))]
}

function feature(el) {
  const t = el.tags
  const name = t['name:uk'] || t.name
  const p = {}
  let geometry
  if (el.type === 'node') {
    p.kind = t.highway
      ? 'stop'
      : t.natural === 'tree'
        ? 'tree'
        : t.place === 'square'
          ? 'plaza'
          : t.place
            ? 'district'
            : 'monument'
    if (name) p.name = name
    geometry = { type: 'Point', coordinates: point(el) }
  } else if (t.railway || t.natural === 'tree_row' || (t.highway && t.area !== 'yes')) {
    const road = t.highway?.replace('_link', '')
    p.kind = t.railway ? 'rail' : t.natural === 'tree_row' ? 'trees' : kinds[road] || 'path'
    if (name && t.highway) p.name = name
    if (t.highway)
      p.width = Math.min(26, Math.max(0.65, Number.parseFloat(t.width) || roadWidth[road] || 2))
    geometry = { type: 'LineString', coordinates: el.geometry.map(point) }
  } else {
    if (el.id === 1594030 || el.id === 2175935) return // separate church and belfry, park already in overview
    const coordinates = polygon(el)
    if (!coordinates) return
    geometry = { type: 'Polygon', coordinates }
    if (t.building) {
      p.kind = 'building'
      const height = Number.parseFloat(t.height)
      const levels = Number.parseFloat(t['building:levels'])
      p.height = Math.min(
        95,
        Math.max(1, height || levels * 3.1 || (t.building === 'garage' ? 2.6 : 5)),
      )
      p.basis = height ? 'height' : levels ? 'levels' : 'estimate'
      if (t['addr:housenumber']) p.number = t['addr:housenumber']
      if (t['addr:street']) p.street = t['addr:street']
      if (
        t.tourism ||
        t.amenity === 'place_of_worship' ||
        t.historic ||
        t.amenity === 'theatre' ||
        t.amenity === 'arts_centre'
      )
        p.cultural = true
      if (name && p.cultural) p.name = name
      if (el.id === 114182804) Object.assign(p, { name: 'Свято-Успенський собор', cultural: true })
      if (el.id === 114182801)
        Object.assign(p, { name: 'Дзвіниця Успенського собору', cultural: true })
    } else {
      p.kind =
        t.highway || t.place === 'square'
          ? 'square'
          : t.natural === 'water'
            ? 'water'
            : t.landuse === 'forest' || t.natural === 'wood'
              ? 'wood'
              : t.leisure === 'park'
                ? 'park'
                : t.leisure === 'pitch' || t.leisure === 'playground'
                  ? 'pitch'
                  : t.tourism === 'museum' || t.amenity === 'monastery'
                    ? 'grounds'
                    : t.landuse === 'flowerbed'
                      ? 'garden'
                      : 'grass'
      if (name) p.name = name
    }
  }
  if (el.type === 'relation') p.relation = true
  return { type: 'Feature', id: el.id, properties: p, geometry }
}

const items = new Map()
const dates = []
for (const key of Object.keys(query)) {
  const data = await obtain(key)
  dates.push(data.osm3s.timestamp_osm_base)
  for (const el of data.elements) items.set(el.type + '/' + el.id, el)
}
const features = []
const counts = {}
for (const el of items.values()) {
  const f = feature(el)
  if (!f) continue
  features.push(f)
  const kind = f.properties.kind
  counts[kind] = (counts[kind] || 0) + 1
}
if (!(counts.building > 8000 && counts.road > 1000 && counts.stop > 200 && counts.path > 1000))
  throw Error('Missing map features')
const atlas = {
  type: 'FeatureCollection',
  source: '© OpenStreetMap contributors · ODbL 1.0',
  dates,
  features,
}
const packed = gzipSync(JSON.stringify(atlas), { level: 9 })
await writeFile('content/poltava/detail.geojson.gz', packed)
console.log(counts, features.length, 'features,', packed.length, 'bytes')
