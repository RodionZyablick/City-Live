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
    await page.goto(new URL('?preview=' + name, page.url()).href)
    await button('Карта').click()
    await page.locator('.pin:visible, .cluster:visible').first().waitFor()
    const pins = await page.locator('.pin').count()
    if (pins !== 27) throw Error(name + ': expected 27 pins, saw ' + pins)

    await page.locator('#overview').click()
    await page.waitForTimeout(1500)
    async function checkVisible(expected) {
      const problems = await page.evaluate((total) => {
        const shown = [...document.querySelectorAll('.pin:not([hidden]), .cluster:not([hidden])')]
        const boxes = shown.map((el) => el.getBoundingClientRect())
        const cover = ['#walk', '#mapButtons', '#mapLabel'].map((s) =>
          document.querySelector(s).getBoundingClientRect(),
        )
        const problems = []
        boxes.forEach((b, i) => {
          if (b.left < 0 || b.top < 0 || b.right > innerWidth || b.bottom > innerHeight)
            problems.push('off screen')
          if (cover.some((c) => b.right > c.left && b.left < c.right && b.bottom > c.top && b.top < c.bottom))
            problems.push('under controls')
          if (boxes.slice(i + 1).some((c) => Math.hypot(
            b.x + b.width / 2 - c.x - c.width / 2,
            b.y + b.height / 2 - c.y - c.height / 2,
          ) < (b.width + c.width) / 2 + 2)) problems.push('overlapping markers')
        })
        const ids = shown.flatMap((el) => el.dataset.members?.split(',') ?? [el.getAttribute('aria-label')])
        if (new Set(ids).size !== total || ids.length !== total) problems.push('lost or duplicated places: ' + ids)
        return problems
      }, expected)
      if (problems.length) throw Error(name + ': ' + problems.join(', '))
    }
    await checkVisible(27)
    const group = page.locator('.cluster:visible').first()
    const ids = (await group.getAttribute('data-members')).split(',')
    await group.click()
    if (await dialog.locator('[data-place]').count() !== ids.length) throw Error('group is incomplete')
    await dialog.locator('[data-zoom-group]').click()
    await page.locator('#overview').click()
    await page.screenshot({ path: 'city-' + name + '.jpg', quality: 85 })

    await page.locator('#mapLabel').click()
    await dialog.locator('[data-category="Парки й природа"]').click()
    await dialog.locator('#applyFilter').click()
    await page.waitForTimeout(800)
    await checkVisible(6)
    await page.screenshot({ path: 'parks-' + name + '.jpg', quality: 85 })

    await page.locator('#walk').click()
    await dialog.locator('[data-tour="writers"]').click()
    await page.waitForTimeout(1200)
    const line = await page.locator('#route .tour').getAttribute('d')
    if (!line || line.length < 100) throw Error(name + ': the walk line is missing')
    await checkVisible(3)
    if (!(await page.locator('#walk strong').textContent()).includes('Літературна'))
      throw Error(name + ': stale route card')
    await page.locator('#walk').click()
    await dialog.locator('[data-place="estate"]').waitFor()
    await dialog.locator('#close').click()
    await page.screenshot({ path: 'tour-' + name + '.jpg', quality: 85 })

    await page.locator('#overview').click()
    await page.waitForTimeout(800)
    await checkVisible(27)
    const park = page.getByRole('button', { name: /^17/ })
    if (await park.isVisible()) await park.click()
    else {
      await page.locator('.cluster:visible').filter({hasText:/./}).evaluateAll((els) => {
        els.find((el) => el.dataset.members.split(',').includes('16')).click()
      })
      await dialog.getByRole('button', {name:/дендропарк/}).click()
    }
    await dialog.getByRole('heading', { name: /дендропарк/ }).waitFor()
    await dialog.locator('[data-focus]').click()
    await page.waitForTimeout(800)
    report.push(name + ': ok')
  }
  await check('390', 390, 844)
  await check('1440', 1440, 900)
  await check('320', 320, 568)
  await check('655', 655, 657)
  await check('landscape', 844, 390)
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
