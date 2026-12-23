import { seeded } from './mesh.js'
import { lightShafts, park } from './atmosphere.js'
import { nightSky } from './night.js'

// Zenith, middle sky, horizon, distant ridge, roofs, foreground and sunlight.
const palettes = [
  ['#223554', '#898bbc', '#ffcca4', '#ad7891', '#594f71', '#1d3044', '#ffb6a2'],
  ['#184d7b', '#65b6de', '#f9edd1', '#91abb0', '#446e81', '#173348', '#fff3c6'],
  ['#183250', '#697e9a', '#ffbf7c', '#bc7b62', '#654e57', '#142b3a', '#ffae50'],
  ['#040c22', '#0b2050', '#864e61', '#3d4266', '#152742', '#05152b', '#b5d9ff'],
]

function gradient(g, y, h, colors) {
  const fill = g.createLinearGradient(0, y, 0, y + h)
  for (const [at, color] of colors) fill.addColorStop(at, color)
  return fill
}
function glow(g, x, y, r, color, stretch = 1) {
  g.save()
  g.translate(x, y)
  g.scale(1, stretch)
  const glow = g.createRadialGradient(0, 0, 0, 0, 0, r)
  glow.addColorStop(0, color)
  glow.addColorStop(1, color.slice(0, 7) + '00')
  g.fillStyle = glow
  g.fillRect(-r, -r, 2 * r, 2 * r)
  g.restore()
}

// Project a low-resolution noise field onto the sky. The increasing frequency
// near the horizon gives the cloud bands perspective at any aspect ratio.
function clouds(g, w, h, seed, color) {
  const layer = document.createElement('canvas')
  const width = (layer.width = Math.min(480, Math.ceil(w * 0.55)))
  const height = (layer.height = Math.min(200, Math.ceil(h * 0.45)))
  const ctx = layer.getContext('2d')
  const mask = ctx.createImageData(width, height)
  const noise = Float32Array.from({ length: 256 * 256 }, seeded(seed))
  function sample(x, y) {
    const i = x | 0,
      j = y | 0
    let a = x - i,
      b = y - j
    a *= a * (3 - 2 * a)
    b *= b * (3 - 2 * b)
    const t = (i + 256 * j) & 65535
    return (
      (1 - b) * ((1 - a) * noise[t] + a * noise[(t + 1) & 65535]) +
      b * ((1 - a) * noise[(t + 256) & 65535] + a * noise[(t + 257) & 65535])
    )
  }
  for (let j = 0; j < height; j++) {
    const v = j / height,
      z = 1 / (1.23 - v)
    for (let i = 0; i < width; i++) {
      const x = 90 + (((i / width - 0.5) * w) / h) * z * 2,
        y = 6 * z
      const mass =
        sample(x, y) * 0.53 +
        sample(x * 2, y * 2) * 0.27 +
        sample(x * 5, y * 5) * 0.13 +
        sample(x * 12, y * 12) * 0.07
      mask.data[(i + width * j) * 4 + 3] = (mass - 0.46) * 420 * Math.sin(v * Math.PI)
    }
  }
  ctx.putImageData(mask, 0, 0)
  ctx.globalCompositeOperation = 'source-in'
  ctx.fillStyle = gradient(ctx, 0, height, [
    [0, '#e6edf980'],
    [0.65, color],
    [1, '#fff5e1'],
  ])
  ctx.fillRect(0, 0, width, height)
  g.drawImage(layer, 0, 0, w, h)
}

function skyline(g, w, h, city, time) {
  const [top, mid, haze, far, roof, ground, warm] = palettes[time]
  const seed = { poltava: 421, kyiv: 832, lviv: 91, odesa: 19 }[city]
  const rng = seeded(seed)
  const night = time === 3
  const coast = city === 'odesa'
  const river = city === 'kyiv'
  const horizon = h * (coast ? 0.55 : river ? 0.595 : 0.61)
  const scale = Math.min(h * 0.0014, w * 0.002)
  const xSun = w * (night ? (w < h ? 0.81 : 0.79) : time === 0 ? 0.27 : 0.794)
  const ySun = h * (night ? (w < h ? 0.246 : 0.223) : time === 1 ? 0.26 : w < h ? 0.297 : 0.327)
  g.fillStyle = gradient(g, 0, h, [
    [0, top],
    [0.29, mid],
    [0.535, haze],
    [0.72, roof],
    [1, ground],
  ])
  g.fillRect(0, 0, w, h)
  if (night) nightSky(g, w, h, xSun, ySun)
  else {
    clouds(g, w, h * 0.58, seed, haze)
    const r = Math.max(7, 19 * scale)
    g.globalCompositeOperation = 'screen'
    glow(g, xSun, ySun, h * 0.53, warm + 'a8')
    glow(g, xSun, ySun, r * 5, warm)
    glow(g, xSun, ySun, r * 5, '#ffefd88c', 0.055)
    glow(g, xSun, ySun, r * 1.7, '#fff6c6')
    g.beginPath()
    g.arc(xSun, ySun, r, 0, 2 * Math.PI)
    g.fillStyle = '#fff9df'
    g.fill()
    g.globalCompositeOperation = 'source-over'
  }

  function spire(x, y, s) {
    g.save()
    g.translate(x, y)
    g.scale(s, s)
    g.fillRect(-6, -31, 12, 31)
    g.fillRect(-7, -28, 14, 2)
    g.fillRect(-0.5, -62, 1, 29)
    g.beginPath()
    g.moveTo(-8, -32)
    if (city === 'lviv') {
      g.lineTo(0, -58)
      g.lineTo(8, -32)
    } else {
      g.bezierCurveTo(-12, -43, -2, -45, 0, -55)
      g.bezierCurveTo(2, -45, 12, -43, 8, -32)
      g.fillRect(-3, -58, 6, 1)
    }
    g.closePath()
    g.fill()
    g.restore()
  }
  // Three atmospheric layers, with a different roofline for each city.
  for (let layer = 0; layer < 3; layer++) {
    const s = scale * (0.42 + 0.33 * layer)
    const base = horizon - (2 - layer) * (coast ? 5 : river ? 18 : 37) * scale
    const color = [far, roof, ground][layer]
    const ridge = (x) =>
      base -
      (coast ? 0 : 1) *
        s *
        (12 * Math.sin(x * 0.013 + layer) + 7 * Math.sin(x * 0.034) + 3 * Math.sin(x * 0.094))
    g.globalAlpha = [0.42, 0.57, 0.84][layer]
    g.fillStyle = color
    g.beginPath()
    g.moveTo(0, h)
    for (let x = 0; x < w + 3; x += 2) g.lineTo(x, ridge(x) - rng() * s * 4)
    g.lineTo(w, h)
    g.fill()
    const lights = []
    for (let x = 0; x < w;) {
      const width = (6 + rng() * 18) * s
      const height = (4 + rng() ** 3 * (river ? 50 - layer * 18 : city === 'poltava' ? 11 : 24)) * s
      const y = ridge(x) - height
      if (!coast || x < w * 0.31 || x > w * 0.86) {
        g.fillRect(x, y, width, height + 18 * s)
        if (!river || layer === 2) {
          g.beginPath()
          g.moveTo(x - 1, y)
          g.lineTo(x + width * 0.35, y - 6 * s)
          g.lineTo(x + width * 0.88, y - 6 * s)
          g.lineTo(x + width + 1, y)
          g.fill()
          g.fillRect(x + width * 0.27, y - 8 * s, 1.6 * s, 8 * s)
          if (rng() < 0.073 && !coast) spire(x, y, s * (0.52 + 0.54 * rng()))
        }
        for (let u = x + s; u < x + width - 2 * s; u += 4 * s)
          for (let v = y + 3 * s; v < y + height; v += 5 * s) if (rng() < 0.27) lights.push([u, v])
      }
      x += width + rng() * 3 * s
    }
    g.fillStyle = night ? '#ffce8d' : haze
    g.globalAlpha *= night ? 0.77 : 0.26
    for (const [x, y] of lights) g.fillRect(x, y, 1.5 * s, 1.9 * s)
    g.globalAlpha = 1
    if (layer < 2) glow(g, xSun, base, w * 0.75, warm + (night ? '28' : '58'), 0.22)
  }

  if (coast || river) {
    const water = horizon + scale * (river ? 28 : 4)
    g.fillStyle = gradient(g, water, h - water, [
      [0, night ? '#344563' : time === 1 ? '#77afbf' : '#ac8376'],
      [0.62, ground],
    ])
    g.fillRect(0, water, w, h - water)
    if (river) {
      g.fillStyle = ground
      g.fillRect(0, water - 7 * scale, w, 3 * scale)
      // A cable-stayed span with masts and pairs of fanned stays.
      const bridge = water - 7 * scale
      g.strokeStyle = ground
      g.lineWidth = 0.95 * scale
      for (const x of [w * 0.14, w * 0.86]) {
        g.fillRect(x - 2 * scale, bridge - 57 * scale, 4 * scale, 66 * scale)
        g.beginPath()
        for (let i = -5; i <= 5; i++) {
          g.moveTo(x, bridge - (27 + Math.abs(i) * 5) * scale)
          g.lineTo(x + i * 14 * scale, bridge)
        }
        g.stroke()
      }
      for (let x = 0; x < w; x += 35 * scale)
        g.fillRect(x, water - 6 * scale, 5 * scale, 12 * scale)
    } else {
      g.fillStyle = roof
      for (const x of [w * 0.45, w * 0.73]) {
        g.fillRect(x, water - 4 * scale, 28 * scale, 3 * scale)
        g.fillRect(x + 3 * scale, water - 8 * scale, 6 * scale, 5 * scale)
        g.fillRect(x + 5 * scale, water - 13 * scale, scale, 7 * scale)
      }
    }
    for (let i = 0; i < w * 2; i++) {
      const v = rng() ** 2
      const x = i % 3 === 0 ? xSun + (rng() - 0.5) * (30 + v * 340) * scale : rng() * w
      g.fillStyle = i % 3 === 0 ? '#fff3be' : '#cee9ff'
      g.globalAlpha = rng() * (1 - v) * (i % 3 === 0 ? 0.39 : 0.16)
      g.fillRect(x, water + h * v * 0.335, 1 + rng() * (3 + v * 24), 0.5 + v)
    }
    g.globalAlpha = 1
  }
  park(g, w, h, city, time, horizon, scale, seed)
  lightShafts(g, w, h, xSun, ySun, time, seed)
  if (!night) {
    g.globalCompositeOperation = 'screen'
    glow(g, xSun, ySun, h * 0.235, warm + '8d')
    glow(g, xSun, ySun, h * 0.182, '#ffecd651', 0.054)
    g.globalCompositeOperation = 'source-over'
  }
  const dusk = night || time === 2
  if (dusk) {
    g.globalCompositeOperation = 'screen'
    for (let i = 0; i < w * 0.19; i++) {
      const x = w * rng()
      const y =
        horizon +
        (coast ? -1 : river ? 19 : 16 + 85 * rng() ** 2) * scale +
        Math.sin(x * 0.04) * 5 * scale
      if (coast && x > w * 0.31 && x < w * 0.86) continue
      const r = (0.4 + rng() ** 5 * 1.85) * scale
      const tint = rng() > 0.13 ? '#ffb062' : '#8edaff'
      glow(g, x, y, r * 4, tint + '8c')
      glow(g, x, y, r * 1.4, '#ffefd1')
      if (river || coast) glow(g, x, y + 26 * scale, r * 2, tint + '66', 10)
    }
    g.globalCompositeOperation = 'source-over'
  }
  g.fillStyle = gradient(g, 0, h, [
    [0.51, ground + '00'],
    [0.74, ground + '4c'],
    [1, ground],
  ])
  g.fillRect(0, 0, w, h)
  return [xSun / w, ySun / h]
}

export function panorama(canvas, motion) {
  let last, fade
  return function draw(city, time, w, h, yaw) {
    if (!last || last.city !== city || last.time !== time || last.w !== w || last.h !== h) {
      const scale = Math.min(1.5, devicePixelRatio, Math.sqrt(1700000 / (w * h)))
      fade?.cancel()
      const previous = last?.time !== time && last?.city === city && !motion.matches
      if (previous) {
        const old = canvas.cloneNode()
        old.removeAttribute('id')
        old.getContext('2d').drawImage(canvas, 0, 0)
        canvas.after(old)
        fade = old.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: 650,
          easing: 'ease-in-out',
        })
        const animation = fade
        const cleanup = () => {
          old.remove()
          if (fade === animation) fade = null
        }
        fade.finished.then(cleanup, cleanup)
      }
      canvas.width = Math.ceil(w * scale)
      canvas.height = Math.ceil(h * scale)
      const g = canvas.getContext('2d')
      g.scale(scale, scale)
      const disk = skyline(g, w, h, city, time)
      canvas.dataset.revision = [city, time, w, h].join('/')
      last = { city, time, w, h, disk }
    }
    const offset = motion.matches ? 0 : Math.sin(yaw) * 3.2
    canvas.style.transform = 'translateX(' + offset + '%) scale(1.07)'
    return [(last.disk[0] - 0.5) * 1.07 + 0.5 + offset / 100, (last.disk[1] - 0.5) * 1.07 + 0.5]
  }
}
