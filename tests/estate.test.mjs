import assert from 'node:assert/strict'
import { test } from 'node:test'
import { estatePose, estateModel } from '../frontend/src/estate.js'

const neutral = { yaw: 0, tilt: 0, zoom: 1 }
const idle = { t: 0, angle: 0, point: [0, 0, 0] }

test('the house lines up with the roof in Max Bond’s 1440 × 926 photograph before the orbit', () => {
  // Read the actual outline of the three courses of boards, including the hip end.
  const mesh = estateModel.geometry()
  const boards = []
  for (let i = 0; i < mesh.length; i += estateModel.stride) {
    if (mesh[i + 10] === 3) boards.push(Array.from(mesh.slice(i, i + 3)))
  }
  const furthest = (score) => boards.reduce((a, b) => (score(a) > score(b) ? a : b))
  const anchors = [
    [furthest(([x, y]) => y + 0.01 * x), [821, 82]],
    [furthest(([x, , z]) => x + z), [678, 287]],
    [furthest(([x, , z]) => -x + z), [234, 520]],
    [furthest(([x, , z]) => x - z), [1290, 463]],
  ]
  const view = estatePose(0.4, neutral, idle, 1440, 926, false)
  for (const [point, [x, y]] of anchors) {
    const [u, v, depth] = view.project(point)
    assert.ok(depth > 0.2)
    assert.ok(Math.hypot(x - u, y - v) < 25, `roof anchor ${x},${y} projected at ${u},${v}`)
  }
})
