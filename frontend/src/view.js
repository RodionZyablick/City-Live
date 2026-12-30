import { stride } from './mesh.js'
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
import { journal } from './secrets.js'
import { photoLights } from './night.js'
import { createPacer, motionMeter } from './pacing.js'
import { panorama } from './panorama.js'
import { sceneTransitions } from './transitions.js'
import { composeCamera, modelArea, silhouette } from './framing.js'
import { cityPose, modelViewer } from './monuments/viewer.js'
import { cityBrowser } from './cities.js'
import { bindOrbit } from './gestures.js'
import { matchingPlaces } from './walk.js'
import { estateModel, estatePose, estateYaw, behindHouse } from './estate.js'
import { halushkaModel, halushkaPose, halushkaYaw } from './halushka.js'
import { museumModel, columnModel, architecturePose } from './architecture.js'
import { journeyFrame, sceneStops, stops, end } from './journey.js'
import { aboutProject, repository } from './about.js'
import guide from '../../content/poltava/places.json'
import photos from '../../content/poltava/detail-photos.json'

function mount(root, city, media) {
  const photoUrl = (key) => media[city.photos[key].file]
  const $ = (s) => root.querySelector(s),
    all = (s) => root.querySelectorAll(s)
  const icons = {
    locate:
      'M12 1v5m0 12v5M1 12h5m12 0h5M20 12a8 8 0 1 1-16 0 8 8 0 1 1 16 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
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
    moon: 'M20.8 14.1A9.5 9.5 0 0 1 9.9 3.2 9.5 9.5 0 1 0 20.8 14.1Z M17 2v6m-3-3h6',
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
    covers = [null, $('#facade'), $('#monument'), $('#museumPhoto'), $('#gloryPhoto')],
    sky = $('#sky'),
    map = $('#map'),
    stage = $('#stage')
  const outlines = new Map()
  const render = renderer($('#model'), schedule, measure, media, $('#panorama'))
  const compact = matchMedia(
    '(max-width:820px), (max-width:1050px) and (max-height:600px), (max-width:1100px) and (pointer:coarse)',
  )
  const motion = matchMedia('(prefers-reduced-motion:reduce)')
  const drawSky = panorama($('#panorama'), motion)
  $('#walk img').src = media[city.locations[1].thumbnail]
  $('.track').style.height = (1 + 4 * end) * 100 + '%'
  let place,
    drag,
    spots,
    interactive = false
  $('#toMap').dataset.to = String(end)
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
    entry = null,
    annotations = true
  // Preserve the numbering of the original walk and the city guide.
  const sights = [
    ...city.locations,
    ...guide.places.map((item) => ({ ...item, thumbnail: item.photo.thumbnail })),
  ]
  const sightOf = (id) => sights.find((item) => item.id === id)
  const sign = sightOf('halushka')
  const scenes = [...city.locations, sign, sightOf('krychevsky'), sightOf('glory')]
  const models = [undefined, estateModel, halushkaModel, museumModel, columnModel]
  const poses = [
    pose,
    estatePose,
    halushkaPose,
    architecturePose(museumModel),
    architecturePose(columnModel),
  ]
  function measure(model, vertices, end) {
    const rest = { zoom: 1, yaw: 0, tilt: 0, focus: 0, distance: 1, target: [0, 0, 0] }
    const i = models.indexOf(model)
    const neutral = model?.isCity
      ? cityPose(model, rest, 390, 844, true)
      : poses[i](
          i === 0 ? sceneStops[0] : 1,
          rest,
          { t: 0, point: [0, 0, 0], angle: 0 },
          390,
          844,
          true,
        )
    outlines.set(model, silhouette(neutral, vertices, stride, end))
  }
  let captionBounds
  function compose(view, model) {
    const city = model?.isCity
    if (!city && (!interactive || !compact.matches)) return
    const area = modelArea(
      w,
      h,
      $(city ? '#cityText' : '#caption'),
      $('#tools'),
      $(city ? '#cityBar' : 'footer'),
      !compact.matches,
    )
    if (city) {
      // The description replaces a shorter row of buttons. Ease the framing
      // with the same camera flight, in both directions.
      const camera = viewer.camera
      if (captionBounds?.camera !== camera || captionBounds.w !== w || captionBounds.h !== h) {
        captionBounds = { camera, w, h, overview: area.top, detail: area.top }
      }
      captionBounds[viewer.focused ? 'detail' : 'overview'] = area.top
      area.top = mix(captionBounds.overview, captionBounds.detail, camera.focus)
    }
    composeCamera(view, outlines.get(model), area, city ? viewer.camera.focus : focus.t, !city)
  }
  const buttonLabels = [
    'До альтанки',
    'До садиби',
    'До галушки',
    'До музею',
    'До Круглої площі',
    'До карти',
  ]
  const exploreLabels = [
    '',
    '',
    'Оглянути галушку в 3D',
    'Оглянути музей у 3D',
    'Оглянути площу в 3D',
  ]
  const cameras = scenes.map(() => ({ yaw: 0, tilt: 0, zoom: 1 }))
  const details = { ...photos, halushka: sign.photo }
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
    clearOrbit()
    place = scenes[id]
    drag = cameras[id]
    focusId?.()
    focus = { t: 0, point: [0, 0, 0], angle: 0 }
    $('#frame').classList.toggle('estate', id === 1)
    $('#frame').classList.toggle('halushka', id === 2)
    $('#frame').classList.toggle('architecture', id >= 3)
    $('#exploreEstate').dataset.to = String(sceneStops[id])
    $('#caption small').textContent = place.caption
    $('#caption h2').textContent = place.title
    stage.setAttribute('aria-label', place.title + ', інтерактивна 3D-модель')
    $('#story').dataset.panel = place.id === 'altanka' ? 'history' : place.id
    spots = place.details.map((item, i) => {
      const el = document.createElement('button')
      el.className = 'spot'
      el.textContent = String(i + 1)
      el.title = item.title
      el.setAttribute('aria-label', item.title)
      el.onclick = () => detail(i)
      return el
    })
    $('#spots').replaceChildren(...spots)
    heart()
  }

  function loadCover(id) {
    const img = covers[id]
    if (!img || img.hasAttribute('src')) return
    const source = id === 1 ? city.photos.house : scenes[id].photo
    img.alt = source.alt
    img.onload = schedule
    img.src = media[source.local ?? source.file]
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
          nearby: showNearby,
          notify: toast,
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
    if (picker.active) {
      if (viewer.model) {
        const sunDisk = drawSky(picker.cityId, time, w, h, viewer.camera.yaw)
        visible($('#tools'), panel.open ? 0 : 1)
        stage.style.pointerEvents = 'auto'
        stage.setAttribute('aria-hidden', 'false')
        const { view, search } = viewer.frame(w, h, annotations, panel.open, (camera) => {
          camera.minutes = minutesNow
          camera.sunDisk = sunDisk
          building(!drawScene(camera, viewer.model))
        })
        picker.search(view, time === 3, search)
      }
      return
    }
    if (h === trip.clientHeight && !panel.open)
      p = clamp(trip.scrollTop / max(1, trip.scrollHeight - trip.clientHeight)) * end
    const frame = journeyFrame(p, motion.matches)
    const { scene, progress: t, map: mapOpacity, active, fade } = frame
    index = frame.index
    interactive = active
    if (mapOpacity < 1) {
      loadCover(scene)
      if (p >= sceneStops[scene] - 0.13) {
        loadCover(scene + 1)
        if (scene + 1 < models.length) render.warm(models[scene + 1])
      }
    }
    selectScene(scene)
    // A short orbit settles into the user's saved camera. It never mutates
    // their yaw or zoom when they return to a landmark.
    const a = entry?.amount ?? 0
    const dolly =
      entry && active && !motion.matches
        ? {
            yaw: drag.yaw - 0.24 * a * entry.direction,
            tilt: drag.tilt + 0.09 * a,
            zoom: drag.zoom * (1 + 0.14 * a),
          }
        : drag
    const view = poses[scene](t, dolly, focus, w, h, motion.matches)
    $('#frame').classList.toggle('onMap', mapOpacity === 1)
    $('#frame').classList.toggle('onHome', index === 0)
    $('#story').hidden = scene > 0 && !active
    $('#exploreEstate').hidden = scene === 0 || active
    $('#compareEstate').hidden = scene !== 1 || !active
    let cover = covers[frame.photo]?.naturalWidth ? frame.cover : 0
    let heroOpacity = scene === 0 && ready ? 1 - fade : 0
    if (mapOpacity < 1 && cover < 1 && heroOpacity < 1 && (p > 0 || ready || photo.hidden)) {
      view.sunDisk = drawSky('poltava', time, w, h, dolly.yaw)
      const waiting = !drawScene(view, models[scene])
      // Hold the photograph of this landmark until its model can be shown.
      if (waiting && scene === 0 && ready) heroOpacity = 1
      if (waiting && scene === frame.photo && covers[scene]?.naturalWidth) cover = 1
      building(waiting && cover < 1 && heroOpacity < 1)
    }
    if (scene === 0) {
      const crop = photoFrame(motion.matches ? 0 : t, w, h)
      photo.style.transform =
        'translate3d(' +
        (crop.x - 316 * crop.scale) +
        'px,' +
        (crop.y - 304 * crop.scale) +
        'px,0) scale(' +
        crop.scale +
        ')'
    }
    visible(photo, heroOpacity)
    const lamps = $('#lamps')
    if (time === 3 && heroOpacity > 0) {
      photoLights(lamps)
      lamps.style.transform = photo.style.transform
    }
    visible(lamps, time === 3 ? heroOpacity : 0)
    covers.forEach((img, i) => {
      if (!img) return
      visible(img, i === frame.photo ? cover : 0)
      if (i === frame.photo && i > 1)
        img.style.transform =
          'scale(' +
          (motion.matches ? 1 : 1 + 0.065 * clamp((p - sceneStops[i] + 0.49) / 0.3)) +
          ')'
    })
    $('#shade').style.opacity = 1 - 0.12 * fade
    $('#frame').classList.toggle('explore', scene > 0 || fade > 0.8)
    visible($('#hero'), scene === 0 ? 1 - smooth(0.02, 0.17, t) : 0)
    visible(
      $('#caption'),
      panel.open && detailIndex !== undefined ? 0 : frame.caption * (1 - focus.t),
    )
    visible($('#tools'), active && !panel.open ? 1 : 0)
    visible($('#spots'), active && annotations && !panel.open ? 1 - focus.t : 0)
    stage.style.pointerEvents = active ? 'auto' : 'none'
    stage.setAttribute('aria-hidden', String(mapOpacity > 0.5 || cover > 0.5 || heroOpacity > 0.5))
    if (active && annotations && !panel.open)
      spots.forEach((el, i) => {
        const [x, y, z] = view.project(pointOf(place.details[i]))
        el.style.left = (scene === 4 && i === 2 ? x + min(72, w * 0.133) : x) + 'px'
        el.style.top = y + 'px'
        el.hidden =
          z < 0.3 ||
          y < 60 ||
          y > h - 68 ||
          x < 18 ||
          x > w - 18 ||
          (scene === 1 && behindHouse(view.eye, pointOf(place.details[i]))) ||
          (scene === 3 && view.eye[2] < 3) ||
          (scene === 2 && i > 0 && view.eye[2] < -3)
      })

    collection.update(scene, view, time === 3, active && !panel.open && focus.t < 0.05)
    visible(map, mapOpacity)
    map.inert = mapOpacity < 1
    map.style.pointerEvents = mapOpacity === 1 ? 'auto' : 'none'
    map.style.transform = 'scale(' + (motion.matches ? 1 : 1.34 - 0.34 * mapOpacity) + ')'
    if (p >= stops.at(-3)) loadMap()
    if (mapVisible !== (mapOpacity === 1)) {
      mapVisible = mapOpacity === 1
      if (!mapVisible) mapController?.pause()
      map.classList.toggle('revealed', mapVisible)
      heart()
    }
    $('.progress b').textContent = String(index + 1).padStart(2, '0')
    $('.rail div').style.width = (100 * (1 + ((stops.length - 1) * p) / end)) / stops.length + '%'
    $('#prev').disabled = p < 0.001
    $('#forward').disabled = p > end - 0.001
    const back = index === stops.length - 1
    $('#next').classList.toggle('back', back)
    const model = sceneStops.indexOf(stops[index])
    const label = back
      ? 'До пам’яток'
      : model >= 0
        ? buttonLabels[model + 1]
        : index >= 4
          ? 'Оглянути в 3D'
          : 'Гортайте вниз'
    const nextText = compact.matches && index < 3 ? 'До альтанки' : label
    $('#next span').textContent = nextText
    $('#next').setAttribute('aria-label', nextText)
    $('#frame').classList.toggle('onModel', active)
    $('#format span').textContent =
      mapOpacity > 0.65
        ? 'Джерела'
        : cover > 0.5
          ? '© ' + (frame.photo === 1 ? city.photos.house.author : scenes[frame.photo].photo.author)
          : heroOpacity > 0.5
            ? '© ' + city.photos.hero.author
            : '3D-модель'
  }
  const pacer = createPacer()
  const meter = motionMeter(pacer, {
    request: (f) => requestAnimationFrame(f),
    cancel: (id) => cancelAnimationFrame(id),
    onRest: () => {
      if (render.canvas.width !== Math.round(w * density)) schedule()
    },
  })
  let density = 1
  function drawScene(view, model) {
    sizeCanvas()
    const ready = render.draw(view, illumination, model, compose)
    if (ready) meter.drawn()
    return ready
  }
  function sizeCanvas() {
    const d = density * pacer.scale
    const width = Math.round(w * d),
      height = Math.round(h * d)
    // Assigning a size clears the canvas, even when the value is the same.
    if (render.canvas.width === width && render.canvas.height === height) return
    render.canvas.width = width
    render.canvas.height = height
  }
  // Never leave the previous landmark on screen under the next one's title.
  function building(waiting) {
    stage.classList.toggle('building', waiting)
  }
  function schedule() {
    if (!raf) raf = requestAnimationFrame(update)
  }
  function paint() {
    sky.dataset.time = time
    $('#frame').classList.toggle('night', time === 3)
    $('#night').setAttribute('aria-pressed', String(time === 3))
    $('#light path').setAttribute('d', time === 3 ? icons.moon : icons.sun)
    $('#light span').textContent = lights[time].name
    schedule()
  }
  function resize() {
    $('#trip').classList.toggle('handheld', compact.matches)
    const oldHeight = h
    w = trip.clientWidth
    h = trip.clientHeight
    if (!w || !h) return
    if (oldHeight && oldHeight !== h) trip.scrollTop = (p / end) * (trip.scrollHeight - h)
    density = min(max(devicePixelRatio || 1, 1.25), 2.5, Math.sqrt(4600000 / (w * h)))
    sizeCanvas()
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
  function cancelScroll() {
    if (!compact.matches) moveId?.()
  }
  trip.addEventListener('pointerdown', cancelScroll)
  compact.addEventListener('change', resize)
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
  const passage = sceneTransitions($, motion, () => {
    cancelAnimationFrame(raf)
    update()
  })
  trip.addEventListener('click', passage.flush, true)
  let arrival
  function go(to, immediate = false) {
    passage.cancel()
    arrival?.()
    entry = null
    if (panel.open) panel.close()
    if (to === end) loadMap()
    else loadCover(journeyFrame(to, false).scene)
    moveId?.()
    cameraId?.()
    // A direct menu jump must never flash through unrelated stops.
    const withinIntro = max(to, p) <= sceneStops[0] + 0.001
    if (immediate || compact.matches || (!withinIntro && abs(to - p) > 0.51) || motion.matches) {
      const direction = to < p ? -1 : 1
      const kind = to === end ? 'atlas' : p === end ? 'return' : direction < 0 ? 'back' : 'forward'
      const jump = () => {
        p = to
        trip.scrollTop = (to / end) * (trip.scrollHeight - trip.clientHeight)
        if (!immediate && !motion.matches && sceneStops.includes(to)) {
          entry = { direction, amount: 1 }
          arrival = animate(1280, (a) => {
            if (entry) entry.amount = 1 - a
            if (a === 1) entry = null
            schedule()
          })
        }
        schedule()
      }
      if (immediate) jump()
      else passage.change(jump, kind)
      return
    }
    const start = trip.scrollTop / max(1, trip.scrollHeight - trip.clientHeight)
    moveId = animate(
      abs(to - p) > 0.45 ? 1450 : 800,
      (a) => (trip.scrollTop = mix(start, to / end, a) * (trip.scrollHeight - trip.clientHeight)),
    )
  }
  trip.onwheel = trip.ontouchstart = cancelScroll
  $('#prev').onclick = () => go(compact.matches && index <= 3 ? 0 : stops[max(0, index - 1)])
  $('#forward').onclick = () => go(stops[min(stops.length - 1, index + 1)])
  $('#next').onclick = () =>
    go(
      index === stops.length - 1
        ? sceneStops.at(-1)
        : compact.matches && index < 3
          ? sceneStops[0]
          : stops[index + 1],
    )
  function toast(s) {
    clearTimeout(toastId)
    $('#toast').textContent = s
    toastId = setTimeout(() => ($('#toast').textContent = ''), 2400)
  }
  function light(next = (time + 1) % 4) {
    lightId?.()
    const before = illumination
    time = next
    lightId = animate(650, (a) => {
      illumination = blendLight(before, lights[time], a)
      schedule()
    })
    paint()
  }
  $('#light').onclick = () => light()
  $('#night').onclick = () => light(time === 3 ? 1 : 3)
  $('#annotations').onclick = () => {
    annotations = !annotations
    $('#annotations').setAttribute('aria-pressed', String(annotations))
    schedule()
  }
  const orbitCamera = () => viewer.camera ?? drag
  function glide(to, duration) {
    viewer.stop()
    cameraId?.()
    arrival?.()
    entry = null
    const camera = orbitCamera(),
      initial = { ...camera }
    cameraId = animate(duration, (a) => {
      for (const key in to) camera[key] = mix(initial[key], to[key], a)
      schedule()
    })
  }
  function reset() {
    if (viewer.model) return viewer.reset()
    drag.yaw -= 2 * PI * Math.round(drag.yaw / (2 * PI))
    glide({ yaw: 0, tilt: 0, zoom: 1 }, 540)
  }
  $('#reset').onclick = reset
  function zoom(f) {
    glide({ zoom: clamp(orbitCamera().zoom * f, compact.matches ? 0.5 : 0.63, 1.75) }, 260)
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
  const clearOrbit = bindOrbit(stage, {
    camera: orbitCamera,
    compact: () => compact.matches || !!viewer.model,
    cancel() {
      passage.cancel()
      if (entry) {
        arrival?.()
        drag.yaw -= 0.24 * entry.amount * entry.direction
        drag.tilt += 0.09 * entry.amount
        drag.zoom *= 1 + 0.14 * entry.amount
        entry = null
      }
      viewer.stop()
      moveId?.()
      cameraId?.()
    },
    redraw: schedule,
    coast(delta) {
      if (motion.matches) return
      const camera = orbitCamera(),
        from = camera.yaw
      cameraId = animate(360, (a) => {
        camera.yaw = from + delta * (1 - (1 - Math.sqrt(a)) ** 3)
        schedule()
      })
    },
  })
  function keyboard(e) {
    if (picker.keyboard(e)) return
    if (e.target.tagName === 'INPUT' || e.ctrlKey || e.altKey || e.metaKey) return
    if (panel.open) {
      if (detailIndex !== undefined && ['ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        const count = place.details.length
        detail((count + detailIndex + (e.key === 'ArrowLeft' ? -1 : 1)) % count)
      }
      return
    }
    if (
      compact.matches &&
      ['PageUp', 'PageDown', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(e.key)
    )
      e.preventDefault()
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
  const viewer = modelViewer({
    $,
    animate,
    schedule,
    motion,
    stopCamera() {
      cameraId?.()
      clearOrbit()
    },
  })
  const picker = cityBrowser({
    passage,
    viewer,
    orbitKey(key) {
      if (key === '+' || key === '-') zoom(key === '+' ? 0.85 : 1 / 0.85)
      else glide({ yaw: viewer.camera.yaw + (key === 'ArrowLeft' ? -0.23 : 0.23) }, 190)
    },
    $,
    media,
    thumbnail: city.locations[0].thumbnail,
    link,
    action,
    panelContent,
    toast,
    onChange(open) {
      arrival?.()
      entry = null
      moveId?.()
      cameraId?.()
      mapController?.pause()
      if (!open) {
        if (place) stage.setAttribute('aria-label', place.title + ', інтерактивна 3D-модель')
        // The hidden timeline can move as the browser focuses controls on a city map.
        // Restore its last rendered position, accounting for a changed viewport.
        trip.scrollTop = (p / end) * (trip.scrollHeight - trip.clientHeight)
        mapController?.reset()
      }
      schedule()
    },
  })
  const collection = journal({
    $,
    panelContent,
    action,
    visit(i, hint) {
      go(sceneStops[i])
      if (hint) {
        const { yaw, tilt, zoom } = hint
        Object.assign(cameras[i], { yaw, tilt, zoom })
        if (i === 0 && time !== 3) light(3)
      }
      schedule()
    },
  })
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
    if (!mapVisible) go(end)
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
      item.category === 'Університети'
        ? 'огляд з вулиці'
        : item.free
          ? 'вхід вільний'
          : 'вхід за квитком',
    ]
    panelContent(
      item.category.toUpperCase() + ' · ' + item.area,
      item.name,
      sightFigure(item.photo) +
        (scenes.includes(item)
          ? action(
              'data-to="' + sceneStops[scenes.indexOf(item)] + '" class="primary"',
              exploreLabels[scenes.indexOf(item)],
            )
          : '') +
        '<p class="resultCount">' +
        facts.join(' · ') +
        '</p><p>' +
        item.copy +
        '</p>' +
        (item.check ? '<p class="resultCount">' + item.check + '</p>' : '') +
        item.sources.map((url) => link(url, 'Вікіпедія')).join('') +
        (item.official ? link(item.official, 'Офіційний сайт') : '') +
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
  function showNearby(items, accuracy) {
    panelContent(
      accuracy ? 'ВІД ВАШОГО МІСЦЯ · ТОЧНІСТЬ ≈ ' + accuracy + ' М' : 'ВІД ЦЕНТРУ КАРТИ',
      'Що поруч',
      '<p class="resultCount">Відстань по прямій' +
        (accuracy ? '' : '. Щоб рахувати від вашого місця, натисніть кнопку з прицілом на карті') +
        '.</p>' +
        items
          .map(({ place, meters }) =>
            placeRow(
              place,
              0,
              meters < 1000
                ? Math.round(meters) + ' м'
                : (meters / 1000).toFixed(1).replace('.', ',') + ' км',
            ),
          )
          .join('') +
        more('tours', 'Пішохідні маршрути'),
    )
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
  function placeRow(place, position = 0, distance = '') {
    return (
      '<button class="placeResult" data-place="' +
      place.id +
      '"><img alt="" width="60" height="60" src="' +
      media[place.thumbnail] +
      '"><span><small>' +
      (position ? String(position).padStart(2, '0') + ' · ' : '') +
      (distance ? distance + ' · ' : '') +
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
      : drag.yaw +
        (models[scenes.indexOf(place)]?.yaw ??
          (place === sign ? halushkaYaw : place.id === 'estate' ? estateYaw : 0.28))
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
      (details[d.photo] ? sightFigure(details[d.photo]) : figure(d.photo)) +
        '<p>' +
        d.copy +
        '</p>' +
        (place === sign
          ? signFacts
          : place.id === 'estate'
            ? estateFacts
            : place.id === 'altanka'
              ? facts
              : link(place.sources[0], 'Відомості про пам’ятку')) +
        action('data-detail="' + ((i + 1) % place.details.length) + '"', 'Наступна деталь') +
        action('data-focus="' + place.id + '"', 'Показати на карті'),
    )
    detailIndex = i
    panel.classList.add('detail')
  }
  function show(key) {
    if (key === 'guide') {
      panelContent(
        'CITYLIVE / 01',
        'Полтава',
        action('data-night', time === 3 ? 'Повернути денне світло' : 'Увімкнути нічний режим') +
          action('data-journal', 'Знахідки · ' + collection.count()) +
          action('data-share', 'Скопіювати посилання') +
          goto(0, 'Початок') +
          more('history', 'Історія альтанки') +
          goto(0.69, 'Оглянути альтанку в 3D') +
          more('estate', 'Музей-садиба Котляревського') +
          goto(1.5, 'Оглянути садибу в 3D') +
          goto(1.68, 'Пам’ятний знак галушці') +
          goto(2, 'Оглянути галушку в 3D') +
          goto(2.5, exploreLabels[3]) +
          goto(3, exploreLabels[4]) +
          goto(end, 'Карта Полтави') +
          more('places', 'Усі місця') +
          more('tours', 'Маршрути й поїздки') +
          more('city', 'Про подорож') +
          sights
            .filter((place) => saved.has(place.id))
            .map((p) => placeRow(p))
            .join('') +
          more('project', 'Про проєкт') +
          more('credits', 'Автори та джерела'),
      )
    } else if (key === 'project') {
      panelContent('CITYLIVE', 'Про проєкт', aboutProject + link(repository, 'Код на GitHub'))
    } else if (['halushka', 'krychevsky', 'glory'].includes(key)) {
      showSight(sightOf(key))
    } else if (key === 'credits') {
      const credits =
        Object.values(city.photos)
          .map((photo) => '<p>' + photo.alt + '<br>' + credit(photo) + licenseLink(photo) + '</p>')
          .join('') +
        [...guide.places, ...guide.trips, ...Object.values(photos).map((photo) => ({ photo }))]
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
          goto(end, 'До карти'),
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
          '<p>Від Білої альтанки пройдіть до садиби Івана Котляревського, пам’ятника галушці, краєзнавчого музею та Круглої площі. Обертайте моделі пальцем, мишею чи стрілками. Натискайте на номери, щоб побачити деталі зблизька.</p><p>Пропорції 3D-ескізів орієнтовні. Освітлення змодельовано.</p>' +
          goto(0.69, 'Оглянути альтанку') +
          goto(1.5, 'Оглянути садибу в 3D') +
          goto(2, 'Оглянути галушку в 3D') +
          goto(2.5, exploreLabels[3]) +
          goto(3, exploreLabels[4]) +
          goto(end, 'Карта Полтави') +
          more('places', 'Усі місця') +
          more('tours', 'Маршрути й поїздки') +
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
          goto(end, 'До карти') +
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
  function restoreLink() {
    passage.cancel()
    const [cityId, stop, theme] = location.hash.slice(1).split('/')
    if (!cityId) return
    if (panel.open) panel.close()
    if (!picker.restore(cityId, stop)) {
      if (cityId !== 'poltava') return
      picker.leave()
      const scene = scenes.findIndex((p) => p.id === stop)
      go(stop === 'map' ? end : (sceneStops[scene] ?? 0), true)
    }
    const requested = ['dawn', 'day', 'sunset', 'night'].indexOf(theme)
    lightId?.()
    time = requested >= 0 ? requested : 2
    illumination = lights[time]
    paint()
  }
  async function share(btn) {
    const path = picker.active
      ? picker.address
      : 'poltava/' + (mapVisible ? 'map' : index === 0 ? 'home' : place.id)
    const link = new URL(
      location.protocol === 'file:' ? 'https://rodionzyablick.github.io/City-Live/' : location.href,
    )
    link.search = ''
    link.hash = path + '/' + ['dawn', 'day', 'sunset', 'night'][time]
    try {
      await navigator.clipboard.writeText(link.href)
      btn.textContent = 'Посилання скопійовано ✓'
    } catch {
      const input = document.createElement('input')
      input.readOnly = true
      input.value = link.href
      input.setAttribute('aria-label', 'Посилання на прогулянку')
      btn.replaceWith(input)
      input.select()
    }
  }
  window.addEventListener('hashchange', restoreLink)
  trip.onclick = (e) => {
    const btn = e.target.closest('button')
    if (btn?.hasAttribute('data-share')) return share(btn)
    if (!btn || picker.click(btn) || collection.click(btn)) return
    if (btn.hasAttribute('data-night')) {
      panel.close()
      light(time === 3 ? 1 : 3)
    }
    if (btn.dataset.to !== undefined) go(Number(btn.dataset.to))
    if (btn.dataset.browse) {
      mapController?.dismiss()
      filter = { search: '', category: btn.dataset.browse }
      onMap(() => mapController.filter(matchingPlaces(sights, '', filter.category, saved)))
    }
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
  let minutesNow
  const clock = () => {
    const local = fmt.format(new Date())
    $('#clock').textContent = local
    const [hours, minutes] = local.split(':').map(Number)
    const current = hours * 60 + minutes
    if (minutesNow !== current && viewer.model?.clock) schedule()
    minutesNow = current
  }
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
    // The photograph is on screen, so the first model can be prepared.
    if (!picker.active) render.warm(models[0])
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
  restoreLink()
  return () => {
    compact.removeEventListener('change', resize)
    trip.removeEventListener('pointerdown', cancelScroll)
    trip.removeEventListener('click', passage.flush, true)
    passage.cancel()
    arrival?.()
    observer.disconnect()
    moveId?.()
    focusId?.()
    cancelAnimationFrame(raf)
    destroyed = true
    window.removeEventListener('hashchange', restoreLink)
    picker.dispose()
    mapController?.dispose()
    render.dispose()
    clearTimeout(toastId)
    meter.stop()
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
