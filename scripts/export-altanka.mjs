import { mkdir, writeFile } from 'node:fs/promises'
import { Document, NodeIO } from '@gltf-transform/core'
import { createCanvas } from '@napi-rs/canvas'
import { validateBytes } from 'gltf-validator'
import { colonnade, drawInscription, inscription } from '../frontend/src/engine.js'

const document = new Document()
const scene = document.createScene('Bila altanka · Poltava')
document.getRoot().setDefaultScene(scene)
const buffer = document.createBuffer()
const parts = []
const mesh = colonnade(false, parts)

function attribute(type, values) {
  return document.createAccessor().setType(type).setArray(values).setBuffer(buffer)
}

const lettering = createCanvas(4096, 128)
drawInscription(lettering)
const context = lettering.getContext('2d')
context.globalCompositeOperation = 'destination-over'
context.fillStyle = 'white'
context.fillRect(0, 0, lettering.width, lettering.height)
const label = document
  .createTexture('Kotliarevsky')
  .setMimeType('image/png')
  .setImage(lettering.toBuffer('image/png'))

const stone = document.createMaterial('Polished stone').setMetallicFactor(0).setRoughnessFactor(0.44)
const plaster = document.createMaterial('Lime plaster').setMetallicFactor(0).setRoughnessFactor(0.88)
const frieze = document
  .createMaterial('Gold on white')
  .setMetallicFactor(0)
  .setRoughnessFactor(0.69)
  .setBaseColorTexture(label)
frieze.getBaseColorTextureInfo().setWrapS(33071).setWrapT(33071)

function exportPart({ name, first }, end) {
  const positions = [],
    normals = [],
    colors = [],
    uvs = [],
    indices = []
  const unique = new Map()
  const hasText = name === 'Inscribed frieze'
  const isStone = name === 'Terrace' || name === 'Granite parapet'
  function vertex(offset) {
    const values = mesh.subarray(offset, offset + 10)
    const key = values.join(',')
    if (unique.has(key)) return unique.get(key)
    const index = unique.size
    unique.set(key, index)
    const [x, y, z, nx, ny, nz, r, g, b, ao] = values
    positions.push(x, y, z)
    normals.push(nx, ny, nz)
    for (const channel of [r, g, b]) colors.push((channel * ao) ** 2.2)
    if (hasText) {
      // Only the inward-facing wall carries the lettering.
      if (nx * x + nz * z < -4) {
        uvs.push(
          Math.atan2(x, -z) / inscription.arc + 0.5,
          (inscription.top - y) / (inscription.top - inscription.bottom),
        )
      } else uvs.push(0, 0)
    }
    return index
  }
  for (let v = first; v < end; v += 3) {
    const offset = v * 10
    const a = vertex(offset),
      b = vertex(offset + 10),
      c = vertex(offset + 20)
    // The procedural quads on circular caps collapse to one triangle at the centre.
    if (a !== b && b !== c && a !== c) indices.push(a, b, c)
  }
  const IndexArray = unique.size > 65535 ? Uint32Array : Uint16Array
  const primitive = document
    .createPrimitive()
    .setIndices(attribute('SCALAR', new IndexArray(indices)))
    .setAttribute('POSITION', attribute('VEC3', new Float32Array(positions)))
    .setAttribute('NORMAL', attribute('VEC3', new Float32Array(normals)))
    .setAttribute('COLOR_0', attribute('VEC3', new Float32Array(colors)))
    .setMaterial(hasText ? frieze : isStone ? stone : plaster)
  if (hasText) primitive.setAttribute('TEXCOORD_0', attribute('VEC2', new Float32Array(uvs)))
  const object = document.createMesh(name).addPrimitive(primitive)
  scene.addChild(document.createNode(name).setMesh(object))
}

parts.forEach((part, index) => exportPart(part, parts[index + 1]?.first ?? mesh.length / 10))
const bytes = await new NodeIO().writeBinary(document)
const { issues, info } = await validateBytes(bytes, { format: 'glb' })
if (issues.numErrors || issues.numWarnings) {
  console.error(issues.messages)
  throw new Error('GLB validation failed')
}
await mkdir('assets/models', { recursive: true })
await writeFile('assets/models/bila-altanka.glb', bytes)
console.log({
  parts: parts.length,
  bytes: bytes.length,
  triangles: info.totalTriangleCount,
  errors: issues.numErrors,
  warnings: issues.numWarnings,
})
