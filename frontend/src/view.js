import {
  pose,
  column,
  clamp,
  mix,
  smooth,
  min,
  max,
  abs,
  lights,
  blendLight,
  renderer,
  photoFrame,
  angle,
  PI,
} from './engine.js'
import { matchingPlaces } from './walk.js'
import { estateModel, estatePose, estateYaw, behindHouse } from './estate.js'
import { halushkaModel, halushkaPose, halushkaYaw } from './halushka.js'
import { journeyFrame, stops, end } from './journey.js'
import guide from '../../content/poltava/places.json'
import photos from '../../content/poltava/detail-photos.json'

function mount(root, city, media) {
  const photoUrl = (key) => media[city.photos[key].file]
  const $ = (s) => root.querySelector(s),
    all = (s) => root.querySelectorAll(s)
  const icons = {
    info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.2',
    chevron: 'M6 9l6 6 6-6',
    left: 'M15.5 5 8.5 12l7 7',
    right: 'M8.5 5l7 7-7 7',
    map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3z M9 2v17M15 5v17',
    layers: 'M2 7 12 2 22 7 12 12Z M2 12 12 17 22 12M2 17 12 22 22 17',
    eye: 'M2 12Q12 -3 22 12Q12 27 2 12Z M15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0',
    ruler: 'M2 16 16 2 22 8 8 22Z M6 12l3 3M10 8l2 2M14 4l3 3',
    search: 'M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0M17 17l5 5',
    pin: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13z M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    heart: 'M12 21 3.7 13C-2 6 7 0 12 6c5-6 14 0 8.3 7Z',
    menu: 'M1 8h22M1 16h22',
    arrow: 'M2 12h20m-7-7 7 7-7 7',
    full: 'M3 9V3h6M15 3h6v6m0 6v6h-6M9 21H3v-6',
    sun: 'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 1v2m0 18v2M1 12h2m18 0h2M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2',
  }
  all('i').forEach(
    (el) =>
      (el.innerHTML =
        '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
        icons[el.dataset.icon] +
        '"/></svg>'),
  )
  $('h1').innerHTML = [...city.name]
    .map((c, i) => '<span style="animation-delay:' + i * 0.06 + 's">' + c + '</span>')
    .join('')
  const trip = $('#trip'),
    panel = $('#panel'),
    photo = $('#photo'),
    facade = $('#facade'),
    monument = $('#monument'),
    sky = $('#sky'),
    map = $('#map'),
    stage = $('#stage')
  const render = renderer($('#model'), schedule)
  const motion = matchMedia('(prefers-reduced-motion:reduce)')
  $('#walk img').src = media[city.locations[1].thumbnail]
  $('.track').style.height = (1 + 4 * end) * 100 + '%'
  let place,
    drag,
    spots,
    interactive = false
  let facadeReady = false
  $('.total').textContent = String(stops.length).padStart(2, '0')
  let w,
    h,
    raf,
    p = 0,
    index = 0,
    time = 2,
    ready = false,
    mapController,
    mapPromise,
    currentTour,
    destroyed = false,
    afterMap,
    toastId,
    moveId
  let focus = { t: 0, point: [0, 0, 0], angle: 0 },
    focusId,
    fromMap = false
  let illumination = lights[time],
    lightId,
    cameraId,
    detailIndex,
    annotations = true
  // Preserve the numbering of the original walk and the city guide.
  const sights = [
    ...city.locations,
    ...guide.places.map((item) => ({ ...item, thumbnail: item.photo.thumbnail })),
  ]
  const sightOf = (id) => sights.find((item) => item.id === id)
  const sign = sightOf('halushka')
  const scenes = [...city.locations, sign]
  const cameras = scenes.map(() => ({ yaw: 0, tilt: 0, zoom: 1 }))
  const details = { bowl: photos.bowl, supper: photos.supper, halushka: sign.photo }
  const saved = new Set()
  for (const place of sights) {
    try {
      if (localStorage.getItem('poltava.' + place.id) === '1') saved.add(place.id)
    } catch {
      // Some local-file viewers do not grant storage access.
    }
  }
  let mapVisible = false
  let filter = { search: '', category: '' }
  const pointOf = (detail) => detail.point ?? column(detail.column, detail.y)
  function selectScene(id) {
    if (place === scenes[id]) return
    cameraId?.()
    start = null
    place = scenes[id]
    drag = cameras[id]
    focusId?.()
    focus = { t: 0, point: [0, 0, 0], angle: 0 }
    $('#frame').classList.toggle('estate', id === 1)
    $('#frame').classList.toggle('halushka', id === 2)
    $('#exploreEstate').dataset.to = id === 2 ? '2' : '1.5'
    $('#caption small').textContent = place.caption
    $('#caption h2').textContent = place.title
    stage.setAttribute('aria-label', place.title + ', інтерактивний 3D-ескіз')
    $('#story').dataset.panel = place.id === 'altanka' ? 'history' : place.id
    spots = place.details.map((item, i) => {
      const el = document.createElement('button')
      el.className = 'spot'
      el.textContent = String(i + 1).padStart(2, '0')
      el.title = item.title
      el.setAttribute('aria-label', item.title)
      el.onclick = () => detail(i)
      return el
    })
    $('#spots').replaceChildren(...spots)
    heart()
  }

  function loadEstate() {
    if (facade.hasAttribute('src')) return
    facade.onload = () => {
      facadeReady = true
      schedule()
    }
    facade.alt = city.photos.house.alt
    facade.src = photoUrl('house')
    $('#garden').src = media['yard-960.webp'] ?? photoUrl('yard')
  }

  function loadMonument() {
    if (monument.hasAttribute('src')) return
    monument.alt = sign.photo.alt
    monument.onload = schedule
    monument.src = media[sign.photo.local]
    $('#square').src = media[photos.bowl.local]
  }

  function visible(el, opacity) {
    el.style.visibility = opacity > 0.005 ? 'visible' : 'hidden'
    el.style.opacity = opacity
    el.inert = opacity < 0.25
  }

  function loadMap() {
    if (mapPromise) return
    mapPromise = import('./map.js')
      .then(async ({ createMap }) => {
        if (destroyed) return
        mapController = await createMap(map, city, sights, {
          select: (i) => openPlace(sights[i]),
          group: showGroup,
          change: updateWalk,
          cancelled: () => destroyed,
        })
        if (destroyed) return
        if ($('#placeSearch')) $('#placeSearch').oninput()
        afterMap?.()
        afterMap = null
        schedule()
      })
      .catch((error) => {
        console.warn('Map initialization failed', error.message)
        mapPromise = null
        if (!destroyed) toast('Карта недоступна. Місця можна переглянути в меню.')
      })
  }

  function update() {
    raf = 0
    if (!w || !h) return
    if (h === trip.clientHeight && !panel.open)
      p = clamp(trip.scrollTop / max(1, trip.scrollHeight - trip.clientHeight)) * end
    const frame = journeyFrame(p, motion.matches)
    const { estate, halushka, progress: t, map: mapOpacity, active, fade } = frame
    index = frame.index
    interactive = active
    if (p > 0.75) loadEstate()
    if (p > 1.25) loadMonument()
    selectScene(halushka ? 2 : estate ? 1 : 0)
    const view = (halushka ? halushkaPose : estate ? estatePose : pose)(
      t,
      drag,
      focus,
      w,
      h,
      motion.matches,
    )
    const cover = monument.naturalWidth ? frame.monument : 0
    const hasPhoto = estate ? facadeReady : ready
    if (mapOpacity < 1 && cover < 1 && (halushka || !hasPhoto || fade > 0)) {
      render.draw(view, illumination, halushka ? halushkaModel : estate ? estateModel : undefined)
    }
    if (!estate && !halushka) {
      const crop = photoFrame(motion.matches ? 0 : t, w, h)
      photo.style.transform =
        'translate3d(' +
        (crop.x - 316 * crop.scale) +
        'px,' +
        (crop.y - 304 * crop.scale) +
        'px,0) scale(' +
        crop.scale +
        ')'
      const shift = motion.matches ? 0 : Math.sin(drag.yaw + smooth(0.35, 0.61, t)) * 3
      $('#horizon').style.transform = 'translate3d(' + shift + '%,0,0) scale(1.075)'
    }
    visible(photo, !estate && !halushka && ready ? 1 - fade : 0)
    visible(facade, estate && facadeReady ? 1 - fade : 0)
    visible(monument, cover)
    if (cover > 0)
      monument.style.transform =
        'scale(' + (motion.matches ? 1 : 1 + 0.075 * clamp((p - 1.51) / 0.3)) + ')'
    $('#shade').style.opacity = 1 - 0.12 * fade
    $('#frame').classList.toggle('explore', estate || fade > 0.8)
    visible($('#hero'), estate || halushka ? 0 : 1 - smooth(0.02, 0.17, t))
    visible(
      $('#caption'),
      panel.open && detailIndex !== undefined ? 0 : frame.caption * (1 - focus.t),
    )
    $('#story').hidden = (estate || halushka) && !active
    $('#exploreEstate').hidden = !(estate || halushka) || active
    $('#compareEstate').hidden = !estate || !active
    visible($('#tools'), active && !panel.open ? 1 : 0)
    visible($('#spots'), active && annotations && !panel.open ? 1 - focus.t : 0)
    stage.style.pointerEvents = active ? 'auto' : 'none'
    stage.setAttribute(
      'aria-hidden',
      String(mapOpacity > 0.5 || cover > 0.5 || (hasPhoto && fade < 0.5)),
    )
    if (active && annotations && !panel.open)
      spots.forEach((el, i) => {
        const [x, y, z] = view.project(pointOf(place.details[i]))
        el.style.left = x + 'px'
        el.style.top = y + 'px'
        el.hidden =
          z < 0.3 ||
          y < 60 ||
          y > h - 68 ||
          x < 18 ||
          x > w - 18 ||
          (estate && behindHouse(view.eye, pointOf(place.details[i])))
      })

    visible(map, mapOpacity)
    map.style.pointerEvents = mapOpacity > 0.9 ? 'auto' : 'none'
    map.style.transform = 'scale(' + (motion.matches ? 1 : 1.34 - 0.34 * mapOpacity) + ')'
    if (p > 0.6 && p < 1.2) loadMap()
    if (mapVisible !== mapOpacity > 0.9) {
      mapVisible = mapOpacity > 0.9
      if (!mapVisible) mapController?.pause()
      map.classList.toggle('revealed', mapVisible)
      heart()
    }
    $('.progress b').textContent = String(index + 1).padStart(2, '0')
    $('.rail div').style.width = (100 * (1 + ((stops.length - 1) * p) / end)) / stops.length + '%'
    $('#prev').disabled = p < 0.001
    $('#forward').disabled = p > end - 0.001
    const back = index === 4 || index === stops.length - 1
    $('#next').classList.toggle('back', back)
    const label =
      index === 4
        ? 'До альтанки'
        : index === 6
          ? 'До галушки'
          : active || back
            ? 'До карти'
            : estate || halushka
              ? 'Оглянути в 3D'
              : 'Гортайте вниз'
    $('#next span').textContent = label
    $('#next').setAttribute('aria-label', label)
    $('#format span').textContent =
      mapOpacity > 0.65
        ? 'Джерела'
        : cover > 0.5
          ? '© ' + sign.photo.author
          : hasPhoto && fade < 0.5
            ? '© ' + city.photos[estate ? 'house' : 'hero'].author
            : '3D-ескіз'
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(update)
  }
  function paint() {
    sky.dataset.time = time
    $('#light span').textContent = lights[time].name
    schedule()
  }
  function resize() {
    const oldHeight = h
    w = trip.clientWidth
    h = trip.clientHeight
    if (!w || !h) return
    if (oldHeight && oldHeight !== h) trip.scrollTop = (p / end) * (trip.scrollHeight - h)
    const d = min(devicePixelRatio || 1, 1.7, Math.sqrt(2600000 / (w * h)))
    render.canvas.width = Math.round(w * d)
    render.canvas.height = Math.round(h * d)
    mapController?.reset()
    paint()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(trip)
  resize()
  // Native dialog focus can scroll a sticky ancestor. Keep the underlying
  // camera fixed while a detail is open, including after an orientation change.
  trip.onscroll = () => {
    if (panel.open) {
      const top = (p / end) * (trip.scrollHeight - trip.clientHeight)
      if (abs(trip.scrollTop - top) > 0.5) trip.scrollTop = top
    } else schedule()
  }
  trip.addEventListener('pointerdown', () => moveId?.())
  motion.addEventListener('change', schedule)
  function animate(ms, tick) {
    const start = performance.now()
    const state = { id: 0 }
    function frame(now) {
      const a = motion.matches ? 1 : clamp((now - start) / ms)
      tick(a * a * (3 - 2 * a))
      if (a < 1) state.id = requestAnimationFrame(frame)
    }
    state.id = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(state.id)
  }
  function go(to) {
    if (panel.open) panel.close()
    if (to === 1) loadMap()
    if (to > 1) loadEstate()
    if (to > 1.5) loadMonument()
    moveId?.()
    const start = trip.scrollTop / max(1, trip.scrollHeight - trip.clientHeight)
    moveId = animate(
      abs(to - p) > 0.45 ? 1450 : 800,
      (a) => (trip.scrollTop = mix(start, to / end, a) * (trip.scrollHeight - trip.clientHeight)),
    )
  }
  trip.onwheel = trip.ontouchstart = () => moveId?.()
  $('#prev').onclick = () => go(stops[max(0, index - 1)])
  $('#forward').onclick = () => go(stops[min(stops.length - 1, index + 1)])
  $('#next').onclick = () =>
    go(index === 4 ? 0.69 : index === stops.length - 1 ? 1 : stops[index + 1])
  function toast(s) {
    clearTimeout(toastId)
    $('#toast').textContent = s
    toastId = setTimeout(() => ($('#toast').textContent = ''), 2400)
  }
  function light() {
    lightId?.()
    const before = illumination
    time = (time + 1) % 4
    lightId = animate(650, (a) => {
      illumination = blendLight(before, lights[time], a)
      schedule()
    })
    paint()
  }
  $('#light').onclick = light
  $('#annotations').onclick = () => {
    annotations = !annotations
    $('#annotations').setAttribute('aria-pressed', String(annotations))
    schedule()
  }
  function glide(to, duration) {
    cameraId?.()
    const initial = { ...drag }
    cameraId = animate(duration, (a) => {
      for (const key in to) drag[key] = mix(initial[key], to[key], a)
      schedule()
    })
  }
  function reset() {
    drag.yaw -= 2 * PI * Math.round(drag.yaw / (2 * PI))
    glide({ yaw: 0, tilt: 0, zoom: 1 }, 540)
  }
  $('#reset').onclick = reset
  function zoom(f) {
    glide({ zoom: clamp(drag.zoom * f, 0.63, 1.75) }, 260)
  }
  $('#closer').onclick = () => zoom(0.85)
  $('#farther').onclick = () => zoom(1 / 0.85)
  $('#full').onclick = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await trip.requestFullscreen()
    } catch {
      toast('Повноекранний режим недоступний у цьому вікні')
    }
  }
  let start, previous, velocity
  stage.onpointerdown = (e) => {
    moveId?.()
    cameraId?.()
    stage.setPointerCapture(e.pointerId)
    start = [e.clientX, e.clientY, drag.yaw, drag.tilt]
    previous = [e.timeStamp, drag.yaw]
    velocity = 0
  }
  stage.onpointermove = (e) => {
    if (!start) return
    drag.yaw = start[2] - ((e.clientX - start[0]) * 5) / w
    velocity = mix(velocity, (drag.yaw - previous[1]) / max(8, e.timeStamp - previous[0]), 0.6)
    previous = [e.timeStamp, drag.yaw]
    if (e.pointerType !== 'touch')
      drag.tilt = clamp(start[3] + ((e.clientY - start[1]) * 3) / h, -0.22, 1.22)
    schedule()
  }
  stage.onpointerup = (e) => {
    if (!start || motion.matches || e.timeStamp - previous[0] > 85 || abs(velocity) < 0.0005) return
    const from = drag.yaw,
      delta = clamp(velocity * 105, -0.62, 0.62)
    cameraId = animate(360, (a) => {
      drag.yaw = from + delta * (1 - (1 - Math.sqrt(a)) ** 3)
      schedule()
    })
  }
  stage.onlostpointercapture = () => (start = null)
  function keyboard(e) {
    if (e.target.tagName === 'INPUT' || e.ctrlKey || e.altKey || e.metaKey) return
    if (panel.open) {
      if (detailIndex !== undefined && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        const count = place.details.length
        detail((count + detailIndex + (e.key === 'ArrowLeft' ? -1 : 1)) % count)
      }
      return
    }
    if (mapVisible && e.key === 'Escape' && mapController?.dismiss()) e.preventDefault()
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const dir = e.key === 'ArrowLeft' ? -1 : 1
      if (interactive && !e.shiftKey) {
        glide({ yaw: drag.yaw + dir * 0.23 }, 190)
      } else go(stops[clamp(index + dir, 0, stops.length - 1)])
    }
    if (interactive && ['+', '-'].includes(e.key)) zoom(e.key === '+' ? 0.85 : 1 / 0.85)
  }
  window.addEventListener('keydown', keyboard)
  function panelContent(tag, title, body, wide = false) {
    detailIndex = undefined
    panel.classList.remove('detail')
    panel.classList.toggle('wide', wide)
    $('#article').innerHTML =
      '<div class="tag">' + tag + '</div><h3 id="panelTitle">' + title + '</h3>' + body
    if (!panel.open) {
      moveId?.()
      panel.showModal()
    }
    schedule()
    panel.scrollTop = 0
    $('#close').focus({ preventScroll: true })
  }
  const link = (url, title) =>
    '<a target="_blank" rel="noopener" href="' + url + '">' + title + ' ↗</a>'
  const action = (attr, label) => '<button ' + attr + '>' + label + ' <span>→</span></button>'
  const goto = (n, label) => action('data-to="' + n + '"', label)
  const more = (key, label) => action('data-panel="' + key + '"', label)
  const credit = (photo) => link(photo.url, (photo.license === 'PDM' ? '' : '© ') + photo.author)
  const figure = (key) => {
    const photo = city.photos[key]
    return (
      '<figure><img src="' +
      photoUrl(key) +
      '" alt="' +
      photo.alt +
      '"><figcaption>' +
      credit(photo) +
      ' ' +
      licenseLink(photo) +
      '</figcaption></figure>'
    )
  }
  const licenseLink = (photo) =>
    photo.license === 'PDM'
      ? link('https://creativecommons.org/publicdomain/mark/1.0/', 'Public Domain Mark')
      : link(
          'https://creativecommons.org/licenses/by-sa/' + photo.license + '/',
          'CC BY-SA ' + photo.license,
        )
  const facts = link(city.locations[0].url, 'Visit Poltava')
  const estateFacts =
    link(city.locations[1].url, 'Історія садиби') + link(city.locations[1].museum, 'Музей')
  const signFacts = link(sign.url, 'Visit Poltava')
  function openPlace(place) {
    fromMap = mapVisible
    if (place.id === 'altanka' || place.id === 'estate')
      show(place.id === 'altanka' ? 'history' : place.id)
    else showSight(place)
  }
  // Run something on the map once it exists, scrolling to it first when needed.
  function onMap(task) {
    if (!mapVisible) go(1)
    else if (panel.open) panel.close()
    if (mapController) task()
    else afterMap = task
  }
  const credited = (photo) =>
    link(
      'https://commons.wikimedia.org/wiki/File:' +
        encodeURIComponent(photo.file.replaceAll(' ', '_')),
      '© ' + photo.author,
    ) + link(photo.licenseUrl, photo.license)
  // Guide entries with only a small preview in the portable page keep their natural size.
  const sightFigure = (photo) =>
    '<figure' +
    (media[photo.local] ? '' : ' class="mini"') +
    '><img src="' +
    (media[photo.local] ?? media[photo.thumbnail]) +
    '" alt="' +
    photo.alt +
    '"><figcaption>' +
    credited(photo) +
    '</figcaption></figure>'
  function showSight(item) {
    const facts = [
      guide.slots[item.slot],
      'на місці ' + item.visit,
      item.free ? 'вхід вільний' : 'вхід за квитком',
    ]
    panelContent(
      item.category.toUpperCase() + ' · ' + item.area,
      item.name,
      sightFigure(item.photo) +
        (item === sign ? action('data-to="2" class="primary"', 'Оглянути галушку в 3D') : '') +
        '<p class="resultCount">' +
        facts.join(' · ') +
        '</p><p>' +
        item.copy +
        '</p>' +
        (item.check ? '<p class="resultCount">' + item.check + '</p>' : '') +
        item.sources.map((url) => link(url, 'Вікіпедія')).join('') +
        (item === sign ? signFacts : '') +
        link('https://www.openstreetmap.org/' + item.osm, 'OpenStreetMap') +
        action('data-focus="' + item.id + '" class="primary"', 'Показати на карті') +
        savedButton(item) +
        routeBack(item) +
        guide.routes
          .filter((tour) => tour.stops.includes(item.id))
          .map((tour) => action('data-tour="' + tour.id + '"', 'Маршрут: ' + tour.name))
          .join('') +
        more('places', 'Усі місця'),
    )
  }
  const minutes = (tour) =>
    tour.walkMinutes < 60
      ? tour.walkMinutes + ' хв'
      : (tour.walkMinutes / 60).toFixed(1).replace('.', ',') + ' год'
  const kilometers = (tour) => (tour.meters / 1000).toFixed(1).replace('.', ',') + ' км'
  function updateWalk(tour, mode, distance) {
    currentTour = tour
    if (mode !== 'filter') filter = { search: '', category: '' }
    const hill = mode === 'hill'
    $('#walk img').src =
      media[tour ? sightOf(tour.stops[0]).thumbnail : city.locations[hill ? 1 : 0].thumbnail]
    $('#walk small').textContent = tour
      ? kilometers(tour) + ' · ' + minutes(tour) + ' ходи'
      : hill
        ? 'Прогулянка · ' + distance
        : 'Полтава пішки'
    $('#walk strong').textContent = tour
      ? tour.name
      : hill
        ? city.walk.destination
        : 'Вибрати маршрут'
    $('#walk').dataset.panel = tour ? 'itinerary' : hill ? 'walk' : 'tours'
  }
  function showGroup(members) {
    panelContent(
      'НА КАРТІ · ' + members.length,
      'Місця поруч',
      members.map((i) => placeRow(sights[i])).join('') +
        action('data-zoom-group class="primary"', 'Наблизити на карті') +
        more('places', 'Усі місця'),
    )
    $('[data-zoom-group]').onclick = () => onMap(() => mapController.zoomGroup(members))
  }
  function showItinerary(tour) {
    panelContent(
      kilometers(tour) + ' · ' + minutes(tour) + ' ходи · ' + tour.duration,
      tour.name,
      '<p>' +
        tour.copy +
        '</p>' +
        tour.stops.map((id, i) => placeRow(sightOf(id), i + 1)).join('') +
        [tour.note, tour.transport]
          .filter(Boolean)
          .map((note) => '<p class="resultCount">' + note + '</p>')
          .join('') +
        action('data-tour="' + tour.id + '" class="primary"', 'Весь маршрут на карті') +
        action('data-play="' + tour.id + '"', 'Пройти маршрут на карті') +
        more('tours', 'Вибрати інший маршрут') +
        action('data-end-tour', 'Завершити маршрут'),
    )
  }
  const routeBack = (item) =>
    currentTour?.stops.includes(item.id) ? more('itinerary', 'Зупинки маршруту') : ''
  function showTours() {
    const stopName = (id) => sightOf(id).name
    panelContent(
      'ПОЛТАВА ПІШКИ',
      'Маршрути й поїздки',
      '<p>Кожна лінія прокладена пішохідними доріжками OpenStreetMap. Час — лише хода, без зупинок.</p>' +
        guide.routes
          .map(
            (tour) =>
              '<section class="tourCard"><small>' +
              guide.slots[tour.slot] +
              ' · ' +
              (tour.meters / 1000).toFixed(1).replace('.', ',') +
              ' км · ' +
              minutes(tour) +
              ' ходи · ' +
              tour.duration +
              '</small><h4>' +
              tour.name +
              '</h4><p>' +
              tour.copy +
              '</p><ol>' +
              tour.stops.map((id) => '<li>' + stopName(id) + '</li>').join('') +
              '</ol>' +
              [tour.note, tour.transport]
                .filter(Boolean)
                .map((text) => '<p class="resultCount">' + text + '</p>')
                .join('') +
              action('data-tour="' + tour.id + '" class="primary"', 'Показати на карті') +
              '</section>',
          )
          .join('') +
        '<h4>Поїздки на день</h4>' +
        guide.trips
          .map(
            (item) =>
              '<section class="tourCard">' +
              sightFigure(item.photo) +
              '<small>' +
              item.distance +
              '</small><h4>' +
              item.name +
              '</h4><p>' +
              item.copy +
              '</p>' +
              (item.check ? '<p class="resultCount">' + item.check + '</p>' : '') +
              item.sources.map((url) => link(url, 'Вікіпедія')).join('') +
              '</section>',
          )
          .join('') +
        more('walk', 'Прогулянка Івановою горою'),
    )
  }
  const savedButton = (place) =>
    '<button class="save" data-save="' +
    place.id +
    '" aria-pressed="' +
    saved.has(place.id) +
    '">' +
    (saved.has(place.id) ? 'Вилучити з обраного ♥' : 'Додати до обраного ♡') +
    '</button>'
  function placeRow(place, position = 0) {
    return (
      '<button class="placeResult" data-place="' +
      place.id +
      '"><img alt="" width="60" height="60" src="' +
      media[place.thumbnail] +
      '"><span><small>' +
      (position ? String(position).padStart(2, '0') + ' · ' : '') +
      place.category +
      (saved.has(place.id) ? ' · ♥' : '') +
      '</small>' +
      place.name +
      '</span><span>→</span></button>'
    )
  }
  function showPlaces(favourites = false) {
    const categories = [
      ['', 'Усі'],
      ...[...new Set(sights.map((p) => p.category))].map((c) => [c, c]),
      ['saved', '♥ Обрані'],
    ]
    let category = favourites ? 'saved' : filter.category
    panelContent(
      'ПОЛТАВА',
      'Місця на карті',
      '<input type="search" id="placeSearch" aria-label="Назва місця" placeholder="Місце, адреса чи зупинка…" />' +
        '<div id="categories" role="group" aria-label="Категорії">' +
        categories
          .map(([id, label]) => '<button data-category="' + id + '">' + label + '</button>')
          .join('') +
        '</div><p class="resultCount" role="status"></p><div id="results"></div>' +
        '<button class="primary" id="applyFilter">Показати на карті</button>' +
        '<button id="clearFilter">Скинути фільтри</button>' +
        more('tours', 'Маршрути й поїздки'),
    )
    const input = $('#placeSearch')
    loadMap()
    input.value = favourites ? '' : filter.search
    function refresh() {
      const matches = matchingPlaces(sights, input.value, category, saved)
      all('[data-category]').forEach((el) =>
        el.setAttribute('aria-pressed', String(el.dataset.category === category)),
      )
      $('.resultCount').textContent = matches.length
        ? 'Знайдено місць · ' + matches.length
        : category === 'saved' && !saved.size
          ? 'Тут з’являться місця, які ви позначите сердечком.'
          : 'Нічого не знайдено. Спробуйте іншу назву.'
      $('#results').innerHTML = matches.map((p) => placeRow(p)).join('')
      const addresses = category ? [] : (mapController?.search(input.value) ?? [])
      if (addresses.length) {
        if (!matches.length) $('.resultCount').textContent = 'На карті Полтави'
        for (const item of addresses) {
          const button = document.createElement('button')
          button.className = 'addressResult'
          const type = document.createElement('small')
          type.textContent = item.kind
          button.append(type, item.title)
          button.onclick = () => onMap(item.open)
          $('#results').append(button)
        }
      }
      $('#applyFilter').hidden = !matches.length && addresses.length > 0
      $('#applyFilter').disabled = !matches.length
      $('#clearFilter').hidden = !category && !input.value
    }
    input.oninput = refresh
    input.onkeydown = (e) => {
      if (e.key === 'Enter' && !e.isComposing) {
        e.preventDefault()
        $('#results button')?.click()
      }
    }
    all('[data-category]').forEach((el) => {
      el.onclick = () => {
        category = el.dataset.category
        refresh()
      }
    })
    $('#clearFilter').onclick = () => {
      category = ''
      input.value = ''
      refresh()
    }
    $('#applyFilter').onclick = () => {
      filter = { search: input.value, category }
      onMap(() => mapController.filter(matchingPlaces(sights, filter.search, category, saved)))
    }
    refresh()
  }
  function detail(i) {
    cameraId?.()
    const d = place.details[i]
    focusId?.()
    const initial = focus,
      aim = pointOf(d)
    const az = d.angle ?? -angle(d.column) * 0.85
    const start = initial.t
      ? initial.angle
      : drag.yaw + (place === sign ? halushkaYaw : place.id === 'estate' ? estateYaw : 0.28)
    const dest = az + 2 * PI * Math.round((start - az) / (2 * PI))
    focusId = animate(720, (a) => {
      focus = {
        t: mix(initial.t, 1, a),
        point: initial.t ? initial.point.map((x, j) => mix(x, aim[j], a)) : aim,
        angle: mix(start, dest, a),
        radius: mix(initial.radius ?? d.radius ?? 9, d.radius ?? 9, a),
        tilt: mix(initial.tilt ?? d.tilt ?? 0.14, d.tilt ?? 0.14, a),
      }
      schedule()
    })
    panelContent(
      '0' + (i + 1) + ' / ' + d.tag,
      d.title,
      (place === sign ? sightFigure(details[d.photo]) : figure(d.photo)) +
        '<p>' +
        d.copy +
        '</p>' +
        (place === sign ? signFacts : place.id === 'estate' ? estateFacts : facts) +
        action('data-detail="' + ((i + 1) % place.details.length) + '"', 'Наступна деталь') +
        (place === sign
          ? action('data-focus="halushka"', 'Показати на карті')
          : goto(1, 'Показати на карті')),
    )
    detailIndex = i
    panel.classList.add('detail')
  }
  function show(key) {
    if (key === 'guide') {
      panelContent(
        'CITYLIVE / 01',
        'Полтава',
        goto(0, 'Початок') +
          more('history', 'Історія альтанки') +
          goto(0.69, 'Оглянути альтанку в 3D') +
          goto(1, 'Карта Полтави') +
          more('places', 'Усі місця') +
          more('tours', 'Маршрути й поїздки') +
          more('estate', 'Музей-садиба Котляревського') +
          goto(1.5, 'Оглянути садибу в 3D') +
          goto(1.68, 'Пам’ятний знак галушці') +
          goto(2, 'Оглянути галушку в 3D') +
          more('city', 'Про подорож') +
          sights
            .filter((place) => saved.has(place.id))
            .map((p) => placeRow(p))
            .join('') +
          more('credits', 'Автори та джерела'),
      )
    } else if (key === 'halushka') {
      showSight(sign)
    } else if (key === 'credits') {
      const credits =
        Object.values(city.photos)
          .map((photo) => '<p>' + photo.alt + '<br>' + credit(photo) + licenseLink(photo) + '</p>')
          .join('') +
        [...guide.places, ...guide.trips, { photo: photos.bowl }, { photo: photos.supper }]
          .map((item) => '<p>' + item.photo.alt + '<br>' + credited(item.photo) + '</p>')
          .join('')
      panelContent(
        'CITYLIVE',
        'Автори та джерела',
        credits +
          '<p>Світлини з Wikimedia Commons. Змінено розмір, формат, кадрування й тонування. Для кожної адаптації діє ліцензія оригіналу.</p>' +
          facts +
          estateFacts +
          signFacts +
          '<p>Карта й адреси — © OpenStreetMap contributors, ODbL. Найбільше деталей у центрі та на півночі Полтави. Висоти зі знаком ≈ оцінено за поверховістю або типом будівлі. Архітектура на 3D-карті стилізована.</p>' +
          link('https://open-meteo.com/', 'Open-Meteo') +
          link('https://www.openstreetmap.org/copyright', 'OpenStreetMap'),
      )
    } else if (key === 'places') {
      showPlaces()
    } else if (key === 'itinerary' && currentTour) {
      showItinerary(currentTour)
    } else if (key === 'tours') {
      showTours()
    } else if (key === 'walk') {
      panelContent(
        'ВІРТУАЛЬНА ПРОГУЛЯНКА' + (mapController ? ' · ' + mapController.distance : ''),
        'Від альтанки до садиби',
        figure('gate') +
          '<p>Пройдіть поглядом за лінією від оглядового майданчика через Соборний майдан. За поворотом біля скверу видно дерев’яну браму садиби.</p>' +
          action('data-to="1.5" class="primary"', 'Оглянути садибу в 3D') +
          action('data-play="hill"', 'Пройти маршрут на карті') +
          more('estate', 'Історія садиби') +
          '<p class="resultCount">Відстань уздовж доріжок від краю майданчика до брами, без ділянки у дворі. Це схема віртуальної подорожі. Доступність проходу на місці не перевірено.</p>' +
          link('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors') +
          more('tours', 'Ще маршрути Полтавою') +
          goto(1, 'До карти'),
      )
    } else if (key === 'compare') {
      const old = city.photos.archive
      const modern = city.photos.yard
      panelContent(
        'МАШИНА ЧАСУ',
        'Дві історії однієї хати',
        '<div id="comparison">' +
          '<img alt="' +
          modern.alt +
          '" src="' +
          photoUrl('yard') +
          '">' +
          '<img alt="' +
          old.alt +
          '" src="' +
          photoUrl('archive') +
          '">' +
          '<span class="then">' +
          old.year +
          '</span><span class="now">' +
          modern.year +
          ' рік</span>' +
          '<div class="divider" aria-hidden="true"><i>↔</i></div>' +
          '<input type="range" min="0" max="100" value="48" aria-label="Частка архівного зображення">' +
          '</div>' +
          '<p class="resultCount">Посуньте межу або скористайтеся стрілками. Ракурси відрізняються.</p>' +
          '<p>Подивіться на лінію даху. На листівці — будинок після перебудов. Праворуч — хата, яку відтворили 1969 року до двохсотліття письменника.</p>' +
          '<figcaption>' +
          credit(old) +
          licenseLink(old) +
          credit(modern) +
          licenseLink(modern) +
          '</figcaption>' +
          estateFacts +
          more('estate', 'До садиби'),
        true,
      )
      const slider = $('#comparison input')
      slider.oninput = () => {
        $('#comparison').style.setProperty('--split', slider.value + '%')
        $('#comparison .then').hidden = slider.valueAsNumber < 26
        $('#comparison .now').hidden = slider.valueAsNumber > 75
        slider.setAttribute('aria-valuetext', slider.value + '% архівного зображення')
      }
      slider.oninput()
    } else if (key === 'city') {
      panelContent(
        'УКРАЇНА',
        'Іванова гора',
        figure('hill') +
          '<p>Від Білої альтанки пройдіть до садиби Івана Котляревського та пам’ятника галушці. Обертайте моделі пальцем, мишею чи стрілками. Натискайте на номери, щоб побачити деталі зблизька.</p><p>Пропорції 3D-ескізів орієнтовні. Освітлення змодельовано.</p>' +
          goto(0.69, 'Оглянути альтанку') +
          goto(1.5, 'Оглянути садибу в 3D') +
          goto(2, 'Оглянути галушку в 3D') +
          more('credits', 'Автори та джерела'),
      )
    } else {
      const item = city.locations[key === 'estate' ? 1 : 0]
      panelContent(
        'ІВАНОВА ГОРА',
        item.name,
        figure(item.photo) +
          (key === 'estate'
            ? action('data-to="1.5" class="primary"', 'Оглянути садибу в 3D')
            : '') +
          '<p>' +
          item.copy +
          '</p>' +
          (key === 'estate' ? estateFacts : facts) +
          savedButton(item) +
          routeBack(item) +
          (key === 'estate'
            ? more('compare', 'Садиба тоді й тепер') + more('history', 'Біла альтанка')
            : goto(0.69, fromMap ? 'Повернутися до альтанки' : 'Роздивитися деталі')) +
          goto(1, 'До карти') +
          goto(0, 'До початку'),
      )
    }
  }
  $('#close').onclick = () => panel.close()
  panel.onclose = () => {
    detailIndex = undefined
    fromMap = false
    focusId?.()
    const t = focus.t
    if (!t) {
      schedule()
      return
    }
    focusId = animate(550, (a) => {
      focus.t = t * (1 - a)
      schedule()
    })
  }
  trip.onclick = (e) => {
    const btn = e.target.closest('button')
    if (!btn) return
    if (btn.dataset.to !== undefined) go(Number(btn.dataset.to))
    if (btn.dataset.panel) show(btn.dataset.panel)
    if (btn.dataset.place) openPlace(sightOf(btn.dataset.place))
    if (btn.dataset.focus) onMap(() => mapController.focus(sightOf(btn.dataset.focus)))
    if (btn.hasAttribute('data-end-tour')) onMap(() => mapController.overview())
    if (btn.dataset.play)
      onMap(() => mapController.play(guide.routes.find((item) => item.id === btn.dataset.play)))
    if (btn.dataset.tour) {
      const tour = guide.routes.find((item) => item.id === btn.dataset.tour)
      onMap(() => mapController.showTour(tour))
    }
    if (btn.dataset.save) {
      const place = sightOf(btn.dataset.save)
      toggleSave(place)
      btn.setAttribute('aria-pressed', String(saved.has(place.id)))
      btn.textContent = saved.has(place.id) ? 'Вилучити з обраного ♥' : 'Додати до обраного ♡'
    }
    if (btn.dataset.detail !== undefined) detail(+btn.dataset.detail)
  }
  function heart() {
    const liked = saved.has(place.id)
    if (mapVisible) $('#like').removeAttribute('aria-pressed')
    else $('#like').setAttribute('aria-pressed', String(liked))
    $('#like').title = mapVisible
      ? 'Обрані місця'
      : liked
        ? 'Вилучити з обраного'
        : 'Додати до обраного'
    $('#like').setAttribute('aria-label', $('#like').title)
  }
  selectScene(0)
  $('#like').onclick = () => (mapVisible ? showPlaces(true) : toggleSave(place))
  function toggleSave(place) {
    if (saved.has(place.id)) saved.delete(place.id)
    else saved.add(place.id)
    heart()
    if (filter.category === 'saved') {
      let visible = matchingPlaces(sights, filter.search, filter.category, saved)
      if (!visible.length) {
        filter = { search: '', category: '' }
        visible = sights
      }
      mapController?.filter(visible)
    }
    let label = saved.has(place.id) ? 'Додано до обраного' : 'Вилучено з обраного'
    try {
      localStorage.setItem('poltava.' + place.id, saved.has(place.id) ? '1' : '0')
    } catch {
      label += ' · лише на цей сеанс'
    }
    toast(label)
  }
  const fmt = new Intl.DateTimeFormat('uk-UA', {
    timeZone: city.zone,
    hour: '2-digit',
    minute: '2-digit',
  })
  const clock = () => ($('#clock').textContent = fmt.format(new Date()))
  clock()
  const timer = setInterval(clock, 15000)
  const controller = new AbortController()
  async function loadWeather() {
    if (!navigator.onLine) return
    const { lat, lon } = city.locations[0]
    const url = new URL('https://api.open-meteo.com/v1/forecast')
    url.search = new URLSearchParams({ latitude: lat, longitude: lon, current: 'temperature_2m' })
    try {
      const response = await fetch(url, { signal: controller.signal })
      if (!response.ok) return
      const { current } = await response.json()
      if (Number.isFinite(current?.temperature_2m))
        $('#temp').textContent = Math.round(current.temperature_2m) + '°C'
    } catch {
      // Temperature is optional when the service is unreachable.
    }
  }
  loadWeather()
  window.addEventListener('online', loadWeather)
  photo.onload = () => {
    ready = true
    schedule()
  }
  photo.onerror = () => {
    photo.hidden = true
    ready = false
    schedule()
  }
  photo.alt = city.photos.hero.alt
  if (media['lilacs-1080.webp']) {
    photo.sizes = '(max-aspect-ratio: 94/100) 190vh, 125vw'
    photo.srcset = [1080, 1920, 2738]
      .map((size) => media['lilacs-' + size + '.webp'] + ' ' + size + 'w')
      .join(', ')
  }
  photo.src = photoUrl('hero')
  $('#horizon').src = photoUrl('horizon')
  return () => {
    observer.disconnect()
    moveId?.()
    focusId?.()
    cancelAnimationFrame(raf)
    destroyed = true
    mapController?.dispose()
    render.dispose()
    clearTimeout(toastId)
    clearInterval(timer)
    controller.abort()
    window.removeEventListener('online', loadWeather)
    window.removeEventListener('keydown', keyboard)
    lightId?.()
    cameraId?.()
    motion.removeEventListener('change', schedule)
  }
}
export { mount }
