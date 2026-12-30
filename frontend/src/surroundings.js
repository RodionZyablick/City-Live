import { pigment, seeded } from './mesh.js'
import { roundMesh } from './solids.js'

const { PI, sin, cos } = Math
const sides = [-1, 1]

// The buildings have different material palettes. Street objects use a common
// range beginning at 20 in both the depth pass and the visible mesh.
function streetKit(mesh, lite, lamps) {
  const { beam, wall, quad, bud } = mesh
  const { oval, lathe } = roundMesh(mesh, lite)
  const random = seeded(19247)
  const scatter = seeded(5281)
  const iron = pigment(0x29383b, 20),
    oak = pigment(0x9d613c, 21),
    stone = pigment(0xd2bfa5, 22)
  const brass = pigment(0xc7964c, 25),
    glass = pigment(0xffe9ae, 26),
    soil = pigment(0x524439, 27)
  const leaves = [0x3a612c, 0x719841, 0x274d39, 0x99a84d, 0x437147].map((c) => pigment(c, 23))
  const petals = [0xffecd0, 0xd44357, 0x9886e1, 0xea9841].map((c) => pigment(c, 24))
  function bench(x, y, z, yaw = 0, length = 2.6) {
    const { point, board } = wall([x, y, z], yaw)
    for (const side of sides) {
      const dx = side * length * 0.375
      board(dx, 0.43, 0, 0.085, 0.095, 0.78, iron)
      for (const sign of sides) {
        beam(point(dx, 0.43, sign * 0.19), point(dx, 0.038, sign * 0.324), 0.083, 0.094, iron)
        board(dx, 0.038, sign * 0.324, 0.16, 0.076, 0.155, iron)
      }
      beam(point(dx, 0.37, -0.274), point(dx, 1.045, -0.43), 0.079, 0.082, iron)
      if (!lite) {
        board(dx, 0.745, -0.024, 0.074, 0.071, 0.68, iron)
        beam(point(dx, 0.445, 0.21), point(dx, 0.742, 0.29), 0.059, 0.072, iron)
      }
    }
    for (let i = 0; i < 4; i++) {
      board(0, 0.515, i * 0.169 - 0.242, length, 0.078, 0.145, oak, 0.86 + i * 0.047)
      if (i < 3) {
        board(0, 0.675 + i * 0.175, -0.291 - i * 0.041, length, 0.144, 0.075, oak, 1 - i * 0.046)
        if (!lite)
          for (const s of sides)
            board(
              length * 0.375 * s,
              0.675 + i * 0.175,
              -0.25 - i * 0.041,
              0.036,
              0.036,
              0.014,
              brass,
            )
      }
    }
    board(0, 0.26, 0, length * 0.76, 0.057, 0.068, iron)
  }

  function lamp(x, y, z) {
    const at = [x, y, z]
    lathe(
      at,
      [
        [0.24, 0],
        [0.24, 0.14],
        [0.19, 0.17],
        [0.146, 0.24],
        [0.125, 0.69],
        [0.148, 0.73],
        [0.078, 0.84],
        [0.061, 2.77],
        [0.15, 2.88],
        [0.25, 2.95],
      ],
      iron,
      lite ? 6 : 10,
    )
    lathe(
      at,
      [
        [0.2, 2.94],
        [0.31, 3.5],
        [0, 3.5],
      ],
      glass,
      6,
    )
    lathe(
      at,
      [
        [0.371, 3.48],
        [0.366, 3.56],
        [0.31, 3.57],
        [0.082, 3.81],
        [0.036, 3.93],
        [0, 3.95],
      ],
      iron,
      6,
    )
    lamps.push(x, y + 3.22, z)
    for (let j = 0; j < 6; j++) {
      const a = (j * PI) / 3
      beam(
        [x + 0.211 * sin(a), y + 2.93, z + 0.211 * cos(a)],
        [x + 0.319 * sin(a), y + 3.54, z + 0.319 * cos(a)],
        0.031,
        0.031,
        iron,
      )
    }
    if (!lite) {
      for (const [r, h] of [
        [0.15, 0.71],
        [0.108, 2.79],
        [0.26, 2.94],
        [0.366, 3.526],
      ])
        lathe(
          at,
          [
            [r, h],
            [r, h + 0.035],
          ],
          brass,
          6,
        )
      bud([x, y + 3.945, z], [0.075, 0.103, 0.075], brass)
    }
  }

  // Each plant has a dense core, angled leaves and separate petals. Their
  // positions are seeded once, so switching the time of day never replants a bed.
  function plant(x, y, z, r, flower) {
    const paint = leaves[Math.floor(random() * 3)]
    if (lite) {
      bud([x, y + r * 0.53, z], [r, r * 0.78, r], paint)
      if (flower != null) bud([x, y + r * 1.32, z], [r * 0.44, r * 0.43, r * 0.44], petals[flower])
      return
    }
    // A low rounded cushion hides the soil under the arching leaves.
    oval([x, y + 0.34 * r, z], [r * 0.8, 0.5 * r, r * 0.8], leaves[2], {
      sides: 9,
      rows: 5,
      rough: 0.16,
    })
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4 + scatter() * 0.7
      const u = sin(a),
        v = cos(a)
      // Inner leaves stand up, outer ones bend over the rim.
      const out = Math.sqrt((i + 0.5) / 26)
      const reach = r * (0.3 + 0.78 * out),
        rise = r * (1.42 - 0.72 * out + 0.2 * scatter())
      const half = r * (0.1 + 0.07 * scatter())
      const at = (t, side, h) => [x + u * reach * t + v * side, y + h, z + v * reach * t - u * side]
      quad(
        at(0.12, 0, r * 0.3),
        at(0.62, half, rise),
        at(1, 0, rise * (0.62 + 0.3 * scatter())),
        at(0.62, -half, rise),
        leaves[(i + Math.floor(scatter() * 2)) % 5],
        0.8 + 0.25 * scatter(),
      )
    }
    if (flower == null) return
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4 + 0.5,
        out = r * 0.86 * Math.sqrt((i + 0.4) / 7)
      const u = sin(a),
        v = cos(a)
      const h = y + r * (1.62 - 0.5 * (out / r) + 0.22 * scatter())
      const radius = r * (0.17 + 0.05 * scatter())
      const lean = 0.55 * (out / r)
      // The bloom faces up and slightly away from the middle of the plant.
      const petal = (k, d, lift) => {
        const across = Math.cos(k) * d,
          along = Math.sin(k) * d
        return [
          x + u * (out + along + lift * lean) + v * across,
          h - along * lean + lift,
          z + v * (out + along + lift * lean) - u * across,
        ]
      }
      const foot = [x + u * out * 0.5, y + r * 0.6, z + v * out * 0.5]
      const stem = 0.035 * r
      quad(
        [foot[0] - v * stem, foot[1], foot[2] + u * stem],
        petal(PI, stem, 0),
        petal(0, stem, 0),
        [foot[0] + v * stem, foot[1], foot[2] - u * stem],
        leaves[0],
      )
      for (let k = 0; k < 6; k++) {
        const b = (k * PI) / 3
        quad(
          petal(b, radius * 0.1, 0),
          petal(b + 0.46, radius * 0.72, radius * 0.24),
          petal(b, radius * 1.12, radius * 0.3),
          petal(b - 0.46, radius * 0.72, radius * 0.24),
          petals[flower],
          k % 2 ? 1 : 0.9,
        )
      }
      const middle = (k) => petal((k * PI) / 2, radius * 0.26, radius * 0.17)
      quad(middle(0), middle(1), middle(2), middle(3), petals[3])
    }
  }
  function urn(x, y, z, color = 1, r = 0.49) {
    const at = [x, y, z]
    lathe(
      at,
      [
        [0.59, 0],
        [0.61, 0.18],
        [0.39, 0.29],
        [0.29, 0.55],
        [0.79, 0.94],
        [0.88, 1.39],
        [1, 1.45],
        [1, 1.64],
        [0.82, 1.64],
        [0.82, 1.49],
        [0, 1.49],
      ].map(([a, b]) => [a * r, b * r]),
      stone,
      lite ? 7 : 12,
    )
    plant(x, y + 1.48 * r, z, 1.03 * r, color)
    if (!lite)
      for (let i = 0; i < 3; i++)
        plant(
          x + r * 0.6 * sin(i * 2.1),
          y + 1.62 * r,
          z + r * 0.6 * cos(i * 2.1),
          0.54 * r,
          (color + (i % 2)) % 4,
        )
  }
  function pigeons(x, y, z, scale = 1) {
    if (lite) return
    const wing = pigment(0x536170, 29),
      silver = pigment(0xa6aab0, 29),
      neck = pigment(0x315454, 29)
    for (const [dx, dz, a] of [
      [-0.37, 0.15, 0.7],
      [0.59, -0.28, -1.9],
      [0.87, 0.46, -0.47],
    ]) {
      const { point } = wall([x + scale * dx, y, z + scale * dz], a)
      const p = (a, b, c) => point(a * scale, b * scale, c * scale)
      const plumage = (center, size, color) =>
        oval(
          center,
          size.map((v) => v * scale),
          color,
          { sides: 6, rows: 3, yaw: a },
        )
      plumage(p(0, 0.202, 0), [0.107, 0.109, 0.195], silver)
      plumage(p(0, 0.322, 0.127), [0.084, 0.105, 0.084], neck)
      beam(p(0, 0.337, 0.15), p(0, 0.32, 0.255), 0.031 * scale, 0.031 * scale, brass)
      beam(p(0, 0.23, -0.052), p(0, 0.176, -0.318), 0.117 * scale, 0.04 * scale, wing)
      for (const s of sides) {
        plumage(p(s * 0.078, 0.227, -0.041), [0.055, 0.08, 0.149], wing)
        beam(p(s * 0.042, 0.142, 0), p(s * 0.055, 0.005, 0.034), 0.019 * scale, 0.02 * scale, brass)
      }
    }
  }
  return {
    bench,
    lamp,
    urn,
    plant,
    pigeons,
    iron,
    oak,
    brass,
    stone,
    soil,
    lathe,
    random,
    beam,
    wall,
    quad,
  }
}

// The round terrace has a clear path through the front and the eight columns.
// Work in angles measured from the entrance (+Z), matching the masonry steps.
function overlook(kit, lite) {
  const { bench, lamp, urn, plant, pigeons, lathe, stone, soil, quad, random } = kit
  const point = (r, y, t) => [r * sin(t), y, r * cos(t)]
  const level = -1.32
  lathe(
    [0, level, 0],
    [
      [8.17, -0.345],
      [8.38, -0.25],
      [8.38, -0.073],
      [8.31, -0.015],
      [6.99, -0.015],
    ],
    stone,
    lite ? 56 : 112,
  )
  function segment(a, b, inner, outer, bottom, top, paint) {
    const end = (t) => [
      point(inner, bottom, t),
      point(inner, top, t),
      point(outer, top, t),
      point(outer, bottom, t),
    ]
    const l = end(a),
      r = end(b)
    quad(l[3], l[2], l[1], l[0], paint, 0.79)
    quad(...r, paint, 0.79)
    for (let i = 0; i < 3; i++) quad(l[i], l[i + 1], r[i + 1], r[i], paint, i === 1 ? 1 : 0.89)
  }
  const paving = lite ? 56 : 80
  for (let i = 0; i < paving; i++)
    segment(
      (i * 2 * PI) / paving + 0.001,
      ((i + 1) * 2 * PI) / paving - 0.001,
      7.02,
      8.31,
      level - 0.028,
      level,
      stone,
    )
  for (const s of sides) {
    const at = (r, t) => point(r, level, s * t)
    bench(...at(7.65, 0.535), s * 0.535, 2.65)
    lamp(...at(7.66, 0.816))
    urn(...at(7.61, 0.235), s === 1 ? 2 : 1, 0.47)
    for (let i = 0; i < 16; i++) {
      const t = 0.906 + i * 0.094
      const start = s > 0 ? t : -t - 0.094
      for (const r of [7.04, 8.14])
        segment(start + 0.001, start + 0.093, r, r + 0.154, level, level + 0.224, stone)
      segment(start, start + 0.094, 7.19, 8.14, level, level + 0.174, soil)
      const a = s * (t + 0.047)
      plant(...point(7.8, level + 0.153, a), 0.38 + 0.17 * random(), i % 4 === 1 ? 2 : null)
      plant(
        ...point(7.394, level + 0.17, a + 0.019),
        0.273 + random() * 0.108,
        [0, 1, 2, 2, 0, 1][i % 6],
      )
    }
    for (const a of [0.906, 2.397]) {
      const start = s === 1 ? a : -a - 0.013
      segment(start, start + 0.013, 7.04, 8.29, level, level + 0.223, stone)
    }
  }
  pigeons(-1.76, -0.99, 4.1)
}

function farm({ wall, beam, lathe, oak, iron, random }, lite) {
  for (const s of sides) {
    const { point, board } = wall([s * 11.45, 0, 0], (-s * PI) / 2)
    for (let i = -5; i <= 5; i++)
      board(i * 1.03, 0.56, 0, 0.15, 1.13 + random() * 0.17, 0.135, oak, 0.73)
    for (let row = 0; row < (lite ? 4 : 8); row++) {
      const h = 0.16 + row * (lite ? 0.246 : 0.121)
      for (let i = -5; i < 5; i++) {
        const d = (i + row) % 2 === 0 ? 0.112 : -0.112
        beam(
          point(i * 1.03, h, d),
          point((i + 1) * 1.03, h, -d),
          0.084,
          0.09,
          oak,
          0.73 + 0.38 * random(),
        )
      }
    }
  }
  const pos = [8.56, 0, 7.17]
  lathe(
    pos,
    [
      [0.422, 0],
      [0.49, 0.32],
      [0.51, 0.73],
      [0.443, 1.23],
      [0, 1.23],
    ],
    oak,
    14,
  )
  for (const [y, r] of [
    [0.09, 0.458],
    [0.467, 0.516],
    [1.09, 0.478],
  ])
    lathe(
      pos,
      [
        [r, y],
        [r, y + 0.076],
      ],
      iron,
      14,
    )
}
function cafe({ wall, lathe, iron, oak, quad, beam }, x, z) {
  const at = [x, 0, z]
  lathe(
    at,
    [
      [0.32, 0],
      [0.32, 0.09],
      [0.062, 0.16],
      [0.052, 2.66],
      [0, 2.703],
    ],
    iron,
    8,
  )
  lathe(
    at,
    [
      [0.55, 0.784],
      [0.55, 0.85],
      [0, 0.85],
    ],
    oak,
    14,
  )
  // A porcelain cup and saucer on either side of the umbrella pole.
  for (const s of sides) {
    const cup = [x + s * 0.31, 0.855, z + s * 0.14]
    lathe(
      cup,
      [
        [0.146, 0],
        [0.146, 0.02],
        [0.061, 0.02],
        [0.087, 0.164],
        [0.072, 0.164],
        [0.072, 0.137],
      ],
      pigment(0xf8edd2, 22),
      9,
    )
    lathe(
      cup,
      [
        [0.072, 0.138],
        [0, 0.138],
      ],
      pigment(0x381c14, 27),
      9,
    )
  }
  const stripes = [pigment(0xffeac3, 28), pigment(0x973d2f, 28)]
  const p = (r, h, i) => [x + r * sin((i * PI) / 6), h, z + r * cos((i * PI) / 6)]
  for (let i = 0; i < 12; i++) {
    quad(
      p(0.028, 2.65, i),
      p(1.32, 2.204, i),
      p(1.32, 2.204, i + 1),
      p(0.028, 2.65, i + 1),
      stripes[i % 2],
    )
    quad(
      p(1.32, 2.204, i),
      p(1.32, 2.069, i),
      p(1.32, 2.069, i + 1),
      p(1.32, 2.204, i + 1),
      stripes[i % 2],
    )
  }
  for (const s of sides) {
    const { point, board } = wall([x + s * 0.795, 0, z], (-s * PI) / 2)
    board(0, 0.47, 0, 0.491, 0.063, 0.48, oak)
    board(0, 0.87, -0.23, 0.49, 0.232, 0.045, oak)
    for (const dir of sides) {
      beam(point(dir * 0.19, 0.94, -0.227), point(dir * 0.19, 0, -0.227), 0.043, 0.045, iron)
      beam(point(dir * 0.19, 0.45, 0.2), point(dir * 0.19, 0, 0.2), 0.043, 0.045, iron)
    }
  }
}

function chains({ lathe, iron, beam, brass }, x, y, z, angle, count, span) {
  const at = (i, h) => [x + sin(angle) * i * span, y + h, z + cos(angle) * i * span]
  for (let i = 0; i < count; i++) {
    lathe(
      at(i, 0),
      [
        [0.16, 0],
        [0.16, 0.125],
        [0.081, 0.182],
        [0.081, 0.74],
        [0.112, 0.8],
        [0, 0.87],
      ],
      iron,
      7,
    )
    lathe(
      at(i, 0),
      [
        [0.105, 0.69],
        [0.105, 0.742],
      ],
      brass,
      7,
    )
    if (!i) continue
    const cable = (t) => at(i - 1 + t, 0.68 - 0.88 * t * (1 - t))
    for (let j = 0; j < 6; j++) beam(cable(j / 6), cable((j + 1) / 6), 0.035, 0.035, iron)
  }
}

// Place objects on the actual paving, clear of the doors, stairs and markers.
export function furnish(mesh, place, lite, lamps = []) {
  mesh.part('Street details')
  const kit = streetKit(mesh, lite, lamps)
  const { bench, urn, pigeons, lamp, plant } = kit
  switch (place) {
    case 'altanka':
      overlook(kit, lite)
      break
    case 'estate':
      farm(kit, lite)
      break
    case 'halushka':
      for (const s of sides) {
        urn(s * 7.38, 0, 2.75, 3, 0.74)
        urn(s * 7.38, 0, -2.75, 1, 0.63)
      }
      pigeons(-2.24, 0.006, 6.02, 1.37)
      break
    case 'museum':
      for (const s of sides) {
        lamp(s * 3.85, 0.025, 5.94)
        bench(s * 10.73, 0.025, 4.73)
        urn(s * 14.98, 0.025, 5.21, 2, 0.689)
      }
      break
    case 'glory':
      for (let i = 0; i < 4; i++) {
        const a = ((i + 0.25) * PI) / 2
        bench(9.337 * sin(a), 0, 9.337 * cos(a), a + PI, 2.22)
        lamp(8.973 * sin(a + 0.22), 0, 8.973 * cos(a + 0.22))
      }
      break
    case 'golden':
      for (const s of sides) {
        chains(kit, 4.5 * s, 0, 7.62, (s * PI) / 2, 4, 1.45)
        urn(s * 2.93, 0, -6.88, 0, 0.573)
      }
      pigeons(0.38, 0.009, 6.19)
      break
    case 'sophia':
      for (const s of sides) {
        bench(s * 7.07, 0, 8.48)
        urn(s * 9.31, 0.054, 8.25, 2, 0.66)
        for (let i = 0; i < 11; i++)
          plant(s * 11.04, 0.052, -7 + i * 1.4, 0.43, i % 3 === 0 ? 0 : 2)
      }
      break
    case 'michael':
      for (const s of sides) {
        urn(s * 11.15, 0, 8.18, 0, 0.685)
        bench(s * 9.12, 0, 9.45, s * -0.15, 2.18)
      }
      pigeons(-2.45, 0.012, 8.906)
      break
    case 'theatre':
      for (const s of sides) {
        bench(s * 9.705, 0, 6.87, -s * 0.51)
        urn(s * 10.29, 0, 9.16, 1, 0.786)
        urn(s * 6.28, 0, 9.891, 0, 0.427)
      }
      pigeons(3.07, 0.008, 9.742)
      break
    case 'hall':
      for (const s of sides) {
        cafe(kit, s * 10.61, 8.963)
        urn(s * 5.47, 0, 9.293, 1, 0.53)
      }
      break
    case 'dominican':
      for (const s of sides) {
        bench(1.23 + s * 7.891, 0, 8.29, -s * 0.29)
        urn(1.55 + s * 5.11, 0, 8.91, 0, 0.564)
      }
      pigeons(-0.4, 0.006, 9.02)
      break
    case 'opera':
      for (const s of sides) {
        bench(s * 8.53, 0, 8.131, -s * 0.512)
        urn(s * 7.37, 0, 10.992, 1, 0.691)
        urn(s * 10.86, 0, 9.648, 3, 0.86)
      }
      pigeons(-8.72, 0.008, 10.97)
      break
    case 'stairs':
      for (const s of sides) {
        bench(s * 3.407, 6.432, -17.44, 0, 2.03)
        chains(kit, 6.676 * s, 0, 15.509, 0, 3, 1.17)
      }
      pigeons(0.24, 0.004, 16.864, 0.76)
      break
    case 'palace':
      for (const s of sides) {
        bench(s * 7.55, 0, 6.75, -s * 0.29)
        urn(s * 10.104, 0, 8.467, 1, 0.576)
        for (let i = 0; i < 10; i++) plant(s * 9.3, 0.057, i * 1.43 - 6.78, 0.39, i % 2 ? 0 : 1)
      }
      break
    default:
      throw Error('Unknown site ' + place)
  }
  return lamps
}
