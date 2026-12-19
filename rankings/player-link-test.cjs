// Synthetic current-browser save and empty app, through the production UI and APIs.
// Only the OS browser-launch callback and storage handler are simulated.
const fs=require('node:fs')
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const origin='https://stormborngames.netlify.app',app='https://localhost'
function storage(){
 const map=new Map()
 let etag=0
 return {map,get:async(k)=>structuredClone(map.get(k)?.data??null),
  getWithMetadata:async(k)=>structuredClone(map.get(k)??null),
  setJSON:async(k,v,o={})=>{const row=map.get(k);if(o.onlyIfNew&&row||o.onlyIfMatch&&o.onlyIfMatch!==row?.etag)return {modified:false};map.set(k,{data:structuredClone(v),etag:String(++etag)});return {modified:true}}
 }
}
;(async()=>{
 const src=fs.readFileSync(process.argv[2]),bundle=fs.readFileSync(process.argv[3])
 const {makeProgress}=await import('../netlify/functions/progress.mjs')
 const {makePlayerLink}=await import('../netlify/functions/player-link.mjs')
 const save=storage(),relay=storage(),routes={progress:makeProgress({isEnabled:()=>true,getProgressStore:()=>save}),'player-link':makePlayerLink({store:()=>relay})}
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const errors=[],requests=[]
  let opened='',confirmText=''
  const device=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  const web=await b.newContext({serviceWorkers:'block',viewport:{width:390,height:844},isMobile:true,hasTouch:true})
  for(const [c,base,html] of [[web,origin,src],[device,app,bundle]]){
   await c.route('**/*',async r=>{
    const q=r.request(),url=new URL(q.url()),api=routes[url.pathname.split('/').at(-1)]
    if(url.origin===origin&&url.pathname.startsWith('/.netlify/functions/')&&api){
     const raw=q.postData()
     if(raw)requests.push(JSON.parse(raw).action)
     const result=await api(new Request(q.url(),{method:q.method(),headers:{...q.headers(),origin:base},body:raw||undefined}))
     return r.fulfill({body:await result.text(),status:result.status,headers:Object.fromEntries(result.headers)})
    }
    if(q.isNavigationRequest()&&url.origin===base)return r.fulfill({body:html,contentType:'text/html'})
    return r.abort()
   })
  }
  await device.exposeFunction('openTestChrome',url=>{opened=url})
  await device.addInitScript(()=>{window.Capacitor={isPluginAvailable:n=>n==='Browser',Plugins:{Browser:{open:({url})=>openTestChrome(url),addListener:async(_,cb)=>{window.testReturnFromChrome=cb;return {remove:async()=>{}}}}}}})
  const phone=await device.newPage(),s=await web.newPage()
  for(const p of [phone,s])p.on('pageerror',e=>errors.push(e.message))
  phone.on('dialog',d=>{confirmText=d.message();d.accept()})
  await s.goto(origin+'/')
  await s.evaluate(()=>{
   const w=World.totals().s
   for(const id of ['usa','canada','mexico','singapore','vietnam']){
    Economy.earn(w,id,'fixture-'+id,true)
    w.placed[id]={id,world:true,misses:[],ms:500}
   }
   Economy.earn(w,'usa','fixture-replay',true)
   League.put('planet.solo',w)
  })
  const sourceTag=await s.evaluate(()=>League.player.tag)
  await phone.goto(app+'/index.html')
  await phone.waitForFunction(()=>document.getElementById('swSaveBadge')?.textContent.includes('Online backup'))
  assert.equal(await phone.evaluate(()=>World.totals().s.coins),0)
  await phone.locator('#swConnectBrowser').tap()
  await phone.waitForFunction(()=>document.getElementById('swTransferStatus')?.textContent.includes('Approve the save'))
  assert.match(opened,/^https:\/\/stormborngames\.netlify\.app\/restore-app\.html\?device=1#connect=/)
  await s.goto(opened)
  assert.match(await s.locator('#restoreSource').innerText(),/1,500 coins · 5 countries placed/)
  assert.equal(new URL(s.url()).hash,'')
  assert.equal(await s.locator('#restorePrepare').innerText(),'Approve this website save')
  assert.equal(await phone.evaluate(()=>World.totals().s.coins),0)
  await s.locator('#restorePrepare').tap()
  await s.waitForFunction(()=>document.getElementById('restoreInfo')?.textContent.includes('Approved. Go back'))
  await phone.evaluate(()=>window.testReturnFromChrome())
  await phone.waitForFunction(()=>document.getElementById('swTransferStatus')?.textContent.includes('Restored: 1,500 coins'))
  assert.match(confirmText,/1,500 coins and 5 placed countries/)
  assert.equal(await phone.evaluate(()=>League.player.tag),sourceTag)
  assert.equal(await phone.evaluate(()=>World.totals().s.coins),1500)
  assert.equal(await s.evaluate(()=>World.totals().s.coins),1500)
  const profile=await phone.evaluate(()=>JSON.parse(localStorage.getItem('sw.progress.link.v1')).credential.split('.')[0])
  assert.equal(await s.evaluate(()=>JSON.parse(localStorage.getItem('sw.progress.link.v1')).credential.split('.')[0]),profile)
  assert.equal(requests.filter(a=>a==='redeem').length,1)
  assert.deepEqual(errors,[])
  // Reopen both ends: no extra adoption, no second restore, same online wallet.
  await phone.reload()
  assert.equal(await phone.evaluate(()=>World.totals().s.coins),1500)
  assert.equal(await phone.evaluate(()=>PlayerLink.pending()),false)
  assert.equal(requests.filter(a=>a==='redeem').length,1)
  // One new earn in each direction, without requesting another link.
  const earn=(id)=>{const w=World.totals().s;Economy.earn(w,id,'shared-'+id,true);League.put('planet.solo',w)}
  await phone.evaluate(earn,'canada')
  await phone.evaluate(()=>ProgressCloud.sync())
  await Promise.all([s.waitForEvent('load'),s.evaluate(()=>{void ProgressCloud.sync()})])
  assert.equal(await s.evaluate(()=>World.totals().s.coins),1750)
  await s.evaluate(earn,'vietnam')
  await s.evaluate(()=>ProgressCloud.sync())
  await Promise.all([phone.waitForEvent('load'),phone.evaluate(()=>{void ProgressCloud.sync()})])
  assert.equal(await phone.evaluate(()=>World.totals().s.coins),2000)
  console.log('PASS: app-origin browser approval, encrypted delivery, 1,500 coins and 5 countries, preserved website data, permanent shared profile through reload, no URL handoff, no clipboard.')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
