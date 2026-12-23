import { pigment } from '../mesh.js'
import {
  monument,
  stone,
  ivory,
  limestone,
  cream,
  slate,
  walnut,
  iron,
  glass,
  grass,
  gold,
  dark,
  sides,
  circle,
  row,
} from './studio.js'
import { figure } from './ornament.js'
import { boat, board, chest } from './finds.js'
const { PI, sin, cos } = Math

function opera(k) {
  const {
    part,
    box,
    plane,
    faces,
    roof,
    lathe,
    column,
    arch,
    bay,
    lantern,
    cornice,
    tree,
    railing,
  } = k
  k.plinth(26, 24)
  const n = 28,
    r = 9.03
  const z = -1.06
  part('Curved auditorium and ring of loggias')
  lathe(
    [0, 0, z],
    [
      [r + 0.26, 0],
      [r + 0.26, 0.372],
      [r, 0.496],
      [r, 3.29],
      [r + 0.175, 3.39],
      [r + 0.175, 3.634],
      [r, 3.68],
      [r, 8.442],
      [r + 0.238, 8.622],
      [r + 0.282, 8.827],
      [r, 9],
      [r, 9.535],
      [r + 0.295, 9.645],
    ],
    stone,
    n,
  )
  circle(n, (theta, i) => {
    const a = theta + PI / n
    const rad = r * cos(PI / n)
    if (cos(a) > 0.886 || cos(a) < -0.738) return
    const w = plane(rad * sin(a), z + rad * cos(a), a)
    bay(w, 0, 0.79, 1.076, 1.95, false, limestone, glass, true)
    bay(w, 0, 4.008, 1.256, 3.975, true, ivory, i % 3 ? glass : dark, true)
    if (i % 3 === 0)
      figure(k, (r + 0.224) * sin(a), 4.25, z + (r + 0.224) * cos(a), 2.19, ivory, false, a)
    const radius = r + 0.137
    column(radius * sin(theta), 3.714, z + radius * cos(theta), 4.69, 0.189, ivory, true)
    const edge = plane(radius * sin(theta), z + radius * cos(theta), theta)
    edge.board(0, 1.874, 0.012, 0.425, 2.973, 0.31, limestone)
    for (let j = 0; j < 6; j++) edge.board(0, 0.632 + 0.456 * j, 0.026, 0.45, 0.077, 0.342, stone)
    for (const u of [-0.59, 0, 0.59]) w.board(u, 8.433, 0.113, 0.197, 0.349, 0.323, ivory)
    w.board(0, 9.239, 0.043, 1.58, 0.297, 0.127, cream)
    if (i % 2 === 0)
      figure(k, 8.862 * sin(a), 9.662, z + 8.862 * cos(a), 1.322, limestone, false, a)
  })
  part('Ribbed auditorium dome')
  const profile = [
    [9.416, 0],
    [9.25, 0.248],
    [7.209, 0.442],
    [6.362, 1.503],
    [5.433, 2.151],
    [3.703, 2.538],
    [1.335, 2.726],
    [0, 2.771],
  ]
  lathe([0, 9.638, z], profile, slate, 56, [1, 1], true)
  circle(28, (a) =>
    k.tube(
      profile.slice(2, -1).map(([d, y]) => [sin(a) * d, 9.666 + y, z + cos(a) * d]),
      0.051,
      iron,
      5,
    ),
  )
  lathe(
    [0, 12.275, z],
    [
      [1.106, 0],
      [0.918, 0.29],
      [0.781, 1.02],
      [0.98, 1.113],
      [0.57, 1.442],
      [0, 1.73],
    ],
    slate,
    16,
  )
  k.oval([0, 14.19, z], [0.212, 0.196, 0.212], gold)
  part('Stage house and rear wings')
  box(0, 4.897, -6.921, 14.146, 9.794, 7.56, limestone)
  faces(0, -6.921, 14.146, 7.56, (w, width, side) => {
    if (side === 'front') return
    row(width > 10 ? 8 : 4, -width * 0.5 + 0.87, width * 0.5 - 0.87, (x) => {
      bay(w, x, 1.154, 0.847, 1.73, false)
      bay(w, x, 4.23, 1.185, 3.327, true, ivory, glass, true)
      bay(w, x, 8.296, 0.663, 0.73, false)
    })
  })
  cornice(0, 9.69, -6.921, 14.15, 7.621)
  roof(0, 10, -6.921, 14.69, 8.13, 1.71, 10.282, 3.45, slate)
  part('Deep proscenium and carriage entrance')
  for (const s of sides) {
    box(3.14 * s, 5.34, 8.154, 2.614, 10.68, 4.514, limestone)
    for (let j = 0; j < 8; j++) box(3.14 * s, 0.45 + 0.4 * j, 8.19, 2.724, 0.318, 4.596, stone)
    for (const dx of [2.387, 3.694]) {
      column(dx * s, 3.767, 10.48, 6.321, 0.338, ivory, true)
      box(dx * s, 3.482, 10.48, 1.035, 0.481, 0.956, ivory)
    }
    for (const dz of [7.622, 9.33]) column(4.445 * s, 3.73, dz, 6.124, 0.287, ivory, true)
    const side = plane(s * 4.472, 8.411, (s * PI) / 2)
    bay(side, 0, 4.336, 1.281, 3.972, true, ivory, glass, true)
    bay(plane(3.11 * s, 10.438), 0, 0.558, 0.927, 1.984, true, limestone, glass)
    lantern(s * 5.689, 0, 9.977, 3.16)
    lantern(s * 10.75, 0, 2.25, 2.418)
    for (const u of [-8.14, -4.31, 5.07]) tree(s * 10.985, 0, u, 3.54 + k.rng() * 1.41)
  }
  box(0, 5.263, 7.899, 4.17, 10.527, 0.619, stone)
  const port = plane(0, 10.436)
  arch(port, 0, 1.637, 1.848, 0.264, 0.173, ivory)
  arch(port, 0, 8.118, 1.894, 0.243, 0.214, ivory)
  for (const y of [1.626, 8.112]) {
    const d = 1.846
    const max = y < 3 ? 3.637 : 10.69
    for (let i = 0; i < 24; i++) {
      const x = (j) => d * cos((PI * j) / 24),
        top = (j) => y + d * sin((PI * j) / 24)
      const p = (j, t) => [x(j), top(j), t]
      k.quad(p(i, 8.189), p(i + 1, 8.189), p(i + 1, 10.432), p(i, 10.432), stone, 0.84)
      k.quad(
        p(i + 1, 10.429),
        p(i, 10.429),
        [x(i), max, 10.429],
        [x(i + 1), max, 10.429],
        limestone,
      )
    }
  }
  bay(plane(0, 8.219), 0, 0.102, 2.946, 3.103, true, ivory, walnut)
  bay(plane(0, 8.219), 0, 4.148, 2.675, 5.093, true, ivory, glass, true)
  box(0, 3.518, 9.139, 9.125, 0.34, 3.27, ivory)
  railing(plane(0, 10.434), 3.793, 1.972, 16)
  cornice(0, 10.481, 8.262, 9.421, 4.678)
  box(0, 11.279, 8.37, 8.82, 0.953, 4.292, limestone)
  k.pediment(plane(0, 10.553), 0, 11.138, 8.129, 1.12)
  for (const u of [-3.77, -2.36, 0, 2.36, 3.77]) {
    const y = u ? 11.866 : 12.306
    figure(k, u, y, 10.018, u ? 1.406 : 2.241, ivory, !u)
    box(u, y - 0.14, 10.013, 0.92, 0.29, 0.89, stone)
  }
  for (let i = 0; i < 3; i++)
    box(0, 0.048 + i * 0.098, 11.721 - i * 0.299, 8.91, 0.119, 0.59, stone)
}

const granite = pigment(0xbcb0a2, 1)
export const flights = [12, 20, 20, 20, 20, 20, 20, 20, 20, 20]
function stairs(k) {
  const { box, part, tree, plane, lantern } = k
  const step = 0.106,
    rise = 0.0335,
    gap = 1.102
  const length = 192 * step + 9 * gap
  const width = (t) => 5.65 - ((5.65 - 3.2697) * t) / length
  let at = 0,
    y = 0
  part('Tapered granite flights')
  function slab(run, index) {
    const z = length / 2 - at - run / 2,
      w = width(at + run / 2)
    const top = y - 0.034
    box(0, top, z, w, 0.068, run + 0.003, granite, index % 2 ? 1 : 0.952)
    if (!k.lite) box(0, y - 0.015, z + run * 0.5, w, 0.025, 0.011, limestone)
    at += run
  }
  for (let flight = 0; flight < flights.length; flight++) {
    const start = at,
      y0 = y
    for (let i = 0; i < flights[flight]; i++) {
      y += rise
      slab(step, i)
    }
    const stop = at
    if (flight < flights.length - 1) slab(gap, 0)
    const z = length / 2 - (start + at) / 2
    // Sloped stone cheeks border each flight. Landings have horizontal caps.
    for (const s of sides) {
      const edge = (t, h, dx) => [(width(t) / 2 + dx) * s, h, length / 2 - t]
      for (const [a, b, h1, h2] of [
        [start, stop, y0, y],
        [stop, at, y, y],
      ]) {
        if (b === a) continue
        for (const offset of [0, 0.492])
          k.quad(
            edge(a, h1 - 0.03, offset),
            edge(b, h2 - 0.03, offset),
            edge(b, h2 + 0.304, offset),
            edge(a, h1 + 0.304, offset),
            stone,
          )
        k.beam(edge(a, h1 + 0.31, 0.247), edge(b, h2 + 0.31, 0.247), 0.552, 0.07, limestone)
        k.quad(
          edge(a, h1 - 0.022, 0.494),
          edge(a, -0.42, 0.494),
          edge(b, -0.42, 0.494),
          edge(b, h2 - 0.022, 0.494),
          stone,
        )
      }
      const platform = flight === flights.length - 1 ? stop : stop + gap * 0.52
      const [x, , v] = edge(platform, y, 0.264)
      box(x, y + 0.211, v, 0.646, 0.46, 0.613, limestone)
      box(x, y + 0.465, v, 0.716, 0.076, 0.704, ivory)
      if (flight % 2 === 0) lantern(x, y + 0.5, v, 1.327)
      const flank = (width(at) / 2 + 2.431) * s
      box(flank, y * 0.5 - 0.284, z, 3.916, y + 0.31, at - start + 0.023, stone)
      box(flank, y - 0.092, z, 3.961, 0.18, at - start + 0.018, grass)
      tree(flank + s * 0.541, y, z, 1.8 + k.rng() * 1.24)
      tree(flank - s * 0.539, y, z - 0.711, 1.347 + k.rng() * 0.981)
      if (flight >= 3) {
        const face = plane(s * (Math.abs(flank) + 1.962), z, (s * PI) / 2)
        k.bay(face, 0, -0.316, 1.64, y - 0.123, true, limestone, dark)
      }
    }
    box(0, (y0 - 0.52) / 2, z, width(start) + 0.01, y0 + 0.44, at - start, stone)
    // Hold the treads above the retaining mass, including the first riser.
  }
  part('Upper boulevard and lower square')
  for (const [z, h, w, d] of [
    [length * 0.5 + 1.579, 0, 14.21, 3.173],
    [-length * 0.5 - 1.84, y, 12.91, 3.708],
  ]) {
    box(0, h / 2 - 0.269, z, w, h + 0.54, d, stone)
    for (const s of sides) lantern(w * 0.37 * s, h, z, 1.94)
  }
  box(0, -0.558, -0.13, 13.46, 0.311, 37.734, iron)
  box(0, y + 0.473, -length * 0.5 - 1.91, 1.245, 0.961, 1.227, granite)
  box(0, y + 0.932, -length * 0.5 - 1.91, 1.452, 0.133, 1.453, limestone)
  figure(k, 0, y + 1.015, -length * 0.5 - 1.91, 1.295, iron)
}

function palace(k) {
  const { part, box, column, tree, lantern, roof, faces, bay, cornice, railing } = k
  k.plinth(25, 19.5)
  for (const s of sides) {
    box(10.401 * s, 0.029, -0.52, 3.364, 0.056, 15.826, grass)
    for (const z of [-6, -3.36, 3.28, 6.22]) tree(s * 10.81, 0, z, 3.73 + k.rng() * 1.908)
    lantern(s * 5.134, 0, 8.436)
  }
  part('Palace and upper terrace')
  box(0, 3.904, -1.486, 15.26, 7.821, 10.234, cream)
  box(0, 0.284, -1.486, 15.473, 0.568, 10.481, stone)
  faces(0, -1.486, 15.26, 10.234, (f, w, side) => {
    const count = w > 13 ? 7 : 5
    row(count, -w * 0.5 + 1.294, w * 0.5 - 1.294, (u, i) => {
      const entrance = side === 'front' && i === 3
      bay(
        f,
        u,
        entrance ? 0.577 : 1.297,
        1.078,
        entrance ? 3.19 : 2.582,
        true,
        ivory,
        entrance ? walnut : glass,
        true,
      )
      bay(f, u, 5.976, 1.032, 1.135, false, ivory, glass)
      if (i < count - 1) f.board(u + 1.029, 2.963, 0.097, 0.372, 4.708, 0.198, limestone)
    })
    f.board(0, 5.424, 0.044, w, 0.144, 0.26, ivory)
  })
  cornice(0, 7.776, -1.486, 15.31, 10.32)
  roof(0, 8.068, -1.486, 15.898, 10.77, 0.683, 10.91, 5.758, slate)
  faces(0, -1.486, 15.31, 10.322, (f, w) => railing(f, 8.081, w * 0.5, Math.round(w * 2.5)))
  for (const x of [-5.85, 5.85]) {
    box(x, 8.941, -4.19, 0.693, 1.615, 0.55, limestone)
    box(x, 9.779, -4.19, 0.879, 0.149, 0.755, ivory)
  }
  part('Wraparound portico with rounded corners')
  box(0, 0.26, 4.732, 15.652, 0.49, 4.511, stone)
  box(0, 5.318, 4.832, 15.732, 0.493, 4.149, ivory)
  box(0, 5.595, 4.832, 15.789, 0.116, 4.271, limestone)
  row(8, -7.326, 7.326, (x) => column(x, 0.525, 6.364, 4.62, 0.268, ivory, true))
  for (const s of sides) {
    box(s * 8.442, 0.251, -1.662, 1.987, 0.49, 10.992, stone)
    box(s * 8.442, 5.328, -1.622, 2.038, 0.483, 11.152, ivory)
    box(s * 8.442, 5.586, -1.622, 2.061, 0.118, 11.238, limestone)
    row(6, -6.394, 3.663, (z) => column(s * 8.938, 0.492, z, 4.788, 0.26, ivory, true))
    const center = 7.211 * s,
      cz = 4.746
    const p = (a, t, h) => [center + s * t * sin(a), h, cz + t * cos(a)]
    for (let i = 0; i < 16; i++) {
      const a = (PI * i) / 32,
        b = a + PI / 32
      for (const [y, h, r] of [
        [0, 0.514, 2.228],
        [5.094, 5.52, 2.239],
        [5.522, 5.648, 2.293],
      ]) {
        k.quad(p(a, r, y), p(b, r, y), p(b, r, h), p(a, r, h), ivory)
        k.triangle(p(0, 0, h), p(a, r, h), p(b, r, h), limestone)
      }
    }
    column(s * 8.583, 0.502, 5.667, 4.659, 0.267, ivory, true)
  }
  for (let i = 0; i < 6; i++)
    box(0, 0.047 + 0.087 * i, 8.49 - 0.269 * i, 7.01, 0.095, 0.382, limestone)
}
export const odesa = [
  monument({
    build: opera,
    grounds: 'opera',
    yaw: 0.67,
    tilt: 0.262,
    size: 34,
    height: 23.12,
    center: 5.87,
    egg: boat([-6.02, 0.419, 7.666], -0.69),
    details: [
      [
        'Головна арка',
        [0, 7.782, 10.37],
        0.29,
        12,
        'Змініть кут огляду, щоб за парами колон роздивитися склепіння над балконом.',
      ],
      [
        'Радіальна галерея',
        [8.19, 6.37, 3.21],
        1.04,
        9.5,
        'Спробуйте простежити поглядом лінію аркових вікон. У кожного свій напрямок, адже фасад вигнутий.',
      ],
      [
        'Покрівля',
        [1.27, 12.36, -0.21],
        0.94,
        12.5,
        'Погляньте згори на ребра металевої покрівлі, що променями розходяться від ліхтаря.',
        0.59,
      ],
    ],
  }),
  monument({
    build: stairs,
    grounds: 'stairs',
    openAir: true,
    yaw: 0.69,
    tilt: 0.507,
    size: 40,
    height: 29,
    center: 3.18,
    span: 25,
    egg: board([1.93, 0.398, 14.54], 0.14, 0.31),
    details: [
      [
        'Підніжжя',
        [0, 0.237, 14.479],
        0.01,
        11.53,
        'Знизу видно розширення маршу до порту. З цього ракурсу майданчики майже не видно.',
      ],
      [
        'Майданчики',
        [0.71, 3.37, 0.42],
        1.16,
        12.618,
        'Збоку стає видно горизонтальні майданчики. У моделі можна порахувати 192 сходинки в десяти маршах.',
      ],
      [
        'Верхній майданчик',
        [0, 5.02, -8.45],
        2.97,
        9.95,
        'З верхнього майданчика подивіться в напрямку порту. Ряди дерев підкреслюють перспективу.',
        0.74,
      ],
    ],
  }),
  monument({
    build: palace,
    grounds: 'palace',
    yaw: -0.654,
    tilt: 0.289,
    size: 32,
    height: 19.91,
    center: 3.976,
    egg: chest([8.16, 0.912, -1.267], PI / 2),
    details: [
      [
        'Вхід',
        [0, 3.119, 6.331],
        -0.28,
        11.921,
        'Пологі сходи виводять у затінок портика. За колонами видно двері головного входу.',
      ],
      [
        'Бічна колонада',
        [-8.956, 3.767, -1.491],
        -1.179,
        11.589,
        'На розі прямий карниз переходить у заокруглений, а колони продовжуються вздовж бічного фасаду.',
      ],
      [
        'Балюстрада',
        [4.769, 8.352, 3.667],
        0.51,
        9.641,
        'Уздовж даху чергуються невеликі балясини й масивніші опори.',
      ],
    ],
  }),
]
