import { world, clamp } from './engine.js'
import { traceWalk } from './walk.js'
import district from '../../content/poltava/ivanova-hora.json'
import overview from '../../content/poltava/city-map.json'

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
// The coarse city layer sits under the detailed district so the whole of Poltava can be explored.
const cityColors = {
  wood: '#a9c2a3',
  park: '#c2d2ad',
  water: '#a8c8c6',
  river: '#a8c8c6',
  road: '#fffdf3',
}
const cityLayers = Object.keys(cityColors)
const lineKinds = new Set(['road', 'path', 'river'])
const minLevel = 11.5
// Let the view move half a city past the data, so points can sit clear of the controls.
const roam = (([west, south, east, north]) => {
  const [x, y] = [(east - west) / 2, (north - south) / 2]
  return [west - x, south - y, east + x, north + y]
})(overview.bbox)
const maxLevel = 20

// Grow a line with the zoom like the district streets, but keep it visible over the whole city.
const lineWidth = (width) => [
  'interpolate',
  ['exponential', 2],
  ['zoom'],
  11,
  0.8,
  15,
  ['*', width, 0.65],
  20,
  ['*', width, 19],
]

function mapStyle() {
  const styleLayers = [{ id: 'ground', type: 'background', paint: { 'background-color': ground } }]
  for (const kind of cityLayers) {
    const line = lineKinds.has(kind)
    styleLayers.push({
      id: 'city-' + kind,
      source: 'city',
      filter: ['==', ['get', 'kind'], kind],
      type: line ? 'line' : 'fill',
      paint: line
        ? { 'line-color': cityColors[kind], 'line-width': lineWidth(['get', 'width']) }
        : { 'fill-color': cityColors[kind] },
    })
  }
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
      // Houses only blur together in the whole-city view.
      minzoom: kind === 'building' ? 14 : 0,
      paint,
    })
  }
  styleLayers.push({
    id: 'roofs',
    source: 'district',
    type: 'fill-extrusion',
    minzoom: 14,
    filter: ['==', ['get', 'kind'], 'building'],
    paint: {
      'fill-extrusion-color': '#e8ca9e',
      'fill-extrusion-height': ['get', 'height'],
      'fill-extrusion-opacity': 0.94,
    },
  })
  const sources = {
    city: { type: 'geojson', data: overview },
    district: { type: 'geojson', data: district },
  }
  return { version: 8, sources, layers: styleLayers }
}

// Keep each feature's extent so the canvas fallback draws only what is on screen.
const drawable = [
  ...cityLayers.map((kind) => [kind, cityColors[kind], overview]),
  ...layers.map((kind) => [kind, colors[kind], district]),
].map(([kind, color, source]) => ({
  kind,
  color,
  features: source.features
    .filter((f) => f.properties.kind === kind)
    .map((f) => {
      const points =
        f.geometry.type === 'LineString' ? f.geometry.coordinates : f.geometry.coordinates[0]
      const corners = points.map((p) => world(p, 0))
      const xs = corners.map(([x]) => x),
        ys = corners.map(([, y]) => y)
      return {
        line: f.geometry.type === 'LineString',
        points,
        width: f.properties.width,
        box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
      }
    }),
}))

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
  const tile = 2 ** zoom
  const view = [
    offset[0] - width / 2,
    offset[1] - height / 2,
    offset[0] + width / 2,
    offset[1] + height / 2,
  ]
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  for (const { kind, color, features } of drawable) {
    ctx.fillStyle = ctx.strokeStyle = color
    for (const { line, points, width: size, box } of features) {
      if (box[2] * tile < view[0] || box[0] * tile > view[2]) continue
      if (box[3] * tile < view[1] || box[1] * tile > view[3]) continue
      ctx.beginPath()
      for (const pair of points) ctx.lineTo(...project(pair))
      if (line) {
        ctx.lineWidth = Math.max((size || 1.6) * scale, kind === 'path' ? 0 : 0.8)
        ctx.stroke()
      } else ctx.fill()
    }
  }
  return project
}

function unworld([x, y], z) {
  const scale = 256 * 2 ** z
  const lon = (x / scale - 0.5) * 360
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / scale))) * 180) / Math.PI
  return [lon, lat]
}

// spots: every place with lon/lat, the two 3D scenes first. select(i) opens spots[i].
export function createMap(root, city, spots, select) {
  const get = (selector) => root.querySelector(selector)
  const flat = get('#plan')
  const container = get('#tiles')
  const mode = get('#perspective')
  const places = spots.map((p) => [Number(p.lon), Number(p.lat)])
  const walk = traceWalk(district, city.walk.segments)
  const hill = [...walk.points, ...places.slice(0, 2)]
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const center = walk.center.slice()
  const distance = '≈' + Math.round(walk.meters / 5) * 5 + ' м'
  get('#walk small').textContent = 'Прогулянка · ' + distance
  get('#walk strong').textContent = city.walk.destination
  const pins = spots.map((place, i) => {
    const pin = document.createElement('button')
    pin.className = 'pin'
    if (place.category === 'Парки й природа') pin.dataset.green = ''
    const number = String(i + 1).padStart(2, '0')
    pin.innerHTML = number + '<span>' + place.name + '</span>'
    // Names hide at city zoom, so keep them in the accessible name.
    pin.setAttribute('aria-label', number + ' ' + place.name)
    pin.onclick = () => select(i)
    root.append(pin)
    return pin
  })
  const widths = []
  const label = get('#mapLabel span')
  const route = get('#route')
  const hillPaths = route.querySelectorAll('.border, .trail')
  const tourPaths = route.querySelectorAll('.tourBorder, .tour')
  let tour = null
  function position(el, [x, y]) {
    el.style.left = x + 'px'
    el.style.top = y + 'px'
  }
  const pathOf = (points) =>
    'M' + points.map(([x, y]) => x.toFixed(2) + ',' + y.toFixed(2)).join('L')
  function layout(project, level, [low, high]) {
    const points = places.map(project)
    const margin = Math.min(root.clientWidth * 0.175, 82.5) + 6
    const shown = []
    // Over the whole city the names would cover each other: show them on hover or focus only.
    const far = level < (map ? 14.5 : 15.5)
    root.classList.toggle('far', far)
    pins.forEach((pin, i) => {
      const [x, y] = points[i]
      position(pin, points[i])
      pin.style.setProperty(
        '--nudge',
        clamp(clamp(x, margin, root.clientWidth - margin) - x, -30, 30) + 'px',
      )
      if (pin.hidden) return
      // Show a name only where it does not run into a name already shown.
      widths[i] = pin.lastChild.offsetWidth || widths[i] || 120
      const half = widths[i] / 2 + 6
      const quiet =
        far ||
        shown.some(
          (other) => Math.abs(other.x - x) < half + other.half && Math.abs(other.y - y) < 46,
        )
      pin.classList.toggle('quiet', quiet)
      if (!quiet) shown.push({ x, y, half })
    })
    const trail = walk.points.map(project)
    hillPaths.forEach((el) => el.setAttribute('d', pathOf(trail)))
    const gate = route.querySelector('circle')
    gate.setAttribute('cx', trail.at(-1)[0])
    gate.setAttribute('cy', trail.at(-1)[1])
    const line = tour ? pathOf(tour.line.map(project)) : ''
    tourPaths.forEach((el) => el.setAttribute('d', line))
    get('#zoomIn').disabled = level >= high - 0.01
    get('#zoomOut').disabled = level <= low + 0.01
  }
  let zoom,
    map,
    pendingMap,
    disposed = false,
    drag,
    target
  function redraw() {
    if (!map) {
      layout(flatPlan(flat, center, zoom), zoom, [minLevel, maxLevel])
      return
    }
    layout(
      (coords) => {
        const { x, y } = map.project(coords)
        return [x, y]
      },
      map.getZoom(),
      [minLevel - 1, maxLevel],
    )
  }
  // The part of the map not covered by the search label, the route card or the buttons.
  function freeArea() {
    const box = root.getBoundingClientRect()
    const scale = box.width / root.offsetWidth || 1
    const rect = (el) => {
      const r = el.getBoundingClientRect()
      return {
        left: (r.left - box.left) / scale,
        right: (r.right - box.left) / scale,
        top: (r.top - box.top) / scale,
        bottom: (r.bottom - box.top) / scale,
      }
    }
    const area = { left: 24, right: root.clientWidth - 24, top: 0, bottom: root.clientHeight - 40 }
    area.top = rect(get('#mapLabel')).bottom + 30
    for (const el of [get('#walk'), get('#mapButtons')]) {
      const r = rect(el)
      if (r.right - r.left > r.bottom - r.top) area.bottom = Math.min(area.bottom, r.top - 40)
      else area.right = Math.min(area.right, r.left - 30)
    }
    return area
  }
  // Fit points into the free part of the map. The opening view keeps its tuned proportions.
  function frame(points, highest, safe) {
    target = [points, highest, safe]
    const corners = points.map((point) => world(point, 17))
    const xs = corners.map(([x]) => x),
      ys = corners.map(([, y]) => y)
    const middle = [
      (Math.min(...xs) + Math.max(...xs)) / 2,
      (Math.min(...ys) + Math.max(...ys)) / 2,
    ]
    const halfWidth = (Math.max(...xs) - Math.min(...xs)) / 2 || 1
    const halfHeight = (Math.max(...ys) - Math.min(...ys)) / 2 || 1
    const area = safe
      ? {
          left: root.clientWidth * (0.5 - safe[0]),
          right: root.clientWidth * (0.5 + safe[0]),
          top: root.clientHeight * (0.5 - safe[1]),
          bottom: root.clientHeight * (0.5 + safe[1]),
        }
      : freeArea()
    const fit = Math.min(
      (area.right - area.left) / 2 / halfWidth,
      (area.bottom - area.top) / 2 / halfHeight,
    )
    zoom = clamp(17 + Math.log2(fit), minLevel, highest)
    // Move the view so the points sit in the middle of the free area.
    const shift = 2 ** (17 - zoom)
    middle[0] -= ((area.left + area.right) / 2 - root.clientWidth / 2) * shift
    middle[1] -= ((area.top + area.bottom) / 2 - root.clientHeight / 2) * shift
    center.splice(0, 2, ...unworld(middle, 17))
    if (map) {
      map.resize()
      map.jumpTo({ center, zoom: zoom - 1, bearing: 0 })
    }
    redraw()
  }
  // Refit whatever is in view, for example after the window changes size.
  function reset() {
    if (target) frame(...target)
  }
  function home() {
    showTour(null)
    if (pins.every((pin) => !pin.hidden)) label.textContent = city.walk.name
    frame(hill, 19.25, [0.37, 0.153])
  }
  function showTour(next) {
    tour = next
    const stops = new Set(next?.stops ?? [])
    pins.forEach((pin, i) => pin.classList.toggle('dim', !!next && !stops.has(spots[i].id)))
    route.classList.toggle('touring', !!next)
    if (next) {
      // A walk replaces any search filter, so all of its stops are on the map.
      pins.forEach((pin) => (pin.hidden = false))
      route.classList.remove('filtered')
      label.textContent = next.name
      frame(next.line, 18.5)
    }
  }
  function zoomBy(step) {
    if (map) {
      map.zoomTo(map.getZoom() + step, { duration: motion.matches ? 0 : 260 })
    } else {
      zoom = clamp(zoom + step, minLevel, maxLevel)
      redraw()
    }
  }
  get('#center').onclick = () => {
    filter(spots)
    home()
  }
  get('#overview').onclick = () => {
    if (!tour && pins.every((pin) => !pin.hidden)) label.textContent = 'Уся Полтава'
    frame(
      places.filter((_, i) => !pins[i].hidden),
      17,
    )
  }
  get('#zoomIn').onclick = () => zoomBy(1)
  get('#zoomOut').onclick = () => zoomBy(-1)
  flat.onpointerdown = (e) => {
    flat.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY, ...world(center, zoom)]
  }
  flat.onlostpointercapture = () => (drag = null)
  flat.onpointermove = (e) => {
    if (!drag) return
    const [west, south, east, north] = roam
    const [lon, lat] = unworld([drag[2] + drag[0] - e.clientX, drag[3] + drag[1] - e.clientY], zoom)
    center[0] = clamp(lon, west, east)
    center[1] = clamp(lat, south, north)
    redraw()
  }
  home()
  async function loadMap() {
    const { createVectorMap } = await import('./vector-map.js')
    if (disposed) return
    const candidate = createVectorMap(container, center, zoom - 1, mapStyle(), roam, minLevel - 1)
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
        map.easeTo({ pitch: tilted ? 0 : 42, bearing: 0, duration: motion.matches ? 0 : 550 })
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
  function filter(visible) {
    showTour(null)
    pins.forEach((pin, i) => (pin.hidden = !visible.includes(spots[i])))
    const all = visible.length === pins.length
    route.classList.toggle('filtered', !all)
    label.textContent = all ? city.walk.name : 'На карті · ' + visible.length + ' з ' + pins.length
    if (all) home()
    else if (visible.length)
      frame(
        visible.map((p) => [Number(p.lon), Number(p.lat)]),
        17.5,
      )
  }
  return {
    distance,
    filter,
    reset,
    showTour,
    focus(spot) {
      filter(spots)
      frame([[Number(spot.lon), Number(spot.lat)]], 17.5)
    },
    dispose() {
      disposed = true
      pendingMap?.remove()
      map?.remove()
    },
  }
}
