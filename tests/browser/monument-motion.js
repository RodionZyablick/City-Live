async page=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'||/INVALID_|shader|GL_ERROR/.test(m.text()))errors.push(m.text().slice(0,300))})
 page.setDefaultTimeout(6500)
 const click=s=>page.locator(s).first().click()
 const wait=t=>page.waitForTimeout(t)
 const shot=name=>page.screenshot({path:name+'.jpg',quality:92})
 await page.setViewportSize({width:1360,height:820})
 await page.emulateMedia({reducedMotion:'no-preference'})
 await page.goto(new URL('?motion#kyiv/golden/day',page.url()).href)
 await page.locator('#cityPoints button').first().waitFor()
 await wait(2300)
 await shot('gate-motion')
 await click('#citySpin')
 await wait(410)
 await page.mouse.move(751,524)
 await page.mouse.down()
 await page.mouse.move(610,563,{steps:6})
 await page.mouse.up()
 await page.locator('#citySpin[aria-pressed=false]').waitFor()
 await click('#reset')
 await wait(780)
 await click('#cityNext')
 await click('#night')
 await wait(1820)
 await shot('sofia-city')
 await page.goto(new URL('#lviv/hall/night',page.url()).href)
 await wait(1500)
 await click('#cityPoints button')
 await wait(1050)
 await shot('tower-clock')
 await page.keyboard.press('Escape')
 await wait(840)
 await page.setViewportSize({width:720,height:360})
 await shot('wide-lviv')
 await page.setViewportSize({width:375,height:667})
 await shot('phone-lviv')
 await page.goto(new URL('#odesa/odesa/night',page.url()).href)
 await wait(1680)
 await shot('phone-odesa')
 await click('#cityNext')
 await wait(1500)
 await page.locator('#cityPoints button').last().click()
 await wait(1150)
 await shot('port-view')
 await page.addInitScript(()=>{
  const native=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(name,...args){return name==='webgl2'?null:native.call(this,name,...args)}
 })
 await page.emulateMedia({reducedMotion:'reduce'})
 for(const key of ['kyiv/golden','lviv/opera','odesa/stairs']){
  await page.goto(new URL('?canvas#'+key+'/night',page.url()).href)
  await page.locator('#trip.cityModel #cityPoints button').first().waitFor()
  const occupied=await page.locator('#model').evaluate(canvas=>{
   const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data
   let n=0
   for(let i=3;i<data.length;i+=4)if(data[i])n++
   return n
  })
  if(occupied<5000)throw Error('Empty software model '+key)
 }
 if(errors.length)throw Error(errors.join('\n'))
 return 'Camera, clock, spin cancellation, night, landscape, mobile and Canvas-only city models'
}
