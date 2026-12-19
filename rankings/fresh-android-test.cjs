// Exercises the bundled game, not a browser visit to the production front end.
// Capacitor's Android identity and Netlify's blob store are simulated.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const os=require('node:os')
const path=require('node:path')
const {chromium}=require('playwright')
const html=fs.readFileSync(process.argv[2])
const old=process.argv[3]&&fs.readFileSync(process.argv[3])
const app='https://localhost',service='https://stormborngames.netlify.app'
;(async()=>{
 const {makeProgress}=await import('../netlify/functions/progress.mjs')
 const {handle:rank}=require('./service.cjs')
 const rankStore=require('./service-test.cjs')()
 const data=new Map(),calls=[],bad=[]
 let dropFirst=true, version=0, nativeAsset=html
 const backend=makeProgress({isEnabled:()=>true,getProgressStore:()=>({
  getWithMetadata:async k=>structuredClone(data.get(k)||null),
  setJSON:async(k,v,o)=>{
   const prior=data.get(k)
   if((o.onlyIfNew&&prior)||(o.onlyIfMatch&&prior?.etag!==o.onlyIfMatch))return {modified:false}
   data.set(k,{data:structuredClone(v),etag:String(++version)});return {modified:true}
  }
 })})
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'stormborn-clean-native-'))
 const other=fs.mkdtempSync(path.join(os.tmpdir(),'stormborn-another-native-'))
 const attach=async (dir,isOffline)=>{
  const c=await chromium.launchPersistentContext(dir,{executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox'],viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  await c.setOffline(isOffline)
  // Deliberately simulate a missing Capacitor bridge on app startup.
  await c.route('**/*',async r=>{
   const q=r.request(),url=new URL(q.url())
   if(url.origin===app&&q.isNavigationRequest())return r.fulfill({body:nativeAsset,contentType:'text/html'})
   if(url.origin===service&&url.pathname==='/.netlify/functions/progress'){
    const raw=q.postData()
    if(raw)calls.push(JSON.parse(raw).action)
    const response=await backend(new Request(q.url(),{method:q.method(),headers:{...q.headers(),origin:app},body:raw||undefined}))
    if(raw&&JSON.parse(raw).action==='create'&&response.status===200&&dropFirst){dropFirst=false;return r.abort()}
    return r.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()})
   }
   if(url.origin===service&&url.pathname==='/.netlify/functions/rankings'){
    const headers={'access-control-allow-origin':app,'access-control-allow-headers':'Content-Type','access-control-allow-methods':'POST, OPTIONS'}
    if(q.method()==='OPTIONS')return r.fulfill({status:204,headers})
    const input=q.postDataJSON();calls.push('leaderboard:'+input.action)
    return r.fulfill({headers,json:await rank(rankStore,input)})
   }
   // Even the website landing route is forbidden.
   bad.push(q.url());return r.abort()
  })
  const p=c.pages()[0]
  p.on('dialog',d=>d.accept())
  return [c,p]
 }
 const play=page=>page.evaluate(()=>{
  const b=document.querySelector('.piece')
  b.click()
  document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
 })
 const shown=(p,t)=>p.waitForFunction(v=>document.getElementById('swSaveBadge').textContent.includes(v),t)
 const cloud=()=>[...data.values()].map(x=>x.data.snapshot.entries)
 let c,p
 try{
  ;[c,p]=await attach(dir,true)
  await p.goto(app+'/index.html')
  const tag=await p.evaluate(()=>League.player.tag)
  assert.match(tag,/^[0-9a-f]{24}$/)
  await shown(p,'Offline.')
  assert.equal(await p.locator('#swSaveBadge').isVisible(),true)
  assert.equal(await p.evaluate(()=>typeof window.Capacitor),'undefined')
  assert.equal(await p.locator('#swCloudPaste').isVisible(),false)
  assert.equal(await p.locator('#swOptionalLink').evaluate(e=>e.open),false)
  assert.equal(await p.evaluate(()=>navigator.onLine),false)
  assert.equal(await p.evaluate(()=>World.totals().s.coins),0)
  await p.goto(app+'/index.html?game=singapore')
  for(let i=0;i<5;i++)await play(p)
  assert.equal(await p.innerText('#count'),'5/5')
  await p.goto(app+'/index.html?game=world')
  await p.waitForSelector('body[data-game="world"]')
  await play(p)
  await p.waitForFunction(()=>World.totals().placed.includes('singapore'))
  // Spend a built-in rarity box purchase; also retain collectible pieces and placement.
  const owned=await p.evaluate(()=>{
   let state=World.totals().s
   const sample={id:1,count:4,tier:0,version:1,collection:'test fixture'}
   Economy.buy(state,[sample],0,state.revision,()=>0)
   League.put('planet.solo',state)
   return state.items[1].owned
  })
  assert.equal(owned.length,2)
  await p.goto(app+'/index.html?game=canada')
  await play(p)
  assert.equal(await p.innerText('#count'),'1/13')
  assert.deepEqual(calls,[])
  await c.close()
  ;[c,p]=await attach(dir,true)
  await p.goto(app+'/index.html')
  assert.equal(await p.evaluate(()=>World.totals().s.coins),230)
  assert.equal(await p.evaluate(()=>League.player.tag),tag)
  assert.deepEqual(await p.evaluate(()=>World.totals().s.items[1].owned),owned)
  await p.locator('#swResume').tap()
  await p.waitForURL(u=>u.searchParams.get('game')==='canada')
  assert.equal(await p.innerText('#count'),'1/13')
  await p.goto(app+'/index.html')
  await c.setOffline(false)
  await shown(p,'Could not reach')
  assert.equal(data.size,1)
  const first=await p.evaluate(()=>localStorage.getItem('sw.progress.provision.v1'))
  assert.match(first,/^[A-Za-z0-9_-]{43}$/)
  // New gameplay after the lost response must update, not fork/reset, the first online wallet.
  await c.setOffline(true)
  await p.goto(app+'/index.html?game=canada')
  for(let i=1;i<13;i++)await play(p)
  await p.goto(app+'/index.html')
  await c.setOffline(false)
  await shown(p,'Online backup up to date')
  assert.equal(data.size,1)
  assert.equal(calls.filter(x=>x==='create').length,2)
  assert.equal(calls.filter(x=>x==='put').length,1)
  assert.equal(cloud()[0]['sw.planet.solo'].coins,480)
  assert.deepEqual(cloud()[0]['sw.planet.solo'].items[1].owned,owned)
  assert.equal(cloud()[0]['sw.planet.solo'].placed.singapore.world,true)
  assert.equal(cloud()[0]['sw.planet.solo'].unlocked.canada,true)
  assert.equal(cloud()[0]['sw.profiles'][0].tag,tag)
  assert.equal(calls.some(x=>x.startsWith('leaderboard:')),false)
  // Read live worldwide rankings directly without sharing or visiting the website.
  await p.locator('#swOpen').tap()
  await p.waitForFunction(()=>document.getElementById('swNote').textContent.includes('Last sync'))
  assert(calls.includes('leaderboard:rank'))
  assert.equal(await p.evaluate(()=>Sync.settings()),null)
  assert.equal(calls.some(x=>x==='leaderboard:start'||x==='leaderboard:finish'),false)
  await p.locator('#swOpen').tap()
  assert.equal(await p.locator('#swRestoreExisting').isVisible(),true)
  await p.locator('#swRestoreExisting').tap()
  assert.equal(await p.locator('#swOptionalLink').evaluate(e=>e.open),true)
  // Now intentionally opt into a family leaderboard through the unchanged workflow.
  await p.goto(app+'/index.html?rankings=1')
  await p.locator('#swTabs button').nth(3).tap()
  await p.locator('#swCreate').tap()
  await p.getByText('Optional online competition',{exact:true}).tap()
  await p.locator('#swConnect').tap()
  await p.locator('#swOnlineBoard').tap()
  await p.waitForFunction(()=>document.getElementById('swNote').textContent.includes('Last sync'))
  assert(calls.includes('leaderboard:rank'))
  await c.close()

  ;[c,p]=await attach(other,false)
  await p.goto(app+'/index.html')
  await shown(p,'Online backup up to date')
  assert.equal(data.size,2)
  assert.notEqual(await p.evaluate(()=>League.player.tag),tag)
  assert.equal(await p.evaluate(()=>World.totals().s.coins),0)
  await c.close()

  if(old){
   const legacy=fs.mkdtempSync(path.join(os.tmpdir(),'stormborn-124-native-'))
   nativeAsset=old
   ;[c,p]=await attach(legacy,true)
   await p.goto(app+'/index.html?game=singapore')
   await play(p)
   const id=await p.evaluate(()=>League.player.tag)
   await c.close()
   nativeAsset=html
   ;[c,p]=await attach(legacy,true)
   await p.goto(app+'/index.html?game=singapore')
   assert.equal(await p.innerText('#count'),'1/5')
   assert.equal(await p.evaluate(()=>League.player.tag),id)
   await c.close()
  }
  assert.deepEqual(bad,[])
  console.log('PASS: fresh offline Android-origin player, app-only gameplay, paid-in-coins inventory, world placement, persisted restart, reconnect and idempotent sync, isolated second save, optional family rankings, same-origin APK upgrade without a native bridge.')
 }finally{await c?.close().catch(()=>{})}
})().catch(e=>{console.error(e);process.exitCode=1})
