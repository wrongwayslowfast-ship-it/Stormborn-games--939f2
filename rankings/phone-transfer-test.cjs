// Real game UI in two isolated browser storage origins; the native clipboard is simulated.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const {chromium}=require('playwright')
const web=fs.readFileSync(process.argv[2]), apk=fs.readFileSync(process.argv[3])
const domain='https://stormborngames.netlify.app', app='https://localhost'
;(async()=>{
 const {makeProgress}=await import('../netlify/functions/progress.mjs')
 const records=new Map();let generation=0,writes=0,clipboard='',confirmOK=true
 const store={
  getWithMetadata:async key=>structuredClone(records.get(key)||null),
  setJSON:async(key,data,opt)=>{
   const existing=records.get(key)
   if((opt.onlyIfNew&&existing)||(opt.onlyIfMatch&&existing?.etag!==opt.onlyIfMatch))return {modified:false}
   records.set(key,{data:structuredClone(data),etag:String(++generation)})
   return {modified:true}
  }
 }
 const endpoint=makeProgress({getProgressStore:()=>store,isEnabled:()=>true})
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const exterior=[],errs=[],logins=[]
  const options={viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'}
  const site=await browser.newContext(options), phone=await browser.newContext(options)
  for(const [ctx,origin,html] of [[site,domain,web],[phone,app,apk]]){
   await ctx.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url())
    if(url.pathname==='/.netlify/functions/progress'&&url.origin===domain){
     const body=req.postData(),input=body&&JSON.parse(body)
     if(input?.action==='put')writes++
     if(input?.action==='create'||input?.action==='redeem')logins.push(input.action)
     const result=await endpoint(new Request(req.url(),{method:req.method(),headers:{...req.headers(),origin},body:body||undefined}))
     return route.fulfill({status:result.status,headers:Object.fromEntries(result.headers),body:await result.text()})
    }
    if(url.origin===origin&&req.isNavigationRequest())return route.fulfill({body:html,contentType:'text/html'})
    exterior.push(req.url());return route.abort()
   })
  }
  await site.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:v=>window.saveClipboard(v)}}))
  await site.exposeFunction('saveClipboard',v=>{clipboard=v})
  await phone.addInitScript(()=>{window.Capacitor={getPlatform:()=>'android',isPluginAvailable:n=>['Clipboard','App'].includes(n),Plugins:{Clipboard:{read:async()=>({type:'text/plain',value:await window.readClipboard()})},App:{addListener:async(name,callback)=>{window.deliverAppLink=callback;return {remove:async()=>{}}},getLaunchUrl:async()=>({url:''})}}}})
  await phone.exposeFunction('readClipboard',()=>clipboard)
  const s=await site.newPage(),p=await phone.newPage()
  const watch=page=>{page.on('pageerror',e=>errs.push(e.message));page.on('dialog',d=>confirmOK?d.accept():d.dismiss())}
  const shown=(page,text)=>page.waitForFunction(v=>document.getElementById('swMoveStatus').textContent.includes(v),text)
  const open=async page=>{if(!await page.locator('#swMove').evaluate(el=>el.open))await page.locator('#swMoveTitle').tap()}
  for(const page of [p,s])watch(page)
  await s.goto(domain+'/?game=singapore')
  const play=page=>page.evaluate(()=>{
   const b=document.querySelector('.piece')
   b.click()
   document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
  })
  for(let i=0;i<5;i++)await play(s)
  assert.equal(await s.innerText('#count'),'5/5')
  await s.goto(domain+'/?game=world')
  await s.waitForSelector('body[data-game="world"]')
  await play(s)
  await s.waitForFunction(()=>World.totals().placed.includes('singapore'))
  await s.goto(domain+'/')
  await s.evaluate(()=>{const w=World.totals().s;w.items['1']={count:4,owned:[0,2],fixed:[0]};League.put('planet.solo',w)
    League.player.group='test-only-private-invite'
    League.put('profiles',League.profiles)
    localStorage['sw.builder.vietnam']=JSON.stringify({run:{consent:'test-only-consent',events:[],misses:[]},ms:124})})
  const expected=await s.evaluate(()=>World.totals().s)
  assert.equal(expected.coins,250)
  await s.locator('#swSendToApp').tap();await s.waitForFunction(()=>document.getElementById('swTransferStatus').textContent.includes('Transfer ready'))
  assert.match(clipboard,/^[A-Za-z0-9_.-]{30,160}$/)
  assert(!JSON.stringify([...records]).includes('test-only-private')&&!JSON.stringify([...records]).includes('test-only-consent'))
  await p.goto(app+'/index.html')
  await shown(p,'Progress synced')
  await p.evaluate(()=>{const w=World.totals().s;w.coins=42;League.put('planet.solo',w)})
  // App already has its own automatic cloud save, just like a real fresh installation.
  confirmOK=false
  const directLink=await s.locator('#swOpenApp').getAttribute('href')
  assert.equal(directLink,domain+'/app-link#restore='+clipboard)
  // Actual web-generated URI is delivered through the simulated native App plugin.
  await p.evaluate(url=>window.deliverAppLink({url}),directLink.replace('stormborngames.netlify.app','untrusted.invalid'))
  await p.evaluate(url=>window.deliverAppLink({url}),directLink.replace('https://','http://'))
  await p.evaluate(url=>window.deliverAppLink({url}),directLink.replace('/app-link','/restore-app.html'))
  assert.equal(logins.filter(x=>x==='redeem').length,0)
  await p.evaluate(url=>window.deliverAppLink({url}),directLink)
  await p.waitForFunction(()=>document.getElementById('swTransferStatus').textContent.includes('cancelled'))
  assert.equal(await p.evaluate(()=>World.totals().s.coins),42)
  confirmOK=true
  // The old Sync now button must also restore an entered code, not sync an empty profile.
  assert.equal(await p.locator('#swCloudSync').innerText(),'Restore entered code')
  await p.locator('#swCloudSync').tap()
  await shown(p,'Progress loaded')
  assert.deepEqual(await p.evaluate(()=>World.totals().s),expected)
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage['sw.builder.vietnam']).ms),124)
  assert.equal(await p.evaluate(()=>JSON.parse(localStorage['sw.transfer.previous']).entries['sw.planet.solo'].coins),42)
  assert.deepEqual(logins,['create','create','redeem','redeem'])
  await phone.setOffline(true)
  await p.goto(app+'/index.html?game=canada')
  await play(p)
  assert.equal(await p.innerText('#count'),'1/13')
  await p.close()
  const q=await phone.newPage();watch(q)
  await q.goto(app+'/index.html')
  await q.locator('#swResume').tap()
  await q.waitForURL(url=>url.searchParams.get("game")==="canada")
  assert.equal(await q.innerText('#count'),'1/13')
  assert.equal(await q.evaluate(()=>navigator.onLine),false)
  for(let i=1;i<13;i++)await play(q)
  assert.equal(await q.innerText('#count'),'13/13')
  assert.equal(await q.evaluate(()=>World.totals().s.coins),500)
  assert.equal(await s.evaluate(()=>World.totals().s.coins),250)
  const writesBeforeReconnect=writes
  await phone.setOffline(false)
  await q.goto(app+'/index.html')
  await shown(q,'Progress synced')
  assert.equal(writes,writesBeforeReconnect+1)
  await Promise.all([s.waitForEvent('load'),s.locator('#swCloudSync').tap()])
  await s.waitForFunction(()=>World.totals().s.coins===500)
  assert.equal(await s.evaluate(()=>World.totals().s.unlocked.canada),true)

  // Different offline edits to the same wallet must never be added or overwritten.
  await phone.setOffline(true)
  await q.evaluate(()=>{const w=World.totals().s;w.coins-=20;League.put('planet.solo',w)})
  await s.evaluate(()=>{const w=World.totals().s;w.coins-=100;League.put('planet.solo',w)})
  await open(s);await s.locator('#swCloudSync').tap();await shown(s,'Progress synced')
  await phone.setOffline(false);await shown(q,'Both devices changed')
  assert.equal(await q.evaluate(()=>World.totals().s.coins),480)
  assert.equal(await s.evaluate(()=>World.totals().s.coins),400)
  assert.equal(writes,writesBeforeReconnect+2)
  await q.locator('#swCloudUse').tap();await shown(q,'Progress loaded')
  assert.equal(await q.evaluate(()=>World.totals().s.coins),400)
  assert.equal(await q.evaluate(()=>JSON.parse(localStorage['sw.transfer.previous']).entries['sw.planet.solo'].coins),480)
  // Independent completions auto-merge. The same reward ID on both sides counts once.
  await phone.setOffline(true)
  const earn=(page,extra)=>page.evaluate(other=>{
   const state=World.totals().s
   Economy.earn(state,'vietnam','same-completion',true)
   if(other)Economy.earn(state,'mexico','another-completion',true)
   League.put('planet.solo',state)
  },extra)
  await earn(q,true)
  await earn(s,false)
  await open(s)
  await s.locator('#swCloudSync').tap();await shown(s,'Progress synced')
  await phone.setOffline(false)
  await q.waitForFunction(()=>World.totals().s.coins===900)
  assert.equal(await q.evaluate(()=>Object.hasOwn(World.totals().s.earned,'same-completion')),true)
  assert.deepEqual(exterior,[])
  assert.deepEqual(errs,[])
  console.log('PASS: live game UI, first-time pairing, private progress, offline resume/reconnect, one reward, preserved conflicting wallets, no leaderboard traffic.')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
