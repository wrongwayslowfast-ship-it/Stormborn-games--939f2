// Compiled Android-origin and website-origin Chromium contexts. Route all
// network requests locally; NO request reaches the live website or Google.
const assert=require('node:assert/strict'),fs=require('fs'),{chromium}=require('playwright'),{createHash}=require('node:crypto'),{performance}=require('node:perf_hooks')
const {handle}=require('./service.cjs'),db=require('./service-test.cjs')()
const website='https://worlds-isolated.test',app='https://localhost',official='https://stormborngames.netlify.app'
const assets={[website]:fs.readFileSync(process.argv[2]),[app]:fs.readFileSync(process.argv[3])}
const id=(x,n)=>createHash('sha256').update(x).digest('hex').slice(0,n)
const group=id('synthetic-private-family',24),now=Date.now()
const run=i=>({id:'singapore',mode:'normal',uid:id('run-'+i,24),attempt:id('attempt-'+i,24),first:true,end:now-1000,ms:5000+i*10,hints:0,misses:[],events:[0,1,2,3,4].map(j=>[j,j,Math.round((5000+i*10)*(j+1)/5)])})
const metrics={},records=[],unknown=[],errors=[]
;(async()=>{
 const {makeProgress}=await import('../netlify/functions/progress.mjs')
 const entries=new Map();let revision=0
 const progress=makeProgress({isEnabled:()=>true,getProgressStore:()=>({
  getWithMetadata:async key=>structuredClone(entries.get(key)||null),
  setJSON:async(key,data,o)=>{const old=entries.get(key);if(o.onlyIfNew&&old||o.onlyIfMatch&&old?.etag!==o.onlyIfMatch)return {modified:false};entries.set(key,{data:structuredClone(data),etag:String(++revision)});return {modified:true}}
 })})
 for(let i=0;i<105;i++){const token=id('synthetic-'+i,48);await handle(db,{action:'finish',token,scope:'world',run:run(i),name:'A'+String(i).padStart(3,'0')});if(i<3)await handle(db,{action:'finish',token,scope:group,run:run(i),name:'A'+String(i).padStart(3,'0')})}
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 const contexts=[]
 async function attach(origin,mobile){
  const c=await browser.newContext({viewport:mobile?{width:390,height:844}:{width:1000,height:840},isMobile:mobile,hasTouch:mobile,serviceWorkers:'block'})
  contexts.push(c)
  await c.route('**/*',async r=>{
   const q=r.request(),u=new URL(q.url())
   if(u.origin===origin&&q.isNavigationRequest())return r.fulfill({body:assets[origin],contentType:'text/html'})
   const cors={'access-control-allow-origin':origin,'access-control-allow-headers':'Content-Type','access-control-allow-methods':'POST, OPTIONS'}
   if(u.origin===official&&u.pathname==='/.netlify/functions/rankings'){
    if(q.method()==='OPTIONS')return r.fulfill({status:204,headers:cors})
    const input=q.postDataJSON(),t=performance.now()
    try{const result=await handle(db,input);records.push({origin,action:input.action,scope:input.scope,ms:performance.now()-t,status:200});return r.fulfill({json:result,headers:cors})}catch(e){return r.fulfill({status:e instanceof RangeError?400:503,headers:cors})}
   }
   if(u.origin===official&&u.pathname==='/.netlify/functions/progress'){
    const response=await progress(new Request(q.url(),{method:q.method(),headers:{...q.headers(),origin},body:q.postData()||undefined}))
    return r.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()})
   }
   // All other routes are blocked by construction.
   if(!['data:','blob:'].includes(u.protocol))unknown.push(q.url())
   return r.abort()
  })
  const p=await c.newPage();p.on('dialog',d=>d.accept());p.on('pageerror',e=>errors.push(e.message));return [c,p]
 }
 const waitRows=async(p,n)=>p.waitForFunction(n=>document.querySelectorAll('#swTable .sw-row').length===n,n)
 const play=page=>page.evaluate(()=>{const b=document.querySelector('.piece');b.click();document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))})
 try{
  const [aCtx,a]=await attach(app,true),[wCtx,w]=await attach(website,false)
  await a.goto(app+'/index.html?rankings=1');await w.goto(website+'/index.html?rankings=1')
  // Read-only boards already share isolated authoritative global standings.
  await Promise.all([waitRows(a,100),waitRows(w,100)])
  assert.equal(await a.locator('#swRankPage').innerText(),'1–100 / 105');assert.equal(await w.locator('#swRankPage').innerText(),'1–100 / 105')
  await a.locator('#swNextRank').click();await waitRows(a,5);assert.equal(await a.locator('#swRankPage').innerText(),'101–105 / 105')
  await a.locator('#swPrevRank').click();await waitRows(a,100)
  // Directly configure explicit synthetic consent, no external account.
  await a.evaluate(url=>Sync.configure(url,'world'),official)
  await aCtx.setOffline(true)
  await a.goto(app+'/index.html?game=singapore')
  await a.evaluate(()=>document.querySelector('.piece').click());await a.waitForTimeout(650)
  for(let i=0;i<5;i++)await play(a)
  assert.equal(await a.innerText('#count'),'5/5')
  assert.equal(await a.evaluate(()=>Sync.pending(League.player).length),1)
  const before=records.filter(x=>x.action==='finish').length
  const t=performance.now();await aCtx.setOffline(false);await a.waitForFunction(()=>Sync.pending(League.player).length===0)
  metrics.androidOfflineReconnectMs=performance.now()-t;assert.equal(records.filter(x=>x.action==='finish').length,before+1)
  // The cache immediately displays 105 existing players; wait for the real refresh to expose the newly synced player.
  await w.goto(website+'/index.html?rankings=1');await w.waitForFunction(()=>document.querySelector('#swRankPage')?.textContent==='1–100 / 106');await waitRows(w,100);assert.equal(await w.locator('#swRankPage').innerText(),'1–100 / 106')
  await w.locator('#swNextRank').click();await waitRows(w,6);assert.equal(await w.locator('#swRankPage').innerText(),'101–106 / 106')
  // Both origins join the same synthetic group with separate identities.
  for(const p of [a,w]){if(p===a)await p.goto(app+'/index.html?rankings=1');await p.evaluate(({url,g})=>{League.player.group=g;League.put('profiles',League.profiles);Sync.configure(url,g)}, {url:official,g:group});await p.reload();await waitRows(p,3)}
  // Website now completes a real offline puzzle and syncs on reconnect.
  await wCtx.setOffline(true);await w.goto(website+'/index.html?game=singapore')
  await w.evaluate(()=>document.querySelector('.piece').click());await w.waitForTimeout(650)
  for(let i=0;i<5;i++)await play(w)
  assert.equal(await w.innerText('#count'),'5/5');assert.equal(await w.evaluate(()=>Sync.pending(League.player).length),1)
  const t2=performance.now();await wCtx.setOffline(false);await w.waitForFunction(()=>Sync.pending(League.player).length===0)
  metrics.websiteOfflineReconnectMs=performance.now()-t2
  await a.locator('#swRefresh').click();await waitRows(a,4)
  assert.deepEqual(unknown,[]);assert.deepEqual(errors,[])
  assert(records.some(r=>r.origin===app&&r.scope==='world'&&r.action==='finish'))
  assert(records.some(r=>r.origin===website&&r.scope===group&&r.action==='finish'))
  console.log('PASS actual compiled 2 origins: global pagination, Android offline auto sync observed by website, website offline private-group sync observed by Android; all requests intercepted')
  const result={passed:true,environment:'Two compiled Chromium contexts; Android HTTPS localhost simulated, not native emulator',metrics,requests:records.length,unknown,errors}
  fs.writeFileSync(process.argv[4],JSON.stringify(result,null,2));console.log(JSON.stringify(result))
 }finally{await Promise.all(contexts.map(c=>c.close().catch(()=>{})));await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
