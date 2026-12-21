// Traverse the same native scroll container a touchpad or touch gesture moves.
async page=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error'||/shader|compile|texture/i.test(m.text())&&m.type()==='warning')errors.push(m.text())})
 page.setDefaultTimeout(12000)
 await page.emulateMedia({reducedMotion:'reduce'})
 const click=sel=>page.locator(sel).first().click()
 const snap=async name=>{await page.waitForTimeout(380);await page.screenshot({path:name+'.jpg',quality:94})}
 const stops=[0,.29,.51,.69,1.18,1.5,1.68,2,2.18,2.5,2.68,3,3.28]
 async function scroll(i){
   await page.locator('#trip').evaluate((el,t)=>el.scrollTop=t/3.28*(el.scrollHeight-el.clientHeight),stops[i])
   await page.locator('.progress b',{hasText:String(i+1).padStart(2,'0')}).waitFor()
   if(await page.locator('#map').isVisible()!==(i===12))throw Error('Map at step '+(i+1))
 }
 // Wait for ResizeObserver to finish restoring the current stop before scrolling.
 async function resize(width,height){
   await page.setViewportSize({width,height})
   await page.waitForFunction(()=>{
     const canvas=document.querySelector('#model')
     return canvas&&Math.abs(canvas.width/canvas.height-innerWidth/innerHeight)<.005
   })
 }
 await resize(1360,820)
 for(let i=0;i<stops.length;i++){
   await scroll(i)
   if([4,6,8,10].includes(i)){
     const image=page.locator(['#facade','#monument','#museumPhoto','#gloryPhoto'][i/2-2])
     await image.evaluate(img=>img.decode())
     await image.waitFor()
   }
   if([3,5,7,9,11].includes(i)){
     await page.locator('#stage canvas').waitFor()
     if(!await page.locator('#model').evaluate(el=>!!el.getContext('webgl2')))throw Error('WebGL fallback at '+i)
     await snap('stage-'+(i+1))
     const count=await page.locator('.spot:visible').count()
     if(count<3)throw Error('Missing spots '+(i+1))
     for(let n=1;n<=count;n++){
       await click('.spot:nth-child('+n+')')
       await page.locator('#article figure img').first().evaluate(img=>img.decode())
       if(n===1)await snap('detail-'+(i+1))
       await click('#close')
     }
   }
 }
 await page.locator('#perspective').waitFor()
 const before=await page.locator('#route .trail').getAttribute('d')
 await page.mouse.move(660,410)
 await page.mouse.wheel(0,160)
 await page.waitForTimeout(850)
 if(before===await page.locator('#route .trail').getAttribute('d'))throw Error('Wheel did not zoom the map')
 for(let i=12;i>=0;i--)await scroll(i)
 await page.addInitScript(()=>{
   const original=HTMLCanvasElement.prototype.getContext
   HTMLCanvasElement.prototype.getContext=function(type,...args){return type==='webgl2'?null:original.call(this,type,...args)}
 })
 await page.reload()
 await resize(390,844)
 for(const i of [3,5,7,9,11]){
   await scroll(i)
   await snap('flat-stage-'+(i+1))
   if(!await page.locator('#model').evaluate(el=>el.getContext('2d').getImageData(el.width/2,el.height/2,1,1).data[3]>0))throw Error('Empty canvas at '+(i+1))
 }
 if(errors.length)throw Error(errors.join('\n'))
 return 'Forward and reverse scroll, detail photographs, wheel zoom, all five Canvas models'
}
