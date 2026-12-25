// Real mobile browser, compiled web and Android. Local server only.
const assert=require('node:assert/strict'),fs=require('node:fs'),http=require('node:http')
const {chromium}=require('playwright')
const locale=require('./locale-master-polar-tutorial.json')
const file=process.argv[2]
assert(file,'Pass compiled HTML path')
const html=fs.readFileSync(file),sw=fs.readFileSync('sw.js')
const android=html.includes('data-worlds-app="android"')
const server=http.createServer((req,res)=>{
 const worker=req.url==='/sw.js'
 res.writeHead(200,{'Content-Type':worker?'application/javascript':'text/html; charset=utf-8'})
 res.end(worker?sw:html)
})
;(async()=>{
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 const origin='http://127.0.0.1:'+server.address().port+'/'
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const ctx=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  await ctx.route('**/*',r=>r.request().url().startsWith(origin)?r.continue():r.abort())
  const p=await ctx.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message))
  p.on('dialog',d=>d.accept())
  const statuses=()=>p.evaluate(()=>{const {s,placed}=World.totals();return {arctic:World.polarStatus(s,'arctic'),antarctica:World.polarStatus(s,'antarctica'),coins:s.coins,countries:placed.length}})
  const settle=()=>p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))))
  await p.goto(origin)
  // The service worker is also installed on the loopback browser fixture
  // for Android; actual Android WebView serves the packaged file itself.
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await ctx.setOffline(true)
  assert.deepEqual(await statuses(),{arctic:'locked',antarctica:'locked',coins:0,countries:0})
  assert.equal(await p.evaluate(()=>World.placePolar('arctic')),false)
  // Retain an existing country from real gameplay, then earn both polar pieces.
  for(const id of ['greenland','arctic','antarctica']){
   await p.goto(origin+'?game='+id)
   assert.equal(await p.evaluate(()=>game.id),id)
   await p.evaluate(()=>{
    for(const b of [...document.querySelectorAll('.piece')]){
     b.click()
     const slot=document.querySelector('.slot[data-state="'+b.dataset.id+'"]')
     if(!slot.isPointInFill(Object.assign(map.createSVGPoint(),{x:geometry[b.dataset.id].c[0],y:geometry[b.dataset.id].c[1]})))throw Error('Anchor outside '+b.dataset.id)
     slot.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
    }
    if(!session.complete)throw Error('Incomplete '+game.id)
   })
   if(id==='greenland'){
    await p.goto(origin+'?game=world&place=greenland')
    await p.evaluate(()=>{
     document.querySelector('.piece[data-id=greenland]').click()
     document.querySelector('.slot[data-state=greenland]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
    })
   }else{
    assert.equal(await p.locator('#placeNow').isVisible(),true)
    assert.equal(await p.locator('#placeNow').textContent(),'Place on Earth')
   }
  }
  await Promise.all([p.waitForURL(url=>url.searchParams.get('polar')==='antarctica',{waitUntil:'load'}),p.locator('#placeNow').tap()])
  assert.equal(new URL(p.url()).searchParams.get('polar'),'antarctica')
  await settle()
  assert.deepEqual(await statuses(),{arctic:'ready',antarctica:'ready',coins:750,countries:1})
  assert.equal(await p.locator('#polarPiece-antarctica').getAttribute('aria-pressed'),'true')
  assert.equal(await p.locator('#pole-arctic').isVisible(),true)
  assert.equal(await p.locator('#pole-antarctica').isVisible(),false)
  // Wrong pole cannot consume a selected piece.
  await p.locator('#pole-arctic').tap()
  assert.equal(await p.locator('#polarStatus').textContent(),'Try the other pole.')
  assert.equal((await statuses()).antarctica,'ready')
  await p.locator('#polarPiece-arctic').tap()
  await p.locator('#pole-arctic').tap()
  assert.equal((await statuses()).arctic,'placed')
  assert.equal(await p.evaluate(()=>World.placePolar('arctic')),false)
  await p.locator('#polarPiece-antarctica').tap()
  for(let i=0;i<4;i++) {await p.locator('#earthSouth').tap();await settle()}
  assert.equal(await p.locator('#pole-arctic').isVisible(),false)
  assert.equal(await p.locator('#pole-antarctica').isVisible(),true)
  await p.locator('#pole-antarctica').tap()
  assert.deepEqual(await statuses(),{arctic:'placed',antarctica:'placed',coins:750,countries:1})
  await p.reload()
  assert.deepEqual(await statuses(),{arctic:'placed',antarctica:'placed',coins:750,countries:1})
  const before=await p.evaluate(()=>JSON.parse(Backup.prepare()).entries['sw.planet.solo'])
  assert.equal(before.preferences['polarPlaced.arctic'],true)
  assert.equal(before.preferences['polarPlaced.antarctica'],true)
  assert.deepEqual(Object.keys(before.placed),['greenland'])
  // Every added phrase is available in all 24 languages, and actual visible
  // polar/tutoral DOM updates with the selected language (including RTL).
  for(const code of ['en',...Object.keys(locale)]){
   await p.locator('#swLanguage').selectOption(code)
   const translated=await p.evaluate(keys=>keys.map(k=>window.StormbornTranslate(k)),Object.keys(locale.ar))
   // Some older dictionaries have their own equivalent translations for
   // these existing labels; all newly introduced phrases must match the pack.
   const reused=new Set(['Polar regions','North Pole','South Pole','Ready to place'])
   Object.keys(locale.ar).forEach((k,i)=>{
    if(code==='en'||!reused.has(k))assert.equal(translated[i],code==='en'?k:locale[code][k],code+': '+k)
    else assert(translated[i]&&translated[i]!==k,code+': '+k)
   })
   assert.equal(await p.locator('.polar-panel h3').textContent(),translated[0])
  }
  await p.locator('#swLanguage').selectOption('en')
  await p.locator('#planet button').filter({hasText:/^Tutorial$/}).tap()
  assert.equal(await p.locator('.worlds-tutorial').isVisible(),true)
  await p.locator('[data-tutorial-piece="0"]').tap()
  await p.locator('[data-tutorial-target="1"]').tap()
  assert.equal(await p.locator('#tutorialStatus').textContent(),'Try a different position.')
  await p.locator('[data-tutorial-target="0"]').tap()
  await p.locator('[data-tutorial-piece="1"]').tap()
  await p.locator('[data-tutorial-target="1"]').tap()
  assert.equal(await p.locator('#tutorialStatus').textContent(),'Practice complete!')
  await p.locator('#planet button').filter({hasText:/^Replay tutorial$/}).tap()
  assert.equal(await p.locator('[data-tutorial-piece]:enabled').count(),2)
  // Drag also fits a piece via a true pointer sequence.
  const piece=p.locator('[data-tutorial-piece="0"]'),target=p.locator('[data-tutorial-target="0"]')
  await target.scrollIntoViewIfNeeded()
  const a=await piece.boundingBox(),b=await target.boundingBox()
  await p.mouse.move(a.x+a.width/2,a.y+a.height/2);await p.mouse.down()
  await p.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:10});await p.mouse.up()
  assert.equal(await target.isDisabled(),true)
  await p.locator('#planet button').filter({hasText:/^Exit tutorial$/}).tap()
  assert.equal(await p.locator('#earthGlobe').isVisible(),true)
  assert.deepEqual(await p.evaluate(()=>JSON.parse(Backup.prepare()).entries['sw.planet.solo']),before)
  await p.goto(origin+'?planet=tutorial')
  assert.equal(await p.locator('.worlds-tutorial').isVisible(),true)
  await p.locator('#swLanguage').selectOption('ar')
  assert.equal(await p.locator('.worlds-tutorial h2').textContent(),locale.ar.Tutorial)
  assert.equal(await p.locator('html').getAttribute('dir'),'rtl')
  assert.deepEqual(errors,[])
  console.log('PASS',android?'Android':'web','offline: actual polar puzzles, correct poles, wrong pole rejection, retained country, backup/reload, 24 locales, replayable tap/drag tutorial without scoring.')
 }finally{await browser.close();server.close()}
})().catch(e=>{console.error(e);process.exitCode=1;server.close()})
