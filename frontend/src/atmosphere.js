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
  mask.addColorStop(0, '#ffffff10')
  mask.addColorStop(0.17, '#fff')
  mask.addColorStop(0.52, '#ffffffb0')
  mask.addColorStop(1, '#ffffff00')
  ctx.fillStyle = mask
  ctx.fillRect(-x, -y, w, h)
  g.save()
  g.globalAlpha = night ? 0.13 : day ? 0.35 : 0.72
  g.globalCompositeOperation = 'screen'
  g.drawImage(layer, 0, 0, w, h)
  g.restore()
}

// Paint a small set of silhouettes once per sky. Reusing these stamps keeps
// the number of leaf shapes independent of the screen width.
function crown(rng, tall, coastal, time, colors) {
  const [deep, middle, leaf, edge] = colors
  const stamp = document.createElement('canvas')
  stamp.width = 112
  stamp.height = 144
  const ctx = stamp.getContext('2d')
  const side = time === 0 ? -1 : 1
  const spread = tall ? 13 : coastal ? 44 : 38
  const height = tall ? 107 : coastal ? 46 : 75
  const tip = 10 + rng() * 12
  const trunk = 51 + rng() * 10
  ctx.fillStyle = deep
  ctx.beginPath()
  ctx.moveTo(53, 144)
  ctx.lineTo(trunk, tip)
  ctx.lineTo(58, 144)
  ctx.fill()
  for (let i = 0; i < 42; i++) {
    const v = (42 - i) / 43
    const radius = spread * Math.sin(Math.PI * v) ** (tall ? 0.62 : 0.45)
    const x = trunk + (rng() - 0.5) * radius * 1.86
    const y = tip + v * height
    ctx.strokeStyle = deep
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.moveTo(56, Math.min(y + 25, 141))
    ctx.lineTo(x, y)
    ctx.stroke()
    const sunlit = side * (x - trunk) > radius * 0.39
    const size = (0.64 + 0.59 * rng()) * (tall ? 7 : 13)
    ctx.fillStyle = sunlit ? middle : deep
    ctx.beginPath()
    ctx.ellipse(x, y, size * 0.83, size, 0, 0, Math.PI * 2)
    ctx.fill()
    for (let j = 0; j < 47; j++) {
      const a = rng() * Math.PI * 2
      const dx = Math.sin(a) * size * (0.6 + 0.84 * rng())
      const dy = Math.cos(a) * size * (0.5 + 1.13 * rng())
      const highlight = sunlit && side * dx > 0 && dy < 1
      ctx.fillStyle = highlight ? (rng() > 0.83 ? edge : leaf) : rng() < 0.78 ? deep : middle
      ctx.fillRect(x + dx, y + dy, 1 + rng() * 3, 1 + rng() * 3.2)
    }
  }
  return stamp
}

export function park(g, w, h, city, time, horizon, s, seed) {
  const rng = seeded(3491 + seed)
  const coastal = city === 'odesa'
  const water = coastal || city === 'kyiv'
  const colors = [
    ['#222c3c', '#364153', '#675965', '#a2756e'],
    ['#122e36', '#1f403c', '#4b6650', '#878958'],
    ['#122532', '#253738', '#525044', '#9e6945'],
    ['#061124', '#0b182b', '#142847', '#2d3f5b'],
  ][time]
  const trees = Array.from({ length: 6 }, (_, i) => crown(rng, i > 3, coastal, time, colors))
  g.save()
  for (let layer = 0; layer < 2; layer++) {
    const line = (x) =>
      horizon +
      s * ((water ? 69 : 29) + layer * 27 + 8 * Math.sin(x * 0.018) + 3 * Math.cos(x * 0.05)) +
      (water ? h * 0.47 * Math.max(0, 1 - Math.abs((2 * x) / w - 1)) ** 1.6 : 0)
    g.globalAlpha = layer ? 0.95 : 0.63
    const bank = g.createLinearGradient(0, horizon, 0, h)
    bank.addColorStop(0, colors[1])
    bank.addColorStop(0.47, colors[0])
    bank.addColorStop(1, colors[0] + '00')
    g.fillStyle = bank
    g.beginPath()
    g.moveTo(0, h)
    for (let x = 0; x < w + 3; x += 2) g.lineTo(x, line(x) - rng() * 3 * s)
    g.lineTo(w, h)
    g.fill()
    for (let x = -14 * s; x < w + 25 * s; x += s * (5 + 11 * rng())) {
      const v = Math.abs(x / w - 0.5) * 2
      if (water && v < 0.56) continue
      const reach = water ? Math.min(1, (v - 0.55) * 2.4) : 0.5 + 0.5 * v * v
      const tall = !coastal && rng() < 0.19
      const rise = s * (tall ? 75 + 55 * rng() : 23 + 54 * rng()) * (layer ? 1 : 0.88) * reach
      const width = rise * (tall ? 0.73 : coastal ? 1.35 : 0.89)
      const tree = trees[tall ? 4 + Math.floor(rng() * 2) : Math.floor(rng() * 4)]
      g.drawImage(tree, x - width * 0.5, line(x) - rise + 4 * s, width, rise)
    }
  }
  // A layer of cool air over the nearest bank softens the skyline.
  const mist = g.createLinearGradient(0, horizon - s * 21, 0, horizon + s * 117)
  mist.addColorStop(0, colors[0] + '00')
  mist.addColorStop(0.64, colors[0] + '75')
  mist.addColorStop(1, colors[0] + '00')
  g.fillStyle = mist
  g.fillRect(0, 0, w, h)
  g.restore()
}
