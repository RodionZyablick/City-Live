import { pigment } from '../mesh.js'
const { PI, sin, cos } = Math
import { sides, gold, oak, walnut, ivory, iron } from './studio.js'
const cyan = pigment(0x5cedff, 12),
  red = pigment(0xf33d43, 12),
  amber = pigment(0xffae32, 12),
  mint = pigment(0x49bb9b, 11)
const egg =
  (id, title, hint, story, icon, draw) =>
  (point, yaw, tilt = 0.24) => ({
    id: 'tour.' + id,
    title,
    hint,
    story,
    icon,
    point,
    yaw,
    tilt,
    make(k, [x, y, z]) {
      const wall = k.wall([x, y, z], yaw)
      const { point: p, board } = wall
      const orb = (a, b, c, r, h, d, m) =>
        k.oval(p(a, b, c), [r, h, d], m, { yaw, sides: 12, rows: 8 })
      draw({ ...k, p, board, orb, base: [x, y, z] })
    },
  })
export const hourglass = egg(
  'sand',
  'Піски часу',
  'На дерев’яній галереї з іншого боку воріт час іде в обидва боки.',
  'Годинник загубив мандрівник із Prince of Persia. Ще кілька піщинок, і можна повернутися до початку.',
  '<path d="M14 10h36M14 54h36M19 11C19 32 45 32 45 53H19C19 32 45 32 45 11Z" stroke="#ffc262"/><path d="M23 17H41L32 27Z" fill="#ffc262"/>',
  ({ lathe, base, board }) => {
    lathe(
      base,
      [
        [0.23, -0.38],
        [0.24, -0.31],
        [0.04, 0],
        [0.23, 0.32],
        [0.2, 0.35],
        [0, 0.36],
      ],
      amber,
      14,
    )
    for (const s of sides) {
      board(0, s * 0.374, 0, 0.66, 0.073, 0.57, gold)
      for (const t of sides) board(s * 0.274, 0, t * 0.204, 0.04, 0.76, 0.04, walnut)
    }
  },
)
export const crystal = egg(
  'sky',
  'Небесний кристал',
  'Під зеленими дахами шукайте блакитний відблиск у саду позаду собору.',
  'Камінь мандрівників з аніме «Небесний замок Лапута». Його тягне вгору, навіть коли навколо стільки каменю.',
  '<path stroke="#7af1ff" d="M12 24 23 12H41L52 24 32 54Z M12 24H52M24 13 32 54 40 13"/>',
  ({ bud, base, board }) => {
    bud(base, [0.43, 0.74, 0.42], cyan)
    board(0, -0.72, 0, 0.78, 0.105, 0.69, gold)
  },
)
export const bell = egg(
  'chime',
  'Дзвін вітру',
  'Зазирніть за лівий край монастирської огорожі. Там є ще один, зовсім маленький дзвін.',
  'Сріблястий дзвіночок з малиновою стрічкою. В Японії такі фуріни вішають біля вікон улітку.',
  '<path d="M15 36Q15 10 32 10T49 36ZM32 36V55" stroke="#7af1ff"/><path d="M30 45H35V57H30Z" fill="#f8766e"/>',
  ({ lathe, base, board }) => {
    lathe(
      base,
      [
        [0.34, 0],
        [0.342, 0.108],
        [0.21, 0.41],
        [0.086, 0.48],
        [0, 0.48],
      ],
      cyan,
      18,
    )
    board(0, -0.185, 0, 0.034, 0.47, 0.034, gold)
    board(0, -0.45, 0, 0.185, 0.36, 0.048, red)
  },
)
export const mask = egg(
  'mask',
  'Маска з ложі',
  'У правій бічній лоджії хтось залишив маску після вистави.',
  'Можливо, Привид Опери теж має абонемент у львівський партер.',
  '<path d="M12 14Q32 5 52 14L46 42 32 54 18 42Z" fill="#fff1cf"/><path stroke="#1a363f" d="M19 22 27 25M37 25 45 22M26 38Q32 34 38 38"/>',
  ({ orb, board }) => {
    orb(0, 0.03, 0, 0.46, 0.58, 0.235, ivory)
    for (const s of sides) orb(0.181 * s, 0.13, 0.218, 0.122, 0.065, 0.039, iron)
    board(0, -0.203, 0.216, 0.224, 0.048, 0.036, iron)
  },
)
export const mana = egg(
  'elixir',
  'Еліксир бадьорості',
  'Пошукайте на тильному боці ратуші, біля ліхтаря.',
  'Синє зілля мани для довгих прогулянок. У Львові воно чомусь пахне кавою.',
  '<path d="M25 10H39V26L51 43Q56 54 41 54H23Q8 54 13 43L25 26Z"/><path stroke="#5de5ff" stroke-width="10" d="M22 45H42M27 36H37"/>',
  ({ orb, board, base, lathe }) => {
    orb(0, -0.17, 0, 0.37, 0.39, 0.37, cyan)
    lathe(
      base,
      [
        [0.2, 0.05],
        [0.12, 0.31],
        [0.18, 0.33],
        [0.18, 0.42],
        [0, 0.42],
      ],
      gold,
      14,
    )
    board(0, 0.47, 0, 0.25, 0.18, 0.25, oak)
  },
)
export const key = egg(
  'key',
  'Мідний ключ',
  'За куполом, біля задньої стіни, видно золоте коло.',
  'Ключ у дусі The Legend of Zelda. Цікаво, які двері ним можна відчинити?',
  '<circle cx="23" cy="22" r="12" stroke="#ffce5e"/><path d="M30 30 52 52M47 47 54 40M39 39 45 33" stroke="#ffce5e"/>',
  ({ tube, p, board }) => {
    tube(
      Array.from({ length: 19 }, (_, i) =>
        p(0.29 * cos((i * PI) / 9), 0.255 + 0.29 * sin((i * PI) / 9), 0),
      ),
      0.073,
      gold,
    )
    board(0, -0.32, 0, 0.134, 0.63, 0.12, gold)
    for (const y of [-0.39, -0.576]) board(0.112, y, 0, 0.27, 0.086, 0.12, gold)
  },
)
export const boat = egg(
  'sail',
  'Червоні вітрила',
  'Обійдіть театр до закругленого фасаду зліва. Корабель пришвартувався біля сходів.',
  'Крихітний вітрильник вирушає з Одеси шукати скарби Великого морського шляху з One Piece.',
  '<path d="M7 38H57L48 49H16Z"/><path d="M30 10 13 33H30ZM36 18 50 33H36Z" fill="#ff644b" stroke="#ff644b"/>',
  ({ board, triangle, p }) => {
    board(0, -0.29, 0, 1.14, 0.245, 0.39, walnut)
    board(0, 0.21, 0, 0.052, 0.82, 0.05, gold)
    for (const s of sides)
      triangle(
        p(0.037 * s, 0.56, 0),
        p(0.52 * s, -0.1, 0),
        p(0.037 * s, -0.1, 0),
        s === 1 ? red : ivory,
      )
  },
)
export const board = egg(
  'wheels',
  'Чотири колеса',
  'Не дивіться на вершину. На нижніх сходах хтось залишив дошку.',
  'Відсилання до Tony Hawk’s Pro Skater. Ці сходи краще проїхати лише у грі.',
  '<path d="M5 29 13 35H51L59 29" stroke="#69deb3" stroke-width="5"/><circle cx="17" cy="43" r="4"/><circle cx="47" cy="43" r="4"/>',
  ({ board, orb, beam, p }) => {
    board(0, 0, 0, 1.45, 0.1, 0.49, mint)
    for (const s of sides) {
      beam(p(0.7 * s, 0, 0), p(0.96 * s, 0.155, 0), 0.48, 0.1, mint)
      for (const t of sides) orb(0.52 * s, -0.147, t * 0.22, 0.118, 0.123, 0.069, red)
    }
  },
)
export const chest = egg(
  'loot',
  'Скриня з бухти',
  'У тіні бічної колонади стоїть невеличкий скарб.',
  'Скриня з морської пригоди в дусі Sea of Thieves. Золото залишили на березі, щоб не обтяжувати човен.',
  '<rect x="9" y="16" width="46" height="34" rx="6" stroke="#ffca59"/><path d="M10 30H54M18 18V48M46 18V48M32 30V37" stroke="#ffca59"/>',
  ({ board, orb }) => {
    board(0, -0.086, 0, 1.15, 0.61, 0.69, oak)
    orb(0, 0.2, 0, 0.576, 0.24, 0.342, walnut)
    for (const s of sides) board(s * 0.385, 0, 0, 0.088, 0.79, 0.701, gold)
    board(0, 0.084, 0, 1.19, 0.089, 0.714, gold)
    board(0, -0.02, 0.378, 0.184, 0.19, 0.058, amber)
  },
)
