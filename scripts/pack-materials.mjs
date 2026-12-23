// Optional asset build. Supply a directory of Poly Haven 1k JPGs named
// <asset>-Diffuse.jpg, <asset>-AO.jpg, <asset>-nor_gl.jpg and <asset>-Rough.jpg.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { scans, scanSize as size } from '../frontend/src/materials.js'

const root = process.argv[2]
if (!root) throw Error('Pass the local Poly Haven source directory')
const output = 'frontend/public/media/materials'
mkdirSync(output, { recursive: true })
const canvas = createCanvas(size, size * 2)
const ctx = canvas.getContext('2d')
ctx.imageSmoothingQuality = 'high'
for (const name of scans) {
  async function sample(kind) {
    const image = await loadImage(join(root, name + '-' + kind + '.jpg'))
    ctx.drawImage(image, 0, 0, size, size)
    return ctx.getImageData(0, 0, size, size).data
  }
  const color = await sample('Diffuse'),
    ao = await sample('AO')
  const normal = await sample('nor_gl'),
    rough = await sample('Rough')
  const packed = ctx.createImageData(size, size * 2)
  const bytes = packed.data
  const mean = [0, 0, 0]
  for (let i = 0; i < color.length; i += 4)
    for (let j = 0; j < 3; j++) mean[j] += color[i + j] / (size * size)
  // Normalize reflectance so each landmark keeps its own paint and stone hue.
  // Layer 1 has albedo × cavity occlusion. Layer 2 stores normal XY and roughness.
  for (let i = 0; i < color.length; i += 4) {
    for (let j = 0; j < 3; j++)
      bytes[i + j] = ((128 * color[i + j]) / mean[j]) * (0.4 + (0.6 * ao[i]) / 255)
    bytes[i + 3] = 255
    const k = i + color.length
    bytes[k] = normal[i]
    bytes[k + 1] = normal[i + 1]
    bytes[k + 2] = rough[i]
    bytes[k + 3] = 255
  }
  ctx.putImageData(packed, 0, 0)
  const data = canvas.toBuffer('image/webp', 91)
  writeFileSync(join(output, name + '.webp'), data)
  console.log(name, data.length)
}
