import test from 'node:test'
import assert from 'node:assert/strict'
import { statSync } from 'node:fs'
import { loadImage, createCanvas } from '@napi-rs/canvas'
import { scans, scanSize } from '../frontend/src/materials.js'

test('each material supplies non-flat color, normal and roughness layers within the transfer budget', async () => {
  const ctx = createCanvas(scanSize, 2 * scanSize).getContext('2d')
  let total = 0
  for (const key of scans) {
    const path = new URL('../frontend/public/media/materials/' + key + '.webp', import.meta.url)
    total += statSync(path).size
    const image = await loadImage(path)
    assert.equal(image.width, scanSize, key)
    assert.equal(image.height, 2 * scanSize, key)
    ctx.drawImage(image, 0, 0)
    for (let layer = 0; layer < 2; layer++) {
      const data = ctx.getImageData(0, layer * scanSize, scanSize, scanSize).data
      for (let channel = 0; channel < 3; channel++) {
        let low = 255,
          high = 0
        for (let i = channel; i < data.length; i += 4) {
          low = Math.min(low, data[i])
          high = Math.max(high, data[i])
        }
        assert.ok(high - low > 6, key + ' flat channel ' + layer + '/' + channel)
      }
    }
  }
  assert.ok(total < 1500000, 'Material package: ' + total + ' bytes')
})
