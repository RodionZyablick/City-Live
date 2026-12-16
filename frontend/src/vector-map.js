import { Map, setWorkerUrl } from 'maplibre-gl'
import workerSource from 'maplibre-gl/dist/maplibre-gl-worker.mjs?raw'

// Supply a local worker so the same map runs in the portable HTML build.
const worker = new Blob([workerSource], { type: 'text/javascript' })
setWorkerUrl(URL.createObjectURL(worker))

export function createVectorMap(container, center, zoom, style, bounds, minZoom) {
  const [west, south, east, north] = bounds
  return new Map({
    container,
    center,
    zoom,
    style,
    maxBounds: [
      [west, south],
      [east, north],
    ],
    pitch: 42,
    maxPitch: 60,
    minZoom,
    maxZoom: 20,
    scrollZoom: false,
    dragRotate: false,
    pitchWithRotate: false,
    keyboard: false,
    attributionControl: false,
    renderWorldCopies: false,
    fadeDuration: 0,
  })
}
