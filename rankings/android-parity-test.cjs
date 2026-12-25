// Browser simulation of the Capacitor local origin, not an Android-device test.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright')
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const {handle}=require('./service.cjs')
const db=require('./service-test.cjs')()
const origin='https://localhost', api='https://stormborngames.netlify.app/.netlify/functions/rankings'
const packaged=fs.readFileSync(process.argv[2]||'index.html')
const previous=process.argv[3]?fs.readFileSync(process.argv[3]):packaged
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}
;(async()=>{
 // Current Android builds also provision a private progress backup. Serve
 // that route in this isolated harness; no network reaches a live site.
 const {makeProgress}=await import('../netlify/functions/progress.mjs')
 const saves=new Map();let revision=0
 const progress=makeProgress({isEnabled:()=>true,getProgressStore:()=>({
  getWithMetadata:async key=>structuredClone(saves.get(key)||null),
  setJSON:async(key,data,o)=>{const old=saves.get(key);if(o.onlyIfNew&&old||o.onlyIfMatch&&old?.etag!==o.onlyIfMatch)return {modified:false};saves.set(key,{data:structuredClone(data),etag:String(++revision)});return {modified:true}}
 })})
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  let current=previous,connected=true
  const requests=[],unexpected=[]
  await c.route('**/*',async route=>{
   const q=route.request(),h=q.headers()
   if(q.url().startsWith(origin+'/'))return route.fulfill({body:current,contentType:'text/html'})
   if(q.url()==='https://stormborngames.netlify.app/.netlify/functions/progress'){
    if(!connected)return route.abort('internetdisconnected')
    const response=await progress(new Request(q.url(),{method:q.method(),headers:{...h,origin},body:q.postData()||undefined}))
    return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()})
   }
   if(q.url()!==api){unexpected.push(q.url());return route.abort()}
   if(q.method()==='OPTIONS')return route.fulfill({status:204,headers:cors})
   if(!connected)return route.abort('internetdisconnected')
   assert.equal(h.origin,origin)
   const body=q.postDataJSON();requests.push(body)
   return route.fulfill({json:await handle(db,body),headers:cors})
  })
  const p=await c.newPage(),errors=[]
  p.on('pageerror',e=>errors.push(e.message));p.on('dialog',d=>d.accept())
  const place=()=>p.evaluate(()=>{
   const b=document.querySelector('.piece')
   b.click()
   document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
  })
  await p.goto(origin+'/index.html?game=singapore')
  await place()
  assert.equal(await p.innerText('#count'),'1/5')
  for(const [key,value] of Object.entries(await p.evaluate(()=>({...localStorage}))))assert.equal(typeof value,'string',key)
  current=packaged // Replace the bundled HTML, but keep exactly the same WebView origin.
  await p.reload()
  assert.equal(await p.innerText('#count'),'1/5')
  assert.deepEqual(requests,[])
  await p.goto(origin+'/index.html?rankings=1')
  assert.match(await p.locator('#landing header').innerText(),/Works offline/)
  await p.tap('#swTabs button:nth-child(4)')
  await p.tap('#swCreate')
  const group=await p.inputValue('#swCode')
  assert.match(group,/^[0-9a-f]{24}$/)
  await p.getByText('Optional online competition',{exact:true}).tap()
  assert.equal(await p.inputValue('#swShare'),'group')
  // Current releases permit read-only standings before sharing consent.
  assert(requests.every(r=>r.action==='rank'))
  await p.tap('#swConnect')
  await p.tap('#swOnlineBoard')
  await p.waitForFunction(()=>document.querySelector('#swNote').textContent.includes('Last sync'))
  assert.equal(requests.at(-1).scope,group)
  connected=false
  await c.setOffline(true)
  await p.goto(origin+'/index.html?game=singapore')
  await p.tap("#reset")
  assert.equal(await p.innerText("#count"),"0/5")
  await p.evaluate(()=>document.querySelector('.piece').click())
  await p.waitForTimeout(650)
  for(let i=0;i<5;i++)await place()
  assert.equal(await p.innerText('#count'),'5/5')
  assert.equal(await p.evaluate(()=>Sync.pending(League.player).length),1)
  assert.equal(requests.filter(r=>r.action==='finish').length,0)
  await p.goto(origin+'/index.html?rankings=1')
  await p.selectOption('#swScope','online')
  connected=true
  await c.setOffline(false)
  await p.waitForFunction(()=>Sync.pending(League.player).length===0)
  await p.waitForSelector('#swTable .sw-row')
  const uploads=requests.filter(r=>r.action==='finish')
  assert.equal(uploads.length,1)
  assert.equal(uploads[0].scope,group)
  const received=requests.filter(r=>r.action==='rank').length
  await p.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await p.waitForFunction(()=>document.querySelector('#swNote').textContent.includes('Private group'))
  await delay(900)
  assert(requests.filter(r=>r.action==='rank').length>received)
  assert.deepEqual(unexpected,[])
  assert.deepEqual(errors,[])
  console.log('HTTPS localhost: old save retained, no sync before consent, private scope, offline queue and one delivery after reconnect, foreground refresh')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
