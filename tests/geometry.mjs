import {
  colonnade,
  pose,
  column,
  world,
  sub,
  hypot,
  cos,
  PI,
  abs,
  photoFrame,
} from '../frontend/src/engine.js'
import { readFileSync } from 'node:fs'
const city = JSON.parse(readFileSync(new URL('../content/poltava/city.json', import.meta.url), 'utf8'))
function verify(city) {
  let total = 0
  function check(x, s) {
    if (!x) throw Error(s)
    total++
  }
  for (const lite of [true, false]) {
    const mesh = colonnade(lite)
    check(mesh.length % 30 === 0 && mesh.every(Number.isFinite), 'broken geometry')
    check(mesh.byteLength < 4000000, 'geometry budget')
  }
  const anchors = new Set(Array.from({ length: 8 }, (_, i) => column(i).join(',')))
  check(anchors.size === 8, 'columns')
  const [a, b] = city.locations.map((p) => world([p.lon, p.lat], 17))
  const distance =
    (hypot(...sub(a, b)) * 40075016.686 * cos((city.locations[0].lat * PI) / 180)) / (256 * 2 ** 17)
  check(abs(distance - 91) < 2, 'distance')
  const bases = [
    [277, 377],
    [239, 375],
    [232, 370],
    [261, 367],
    [304, 364],
    [351, 364],
    [389, 366],
    [400, 371],
  ]
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [768, 550],
    [320, 640],
    [844, 390],
  ]) {
    const sample = (t) =>
      pose(t, { yaw: 0, tilt: 0, zoom: 1 }, { point: [0, 0, 0], angle: 0, t: 0 }, w, h, false)
    const views = Array.from({ length: 101 }, (_, i) => sample(i / 100))
    for (const t of [0.2, 0.25, 0.3, 0.35]) {
      const view = sample(t)
      const { x, y, scale } = photoFrame(t, w, h)
      check(x - 316 * scale <= 0.01 && x + 764 * scale >= w - 0.01, 'horizontal photo crop')
      check(y - 304 * scale <= 0.01 && y + 408 * scale >= h - 0.01, 'vertical photo crop')
      bases.forEach(([px, py], i) => {
        const [u, v] = view.project(column(i))
        const error = hypot((u - x) / scale + 316 - px, (v - y) / scale + 304 - py)
        check(error < 3, 'column misaligned with photograph: ' + i + ' / ' + error)
      })
    }
    for (let i = 100; i >= 0; i--) {
      const view = sample(i / 100)
      check(
        view.eye.every((v, k) => Number.isFinite(v) && v === views[i].eye[k]),
        'reverse',
      )
      for (const point of city.locations[0].details) {
        const [x, y, z] = view.project(column(point.column, point.y))
        check(z > 0.2 && isFinite(x + y), 'projection')
        if (i === 69) check(x > 18 && x < w - 18 && y > 60 && y < h - 68, 'hotspot out of frame')
      }
    }
  }
  return { total, distance, bytes: [colonnade(true).byteLength, colonnade(false).byteLength] }
}
console.log(verify(city))
