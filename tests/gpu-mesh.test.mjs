import assert from 'node:assert/strict'
import test from 'node:test'
import { colonnade, gazeboGeometry } from '../frontend/src/engine.js'
import { estateModel } from '../frontend/src/estate.js'
import { halushkaModel } from '../frontend/src/halushka.js'
import { museumModel, columnModel } from '../frontend/src/architecture.js'
import { cities } from '../frontend/src/monuments/viewer.js'
import { indexedMesh, vertexBytes } from '../frontend/src/gpu-mesh.js'

test('all full-detail GPU buffers preserve every triangle and its surface attributes', () => {
  const models = [
    { geometry: colonnade, stride: 10 },
    { geometry: gazeboGeometry, stride: 11 },
    estateModel,
    halushkaModel,
    museumModel,
    columnModel,
    ...Object.values(cities).flat(),
  ]
  for (const model of models) {
    const { stride } = model
    const motion = {}
    const mesh = model.geometry(false, [], motion)
    const end = motion.offset ?? mesh.length
    const { vertices, indices } = indexedMesh(mesh, stride, end)
    const positions = new Float32Array(vertices.buffer),
      normals = new Int16Array(vertices.buffer)
    assert.ok(vertices.byteLength + indices.byteLength < end * 4 * 0.55)
    let index = 0
    for (let i = 0; i < end; i += stride) {
      // The collapsed second triangle of a three-sided face has no pixels.
      if (
        (i / stride) % 6 === 3 &&
        [0, 1, 2].every((k) => mesh[i + stride + k] === mesh[i + stride * 2 + k])
      ) {
        i += stride * 2
        continue
      }
      const offset = indices[index++] * vertexBytes
      for (let k = 0; k < 3; k++) {
        if (positions[offset / 4 + k] !== mesh[i + k]) assert.fail('Position changed at ' + i)
        if (Math.abs(normals[offset / 2 + 6 + k] / 32767 - mesh[i + 3 + k]) > 1 / 32767)
          assert.fail('Normal changed at ' + i)
        if (Math.abs(vertices[offset + 20 + k] / 255 - mesh[i + 6 + k]) > 1 / 255)
          assert.fail('Pigment changed at ' + i)
      }
      if (Math.abs(vertices[offset + 18] / 128 - mesh[i + 9]) > 1 / 128)
        assert.fail('Shading changed at ' + i)
      if (vertices[offset + 19] !== (stride === 11 ? mesh[i + 10] : 0))
        assert.fail('Material changed at ' + i)
    }
    assert.equal(index, indices.length)
  }
})
