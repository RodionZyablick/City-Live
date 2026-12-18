import { pigment } from './mesh.js'
import { roundMesh } from './solids.js'

// These points are shared by the meshes, their projected hit targets and camera tests.
export const objects = [
  { id: 'pair', point: [0.25, -0.98, 1.25], yaw: 0, tilt: 0.41, zoom: 0.91 },
  { id: 'cycle', point: [1.7, 0.6, -7], yaw: 2.49, tilt: 0.045, zoom: 0.8 },
  { id: 'amber', point: [-4.53, 2.31, -2.72], yaw: 3.29, tilt: 0.08, zoom: 0.77 },
  { id: 'brim', point: [-1.43, 0.77, 5.65], yaw: -0.42, tilt: -0.07, zoom: 0.822 },
  { id: 'embers', point: [-3.24, 0.8, -7.83], yaw: 3.67, tilt: -0.12, zoom: 0.94 },
]
const metal = pigment(0xb2bfca, 11),
  charcoal = pigment(0x252423, 11)
export function bicycle(mesh, lite) {
  mesh.part('Courtyard bicycle')
  const { tube } = roundMesh(mesh, lite)
  const green = pigment(0x51d363, 11)
  const [x, , z] = objects[1].point
  const pt = (u, v, t = 0) => [x + u, v, z + t]
  for (const side of [-1, 1]) {
    const wheel = Array.from({ length: 25 }, (_, i) =>
      pt(
        0.62 * side + 0.35 * Math.cos((i * Math.PI) / 12),
        0.39 + 0.35 * Math.sin((i * Math.PI) / 12),
      ),
    )
    tube(wheel, 0.044, charcoal, 5)
    if (!lite)
      for (let i = 0; i < 12; i += 2) mesh.beam(wheel[i], wheel[i + 12], 0.009, 0.009, metal)
  }
  const a = pt(-0.62, 0.39),
    b = pt(-0.24, 0.94),
    c = pt(0.04, 0.37),
    d = pt(0.46, 0.88)
  for (const [from, to] of [
    [a, b],
    [b, c],
    [c, a],
    [c, d],
    [d, b],
    [d, pt(0.62, 0.39)],
  ])
    mesh.beam(from, to, 0.056, 0.056, green)
  mesh.box(x - 0.26, 0.99, z, 0.31, 0.075, 0.15, charcoal)
  mesh.beam(d, pt(0.39, 1.13), 0.05, 0.05, metal)
  tube(
    [pt(0.31, 1.22, -0.28), pt(0.39, 1.13, -0.14), pt(0.39, 1.13, 0.14), pt(0.31, 1.22, 0.28)],
    0.029,
    metal,
  )
  mesh.beam(pt(0.04, 0.37, -0.15), pt(0.04, 0.37, 0.15), 0.05, 0.05, charcoal)
}
export function amber(mesh, lite) {
  mesh.part('Four stars')
  const [x, y, z] = objects[2].point
  roundMesh(mesh, lite).oval([x, y, z], [0.48, 0.48, 0.48], pigment(0xff8f0e, 12), {
    sides: 24,
    rows: 14,
  })
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      // Small enamel stars follow the sphere on the back of the table.
      function point(angle, r) {
        const dx = i * 0.143 + r * Math.sin(angle),
          dy = j * 0.143 + r * Math.cos(angle)
        return [x + dx, y + dy, z - Math.sqrt(0.49 ** 2 - dx * dx - dy * dy)]
      }
      const star = Array.from({ length: 10 }, (_, k) =>
        point((k * Math.PI) / 5, k % 2 ? 0.041 : 0.109),
      )
      star.forEach((v, k) =>
        mesh.triangle(point(0, 0), v, star[(k + 1) % 10], pigment(0xb3210a, 11)),
      )
    }
}
export function strawHat(mesh, lite) {
  mesh.part('Lost hat')
  const [x, , z] = objects[3].point
  const { lathe } = roundMesh(mesh, lite)
  const straw = pigment(0xf1b959, 11)
  lathe(
    [x, 0.53, z],
    [
      [0, 0],
      [0.45, 0],
      [0.73, 0.05],
      [0.75, 0.11],
      [0.39, 0.108],
      [0.36, 0.35],
      [0.27, 0.47],
      [0.18, 0.49],
      [0, 0.5],
    ],
    straw,
    24,
    [1, 1],
    true,
  )
  lathe(
    [x, 0.53, z],
    [
      [0.411, 0.11],
      [0.392, 0.23],
    ],
    pigment(0xe72823, 11),
    24,
  )
}
export function campfire(mesh, lite) {
  mesh.part('Resting place')
  const [x, , z] = objects[4].point
  const { oval } = roundMesh(mesh, lite)
  const pt = (u, v, t = 0) => [x + u, v, z + t]
  for (let i = 0; i < 9; i++) {
    const u = Math.cos((2 * Math.PI * i) / 9),
      v = Math.sin((2 * Math.PI * i) / 9)
    mesh.beam(pt(0.44 * u, 0.08, 0.44 * v), pt(-0.13 * u, 0.36, -0.13 * v), 0.162, 0.16, charcoal)
    mesh.bud(
      pt(0.21 * u, 0.38, 0.21 * v),
      [0.12, 0.19 + 0.15 * (i % 3), 0.13],
      pigment(i % 2 ? 0xff7623 : 0xffbb54, 12),
    )
    oval(pt(0.59 * u, 0.1, 0.59 * v), [0.174, 0.13, 0.173], pigment(0x796359, 11), {
      sides: 6,
      rows: 4,
    })
  }
  mesh.beam(pt(0, 0.18), pt(0.25, 1.27), 0.159, 0.07, metal)
  mesh.beam(pt(-0.13, 1.35), pt(0.63, 1.19), 0.09, 0.114, pigment(0xe9ae4b, 11))
  mesh.beam(pt(0.25, 1.27), pt(0.35, 1.72), 0.098, 0.099, charcoal)
  mesh.bud(pt(0.35, 1.72), [0.097, 0.112, 0.094], metal)
}
