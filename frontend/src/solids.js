import { add, cross, unit, sub, mul } from './engine.js'

const { PI, sin, cos, abs, sign } = Math
const signedPower = (x, e) => sign(x) * abs(x) ** e

// Each ring starts on the front (+Z). Keep duplicate vertices along hard
// edges and share normals along a curved cross section, including its seam.
export function revolve(mesh, profile, sides, color, point, smooth = true) {
  let row = profile.map(([r, y]) =>
    Array.from({ length: sides }, (_, j) => point(r, y, (j * 2 * PI) / sides)),
  )
  const normals =
    smooth &&
    row.map((ring, i) =>
      ring.map((p, j) => {
        const tangent = sub(ring[(j + 1) % sides], ring[(j + sides - 1) % sides])
        const vertical = sub(row[i + 1]?.[j] ?? p, row[i - 1]?.[j] ?? p)
        if (abs(profile[i][0]) < 1e-6) return [0, i === 0 ? -1 : 1, 0]
        return unit(cross(tangent, vertical))
      }),
    )
  for (let i = 1; i < row.length; i++) {
    const a = row[i - 1],
      b = row[i]
    const shade = profile[i][2] ?? 1
    const paint = typeof color === 'function' ? color(i) : color
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides
      let points = [a[j], a[k], b[k], b[j]]
      let ns = normals && [normals[i - 1][j], normals[i - 1][k], normals[i][k], normals[i][j]]
      if (!profile[i - 1][0]) {
        points = [a[j], b[k], b[j], b[j]]
        if (ns) ns = [ns[0], ns[2], ns[3], ns[3]]
      }
      mesh.quad(...points, paint, shade, ns)
    }
  }
}

export function roundMesh(mesh, lite) {
  function lathe(
    [x, y, z],
    profile,
    material,
    sides = lite ? 24 : 48,
    scale = [1, 1],
    smooth = false,
  ) {
    revolve(
      mesh,
      profile,
      sides,
      material,
      (r, h, a) => [x + sin(a) * r * scale[0], y + h, z + cos(a) * r * scale[1]],
      smooth,
    )
  }
  function oval([x, y, z], [rx, ry, rz], material, options = {}) {
    const {
      sides = lite ? 12 : 20,
      rows = lite ? 7 : 12,
      yaw = 0,
      roll = 0,
      pitch = 0,
      power = 1,
      bend = 0,
      rough = 0,
    } = options
    const profile = Array.from({ length: rows + 1 }, (_, i) => {
      const angle = PI * (i / rows - 0.5)
      return [
        i === 0 || i === rows ? 0 : signedPower(cos(angle), power),
        signedPower(sin(angle), power),
        0.81 + (0.19 * i) / rows,
      ]
    })
    const c = cos(yaw),
      s = sin(yaw),
      u = cos(roll),
      v = sin(roll),
      m = cos(pitch),
      n = sin(pitch)
    revolve(mesh, profile, sides, material, (r, h, a) => {
      const ripple = 1 + rough * (0.44 * sin(3 * a + h) + 0.56 * cos(5 * a + 2 * h))
      const dx = rx * r * signedPower(sin(a), power) * ripple
      const dz = rz * r * signedPower(cos(a), power) * ripple
      const dy = ry * h + bend * dx * dx
      const tx = dx * u - dy * v,
        ty = dx * v + dy * u
      const tz = dz * m + ty * n
      return [x + tx * c + tz * s, y + ty * m - dz * n, z - tx * s + tz * c]
    })
  }
  // A tube swept along the given points. The moving frame prevents seams
  // on the curved handles and reliefs.
  function tube(points, radius, color, sides = lite ? 4 : 7) {
    let normal = [0, 1, 0],
      prev
    for (let i = 0; i < points.length; i++) {
      const p = points[i]
      const tangent = unit(sub(points[i + 1] ?? p, points[i - 1] ?? p))
      if (i === 0 && abs(tangent[1]) > 0.95) normal = [1, 0, 0]
      const across = unit(cross(normal, tangent))
      normal = unit(cross(tangent, across))
      const ring = Array.from({ length: sides }, (_, j) => {
        const t = (2 * PI * j) / sides
        const n = add(mul(across, cos(t)), mul(normal, sin(t)))
        return { p: add(p, mul(n, typeof radius === 'function' ? radius(i) : radius)), n }
      })
      if (prev)
        for (let j = 0; j < sides; j++) {
          const k = (j + 1) % sides
          const pts = [prev[j], prev[k], ring[k], ring[j]]
          mesh.quad(
            ...pts.map((v) => v.p),
            color,
            1,
            pts.map((v) => v.n),
          )
        }
      prev = ring
    }
  }
  return { lathe, oval, tube }
}
