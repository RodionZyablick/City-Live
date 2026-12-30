// Renders the 1200×630 preview for links in messengers and search.
import { mkdirSync, writeFileSync } from 'node:fs'
import { createCanvas, GlobalFonts, loadImage } from '@napi-rs/canvas'

const images = 'frontend/public/media/poltava/images/'
for (const family of ['lora', 'manrope'])
  for (const subset of ['latin', 'cyrillic'])
    GlobalFonts.registerFromPath(
      `node_modules/@fontsource-variable/${family}/files/${family}-${subset}-wght-normal.woff2`,
      `${family}-${subset}`,
    )
const lora = 'lora-cyrillic, lora-latin'
const manrope = 'manrope-cyrillic, manrope-latin'

const [width, height] = [1200, 630]
const canvas = createCanvas(width, height)
const ctx = canvas.getContext('2d')
const photo = await loadImage(images + 'lilacs-1920.webp')
const scale = width / photo.width
ctx.drawImage(photo, 0, (height - photo.height * scale) * 0.3, width, photo.height * scale)

const shade = ctx.createLinearGradient(0, height * 0.42, 0, height)
shade.addColorStop(0, '#0d251f00')
shade.addColorStop(1, '#0d251fe8')
ctx.fillStyle = shade
ctx.fillRect(0, 0, width, height)

ctx.fillStyle = '#f7f3ea'
ctx.font = `600 84px ${lora}`
ctx.fillText('CityLive', 64, 522)
ctx.font = `500 29px ${manrope}`
ctx.fillText('14 пам’яток Полтави, Києва, Львова й Одеси у 3D', 66, 572)
ctx.font = `500 15px ${manrope}`
ctx.textAlign = 'right'
ctx.globalAlpha = 0.75
ctx.fillText('Фото: Miletanto, CC BY-SA 4.0', width - 28, height - 22)

mkdirSync('frontend/public', { recursive: true })
writeFileSync('frontend/public/social.jpg', await canvas.encode('jpeg', 84))
