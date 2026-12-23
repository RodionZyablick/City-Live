// One byte per cell. Trace the static triangles once, before packing vertices.
// A thin shell is intentional. Open windows and gaps between columns must stay open.
export function voxelize(vertices, stride, end = vertices.length, size = 96) {
  const lo = [Infinity, Infinity, Infinity]
  const hi = [-Infinity, -Infinity, -Infinity]
  for (let i = 0; i < end; i += stride) {
    for (let k = 0; k < 3; k++) {
      const v = vertices[i + k]
      if (v < lo[k]) lo[k] = v
      if (v > hi[k]) hi[k] = v
    }
  }
  const center = lo.map((v, k) => (v + hi[k]) / 2)
  const half = center.map((v, k) => v - lo[k])
  const base = [half[0], lo[1], half[2]]
  const cells = new Uint8Array(size ** 3)
  // Leave six voxels on each face to keep the coarse mip levels clear of wrap artefacts.
  const scale = (size - 12) / (2 * Math.max(...half, 0.001))
  const [ox, oy, oz] = center.map((v) => size / 2 - v * scale)
  for (let i = 0; i < end; i += 3 * stride) {
    const j = i + stride,
      k = j + stride
    const x = vertices[i] * scale + ox,
      y = vertices[i + 1] * scale + oy,
      z = vertices[i + 2] * scale + oz
    const ux = (vertices[j] - vertices[i]) * scale,
      uy = (vertices[j + 1] - vertices[i + 1]) * scale,
      uz = (vertices[j + 2] - vertices[i + 2]) * scale
    const vx = (vertices[k] - vertices[i]) * scale,
      vy = (vertices[k + 1] - vertices[i + 1]) * scale,
      vz = (vertices[k + 2] - vertices[i + 2]) * scale
    // Walk rows in barycentric coordinates. Bound the step along every axis
    // instead of sampling the entire bounding box of a sloping roof.
    const rows = Math.max(
      1,
      Math.ceil(
        1.4 *
          Math.max(
            Math.abs(vx),
            Math.abs(vy),
            Math.abs(vz),
            Math.abs(vx - ux),
            Math.abs(vy - uy),
            Math.abs(vz - uz),
          ),
      ),
    )
    const span = 1.4 * Math.max(Math.abs(ux), Math.abs(uy), Math.abs(uz))
    for (let row = 0; row <= rows; row++) {
      const t = row / rows
      const count = Math.max(1, Math.ceil(span * (1 - t)))
      const ax = x + t * vx,
        ay = y + t * vy,
        az = z + t * vz
      for (let col = 0; col <= count; col++) {
        const s = (col * (1 - t)) / count
        const index =
          ((ax + s * ux) | 0) + size * (((ay + s * uy) | 0) + size * ((az + s * uz) | 0))
        cells[index] = 255
      }
    }
  }
  return { cells, center, extent: size / scale, base }
}

export function createOcclusion(gl, vertices, stride, end, compact) {
  const size = compact ? 96 : 128
  const { cells, center, extent, base } = voxelize(vertices, stride, end, size)
  const texture = gl.createTexture()
  gl.activeTexture(gl.TEXTURE5)
  gl.bindTexture(gl.TEXTURE_3D, texture)
  gl.texImage3D(gl.TEXTURE_3D, 0, gl.R8, size, size, size, 0, gl.RED, gl.UNSIGNED_BYTE, cells)
  for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T, gl.TEXTURE_WRAP_R])
    gl.texParameteri(gl.TEXTURE_3D, wrap, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)
  gl.generateMipmap(gl.TEXTURE_3D)
  return { texture, bounds: [...center, extent], base }
}
