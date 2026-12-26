// Actual bundled browser routes and touch events. All traffic is intercepted;
// old v1.4.5 save fixtures and test wallet belong solely to these local contexts.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const files=process.argv.slice(2,4),oldFiles=process.argv.slice(4)
assert.equal(files.length,2);assert([0,2].includes(oldFiles.length))
const coverage=require('../planet/geography-coverage.json'),packs=require('../planet/territory-collectibles.json')
const newBoards=require('../planet/territory-puzzles.json')
const atlas=require('../planet/atlas.json')
const origins=['https://worlds-full-audit.invalid','https://localhost']
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 try{
 await Promise.all(files.map(async(file,i)=>{
  const origin=origins[i],start=Date.now();let html=fs.readFileSync(oldFiles[i]||file)
  const c=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'})
  if(i)await c.addInitScript(()=>window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android'})
  const errors=[]
  await c.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().isNavigationRequest()?r.fulfill({body:html,contentType:'text/html'}):r.abort())
  const p=await c.newPage();p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
  async function goto(q){await p.goto(origin+'/'+q);await p.waitForFunction(()=>typeof World!=='undefined'&&typeof League!=='undefined')}
  const summary=()=>p.evaluate(()=>({player:League.player.id,coins:World.totals().s.coins,earned:World.totals().earned,placed:World.totals().placed}))
  const snapshot=()=>p.evaluate(()=>JSON.stringify(Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('sw.planet.')||k.startsWith('sw.library.profiles/')||k.startsWith('sw.runs.')||k.startsWith('stormborn.record.')).sort().map(k=>[k,localStorage.getItem(k)]))))
  async function solve(){
   return p.evaluate(()=>{
    const pieces=[...document.querySelectorAll('.piece')]
    for(const b of pieces){
     b.click()
     const id=b.dataset.id,slot=document.querySelector('.slot[data-state="'+id+'"]'),q=map.createSVGPoint();[q.x,q.y]=geometry[id].c
     if(!slot.isPointInFill(q))throw Error('Invalid anchor '+game.id+'/'+id)
     slot.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))
     if(!slot.classList.contains('done'))throw Error('Failed placement '+game.id+'/'+id)
    }
    return {n:pieces.length,win:session.complete,count:document.getElementById('count').textContent}
   })
  }
  async function tapPiece(id){
   await p.locator('.piece[data-id="'+id+'"]').tap()
   await p.locator('#map').scrollIntoViewIfNeeded()
   const point=await p.evaluate(id=>{
    const m=geometry[id];zoom(.25,...m.c);const q=map.createSVGPoint();[q.x,q.y]=m.c
    const screen=q.matrixTransform(map.getScreenCTM());return [screen.x,screen.y]
   },id)
   assert(point[0]>=0&&point[0]<390&&point[1]>=0&&point[1]<844,id+' anchor outside viewport '+point)
   const before=await p.locator('#miss').textContent()
   await p.touchscreen.tap(...point)
   const chooser=p.locator('#countryInfo[open] [data-area="'+id+'"]')
   if(await chooser.isVisible())await chooser.tap()
   assert(await p.locator('.slot[data-state="'+id+'"]').evaluate(el=>el.classList.contains('done')),id+' touch did not place')
   assert.equal(await p.locator('#miss').textContent(),before,id+' accidental miss')
  }
  // Actual partial USA state placement and independent World Builder country.
  await goto('?game=usa')
  assert.equal(await p.evaluate(()=>game.id),'usa')
  await tapPiece('FL')
  assert.equal(await p.locator('#count').textContent(),'1/50')
  assert(!(await summary()).earned.includes('usa'),'Partial USA must not unlock whole country')
  await p.reload();assert.equal(await p.locator('#count').textContent(),'1/50')
  assert(await p.locator('.slot[data-state=FL]').evaluate(el=>el.classList.contains('done')))
  assert.deepEqual(await solve(),{n:49,win:true,count:'50/50'})
  await goto('?game=world')
  await p.evaluate(()=>{document.querySelector('.piece[data-id=usa]').click();document.querySelector('.slot[data-state=usa]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})
  const florida=()=>p.evaluate(()=>{
   const q=map.createSVGPoint();q.x=14+(180-81.38)*2.7;q.y=19+(85-28.54)*3
   return {inUSA:paths.usa.isPointInFill(q),placed:paths.usa.classList.contains('done'),world:World.totals().placed.includes('usa')}
  })
  assert.deepEqual(await florida(),{inUSA:true,placed:true,world:true})
  await p.evaluate(()=>World.change(s=>Economy.buy(s,USHeritagePack(SGE.get('usa').names).filter(x=>x.tier===0),0,s.revision,()=>0)))
  await goto('?game=singapore')
  await p.evaluate(()=>{const b=document.querySelector('.piece');b.click();document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})
  assert.equal(await p.locator('#count').textContent(),'1/5')
  const old=await snapshot(),before=await summary()
  assert.equal(before.coins,230)
  // Same-origin migration from the exact previous compiled release.
  html=fs.readFileSync(file);await goto('?game=singapore&upgrade=1')
  assert.equal(await p.locator('#count').textContent(),'1/5')
  assert.equal(await snapshot(),old,'Wallet, inventory pages, scores and prior puzzle records changed')
  await goto('?game=world')
  assert.deepEqual(await florida(),{inUSA:true,placed:true,world:true})
  const menu=p.locator('#visitCountry')
  for(const [q,id] of [['aland','aland-islands'],['Åland','aland-islands'],['Curacao','curacao'],['Curaçao','curacao'],['USVI','us-virgin-islands'],['Guadeloupe','alias:GLP'],['Hong Kong','alias:HKG'],['Christmas Island','alias:CXR']]){
   await p.locator('#territorySearch').fill(q)
   assert(await menu.locator('option[value="'+id+'"]').count(),q+' missing '+id)
  }
  await p.locator('#territorySearch').fill('Guadeloupe');await menu.selectOption('alias:GLP')
  assert((await p.locator('#countryInfo').textContent()).includes('France'))
  await p.locator('#countryInfo button').filter({hasText:'Close'}).click()
  await p.locator('#territorySearch').fill('USA');await menu.selectOption('usa')
  assert((await p.locator('#countryInfo').textContent()).includes('Placed in'))
  await p.locator('#countryInfo button').filter({hasText:'Close'}).click()
  await p.locator('#territorySearch').fill('')
  const emptyCount=await p.locator('#territorySearchCount').innerText()
  assert.equal(emptyCount,'Matches: 269 · Independent placements: 237 · Linked subareas: 32')
  assert.equal(await p.locator('#count').innerText(),'1/237','The search count must not change saved placement progress')
  await p.locator('#territorySearch').fill('Guadeloupe')
  assert.equal(await p.locator('#territorySearchCount').innerText(),'Matches: 1 · Independent placements: 0 · Linked subareas: 1')
  await p.locator('#territorySearch').fill('not-a-real-geography-unit-z99')
  assert.equal(await p.locator('#territorySearchCount').innerText(),'Matches: 0 · Independent placements: 0 · Linked subareas: 0')
  await p.locator('#territorySearch').fill('')
  const menuIds=await menu.locator('option').evaluateAll(opts=>opts.map(o=>o.value))
  assert(Object.keys(atlas.geometry).every(id=>menuIds.includes(id)),'Missing primary search routes')
  const worldNames=await p.evaluate(()=>World.names)
  assert(coverage.constituentUnits.every(r=>menuIds.includes('alias:'+r.sourceCode)||r.name===worldNames[r.placementId]),'Every constituent has searchable alias or exact primary name')
  // Real ambiguous small-island tap; no guess, explicit list.
  await p.locator('#map').scrollIntoViewIfNeeded()
  const ambiguous=await p.evaluate(()=>{
   const a=geometry['saint-martin'].c,b=geometry['sint-maarten'].c,q=map.createSVGPoint()
   q.x=(a[0]+b[0])/2;q.y=(a[1]+b[1])/2
   const s=q.matrixTransform(map.getScreenCTM())
   for(let radius=1;radius<=12;radius++)for(let angle=0;angle<16;angle++){
    const x=s.x+radius*Math.cos(angle*Math.PI/8),y=s.y+radius*Math.sin(angle*Math.PI/8)
    const candidates=worldAreasAt(x,y)
    if(candidates.includes('saint-martin')&&candidates.includes('sint-maarten'))return {x,y,candidates}
   }
   return null
  })
  assert(ambiguous,'Ambiguous St Martin cluster not found')
  await p.touchscreen.tap(ambiguous.x,ambiguous.y)
  assert(await p.locator('#countryInfo[open] [data-area=saint-martin]').isVisible())
  assert(await p.locator('#countryInfo[open] [data-area=sint-maarten]').isVisible())
  await p.locator('#countryInfo button').filter({hasText:'Close'}).tap()
  assert.deepEqual(await summary(),before,'Browse/search cannot award or modify progress')
  console.log(origin+' PASS Florida actual partial/full, USA outline including Florida, old wallet and unfinished Singapore preserved, all '+Object.keys(atlas.geometry).length+' searchable primary routes, ambiguous island chooser')
  // Complete all 38 new independent routes and the already published Puerto Rico
  // board through actual game pages, not a direct economy fixture.
  for(const g of newBoards){
   await goto('?game='+g.id)
   assert.equal(await p.evaluate(()=>game.id),g.id)
   const solved=await solve()
   assert.equal(solved.n,Object.keys(g.names).length);assert(solved.win,g.id+' incomplete')
   assert.equal(solved.count,solved.n+'/'+solved.n)
  }
  const afterBoards=await summary()
  assert.equal(afterBoards.coins,before.coins+newBoards.length*250)
  assert(newBoards.every(g=>afterBoards.earned.includes(g.id)))
  assert(!afterBoards.earned.includes('finland'),'Åland must not grant unrelated Finland completion')
  console.log(origin+' PASS actual '+newBoards.length+' territory puzzle routes completed, one reward each and independent Åland')
  await goto('?game=world')
  for(const g of newBoards)await tapPiece(g.id)
  const placed=await summary()
  assert.equal(placed.coins,afterBoards.coins)
  assert(newBoards.every(g=>placed.placed.includes(g.id)))
  // Existing 198 placements are isolated synthetic unlocked IDs, then each
  // remaining world target is physically placed through gameplay DOM.
  await p.evaluate(ids=>World.change(s=>{for(const id of ids)if(!s.unlocked[id])Economy.earn(s,id,'fixture-world-'+id,true)}),Object.keys(atlas.geometry))
  await goto('?game=world')
  assert.equal((await solve()).count,'237/237')
  await p.reload();assert.equal(await p.locator('#count').textContent(),'237/237')
  console.log(origin+' PASS all '+newBoards.length+' territory touches with explicit ambiguity resolution; all 237 actual world placements completed/reopened')
  // Actual existing collectible shop → inventory → solve → place controls.
  const chosen=[]
  for(const country of ['puerto-rico','aland-islands','sint-maarten']){
   await goto('?planet=collections&collection='+country)
   assert.equal(await p.locator('#packPick option').count(),239)
   const item=await p.evaluate(country=>{
    const q=s=>document.querySelector('#planet '+s)
    const click=text=>{const b=[...document.querySelectorAll('#planet button')].find(b=>b.textContent.startsWith(text));if(!b)throw Error('Missing '+text);b.click()}
    click('Boxes')
    const picker=q('#packPick');picker.value=country;picker.dispatchEvent(new Event('change'))
    const box=()=>document.querySelectorAll('#planet .pgrid button')[0]
    for(let n=0;n<21&&!box().disabled;n++)box().click()
    if(!box().disabled)throw Error('Unable to acquire common shelf')
    click('Inventory');click(Economy.config.tiers[0].name)
    const card=document.querySelector('#planet .pgrid button');if(!card.querySelector('svg').getBoundingClientRect().width)throw Error('Missing art')
    card.click()
    while(q('[data-tile]')){const loose=q('[data-tile]'),id=loose.dataset.tile;loose.click();q('[data-target="'+id+'"]').click();if(q('[data-tile="'+id+'"]'))throw Error('Tile not placed')}
    const m=CollectionShelves.find(x=>x.country===country),item=FieldGuide.page(m,0,SGE.get(country).names)[0]
    click('Place in ');q('#regionPick').value=item.locations[0].region;click('Confirm placement')
    const saved=World.totals().s.items[item.id]
    if(saved.location.country!==country)throw Error('Wrong collection placement')
    return {id:item.id,region:saved.location.region,name:item.name}
   },country)
   chosen.push(item)
  }
  await p.reload()
  const saved=await p.evaluate(ids=>ids.map(id=>World.totals().s.items[id].location),chosen.map(x=>x.id))
  assert.equal(new Set(chosen.map(x=>x.id)).size,3)
  assert.deepEqual(saved.map(x=>x.country),['puerto-rico','aland-islands','sint-maarten'])
  assert.deepEqual(errors,[])
  console.log(origin+' PASS actual PR, Åland, Sint Maarten collectible open/acquire/solve/place/reopen; IDs '+JSON.stringify(chosen)+'; '+(Date.now()-start)+'ms')
  await c.close()
 }))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
