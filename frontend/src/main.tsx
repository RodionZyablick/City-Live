import { useLayoutEffect, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import markup from './scene.html?raw'
import { mount } from './view.js'
import city from '../../content/poltava/city.json'
import guide from '../../content/poltava/places.json'
import details from '../../content/poltava/detail-photos.json'
import '@fontsource-variable/lora'
import '@fontsource-variable/manrope'
import '@fontsource-variable/inter'
import './style.css'

const media = Object.fromEntries(
  [
    ...Object.values(city.photos).map((photo) => photo.file),
    ...city.locations.map((place) => place.thumbnail),
    ...[...guide.places, ...guide.trips].flatMap((item) => [
      item.photo.local,
      item.photo.thumbnail,
    ]),
    'lilacs-1080.webp',
    'lilacs-1920.webp',
    'yard-960.webp',
    ...Object.values(details).map((photo) => photo.local),
  ].map((file) => [file, import.meta.env.BASE_URL + 'media/poltava/images/' + file]),
)

function Journey() {
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const host = root.current!
    host.innerHTML = markup
    return mount(host, city, media)
  }, [])
  return <div ref={root} />
}
createRoot(document.getElementById('root')!).render(<Journey />)
