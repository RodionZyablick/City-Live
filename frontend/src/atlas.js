import { measurePath } from './walk.js'

export const kinds = {
  stop: 'Зупинка',
  building: 'Будинок',
  road: 'Вулиця',
  artery: 'Вулиця',
  walkway: 'Пішохідна вулиця',
  district: 'Район',
  park: 'Парк',
  square: 'Площа',
  plaza: 'Площа',
  grounds: 'Територія',
  monument: 'Пам’ятка',
  water: 'Водойма',
  wood: 'Ліс',
  path: 'Доріжка',
  lane: 'Проїзд',
  steps: 'Сходи',
}
export function address({ street, number }) {
  return street ? [street, number].filter(Boolean).join(', ') : ''
}
const normalize = (value) =>
  value
    .toLocaleLowerCase('uk-UA')
    .replace(/['’ʼ]/gu, '')
    .replace(/(^|\s)(вулиця|вул\.|вул)(?=\s|$)/gu, ' ')
    .replace(/[.,\s]+/gu, ' ')
    .trim()

export function contains(rings, [x, y]) {
  let inside = false
  for (const ring of rings) {
    let [x0, y0] = ring.at(-1)
    for (const [x1, y1] of ring) {
      if (y0 > y !== y1 > y && x < x0 + ((x1 - x0) * (y - y0)) / (y1 - y0)) inside = !inside
      x0 = x1
      y0 = y1
    }
  }
  return inside
}
export function scaleBar(meters, pixels) {
  const step = 10 ** Math.floor(Math.log10(meters))
  const size = step * (meters >= 5 * step ? 5 : meters >= 2 * step ? 2 : 1)
  return {
    pixels: (size / meters) * pixels,
    label: size >= 1000 ? size / 1000 + ' км' : size + ' м',
  }
}

export function pointsOf({ geometry: { type, coordinates } }) {
  if (type === 'Point') return [coordinates]
  return type === 'LineString' ? coordinates : coordinates[0]
}
export function extent(points) {
  let west = Infinity,
    south = Infinity,
    east = -Infinity,
    north = -Infinity
  for (const [x, y] of points) {
    west = Math.min(x, west)
    south = Math.min(y, south)
    east = Math.max(x, east)
    north = Math.max(y, north)
  }
  return [west, south, east, north]
}

export function anchor(feature) {
  const points = pointsOf(feature)
  if (feature.geometry.type === 'Point') return points[0]
  if (feature.geometry.type === 'LineString') {
    let left = measurePath(points) / 2
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i],
        len = measurePath([a, b])
      if (len && left <= len) return a.map((v, j) => v + ((b[j] - v) * left) / len)
      left -= len
    }
    return points[0]
  }
  const [x, y, u, v] = extent(points)
  return [(x + u) / 2, (y + v) / 2]
}

// A small grid keeps canvas drawing, hit testing and street labels local to the viewport.
export function buildAtlas(features) {
  const streets = new Map()
  const grid = new Map(),
    entries = new Map()
  function cells([w, s, e, n], visit) {
    for (let x = Math.floor(w * 200); x <= Math.floor(e * 200); x++)
      for (let y = Math.floor(s * 300); y <= Math.floor(n * 300); y++) visit(x * 100000 + y)
  }
  features.forEach((f, index) => {
    const p = f.properties
    const box = extent(pointsOf(f))
    cells(box, (key) => {
      if (!grid.has(key)) grid.set(key, [])
      grid.get(key).push({ index, box })
    })
    if (!kinds[p.kind] || (!p.name && !p.street)) return
    const title = address(p) || p.name
    const line = f.geometry.type === 'LineString'
    if (line && p.name) {
      if (!streets.has(p.name)) streets.set(p.name, [])
      streets.get(p.name).push(f)
    }
    const key = (line ? 'street' : p.kind) + ' ' + title
    const weight = line ? measurePath(pointsOf(f)) : 0
    if (entries.has(key) && entries.get(key).weight >= weight) return
    entries.set(key, { f, weight, terms: [title, p.name].filter(Boolean).map(normalize) })
  })
  return {
    features,
    segments(f) {
      return f.geometry.type === 'LineString' ? (streets.get(f.properties.name) ?? [f]) : [f]
    },
    visible(bounds) {
      const [w, s, e, n] = bounds
      const ids = new Set()
      cells(bounds, (key) => {
        for (const {
          index,
          box: [a, b, c, d],
        } of grid.get(key) || []) {
          if (c >= w && a <= e && d >= s && b <= n) ids.add(index)
        }
      })
      return Array.from(ids, (i) => features[i])
    },
    search(text) {
      const query = normalize(text)
      if (query.length < 2) return []
      const results = []
      for (const { terms, f } of entries.values()) {
        const score = Math.min(
          ...terms.map((t) =>
            t === query ? 0 : t.startsWith(query) ? 1 : t.includes(query) ? 2 : 3,
          ),
        )
        if (score < 3) results.push({ f, score })
      }
      return results
        .sort((a, b) => a.score - b.score)
        .slice(0, 8)
        .map((r) => r.f)
    },
  }
}
