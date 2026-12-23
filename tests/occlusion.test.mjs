import test from 'node:test'
import assert from 'node:assert/strict'
import { voxelize } from '../frontend/src/occlusion.js'

function wall(axis) {
  const square = [
    [0, 0],
    [8, 0],
    [0, 8],
    [8, 8],
  ]
  return [0, 1, 2, 1, 2, 3].flatMap((i) => {
    const p = square[i].slice()
    p.splice(axis, 0, 0)
    return [...p, 1, 0, 0, 0, 0, 0, 0]
  })
}

test('every wall orientation fills the interior without gaps or false parallel surfaces', () => {
  for (const axis of [0, 1, 2]) {
    const { cells, center, extent } = voxelize(wall(axis), 10, 60, 64)
    assert.equal(center[axis], 0)
    assert.ok(extent > 8)
    let count = 0
    for (let z = 0; z < 64; z++)
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 64; x++) {
          if (!cells[x + 64 * (y + 64 * z)]) continue
          count++
          assert.equal([x, y, z][axis], 32)
        }
    assert.ok(count >= 48 * 48)
  }
})
test('the static volume ignores moving geometry and keeps a border of empty air', () => {
  const room = [...wall(0), ...wall(1)]
  const mesh = new Float32Array([...room, ...wall(2).map((v) => v + 100)])
  const { cells, center, base } = voxelize(mesh, 10, room.length, 96)
  assert.deepEqual(center, [4, 4, 4])
  assert.deepEqual(base, [4, 0, 4])
  assert.ok(cells.some(Boolean))
  assert.ok(cells.subarray(0, 96 * 96).every((v) => !v))
  assert.deepEqual(cells, voxelize(room, 10, room.length, 96).cells)
})
