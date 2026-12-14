// Distances on this short, fixed walk are measured along the surveyed footways.
// Never bridge a missing junction with a straight line across private property.
export function measurePath(points) {
  const rad = Math.PI / 180
  let meters = 0
  for (let i = 1; i < points.length; i++) {
    const [lng, lat] = points[i - 1]
    const [x, y] = points[i]
    const dx = (x - lng) * Math.cos(((y + lat) * rad) / 2)
    meters += Math.hypot(dx, y - lat) * rad * 6371008.8
  }
  return meters
}

export function traceWalk(district, segments) {
  const paths = new Map(
    district.features
      .filter((f) => f.properties.kind === 'path' && f.geometry.type === 'LineString')
      .map((f) => [f.id, f.geometry.coordinates]),
  )
  const points = []
  for (const [way, first, last] of segments) {
    const path = paths.get(way)
    if (!path?.[first] || !path[last] || first === last) throw Error('Invalid footway ' + way)
    const end = points.at(-1)
    if (end && (end[0] !== path[first][0] || end[1] !== path[first][1]))
      throw Error('Disconnected footway ' + way)
    if (!end) points.push(path[first])
    const step = Math.sign(last - first)
    for (let i = first; i !== last; i += step) points.push(path[i + step])
  }
  if (points.length < 2) throw Error('Empty walk')
  const meters = measurePath(points)
  const extent = [0, 1].map((axis) => {
    const values = points.map((p) => p[axis])
    return [Math.min(...values), Math.max(...values)]
  })
  return { points, meters, center: extent.map(([a, b]) => (a + b) / 2) }
}

const normalize = (s) => s.toLocaleLowerCase('uk-UA').replace(/['’ʼ]/g, '').trim()
export function matchingPlaces(locations, search, category, saved) {
  const needle = normalize(search)
  return locations.filter((place) => {
    if (category === 'saved' ? !saved.has(place.id) : category && category !== place.category) return false
    return normalize(place.name + ' ' + place.category).includes(needle)
  })
}
