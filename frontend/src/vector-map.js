import { Map, setWorkerUrl } from 'maplibre-gl'
import workerSource from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw'
export { addLandmarks } from './landmarks.js'

// Supply a local worker so the same map runs in the portable HTML build.
const worker = new Blob([workerSource], { type: 'text/javascript' })
setWorkerUrl(URL.createObjectURL(worker))

export function createVectorMap(container, center, zoom, style, bounds, minZoom) {
  const [west, south, east, north] = bounds
  const map = new Map({
    container,
    center,
    zoom,
    style,
    canvasContextAttributes: { antialias: true },
    pitch: 42,
    maxPitch: 60,
    minZoom,
    maxZoom: 20,
    scrollZoom: false,
    dragRotate: true,
    pitchWithRotate: true,
    keyboard: false,
    attributionControl: false,
    renderWorldCopies: false,
    fadeDuration: 0,
  })
  // Bound the centre, not the viewport. A wide screen must still be able to
  // show every stop above the floating card, just like the canvas map.
  map.on('moveend', () => {
    const { lng, lat } = map.getCenter()
    const x = Math.max(west, Math.min(lng, east))
    const y = Math.max(south, Math.min(lat, north))
    if (Math.abs(x - lng) > 1e-7 || Math.abs(y - lat) > 1e-7) map.setCenter([x, y])
  })
  return map
}
