async (page) => {
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  page.setDefaultTimeout(12000)
  await page.emulateMedia({reducedMotion:'reduce'})
  const click=selector=>page.locator(selector).first().click()
  const shot=async name=>{
    await page.waitForTimeout(700)
    await page.screenshot({path:name+'.jpg',quality:92})
  }
  const check=async (width,height,flat)=>{
    await page.setViewportSize({width,height})
    await page.reload()
    await click('#toMap')
    await page.locator(flat?'.pin:visible':'#perspective').first().waitFor()
    await shot('hill-'+width)
    await click('#mapLabel')
    await page.fill('#placeSearch','соборності, 10')
    await click('.addressResult')
    await page.locator('#mapInfo strong',{hasText:'Спаська церква'}).waitFor()
    await shot('address-'+width)
    const target=await page.locator('#highlight').evaluate(el=>{
      const p=el.getPointAtLength(el.getTotalLength()*.65)
      const box=el.getBoundingClientRect()
      return [p.x*.9+(box.x+box.width/2)*.1,p.y*.9+(box.y+box.height/2)*.1]
    })
    await click('#hideInfo')
    await page.mouse.click(...target)
    await page.locator('#mapInfo strong',{hasText:'Спаська церква'}).waitFor()
    await click('#hideInfo')
    await click('#mapLabel')
    await page.fill('#placeSearch','Соборності')
    await page.locator('.addressResult').filter({hasText:'Вулиця'}).first().click()
    const segments=(await page.locator('#highlight').getAttribute('d')).split('M').length-1
    if(segments<5)throw Error('Street was truncated to one OSM way')
    await shot('street-'+width)
    await click('#hideInfo')
    await click('#layers')
    await click('input[name=buildings]')
    await click('input[name=transport]')
    await click('input[name=labels]')
    await shot('layers-'+width)
    await click('#measure')
    for(const f of [.28,.62,.75])await page.mouse.click(width*f,height*.44)
    if(await page.locator('#survey g circle').count()!==3)throw Error('Missing measurement vertices')
    await click('#undo')
    if(await page.locator('#survey g circle').count()!==2)throw Error('Undo')
    await shot('distance-'+width)
    await click('#hideInfo')
    if(!flat)await click('#perspective')
    await click('#center')
    await click('#overview')
    await shot('overview-'+width)
  }
  await check(1366,850,false)
  await check(390,844,false)
  await page.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext=function(name,...args){
      return name==='webgl2'?null:get.call(this,name,...args)
    }
  })
  await check(320,568,true)
  if(errors.length)throw Error(errors.join('\n'))
  return 'address, filters, distance, WebGL & canvas passed'
}
