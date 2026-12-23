import { seeded } from './mesh.js'

// Project an irregular fan of light through gaps in the cloud bank. This layer
// is painted only when the panorama changes, including on Canvas-only devices.
export function lightShafts(g, w, h, x, y, time, seed) {
  const night = time === 3
  const day = time === 1
  const rng = seeded(535 + seed)
  const layer = document.createElement('canvas')
  const scale = Math.min(1, 740 / w, 520 / h)
  layer.width = Math.ceil(w * scale)
  layer.height = Math.ceil(h * scale)
  const ctx = layer.getContext('2d')
  ctx.scale(scale, scale)
  ctx.translate(x, y)
  const length = h * 0.63
  const dir = time === 0 ? -1 : 1
  const color = night ? '#bddcff' : day ? '#fffded' : time === 0 ? '#ffdfc1' : '#ffcf83'
  const transparent = color + '00'
  // The broad columns include narrow, off-centre filaments.
  for (const [angle, width, alpha] of [
    [-0.38, 0.07, 0.27],
    [-0.18, 0.025, 0.24],
    [0.12, 0.095, 0.37],
    [0.35, 0.035, 0.23],
    [0.57, 0.1, 0.65],
    [0.81, 0.034, 0.52],
    [1.05, 0.083, 0.64],
    [1.29, 0.045, 0.34],
    [1.48, 0.04, 0.22],
    [2.28, 0.13, 0.22],
    [2.69, 0.05, 0.095],
    [3.58, 0.07, 0.13],
  ]) {
    ctx.save()
    ctx.rotate(dir * (angle + 0.096 * (rng() - 0.5)))
    const edge = width * length
    for (let j = 0; j < 5; j++) {
      const spread = j === 0 ? edge : edge * (0.08 + 0.42 * rng())
      const tint = ctx.createLinearGradient(-spread, 0, spread, 0)
      tint.addColorStop(0, transparent)
      tint.addColorStop(0.5, color)
      tint.addColorStop(1, transparent)
      ctx.globalAlpha = alpha * (j === 0 ? 1 : 0.14 + rng() * 0.19)
      ctx.fillStyle = tint
      ctx.beginPath()
      ctx.moveTo(-spread * 0.21, 0)
      ctx.lineTo(spread * 0.21, 0)
      ctx.lineTo(spread, length)
      ctx.lineTo(-spread, length)
      ctx.fill()
      ctx.rotate((rng() - 0.5) * width)
    }
    ctx.restore()
  }
  ctx.globalCompositeOperation = 'destination-in'
  ctx.globalAlpha = 1
  const mask = ctx.createRadialGradient(0, 0, 0, 0, 0, length)
  mask.addColorStop(0.045, '#ffffff00')
  mask.addColorStop(0.17, '#fff')
  mask.addColorStop(0.52, '#ffffffb0')
  mask.addColorStop(1, '#ffffff00')
  ctx.fillStyle = mask
  ctx.fillRect(-x, -y, w, h)
  g.save()
  g.globalAlpha = night ? 0.09 : day ? 0.32 : 0.56
  g.globalCompositeOperation = 'screen'
  g.drawImage(layer, 0, 0, w, h)
  g.restore()
}
