import assert from 'node:assert/strict'
import test from 'node:test'
import { groupMarkers } from '../frontend/src/markers.js'

test('coincident sights retain all their IDs and can be selected individually after zooming', () => {
  const points = [
    [28, 30],
    [28, 30],
    [34, 30],
    [80, 35],
  ]
  assert.deepEqual(groupMarkers(points, [0, 1, 2, 3]), [
    { x: 30, y: 30, members: [0, 1, 2] },
    { x: 80, y: 35, members: [3] },
  ])
  assert.deepEqual(
    groupMarkers(points, [2, 3]).map((g) => g.members),
    [[2], [3]],
  )
  assert.deepEqual(groupMarkers([], []), [])
})

test('moving each group to its centroid never leaves two targets colliding', () => {
  const indices = Array.from({ length: 18 }, (_, i) => i)
  for (let scale = 0.5; scale < 30; scale += 0.5) {
    const points = indices.map((i) => [scale * Math.sin(i) * 5, scale * Math.cos(3 * i) * 8])
    const groups = groupMarkers(points, indices)
    assert.deepEqual(
      groups.flatMap((g) => g.members).sort((a, b) => a - b),
      indices,
    )
    for (const a of groups)
      for (const b of groups) {
        if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 46)
      }
  }
})
