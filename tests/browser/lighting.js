async page=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(/shader|GL_INVALID|INVALID_OPERATION|WebGL warning/i.test(m.text()))errors.push(m.text())})
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.setViewportSize({width:1180,height:700})
 await page.addInitScript(()=>{
   const proto=WebGL2RenderingContext.prototype
   const draw=proto.drawElements
   const link=proto.linkProgram
   const upload=proto.texImage3D
   window.stats={programs:0,covered:0,depthPasses:0,volumes:0}
   proto.texImage3D=function(...args){
     if(this.canvas.id==='model' && args[0]===this.TEXTURE_3D && args[3]>64)
       window.stats.volumes++
     return upload.apply(this,args)
   }
   proto.linkProgram=function(...args){
    if(this.canvas.id==='model')window.stats.programs++
    return link.apply(this,args)
   }
   proto.drawElements=function(...args){
     draw.apply(this,args)
     if(this.canvas.id!=='model')return
     if(this.getParameter(this.FRAMEBUFFER_BINDING)){
       window.stats.depthPasses++
       return
     }
     const rect=document.querySelector('#cityDots').getBoundingClientRect()
     const d=this.canvas.width/innerWidth
     const width=Math.round(rect.width*d)
     if(!width)return
     const row=new Uint8Array(width*4)
     this.readPixels(Math.floor(rect.left*d),Math.floor((innerHeight-rect.y-rect.height/2)*d),width,1,this.RGBA,this.UNSIGNED_BYTE,row)
     window.stats.covered=row.filter((a,i)=>i%4===3&&a>128).length
   }
 })
 await page.goto(new URL('?lighting#kyiv/sophia/day',page.url()).href)
 for(const path of ['kyiv/sophia/day','odesa/odesa/sunset','lviv/opera/night']){
   await page.goto(new URL('#'+path,page.url()).href)
   await page.locator('#cityPoints .spot:visible').first().waitFor()
   // The scene program is built in the background while the photograph is shown.
   await page.locator('#stage:not(.building)').waitFor()
   await page.waitForTimeout(420)
   const result=await page.evaluate(()=>{
     const gl=document.querySelector('#model').getContext('webgl2')
     const program=gl.getParameter(gl.CURRENT_PROGRAM)
     const value=name=>gl.getUniform(program,gl.getUniformLocation(program,name))
     const unit=gl.getParameter(gl.ACTIVE_TEXTURE)
     gl.activeTexture(gl.TEXTURE0+value('sunlight'))
     const map=gl.getParameter(gl.TEXTURE_BINDING_2D)
     gl.activeTexture(gl.TEXTURE0+value('blockers'))
     const shared=map && map===gl.getParameter(gl.TEXTURE_BINDING_2D)
     gl.activeTexture(gl.TEXTURE0+value('structure'))
     const volume=!!gl.getParameter(gl.TEXTURE_BINDING_3D)
     gl.activeTexture(unit)
     return {...window.stats,shared,volume,extent:value('bounds')[3],glError:gl.getError()}
   })
   if(!result.shared||!result.volume||result.extent<=0||result.glError)
     errors.push(path+' shadow setup failed '+JSON.stringify(result))
   if(result.covered)errors.push(path+' behind navigation: '+result.covered+' pixels')
   if(result.programs!==1)errors.push('Expected one city program, got '+result.programs)
 }
 const before=await page.evaluate(()=>({...window.stats}))
 await page.mouse.move(682,334)
 await page.mouse.down()
 await page.mouse.move(775,380,{steps:5})
 await page.mouse.up()
 await page.waitForTimeout(300)
 const after=await page.evaluate(()=>({...window.stats}))
 if(!before.volumes||!before.depthPasses||before.volumes!==after.volumes||before.depthPasses!==after.depthPasses)
   errors.push('Expected the orbit to reuse both shadow maps '+JSON.stringify({before,after}))
 if(errors.length)throw Error(errors.join(' | '))
 return 'PASS One city program, unobstructed navigation and cached shadows during orbit'
}
