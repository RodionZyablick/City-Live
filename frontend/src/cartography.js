import { world } from './engine.js'
import { buildAtlas, extent, anchor, pointsOf, contains } from './atlas.js'
import detailUrl from '../../content/poltava/detail.geojson.gz?url'

export async function loadAtlas(overview, district) {
  let detail = []
  try {
    const response = await fetch(detailUrl)
    if (!response.ok) throw Error(response.status)
    const bytes = new Uint8Array(await response.arrayBuffer())
    const body =
      bytes[0] === 31 && bytes[1] === 139
        ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
        : bytes
    detail = (await new Response(body).json()).features
  } catch (error) {
    console.warn('Showing the base map without address detail', error.message)
  }
  const ids = new Set(detail.map((f) => f.id))
  return buildAtlas(
    [...overview.features, ...district.features].filter((f) => !ids.has(f.id)).concat(detail),
  )
}

const ground = '#eee9dc'
const areas = {
  wood: '#91b394',
  park: '#afc9a0',
  grass: '#cedbb1',
  grounds: '#e3d7b7',
  water: '#8fc5d2',
  pitch: '#a4c8a4',
  square: '#e0d4c2',
  garden: '#dfaa8a',
  building: '#d3b99c',
}
const lines = {
  river: ['#8fc5d2', 0],
  rail: ['#b4aaa1', 11],
  trees: ['#8caf82', 15],
  lane: ['#fffdf6', 14],
  walkway: ['#fff6de', 13],
  road: ['#fffffb', 11],
  artery: ['#ffecb5', 0],
  path: ['#fffaf0', 15],
  steps: ['#af967d', 16],
}
const cased = ['lane', 'road', 'artery', 'walkway', 'path']
export const options = {
  buildings: ['building', 'roofs', 'numbers', 'shadow'],
  labels: ['districts', 'avenues', 'streets', 'parks', 'numbers', 'stopNames', 'plazas'],
  transport: ['stop', 'stopNames'],
}
const roadWidth = (edge) => {
  const width = ['coalesce', ['get', 'width'], 1.7]
  const pixels = (scale, min) => ['+', edge, ['max', min, ['*', width, scale]]]
  // At 49.58° N, one metre at zoom 16 is 1.29 CSS pixels with 512 px tiles.
  return [
    'interpolate',
    ['exponential', 2],
    ['zoom'],
    10,
    pixels(0.02, 0.7),
    13,
    pixels(0.16, 1.3),
    16,
    pixels(1.29, 1.7),
    20,
    pixels(20.65, 2),
  ]
}
export function mapStyle(atlas) {
  const layers = [{ id: 'ground', type: 'background', paint: { 'background-color': ground } }]
  function layer(id, kinds, type, minzoom, paint, layout = {}) {
    layers.push({
      id,
      type,
      source: 'atlas',
      minzoom,
      filter: ['in', ['get', 'kind'], ['literal', kinds]],
      paint,
      layout,
    })
  }
  for (const [kind, color] of Object.entries(areas)) {
    if (kind === 'building') continue
    layer(kind, [kind], 'fill', 0, { 'fill-color': color })
  }
  for (const edge of [true, false]) {
    for (const [kind, [color, min]] of Object.entries(lines)) {
      if (edge && !cased.includes(kind)) continue
      const paint = {
        'line-color': edge ? '#d1c4af' : color,
        'line-width': roadWidth(edge ? 1.8 : 0),
      }
      if (!edge && (kind === 'rail' || kind === 'steps')) paint['line-dasharray'] = [0.65, 0.85]
      if (kind === 'trees') paint['line-dasharray'] = [0.15, 1.15]
      layer(edge ? kind + 'Edge' : kind, [kind], 'line', edge ? Math.max(min, 13) : min, paint, {
        'line-cap': kind === 'steps' ? 'butt' : 'round',
        'line-join': 'round',
      })
    }
  }
  const cultural = ['==', ['get', 'cultural'], true]
  layer('shadow', ['building'], 'fill', 14, {
    'fill-color': '#584c39',
    'fill-opacity': 0.16,
    'fill-translate': [
      'interpolate',
      ['exponential', 2],
      ['zoom'],
      14,
      ['literal', [0.8, 0.5]],
      17,
      ['literal', [6, 4]],
      20,
      ['literal', [48, 32]],
    ],
  })
  layer('building', ['building'], 'fill', 13, {
    'fill-color': ['case', cultural, '#d89976', areas.building],
    'fill-outline-color': '#bc9d7b',
  })
  layer('roofs', ['building'], 'fill-extrusion', 14, {
    'fill-extrusion-color': ['case', cultural, '#e5a77e', '#eed7b4'],
    'fill-extrusion-height': ['get', 'height'],
    'fill-extrusion-opacity': 0.98,
  })
  layer('tree', ['tree'], 'circle', 16, {
    'circle-color': '#77a471',
    'circle-stroke-color': '#aec88c',
    'circle-stroke-width': 1.5,
    'circle-radius': ['interpolate', ['exponential', 2], ['zoom'], 16, 2, 20, 30],
    'circle-pitch-alignment': 'map',
  })
  layer('stop', ['stop'], 'circle', 14, {
    'circle-color': '#347089',
    'circle-radius': 4.5,
    'circle-stroke-color': '#fff',
    'circle-stroke-width': 2,
  })
  function label(id, kinds, min, size, color, extra = {}, field = 'name') {
    layer(
      id,
      kinds,
      'symbol',
      min,
      { 'text-color': color, 'text-halo-color': '#fffdf3', 'text-halo-width': 1.5 },
      {
        'text-field': ['get', field],
        'text-font': ['Manrope Variable', 'Arial'],
        'text-size': size,
        'text-padding': 5,
        'text-max-width': 12,
        'text-pitch-alignment': 'viewport',
        ...extra,
      },
    )
  }
  label('districts', ['district'], 10, 14, '#586452', {
    'text-letter-spacing': 0.09,
    'text-transform': 'uppercase',
  })
  layers.at(-1).maxzoom = 15
  label('parks', ['park', 'grounds', 'wood'], 13, 13, '#326344')
  const along = { 'symbol-placement': 'line', 'symbol-spacing': 340, 'text-max-angle': 30 }
  label('avenues', ['artery'], 12, 13, '#735734', along)
  label('streets', ['road', 'walkway', 'lane', 'path'], 14, 12, '#60594c', along)
  label('plazas', ['plaza', 'square'], 15, 14, '#815e43')
  label('stopNames', ['stop'], 16, 11, '#215b74', {
    'text-anchor': 'top',
    'text-offset': [0, 0.65],
  })
  label('numbers', ['building'], 16.75, 11, '#705643', {}, 'number')
  layers.at(-1).filter = [
    'all',
    ['==', ['get', 'kind'], 'building'],
    ['has', 'number'],
    ['!=', ['get', 'cultural'], true],
  ]
  return {
    version: 8,
    sources: {
      atlas: {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: atlas.features },
        maxzoom: 18,
        tolerance: 0.32,
      },
    },
    layers,
  }
}

export function unworld([x, y], z) {
  const scale = 256 * 2 ** z
  const lon = (x / scale - 0.5) * 360
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / scale))) * 180) / Math.PI
  return [lon, lat]
}

export function flatPlan(canvas, center, zoom, atlas, settings) {
  const { clientWidth: w, clientHeight: h } = canvas
  const ratio = Math.min(devicePixelRatio, 1.5)
  if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
    canvas.width = Math.round(w * ratio)
    canvas.height = Math.round(h * ratio)
  }
  const ctx = canvas.getContext('2d')
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
  ctx.fillStyle = ground
  ctx.fillRect(0, 0, w, h)
  const [x0, y0] = world(center, zoom)
  function project(p) {
    const [x, y] = world(p, zoom)
    return [x - x0 + w / 2, y - y0 + h / 2]
  }
  const unproject = ([x, y]) => unworld([x + x0 - w / 2, y + y0 - h / 2], zoom)
  const level = zoom - 1,
    scale = 1.29 * 2 ** (level - 16)
  const byKind = {}
  const bounds = extent([unproject([0, 0]), unproject([w, h])])
  for (const f of atlas.visible(bounds)) {
    const k = f.properties.kind
    if (k === 'building' && (!settings.buildings || level < 13)) continue
    if (k === 'stop' && (!settings.transport || level < 14)) continue
    if (lines[k] && level < lines[k][1]) continue
    ;(byKind[k] ??= []).push(f)
  }
  ctx.lineCap = ctx.lineJoin = 'round'
  function path(points) {
    for (const point of points) ctx.lineTo(...project(point))
  }
  for (const [k, color] of Object.entries(areas)) {
    for (const f of byKind[k] || []) {
      ctx.fillStyle = f.properties.cultural ? '#d18c63' : color
      ctx.beginPath()
      for (const ring of f.geometry.coordinates) {
        path(ring)
        ctx.closePath()
      }
      ctx.fill('evenodd')
    }
  }
  for (const edge of [true, false]) {
    for (const [k, [color]] of Object.entries(lines)) {
      if (edge && (!cased.includes(k) || level < 13)) continue
      ctx.strokeStyle = edge ? '#d1c4af' : color
      ctx.setLineDash(k === 'rail' || k === 'steps' ? [4, 4] : [])
      for (const f of byKind[k] || []) {
        ctx.lineWidth = Math.max((f.properties.width || 1.7) * scale, 1) + (edge ? 1.8 : 0)
        ctx.beginPath()
        path(pointsOf(f))
        ctx.stroke()
      }
    }
  }
  ctx.setLineDash([])
  for (const k of ['tree', 'stop']) {
    if (k === 'tree' && level < 16) continue
    ctx.fillStyle = k === 'tree' ? '#77a471' : '#347089'
    ctx.strokeStyle = k === 'tree' ? '#aec88c' : '#fff'
    ctx.lineWidth = 2
    for (const f of byKind[k] || []) {
      ctx.beginPath()
      ctx.arc(...project(anchor(f)), k === 'stop' ? 4.5 : scale * 1.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.stroke()
    }
  }
  if (settings.labels) drawNames(ctx, byKind, level, project, w, h)
  return { project, unproject }
}

function drawNames(ctx, byKind, level, project, w, h) {
  const boxes = [],
    seen = new Set()
  ctx.font = '600 12px "Manrope Variable", Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 3
  ctx.strokeStyle = '#fffef6'
  const limits = {
    district: 10,
    park: 13,
    plaza: 15,
    artery: 12,
    road: 14,
    walkway: 14,
    stop: 16,
    building: 16.75,
  }
  for (const [kind, min] of Object.entries(limits)) {
    if (level < min || (kind === 'district' && level >= 15)) continue
    for (const f of byKind[kind] || []) {
      const label = kind === 'building' ? f.properties.number : f.properties.name
      if (!label || seen.has(label)) continue
      let [x, y] = project(anchor(f))
      if (kind === 'stop') y += 16
      if (x < 4 || y < 4 || x > w || y > h) continue
      const half = ctx.measureText(label).width / 2 + 7
      if (boxes.some(([u, v, r]) => Math.abs(u - x) < r + half && Math.abs(v - y) < 22)) continue
      if (kind !== 'building') seen.add(label)
      boxes.push([x, y, half])
      ctx.fillStyle = kind === 'park' ? '#326344' : kind === 'stop' ? '#215b74' : '#60594c'
      ctx.strokeText(label, x, y)
      ctx.fillText(label, x, y)
    }
  }
}

export function hitTest(atlas, pixel, project, unproject, level, settings) {
  const [x, y] = pixel,
    window = [
      [-12, -12],
      [12, 12],
      [12, -12],
      [-12, 12],
    ]
  const bounds = extent(window.map(([u, v]) => unproject([x + u, y + v])))
  const point = unproject(pixel)
  let best,
    dist = Infinity
  for (const f of atlas.visible(bounds)) {
    const p = f.properties
    if (p.kind === 'stop' && settings.transport && level >= 14) {
      const [u, v] = project(anchor(f))
      if (Math.hypot(x - u, y - v) < 12) return f
    }
    if (f.geometry.type === 'Polygon') {
      if (p.kind === 'building' && (!settings.buildings || level < 13)) continue
      if (!p.name && p.kind !== 'building') continue
      if (!contains(f.geometry.coordinates, point)) continue
      if (p.kind === 'building') return f
      best ??= f
    }
    if (f.geometry.type !== 'LineString' || !p.name || level < (lines[p.kind]?.[1] ?? 0)) continue
    let [u, v] = project(pointsOf(f)[0])
    for (const coord of pointsOf(f).slice(1)) {
      const [a, b] = project(coord),
        dx = a - u,
        dy = b - v
      const t = Math.min(1, Math.max(0, ((x - u) * dx + (y - v) * dy) / (dx * dx + dy * dy || 1)))
      const d = Math.hypot(x - u - t * dx, y - v - t * dy)
      if (d < dist && d < Math.max(8, (p.width || 1) * 0.65 * 2 ** (level - 16))) {
        best = f
        dist = d
      }
      u = a
      v = b
    }
  }
  return best
}
