// Actual compiled web and Android-origin browser tests, local synthetic progress only.
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs')
const files=process.argv.slice(2,4),oldFiles=process.argv.slice(4);assert.equal(files.length,2);assert([0,2].includes(oldFiles.length))
const origins=['https://worlds-geography-test.invalid','https://localhost']
const countries=JSON.parse(fs.readFileSync('rankings/catalog.json')).filter(x=>!x.board)
const islands=countries.filter(x=>x.region==='caribbean').map(x=>x.id)
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 try{
 for(let i=0;i<files.length;i++){
  const start=Date.now(),origin=origins[i];let html=fs.readFileSync(oldFiles[i]||files[i])
  const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'})
  await c.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().isNavigationRequest()?r.fulfill({body:html,contentType:'text/html'}):r.abort())
  if(i)await c.addInitScript(()=>window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android'})
  const p=await c.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
  async function goto(q){await p.goto(origin+'/'+q);await p.waitForFunction(()=>typeof World!=='undefined'&&typeof League!=='undefined')}
  async function solve(n){
   return p.evaluate(n=>{
    const pieces=[...document.querySelectorAll('.piece')]
    if(pieces.length!==n)throw Error('Incorrect initial tray '+pieces.length+' != '+n)
    for(const btn of pieces){btn.click();const slot=document.querySelector('.slot[data-state="'+btn.dataset.id+'"]');slot.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));if(!slot.classList.contains('done'))throw Error('Failed '+btn.dataset.id)}
    return {count:document.getElementById('count').innerText,win:!document.getElementById('win').classList.contains('hidden')}
   },n)
  }
  await goto('?game=singapore')
  if(oldFiles.length)assert(await p.evaluate(()=>[...document.querySelectorAll('span.brand')].some(x=>x.textContent.includes('v1.4.4 · Works offline'))))
  await p.evaluate(()=>{const b=document.querySelector('.piece');b.click();document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})
  assert.equal(await p.locator('#count').innerText(),'1/5')
  await goto('?game=usa')
  const initial=await p.evaluate(()=>({coins:World.totals().s.coins,earned:World.totals().earned}))
  assert.equal(initial.coins,0)
  assert.deepEqual(await solve(50),{count:'50/50',win:true})
  await goto('?game=world')
  assert.deepEqual(await p.evaluate(()=>{const b=document.querySelector('.piece[data-id="usa"]');b.click();const slot=document.querySelector('.slot[data-state="usa"]');slot.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));return World.totals().placed}),['usa'])
  // Buy a real existing collectible box, then preserve its segmented inventory.
  await p.evaluate(()=>World.change(s=>Economy.buy(s,USHeritagePack(SGE.get('usa').names).filter(item=>item.tier===0),0,s.revision,()=>0)))
  const snapshot=()=>p.evaluate(()=>({coins:World.totals().s.coins,earned:World.totals().earned,placed:World.totals().placed,player:League.player.id,items:World.totals().s.items,runs:League.get('runs.'+League.player.id,[])}))
  const old=await snapshot()
  assert.equal(old.coins,230);assert.deepEqual(old.earned,['usa']);assert.deepEqual(old.placed,['usa']);assert(Object.keys(old.items).length)
  // Same origin and persistent player, only replace the bundled site/app bytes.
  html=fs.readFileSync(files[i]);await goto('?game=singapore&upgrade=1')
  assert(await p.evaluate(()=>[...document.querySelectorAll('span.brand')].some(x=>x.textContent.includes('v1.4.6 · Works offline'))))
  assert.equal(await p.locator('#count').innerText(),'1/5','Unfinished old puzzle survives candidate upgrade')
  await goto('?game=world&upgrade=1')
  assert.deepEqual(await snapshot(),old,'Old v1.4.4 progress survives candidate upgrade')
  assert(!old.earned.includes('puerto-rico'),'USA must not silently unlock PR')
  await goto('?game=world')
  assert(await p.locator('#visitCountry option').count()>=238)
  await p.locator('#visitCountry').selectOption('puerto-rico')
  assert.equal(await p.locator('#countryInfo h2').innerText(),'Puerto Rico')
  await p.locator('#countryInfo button').filter({hasText:'Close'}).click()
  await p.locator('#map').scrollIntoViewIfNeeded()
  const prPoint=await p.evaluate(()=>{const [x,y]=geometry['puerto-rico'].c;return Object.values({x:Object.assign(map.createSVGPoint(),{x,y}).matrixTransform(map.getScreenCTM()).x,y:Object.assign(map.createSVGPoint(),{x,y}).matrixTransform(map.getScreenCTM()).y})})
  await p.touchscreen.tap(...prPoint)
  const prChoice=p.locator('#countryInfo[open] [data-area=puerto-rico]');if(await prChoice.isVisible())await prChoice.tap()
  assert.equal(await p.locator('#countryInfo h2').innerText(),'Puerto Rico','Direct unearned island tap')
  await goto('?game=puerto-rico')
  assert.equal(await p.evaluate(()=>game.id),'puerto-rico')
  assert.equal(await p.evaluate(()=>Object.keys(game.names).length),78)
  // Audit real rendered puzzle paths and anchors; actual touch Vieques and Culebra.
  let municipalityAudit=await p.evaluate(()=>Object.entries(geometry).map(([id,m])=>({id,name:names[id],inside:paths[id].isPointInFill(Object.assign(map.createSVGPoint(),{x:m.c[0],y:m.c[1]}))})))
  assert.equal(municipalityAudit.filter(x=>!x.inside).length,0)
  async function tapPiece(id){
   await p.locator('.piece[data-id="'+id+'"]').tap()
   await p.locator('#map').scrollIntoViewIfNeeded()
   const point=await p.evaluate(id=>{
    // Center target in view, then transform actual geographic interior to screen.
    const g=geometry[id];zoom(.25,...g.c)
    const q=Object.assign(map.createSVGPoint(),{x:g.c[0],y:g.c[1]}).matrixTransform(map.getScreenCTM())
    return [q.x,q.y]
   },id)
   assert(point[0]>=0&&point[0]<390&&point[1]>=0&&point[1]<844,id+' inaccessible '+point)
   const before=await p.locator('#miss').innerText()
   await p.touchscreen.tap(...point)
   const choice=p.locator('#countryInfo[open] [data-area="'+id+'"]');if(await choice.isVisible())await choice.tap()
   assert(await p.locator('.slot[data-state="'+id+'"]').evaluate(el=>el.classList.contains('done')),id+' touch did not place')
   assert.equal(await p.locator('#miss').innerText(),before,id+' touch miss')
  }
  for(const name of ['Vieques','Culebra'])await tapPiece(municipalityAudit.find(m=>m.name===name).id)
  assert.deepEqual(await solve(76),{count:'78/78',win:true})
  let now=await p.evaluate(()=>({coins:World.totals().s.coins,earned:World.totals().earned,player:League.player.id,items:World.totals().s.items,runs:League.get('runs.'+League.player.id,[])}))
  assert.equal(now.player,old.player);assert.deepEqual(now.items,old.items);assert.equal(now.coins,480)
  assert.deepEqual(now.earned,['usa','puerto-rico']);assert.deepEqual(now.runs.slice(0,old.runs.length),old.runs)
  await p.reload();assert.equal(await p.locator('#count').innerText(),'78/78')
  assert.equal(await p.evaluate(()=>World.totals().s.coins),480,'No duplicate rewards on reopen')
  await goto('?game=world&place=puerto-rico')
  const audit=await p.evaluate(()=>{
   const catalog=SGE.list(),active=Object.keys(World.game.geometry)
   return {registered:catalog.length,world:active.length,unregistered:active.filter(k=>!SGE.get(k)),bad:active.filter(k=>!paths[k]?.isPointInFill(Object.assign(map.createSVGPoint(),{x:geometry[k].c[0],y:geometry[k].c[1]}))),ids:active}
  })
  assert.equal(audit.registered,246);assert.equal(audit.world,237);assert.deepEqual(audit.unregistered,[])
  console.log(origin+' atlas anchor audit '+JSON.stringify(audit.bad))
  assert.deepEqual(audit.bad,[])
  // Completion placement can be done on real geographic target; test neighboring islands.
  await tapPiece('puerto-rico')
  const actual=await p.evaluate(()=>World.totals().s)
  assert(actual.placed['puerto-rico']);assert(actual.placed.usa);assert.equal(actual.coins,480)
  // Unlock other existing Caribbean puzzles in isolated fixture solely for placement test.
  await p.evaluate(ids=>World.change(s=>{for(const id of ids){if(!s.unlocked[id])Economy.earn(s,id,'ui-test-'+id,true)}}),islands)
  await goto('?game=world')
  for(const id of islands.filter(id=>id!=='puerto-rico'))await tapPiece(id)
  await p.reload()
  const placed=await p.evaluate(()=>World.totals().placed)
  assert.deepEqual(placed.sort(),['usa',...islands].sort())
  await p.evaluate(ids=>World.change(s=>{for(const id of ids){if(!s.unlocked[id])Economy.earn(s,id,'all-world-'+id,true)}}),countries.map(c=>c.id))
  await goto('?game=world')
  assert.deepEqual(await solve(237-placed.length),{count:'237/237',win:true})
  await p.reload()
  assert.equal(await p.locator('#count').innerText(),'237/237')
  assert.equal(await p.evaluate(()=>World.totals().placed.length),237)
  assert.deepEqual(errors,[])
  console.log(origin+' PASS USA independent; PR 78/78; 2 municipality touches; '+islands.length+' Caribbean World Builder touches; reload, identity, coins, inventory, runs preserved; '+audit.world+' valid registered atlas anchors and all World Builder slots completed; elapsed '+(Date.now()-start)+'ms')
  await c.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
