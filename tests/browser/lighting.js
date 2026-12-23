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
   window.stats={programs:0,covered:0}
   proto.linkProgram=function(...args){
    if(this.canvas.id==='model')window.stats.programs++
    return link.apply(this,args)
   }
   proto.drawElements=function(...args){
     draw.apply(this,args)
     if(this.canvas.id!=='model'||this.getParameter(this.FRAMEBUFFER_BINDING))return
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
   await page.waitForTimeout(420)
   const result=await page.evaluate(()=>({...window.stats}))
   if(result.covered)errors.push(path+' behind navigation: '+result.covered+' pixels')
   if(result.programs!==1)errors.push('Expected one city program, got '+result.programs)
 }
 if(errors.length)throw Error(errors.join(' | '))
 return 'One WebGL program across cities and no model under the navigation'
}
