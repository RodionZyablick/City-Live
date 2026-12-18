import { measurePath } from '../frontend/src/walk.js'

// Only use real shared OSM node ids. A bridge passing over a street is not a junction.
export function buildRoute(ways, stops) {
  const nodes = new Map()
  const weights = {
    footway: 1,
    pedestrian: 1,
    steps: 1.1,
    path: 1.15,
    living_street: 1.2,
    residential: 1.55,
    service: 1.8,
    unclassified: 1.7,
  }
  for (const { tags, geometry, nodes: ids } of ways) {
    const cost = weights[tags.highway]
    if (
      !cost ||
      ['no', 'private', 'customers'].includes(tags.foot ?? tags.access) ||
      tags.area === 'yes' ||
      tags.indoor === 'yes' ||
      tags.sidewalk === 'no'
    )
      continue
    let last
    geometry.forEach(({ lon, lat }, i) => {
      if (!nodes.has(ids[i]))
        nodes.set(ids[i], { point: [+lon.toFixed(6), +lat.toFixed(6)], edges: [] })
      const node = nodes.get(ids[i])
      if (last) {
        const weight = cost * measurePath([last.point, node.point])
        last.edges.push([node, weight])
        node.edges.push([last, weight])
      }
      last = node
    })
  }
  // Pick each stop on the main connected network, never on a detached plaza island.
  let main = []
  for (const start of nodes.values()) {
    if (start.seen) continue
    const connected = [start]
    start.seen = true
    for (const node of connected)
      for (const [next] of node.edges)
        if (!next.seen) {
          next.seen = true
          connected.push(next)
        }
    if (connected.length > main.length) main = connected
  }
  const via = stops.map(({ lon, lat, name }) => {
    const distance = (n) => measurePath([n.point, [lon, lat]])
    const best = main.reduce((a, b) => (distance(a) < distance(b) ? a : b))
    if (distance(best) > 115) throw Error('No path near ' + name)
    return best
  })
  const points = [via[0].point]
  for (let i = 1; i < via.length; i++) {
    const goal = via[i],
      start = via[i - 1]
    const queue = new Set([start]),
      dist = new Map([[start, 0]]),
      previous = new Map()
    while (queue.size) {
      let node
      for (const item of queue) if (!node || dist.get(item) < dist.get(node)) node = item
      if (node === goal) break
      queue.delete(node)
      for (const [next, cost] of node.edges) {
        const d = dist.get(node) + cost
        if (d >= (dist.get(next) ?? Infinity)) continue
        previous.set(next, node)
        dist.set(next, d)
        queue.add(next)
      }
    }
    const leg = []
    for (let n = goal; n !== start; n = previous.get(n)) leg.push(n.point)
    points.push(...leg.reverse())
  }
  return points
}
