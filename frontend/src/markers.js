// Cluster projected screen coordinates, so a tilted map and its flat fallback
// have the same touch targets. Each merge keeps the true mean of the sights.
export function groupMarkers(points, indices, spacing = 46) {
  const groups = indices.map((i) => ({ x: points[i][0], y: points[i][1], members: [i] }))
  for (;;) {
    let nearest = spacing * spacing
    let pair
    for (let i = 0; i < groups.length; i++) {
      const a = groups[i]
      for (let j = i + 1; j < groups.length; j++) {
        const b = groups[j]
        const distance = (a.x - b.x) ** 2 + (a.y - b.y) ** 2
        if (distance < nearest) {
          nearest = distance
          pair = [i, j]
        }
      }
    }
    if (!pair) return groups
    const a = groups[pair[0]]
    const [b] = groups.splice(pair[1], 1)
    const weight = b.members.length / (a.members.length + b.members.length)
    a.x += (b.x - a.x) * weight
    a.y += (b.y - a.y) * weight
    a.members.push(...b.members)
    a.members.sort((i, j) => i - j)
  }
}
