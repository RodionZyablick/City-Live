import { readFileSync, writeFileSync } from 'node:fs'
import { build } from 'vite'
import { scans } from '../frontend/src/materials.js'

const read = (file) => readFileSync(file, 'utf8')
function dataUri(file, type) {
  return 'data:' + type + ';base64,' + readFileSync(file).toString('base64')
}

const city = JSON.parse(read('content/poltava/city.json'))
const guide = JSON.parse(read('content/poltava/places.json'))
const details = JSON.parse(read('content/poltava/detail-photos.json'))
const media = {}
for (const scan of scans)
  media[scan] = dataUri('frontend/public/media/materials/' + scan + '.webp', 'image/webp')
// City guide photos travel as small previews only: the large ones would add about 5 MB.
for (const file of [
  ...Object.values(city.photos).map((photo) => photo.file),
  ...city.locations.map((place) => place.thumbnail),
  ...[...guide.places, ...guide.trips].map((item) => item.photo.thumbnail),
  ...guide.places.filter((p) => p.details).map((p) => p.photo.local),
  ...Object.values(details).map((photo) => photo.local),
]) {
  media[file] = dataUri('frontend/public/media/poltava/images/' + file, 'image/webp')
}

for (const city of JSON.parse(read('content/cities/guide.json')))
  for (const place of city.stops)
    for (const key of [place.photo.local, place.photo.thumbnail])
      media[key] = dataUri('frontend/public/media/cities/' + key, 'image/webp')

function embedFont(family) {
  const directory = 'node_modules/@fontsource-variable/' + family + '/'
  const faces = read(directory + 'index.css').match(/@font-face\s*{[^}]+}/g)
  return faces
    .filter((face) => /-(latin|cyrillic)-wght-normal/.test(face))
    .map((face) =>
      face.replace(
        /url\(\.\/([^)]+)\)/,
        (_, file) => 'url(' + dataUri(directory + file, 'font/woff2') + ')',
      ),
    )
    .join('\n')
}

// Bundle the same scene module as the Vite app, including its imports.
const result = await build({
  configFile: false,
  publicDir: false,
  build: {
    write: false,
    lib: { entry: 'frontend/src/view.js', name: 'CityLive', formats: ['iife'] },
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
})
const script = result[0].output.find((item) => item.type === 'chunk').code
const fonts = ['lora', 'manrope', 'inter'].map(embedFont).join('\n')
const notices = read('frontend/public/THIRD-PARTY-NOTICES.txt').replaceAll('-->', '--&gt;')
const html = `<!doctype html>
<html lang="uk">
<head>
<!--
${notices}
-->
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>CityLive — Полтава</title>
<style>${fonts}\n${read('frontend/src/style.css')}\n${read('frontend/src/mobile.css')}\n${read('frontend/src/cities.css')}\n${read('frontend/src/night.css')}</style>
</head>
<body>
${read('frontend/src/scene.html')}
<script>
${script}
CityLive.mount(document,${JSON.stringify(city)},${JSON.stringify(media)})
</script>
</body>
</html>`
writeFileSync('index.html', html)
console.log('index.html', Buffer.byteLength(html), 'bytes')
