import kyiv from '../../content/cities/kyiv.geojson.gz?url'
import lviv from '../../content/cities/lviv.geojson.gz?url'
import odesa from '../../content/cities/odesa.geojson.gz?url'
import { walkTrack } from './walk.js'
import { flatPlan, unworld, mapStyle } from './cartography.js'
import { buildAtlas } from './atlas.js'
import { world, clamp } from './engine.js'

export async function cityMap(city) {
  const res = await fetch({ kyiv, lviv, odesa }[city.id])
  if (!res.ok) throw Error(res.status)
  const bytes = new Uint8Array(await res.arrayBuffer())
  const body =
    bytes[0] === 31 && bytes[1] === 139
      ? new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))
      : bytes
  const { features, route } = await new Response(body).json()
  const atlas = buildAtlas(features)
  const track = walkTrack(route)
  return function mount(plan, media, toast) {
    const canvas = plan.querySelector('canvas'),
      pins = plan.querySelector('#cityPins')
    const vector = plan.querySelector('#cityVector'),
      mode = plan.querySelector('#dimension')
    const paths = plan.querySelectorAll('#cityTrack path'),
      dot = plan.querySelector('#cityTrack circle')
    const page = plan.parentElement,
      play = page.querySelector('#cityPlay'),
      caption = page.querySelector('#cityText small')
    const [south, west, north, east] = city.bbox.split(',').map(Number)
    const markers = city.stops.map(({ lon, lat, name, photo }, i) => {
      const el = document.createElement('button')
      el.dataset.stop = i
      el.style.backgroundImage = 'url("' + media[photo.thumbnail] + '")'
      const badge = document.createElement('b')
      badge.textContent = '0' + (i + 1)
      const label = document.createElement('span')
      label.textContent = name
      el.append(badge, label)
      el.setAttribute('aria-label', name)
      el.title = name
      return { el, point: [lon, lat] }
    })
    // Keep unprojected pins out of the hit-test tree on slow first frames.
    pins.hidden = true
    pins.replaceChildren(...markers.map((m) => m.el))
    let center,
      zoom,
      frame,
      minimum,
      vectorMap,
      pending,
      disposed = false
    let progress = 0,
      playing = false,
      tick,
      project
    const distance = Math.round(track.meters / 10) * 10
    const reduce = matchMedia('(prefers-reduced-motion:reduce)')
    function position() {
      if (!project) return
      const [x, y] = project(track.at(progress))
      dot.setAttribute('cx', x)
      dot.setAttribute('cy', y)
      paths[2].setAttribute('stroke-dasharray', progress + ' 1')
      caption.textContent =
        city.name +
        ' · ' +
        (progress ? Math.min(distance, Math.round(track.meters * progress)) + ' / ' : '≈ ') +
        distance +
        ' м'
    }
    function pause() {
      playing = false
      cancelAnimationFrame(tick)
      play.setAttribute('aria-pressed', 'false')
      play.textContent = progress === 1 ? '↻ Знову' : progress ? '▶ Далі' : '▶ Пройти'
    }
    play.onclick = () => {
      if (playing) return pause()
      if (progress >= 1) progress = 0
      playing = true
      play.setAttribute('aria-pressed', 'true')
      play.textContent = 'Ⅱ Пауза'
      const start = performance.now() - progress * 18000
      function advance(now) {
        progress = clamp((now - start) / 18000)
        position()
        if (progress < 1) tick = requestAnimationFrame(advance)
        else pause()
      }
      tick = requestAnimationFrame(advance)
    }
    mode.hidden = !document.querySelector('#model').getContext('webgl2')
    const duration = () => (reduce.matches ? 0 : 500)
    function pitched() {
      const active = vectorMap.getPitch() > 10
      mode.textContent = active ? '2D' : '3D'
      mode.setAttribute('aria-pressed', String(active))
      for (const id of ['roofs', 'shadow'])
        vectorMap.setLayoutProperty(id, 'visibility', active ? 'visible' : 'none')
    }
    mode.onclick = async () => {
      if (vectorMap) {
        if (vectorMap.getPitch() <= 10)
          vectorMap.setLayoutProperty('roofs', 'visibility', 'visible')
        vectorMap.easeTo({
          pitch: vectorMap.getPitch() > 10 ? 0 : 44,
          bearing: 0,
          duration: duration(),
        })
        return
      }
      mode.disabled = true
      mode.textContent = '…'
      try {
        const { createVectorMap } = await import('./vector-map.js')
        if (disposed) return
        vector.hidden = false
        pending = createVectorMap(
          vector,
          center,
          zoom - 1,
          mapStyle(atlas),
          [west, south, east, north],
          minimum - 1,
        )
        pending.once('load', () => {
          if (disposed) return
          vectorMap = pending
          pending = null
          mode.disabled = false
          canvas.hidden = true
          vectorMap.on('move', redraw)
          vectorMap.on('pitchend', pitched)
          vectorMap.resize()
          vectorMap.jumpTo({ center, zoom: zoom - 1, pitch: 44 })
          pitched()
          redraw()
        })
      } catch {
        if (!disposed) {
          mode.hidden = true
          vector.hidden = true
          toast('3D недоступне. Відкрито плоску карту')
        }
      }
    }
    function draw() {
      frame = 0
      if (!plan.clientWidth || disposed) return
      project = vectorMap
        ? (p) => {
            const { x, y } = vectorMap.project(p)
            return [x, y]
          }
        : flatPlan(canvas, center, zoom, atlas, { labels: true, buildings: true, transport: true })
            .project
      const d =
        'M' +
        route
          .map((p) =>
            project(p)
              .map((v) => v.toFixed(1))
              .join(','),
          )
          .join('L')
      for (const path of paths) path.setAttribute('d', d)
      position()
      for (const { el, point } of markers) {
        const [x, y] = project(point)
        el.style.left = x + 'px'
        el.style.top = y + 'px'
        el.classList.toggle('rightSide', x > plan.clientWidth - 220)
        el.classList.toggle(
          'edge',
          x < 100 || x > plan.clientWidth - 100 || y > plan.clientHeight - 155,
        )
      }
      pins.hidden = false
    }
    function redraw() {
      if (!frame) frame = requestAnimationFrame(draw)
    }
    function fit() {
      const w = plan.clientWidth,
        h = plan.clientHeight
      if (!w || !h) return
      const points = markers
        .map((m) => m.point)
        .concat(route)
        .map((p) => world(p, 17))
      const x = points.map((p) => p[0]),
        y = points.map((p) => p[1])
      const l = Math.min(...x),
        r = Math.max(...x),
        t = Math.min(...y),
        b = Math.max(...y)
      center = unworld([(l + r) / 2, (t + b) / 2], 17)
      zoom = clamp(
        17 +
          Math.log2(
            Math.min(
              (w - Math.max(180, Math.min(w * 0.23, 325))) / (r - l),
              Math.max(h * 0.41, h - 390) / (b - t),
            ),
          ),
        13,
        18,
      )
      minimum = zoom - 0.2
      if (vectorMap) {
        vectorMap.resize()
        vectorMap.setMinZoom(minimum - 1)
        vectorMap.jumpTo({ center, zoom: zoom - 1, bearing: 0 })
      }
      redraw()
    }
    function change(dx, dy, dz, x = canvas.clientWidth / 2, y = canvas.clientHeight / 2) {
      const a = x - canvas.clientWidth / 2,
        b = y - canvas.clientHeight / 2
      const [cx, cy] = world(center, zoom),
        next = clamp(zoom + dz, minimum, 19)
      const ratio = 2 ** (next - zoom)
      const [lon, lat] = unworld([(cx + a) * ratio - a - dx, (cy + b) * ratio - b - dy], next)
      center = [clamp(lon, west, east), clamp(lat, south, north)]
      zoom = next
      redraw()
    }
    const fingers = new Map()
    function gesture() {
      const [a, b = a] = fingers.values()
      return [
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2,
        Math.max(1, Math.hypot(a[0] - b[0], a[1] - b[1])),
      ]
    }
    canvas.onpointerdown = (e) => {
      if (fingers.size >= 2) return
      canvas.setPointerCapture(e.pointerId)
      fingers.set(e.pointerId, [e.clientX, e.clientY])
    }
    canvas.onpointermove = (e) => {
      if (!fingers.has(e.pointerId)) return
      const [x, y, s] = gesture()
      fingers.set(e.pointerId, [e.clientX, e.clientY])
      const [u, v, z] = gesture()
      change(u - x, v - y, Math.log2(z / s), x, y)
    }
    canvas.onlostpointercapture =
      canvas.onpointercancel =
      canvas.onpointerup =
        (e) => fingers.delete(e.pointerId)
    canvas.onwheel = (e) => {
      e.preventDefault()
      change(0, 0, -e.deltaY * 0.002, e.offsetX, e.offsetY)
    }
    plan.onclick = (e) => {
      const button = e.target.closest('[data-scale]')
      if (!button) return
      const delta = Number(button.dataset.scale)
      if (!delta) fit()
      else if (vectorMap) vectorMap.zoomTo(vectorMap.getZoom() + delta, { duration: duration() })
      else change(0, 0, delta)
    }
    const observer = new ResizeObserver(fit)
    observer.observe(plan)
    return {
      pause,
      open() {
        play.hidden = false
        fit()
        pause()
      },
      dispose() {
        disposed = true
        pause()
        play.onclick = mode.onclick = null
        mode.disabled = false
        mode.textContent = '3D'
        mode.hidden = true
        mode.setAttribute('aria-pressed', 'false')
        pending?.remove()
        vectorMap?.remove()
        vector.hidden = true
        canvas.hidden = false
        for (const path of paths) path.removeAttribute('d')
        dot.removeAttribute('cx')
        dot.removeAttribute('cy')
        observer.disconnect()
        cancelAnimationFrame(frame)
        canvas.onpointerdown =
          canvas.onpointermove =
          canvas.onpointerup =
          canvas.onpointercancel =
          canvas.onlostpointercapture =
          canvas.onwheel =
          plan.onclick =
            null
        pins.replaceChildren()
      },
    }
  }
}
