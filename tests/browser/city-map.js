// The city map shows every place, filters parks, draws a walk and opens a place card,
// with WebGL and on the canvas fallback, on a phone and a wide screen.
async (page) => {
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(6000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  const report = []
  const button = (name) => page.getByRole('button', { name, exact: true })
  const dialog = page.getByRole('dialog')
  async function check(name, width, height) {
    await page.setViewportSize({ width, height })
    await page.reload()
    await button('Карта').click()
    await page.locator('.pin').first().waitFor()
    const pins = await page.locator('.pin').count()
    if (pins !== 18) throw Error(name + ': expected 18 pins, saw ' + pins)

    await page.locator('#overview').click()
    await page.waitForTimeout(1500)
    const inside = await page.evaluate(() => {
      const box = document.querySelector('#map').getBoundingClientRect()
      return [...document.querySelectorAll('.pin')].filter((pin) => {
        const r = pin.getBoundingClientRect()
        return (
          r.left >= box.left && r.right <= box.right && r.top >= box.top && r.bottom <= box.bottom
        )
      }).length
    })
    if (inside !== 18) throw Error(name + ': whole city shows ' + inside + ' of 18 pins')
    const covered = await page.evaluate(() => {
      const cover = ['#walk', '#mapButtons', '#mapLabel'].map((s) =>
        document.querySelector(s).getBoundingClientRect(),
      )
      return [...document.querySelectorAll('.pin')]
        .filter((pin) => {
          const r = pin.getBoundingClientRect()
          return cover.some(
            (c) => r.right > c.left && r.left < c.right && r.bottom > c.top && r.top < c.bottom,
          )
        })
        .map((pin) => pin.getAttribute('aria-label'))
    })
    if (covered.length) throw Error(name + ': controls cover ' + covered.join(', '))
    await page.screenshot({ path: 'city-' + name + '.jpg', quality: 85 })

    await page.locator('#mapLabel').click()
    await dialog.locator('[data-category="Парки й природа"]').click()
    await dialog.locator('#applyFilter').click()
    await page.waitForTimeout(800)
    const parks = await page.locator('.pin:not([hidden])').count()
    if (parks !== 4) throw Error(name + ': park filter shows ' + parks)
    await page.screenshot({ path: 'parks-' + name + '.jpg', quality: 85 })

    await page.locator('#walk').click()
    await dialog.locator('[data-panel="tours"]').click()
    await dialog.locator('[data-tour="writers"]').click()
    await page.waitForTimeout(1200)
    const line = await page.locator('#route .tour').getAttribute('d')
    if (!line || line.length < 100) throw Error(name + ': the walk line is missing')
    const stops = await page.locator('.pin:not([hidden]):not(.dim)').count()
    if (stops !== 3) throw Error(name + ': the walk shows ' + stops + ' of its 3 stops')
    await page.screenshot({ path: 'tour-' + name + '.jpg', quality: 85 })

    await page.locator('#overview').click()
    await page.waitForTimeout(800)
    await page.getByRole('button', { name: /^17/ }).click()
    await dialog.getByRole('heading', { name: /дендропарк/ }).waitFor()
    await dialog.locator('[data-focus]').click()
    await page.waitForTimeout(800)
    report.push(name + ': ok')
  }
  await check('390', 390, 844)
  await check('1440', 1440, 900)
  await check('655', 655, 657)
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : get.call(this, type, ...args)
    }
  })
  await check('canvas-390', 390, 844)
  if (errors.length) throw Error(errors.join('\n'))
  return report
}
