// Place light sources in the same reference frame as the hero camera.
// The overlay shares the exact crop and scale of the photograph at all widths.
export function photoLights(canvas) {
  if (canvas.dataset.ready) return
  canvas.dataset.ready = 'true'
  canvas.width = 1620
  canvas.height = 1068
  const g = canvas.getContext('2d')
  g.scale(1.5, 1.5)
  let seed = 1873
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  function pool(x, y, w, h, color, opacity = 1) {
    g.save()
    g.translate(x, y)
    g.scale(w, h)
    const glow = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    glow.addColorStop(0, color)
    glow.addColorStop(1, 'transparent')
    g.globalAlpha = opacity
    g.fillStyle = glow
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }
  for (let i = 0; i < 980; i++) {
    const x = random() * 1080,
      y = random() * 242,
      r = 0.19 + 0.58 * random() ** 8
    g.globalAlpha = (0.24 + 0.76 * random()) * (1 - y / 245)
    g.fillStyle = '#b8ddff'
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
    if (r > 0.71) pool(x, y, 4, 4, '#9dd7ff', 0.38)
  }
  g.globalAlpha = 1
  g.globalCompositeOperation = 'lighter'
  for (const [x, top, base, width] of [
    [235, 267, 373, 9],
    [277, 267, 376, 9],
    [304, 267, 365, 7],
    [353, 267, 365, 7],
    [395, 267, 372, 11],
  ]) {
    pool(x, base, 32, 14, '#ffc165', 0.64)
    pool(x, base - 11, width * 2, 80, '#ff9a36', 0.29)
    g.save()
    g.beginPath()
    g.rect(x - width, top, 2 * width, base - top)
    g.clip()
    pool(x - width * 0.3, base - 3, width * 1.34, 101, '#ffd589', 0.95)
    pool(x - width * 0.42, base - 17, width * 0.54, 96, '#fff1ca', 0.35)
    g.restore()
    pool(x, top - 4, width * 1.7, 12, '#ffbe69', 0.47)
  }
  pool(314, 253, 96, 16, '#ffb454', 0.54)
  for (const [x, y, r] of [
    [157, 338, 6],
    [823, 333, 6],
    [845, 333, 6],
    [747, 413, 12],
    [801, 412, 12],
    [664, 315, 4],
    [675, 314, 4],
  ]) {
    pool(x, y, 6 * r, 6 * r, '#ffad4d', 0.59)
    pool(x, y, 1.65 * r, 1.65 * r, '#fff6cd')
    pool(x, y, r, r, '#fff9db')
    pool(x, y + 9 * r, 5 * r, r * 1.7, '#ffad56', 0.23)
  }
  for (let i = 0; i < 330; i++) {
    const x = random() * 790,
      y = 297 + random() * 37
    if (
      (x > 223 && x < 285) ||
      (x > 295 && x < 314) ||
      (x > 342 && x < 361) ||
      (x > 380 && x < 410) ||
      (x > 705 && y > 318)
    )
      continue
    pool(x, y, 1.4, 1.3, random() < 0.83 ? '#ffbd61' : '#a7d7ff', 0.16 + 0.69 * random())
  }
}

// Paint the distant sky once per viewport. It stays off the WebGL render loop.
export function nightSky(canvas) {
  let previous = ''
  return function paint(w, h) {
    const scale = Math.min(2, devicePixelRatio, Math.sqrt(3400000 / (w * h)))
    const key = [w, h, scale].join('/')
    if (key === previous) return
    previous = key
    canvas.width = Math.ceil(w * scale)
    canvas.height = Math.ceil(h * scale)
    const g = canvas.getContext('2d')
    g.scale(scale, scale)
    let seed = 6149
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      return seed / 4294967296
    }
    function oval(x, y, rx, ry, color) {
      g.beginPath()
      g.ellipse(x, y, rx, ry, 0, 0, 2 * Math.PI)
      g.fillStyle = color
      g.fill()
    }
    function glow(x, y, r, color) {
      const light = g.createRadialGradient(x, y, 0, x, y, r)
      light.addColorStop(0, color)
      light.addColorStop(1, 'transparent')
      g.fillStyle = light
      g.fillRect(x - r, y - r, r * 2, r * 2)
    }
    const wash = g.createLinearGradient(0, 0, 0, h)
    for (const [at, color] of [
      [0, '#040e25'],
      [0.22, '#0c244a'],
      [0.39, '#304c78ee'],
      [0.49, '#cb82663d'],
      [0.56, '#10274770'],
      [1, '#01172b9c'],
    ])
      wash.addColorStop(at, color)
    g.fillStyle = wash
    g.fillRect(0, 0, w, h)
    g.globalCompositeOperation = 'lighter'
    for (let i = 0; i < (w * h) / 1450 + 90; i++) {
      const x = random() * w,
        y = random() * h * 0.46
      const spark = random() ** 9
      const radius = 0.34 + spark * 0.8
      g.globalAlpha = (0.33 + random() * 0.66) * (1 - y / (h * 0.46))
      oval(x, y, radius, radius, random() > 0.24 ? '#c6e8ff' : '#ffeecc')
      if (spark > 0.62) {
        glow(x, y, 6, '#aacfff91')
        oval(x, y, 3, 0.25, '#e8f9ff9a')
        oval(x, y, 0.23, 4, '#e8f9ff9a')
      }
    }
    g.globalAlpha = 1
    const mx = w * (w < h ? 0.81 : 0.79),
      my = h * (w < h ? 0.246 : 0.223)
    const r = Math.max(12, Math.min(32, w * 0.043, h * 0.032))
    glow(mx, my, r * 7.7, '#aecbff47')
    glow(mx, my, r * 2.7, '#c5e4ff72')
    g.globalCompositeOperation = 'source-over'
    const moon = g.createRadialGradient(mx + r * 0.5, my - r * 0.58, 0, mx, my, r * 1.13)
    moon.addColorStop(0, '#fffdea')
    moon.addColorStop(0.71, '#f1e8ce')
    moon.addColorStop(1, '#a4b7ce')
    oval(mx, my, r, r, moon)
    g.save()
    g.clip()
    for (let i = 0; i < 280; i++) {
      const s = r * random() ** 5 * 0.24
      oval(mx + r * (2 * random() - 1), my + r * (2 * random() - 1), s, s * 1.13, '#425d7920')
    }
    oval(mx - r * 0.75, my + r * 0.23, r * 0.94, r * 1.07, '#253f64ef')
    g.restore()
    // Thin cloud banks and light scattered above the horizon.
    g.globalCompositeOperation = 'screen'
    for (let i = 0; i < 24; i++) {
      const x = random() * w,
        y = h * (0.245 + random() * 0.207)
      g.save()
      g.translate(x, y)
      g.scale(1, 0.045 + random() * 0.088)
      glow(0, 0, w * (0.09 + 0.29 * random()), i % 2 ? '#ffd2c317' : '#86b1ec1f')
      g.restore()
    }
    const palette = ['#ffcd80', '#ffc076', '#ffe4bb', '#aedcff']
    for (let i = 0; i < w / 8; i++) {
      const x = w * random(),
        y = h * (0.495 + 0.087 * random() + 0.016 * Math.cos((13 * x) / w))
      const color = palette[Math.floor(4 * random())]
      const power = 0.5 + random() ** 4 * 2.55
      g.globalAlpha = 0.3 + 0.63 * random()
      glow(x, y, power * 5, color + '65')
      for (let j = 0; j < random() * 4; j++) {
        const dx = x + j * 4
        glow(dx, y, power * 1.55, color)
        oval(dx, y, power * 0.49, power * 0.41, color + 'a9')
      }
    }
  }
}
