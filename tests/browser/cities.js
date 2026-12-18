async page=>{
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.setDefaultTimeout(10000)
 await page.emulateMedia({reducedMotion:'reduce'})
 const click=s=>page.locator(s).first().click()
 const shot=async name=>{await page.waitForTimeout(480);await page.screenshot({path:name+'.jpg',quality:91})}
 await page.setViewportSize({width:390,height:844})
 await click('#hero .cta')
 await click('#next')
 await click('#exploreEstate')
 await click('#location')
 await shot('picker')
 await page.keyboard.press('Escape')
 for(const [city,width,height] of [['kyiv',390,844],['lviv',1360,820],['odesa',320,568]]){
  await page.setViewportSize({width,height})
  await click('#location')
  await click('[data-city='+city+']')
  for(let i=0;i<3;i++){
   await page.locator('#postcard img').evaluate(e=>e.decode())
   await click('#cityStory')
   await page.locator('#article figure a').first().waitFor()
   await click('#close')
   if(i===1)await shot(city+'-photo')
   await click('#cityNext')
  }
  await page.locator('#cityPlay').waitFor()
  await shot(city+'-map')
  if(await page.locator('#cityPins button').evaluateAll(items=>{
    const tools=document.querySelector('.planTools').getBoundingClientRect()
    return items.some(item=>[item,item.querySelector('span')].some(el=>{
      const box=el.getBoundingClientRect()
      return box.width&&box.right>tools.left&&box.bottom>tools.top&&box.top<tools.bottom
    }))
  }))throw Error('Map controls cover a place in '+city)
  await click('#cityPlay')
  await page.waitForTimeout(500)
  await click('#cityPlay')
  if(!await page.locator('#cityText small').textContent().then(t=>t.includes('/')))throw Error('Missing animation')
  await click('#dimension')
  await page.locator('#dimension[aria-pressed=true]').waitFor()
  const start=await page.locator('#cityTrack path').first().getAttribute('d')
  await click('[data-scale="1"]')
  await shot(city+'-volume')
  if(start===await page.locator('#cityTrack path').first().getAttribute('d'))throw Error('Route did not follow zoom')
  await click('[data-scale="0"]')
  await click('#night')
  await shot(city+'-blue')
  await click('#night')
  await click('#dimension')
  await click('#cityPins [data-stop="0"]')
  await click('#menu')
  await click('#article [data-stop="2"]')
  await click('#toMap')
  await click('#cityPins [data-stop="1"]')
 }
 await click('#location')
 await click('[data-city=poltava]')
 await page.locator('#caption h2',{hasText:'Садиба'}).waitFor()
 if(errors.length)throw Error(errors.join('\n'))
 return 'Three city tours, all nine photo credits, walking routes, 3D, night, return to Poltava'
}
