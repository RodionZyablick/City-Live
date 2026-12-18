import { pigment } from '../mesh.js'
const { PI, sin, cos } = Math
import { sides, circle, ivory, gold, iron, glass, bronze, copper } from './studio.js'

export function crossFinial(k, x, y, z, r) {
  k.oval([x, y, z], [r * 0.113, r * 0.14, r * 0.113], gold, { sides: 9, rows: 6 })
  k.box(x, y + 0.42 * r, z, 0.05 * r, 0.84 * r, 0.05 * r, gold)
  k.box(x, y + 0.547 * r, z, 0.48 * r, 0.055 * r, 0.055 * r, gold)
  k.box(x, y + 0.71 * r, z, 0.25 * r, 0.042 * r, 0.05 * r, gold)
  k.beam(
    [x - 0.16 * r, y + 0.34 * r, z],
    [x + 0.16 * r, y + 0.232 * r, z],
    0.041 * r,
    0.045 * r,
    gold,
  )
}

// Alternating frame edges, recessed arched lancets and folded sheet seams.
export function cupola(k, x, y, z, r, h, color, wall = ivory, style = 'pear', windows = 8) {
  const { lathe, plane, lite, tube } = k
  const drum = r * 0.79
  const apothem = drum * cos(PI / windows)
  const width = drum * sin(PI / windows)
  const profile = [
    [drum * 1.14, 0],
    [drum * 1.14, 0.06 * h],
    [drum, 0.095 * h],
    [drum, 0.89 * h],
    [drum * 1.07, 0.91 * h],
    [drum * 1.07, 0.95 * h],
    [drum * 1.15, 0.97 * h],
    [drum * 1.15, h],
  ]
  lathe([x, y, z], profile, wall, windows)
  circle(windows, (a) => {
    const angle = a + PI / windows
    const face = plane(x + sin(angle) * apothem, z + cos(angle) * apothem, angle)
    if (!lite && r > 0.78) k.bay(face, 0, y + 0.18 * h, width * 0.79, 0.61 * h, true, ivory, glass)
    else face.board(0, y + 0.48 * h, 0.013, width * 0.8, 0.55 * h, 0.038, glass)
    face.board(width * 0.94, y + h * 0.49, 0.03, 0.116 * r, 0.85 * h, 0.098 * r, ivory)
  })
  const tiers =
    style === 'pear'
      ? [
          [0.91, 0],
          [1, 0.08],
          [0.985, 0.24],
          [0.85, 0.51],
          [0.56, 0.79],
          [0.416, 0.93],
          [0.41, 1.07],
          [0.52, 1.2],
          [0.5, 1.32],
          [0.22, 1.45],
          [0.095, 1.58],
          [0.055, 1.77],
        ]
      : style === 'helmet'
        ? [
            [0.87, 0],
            [1, 0.15],
            [0.96, 0.43],
            [0.81, 0.65],
            [0.52, 0.88],
            [0.2, 1.01],
            [0.09, 1.19],
            [0.06, 1.32],
          ]
        : [
            [0.99, 0],
            [1, 0.19],
            [0.96, 0.45],
            [0.85, 0.72],
            [0.65, 1.01],
            [0.45, 1.14],
            [0.27, 1.21],
            [0.16, 1.24],
          ]
  const domeY = y + h
  lathe(
    [x, domeY, z],
    tiers.map(([d, b]) => [d * r, b * r]),
    color,
    lite ? 16 : 32,
    [1, 1],
    true,
  )
  if (!lite)
    circle(r < 1.1 ? 8 : 16, (a) => {
      tube(
        tiers.map(([d, b]) => [x + sin(a) * d * r, domeY + b * r, z + cos(a) * d * r]),
        r * 0.013,
        color === gold ? pigment(0xd49530, 5) : color,
        4,
      )
    })
  const top = domeY + tiers.at(-1)[1] * r
  if (style !== 'round') crossFinial(k, x, top, z, Math.max(0.64, r * 0.76))
  return top
}
export function clock(k, w, y, r, face = ivory, frame = iron) {
  const { point } = w
  circle(32, (a, i) => {
    const at = (u, t, d) => point(sin(u) * r * t, y + cos(u) * r * t, d)
    const b = a + PI / 16
    k.triangle(at(0, 0, 0.067), at(b, 1, 0.067), at(a, 1, 0.067), face)
    k.quad(
      at(a, 1, 0.08),
      at(b, 1, 0.08),
      at(b, 1.14, 0.08),
      at(a, 1.14, 0.08),
      frame,
      i % 2 ? 0.83 : 1,
    )
  })
  circle(12, (a, i) => {
    const pt = (t) => point(sin(a) * r * t, y + cos(a) * r * t, 0.092)
    k.beam(pt(i % 3 ? 0.76 : 0.63), pt(0.91), r * 0.064, r * 0.06, frame)
  })
  k.moving((mesh, { minutes = 608 }) => {
    const angles = [((minutes % 720) * PI) / 360, ((minutes % 60) * PI) / 30]
    angles.forEach((a, i) => {
      const tip = (t) => point(r * sin(a) * t, y + r * cos(a) * t, 0.121 + i * 0.026)
      mesh.beam(tip(-0.135), tip(i ? 0.84 : 0.56), r * (i ? 0.056 : 0.085), r * 0.047, frame)
    })
  })
  k.bud(point(0, y, 0.155), [0.076, 0.076, 0.08], gold)
}

export function figure(k, x, y, z, h, color = bronze, wings = false, yaw = 0) {
  const pt = (a, b, c = 0) => [
    x + (a * cos(yaw) + c * sin(yaw)) * h,
    y + b * h,
    z + (-a * sin(yaw) + c * cos(yaw)) * h,
  ]
  const fine = !k.lite && h > 1.6
  const oval = (a, u, v, d, roll = 0) =>
    k.oval(pt(...a), [u * h, v * h, d * h], color, {
      sides: fine ? 12 : 7,
      rows: fine ? 8 : 5,
      roll,
      yaw,
    })
  const strand = (points, r, m = color) =>
    k.tube(
      points.map((p) => pt(...p)),
      r * h,
      m,
      fine ? 7 : 4,
    )
  // Pleats fan out around a bent knee and converge at the waist.
  const levels = [
    [0, 0.153, 0],
    [0.073, 0.128, -0.021],
    [0.27, 0.095, -0.025],
    [0.462, 0.099, 0.013],
    [0.56, 0.082, 0.015],
    [0.673, 0.112, 0],
    [0.738, 0.124, 0],
    [0.773, 0.042, 0],
    [0.816, 0.035, 0],
  ]
  const count = fine ? 40 : 12
  const drape = (i, [y, r, offset]) => {
    const a = (2 * PI * i) / count
    const pleat = (1 - y) * 0.017 * sin(10 * a + y * 6) + 0.012 * cos(4 * a - y * 3)
    return pt(offset + sin(a) * (r + pleat), y, cos(a) * (r * 0.795 + pleat))
  }
  for (let j = 1; j < levels.length; j++)
    for (let i = 0; i < count; i++) {
      const a = levels[j - 1],
        b = levels[j]
      k.quad(drape(i, a), drape(i + 1, a), drape(i + 1, b), drape(i, b), color)
    }
  oval([0.006, 0.866, 0.018], 0.064, 0.084, 0.071, -0.18)
  oval([0, 0.901, -0.013], 0.071, 0.068, 0.079)
  oval([-0.014, 0.867, -0.078], 0.055, 0.059, 0.041)
  if (fine) {
    oval([0, 0.859, 0.085], 0.011, 0.019, 0.016)
    strand(
      [
        [-0.114, 0.71, 0.015],
        [-0.047, 0.664, 0.093],
        [0.058, 0.655, 0.077],
        [0.107, 0.681, 0.02],
      ],
      0.012,
    )
    for (let j = 0; j < 3; j++)
      strand(
        [
          [-0.121, 0.742 - j * 0.02, 0.04],
          [-0.044, 0.715 - j * 0.033, 0.106],
          [0.081, 0.682 - j * 0.037, 0.088],
        ],
        0.008,
      )
    circle(9, (a) => oval([0.057 * sin(a), 0.912, 0.062 * cos(a)], 0.022, 0.037, 0.022))
  }
  for (const s of sides) {
    const elbow = wings ? [s * 0.209, 0.842, 0.027] : [s * 0.155, 0.602, 0.038]
    const hand = wings ? [s * 0.146, 1.019, 0.065] : [s * 0.134, 0.457, 0.113]
    oval([s * 0.112, 0.715], 0.048, 0.06, 0.054)
    strand([[s * 0.098, 0.728], elbow], 0.037)
    strand([elbow, hand], 0.026)
    oval(elbow, 0.034, 0.036, 0.034)
    oval(hand, 0.029, 0.038, 0.031)
    if (!wings) continue
    // Individual overlapping flight feathers taper towards the raised tips.
    const feather = color === bronze ? copper : color
    for (let j = 0; j < 11; j++) {
      const u = j / 10,
        d = 0.252 + 0.26 * u,
        top = 0.606 + 0.475 * u
      const root = pt(s * 0.061, 0.653 + 0.102 * u, -0.065)
      const tip = pt(s * d, top, -0.154 - 0.118 * u)
      const left = pt(s * (d * 0.73 - 0.046), 0.67 + 0.331 * u, -0.16)
      const right = pt(s * (d * 0.8 + 0.03), 0.586 + 0.329 * u, -0.162)
      const mid = pt(s * d * 0.75, 0.637 + 0.33 * u, -0.135)
      const mat = j % 2 ? feather : color
      k.quad(root, left, tip, mid, mat)
      k.quad(root, mid, tip, right, mat, 0.87)
    }
    if (fine)
      for (let j = 0; j < 7; j++)
        oval([s * (0.087 + 0.021 * j), 0.725 + 0.021 * j, -0.09], 0.043, 0.081, 0.055, -0.64 * s)
  }
  if (wings) {
    strand(
      Array.from({ length: 17 }, (_, i) => [
        0.19 * cos((i * PI) / 16),
        0.992 + 0.138 * sin((i * PI) / 16),
        0.068,
      ]),
      0.015,
      gold,
    )
    if (fine)
      for (let i = 0; i <= 16; i++) {
        const a = (i * PI) / 16
        k.bud(
          pt(0.216 * cos(a), 0.99 + 0.158 * sin(a), 0.067),
          [0.018 * h, 0.026 * h, 0.012 * h],
          gold,
        )
      }
  }
}
