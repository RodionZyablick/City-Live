import { pigment } from '../mesh.js'
import {
  monument,
  stone,
  ivory,
  limestone,
  cream,
  bronze,
  slate,
  gold,
  walnut,
  iron,
  glass,
  copper,
  sides,
  row,
} from './studio.js'
import { clock, cupola, figure, crossFinial } from './ornament.js'
import { mask, mana, key } from './finds.js'
const { PI, sin, cos } = Math

function theatre(k) {
  const { part, box, plane, faces, bay, arch, column, roof, cornice, tiers, lantern } = k
  k.plinth(24, 21)
  part('Theatre wings and rusticated base')
  box(0, 4.85, -1.22, 18.28, 9.7, 13.11, cream)
  tiers(0, 0, -1.22, 18.28, 13.11, [
    [0.59, 0.18, stone],
    [3.28, 0.044, stone],
    [0.25, 0.178, limestone],
    [0.19, 0.23, ivory],
  ])
  cornice(0, 9.62, -1.22, 18.32, 13.13)
  roof(0, 9.89, -1.22, 18.93, 13.77, 1.39, 15.72, 9.48, slate)
  faces(0, -1.22, 18.4, 13.22, (f, w, side) => {
    if (side === 'front') return
    const n = w > 14 ? 9 : 7
    row(n, -w / 2 + 1.04, w / 2 - 1.04, (x, i) => {
      bay(f, x, 0.99, 0.904, 1.87, true)
      bay(f, x, 4.73, 1.11, 2.85, true, ivory, glass, true)
      bay(f, x, 8.32, 0.79, 0.717, false)
      if (i < n - 1) f.board(x + 0.934, 6.92, 0.115, 0.31, 5.35, 0.27, limestone)
    })
    if (side === 'side') f.board(0, 4.1, 0.084, w, 0.22, 0.24, ivory)
  })
  k.lathe(
    [0, 10.71, -2.14],
    [
      [4.11, 0],
      [3.88, 0.72],
      [3.25, 1.23],
      [1.67, 1.696],
      [0, 1.818],
    ],
    slate,
    32,
    [1, 1.11],
    true,
  )
  part('Central arcade')
  box(0, 5.14, 5.61, 18.55, 10.27, 2.17, limestone)
  for (let j = 0; j < 6; j++)
    box(0, (j + 0.5) * 0.118, 8.84 - j * 0.325, 12.91 - j * 0.23, 0.119, 0.84, stone)
  const f = plane(0, 6.714)
  for (const s of sides) {
    const x = 7.389 * s
    box(x, 5.11, 6.45, 3.85, 10.22, 1.74, stone)
    const w = plane(x, 7.329)
    for (let j = 0; j < 8; j++) w.board(0, 0.77 + j * 0.424, 0.025, 3.82, 0.088, 0.08, limestone)
    bay(w, 0, 1.08, 1.084, 2.024, false, ivory, glass, true)
    bay(w, 0, 5.14, 1.34, 2.728, true, ivory, glass, true)
    bay(w, 0, 8.72, 1.03, 0.848, false)
    figure(k, x, 5.06, 7.69, 2.38, ivory)
    for (const t of sides) column(x + t * 1.37, 4.22, 7.61, 5.76, 0.222, ivory, true)
    cornice(x, 10.18, 6.28, 3.81, 2.18)
    roof(x, 10.49, 6.28, 4.05, 2.5, 1.66, 2.19, 1.69, slate)
    box(x, 12.47, 6.41, 2.23, 0.91, 1.93, stone)
    cornice(x, 12.82, 6.41, 2.22, 1.88)
    figure(k, x, 13.16, 6.6, 2.28, bronze, true)
    figure(k, x + 0.59, 13.16, 6.66, 1.61)
    figure(k, x - 0.59, 13.16, 6.66, 1.37)
    lantern(7.85 * s, 0, 8.64, 3.21)
    lantern(10 * s, 0, 4, 2.44)
  }
  for (let i = -1; i <= 1; i++) {
    const x = i * 3.44
    bay(f, x, 0.643, 2.028, 2.65, false, ivory, walnut, true)
    bay(f, x, 4.51, 2.53, 4.57, true, ivory, glass, true)
    arch(f, x, 7.815, 1.515, 0.158, 0.317, limestone)
    if (i) figure(k, x, 4.66, 7.18, 2.7, bronze)
    else k.railing(plane(0, 7.65), 4.68, 1.572, 12)
    k.pediment(f, x, 3.32, 2.956, 0.391, ivory)
    k.box(x, 4.374, 7.024, 3.12, 0.283, 0.916, stone)
    k.bud([x, 9.44, 6.96], [0.168, 0.288, 0.236], gold)
    for (let j = 0; j < 5; j++) f.board(x - 1.14 + j * 0.57, 9.852, 0.13, 0.167, 0.292, 0.24, ivory)
  }
  for (let i = -1.5; i <= 1.5; i++) {
    const x = i * 3.44
    box(x, 2.18, 7.1, 0.918, 3.86, 1.155, stone)
    for (let j = 0; j < 6; j++) box(x, 0.701 + 0.532 * j, 7.15, 1, 0.12, 1.18, limestone)
    column(x, 4.3, 7.32, 5.68, 0.309, ivory, true)
    if (Math.abs(i) === 1.5)
      column(x + Math.sign(i) * 0.576, 4.3, 7.21, 5.68, 0.194, limestone, true)
    box(x, 10.61, 6.71, 0.89, 0.88, 1.42, limestone)
  }
  part('Entablature, sculptural frieze and winged figures')
  cornice(0, 3.91, 6.56, 18.93, 2.27)
  cornice(0, 10, 6.53, 19.42, 2.31)
  box(0, 11.04, 6.42, 11.31, 1.46, 2.04, cream)
  row(7, -4.84, 4.84, (x, i) => {
    if (i % 2) bay(plane(0, 7.46), x, 10.59, 0.684, 1.07, true, ivory)
    else k.oval([x, 11.27, 7.526], [0.36, 0.377, 0.168], gold)
  })
  cornice(0, 11.73, 6.34, 11.87, 2.48)
  k.pediment(plane(0, 7.51), 0, 12.07, 12.54, 2.03, ivory)
  row(11, -4.25, 4.25, (x, i) =>
    figure(k, x, 12.213, 7.68, 1.42 - 0.232 * Math.abs(x), i % 2 ? stone : ivory),
  )
  figure(k, 0, 14.069, 7.22, 2.763, bronze, true)
  for (const s of sides) {
    k.tree(s * 10.57, 0, -6, 4.6)
    k.tree(s * 10.48, 0, -2.12, 3.78)
  }
}

function hall(k) {
  const { part, box, roof, plane, faces, column, lantern, tree, cornice, bay } = k
  k.plinth(25, 21)
  part('Four wings around an open courtyard')
  function wing(x, z, w, d) {
    box(x, 3.1, z, w, 6.2, d, cream)
    box(x, 0.78, z, w + 0.053, 1.56, d + 0.053, stone)
    for (const y of [1.61, 4.94, 6.16]) box(x, y, z, w + 0.18, 0.107, d + 0.18, ivory)
    cornice(x, 6.15, z, w, d, limestone)
    roof(
      x,
      6.44,
      z,
      w + 0.47,
      d + 0.47,
      1.07,
      Math.max(0.19, w - 3.47),
      Math.max(0.19, d - 3.47),
      slate,
    )
    faces(x, z, w, d, (f, width, type) => {
      if (type === 'side' && w > d) return
      if (type !== 'side' && d > w) return
      const n = width > 16 ? 15 : 10
      row(n, -width * 0.5 + 0.774, width * 0.5 - 0.774, (u, i) => {
        for (let j = 0; j < 4; j++) {
          if (k.lite && j === 0 && i % 2) continue
          bay(
            f,
            u,
            [0.224, 1.928, 3.52, 5.25][j],
            j === 3 ? 0.463 : 0.651,
            j === 3 ? 0.61 : 1.115,
            j === 0,
            ivory,
            glass,
            j === 2,
          )
        }
        if (i % 2 === 0) f.board(u - 0.566, 3.316, 0.065, 0.133, 5.61, 0.155, limestone)
      })
    })
  }
  for (const s of sides) {
    wing(0, s * 5.83, 19.51, 3.92)
    wing(s * 7.795, 0, 3.92, 7.86)
  }
  for (const s of sides) {
    for (const t of sides) {
      const f = plane(s * 9.761, t * 5.83, (s * PI) / 2)
      for (const x of [-1.21, 0, 1.21])
        for (let j = 0; j < 4; j++) bay(f, x, 0.31 + j * 1.586, 0.65, 1.045, j === 0)
    }
    lantern(s * 3.61, 0, 9.15)
    tree(s * 7.42, 0, 8.74, 3.81)
    tree(s * 10.89, 0, -4.47, 4.26)
    tree(s * 10.89, 0, 1.15, 4.33)
    lantern(s * 5.64, 0, -8.67)
  }
  part('Loggia and civic balcony')
  box(0, 2.69, 7.895, 6.74, 5.238, 0.42, limestone)
  for (let j = -2; j <= 2; j++) {
    const x = j * 1.294
    bay(plane(0, 8.122), x, 0.11, 0.872, 1.893, true, limestone, walnut)
    bay(plane(0, 8.122), x, 2.62, 0.74, 2.08, false, ivory)
  }
  row(6, -3.233, 3.233, (u) => {
    column(u, 0.05, 8.73, 2.141, 0.166, stone)
    column(u, 2.37, 8.42, 2.65, 0.121, ivory)
  })
  box(0, 2.222, 8.52, 7.02, 0.245, 1.571, ivory)
  k.railing(plane(0, 9.227), 2.36, 3.416, 28, iron)
  cornice(0, 4.912, 8.034, 6.75, 1.412)
  part('Clock tower')
  const z = -0.31
  box(0, 6.16, z, 3.171, 12.32, 3.171, stone)
  box(0, 14.172, z, 2.687, 3.609, 2.687, ivory)
  for (const [y, w] of [
    [8.007, 3.17],
    [11.938, 3.21],
    [15.671, 2.83],
  ])
    cornice(0, y, z, w, w)
  faces(0, z, 3.171, 3.171, (f) => {
    bay(f, 0, 8.69, 0.57, 1.81, true, limestone, glass, true)
    for (const s of sides) f.board(s * 1.372, 9.62, 0.068, 0.251, 4.72, 0.15, limestone)
    row(7, -1.44, 1.44, (u) => f.board(u, 11.719, 0.119, 0.15, 0.311, 0.264, ivory))
    const t = k.wall(f.point(0, 0, 0.129), Math.atan2(f.point(0, 0, 1)[0], f.point(0, 0, 1)[2] - z))
    k.railing(t, 12.24, 1.744, 13, iron)
  })
  faces(0, z, 2.687, 2.687, (f) => {
    clock(k, f, 14.15, 0.711, iron, gold)
    for (const s of sides) f.board(s * 1.155, 14.146, 0.079, 0.204, 3.41, 0.171, limestone)
    row(7, -1.36, 1.36, (u) => f.board(u, 15.519, 0.097, 0.134, 0.26, 0.268, stone))
    row(9, -1.416, 1.416, (u) => f.board(u, 16.157, 0.068, 0.225, 0.371, 0.376, stone))
  })
  k.roof(0, 16.065, z, 2.52, 2.52, 0.48, 0.46, 0.46, slate)
  box(0, 17.41, z, 0.059, 2.09, 0.059, iron)
  k.moving((mesh, { elapsed: t }) => {
    const flag = (u, v) => [
      u,
      18.388 - 0.12 * u + v + u * 0.056 * sin(3.9 * t - 3 * u),
      z + 0.136 * u * sin(5.5 * t - u * 4.1 + 0.71 * v),
    ]
    for (let j = 0; j < 14; j++)
      for (const i of [0, 1]) {
        const a = j * 0.11,
          b = a + 0.11,
          y = -i * 0.393
        mesh.quad(
          flag(a, y),
          flag(a, y - 0.393),
          flag(b, y - 0.393),
          flag(b, y),
          pigment(i ? 0xffdb37 : 0x2881ce, 11),
        )
      }
  })
}

function dominican(k) {
  const { box, part, plane, faces, roof, bay, cornice, column, tree, lantern } = k
  k.plinth(23, 20)
  part('Monastery wings and bell tower')
  box(0, 2.59, -3.517, 19.41, 5.18, 6.8, stone)
  faces(0, -3.517, 19.41, 6.8, (f, w) => {
    const n = w > 10 ? 12 : 4
    row(n, -w / 2 + 0.93, w / 2 - 0.93, (x) => {
      bay(f, x, 0.62, 0.715, 1.454, false)
      bay(f, x, 2.79, 0.79, 1.854, true, ivory, glass, true)
    })
  })
  cornice(0, 5.05, -3.517, 19.41, 6.8)
  roof(0, 5.363, -3.517, 19.989, 7.25, 1.87, 16.72, 0.32, copper)
  const u = -7.07
  for (const [y, w, h] of [
    [0, 3.66, 4.76],
    [4.94, 3.09, 3.09],
  ]) {
    box(u, y + h / 2, 2, w, h, w, limestone)
    faces(u, 2, w, w, (f, width) => {
      bay(f, 0, y + 0.57, 0.94, h - 1.082, true, ivory, glass, true)
      for (const s of sides) f.board(s * width * 0.397, y + h / 2, 0.047, 0.256, h, 0.186, ivory)
    })
    cornice(u, y + h - 0.1, 2, w, w)
  }
  cupola(k, u, 8.194, 2, 1.827, 0.891, copper, ivory, 'helmet')
  part('Oval nave, paired orders and lantern')
  const x = 1.55,
    z = 0.61
  k.lathe(
    [x, 0, z],
    [
      [5.46, 0],
      [5.46, 0.62],
      [5.28, 0.71],
      [5.28, 6.51],
      [5.53, 6.57],
      [5.53, 6.91],
      [5.11, 7.095],
      [4.74, 7.765],
    ],
    limestone,
    32,
    [1, 1.089],
  )
  for (let j = 0; j < 16; j++) {
    const a = (PI * j) / 8
    const f = plane(x + 5.308 * sin(a), z + 5.75 * cos(a), a)
    bay(f, 0, 2.56, 1.174, 3.239, true, ivory, glass, true)
    column(x + 5.391 * sin(a + 0.18), 0.56, z + 5.906 * cos(a + 0.18), 5.92, 0.187, ivory)
  }
  const base = cupola(k, x, 7.461, z, 4.44, 3.79, copper, cream, 'round', 12)
  cupola(k, x, base - 0.07, z, 0.955, 1.42, copper, bronze, 'helmet')
  part('Curved Dominican entrance')
  for (const s of sides) {
    box(x + s * 2.81, 3.647, 5.51, 2.371, 7.294, 2.231, stone)
    for (const dx of [2.27, 3.13]) column(x + s * dx, 0.493, 6.936, 6.973, 0.31, ivory, true)
    figure(k, x + s * 3.33, 7.76, 6.51, 1.51, ivory)
    k.oval([x + s * 3.143, 7.559, 6.469], [1.12, 0.221, 0.966], limestone)
    lantern(x + s * 3.57, 0, 8.59)
    tree(s * 9.626, 0, 5.88, 4.47)
  }
  box(x, 3.804, 6.012, 4.16, 7.61, 1.571, limestone)
  const f = plane(x, 6.828)
  bay(f, 0, 0.291, 1.96, 3.472, true, ivory, walnut, true)
  bay(f, 0, 4.28, 1.526, 2.776, true, ivory, glass, true)
  k.pediment(f, 0, 3.784, 3.46, 0.783)
  k.pediment(f, 0, 7.57, 5.62, 1.64, ivory, stone)
  crossFinial(k, x, 9.222, 6.8, 1.005)
  k.oval([x, 8.137, 6.99], [0.458, 0.404, 0.169], gold)
  for (let i = 0; i < 4; i++)
    box(x, 0.048 + i * 0.076, 7.924 - 0.226 * i, 4.131, 0.114, 0.609, stone)
}

export const lviv = [
  monument({
    build: theatre,
    grounds: 'theatre',
    yaw: -0.316,
    tilt: 0.263,
    size: 32,
    height: 23,
    center: 6.71,
    egg: mask([7.36, 6.78, 7.98], 0),
    details: [
      [
        'Крилата постать',
        [0, 16.19, 7.26],
        0.18,
        8,
        'Центральна фігура над фронтоном тримає гілку. Збоку видно, як за плечима розходяться крила.',
      ],
      [
        'Три арки',
        [-3.46, 6.945, 7.36],
        -0.245,
        10,
        'Між подвійними колонами сховані ніші зі скульптурами.',
      ],
      [
        'Бічний павільйон',
        [7.42, 11.781, 7.466],
        0.71,
        10,
        'Простежте лінію карниза в напрямку наріжного павільйону зі скульптурною групою.',
      ],
    ],
  }),
  monument({
    build: hall,
    grounds: 'hall',
    clock: true,
    yaw: 0.37,
    tilt: 0.34,
    size: 33,
    height: 24,
    center: 6.93,
    egg: mana([-4.421, 0.593, -8.651], PI),
    details: [
      [
        'Циферблат',
        [0, 14.152, 1.19],
        0.36,
        6.87,
        'На всіх чотирьох гранях вежі є годинник. Стрілки показують київський час.',
      ],
      [
        'Відкрита галерея',
        [0, 2.326, 9.284],
        -0.27,
        10,
        'Балкон спирається на шість колон. За ними можна розгледіти ряд арок.',
      ],
      [
        'Карниз',
        [7.26, 5.76, 7.93],
        0.73,
        9.33,
        'Під дахом проходить вузька смуга вікон. Обійдіть будівлю, щоб побачити, як чотири крила оточують подвір’я.',
      ],
    ],
  }),
  monument({
    build: dominican,
    grounds: 'dominican',
    yaw: 0.482,
    tilt: 0.291,
    size: 30,
    height: 24.49,
    center: 7.52,
    egg: key([4.384, 0.696, -7.38], PI),
    details: [
      [
        'Ліхтар купола',
        [1.55, 16.819, 0.61],
        0.28,
        11.5,
        'На самій верхівці купола стоїть маленька башточка з вікнами. Архітектори називають її ліхтарем.',
      ],
      [
        'Парні колони',
        [4.16, 5.025, 7],
        0.364,
        9.564,
        'Пари колон обрамляють вхід і виступають уперед відносно стін храму.',
      ],
      [
        'Дзвіниця',
        [-7.07, 6.827, 3.746],
        -0.67,
        10.13,
        'Порівняйте малу баню над дзвіницею з великим куполом храму.',
      ],
    ],
  }),
]
