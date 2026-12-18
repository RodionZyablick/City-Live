async page=>{
  page.setDefaultTimeout(9500)
  const errors=[]
  page.on('pageerror',error=>errors.push(error.message))
  const click=s=>page.locator(s).first().click()
  const shot=async n=>{await page.waitForTimeout(510);await page.screenshot({path:n+'.jpg',quality:91})}
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.setViewportSize({width:390,height:844})
  await click('#night')
  await shot('hero-blue')
  await page.goto(new URL('#lviv/hall/night',page.url()).href)
  await page.locator('.night #cityText h2',{hasText:'ратуша'}).waitFor()
  await click('#menu')
  await page.evaluate(()=>Object.defineProperty(navigator,'clipboard',{value:undefined,configurable:true}))
  await click('[data-share]')
  if(!await page.locator('#article input').inputValue().then(v=>v.endsWith('#lviv/hall/night')))throw Error('Incorrect share link')
  await click('#close')
  await page.goto(new URL('#poltava/altanka/night',page.url()).href)
  await page.locator('.night.onModel #caption h2',{hasText:'Біла альтанка'}).waitFor()
  await page.setViewportSize({width:1360,height:820})
  await shot('night-scene')
  await page.addInitScript(()=>{
    const native=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(name,...args){return name==='webgl2'?null:native.call(this,name,...args)}
  })
  await page.goto(new URL('?fallback#kyiv/map/day',page.url()).href)
  await page.locator('#cityPins button').first().waitFor()
  if(await page.locator('#dimension').isVisible())throw Error('3D should hide without WebGL')
  await click('#cityPins [data-stop="1"]')
  await page.locator('#cityText h2',{hasText:'Софія'}).waitFor()
  await page.goto(new URL('#poltava/estate/night',page.url()).href)
  await page.locator('.night.onModel #caption h2',{hasText:'Садиба'}).waitFor()
  await shot('canvas-night')
  if(errors.length)throw Error(errors.join('\n'))
  return 'Direct links, fallback sharing, night and Canvas-only maps passed'
}
