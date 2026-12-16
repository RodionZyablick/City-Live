async (page) => {
  const button = (name) => page.getByRole('button', { name, exact: true })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(5000)
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.setViewportSize({ width: 1440, height: 900 })
  await button('Почати подорож').click()
  await button('Вісім колон').waitFor()
  await button('Карта').click()
  await page.getByRole('button', { name: /02.*Музей-садиба/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: /Оглянути садибу в 3D/ }).click()
  await page.getByRole('heading', { name: 'Садиба Котляревського' }).waitFor()
  await page.locator('#spots button:visible').first().waitFor()
  await page.screenshot({ path: 'estate-full.png' })
  if (errors.length) throw Error(errors.join('\n'))
}
