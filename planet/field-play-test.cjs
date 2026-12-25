// Real game DOM. A test wallet and pre-placed countries cover the whole catalog;
// actual coin earning, unlocking and placement run separately before the fixture.
const fs=require('node:fs'),http=require('node:http'),assert=require('node:assert/strict')
const {chromium}=require('playwright')
const html=fs.readFileSync(process.argv[2]||'index.html'),worker=fs.readFileSync('sw.js')
const server=http.createServer((req,res)=>{
 const js=req.url==='/sw.js'
 res.writeHead(200,{'Content-Type':js?'application/javascript':'text/html'})
 res.end(js?worker:html)
}).listen(4194,'127.0.0.1')
const origin='http://127.0.0.1:4194/'
;(async()=>{
 let ctx
 const errors=[]
 const dir=fs.mkdtempSync('/tmp/field-play-')
 async function start(offline){
  if(ctx)await ctx.close()
  ctx=await chromium.launchPersistentContext(dir,{executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox'],viewport:{width:390,height:844},hasTouch:true})
  const p=ctx.pages()[0]
  p.on('dialog',d=>d.accept())
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
  await ctx.setOffline(offline)
  return p
 }
 try{
  let p=await start(false)
  await p.goto(origin)
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await ctx.setOffline(true)
  for(const id of ['arctic','antarctica','greenland','world']){
   await p.goto(origin+'?game='+id)
   assert.equal(await p.evaluate(()=>game.id),id)
   await p.evaluate(()=>{
    for(const b of [...document.querySelectorAll('.piece')]){
     b.click()
     const slot=document.querySelector('.slot[data-state="'+b.dataset.id+'"]')
     if(!slot.isPointInFill(Object.assign(map.createSVGPoint(),{x:geometry[b.dataset.id].c[0],y:geometry[b.dataset.id].c[1]})))throw Error('Anchor outside '+b.dataset.id)
     slot.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
    }
    if(game.id!=='world'&&!session.complete)throw Error('Incomplete '+game.id)
   })
  }
  assert.deepEqual(await p.evaluate(()=>[World.totals().placed,World.totals().s.coins]),[['greenland'],750])
  await p.goto(origin+'?planet=collections&collection=greenland')
  assert.equal(await p.locator('#packPick option').count(),239)
  await p.locator('#planet button').filter({hasText:/^Boxes$/}).first().tap()
  await p.locator('#planet .pgrid button').first().tap()
  assert.equal(await p.evaluate(()=>World.totals().s.coins),730)
  // Seed only the unplayed geography layer. No collectible ownership is injected.
  await p.evaluate(()=>World.change(s=>{
   s.coins=200000
   for(const {country,polar} of CollectionShelves){
    if(polar)continue
    s.unlocked[country]=true
    s.placed[country]??={id:country,world:true,ms:21000,misses:[],hints:0}
   }
  }))
  await p.reload()
  const keys=await p.locator('#packPick option').evaluateAll(a=>a.map(o=>o.value))
  const full=process.env.ALL_PACKS==='1'
  for(const key of (full?keys:['arctic','antarctica','greenland','canada','mexico','vatican-city','nauru','japan','south-africa','usa','vn','puerto-rico','aland-islands','sint-maarten'])){
   await p.evaluate(key=>{
    const q=sel=>document.querySelector('#planet '+sel)
    const click=text=>{
     const b=[...document.querySelectorAll('#planet button')].find(b=>b.textContent.startsWith(text))
     if(!b)throw Error('Missing '+text+' in '+key+' '+q('#planetNotice')?.textContent)
     b.click()
    }
    click('Boxes')
    const picker=q('#packPick')
    picker.value=key;picker.dispatchEvent(new Event('change'))
    if(q('#packPick').value!==key)throw Error('Missing pack '+key)
    const country=key==='vn'?'vietnam':key
    const meta=CollectionShelves.find(m=>m.country===country)
    const names=SGE.get(country).names
    for(let k=0;k<(key==='greenland'?5:1);k++){
     if(k)click('Boxes')
     const box=()=>document.querySelectorAll('#planet .pgrid button')[k]
     for(let i=0;i<21&&!box().disabled;i++)box().click()
     if(!box().disabled)throw Error(key+' '+q('#planetNotice').textContent)
     for(let i=0;i<(key==='greenland'?10:1);i++){
      click('Inventory')
      click(Economy.config.tiers[k].name)
      const card=document.querySelectorAll('#planet .pgrid button')[i]
      if(!card.querySelector('svg').getBoundingClientRect().width)throw Error('Hidden art')
      card.click()
      if(!q('a[href^="https://"]'))throw Error('Missing source')
      while(q('[data-tile]')){
       const loose=q('[data-tile]'),id=loose.dataset.tile
       loose.click()
       q('[data-target="'+id+'"]').click()
       if(q('[data-tile="'+id+'"]'))throw Error('Did not fit '+id)
      }
      click('Place in ')
      const item=key==='vn'?VietnamPack()[i]:key==='usa'?USHeritagePack(names)[i]:
       ['canada','mexico'].includes(key)?GlobalHeritagePack(key,names)[i]:FieldGuide.page(meta,k,names)[i]
      q('#regionPick').value=item.locations[0].region
      click('Confirm placement')
      if(!q('.placed button')||World.totals().s.items[item.id]?.location?.country!==country)throw Error('Not placed '+item.name)
     }
    }
   },key)
  }
  p=await start(true)
  await p.goto(origin+'?planet=my&country=greenland')
  assert.equal(await p.locator('.placed button').count(),50)
  const expected=49+(full?239:14)
  assert.equal(await p.evaluate(()=>InventoryLibrary.stats(World.totals().s).placed),expected)
  assert.equal(await p.evaluate(()=>Object.values(JSON.parse(Backup.prepare()).entries['sw.planet.solo'].items).filter(i=>i.location).length),expected)
  await p.locator('.placed button').first().tap()
  assert.equal(await p.locator('#planet .fixed').count(),4)
  assert.deepEqual(errors,[])
  console.log('PASS offline polar geography and Greenland wallet,',expected,'objects purchased, assembled and placed via the UI, including all 50 for Greenland. Restart and portable backup verified.')
 }finally{if(ctx)await ctx.close();server.close();fs.rmSync(dir,{recursive:true,force:true})}
})()
