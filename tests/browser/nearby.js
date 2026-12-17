async page=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(10000)
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.addInitScript(()=>{
  window.locationCalls=0
  Object.defineProperty(navigator,'geolocation',{value:{
   getCurrentPosition(ok,fail){
    window.locationCalls++
    if(window.locationCalls===1)return fail({code:1})
    const longitude=window.locationCalls===2?31.5:34.54291
    ok({coords:{longitude,latitude:49.59506,accuracy:28}})
   }
  }})
 })
 const click=s=>page.locator(s).first().click()
 const snap=async name=>{await page.waitForTimeout(480);await page.screenshot({path:name+'.jpg',quality:92})}
 for(const width of [390,1360,320]){
  if(width===320)await page.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(type,...args){
     return type==='webgl2'?null:original.call(this,type,...args)
   }
  })
  await page.setViewportSize({width,height:width===320?568:844})
  await page.reload()
  await click('#toMap')
  await page.locator(width===320?'.pin:visible':'#perspective').first().waitFor()
  await click('#nearby')
  await page.locator('#article',{hasText:'ВІД ЦЕНТРУ КАРТИ'}).waitFor()
  await click('#close')
  await click('[data-browse="Університети"]')
  await page.locator('#mapLabel',{hasText:'5 з 27'}).waitFor()
  await snap('uni-'+width)
  await click('#mapLabel')
  await page.fill('#placeSearch','ПУЕТ')
  await click('#results [data-place=puet]')
  if((await page.locator('#article').innerText()).includes('за квитком'))throw Error('Admission label')
  await click('[data-focus=puet]')
  if(await page.evaluate(()=>window.locationCalls))throw Error('Unexpected location access')
  await click('#locate')
  await page.locator('#toast',{hasText:'закрито'}).waitFor()
  await click('#locate')
  await page.locator('#toast',{hasText:'поза межами'}).waitFor()
  await click('#locate')
  await page.locator('#here:visible').waitFor()
  const before=await page.locator('#accuracy').getAttribute('d')
  await click('#zoomIn')
  const after=await page.locator('#accuracy').getAttribute('d')
  if(before===after||!after.endsWith('Z'))throw Error('Accuracy outline did not update')
  await page.waitForTimeout(2200)
  await snap('here-'+width)
  await click('#nearby')
  await page.locator('#article',{hasText:'28 М'}).waitFor()
  if(await page.locator('#article [data-place]').first().getAttribute('data-place')!=='puet')throw Error('Order')
  await click('#close')
  await click('#locate')
  await page.locator('#here').waitFor({state:'hidden'})
  await click('[data-browse="Парки й природа"]')
  await page.locator('#mapLabel',{hasText:'6 з 27'}).waitFor()
 }
 if(errors.length)throw Error(errors.join('\n'))
 return 'Search, nearby, privacy, accuracy and both quick filters passed in WebGL and Canvas'
}
