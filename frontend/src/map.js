import { world, clamp } from './engine.js'
import { groupMarkers } from './markers.js'
import { traceWalk, walkTrack, measurePath, nearestPlaces, accuracyRing } from './walk.js'
import district from '../../content/poltava/ivanova-hora.json'
import cityBase from '../../content/poltava/city-map.json'

import { address, anchor, kinds, pointsOf, scaleBar } from './atlas.js'
import { flatPlan, loadAtlas, mapStyle, options, unworld, hitTest } from './cartography.js'

const minLevel = 10,
  maxLevel = 20
const roam = (([west, south, east, north]) => {
  const [x, y] = [(east - west) / 2, (north - south) / 2]
  return [west - x, south - y, east + x, north + y]
})(cityBase.bbox)
// The guide order is also the pin order. select(i) opens spots[i].
export async function createMap(
  root,
  city,
  spots,
  { select, group, change, cancelled, nearby, notify },
) {
  const atlas = await loadAtlas(cityBase, district)
  if (cancelled()) return
  const get = (selector) => root.querySelector(selector)
  const flat = get('#plan')
  const container = get('#tiles')
  const mode = get('#perspective')
  const places = spots.map((p) => [Number(p.lon), Number(p.lat)])
  const walk = traceWalk(district, city.walk.segments)
  const hill = [...walk.points, ...places.slice(0, 4)]
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const center = walk.center.slice()
  const distance = '≈' + Math.round(walk.meters / 5) * 5 + ' м'
  const indices = spots.map((_, i) => i)
  let selected = indices
  const clusters = []
  const pins = spots.map((place, i) => {
    const pin = document.createElement('button')
    pin.className = 'pin'
    if (place.category === 'Парки й природа') pin.dataset.green = ''
    if (place.category === 'Університети') pin.dataset.university = ''
    const number = String(i + 1).padStart(2, '0')
    pin.innerHTML = number + '<span>' + place.name + '</span>'
    // Names hide at city zoom, so keep them in the accessible name.
    pin.setAttribute('aria-label', number + ' ' + place.name)
    pin.onclick = () => {
      closeInfo()
      toggleOptions(false)
      select(i)
    }
    root.append(pin)
    return pin
  })
  function clusterButton(index) {
    if (!clusters[index]) {
      const button = document.createElement('button')
      button.className = 'cluster'
      button.onclick = () => {
        closeInfo()
        toggleOptions(false)
        group(button.dataset.members.split(',').map(Number))
      }
      clusters.push(button)
      root.append(button)
    }
    return clusters[index]
  }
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
  function layout(level, [low, high]) {
    const points = places.map(project)
    const raised = map && map.getPitch() > 10 && level >= 15.5 && settings.buildings
    const lift = raised ? clamp(18 + 2 ** (level - 15) * 2, 25, 58) : 0
    points.slice(0, 4).forEach((point) => {
      point[1] += lift
    })
    const margin = Math.min(root.clientWidth * 0.175, 82.5) + 6
    const shown = []
    const far = level < (map ? 14.5 : 15.5)
    root.classList.toggle('far', far)
    const inset = clamp(root.clientHeight * 0.09, 48, 80)
    const inView = selected.filter((i) => {
      const [x, y] = points[i]
      return x >= 20 && y >= inset && x <= root.clientWidth - 20 && y <= root.clientHeight - inset
    })
    const groups = groupMarkers(points, inView)
    const single = new Set()
    let count = 0
    for (const { x, y, members } of groups) {
      if (members.length === 1) {
        single.add(members[0])
        continue
      }
      const button = clusterButton(count++)
      button.hidden = false
      position(button, [x, y])
      if (button.dataset.members !== members.join(',')) {
        button.dataset.members = members.join(',')
        button.textContent = members.length
        button.setAttribute(
          'aria-label',
          'Місць поруч · ' + members.length + '. ' + members.map((i) => spots[i].name).join(', '),
        )
      }
    }
    for (let i = count; i < clusters.length; i++) clusters[i].hidden = true
    pins.forEach((pin, i) => {
      pin.hidden = !single.has(i)
      if (pin.hidden) return
      pin.classList.toggle('raised', i < 4 && raised)
      pin.style.setProperty('--leader', Math.max(0, lift - 16) + 'px')
      const [x, y] = points[i]
      position(pin, points[i])
      const nudge = clamp(clamp(x, margin, root.clientWidth - margin) - x, -80, 80)
      pin.style.setProperty('--nudge', nudge + 'px')
      widths[i] = pin.lastChild.offsetWidth || widths[i] || 120
      const half = widths[i] / 2 + 6
      const quiet =
        far ||
        groups.some((g) => Math.abs(g.x - x - nudge) < half + 20 && g.y > y + 6 && g.y < y + 90) ||
        shown.some(
          (other) =>
            Math.abs(other.x - x - nudge) < half + other.half && Math.abs(other.y - y) < 46,
        )
      pin.classList.toggle('quiet', quiet)
      if (!quiet) shown.push({ x: x + nudge, y, half })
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
  let project, unproject
  function redraw() {
    if (!map) {
      ;({ project, unproject } = flatPlan(flat, center, zoom, atlas, settings))
      layout(zoom, [minLevel, maxLevel])
    } else {
      project = (coords) => {
        const { x, y } = map.project(coords)
        return [x, y]
      }
      unproject = (point) => map.unproject(point).toArray()
      layout(map.getZoom(), [minLevel - 1, maxLevel])
    }
    drawSurvey()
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
    area.top = rect(get('#mapSearch')).bottom + 30
    for (const el of [get('#walk'), get('#mapButtons')]) {
      const r = rect(el)
      if (r.right - r.left > r.bottom - r.top) {
        if (r.bottom < root.clientHeight / 2) area.top = Math.max(area.top, r.bottom + 30)
        else area.bottom = Math.min(area.bottom, r.top - 40)
      } else area.right = Math.min(area.right, r.left - 30)
    }
    if (area.bottom < area.top + 55) {
      area.top = Math.min(area.top, root.clientHeight * 0.36)
      area.bottom = Math.max(area.bottom, root.clientHeight * 0.61)
    }
    return area
  }
  // Fit points into the free part of the map. The opening view keeps its tuned proportions.
  function frame(points, highest, safe, animate = true) {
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
    zoom = clamp(17 + Math.log2(Math.max(0.001, fit)), minLevel, highest)
    // Move the view so the points sit in the middle of the free area.
    const shift = 2 ** (17 - zoom)
    middle[0] -= ((area.left + area.right) / 2 - root.clientWidth / 2) * shift
    const lift = safe && root.clientWidth <= 740 ? Math.min(35, root.clientHeight * 0.05) : 0
    middle[1] -= ((area.top + area.bottom) / 2 - root.clientHeight / 2 - lift) * shift
    center.splice(0, 2, ...unworld(middle, 17))
    if (map) {
      map.resize()
      const camera = { center, zoom: zoom - 1, bearing: 0, pitch: safe ? 42 : 0 }
      if (animate && !motion.matches) map.easeTo({ ...camera, duration: 680 })
      else map.jumpTo(camera)
    }
    redraw()
  }
  // Refit whatever is in view, for example after the window changes size.
  function reset() {
    if (target) frame(...target, false)
    else if (map) map.resize()
    else redraw()
  }
  function choose(items, title, next = null, mode = 'city') {
    closeInfo()
    toggleOptions(false)
    selected = items
    tour = next
    label.textContent = title
    for (const button of root.querySelectorAll('[data-browse]')) {
      const active =
        mode === 'filter' &&
        spots.every((p, i) => (p.category === button.dataset.browse) === items.includes(i))
      button.setAttribute('aria-pressed', String(active))
    }
    route.classList.toggle('touring', !!tour)
    route.classList.toggle('filtered', mode !== 'hill' && !tour)
    pins.forEach((pin, i) => {
      const number = String(1 + (tour ? selected.indexOf(i) : i)).padStart(2, '0')
      pin.firstChild.textContent = number
      pin.setAttribute('aria-label', number + ' ' + spots[i].name)
    })
    change(tour, mode, distance)
  }
  function home() {
    choose(indices, city.walk.name, null, 'hill')
    frame(hill, 19.25, [0.395, 0.163])
  }
  function showTour(next) {
    const members = next.stops.map((id) => spots.findIndex((spot) => spot.id === id))
    choose(members, next.name, next, 'route')
    frame([...next.line, ...members.map((i) => places[i])], 18.5)
  }
  function overview() {
    choose(indices, 'Уся Полтава')
    frame(places, 17)
  }
  function zoomBy(step) {
    target = null
    if (map) {
      map.zoomTo(map.getZoom() + step, { duration: motion.matches ? 0 : 260 })
    } else {
      zoom = clamp(zoom + step, minLevel, maxLevel)
      redraw()
    }
  }
  get('#center').onclick = home
  get('#overview').onclick = overview
  get('#zoomIn').onclick = () => zoomBy(1)
  get('#zoomOut').onclick = () => zoomBy(-1)
  // MapLibre handles its own canvas. A wheel over an HTML label or pin
  // must also zoom the map and keep the journey at the final stop.
  root.onwheel = (event) => {
    if (!event.deltaY || event.defaultPrevented || event.target.closest('#mapOptions')) return
    if (map && container.contains(event.target)) return
    event.preventDefault()
    zoomBy(clamp(-event.deltaY / 350, -1, 1))
  }
  flat.onpointerdown = (e) => {
    flat.setPointerCapture(e.pointerId)
    drag = [e.clientX, e.clientY, ...world(center, zoom)]
  }
  flat.onpointerup = (e) => {
    if (drag && Math.hypot(e.clientX - drag[0], e.clientY - drag[1]) < 5)
      tap([e.offsetX, e.offsetY])
  }
  flat.onlostpointercapture = () => (drag = null)
  flat.onpointermove = (e) => {
    if (!drag) return
    target = null
    const [west, south, east, north] = roam
    const [lon, lat] = unworld([drag[2] + drag[0] - e.clientX, drag[3] + drag[1] - e.clientY], zoom)
    center[0] = clamp(lon, west, east)
    center[1] = clamp(lat, south, north)
    redraw()
  }
  const settings = { labels: true, buildings: true, transport: true }
  const info = get('#mapInfo'),
    scale = get('#scale'),
    path = get('#rulerLine')
  const ruler = []
  const player = get('#playback'),
    slider = get('#playback input'),
    walker = get('#walker'),
    control = get('#playPause')
  let track,
    animationId,
    progress = 0
  function locateWalker() {
    if (!track) return
    const [x, y] = project(track.at(progress))
    walker.setAttribute('cx', x)
    walker.setAttribute('cy', y)
  }
  function seek(fraction) {
    progress = clamp(fraction)
    slider.value = String(Math.round(progress * 1000))
    const note = Math.round(progress * track.meters) + ' / ' + Math.round(track.meters) + ' м'
    get('#playback small').textContent = note
    slider.setAttribute('aria-valuetext', note)
    locateWalker()
  }
  function pause() {
    cancelAnimationFrame(animationId)
    animationId = 0
    control.textContent = progress === 1 ? '↻' : '▶'
    control.setAttribute('aria-label', progress === 1 ? 'Повторити' : 'Відтворити')
  }
  function resume() {
    if (progress === 1) seek(0)
    const duration = clamp(track.meters * 12, 14000, 42000)
    const start = performance.now() - progress * duration
    control.textContent = 'Ⅱ'
    control.setAttribute('aria-label', 'Пауза')
    function advance(now) {
      seek((now - start) / duration)
      if (progress === 1) pause()
      else animationId = requestAnimationFrame(advance)
    }
    animationId = requestAnimationFrame(advance)
  }
  control.onclick = () => (animationId ? pause() : resume())
  slider.oninput = () => {
    seek(slider.valueAsNumber / 1000)
    pause()
  }
  function play(next) {
    if (next) showTour(next)
    else home()
    track = walkTrack(next?.line ?? walk.points)
    showInfo('', '')
    player.hidden = false
    walker.setAttribute('visibility', 'visible')
    seek(0)
    pause()
    if (!motion.matches) resume()
  }
  let measuring = false,
    selectedFeature
  function toggleOptions(open) {
    get('#mapOptions').hidden = !open
    get('#layers').setAttribute('aria-expanded', String(open))
  }
  function syncLayers() {
    for (const name in settings) get('#mapOptions [name=' + name + ']').checked = settings[name]
    if (!map) return
    for (const layer of new Set(Object.values(options).flat())) {
      const visible = Object.entries(options).every(
        ([key, list]) => !list.includes(layer) || settings[key],
      )
      const show = visible && (!['roofs', 'shadow'].includes(layer) || map.getPitch() > 10)
      map.setLayoutProperty(layer, 'visibility', show ? 'visible' : 'none')
    }
  }
  get('#layers').onclick = () => toggleOptions(get('#mapOptions').hidden)
  get('#mapOptions').onchange = (e) => {
    settings[e.target.name] = e.target.checked
    syncLayers()
    if (selectedFeature) closeInfo()
    redraw()
  }
  const locate = get('#locate'),
    here = get('#here'),
    accuracy = get('#accuracy')
  let positionFix
  function setPosition(fix) {
    positionFix = fix
    here.hidden = !fix
    const title = fix ? 'Приховати моє місце' : 'Моє місце'
    locate.title = title
    locate.setAttribute('aria-label', title)
    locate.setAttribute('aria-pressed', String(!!fix))
    if (!fix) accuracy.setAttribute('d', '')
  }
  get('#nearby').onclick = () => {
    toggleOptions(false)
    const origin = positionFix?.point ?? unproject([root.clientWidth / 2, root.clientHeight / 2])
    nearby(nearestPlaces(spots, origin), positionFix?.meters)
  }
  locate.onclick = () => {
    toggleOptions(false)
    if (positionFix) {
      setPosition(null)
      if (label.textContent === 'Моє місце') overview()
      return
    }
    if (!navigator.geolocation) return notify('Геолокація недоступна в цьому браузері')
    locate.disabled = true
    notify('Визначаємо ваше місце…')
    // Request a single fix only on user action. Never persist or transmit it.
    function fail(error) {
      if (disposed) return
      locate.disabled = false
      notify(
        error.code === 1
          ? 'Доступ до геолокації закрито. Дозвольте його в браузері.'
          : 'Не вдалося визначити місце. Спробуйте ще раз.',
      )
    }
    function success({ coords }) {
      if (disposed) return
      locate.disabled = false
      if (!root.classList.contains('revealed')) return
      const [west, south, east, north] = cityBase.bbox
      const { longitude: x, latitude: y, accuracy: meters } = coords
      if (!(x >= west && x <= east && y >= south && y <= north))
        return notify('Ви поза межами цієї карти Полтави')
      const point = [x, y],
        radius = Math.max(1, Math.round(meters))
      const ring = accuracyRing(point, radius)
      setPosition({ point, ring, meters: radius })
      choose(indices, 'Моє місце')
      frame(radius > 1300 ? [point] : ring, radius > 1300 ? 13 : 17.6)
      notify('Точність близько ' + radius + ' м. Натисніть «Поруч», щоб знайти місця.')
    }
    try {
      navigator.geolocation.getCurrentPosition(success, fail, {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 30000,
      })
    } catch (error) {
      fail(error)
    }
  }
  function drawSurvey() {
    locateWalker()
    if (positionFix) {
      position(here, project(positionFix.point))
      accuracy.setAttribute('d', pathOf(positionFix.ring.map(project)) + 'Z')
    }
    const start = [scale.offsetLeft, scale.offsetTop + scale.offsetHeight]
    const meters = measurePath([unproject(start), unproject([start[0] + 86, start[1]])])
    const bar = scaleBar(meters, 86)
    if (scale.textContent !== bar.label) scale.textContent = bar.label
    scale.style.width = bar.pixels + 'px'
    if (map) get('#north svg').style.transform = 'rotate(' + -map.getBearing() + 'deg)'
    const points = ruler.map(project)
    path.setAttribute('d', points.length ? pathOf(points) : '')
    points.forEach(([x, y], i) => {
      const dot = get('#survey g').children[i]
      dot.setAttribute('cx', x)
      dot.setAttribute('cy', y)
    })
    if (!selectedFeature) return
    const f = selectedFeature
    const ring = get('#highlight')
    const polygon = f.geometry.type === 'Polygon'
    ring.classList.toggle('area', polygon)
    if (f.geometry.type === 'Point') {
      const [x, y] = project(anchor(f))
      ring.setAttribute('d', 'M' + x + ',' + y + 'm-12,0a12,12 0 1,0 24,0a12,12 0 1,0 -24,0')
    } else
      ring.setAttribute(
        'd',
        polygon
          ? f.geometry.coordinates.map((r) => pathOf(r.map(project)) + 'Z').join('')
          : atlas
              .segments(f)
              .map((part) => pathOf(pointsOf(part).map(project)))
              .join(''),
      )
  }
  function closeInfo() {
    pause()
    track = null
    player.hidden = true
    walker.setAttribute('visibility', 'hidden')
    selectedFeature = null
    measuring = false
    ruler.length = 0
    get('#survey g').replaceChildren()
    path.setAttribute('d', '')
    get('#highlight').setAttribute('d', '')
    root.classList.remove('measuring', 'inspecting')
    info.hidden = true
  }
  function showInfo(note, title, url) {
    info.hidden = false
    get('#mapInfo small').textContent = note
    get('#mapInfo strong').textContent = title
    get('#undo').hidden = !measuring
    get('#undo').disabled = !ruler.length
    const link = get('#mapInfo a')
    link.hidden = !url
    if (url) link.href = url
  }
  function inspect(f) {
    selectedFeature = f
    root.classList.add('inspecting')
    const p = f.properties
    const kind = kinds[p.kind] || 'На карті'
    const id = p.relation ? 'relation/' : f.geometry.type === 'Point' ? 'node/' : 'way/'
    const height =
      p.height && p.basis && p.basis !== 'estimate'
        ? ' · ' + (p.basis === 'height' ? '' : '≈') + Number(p.height.toFixed(1)) + ' м'
        : ''
    const note = p.name && address(p) ? address(p) : kind
    showInfo(
      note + height,
      p.name || address(p) || kind,
      'https://www.openstreetmap.org/' + id + f.id,
    )
    drawSurvey()
  }
  function measure() {
    const m = measurePath(ruler)
    showInfo(
      ruler.length < 2 ? 'Вимірювання' : 'По прямій · точок ' + ruler.length,
      !ruler.length
        ? 'Вкажіть початок на карті'
        : ruler.length === 1
          ? 'Вкажіть наступну точку'
          : m < 1000
            ? Math.round(m) + ' м'
            : (m / 1000).toFixed(2).replace('.', ',') + ' км',
    )
    drawSurvey()
  }
  function tap(pixel) {
    if (!get('#mapOptions').hidden) return toggleOptions(false)
    if (measuring) {
      ruler.push(unproject(pixel))
      const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      dot.setAttribute('r', '5')
      get('#survey g').append(dot)
      return measure()
    }
    closeInfo()
    const roof =
      map && map.getPitch() > 10 && map.queryRenderedFeatures(pixel, { layers: ['roofs'] })[0]
    const f = roof
      ? atlas.features.find((f) => f.id === roof.id)
      : hitTest(atlas, pixel, project, unproject, map?.getZoom() ?? zoom - 1, settings)
    if (f) inspect(f)
  }
  get('#hideInfo').onclick = closeInfo
  get('#measure').onclick = () => {
    closeInfo()
    toggleOptions(false)
    measuring = true
    root.classList.add('measuring')
    measure()
  }
  get('#undo').onclick = () => {
    ruler.pop()
    get('#survey g').lastChild?.remove()
    measure()
  }
  home()
  async function loadMap() {
    const { createVectorMap, addLandmarks } = await import('./vector-map.js')
    if (disposed) return
    const candidate = createVectorMap(
      container,
      center,
      zoom - 1,
      mapStyle(atlas),
      roam,
      minLevel - 1,
    )
    pendingMap = candidate
    candidate.once('load', () => {
      if (disposed) return
      map = candidate
      pendingMap = null
      map.resize()
      map.jumpTo({ center, zoom: zoom - 1, pitch: target?.[2] ? 42 : 0 })
      flat.hidden = true
      mode.hidden = false
      try {
        addLandmarks(map, atlas.features, settings)
      } catch (error) {
        console.warn('Map landmarks unavailable', error.message)
      }
      map.on('move', redraw)
      map.on('movestart', (e) => {
        if (e.originalEvent) target = null
      })
      map.on('click', (e) => tap([e.point.x, e.point.y]))
      get('#north').hidden = false
      get('#north').onclick = () => map.resetNorth({ duration: motion.matches ? 0 : 480 })
      mode.onclick = () => {
        const tilted = map.getPitch() > 10
        target = null
        if (!tilted && settings.buildings) map.setLayoutProperty('roofs', 'visibility', 'visible')
        map.easeTo({ pitch: tilted ? 0 : 42, bearing: 0, duration: motion.matches ? 0 : 550 })
      }
      function updateMode() {
        const tilted = map.getPitch() > 10
        for (const id of ['roofs', 'shadow'])
          map.setLayoutProperty(id, 'visibility', tilted && settings.buildings ? 'visible' : 'none')
        mode.textContent = tilted ? '2D' : '3D'
      }
      map.on('pitchend', updateMode)
      syncLayers()
      updateMode()
      reset()
    })
  }
  if (document.querySelector('#model').getContext('webgl2')) {
    loadMap().catch((error) => console.warn('MapLibre unavailable', error.message))
  }
  function filter(visible) {
    if (!visible.length || visible.length === spots.length) return overview()
    const members = visible.map((spot) => spots.indexOf(spot))
    choose(members, 'На карті · ' + members.length + ' з ' + pins.length, null, 'filter')
    frame(
      members.map((i) => places[i]),
      17.5,
    )
  }
  return {
    distance,
    play,
    pause,
    search(text) {
      return atlas.search(text).map((f) => ({
        kind: kinds[f.properties.kind],
        title: address(f.properties) || f.properties.name,
        open() {
          const p = f.properties
          if (p.kind === 'building') settings.buildings = true
          if (p.kind === 'stop') settings.transport = true
          syncLayers()
          choose(indices, address(p) || p.name)
          inspect(f)
          frame(atlas.segments(f).flatMap(pointsOf), p.kind === 'district' ? 15 : 18.75)
        },
      }))
    },
    dismiss() {
      if (!get('#mapOptions').hidden) toggleOptions(false)
      else if (!info.hidden) closeInfo()
      else return false
      return true
    },
    filter,
    reset,
    showTour,
    overview,
    home,
    zoomGroup(members) {
      frame(
        members.map((i) => places[i]),
        20,
      )
    },
    focus(spot) {
      choose(indices, spot.name)
      frame([[Number(spot.lon), Number(spot.lat)]], 18.5)
    },
    dispose() {
      pause()
      root.onwheel = null
      disposed = true
      pendingMap?.remove()
      map?.remove()
    },
  }
}
