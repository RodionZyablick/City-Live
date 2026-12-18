async page=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error'||/shader|ERROR: 0:/.test(m.text()))errors.push(m.text().slice(0,300))})
  page.setDefaultTimeout(6500)
  await page.emulateMedia({reducedMotion:'reduce'})
  const click=s=>page.locator(s).first().click()
  const shot=async n=>{await page.waitForTimeout(250);await page.screenshot({path:n+'.jpg',quality:90})}
  const found=new Set()
  for(const [i,id] of ['kyiv','lviv','odesa'].entries()){
    const [width,height]=[[390,844],[1280,800],[320,568]][i]
    await page.setViewportSize({width,height})
    await click('#location')
    await click('[data-city='+id+']')
    await click('#night')
    for(let j=0;j<3;j++){
      const key=id+j
      await page.locator('#trip.cityModel #model').waitFor()
      await click('#cityPhoto')
      await page.locator('#trip:not(.cityModel) #postcard img').waitFor()
      await click('#cityPhoto')
      await click('#cityPoints .spot:visible')
      await page.locator('#cityDetail p').waitFor()
      await shot('detail-'+key)
      await click('#cityDetail button')
      await click('#cityFinds')
      await click('[data-clue="'+j+'"]')
      await click('[data-help="'+j+'"]')
      await page.locator('#treasure.guided').waitFor()
      await shot('find-'+key)
      found.add(await page.locator('#treasure').getAttribute('data-item'))
      await click('#treasure')
      await page.locator('#article .reward svg').waitFor()
      await click('#close')
      await click('#reset')
      await click('#cityNext')
    }
    await page.locator('#cityPlan').waitFor()
    await click('#cityPrev')
    await click('#cityFinds')
    await page.locator('#article .tag',{hasText:'3 з 3'}).waitFor()
    await shot('book-'+id)
    await click('#close')
    await click('#night')
  }
  await page.reload()
  await click('#location')
  await click('[data-city=kyiv]')
  await page.locator('#cityFinds span',{hasText:'3/3'}).waitFor()
  if(errors.length||found.size!==9)throw Error(JSON.stringify([errors,[...found]]))
  return 'Nine models with focus, photos, night, separate saved collections and route maps'
}
