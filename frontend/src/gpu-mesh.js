// GPU layout in bytes: float32 position, snorm16 normal, u8 shading and
// material, unorm8 albedo, padding. Keep the model-space positions exact.
export const vertexBytes = 24

export function vertexStream(count) {
  const bytes = new Uint8Array(count * vertexBytes)
  const positions = new Float32Array(bytes.buffer)
  const normals = new Int16Array(bytes.buffer)
  function write(src, i, j, stride) {
    const f = j * 6,
      n = j * 12,
      b = j * vertexBytes
    for (let k = 0; k < 3; k++) {
      positions[f + k] = src[i + k]
      normals[n + 6 + k] = Math.round(src[i + 3 + k] * 32767)
      bytes[b + 20 + k] = Math.round(src[i + 6 + k] * 255)
    }
    bytes[b + 18] = Math.min(255, Math.round(src[i + 9] * 128))
    bytes[b + 19] = stride === 11 ? src[i + 10] : 0
  }
  return { bytes, write }
}

// Both builders emit ABC, ACD per face. Reuse A and C, leaving hard edges
// intact between faces. The CPU rasterizer and GLB exporter retain the original.
export function indexedMesh(mesh, stride, end = mesh.length) {
  const count = end / stride
  if (count % 6 !== 0) throw Error('Expected a stream of quad faces')
  const stream = vertexStream((count / 6) * 4)
  const IndexArray = (count / 6) * 4 < 65536 ? Uint16Array : Uint32Array
  const indices = new IndexArray(count)
  let used = 0,
    v = 0
  for (let i = 0; i < end; i += 6 * stride) {
    stream.write(mesh, i, v, stride)
    stream.write(mesh, i + stride, v + 1, stride)
    stream.write(mesh, i + 2 * stride, v + 2, stride)
    indices[used++] = v
    indices[used++] = v + 1
    indices[used++] = v + 2
    const c = i + 2 * stride,
      d = i + 5 * stride
    if (mesh[c] === mesh[d] && mesh[c + 1] === mesh[d + 1] && mesh[c + 2] === mesh[d + 2]) {
      v += 3
      continue
    }
    stream.write(mesh, d, v + 3, stride)
    indices[used++] = v
    indices[used++] = v + 2
    indices[used++] = v + 3
    v += 4
  }
  return { vertices: stream.bytes.subarray(0, v * vertexBytes), indices: indices.subarray(0, used) }
}
