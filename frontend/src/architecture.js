import { furnish } from './surroundings.js'
import { clamp, mix, smooth, viewCamera } from './engine.js'
import { strawHat, campfire } from './collectibles.js'
import { meshBuilder, pigment, stride, seeded } from './mesh.js'
import { roundMesh } from './solids.js'

const { sin, cos, PI } = Math
const stone = pigment(0x918779, 1),
  limestone = pigment(0xd2b899, 1)
const gilt = pigment(0xf6b94f, 5),
  iron = pigment(0x333f3d, 5)
const green = pigment(0x486438, 6),
  path = pigment(0xcdbba3, 7)

export function museumGeometry(lite = false, parts = [], motion = {}) {
  const mesh = meshBuilder(parts)
  const { part, box, beam, wall, triangle, quad, finish, bud } = mesh
  const ivory = pigment(0xf5ead0, 2),
    brick = pigment(0xb15d3a, 2),
    trim = pigment(0xffe9ba)
  const blue = pigment(0x266482, 5),
    ochre = pigment(0xd68832, 5),
    tile = pigment(0x397772, 3)
  const glass = pigment(0x24383c, 4),
    wood = pigment(0x6f3721, 8),
    copper = pigment(0x3f625b, 5)
  const sides = [-1, 1]
  function hip(x, y, z, w, d, h, ridge = 0) {
    const a = [x - w / 2, y, z + d / 2],
      b = [x + w / 2, y, z + d / 2],
      c = [x + w / 2, y, z - d / 2],
      e = [x - w / 2, y, z - d / 2]
    const u = [x - ridge / 2, y + h, z],
      v = [x + ridge / 2, y + h, z]
    quad(a, b, v, u, tile)
    triangle(b, c, v, tile)
    quad(c, e, u, v, tile)
    triangle(e, a, u, tile)
    box(x, y - 0.065, z, w, 0.13, d, copper)
    if (ridge) box(x, y + h, z, ridge + 0.08, 0.094, 0.094, copper)
    for (const p of [a, b, c, e]) beam(p, p[0] < x ? u : v, 0.068, 0.068, copper)
  }
  function mass(x, z, w, d, h, roofHeight) {
    box(x, 0.36, z, w + 0.14, 0.7, d + 0.14, stone)
    box(x, 1.68, z, w, 2, d, x === 0 ? brick : ivory)
    box(x, (h + 2.68) / 2, z, w, h - 2.68, d, ivory)
    for (const [y, t, over, mat] of [
      [0.74, 0.14, 0.2, limestone],
      [2.68, 0.105, 0.08, trim],
      [3.27, 0.085, 0.1, limestone],
      [h - 0.36, 0.095, 0.12, trim],
      [h - 0.21, 0.11, 0.22, brick],
      [h - 0.09, 0.12, 0.32, trim],
    ]) {
      box(x, y, z, w + over, t, d + over, mat)
    }
    hip(x, h, z, w + 0.56, d + 0.56, roofHeight, Math.max(0, w - d * 0.66))
  }
  // Recessed window with a polygonal or arched head, glazing bars and a projecting sill.
  function windowAt(surface, x, y, w, h, arch = false, door = false) {
    const { point, board } = surface
    const a = w / 2,
      rise = arch ? a : Math.min(0.36, w * 0.32)
    const head = y + h - rise
    const pane = door ? wood : glass
    const frame = door ? ochre : limestone
    board(x, (y + head) / 2, 0.026, w, head - y, 0.06, pane)
    const pt = (dx, dy, z = 0.065) => point(x + dx, dy, z)
    const top = arch
      ? Array.from({ length: lite ? 7 : 17 }, (_, i) => {
          const t = PI * (i / (lite ? 6 : 16))
          return [-a * cos(t), head + rise * sin(t)]
        })
      : [
          [-a, head],
          [-a + rise, head + rise],
          [a - rise, head + rise],
          [a, head],
        ]
    for (let i = 1; i < top.length; i++) {
      const p = top[i - 1],
        q = top[i]
      triangle(pt(0, head, 0.052), pt(...q, 0.052), pt(...p, 0.052), pane)
      beam(pt(...p), pt(...q), 0.09, 0.073, frame)
      if (arch && !lite && i % 4 === 0) beam(pt(0, head), pt(...p), 0.035, 0.03, trim)
    }
    for (const s of sides) board(x + s * a, (head + y) / 2, 0.072, 0.085, head - y, 0.12, frame)
    board(x, y, 0.083, w + 0.22, 0.1, 0.23, limestone)
    board(x, head, 0.073, w, 0.054, 0.06, frame)
    board(x, y + h / 2, 0.082, 0.047, h, 0.062, frame)
    if (lite) return
    if (door) {
      for (const s of sides) {
        for (const v of [0.44, 1.17, 1.88]) {
          board(x + (s * a) / 2, y + v, 0.08, a - 0.12, 0.57, 0.04, wood, 0.7)
          board(x + (s * a) / 2, y + v, 0.111, a - 0.21, 0.47, 0.04, wood)
        }
        board(x + s * 0.105, y + 1.01, 0.163, 0.046, 0.32, 0.075, gilt)
      }
    } else {
      for (const f of [0.25, 0.51, 0.76])
        board(x, y + (head - y) * f, 0.072, w, 0.026, 0.042, limestone)
      if (w > 0.69)
        for (const s of sides)
          board(x + (s * w) / 4, (y + head) / 2, 0.074, 0.032, head - y, 0.044, trim)
    }
  }
  const colors = [blue, ochre, copper, brick]
  // The floral panels are raised so the side light catches each ceramic petal.
  function flower(face, x, y, size, hue) {
    for (const s of sides) {
      for (let j = 0; j < 4; j++) {
        const a = ((j + 0.5) * PI) / 4
        bud(
          face.point(x + s * size * 0.55 * sin(a), y + size * 0.43 * cos(a), 0.054),
          [size * 0.203, size * 0.21, 0.028],
          j % 2 ? hue : copper,
        )
      }
    }
    bud(face.point(x, y, 0.077), [size * 0.261, size * 0.28, 0.036], ochre)
  }
  function bay(face, x, k, front) {
    windowAt(face, x, 0.99, 0.847, 1.58, true)
    windowAt(face, x, 3.55, 0.869, 1.81)
    if (!front || lite) return
    const { board, point } = face
    const hue = colors[k % colors.length]
    board(x, 3, 0.045, 0.42, 0.43, 0.085, hue)
    triangle(point(x - 0.21, 2.8, 0.087), point(x, 2.65, 0.087), point(x + 0.21, 2.8, 0.087), hue)
    bud(point(x, 3, 0.113), [0.12, 0.173, 0.045], gilt)
    flower(face, x, 5.623, 0.296, blue)
    for (const s of sides) {
      board(x + s * 0.54, 4.48, 0.056, 0.072, 1.91, 0.1, limestone)
      for (let i = 0; i < 4; i++)
        board(x + s * (0.1 + i * 0.13), 5.43, 0.08, 0.072, 0.092, 0.113, stone)
      for (let i = 0; i < 5; i++)
        bud(
          point(x + s * 0.324, 3.13 - i * 0.081, 0.058),
          [0.07, 0.054, 0.038],
          i % 2 ? blue : ochre,
        )
    }
  }
  part('terraces')
  box(0, -0.18, 0, 35, 0.36, 14, stone)
  box(0, 0.012, 0, 34.9, 0.025, 13.9, path)
  for (let j = 0; j < 6; j++)
    box(0, 0.076 + j * 0.128, 6.04 - j * 0.209, 5.74 - j * 0.28, 0.139, 0.46, limestone)
  part('wings')
  for (const s of sides) {
    mass(9 * s, 0, 8.7, 6, 6.16, 1.95)
    mass(14.78 * s, 0.17, 3.12, 6.81, 6.48, 2.25)
    for (const side of sides) {
      const plane = wall([0, 0, side * 3], side < 0 ? PI : 0)
      for (let j = 0; j < 5; j++) bay(plane, s * (5.58 + 1.52 * j), j, side === 1)
      const end = wall([14.78 * s, 0, 0.17 + side * 3.405], side < 0 ? PI : 0)
      for (const dir of sides) bay(end, dir * 0.68, 2, side === 1)
    }
    for (let j = -1; j <= 1; j++) bay(wall([16.34 * s, 0, 0.17], (s * PI) / 2), j * 1.93, 1, false)
    if (!lite) {
      for (let j = 0; j < 5; j++) {
        const x = (5.58 + 1.52 * j) * s
        for (const dir of sides) box(x + dir * 0.62, 0.46, 3.08, 0.13, 0.42, 0.05, glass)
        if (j === 1 || j === 4) {
          box(x, 7.44, -0.65, 0.34, 1.51, 0.4, ivory)
          box(x, 8.22, -0.65, 0.44, 0.12, 0.49, limestone)
        }
      }
      for (const x of [5.14, 12.99, 16.22])
        box(x * s, 3.1, x > 13 ? 3.66 : 3.12, 0.079, 6.18, 0.08, copper)
    }
  }
  part('portal')
  mass(0, 0.55, 6.32, 8.9, 6.89, 2.6)
  const entrance = wall([0, 0, 5], 0)
  windowAt(entrance, 0, 0.72, 1.34, 2.39, false, true)
  box(0, 3.47, 5.152, 1.34, 0.156, 0.32, limestone)
  box(0, 3.662, 5.148, 4.11, 0.117, 0.278, stone)
  if (!lite) {
    for (let i = -5; i <= 5; i++) {
      box(i * 0.53, 6.493, 5.16, 0.108, 0.21, 0.316, limestone)
      flower(entrance, i * 0.529, 6.164, 0.303, i % 2 ? blue : brick)
    }
    for (let i = -7; i <= 7; i++) box(i * 0.254, 3.541, 5.129, 0.126, 0.127, 0.208, limestone)
  }
  for (const s of sides) {
    for (const dx of [1.46, 2.32]) windowAt(entrance, s * dx, 1.05, 0.59, 1.28)
    for (const dx of [0.632, 1.891]) {
      box(s * dx, 4.81, 5.098, 0.134, 2.12, 0.157, blue)
      for (const y of [3.82, 4.03, 5.61, 5.83]) box(s * dx, y, 5.1, 0.18, 0.081, 0.22, ochre)
      if (!lite)
        for (let i = 0; i < 8; i++)
          bud([s * dx, 4.169 + i * 0.19, 5.18], [0.067, 0.105, 0.046], trim)
    }
    box(s * 0.951, 1.727, 5.134, 0.19, 2.035, 0.283, limestone)
    beam([s * 0.952, 2.72, 5.126], [s * 0.589, 3.46, 5.126], 0.286, 0.181, limestone)
    if (!lite) {
      for (let i = -1; i <= 1; i++)
        flower(entrance, s * 1.894 + i * 0.333, 2.614 - 0.094 * Math.abs(i), 0.229, brick)
      box(s * 1.213, 1.739, 5.079, 0.218, 0.422, 0.066, iron)
    }
    box(s * 2.34, 0.63, 5.48, 0.42, 1.24, 1.1, stone)
  }
  for (const x of [-1.256, 0, 1.256]) {
    windowAt(entrance, x, 3.77, 1.013, 2.071, true)
    windowAt(wall([0, 0, -3.9], PI), x, 3.62, 1.17, 2.6, true)
    windowAt(wall([0, 0, -3.9], PI), x, 0.98, 1.03, 1.49)
  }
  part('towers')
  for (const s of sides) {
    const x = 4 * s,
      z = 3.52
    box(x, 4.37, z, 2.18, 8.67, 2.18, ivory)
    box(x, 1.42, z, 2.21, 2.7, 2.21, brick)
    box(x, 0.38, z, 2.26, 0.76, 2.26, stone)
    for (const y of [0.8, 2.76, 3.33, 6.47, 6.62, 8.28, 8.48, 8.64]) {
      box(x, y, z, 2.33, 0.103, 2.33, y === 6.47 || y === 8.48 ? blue : trim)
    }
    for (let j = 0; j < 4; j++) {
      const yaw = (j * PI) / 2
      const face = wall([x + 1.09 * sin(yaw), 0, z + 1.09 * cos(yaw)], yaw)
      for (const dx of [-0.55, 0, 0.55]) windowAt(face, dx, 6.97, 0.337, 1.04, true)
      if (j === 0) {
        windowAt(face, 0, 3.69, 0.83, 1.97)
        windowAt(face, 0, 1.08, 0.77, 1.21)
        for (const dir of sides) {
          face.board(dir * 0.84, 4.85, 0.055, 0.146, 3.02, 0.12, blue)
          if (!lite)
            for (let i = 0; i < 12; i++)
              bud(face.point(dir * 0.84, 3.56 + i * 0.236, 0.123), [0.073, 0.097, 0.04], ochre)
        }
      }
    }
    if (!lite) {
      box(x, 3.491, 4.96, 1.641, 0.125, 0.81, stone)
      for (const h of [3.611, 4.04]) box(x, h, 5.29, 1.62, 0.082, 0.102, copper)
      for (let i = -4; i <= 4; i++) box(x + 0.19 * i, 3.815, 5.29, 0.044, 0.42, 0.051, iron)
      for (const dir of sides) {
        box(x + 0.76 * dir, 4.04, 4.98, 0.071, 0.08, 0.7, copper)
        beam([x + 0.52 * dir, 3.421, 5.205], [x + 0.52 * dir, 3.06, 4.616], 0.109, 0.11, stone)
      }
    }
    hip(x, 8.78, z, 2.68, 2.68, 3.33)
    box(x, 11.9, z, 0.54, 0.77, 0.54, copper)
    for (const a of sides)
      for (const b of sides) box(x + a * 0.245, 11.97, z + b * 0.245, 0.051, 0.57, 0.051, ochre)
    hip(x, 12.27, z, 0.94, 0.94, 0.9)
    box(x, 13.37, z, 0.041, 0.77, 0.041, gilt)
    bud([x, 13.31, z], [0.113, 0.155, 0.113], gilt)
  }
  strawHat(mesh, lite)
  motion.lamps = new Float32Array(furnish(mesh, 'museum', lite))
  return finish()
}

export function columnGeometry(lite = false, parts = [], motion = {}) {
  const mesh = meshBuilder(parts)
  const { part, box, wall, beam, bud, finish } = mesh
  const { lathe, oval, tube } = roundMesh(mesh, lite)
  const rand = seeded(1811)
  const origin = [0, 0, 0],
    sides = [-1, 1]
  const bronze = pigment(0x83613d, 5),
    granite = pigment(0x726661, 1)
  const accent = pigment(0xac6b21, 5)
  part('garden')
  lathe(
    origin,
    [
      [10.7, -0.44],
      [11, -0.25],
      [11, 0],
      [0, 0],
    ],
    green,
    lite ? 32 : 96,
  )
  lathe(
    origin,
    [
      [6.12, 0],
      [6.12, 0.065],
      [0, 0.065],
    ],
    path,
  )
  for (let i = 0; i < 8; i++) {
    const radial = wall(origin, (i * PI) / 4)
    radial.board(0, 0.018, 8.42, 1.83, 0.065, 5.03, path)
    for (const s of sides) radial.board(s * 0.95, 0.053, 8.51, 0.076, 0.1, 4.82, limestone)
    for (let j = 0; j < 7; j++) {
      const t = (i * PI) / 4 + 0.192 + 0.067 * j
      const pt = (r, h) => [r * sin(t), h, r * cos(t)]
      const leaf = pigment(j % 2 ? 0x466133 : 0x526e3a, 6)
      oval(pt(6.52, 0.25), [0.35, 0.36, 0.45], leaf, {
        sides: 8,
        rows: 4,
        power: 0.58,
        rough: 0.13,
      })
      if (lite) continue
      oval(pt(10.38, 0.42), [0.61, 0.59, 0.51], leaf, {
        sides: 9,
        rows: 5,
        power: 0.69,
        rough: 0.15,
      })
      for (let n = 0; n < 6; n++) {
        const [x, y, z] = pt(6.99 + rand() * 1.63, 0.155)
        bud(
          [x + rand() * 0.4, y, z + rand() * 0.34],
          [0.119, 0.173, 0.118],
          n % 3 ? pigment(0xbb4936) : gilt,
        )
      }
    }
  }
  part('fence')
  for (let i = 0; i < 4; i++) {
    const edge = wall(origin, (i * PI) / 2)
    for (const h of [0.324, 0.82, 0.98]) edge.board(0, h, 3.77, 7.54, 0.046, 0.046, iron)
    for (let j = -18; j < 18; j++) {
      const x = (3.77 * j) / 18
      if (j % 9 === 0) {
        edge.board(x, 0.676, 3.77, 0.17, 1.25, 0.17, iron)
        bud(edge.point(x, 1.369, 3.77), [0.146, 0.192, 0.146], bronze)
      } else if (!lite || j % 2 === 0) {
        edge.board(x, 0.609, 3.77, 0.029, 1.01, 0.029, iron)
        if (!lite) bud(edge.point(x, 1.106, 3.77), [0.049, 0.105, 0.049], bronze)
      }
    }
  }
  part('pedestal')
  for (let i = 0; i < 5; i++)
    box(0, 0.186 + i * 0.181, 0, 6.35 - i * 0.43, 0.186, 6.35 - i * 0.43, stone)
  for (const [y, w, h, mat] of [
    [1.13, 4.27, 0.47, granite],
    [1.43, 4.07, 0.18, stone],
    [1.628, 3.78, 0.25, granite],
    [2.599, 3.44, 1.727, stone],
    [3.504, 3.61, 0.148, granite],
    [3.67, 3.95, 0.195, limestone],
    [3.819, 3.78, 0.115, granite],
    [4.037, 3.32, 0.35, stone],
    [4.318, 3, 0.225, iron],
  ]) {
    box(0, y, 0, w, h, w, mat)
  }
  for (let j = 0; j < 4; j++) {
    const edge = wall(origin, (j * PI) / 2)
    edge.board(0, 2.61, 1.727, 1.93, 1.12, 0.051, bronze)
    edge.board(0, 2.61, 1.771, 1.84, 1.04, 0.05, iron)
    for (const s of sides) {
      for (let i = 0; i < 4; i++) {
        const a = edge.point(s * (0.83 + i * 0.16), 2.04, 1.78)
        const b = edge.point(s * (0.22 + i * 0.17), 3.29, 1.795)
        beam(a, b, 0.052, 0.058, bronze)
        bud(b, [0.099, 0.123, 0.096], bronze)
      }
    }
    if (!lite)
      for (let i = 0; i < 28; i++) {
        const a = (2 * PI * i) / 28
        bud(
          edge.point(0.462 * cos(a), 2.605 + 0.414 * sin(a), 1.824),
          [0.087, 0.084, 0.064],
          bronze,
        )
      }
  }
  part('shaft')
  lathe(
    origin,
    [
      [1.27, 4.4],
      [1.29, 4.56],
      [1.14, 4.65],
      [1.1, 4.79],
      [1.141, 4.85],
      [1.117, 4.97],
      [0.969, 5.06],
      [0.958, 5.24],
      [0.837, 5.29],
      [0.69, 11.23],
      [0.74, 11.29],
      [0.74, 11.41],
      [0.842, 11.53],
      [0.871, 11.622],
      [0.98, 11.7],
      [0.98, 11.84],
      [0, 11.84],
    ],
    iron,
    lite ? 28 : 96,
    [1, 1],
    true,
  )
  for (const [r, h] of [
    [1.22, 4.6],
    [1.154, 4.89],
    [0.964, 5.21],
    [0.867, 5.35],
    [0.736, 11.07],
    [0.812, 11.42],
    [0.942, 11.68],
  ]) {
    lathe(
      origin,
      [
        [r - 0.05, h - 0.052],
        [r, h - 0.021],
        [r, h + 0.026],
        [r - 0.054, h + 0.054],
      ],
      bronze,
    )
  }
  box(0, 11.951, 0, 2.16, 0.235, 2.16, iron)
  lathe(
    origin,
    [
      [0.82, 12.069],
      [0.82, 12.193],
      [0.665, 12.24],
      [0, 12.24],
    ],
    bronze,
  )
  oval([0, 12.24, 0], [0.648, 0.583, 0.648], iron)
  part('eagle')
  for (const s of sides) {
    beam([s * 0.162, 12.676, 0.09], [s * 0.243, 13.197, 0], 0.105, 0.121, accent)
    for (let i = -1; i <= 1; i++)
      beam([s * 0.16, 12.806, 0.08], [s * 0.178 + 0.097 * i, 12.72, 0.251], 0.042, 0.056, gilt)
    oval([s * 0.446, 13.642, -0.009], [0.49, 0.269, 0.192], gilt, { roll: s * 0.397 })
    for (let i = 0; i < (lite ? 6 : 12); i++) {
      const u = i / (lite ? 5 : 11)
      const x = s * (0.542 + 0.557 * u),
        y = 13.273 + 0.354 * u
      oval([x, y, -0.226 + 0.184 * u], [0.113, 0.668 - 0.059 * u, 0.078], i % 3 ? gilt : accent, {
        roll: s * (0.22 + 0.741 * u),
        sides: 8,
        rows: 7,
      })
      if (!lite)
        oval([x * 0.885, y + 0.143, 0.024], [0.121, 0.361, 0.106], gilt, {
          roll: s * (0.26 + 0.646 * u),
          sides: 8,
          rows: 5,
        })
    }
  }
  for (let i = -3; i <= 3; i++)
    oval([i * 0.097, 13.08, -0.395], [0.102, 0.497, 0.089], gilt, {
      pitch: 0.745,
      roll: i * 0.132,
      sides: 8,
      rows: 5,
    })
  oval([0, 13.4, 0], [0.398, 0.544, 0.337], gilt, { pitch: 0.31 })
  oval([-0.061, 13.941, 0.237], [0.239, 0.291, 0.24], gilt, { roll: 0.316 })
  oval([-0.176, 14.102, 0.394], [0.228, 0.194, 0.229], gilt)
  bud([-0.393, 14.03, 0.525], [0.187, 0.113, 0.161], accent)
  oval([-0.316, 14.143, 0.516], [0.035, 0.035, 0.035], iron, { sides: 8, rows: 5 })
  const wreath = Array.from({ length: 29 }, (_, i) => {
    const a = (2 * PI * i) / 28
    return [-0.477 + 0.248 * cos(a), 13.743 + 0.248 * sin(a), 0.57]
  })
  tube(wreath, 0.034, gilt)
  if (!lite) for (const p of wreath) bud(p, [0.046, 0.058, 0.047], gilt)
  campfire(mesh, lite)
  motion.lamps = new Float32Array(furnish(mesh, 'glory', lite))
  return finish()
}

const surface = `
  vec2 face=vec2(abs(N.z)>abs(N.x)?p.x:p.z,p.y);
  if(material==1.||material==2.||material==7.){
    vec2 uv=abs(N.y)>.65?p.xz:face;
    vec2 tile=uv/(material==2.?vec2(.238,.103):vec2(.81,.369));
    tile.x+=mod(floor(tile.y),2.)*.5;
    float fade=1.-smoothstep(.35,1.,max(fwidth(tile.x),fwidth(tile.y)));
    float joint=seam(tile)*fade;
    if(!scanned)surface*=1.-.19*joint+.061*flecks+.05*mottle+.14*(grain(vec3(floor(tile),3.))-.5);
    occlusion=.77+.23*smoothstep(.1,1.1,p.y);
  } else if(material==3.){
    vec2 uv=vec2(face.x*9.2,p.y*9.85);
    uv.x+=mod(floor(uv.y),2.)*.5;
    float luck=grain(vec3(floor(uv),17.));
    float edge=seam(uv);
    vec3 glaze=mix(vec3(.087,.195,.186),vec3(.253,.418,.354),luck);
    if(luck>.925)glaze=vec3(.52,.216,.161);
    if(luck<.12)glaze=vec3(.067,.223,.315);
    surface=mix(surface*.84,glaze,1.-smoothstep(.45,1.13,fwidth(uv.x)))*(.95-.32*edge+.23*fract(uv.y));
    polish=.21;
  } else if(material==4.){
    vec3 ray=reflect(-view,N);
    float skyReflection=smoothstep(-.38,.33,ray.y+.09*sin(13.*ray.x)+.08*scale);
    surface+=vec3(.12,.18,.23)*skyReflection+.043*(plaster-.5);

    polish=.51;
  } else if(material==5.){
    float fresnel=pow(1.-clamp(dot(view,N),0.,1.),3.);
    surface*=.91+.087*(scale-.5)+.046*(grit-.5)+.39*fresnel+.28*N.y;
    polish=.67;
  } else if(material==6.){
    surface*=.9+.34*flecks+.31*mottle;
  } else if(material==8.){
    if(!scanned)surface*=.95+.119*sin(149.*p.x+1.5*sin(p.y*4.))+.1*flecks;
  }
  vec3 light=shade*(.94+.18*N.y)*occlusion+tint*(.058+.74*incidence*shadow);
  float specular=pow(max(0.,dot(normalize(view+sun),N)),28.)*polish;
  float wash=pow(.5+.5*cos(1.59*face.x),2.)*(1.-smoothstep(.5,10.,p.y));
  float vertical=(1.-abs(N.y))*(.26+.84*wash);
  float pedestal=exp(-.21*r)*(.38+.64*max(0.,N.y));
  light+=night*vec3(1.,.54,.19)*(vertical+pedestal);
  if(material==5.)light+=night*vec3(.89,.62,.19)*smoothstep(8.,13.,p.y);
  vec3 glow=vec3(0.);
  if(material==4.){
    float lamp=grain(floor(p*vec3(.27,.33,.24)));
    glow=windowLight(view,N,plaster)*(1.-.5*night)+night*vec3(1.,.62,.25)*(.32+.65*smoothstep(.19,.69,lamp))*(.86+.24*plaster);
  }
  pixel=vec4(surface*light+specular*tint*shadow+glow,1.);
`
export const museumModel = {
  geometry: museumGeometry,
  litWindows: true,
  stride,
  mineral: 'float(material==1.||material==2.||material==7.)',
  scanGroup: 'monument',
  shadowSpan: 21,
  surface,
  yaw: 0.32,
  tilt: 0.208,
  target: [0, 5.67, 0],
  radius: 52,
}
export const columnModel = {
  geometry: columnGeometry,
  stride,
  mineral: 'float(material==1.||material==2.||material==7.)',
  scanGroup: 'monument',
  shadowSpan: 14,
  roundBase: true,
  surface,
  yaw: -0.36,
  tilt: 0.27,
  target: [0, 5.46, 0],
  radius: 38,
}

export function architecturePose(model) {
  return (t, drag, focus, w, h, reduced) => {
    const orbit = reduced ? 1 : smooth(0.21, 0.94, t)
    const center = model.target.map((v, i) => mix(v, focus.point[i], focus.t))
    const lens = model === museumModel ? Math.min(w * 1.29, h * 1.92) : Math.min(w * 1.42, h * 1.46)
    return viewCamera(
      mix(mix(-model.yaw, model.yaw + drag.yaw, orbit), focus.angle, focus.t),
      mix(clamp(mix(0.48, model.tilt + drag.tilt, orbit), 0.04, 1.48), focus.tilt ?? 0.17, focus.t),
      mix(model.radius * mix(0.65, drag.zoom, orbit), focus.radius ?? 10, focus.t),
      center,
      w,
      h,
      w > 740 ? [-222 * focus.t, 0] : [0, -h * 0.235 * focus.t],
      lens,
    )
  }
}
