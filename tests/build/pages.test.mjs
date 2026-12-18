import assert from 'node:assert/strict'
import { readFileSync, statSync } from 'node:fs'
import { test } from 'node:test'

const dist = new URL('../../frontend/dist/', import.meta.url)
const site = new URL('https://rodionzyablick.github.io/City-Live/')

test('the production entry and its styles load under the Pages project path', () => {
  function checkAsset(path, base) {
    const url = new URL(path, base)
    assert.ok(url.href.startsWith(site.href), `Asset outside the project: ${url.href}`)
    const file = new URL(url.pathname.slice(site.pathname.length), dist)
    assert.ok(statSync(file).isFile(), path)
    return file
  }

  const html = readFileSync(new URL('index.html', dist), 'utf8')
  const assets = Array.from(html.matchAll(/(?:src|href)="([^"]+)"/g), (match) => match[1])
  assert.ok(assets.some((path) => path.endsWith('.js')))
  assert.ok(assets.some((path) => path.endsWith('.css')))
  for (const path of assets) {
    if (path.startsWith('data:')) continue
    const file = checkAsset(path, site)
    if (!path.endsWith('.css')) continue
    const css = readFileSync(file, 'utf8')
    for (const [, font] of css.matchAll(/url\(["']?([^)"']+\.woff2)["']?\)/g)) {
      checkAsset(font, new URL(path, site))
    }
  }
})
