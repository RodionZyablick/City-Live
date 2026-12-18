async page=>{
 const errors=[]
 page.on('pageerror',err=>errors.push(err.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.setDefaultTimeout(7000)
 await page.emulateMedia({reducedMotion:'reduce'})
 const click=s=>page.locator(s).first().click()
 const snap=async name=>{await page.waitForTimeout(280);await page.screenshot({path:name+'.jpg',quality:91})}
 for(const [width,height] of [[390,844],[844,390],[1360,850]]){
  await page.setViewportSize({width,height})
  await page.evaluate(()=>localStorage.clear())
  await page.reload()
  for(let i=0;i<5;i++){
   await click('#menu')
   await click('[data-journal]')
   await click('[data-clue="'+i+'"]')
   await click('[data-help]')
   await page.locator('#treasure.guided:visible').waitFor()
   await snap('clue-'+width+'-'+i)
   await click('#treasure')
   await page.locator('#article .reward').waitFor()
   if(i===1)await snap('reward-'+width)
   await click('#close')
  }
  await page.reload()
  await click('#menu')
  await page.locator('[data-journal]',{hasText:'5 з 5'}).waitFor()
  await click('[data-journal]')
  if(await page.locator('.clue .stamp').count()!==5)throw Error('Incomplete journal')
  await snap('found-'+width)
  await click('#close')
 }
 if(errors.length)throw Error(errors.join('\n'))
 return 'All five finds reachable at three sizes, progress persists'
}
