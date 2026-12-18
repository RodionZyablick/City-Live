import { objects as poltavaObjects } from './collectibles.js'

const poltavaClues = [
  [
    'Біла альтанка',
    'Пара порталів',
    'Після заходу сонця подивіться на кам’яну підлогу трохи згори.',
    'Два кольори, один короткий шлях. Підморгування Portal.',
    '<ellipse cx="21" cy="33" rx="10" ry="22" stroke="#69d9ff" transform="rotate(17 21 33)"/><ellipse cx="44" cy="30" rx="10" ry="22" stroke="#ffa755" transform="rotate(17 44 30)"/>',
  ],
  [
    'Садиба',
    'Зелений BMX',
    'Хтось заїхав у двір і залишив транспорт за хатою.',
    'З Гроув-стріт до Полтави на двох колесах. Хто ще пам’ятає першу поїздку Сі-Джея в San Andreas?',
    '<circle cx="15" cy="42" r="11"/><circle cx="49" cy="42" r="11"/><path stroke="#76e297" d="M15 42L24 23 32 42H15M32 42L43 24 24 23M49 42L40 16H48M19 21H28"/>',
  ],
  [
    'Пам’ятний знак галушці',
    'Чотири зірки',
    'Обійдіть стіл. На дальньому краю рушника лежить щось бурштинове.',
    'Одна з семи куль Dragon Ball. Цікаво, що загадав би дракон, побачивши таку миску?',
    '<circle cx="32" cy="32" r="24" fill="#ff9d27" stroke="#ffc35c"/><path stroke="#b4431d" d="M25 19v9m-4-5h8m10-4v9m-4-5h8M25 35v9m-4-5h8m10-4v9m-4-5h8"/>',
  ],
  [
    'Краєзнавчий музей',
    'Солом’яний капелюх',
    'Наблизьте вхід до музею. Хтось забув дещо ліворуч на сходах.',
    'Червона стрічка й морський вітер. Згадка про далеке плавання з One Piece.',
    '<ellipse fill="#eab15d" stroke="#f9cf82" cx="32" cy="40" rx="28" ry="8"/><path fill="#ffcf79" stroke="#e6a852" d="M16 37C15 6 49 6 48 37Q32 44 16 37Z"/><path d="M17 32Q32 37 47 32" stroke="#c5392c" stroke-width="6"/>',
  ],
  [
    'Кругла площа',
    'Місце відпочинку',
    'Зазирніть за колону. Між двома доріжками тліє жар.',
    'Хвилина перепочинку біля вогнища з Dark Souls. Можна перевести подих і рушити далі.',
    '<path d="M31 43L41 7M29 16L47 21"/><path d="M14 53Q5 42 22 28Q19 42 29 40L39 27Q41 37 47 39Q54 46 47 53Z" fill="#f8ab45" stroke="#ff764b"/>',
  ],
]
function stamp(i, clues) {
  return (
    '<svg class="stamp" aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="#f4e6c5" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' +
    clues[i][4] +
    '</svg>'
  )
}

export function journal({
  $,
  panelContent,
  action,
  visit,
  objects = poltavaObjects,
  clues = poltavaClues,
  city = 'Полтава',
}) {
  const found = new Set()
  let saved = true
  try {
    for (const { id } of objects)
      if (localStorage.getItem('citylive.find.' + id) === '1') found.add(id)
  } catch {
    saved = false
  }
  const count = () => found.size + ' з ' + objects.length
  const target = $('#treasure')
  const rings = [...target.querySelectorAll('path')]
  let current = -1,
    highlight = -1
  function overview() {
    const intro =
      found.size === objects.length
        ? 'Усі відсилки знайдено! Натисніть на трофей, щоб згадати його історію.'
        : 'У кожній 3D-сцені заховано одну річ. Змінюйте ракурс, наближайте та натискайте на незвичні предмети.'
    const items = objects.map(({ id }, i) => {
      const done = found.has(id)
      return (
        '<button class="clue" data-clue="' +
        i +
        '">' +
        (done ? stamp(i, clues) : '<b>0' + (i + 1) + '</b>') +
        '<span><small>' +
        clues[i][0] +
        '</small>' +
        (done ? clues[i][1] : 'Підказка') +
        '</span>→</button>'
      )
    })
    panelContent(
      city + ' · ' + count(),
      'Знахідки',
      '<p class="resultCount">' +
        intro +
        '</p>' +
        items.join('') +
        (!saved ? '<p>Знахідки доступні до закриття сторінки.</p>' : ''),
    )
  }
  function details(i) {
    const [place, title, hint, description] = clues[i]
    const done = found.has(objects[i].id)
    panelContent(
      place + ' · ' + count(),
      done ? title : 'Підказка',
      (done ? '<div class="reward">' + stamp(i, clues) + '</div>' : '') +
        '<p>' +
        (done ? description : hint) +
        '</p>' +
        action(
          'data-look="' + i + '" class="primary"',
          done ? 'Роздивитися в 3D' : 'Почати пошук',
        ) +
        (!done ? action('data-help="' + i + '"', 'Показати вдалий ракурс') : '') +
        action(
          'data-journal',
          found.size === objects.length ? 'Колекцію зібрано!' : 'Усі знахідки · ' + count(),
        ),
    )
  }
  function collect() {
    if (current < 0) return
    const id = objects[current].id
    found.add(id)
    highlight = -1
    try {
      localStorage.setItem('citylive.find.' + id, '1')
    } catch {
      saved = false
    }
    details(current)
  }
  function update(i, view, night, enabled) {
    const object = objects[i]
    const [x, y, z] = view.project(object.point)
    const { front, w, h, f } = view
    const angle = Math.atan2(front[0], front[2])
    // Restrict hits to the exposed side so scenery cannot be clicked through walls.
    const visible =
      objects !== poltavaObjects
        ? Math.cos(angle - object.yaw) > 0.54
        : [
            night && front[1] > 0.34 && Math.cos(angle) > 0.13,
            front[2] < -0.36,
            front[2] < -0.21 || front[0] < -0.77,
            front[2] > 0.68,
            front[2] < -0.34 || front[0] < -0.8,
          ][i]
    if (!enabled || !visible || z < 1 || x < 14 || x > w - 14 || y < 55 || y > h - 40) {
      target.hidden = true
      current = -1
      return
    }
    current = i
    target.onclick = collect
    target.hidden = false
    target.dataset.item = object.id
    target.style.left = x + 'px'
    target.style.top = y + 'px'
    target.classList.toggle('guided', highlight === i)
    target.classList.toggle('found', found.has(object.id))
    // Project both separate ellipses onto the perspective of the stone terrace.
    if (objects === poltavaObjects && i === 0) {
      rings.forEach((ring, k) => {
        const points = Array.from({ length: 32 }, (_, j) => {
          const t = (j * Math.PI) / 16
          const [u, v] = view.project([
            object.point[0] + (k - 0.5) * 0.86 + 0.27 * Math.cos(t),
            -0.98,
            object.point[2] + 0.55 * Math.sin(t),
          ])
          return (u - x).toFixed(1) + ' ' + (v - y).toFixed(1)
        })
        ring.setAttribute('d', 'M' + points.join('L') + 'Z')
      })
    }
    const diameter = Math.min(90, Math.max(44, (1.65 * f) / z))
    target.style.width = target.style.height = diameter + 'px'
  }
  return {
    count,
    overview,
    update,
    click(btn) {
      const { journal, clue, look, help } = btn.dataset
      if (journal !== undefined) overview()
      else if (clue !== undefined) details(Number(clue))
      else if (look !== undefined || help !== undefined) {
        const i = Number(look ?? help)
        const assist = help !== undefined || found.has(objects[i].id)
        highlight = assist ? i : -1
        visit(i, assist ? objects[i] : null)
      } else return false
      return true
    },
  }
}
