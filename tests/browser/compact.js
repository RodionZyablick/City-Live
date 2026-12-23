async page=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.setDefaultTimeout(6500)
 await page.emulateMedia({reducedMotion:'reduce'})
 for(const [width,height] of [[320,480],[280,540],[568,320],[375,563],[690,560],[768,1024]]){
  await page.setViewportSize({width,height})
  for(const [name,hash] of [['home','poltava/home/day'],['pol','poltava/altanka/night'],['church','kyiv/michael/night'],['palace','odesa/palace/day'],['map','odesa/map/day'],['hill','poltava/map/night']]){
   await page.goto(new URL('#'+hash,page.url()).href)
   if(name==='map'){
    await page.locator('#cityPlay').waitFor()
    await page.locator('#cityPins button:visible').first().waitFor()
   }
   if(name==='hill')await page.locator('.pin:visible').first().waitFor()
   if(name==='home')await page.locator('#hero .cta').waitFor()
   await page.waitForTimeout(name==='hill'?850:280)
   const issues=await page.evaluate(()=>{
    const visible=el=>el.getClientRects().length&&getComputedStyle(el).visibility==='visible'&&!el.closest('[inert]')
    const check=[...document.querySelectorAll('header button,#tools button,footer button,#caption button,#hero button,#cityBar button,#cityActions button,.planTools button,#mapButtons button,#mapSearch button,#walk,#osm,#cityPlan a')].filter(visible)
    const findings=[]
    for(const [i,el] of check.entries()){
     const r=el.getBoundingClientRect()
     const key=el.id||el.className||el.textContent
     if(r.left<-.5||r.right>innerWidth+.5||r.top<-.5||r.bottom>innerHeight+.5)findings.push(key+' clipped')
     for(const other of check.slice(i+1)){
      const b=other.getBoundingClientRect()
      if(Math.min(b.right,r.right)-Math.max(b.left,r.left)>2&&Math.min(b.bottom,r.bottom)-Math.max(b.top,r.top)>2)findings.push(key+' overlaps '+(other.id||other.textContent))
     }
    }
    for (const pin of document.querySelectorAll('#map .pin,#cityPins button,.spot')){
      if(!visible(pin))continue
      const r=pin.getBoundingClientRect()
      const target=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
      if(!pin.contains(target))findings.push('Blocked '+pin.getAttribute('aria-label')+' by '+(target?.closest('button')?.id || target?.id || target?.tagName))
    }
    if(!document.querySelector('#trip.handheld'))findings.push('scroll enabled')
    return findings
   })
   if(issues.length)errors.push(width+' '+name+' '+issues.join(', '))
   if(width!==375)await page.screenshot({path:'compact-'+width+name+'.jpg',quality:89})
  }
 }
 if(errors.length)throw Error(errors.join('\n'))
 return 'Compact layouts pass at all six sizes'
}
