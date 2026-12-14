import { world, clamp } from './engine.js'
import district from '../../content/poltava/ivanova-hora.json'

const colors = {
  wood: '#9ab59a',
  park: '#c2d2ad',
  garden: '#d9a98c',
  square: '#ded3bf',
  road: '#fffdf3',
  path: '#fff7e2',
  building: '#cdad88',
}
const layers = Object.keys(colors)
const ground = '#ece6d3'

function mapStyle() {
  const styleLayers = [{ id: 'ground', type: 'background', paint: { 'background-color': ground } }]
  for (const kind of layers) {
    const line = kind === 'road' || kind === 'path'
    const width = kind === 'path' ? 1.7 : ['get', 'width']
    const paint = line
      ? {
          'line-color': colors[kind],
          'line-width': [
            'interpolate',
            ['exponential', 2],
            ['zoom'],
            15,
            ['*', width, 0.65],
            20,
            ['*', width, 19],
          ],
        }
      : { 'fill-color': colors[kind] }
    styleLayers.push({
      id: kind,
      source: 'district',
      filter: ['==', ['get', 'kind'], kind],
      type: line ? 'line' : 'fill',
      paint,
    })
  }
  styleLayers.push({
    id: 'roofs',
    source: 'district',
    type: 'fill-extrusion',
    filter: ['==', ['get', 'kind'], 'building'],
    paint: {
      'fill-extrusion-color': '#e8ca9e',
      'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-opacity': 0.94,
    },
  })
  return { version: 8, sources: { district: { type: 'geojson', data: district } }, layers: styleLayers }
}

// Draw the local street plan immediately, including on devices without WebGL.
function flatPlan(canvas, center, zoom) {
  const width = canvas.clientWidth,
    height = canvas.clientHeight
  const ratio = Math.min(devicePixelRatio, 1.5)
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  const ctx = canvas.getContext('2d')
  ctx.scale(ratio, ratio)
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, width, height)
  const offset = world(center, zoom)
  function project(coords) {
    const [x, y] = world(coords, zoom)
    return [x - offset[0] + width / 2, y - offset[1] + height / 2]
  }
  const scale = 2 ** (zoom - 17) * 1.3
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const kind of layers) {
    ctx.fillStyle = ctx.strokeStyle = colors[kind]
    for (const { geometry, properties } of district.features) {
      if (properties.kind !== kind) continue
      const line = geometry.type === 'LineString'
      const points = line ? geometry.coordinates : geometry.coordinates[0]
      ctx.beginPath()
      for (const pair of points) ctx.lineTo(...project(pair))
      if (line) {
        ctx.lineWidth = (properties.width || 1.6) * scale
        ctx.stroke()
      } else ctx.fill()
    }
  }
  return project
}

export function createMap(root, city, select) {
  const get = (selector) => root.querySelector(selector)
  const flat = get('#plan')
  const container = get('#tiles')
  const mode = get('#perspective')
  const places = city.locations.map((p) => [p.lon, p.lat])
  const [a, b] = places
  const home = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  const center = home.slice()
  const meters = 111320 * Math.hypot((a[0] - b[0]) * Math.cos((home[1] * Math.PI) / 180), a[1] - b[1])
  get('#mapLabel span').textContent = 'Іванова гора · ≈' + Math.round(meters) + ' м навпростець'
  const pins = city.locations.map((place, i) => {
    const pin = document.createElement('button')
    pin.className = 'pin'
    pin.innerHTML = '0' + (i + 1) + '<span>' + place.name + '</span>'
    pin.onclick = () => select(i)
    root.append(pin)
    return pin
  })
  const line = get('#route')
  function position(el, [x, y]) {
    el.style.left = x + 'px'
    el.style.top = y + 'px'
  }
  function layout(project, level) {
    const points = places.map(project)
    pins.forEach((pin, i) => position(pin, points[i]))
    const dx = points[1][0] - points[0][0],
      dy = points[1][1] - points[0][1]
    position(line, points[0])
    line.style.width = Math.hypot(dx, dy) + 'px'
    line.style.transform = 'rotate(' + Math.atan2(dy, dx) + 'rad)'
    get('#zoomIn').disabled = level >= 19.99
    get('#zoomOut').disabled = level <= 16.01
    root.classList.toggle('compact', Math.hypot(dx, dy) < 215)
  }
  let zoom,
    map,
    pendingMap,
    disposed = false,
    drag
  function redraw() {
    if (!map) {
      layout(flatPlan(flat, center, zoom), zoom)
      return
    }
    layout((coords) => {
      const { x, y } = map.project(coords)
      return [x, y]
    }, map.getZoom())
  }
  function reset() {
    zoom = clamp(Math.log2(root.clientWidth / 240) + 17.3, 17.45, 19)
    center.splice(0, 2, ...home)
    if (map) {
      map.resize()
      map.jumpTo({ center: home, zoom: zoom - 1, bearing: 0 })
    }
    redraw()
  }
  function zoomBy(step) {
    if (map) {
      map.zoomTo(map.getZoom() + step, { duration: 260 })
    } else {
      zoom = clamp(zoom + step, 16, 20)
      redraw()
    }
  }
  get('#center').onclick = reset
  get('#zoomIn').onclick = () => zoomBy(1)
  get('#zoomOut').onclick = () => zoomBy(-1)
  flat.onpointerdown = (e) => {
    flat.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY, ...world(center, zoom)]
  }
  flat.onlostpointercapture = () => (drag = null)
  flat.onpointermove = (e) => {
    if (!drag) return
    const scale = 256 * 2 ** zoom
    const [west, south, east, north] = district.bbox
    center[0] = clamp(((drag[2] + drag[0] - e.clientX) / scale - 0.5) * 360, west, east)
    center[1] = clamp(
      (Math.atan(Math.sinh(Math.PI * (1 - (2 * (drag[3] + drag[1] - e.clientY)) / scale))) * 180) / Math.PI,
      south,
      north,
    )
    redraw()
  }
  reset()
  async function loadMap() {
    const { createVectorMap } = await import('./vector-map.js')
    if (disposed) return
    const candidate = createVectorMap(container, center, zoom - 1, mapStyle(), district.bbox)
    pendingMap = candidate
    candidate.once('load', () => {
      if (disposed) return
      map = candidate
      pendingMap = null
      map.resize()
      map.jumpTo({ center, zoom: zoom - 1 })
      flat.hidden = true
      mode.hidden = false
      map.on('move', redraw)
      mode.onclick = () => {
        const tilted = map.getPitch() > 10
        if (!tilted) map.setLayoutProperty('roofs', 'visibility', 'visible')
        map.easeTo({ pitch: tilted ? 0 : 42, bearing: 0, duration: 550 })
      }
      map.on('pitchend', () => {
        const tilted = map.getPitch() > 10
        map.setLayoutProperty('roofs', 'visibility', tilted ? 'visible' : 'none')
        mode.textContent = tilted ? '2D' : '3D'
      })
      redraw()
    })
  }
  if (document.querySelector('#model').getContext('webgl2')) {
    loadMap().catch((error) => console.warn('MapLibre unavailable', error.message))
  }
  return {
    reset,
    dispose() {
      disposed = true
      pendingMap?.remove()
      map?.remove()
    },
  }
}
