async page=>{
 const errors=[],requests=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(/shader|GL_INVALID|INVALID_OPERATION|WebGL warning|compile|gl_error|texture|ERROR: 0:|DOMException/i.test(m.text()))errors.push(m.text())})
 page.on('request',r=>{if(r.url().includes('/media/materials/'))requests.push(r.url())})
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.setViewportSize({width:480,height:780})
 const inspect=()=>{
  const gl=document.querySelector('#model').getContext('webgl2')
  if(!gl)return -1
  const program=gl.getParameter(gl.CURRENT_PROGRAM)
  if(!program)return 0
  const loaded=gl.getUniform(program,gl.getUniformLocation(program,'loaded'))
  if(gl.getError()!==gl.NO_ERROR)throw Error('Failed to draw scanned material')
  return loaded
 }
 for(const [path,id,detail] of [
 ['kyiv/golden/day','gate',0],['kyiv/michael/sunset','gold',1],['lviv/opera/night','opera',1],['odesa/odesa/day','stone',0],['poltava/altanka/day','gazebo'],['poltava/estate/sunset','estate'],['poltava/krychevsky/day','museum'],['odesa/stairs/sunset','stairs'],['poltava/halushka/day'],['poltava/glory/night'],['odesa/palace/day'],['kyiv/sophia/night'],['lviv/hall/day'],['lviv/dominican/sunset']
 ]){
  await page.goto(new URL('#'+path,page.url()).href)
  await page.locator('#tools:visible').waitFor({timeout:6500})
  await page.waitForTimeout(id?730:420)
  if(id==='gate')await page.waitForFunction(inspect,undefined,{timeout:6500})
  const loaded=await page.evaluate(inspect)
  if(loaded!==255)throw Error(path+' missing layers '+loaded+' '+errors.join(' '))
  const shot=async name=>page.screenshot({path:'textures-'+name+'.jpg',quality:96})
  if(id)await shot(id)
  if(detail!==undefined){
   await page.locator('#cityPoints .spot:visible').nth(detail).click()
   await page.waitForTimeout(410)
   await shot(id+'-near')
  }
 }
 if(requests.length!==8)errors.push('Expected just eight scan files, got '+requests.length)
 if(errors.length)throw Error(errors.join(' | '))
 return 'All fourteen models share eight scanned materials without WebGL errors'
}
