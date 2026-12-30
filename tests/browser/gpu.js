// Sum allocations in the model context across a fixed tour, including
// buffers released between stops. This does not measure peak graphics memory.
async page=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(/error|shader|uniform|texture|WebGL Warning|GL_INVALID/i.test(m.text()))errors.push(m.text().slice(0,160))})
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.setViewportSize({width:390,height:844})
 await page.addInitScript(()=>{
   const proto=WebGL2RenderingContext.prototype
   window.meters={buffers:0,programs:0,sub:0}
   for(const key of ['bufferData','linkProgram','bufferSubData']){
     const call=proto[key]
     proto[key]=function(...args){
       if(this.canvas.id==='model'){
         if(key==='bufferData')window.meters.buffers+=args[1].byteLength||args[1]
         if(key==='linkProgram')window.meters.programs++
         if(key==='bufferSubData')window.meters.sub+=args[2].byteLength
       }
       return call.apply(this,args)
     }
   }
 })
 await page.reload({waitUntil:'domcontentloaded'})
 const results=[]
 for(const [id,path,width=390,height=844] of [
   ['pol','poltava/altanka/sunset'],['polnight','poltava/altanka/night',320,568],
   ['kyiv','kyiv/michael/sunset'],['lviv','lviv/opera/night'],['odesa','odesa/palace/day',360,640],
   ['opera','odesa/odesa/sunset',1280,760],['sophia','kyiv/sophia/day',1180,700]
 ]){
   await page.setViewportSize({width,height})
   await page.goto(new URL('#'+path,page.url()).href)
   await page.locator('#tools:visible').waitFor()
   await page.waitForTimeout(590)
   await page.screenshot({path:'panorama-'+id+'.jpg',quality:94})
   results.push([id,await page.evaluate(()=>({...window.meters}))])
 }
 // Rotunda, the estate prepared in advance, and one program for all cities.
 const {buffers,programs}=results.at(-1)[1]
 if(programs!==3||!buffers||buffers>25000000)errors.push('Unexpected model allocations '+JSON.stringify(results))
 if(errors.length)throw Error(errors.join(' | '))
 return results
}
