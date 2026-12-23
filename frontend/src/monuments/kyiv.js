const { PI, sin, cos } = Math
import { pigment } from '../mesh.js'
import {
  monument,
  stone,
  ivory,
  limestone,
  brick,
  oak,
  walnut,
  gold,
  grass,
  glass,
  copper,
  iron,
  blue,
  dark,
  sides,
  row,
} from './studio.js'
import { crossFinial, cupola, clock } from './ornament.js'
import { hourglass, crystal, bell } from './finds.js'

function golden(k) {
  const { box, arch, plane, roof, part, beam, bay, lite } = k
  k.plinth(20, 15.7)
  part('Timber ramparts and sloped banks')
  for (const s of sides) {
    const x = s * 6.63
    box(x, 2.85, 0, 4.67, 5.7, 5.36, walnut)
    for (const t of sides) {
      const z = t * 2.72
      row(lite ? 18 : 34, 0.19, 5.89, (y) => {
        beam([s * 4.16, y, z], [s * 9, y, z], 0.205, 0.159, oak, 0.8 + k.rng() * 0.38)
      })
      for (const u of [4.7, 6.76, 8.88]) box(s * u, 3.04, z, 0.238, 6.08, 0.38, walnut)
      const p = (u, v) => [s * u, v ? 4.6 : 0.05, t * (v ? 2.9 : 7.41)]
      k.quad(p(4.42, 0), p(8.94, 0), p(8.94, 1), p(4.42, 1), grass)
      for (const u of [4.37, 8.96]) beam(p(u, 0), p(u, 1), 0.185, 0.23, limestone)
      k.triangle(p(8.94, 0), p(8.94, 1), [s * 8.94, 0.03, z], walnut)
    }
    for (let j = 0; j < 5; j++) {
      const z = (j - 2) * 1.31
      const h = 6.17 - Math.abs(j - 2) * 0.05
      box(s * 9.01, h / 2, z, 0.22, h, 0.24, oak)
    }
    box(x, 6.42, 0, 4.98, 1.04, 5.9, oak)
    for (const t of sides) {
      for (const u of [4.48, 5.55, 6.62, 7.69, 8.76]) {
        box(s * u, 7.04, 2.98 * t, 0.18, 2.27, 0.2, walnut)
        beam([s * u, 5.18, 2.79 * t], [s * u, 6.15, 3.38 * t], 0.17, 0.17, walnut)
      }
      for (let j = 0; j < 4; j++) box(x, 6.18 + j * 0.19, t * 3.049, 4.98, 0.153, 0.081, oak)
      box(x, 7.92, 3 * t, 5.18, 0.19, 0.19, walnut)
    }
    for (const j of [-2, 0, 2]) box(9.08 * s, 7.12, j * 1.38, 0.22, 2, 0.22, walnut)
    roof(x, 8.02, 0, 5.27, 6.97, 1.22, 5.27, 0.12, walnut)
    k.lantern(3.25 * s, 0, 6.92)
  }
  part('Open passage and brick archivolts')
  const archBrick = pigment(0xae6543, 16)
  for (const s of sides) box(s * 2.927, 3.29, 0, 2.91, 6.58, 10.26, brick)
  box(0, 5.61, 0, 3.02, 1.92, 10.25, brick)
  for (const s of sides) {
    const f = plane(0, 5.14 * s, s < 0 ? PI : 0)
    arch(f, 0, 3.14, 1.47, 0.43, 0.27, archBrick, null, 24)
    arch(f, 0, 3.14, 1.93, 0.105, 0.145, stone, null, 24)
    for (const a of sides) {
      f.board(a * 1.685, 1.57, 0.13, 0.43, 3.14, 0.28, brick)
      f.board(a * 1.98, 1.57, 0.068, 0.115, 3.14, 0.14, stone)
      for (let i = 0; i < 4; i++)
        f.board(a * 2.92, 0.43 + i * 0.98, 0.024, 0.133, 0.18, 0.087, dark)
      for (let i = 0; i < 5; i++)
        f.board(a * 2.93, 0.22 + i * 0.53, 0.046, 2.79, 0.094, 0.096, stone)
    }
    for (let i = 0; i < 17; i++) {
      const a = (PI * i) / 17,
        b = (PI * (i + 1)) / 17
      const at = (u, r) => f.point(cos(u) * r, 3.14 + sin(u) * r, 0.017)
      const corner = (u) => f.point(cos(u) * 1.47, 4.69, 0.017)
      k.quad(at(a, 1.47), corner(a), corner(b), at(b, 1.47), brick)
    }
    f.board(0, 6.51, 0, 8.96, 0.173, 0.335, stone)
    row(12, -3.96, 3.96, (x) => f.board(x, 6.85, -0.15, 0.479, 0.66, 0.65, brick))
    row(17, -4, 4, (x) => f.board(x, 5.91, 0.015, 0.133, 0.15, 0.06, dark))
    // A rising portcullis slides into the masonry above each end of the passage.
    k.moving((mesh, { elapsed }) => {
      const lift = (3.31 * (1 - cos(PI * Math.min(1, elapsed / 3)))) / 2
      const gate = mesh.wall([0, lift, 3.54 * s], s < 0 ? PI : 0)
      row(lite ? 12 : 24, -1.427, 1.427, (x) =>
        gate.board(x, 2.4, -0.74, 0.047, 4.82, 0.051, walnut),
      )
      for (let j = 0; j < 7; j++) gate.board(0, 0.33 + j * 0.68, -0.716, 2.97, 0.073, 0.127, iron)
    })
  }
  // The tunnel vault runs continuously from one arch to the other.
  for (let i = 0; i < 20; i++) {
    const p = (j, z) => [cos((PI * j) / 20) * 1.47, 3.14 + sin((PI * j) / 20) * 1.47, z]
    k.quad(p(i, -5.21), p(i, 5.21), p(i + 1, 5.21), p(i + 1, -5.21), archBrick, 0.66)
  }
  part('Gate church')
  box(0, 8.04, 0, 8.46, 3.07, 6.23, brick)
  k.cornice(0, 9.45, 0, 8.54, 6.29, stone)
  box(0, 10.6, 0, 6.93, 2.19, 5.57, brick)
  k.faces(0, 0, 6.93, 5.57, (face, w) => {
    const r = w / 6
    for (let i = -1; i <= 1; i++) {
      const x = i * r * 2
      arch(face, x, 11.69, r * 0.89, r * 0.135, 0.16, brick, brick)
      bay(face, x, 10.39, r * 0.34, 1.19, true, stone, dark)
      face.board(x - r * 0.92, 10.77, 0.059, 0.157, 2.1, 0.142, brick)
    }
  })
  k.faces(0, 0, 8.46, 6.23, (f, w) =>
    row(5, -w * 0.4, w * 0.4, (x) => bay(f, x, 7.62, 0.28, 1.13, true, brick, dark)),
  )
  roof(0, 11.64, 0, 7.28, 5.98, 0.97, 3.04, 2.1, walnut)
  cupola(k, 0, 12.43, 0, 1.45, 1.65, gold, brick, 'helmet')
}

const verdigris = pigment(0x408152, 3)
function sophia(k) {
  const { part, box, roof, plane, bay, column, faces } = k
  k.plinth(24, 20)
  for (const s of sides) {
    box(s * 10.28, 0.023, 0, 2.45, 0.057, 17.87, grass)
    for (const z of [-7, -3.7, 3.7, 7]) k.tree(s * 10.34, 0, z, 2.32 + k.rng() * 1.19, false)
    k.lantern(s * 3.85, 0, 8.22)
  }
  part('White galleries and stepped green roofs')
  function block(x, z, w, d, base, h, rows) {
    box(x, base + h / 2, z, w, h, d, ivory)
    k.cornice(x, base + h - 0.17, z, w, d)
    roof(x, base + h + 0.07, z, w + 0.56, d + 0.56, 1.08, w * 0.6, d * 0.58, verdigris)
    faces(x, z, w, d, (f, width) => {
      const n = Math.max(2, Math.round(width / 2.52))
      row(n, -width / 2 + width / (2 * n), width / 2 - width / (2 * n), (u) => {
        for (let j = 0; j < rows; j++)
          bay(f, u, base + 0.68 + j * 2.24, 0.55, 1.42, true, limestone)
        f.board(u - width / (2 * n) + 0.07, base + h * 0.51, 0.054, 0.217, h * 0.97, 0.188, ivory)
      })
    })
  }
  block(0, 0, 16.95, 11.14, 0, 4.92, 2)
  block(0, -0.2, 12.45, 9.04, 4.97, 2.87, 1)
  block(0, -0.32, 7.28, 6.32, 7.65, 2.82, 1)
  part('Apses and Baroque gables')
  for (const s of sides) {
    for (let j = -2; j <= 2; j++) {
      const x = j * 3.078,
        z = s * 5.31
      const h = j === 0 ? 6.42 : 4.96
      k.lathe(
        [x, 0, z],
        [
          [1.45, 0],
          [1.45, 0.33],
          [1.33, 0.49],
          [1.33, h],
          [1.47, h + 0.17],
        ],
        ivory,
        12,
      )
      k.lathe(
        [x, h + 0.18, z],
        [
          [1.55, 0],
          [1.32, 0.29],
          [0.75, 0.84],
          [0, 1.19],
        ],
        verdigris,
        12,
      )
      for (const u of [-1, 0, 1]) {
        const angle = (u * PI) / 3 + (s === 1 ? 0 : PI) + PI / 12
        const f = plane(x + sin(angle) * 1.293, z + cos(angle) * 1.293, angle)
        for (const y of [0.93, 3.12]) bay(f, 0, y, 0.42, 1.16, true, limestone)
      }
    }
    const f = plane(0, s * 6.78, s === 1 ? 0 : PI)
    f.board(0, 3.36, 0, 2.56, 6.72, 0.18, ivory)
    bay(plane(0, s * 6.91, s === 1 ? 0 : PI), 0, 0.16, 1.28, 2.79, true, stone, walnut, true)
    for (const t of sides) column(0.986 * t, 0.05, s * 6.93, 3.36, 0.156, ivory)
    k.arch(f, 0, 6.65, 1.17, 0.177, 0.22, ivory, ivory)
    k.pediment(f, 0, 3.42, 2.84, 0.86, ivory, limestone)
    k.oval([0, 5.76, s * 6.932], [0.46, 0.66, 0.09], gold, { sides: 12, rows: 8 })
  }
  part('Gilded and verdigris cupolas')
  cupola(k, 0, 11.11, -0.32, 2.04, 2.14, gold, ivory)
  for (const s of sides) {
    for (const t of sides) {
      cupola(k, s * 3.55, 8.44, t * 2.69, 1.49, 2.18, verdigris)
      cupola(k, s * 6.93, 5.59, t * 4.34, 1.19, 1.92, verdigris)
      cupola(k, s * 6.19, 6.12, t * 1.56, 1.07, 2.07, gold)
    }
    cupola(k, 0, 8.38, s * 4.15, 1.28, 1.94, gold)
    for (const t of sides) cupola(k, 3.22 * t, 5.93, 5.52 * s, 0.86, 1.28, verdigris)
  }
}

function michael(k) {
  const { part, box, plane, roof, bay, column, faces, cornice } = k
  k.plinth(25, 21)
  const x = 3.18,
    z = -2.88
  part('Blue nave and pilasters')
  box(x, 3.44, z, 13.31, 6.88, 10.12, blue)
  faces(x, z, 13.31, 10.12, (f, w) => {
    const count = w > 11 ? 7 : 5
    row(count, -w / 2 + 0.99, w / 2 - 0.99, (u, i) => {
      for (const v of [0.883, 3.704]) bay(f, u, v, 0.78, 2.05, true, ivory, glass, true)
      if (i < count - 1) f.board(u + 0.94, 3.47, 0.079, 0.294, 6.92, 0.17, ivory)
      f.board(u, 6.31, 0.023, 0.44, 0.27, 0.083, gold)
    })
    f.board(0, 3.36, 0.047, w, 0.16, 0.16, ivory)
  })
  cornice(x, 6.82, z, 13.31, 10.12)
  roof(x, 7.11, z, 13.94, 10.72, 1.81, 9.09, 5.85, copper)
  for (const s of sides) {
    for (const t of sides) cupola(k, x + s * 4.84, 7.86, z + t * 3.03, 1.53, 1.76, gold, blue)
    cupola(k, x + s * 2.23, 8.39, z - 2.19, 1.25, 2.56, gold, blue)
  }
  cupola(k, x, 8.66, z + 0.12, 2.28, 2.73, gold, blue)
  const front = plane(x, 3.61)
  box(x, 3.62, 2.75, 4.34, 7.24, 1.68, blue)
  for (const s of sides) {
    column(x + s * 1.73, 0.16, 3.77, 6.94, 0.2, ivory, true)
    k.arch(front, 1.53 * s, 7.16, 0.542, 0.156, 0.17, ivory, blue)
  }
  bay(front, 0, 0.29, 1.74, 3.43, true, ivory, walnut, true)
  k.arch(front, 0, 7.22, 1.18, 0.19, 0.224, ivory, blue)
  k.oval([x, 5.56, 3.69], [0.731, 1.18, 0.133], gold)
  k.oval([x, 5.55, 3.74], [0.59, 1, 0.132], pigment(0x524449, 13))
  k.bud([x, 5.66, 3.85], [0.325, 0.693, 0.067], gold)
  crossFinial(k, x, 8.57, 3.46, 0.88)
  row(5, -2, 2, (j) => box(x, 0.063 * (5 - j), 4.22 - 0.24 * j, 4.48, 0.13, 0.42, stone))
  part('Gate tower and clock')
  const tx = -7,
    tz = 5.4
  for (const s of sides) box(tx + s * 1.52, 2.1, tz, 1.36, 4.2, 4.14, ivory)
  box(tx, 3.92, tz, 1.76, 1.48, 4.14, ivory)
  for (const s of sides)
    k.arch(plane(tx, tz + s * 2.08, s < 0 ? PI : 0), 0, 2.44, 0.844, 0.187, 0.11, limestone)
  for (const [y, w, h] of [
    [4.26, 4.41, 4.26],
    [8.72, 3.55, 3.12],
  ]) {
    box(tx, y + h / 2, tz, w, h, w, ivory)
    cornice(tx, y + h - 0.18, tz, w, w)
    faces(tx, tz, w, w, (f, width) => {
      f.board(0, y + h / 2, 0.014, width * 0.79, h * 0.94, 0.057, blue)
      const g = k.wall(
        f.point(0, 0, 0.055),
        Math.atan2(f.point(0, 0, 1)[0] - tx, f.point(0, 0, 1)[2] - tz),
      )
      if (y < 8) bay(g, 0, y + 0.81, 0.98, h * 0.611, true, ivory, dark, true)
      else clock(k, g, y + h * 0.51, 0.659, ivory, gold)
      for (const s of sides) f.board(width * 0.396 * s, y + h / 2, 0.103, 0.335, h, 0.27, ivory)
    })
  }
  cupola(k, tx, 11.97, tz, 1.95, 0.75, gold, ivory, 'helmet')
  for (const [x0, w] of [
    [-10.735, 2.95],
    [-1.25, 7.18],
    [9.49, 5.27],
  ]) {
    box(x0, 0.84, 5.95, w, 1.68, 0.48, ivory)
    roof(x0, 1.68, 5.95, w + 0.22, 0.75, 0.38, w + 0.22, 0.04, copper)
    row(Math.ceil(w / 1.44), x0 - w / 2 + 0.15, x0 + w / 2 - 0.15, (u) =>
      box(u, 1, 5.95, 0.29, 2.01, 0.695, limestone),
    )
  }
  for (const s of sides) {
    k.lantern(x + s * 2.32, 0, 7.93)
    k.tree(-10.17, 0, s * 2.15, 3.42)
    k.tree(11.2, 0, s * 3.1, 3.66, false)
  }
}

export const kyiv = [
  monument({
    build: golden,
    grounds: 'golden',
    yaw: 0.68,
    tilt: 0.275,
    size: 26,
    height: 20,
    center: 6.92,
    egg: hourglass([6.43, 7.33, -2.93], PI),
    details: [
      [
        'Проїзд',
        [0, 3.92, 5.46],
        0.23,
        9,
        'Простежте за цегляною дугою над проїздом. Клини арки переходять у вертикальні опори.',
      ],
      [
        'Дерев’яні галереї',
        [7.63, 6.58, 3],
        0.71,
        8,
        'Над зеленим схилом видно підкоси та настил дерев’яної галереї.',
      ],
      [
        'Надбрамна церква',
        [0, 13.56, 0.24],
        0.55,
        11,
        'Підніміть погляд від ряду напівкруглих арок до позолоченої бані.',
      ],
    ],
  }),
  monument({
    build: sophia,
    grounds: 'sophia',
    yaw: -0.54,
    tilt: 0.369,
    size: 32,
    height: 23,
    center: 6.84,
    egg: crystal([4.97, 0.83, -7.8], PI),
    details: [
      [
        'Головна баня',
        [0, 14.22, -0.3],
        0.43,
        12,
        'На центральній бані видно вертикальні ребра й перехід до маленької маківки.',
      ],
      [
        'Апсиди',
        [-5.86, 3.31, 6.55],
        -0.44,
        9,
        'Округлі виступи стін утворюють ритм із білих граней, вузьких вікон та зелених покриттів.',
      ],
      [
        'Зелені дахи',
        [6.91, 7.35, 4.32],
        0.62,
        10,
        'Нижні бані виступають над покрівлею бічних галерей. Змініть ракурс, щоб побачити наступний ярус.',
      ],
    ],
  }),
  monument({
    build: michael,
    grounds: 'michael',
    clock: true,
    yaw: 0.24,
    tilt: 0.305,
    size: 33,
    height: 23.4,
    center: 6.6,
    egg: bell([-11.46, 1.29, 5.32], -2.36),
    details: [
      [
        'Дзвіниця',
        [-7, 10.24, 7.23],
        0.35,
        11,
        'Між блакитними площинами й білими пілястрами вежі заховано круглий циферблат.',
      ],
      [
        'Золоті верхи',
        [3.28, 13.6, -2.51],
        0.45,
        14,
        'Велика центральна баня піднімається над меншими золотими верхами.',
      ],
      [
        'Портал',
        [3.18, 4.93, 3.91],
        0.12,
        9,
        'Арка входу й овальна ніша на фасаді розташовані на одній осі.',
      ],
    ],
  }),
]
