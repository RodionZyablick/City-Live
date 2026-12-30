async page=>{
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(12000)
  await page.emulateMedia({reducedMotion:'reduce'})
  const click=s=>page.locator(s).first().click()
  const snap=async name=>{await page.waitForTimeout(380);await page.screenshot({path:name+'.jpg',quality:92})}
  // Phones hide the step counter over the map, so only its value is checked.
  const step=async n=>page.locator('.progress b',{hasText:String(n).padStart(2,'0')}).waitFor({state:'attached'})
  await page.setViewportSize({width:1360,height:820})
  await click('#toMap')
  await click('.pin[aria-label^="04"]')
  await click('dialog [data-to="2"]')
  await step(8)
  await snap('sign')
  await click('#prev')
  await step(7)
  await snap('sign-photo')
  await click('#prev')
  await step(6)
  await click('#light')
  await snap('house-night')
  await click('#next')
  await step(7)
  await click('#exploreEstate')
  await step(8)
  await snap('sign-night')
  await click('#light')
  await page.setViewportSize({width:390,height:844})
  await snap('sign-mobile')
  for(let i=1;i<=3;i++){
    await click('.spot:nth-child('+i+')')
    await page.locator('#article figure img').evaluate(img=>img.decode())
    await snap('sign-detail-'+i)
    await click('#close')
  }
  for(const n of [9,10,11,12,13]){
    await click('#next')
    await step(n)
    if(n<13 && await page.locator('#map').isVisible())throw Error('Early map')
  }
  await click('#next')
  await step(12)
  await click('#menu')
  await click('#article [data-to="0.69"]')
  await step(4)
  await snap('altanka-phone')
  await click('#menu')
  await click('#article [data-to="2"]')
  await page.setViewportSize({width:320,height:568})
  await snap('sign-320')
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(name,...args){return name==='webgl2'?null:get.call(this,name,...args)}
  })
  await page.reload()
  await click('#menu')
  await click('#article [data-to="2"]')
  await step(8)
  await snap('sign-canvas')
  if(errors.length)throw Error(errors.join('\n'))
  return '13 stages, monument details, reverse and Canvas passed'
}
