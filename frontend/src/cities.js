import { cities } from './monuments/viewer.js'
import { journal } from './secrets.js'
import { repository } from './about.js'
import catalog from '../../content/cities/guide.json'

export function cityBrowser({
  $,
  media,
  thumbnail,
  link,
  action,
  panelContent,
  onChange,
  toast,
  viewer,
  passage,
  orbitKey,
}) {
  const trigger = $('#location'),
    list = $('#cities'),
    page = $('#postcard'),
    plan = $('#cityPlan')
  let active = null,
    index = 0,
    planView = null,
    collection
  const choices = [{ id: 'poltava', name: 'Полтава', thumbnail }, ...catalog]
  list.innerHTML =
    '<small>Міста України</small>' +
    choices
      .map(
        (c) =>
          '<button data-city="' +
          c.id +
          '"><img alt="" src="' +
          media[c.thumbnail ?? c.stops[0].photo.thumbnail] +
          '"><span>' +
          c.name +
          '<small>' +
          (c.id === 'poltava' ? '3D-прогулянка · 5 місць' : '3D-прогулянка · 3 місця') +
          '</small></span></button>',
      )
      .join('')
  const buttons = [...list.querySelectorAll('button')]
  function dropdown(open, focus = false) {
    list.hidden = !open
    trigger.setAttribute('aria-expanded', String(open))
    if (open) {
      for (const b of buttons)
        b.setAttribute('aria-pressed', String(b.dataset.city === (active?.id ?? 'poltava')))
      list.querySelector('[aria-pressed=true]').focus({ preventScroll: true })
    } else if (focus) trigger.focus({ preventScroll: true })
  }
  function outside(e) {
    if (!list.hidden && !trigger.contains(e.target) && !list.contains(e.target)) dropdown(false)
  }
  const abort = new AbortController()
  for (const event of ['pointerdown', 'focusin'])
    document.addEventListener(event, outside, { signal: abort.signal })
  trigger.onclick = () => dropdown(list.hidden)
  trigger.onkeydown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      dropdown(true)
    }
  }
  list.onkeydown = (e) => {
    if (!['ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    buttons[
      (buttons.indexOf(document.activeElement) + (e.key === 'ArrowUp' ? -1 : 1) + buttons.length) %
        buttons.length
    ].focus()
  }
  function showModel() {
    viewer.enter(cities[active.id][index])
    $('#cityFinds span').textContent = collection.count().replace(' з ', '/')
  }
  $('#cityFinds').onclick = () => collection.overview()
  $('#cityPhoto').onclick = () =>
    passage.change(() => {
      if (viewer.model) viewer.leave()
      else showModel()
    }, 'compare')
  function card(i) {
    viewer.leave()
    index = i
    planView?.pause()
    $('#cityPlay').hidden = true
    page.classList.remove('plan')
    plan.hidden = true
    const { stops, name } = active,
      stop = stops[i]
    const img = $('#postcard img')
    img.style.backgroundImage = 'url("' + media[stop.photo.thumbnail] + '")'
    img.onerror = () => {
      img.onerror = null
      img.src = media[stop.photo.thumbnail]
    }
    img.src = media[stop.photo.local]
    img.alt = stop.name + ', ' + name
    $('#cityText small').textContent = name + '  /  0' + (i + 1) + ' з 0' + stops.length
    $('#cityText h2').textContent = stop.name
    $('#cityNext span').textContent = i === stops.length - 1 ? 'До карти' : 'Далі'
    $('#cityPrev').disabled = i === 0
    $('#cityStory').hidden = false
    $('#cityDots').innerHTML = stops
      .map(
        (p, k) =>
          '<button data-stop="' +
          k +
          '" aria-label="' +
          p.name +
          '" aria-pressed="' +
          (i === k) +
          '"></button>',
      )
      .join('')
    showModel()
  }
  function choose(c, first) {
    dropdown(false, !list.hidden)
    if (active === c && first === undefined) return
    viewer.leave()
    if ($('#panel').open) $('#panel').close()
    active = c
    planView?.dispose()
    $('#cityPlay').hidden = true
    planView = null
    $('#trip').classList.toggle('inCity', !!active)
    page.hidden = !active
    $('#location span').textContent = active?.name ?? 'Полтава'
    document.title = 'CityLive — ' + $('#location span').textContent
    $('#trip').setAttribute('aria-label', 'Подорож · ' + $('#location span').textContent)
    onChange(!!active)
    if (active) {
      const objects = cities[c.id].map((m) => m.egg)
      collection = journal({
        $,
        panelContent,
        action,
        city: c.name,
        objects,
        clues: objects.map(({ title, hint, story, icon }, i) => [
          c.stops[i].name,
          title,
          hint,
          story,
          icon,
        ]),
        visit(i, hint) {
          $('#panel').close()
          card(i)
          if (hint) viewer.assist(hint)
        },
      })
      if (first === 'map') {
        index = 0
        openPlan()
      } else card(first ?? 0)
    }
  }
  function switchCity(c) {
    passage.cancel()
    dropdown(false, !list.hidden)
    if (active === c) return
    $('#panel').close()
    passage.change(() => choose(c), 'city')
  }
  for (const button of buttons)
    button.onclick = () => switchCity(catalog.find((c) => c.id === button.dataset.city) ?? null)
  function story() {
    const p = active.stops[index],
      photo = p.photo
    panelContent(
      active.name + ' · 3D-прогулянка',
      p.name,
      '<figure><img alt="' +
        p.name +
        '" src="' +
        media[photo.local] +
        '"><figcaption>' +
        link(photo.url, photo.author) +
        link(photo.licenseUrl, photo.license) +
        '</figcaption></figure><p>' +
        p.copy +
        '</p>' +
        link(p.source, 'Вікіпедія') +
        link(
          'https://www.openstreetmap.org/?mlat=' +
            p.lat +
            '&mlon=' +
            p.lon +
            '#map=18/' +
            p.lat +
            '/' +
            p.lon,
          'OpenStreetMap',
        ) +
        action('data-plan', 'Показати на карті') +
        action('data-album', 'Уся прогулянка') +
        action('data-share', 'Скопіювати посилання'),
    )
  }
  function album() {
    panelContent(
      '3D-прогулянка · ' + active.name,
      active.title,
      active.stops
        .map((p, i) => action('data-stop="' + i + '"', '0' + (i + 1) + ' · ' + p.name))
        .join('') +
        action('data-journal', 'Знахідки · ' + collection.count()) +
        action('data-plan', 'Карта міста') +
        action('data-share', 'Скопіювати посилання') +
        action('data-pol', 'До 3D-прогулянки Полтавою') +
        '<p class="resultCount">3D-моделі створено за фотографіями. Пропорції та оздоблення приблизні. Схему прогулянки побудовано за вулицями та доріжками OpenStreetMap. Прохід на місці не перевірено. Висоти будівель у 3D приблизні.</p>' +
        link(repository, 'Код на GitHub') +
        '<p class="resultCount">Фото з Wikimedia Commons адаптовано для екрана. Автор і ліцензія є в описі кожного місця.</p>',
    )
  }
  async function openPlan() {
    const city = active
    viewer.leave()
    page.classList.add('plan')
    plan.hidden = false
    $('#cityText small').textContent = 'Карта · ' + city.name
    $('#cityText h2').textContent = 'Оберіть місце'
    $('#cityStory').hidden = true
    $('#cityNext span').textContent = 'До моделі'
    $('#cityDots').replaceChildren()
    $('#cityPrev').disabled = false
    if (planView) return planView.open()
    $('#cityText small').textContent = 'Завантажуємо карту…'
    try {
      const { cityMap } = await import('./city-map.js')
      const data = await cityMap(city)
      if (city !== active || abort.signal.aborted || plan.hidden || planView) return
      planView = data(plan, media, toast)
      planView.open()
    } catch {
      if (city === active && !plan.hidden) {
        card(index)
        toast('Не вдалося відкрити карту')
      }
    }
  }
  function visit(i) {
    const kind = !plan.hidden ? 'return' : i < index ? 'back' : 'forward'
    passage.change(() => card(i), kind)
  }
  function next() {
    passage.cancel()
    if (!plan.hidden) visit(index)
    else if (index < active.stops.length - 1) visit(index + 1)
    else passage.change(openPlan, 'atlas')
  }
  function previous() {
    passage.cancel()
    if (!plan.hidden) visit(index)
    else if (index > 0) visit(index - 1)
  }
  $('#cityPrev').onclick = previous
  $('#cityNext').onclick = next
  $('#cityStory').onclick = story
  return {
    get cityId() {
      return active?.id ?? 'poltava'
    },
    get active() {
      return !!active
    },
    get address() {
      return active.id + '/' + (plan.hidden ? active.stops[index].id : 'map')
    },
    restore(id, stop) {
      const city = catalog.find((c) => c.id === id)
      if (!city) return false
      choose(
        city,
        stop === 'map'
          ? 'map'
          : Math.max(
              0,
              city.stops.findIndex((p) => p.id === stop),
            ),
      )
      return true
    },
    leave() {
      if (active) choose(null)
    },
    search(view, night, enabled) {
      collection.update(index, view, night, enabled)
    },
    click(btn) {
      if (!active) return false
      if (collection.click(btn)) return true
      if (btn.id === 'treasure')
        $('#cityFinds span').textContent = collection.count().replace(' з ', '/')
      if (btn.hasAttribute('data-pol') || btn.matches('.brand')) switchCity(null)
      else if (btn.dataset.stop !== undefined) {
        $('#panel').close()
        visit(Number(btn.dataset.stop))
      } else if (btn.id === 'menu' || btn.hasAttribute('data-album')) album()
      else if (btn.id === 'toMap' || btn.hasAttribute('data-plan')) {
        $('#panel').close()
        if (plan.hidden) passage.change(openPlan, 'atlas')
      }
      return true
    },
    keyboard(e) {
      if (!list.hidden) {
        if (e.key === 'Escape') dropdown(false, true)
        return true
      }
      if (!active) return false
      if (!$('#panel').open) {
        if (viewer.model) {
          if (e.key === 'Escape' && viewer.focused) {
            viewer.reset()
            return true
          }
          if (!e.shiftKey && ['ArrowLeft', 'ArrowRight', '+', '-'].includes(e.key)) {
            e.preventDefault()
            orbitKey(e.key)
            return true
          }
        }
        if (e.key === 'ArrowLeft') previous()
        if (e.key === 'ArrowRight') next()
        if (e.key === 'Escape') plan.hidden ? switchCity(null) : visit(index)
      }
      return true
    },
    dispose() {
      viewer.leave()
      abort.abort()
      planView?.dispose()
    },
  }
}
