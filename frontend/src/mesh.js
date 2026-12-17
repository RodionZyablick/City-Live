import { add, sub, mul, cross, unit } from './engine.js'

// Model space is right-handed, Y up. A triangle is a quad with one collapsed
// edge so the WebGL and software renderers can consume the same vertex stream.
export const stride = 11
export const pigment = (rgb, finish = 0) => [
  ((rgb >> 16) & 255) / 255,
  ((rgb >> 8) & 255) / 255,
  (rgb & 255) / 255,
  finish,
]

export function meshBuilder(parts) {
  const vertices = []
  const part = (name) => parts.push({ name, first: vertices.length / stride })
  function quad(a, b, c, d, color, shade = 1, normals) {
    const normal = normals ? null : unit(cross(sub(b, a), sub(c, a)))
    const [r, g, blue, finish] = color
    const corners = [a, b, c, d]
    for (const i of [0, 1, 2, 0, 2, 3]) {
      vertices.push(...corners[i], ...(normals ? normals[i] : normal), r, g, blue, shade, finish)
    }
  }
  function triangle(a, b, c, color, shade) {
    quad(a, b, c, c, color, shade)
  }

  // The three inputs are orthogonal half-axes, ordered X, Y, Z.
  function block(center, right, up, front, color, shade = 1) {
    const corner = (x, y, z) => add(add(add(center, mul(right, x)), mul(up, y)), mul(front, z))
    const a = corner(-1, -1, 1),
      b = corner(1, -1, 1),
      c = corner(1, 1, 1),
      d = corner(-1, 1, 1)
    const e = corner(-1, -1, -1),
      f = corner(1, -1, -1),
      g = corner(1, 1, -1),
      h = corner(-1, 1, -1)
    quad(a, b, c, d, color, shade)
    quad(f, e, h, g, color, shade)
    quad(e, a, d, h, color, shade)
    quad(b, f, g, c, color, shade)
    quad(d, c, g, h, color, shade)
    quad(e, f, b, a, color, shade)
  }
  function box(x, y, z, w, h, d, material, shade) {
    block([x, y, z], [w / 2, 0, 0], [0, h / 2, 0], [0, 0, d / 2], material, shade)
  }
  function beam(a, b, w, h, material, shade) {
    const direction = unit(sub(b, a))
    const guide = Math.abs(direction[1]) > 0.998 ? [0, 0, 1] : [0, 1, 0]
    const right = unit(cross(guide, direction))
    const up = cross(direction, right)
    block(
      mul(add(a, b), 0.5),
      mul(right, w / 2),
      mul(up, h / 2),
      mul(sub(b, a), 0.5),
      material,
      shade,
    )
  }
  function wall(origin, yaw) {
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)]
    const front = [Math.sin(yaw), 0, Math.cos(yaw)]
    function point(x, y, z) {
      return add(add(add(origin, mul(right, x)), [0, y, 0]), mul(front, z))
    }
    function board(x, y, z, w, h, d, material, shade) {
      block(point(x, y, z), mul(right, w / 2), [0, h / 2, 0], mul(front, d / 2), material, shade)
    }
    return { point, board }
  }
  // Closed, faceted leaves and petals with a well-defined normal on each face.
  function bud(center, radius, color, shade = 1) {
    const [x, y, z] = center,
      [w, h, d] = radius
    const ring = [
      [x - w, y, z],
      [x, y, z + d],
      [x + w, y, z],
      [x, y, z - d],
    ]
    const top = [x, y + h, z],
      base = [x, y - h, z]
    for (let i = 0; i < 4; i++) {
      const a = ring[i],
        b = ring[(i + 1) % 4]
      triangle(a, b, top, color, shade)
      triangle(b, a, base, color, shade * 0.8)
    }
  }
  return { part, quad, triangle, box, beam, wall, bud, finish: () => new Float32Array(vertices) }
}

// Keep a stable planting plan on every frame, device and export.
export function seeded(seed) {
  let state = seed
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
}
