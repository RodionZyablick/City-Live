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
  renderer,
  photoFrame,
  angle,
  PI,
} from './engine.js'
import { createMap } from './map.js'
import { matchingPlaces } from './walk.js'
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
    sky = $('#sky'),
    map = $('#map')
  const render = renderer($('#model')),
    canvas = $('#model')
  const motion = matchMedia('(prefers-reduced-motion:reduce)')
  $('#walk img').src = media[city.locations[1].thumbnail]
  const stops = [0, 0.29, 0.51, 0.69, 1],
    drag = { yaw: 0, tilt: 0, zoom: 1 }
  let w,
    h,
    raf,
    p = 0,
    index = 0,
    time = 2,
    ready = false,
    mapController,
    toastId,
    moveId
  let focus = { t: 0, point: [0, 0, 0], angle: 0 },
    focusId,
    fromMap = false
  const saved = new Set()
  for (const place of city.locations) {
    try {
      if (localStorage.getItem('poltava.' + place.id) === '1') saved.add(place.id)
    } catch {
      // Some local-file viewers do not grant storage access.
    }
  }
  let mapVisible = false
  let filter = { search: '', category: '' }
  const spots = city.details.map((item, i) => {
    const el = document.createElement('button')
    el.className = 'spot'
    el.textContent = '0' + (i + 1)
    el.title = item.title
    el.setAttribute('aria-label', item.title)
    el.onclick = () => detail(i)
    $('#spots').append(el)
    return el
  })
  function visible(el, opacity) {
    el.style.visibility = opacity > 0.005 ? 'visible' : 'hidden'
    el.style.opacity = opacity
    el.inert = opacity < 0.25
  }
  function update() {
    raf = 0
    if (!w || !h) return
    p = clamp(trip.scrollTop / max(1, trip.scrollHeight - trip.clientHeight))
    const t = motion.matches ? stops[nearest(p)] : p
    const fade = motion.matches ? Number(t > 0) : smooth(0.2, 0.35, t),
      end = smooth(0.875, 0.999, t),
      active = t >= 0.6 && t < 0.81
    const view = pose(t, drag, focus, w, h, motion.matches)
    if (end < 1 && (!ready || fade > 0)) render(view, lights[time])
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
    photo.style.opacity = ready ? 1 - fade : 0
    $('#shade').style.opacity = 1 - 0.12 * fade
    $('#frame').classList.toggle('explore', fade > 0.8)
    visible($('#hero'), 1 - smooth(0.02, 0.17, t))
    visible($('#caption'), smooth(0.34, 0.46, t) * (1 - smooth(0.8, 0.89, t)))
    visible($('#tools'), active ? 1 : 0)
    visible($('#spots'), active && !panel.open ? 1 : 0)
    canvas.style.pointerEvents = active ? 'auto' : 'none'
    if (active)
      spots.forEach((el, i) => {
        const d = city.details[i],
          [x, y, z] = view.project(column(d.column, d.y))
        el.style.left = x + 'px'
        el.style.top = y + 'px'
        el.hidden = z < 0.3 || y < 60 || y > h - 68 || x < 18 || x > w - 18
      })
    visible(map, end)
    map.style.pointerEvents = end > 0.9 ? 'auto' : 'none'
    map.style.transform = 'scale(' + (motion.matches ? 1 : 1.34 - 0.34 * end) + ')'
    if (end > 0 && !mapController) {
      mapController = createMap(map, city, (i) => openPlace(city.locations[i]))
    }
    if (mapVisible !== end > 0.9) {
      mapVisible = end > 0.9
      map.classList.toggle('revealed', mapVisible)
      heart()
    }
    index = nearest(p)
    $('.progress b').textContent = '0' + (index + 1)
    $('.rail div').style.width = 20 + 80 * p + '%'
    $('#prev').disabled = p < 0.001
    $('#forward').disabled = p > 0.999
    $('#next').classList.toggle('back', index === 4)
    $('#next span').textContent = index === 4 ? 'До історії' : active ? 'До карти' : 'Гортайте вниз'
    $('#next').setAttribute('aria-label', $('#next span').textContent)
    $('#format span').textContent =
      end > 0.65 ? 'Джерела' : ready && fade < 0.5 ? '© ' + city.photos.hero.author : '3D-ескіз'
  }
  function nearest(x) {
    return stops.reduce((best, v, i) => (abs(x - v) < abs(x - stops[best]) ? i : best), 0)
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
    w = trip.clientWidth
    h = trip.clientHeight
    if (!w || !h) return
    const d = min(devicePixelRatio || 1, 1.7, Math.sqrt(2600000 / (w * h)))
    canvas.width = Math.round(w * d)
    canvas.height = Math.round(h * d)
    mapController?.reset()
    paint()
  }
  const observer = new ResizeObserver(resize)
  observer.observe(trip)
  resize()
  trip.onscroll = schedule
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
    moveId?.()
    const start = trip.scrollTop
    moveId = animate(
      abs(to - p) > 0.45 ? 1450 : 800,
      (a) => (trip.scrollTop = mix(start, to * (trip.scrollHeight - trip.clientHeight), a)),
    )
  }
  trip.onwheel = trip.ontouchstart = () => moveId?.()
  $('#prev').onclick = () => go(p > 0.999 ? 0.69 : stops[max(0, index - 1)])
  $('#forward').onclick = () => go(stops[min(4, index + 1)])
  $('#next').onclick = () => go(index === 4 ? 0.69 : stops[index + 1])
  function toast(s) {
    clearTimeout(toastId)
    $('#toast').textContent = s
    toastId = setTimeout(() => ($('#toast').textContent = ''), 2400)
  }
  function light() {
    time = (time + 1) % 4
    paint()
  }
  $('#light').onclick = light
  function reset() {
    Object.assign(drag, { yaw: 0, tilt: 0, zoom: 1 })
    schedule()
  }
  $('#reset').onclick = reset
  function zoom(f) {
    drag.zoom = clamp(drag.zoom * f, 0.63, 1.75)
    schedule()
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
  let start
  canvas.onpointerdown = (e) => {
    moveId?.()
    canvas.setPointerCapture(e.pointerId)
    start = [e.clientX, e.clientY, drag.yaw, drag.tilt]
  }
  canvas.onpointermove = (e) => {
    if (!start) return
    drag.yaw = start[2] - ((e.clientX - start[0]) * 5) / w
    if (e.pointerType !== 'touch')
      drag.tilt = clamp(start[3] + ((e.clientY - start[1]) * 3) / h, -0.22, 1.22)
    schedule()
  }
  canvas.onlostpointercapture = () => (start = null)
  trip.onkeydown = (e) => {
    if (panel.open || e.target.tagName === 'INPUT') return
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      const dir = e.key === 'ArrowLeft' ? -1 : 1
      if (index === 3 && !e.shiftKey) {
        drag.yaw += dir * 0.23
        schedule()
      } else go(stops[clamp(index + dir, 0, 4)])
    }
    if (index === 3 && ['+', '-'].includes(e.key)) zoom(e.key === '+' ? 0.85 : 1 / 0.85)
  }
  function panelContent(tag, title, body, wide = false) {
    panel.classList.toggle('wide', wide)
    $('#article').innerHTML =
      '<div class="tag">' + tag + '</div><h3 id="panelTitle">' + title + '</h3>' + body
    if (!panel.open) panel.showModal()
    schedule()
    panel.scrollTop = 0
    $('#close').focus()
  }
  const link = (url, title) => '<a target="_blank" rel="noopener" href="' + url + '">' + title + ' ↗</a>'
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
  function openPlace(place) {
    fromMap = mapVisible
    show(place.id === 'altanka' ? 'history' : place.id)
  }
  const savedButton = (place) =>
    '<button class="save" data-save="' +
    place.id +
    '" aria-pressed="' +
    saved.has(place.id) +
    '">' +
    (saved.has(place.id) ? 'Вилучити з обраного ♥' : 'Додати до обраного ♡') +
    '</button>'
  function placeRow(place) {
    return (
      '<button class="placeResult" data-place="' +
      place.id +
      '"><img alt="" width="60" height="60" src="' +
      media[place.thumbnail] +
      '"><span><small>' +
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
      ...[...new Set(city.locations.map((p) => p.category))].map((c) => [c, c]),
      ['saved', '♥ Обрані'],
    ]
    let category = favourites ? 'saved' : filter.category
    panelContent(
      'ІВАНОВА ГОРА',
      'Місця на карті',
      '<input type="search" id="placeSearch" aria-label="Назва місця" placeholder="Знайти місце…" />' +
        '<div id="categories" role="group" aria-label="Категорії">' +
        categories
          .map(([id, label]) => '<button data-category="' + id + '">' + label + '</button>')
          .join('') +
        '</div><p class="resultCount" role="status"></p><div id="results"></div>' +
        '<button class="primary" id="applyFilter">Показати на карті</button>' +
        '<button id="clearFilter">Скинути фільтри</button>',
    )
    const input = $('#placeSearch')
    input.value = favourites ? '' : filter.search
    function refresh() {
      const matches = matchingPlaces(city.locations, input.value, category, saved)
      all('[data-category]').forEach((el) =>
        el.setAttribute('aria-pressed', String(el.dataset.category === category)),
      )
      $('.resultCount').textContent = matches.length
        ? 'Знайдено місць · ' + matches.length
        : category === 'saved' && !saved.size
          ? 'Тут з’являться місця, які ви позначите сердечком.'
          : 'Нічого не знайдено. Спробуйте іншу назву.'
      $('#results').innerHTML = matches.map(placeRow).join('')
      $('#applyFilter').disabled = !matches.length
      $('#clearFilter').hidden = !category && !input.value
    }
    input.oninput = refresh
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
      mapController.filter(matchingPlaces(city.locations, filter.search, category, saved))
      mapController.reset()
      panel.close()
    }
    refresh()
  }
  function detail(i) {
    const d = city.details[i]
    focusId?.()
    const initial = focus,
      aim = column(d.column, d.y)
    const az = -angle(d.column) * 0.85
    const start = initial.t ? initial.angle : drag.yaw + 0.28
    const dest = az + 2 * PI * Math.round((start - az) / (2 * PI))
    focusId = animate(720, (a) => {
      focus = {
        t: mix(initial.t, 1, a),
        point: initial.t ? initial.point.map((x, j) => mix(x, aim[j], a)) : aim,
        angle: mix(start, dest, a),
      }
      schedule()
    })
    panelContent(
      '0' + (i + 1) + ' / ' + d.tag,
      d.title,
      figure(d.photo) +
        '<p>' +
        d.copy +
        '</p>' +
        facts +
        action('data-detail="' + ((i + 1) % city.details.length) + '"', 'Наступна деталь') +
        goto(1, 'Показати на карті'),
    )
  }
  function show(key) {
    if (key === 'guide') {
      panelContent(
        'CITYLIVE / 01',
        'Полтава',
        goto(0, 'Початок') +
          more('history', 'Історія альтанки') +
          goto(0.69, 'Оглянути в 3D') +
          goto(1, 'Карта Іванової гори') +
          more('estate', 'Музей-садиба Котляревського') +
          more('city', 'Про подорож') +
          city.locations
            .filter((place) => saved.has(place.id))
            .map(placeRow)
            .join('') +
          more('credits', 'Автори та джерела'),
      )
    } else if (key === 'credits') {
      const credits = Object.values(city.photos)
        .map((photo) => '<p>' + photo.alt + '<br>' + credit(photo) + licenseLink(photo) + '</p>')
        .join('')
      panelContent(
        'CITYLIVE',
        'Автори та джерела',
        credits +
          '<p>Світлини з Wikimedia Commons. Змінено розмір, формат, кадрування й тонування. Для кожної адаптації діє ліцензія оригіналу.</p>' +
          facts +
          estateFacts +
          link('https://open-meteo.com/', 'Open-Meteo') +
          link('https://www.openstreetmap.org/copyright', 'OpenStreetMap'),
      )
    } else if (key === 'places') {
      showPlaces()
    } else if (key === 'walk') {
      panelContent(
        'ВІРТУАЛЬНА ПРОГУЛЯНКА · ' + mapController.distance,
        'Від альтанки до садиби',
        figure('gate') +
          '<p>Пройдіть поглядом за лінією від оглядового майданчика через Соборний майдан. За поворотом біля скверу видно дерев’яну браму садиби.</p>' +
          action('data-panel="estate" class="primary"', 'Увійти до садиби') +
          '<p class="resultCount">Відстань уздовж доріжок від краю майданчика до брами, без ділянки у дворі. Це схема віртуальної подорожі. Доступність проходу на місці не перевірено.</p>' +
          link('https://www.openstreetmap.org/copyright', '© OpenStreetMap contributors') +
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
          '<p>Полтава — перше місто CityLive. Перетягуйте альтанку вбік або обертайте стрілками. Натискайте на номери, щоб роздивитися деталі.</p><p>3D-ескіз з орієнтовними пропорціями. На тлі — світлина Подолу. Ракурс і світло змодельовано.</p>' +
          goto(0.69, 'Оглянути альтанку') +
          more('credits', 'Автори та джерела'),
      )
    } else {
      const item = city.locations[key === 'estate' ? 1 : 0]
      panelContent(
        'ІВАНОВА ГОРА',
        item.name,
        figure(item.photo) +
          '<p>' +
          item.copy +
          '</p>' +
          (key === 'estate' ? estateFacts : facts) +
          savedButton(item) +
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
    fromMap = false
    focusId?.()
    const t = focus.t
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
    if (btn.dataset.place) openPlace(city.locations.find((place) => place.id === btn.dataset.place))
    if (btn.dataset.save) {
      const place = city.locations.find((place) => place.id === btn.dataset.save)
      toggleSave(place)
      btn.setAttribute('aria-pressed', String(saved.has(place.id)))
      btn.textContent = saved.has(place.id) ? 'Вилучити з обраного ♥' : 'Додати до обраного ♡'
    }
    if (btn.dataset.detail !== undefined) detail(+btn.dataset.detail)
  }
  function heart() {
    const liked = saved.has(city.locations[0].id)
    if (mapVisible) $('#like').removeAttribute('aria-pressed')
    else $('#like').setAttribute('aria-pressed', String(liked))
    $('#like').title = mapVisible ? 'Обрані місця' : liked ? 'Вилучити з обраного' : 'Додати до обраного'
    $('#like').setAttribute('aria-label', $('#like').title)
  }
  heart()
  $('#like').onclick = () => (mapVisible ? showPlaces(true) : toggleSave(city.locations[0]))
  function toggleSave(place) {
    if (saved.has(place.id)) saved.delete(place.id)
    else saved.add(place.id)
    heart()
    if (filter.category === 'saved') {
      let visible = matchingPlaces(city.locations, filter.search, filter.category, saved)
      if (!visible.length) {
        filter = { search: '', category: '' }
        visible = city.locations
      }
      mapController.filter(visible)
    }
    let label = saved.has(place.id) ? 'Додано до обраного' : 'Вилучено з обраного'
    try {
      localStorage.setItem('poltava.' + place.id, saved.has(place.id) ? '1' : '0')
    } catch {
      label += ' · лише на цей сеанс'
    }
    toast(label)
  }
  const fmt = new Intl.DateTimeFormat('uk-UA', { timeZone: city.zone, hour: '2-digit', minute: '2-digit' })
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
    mapController?.dispose()
    clearTimeout(toastId)
    clearInterval(timer)
    controller.abort()
    window.removeEventListener('online', loadWeather)
    motion.removeEventListener('change', schedule)
  }
}
export { mount }
