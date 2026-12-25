// Actual shipped client and real production handler with isolated synthetic
// Netlify-compatible CAS adapter. All website/Android requests intercepted.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const [webFile,appFile,oldFile]=process.argv.slice(2)
assert(webFile&&appFile)
const web='https://stormborngames.netlify.app',app='https://localhost'
const norm=v=>JSON.stringify(v,(_,x)=>x&&typeof x==='object'&&!Array.isArray(x)?Object.fromEntries(Object.keys(x).sort().map(k=>[k,x[k]])):x)
const sha=v=>createHash('sha256').update(norm(v)).digest('hex')
;(async()=>{
 const {makeProgress}=await import('../netlify/functions/progress.mjs')
 const seg=await import('../storage/progress-segments.mjs')
 const records=new Map(),calls=[],unexpected=[]
 let etag=0,interrupt=true,rateWrite=true,rateRead=true,interruptRead=true,asset=fs.readFileSync(oldFile||appFile)
 const store={
  async getWithMetadata(k){return structuredClone(records.get(k)||null)},
  async setJSON(k,data,o={}){
   const prior=records.get(k)
   if(o.onlyIfNew&&prior||o.onlyIfMatch&&prior?.etag!==o.onlyIfMatch)return {modified:false}
   records.set(k,{data:structuredClone(data),etag:String(++etag)});return {modified:true}
  },
  async delete(k){records.delete(k)}
 }
 const backend=makeProgress({isEnabled:()=>true,getProgressStore:()=>store})
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 const webBytes=fs.readFileSync(webFile)
 async function attach(origin,offline){
  const c=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},serviceWorkers:'block'})
  await c.route('**/*',async r=>{
   const q=r.request(),u=new URL(q.url())
   if(u.origin===origin&&q.isNavigationRequest())return r.fulfill({body:origin===app?asset:webBytes,contentType:'text/html'})
   if(u.origin===web&&u.pathname==='/.netlify/functions/progress'){
    const raw=q.postData(),input=raw?JSON.parse(raw):{},start=performance.now()
    if((input.action==='chunk-put'&&!interrupt&&rateWrite)||(input.action==='chunk-get'&&rateRead)){
     if(input.action==='chunk-put')rateWrite=false;else rateRead=false
     calls.push({origin,action:input.action,status:429,requestBytes:Buffer.byteLength(raw),responseBytes:22,at:Date.now(),ms:0})
     return r.fulfill({status:429,headers:{'Content-Type':'application/json','Retry-After':'1','Access-Control-Allow-Origin':origin,'Access-Control-Expose-Headers':'Retry-After'},json:{error:'rate-limit'}})
    }
    const reply=await backend(new Request(q.url(),{method:q.method(),headers:{...q.headers(),origin},body:raw||undefined}))
    const text=await reply.text()
    calls.push({origin,action:input.action||q.method(),status:reply.status,requestBytes:raw?Buffer.byteLength(raw):0,responseBytes:Buffer.byteLength(text),at:Date.now(),ms:performance.now()-start,
     missing:input.action==='begin'||input.action==='create-begin'?JSON.parse(text).missing?.length:undefined})
    if(input.action==='chunk-put'&&reply.status===200&&interrupt){interrupt=false;return r.abort()}
    if(input.action==='chunk-get'&&reply.status===200&&interruptRead){interruptRead=false;return r.abort()}
    return r.fulfill({status:reply.status,headers:Object.fromEntries(reply.headers),body:text})
   }
   unexpected.push(q.url());return r.abort()
  })
  await c.setOffline(offline)
  const p=await c.newPage();p.on('dialog',d=>d.accept())
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  return {c,p,errors}
 }
 const rootRecord=()=>[...records.entries()].find(([k])=>/^save\/[A-Za-z0-9_-]{22}$/.test(k))
 const published=async()=>{const [key,row]=rootRecord();return row.data.segmented?await seg.materialize(store,key.slice(5),row.data.segmented):row.data.snapshot}
 const badge=(p,text)=>p.waitForFunction(t=>document.getElementById('swSaveBadge')?.textContent.includes(t),text,{timeout:30000})
 const capture=async p=>{await p.waitForFunction(()=>typeof World!=='undefined'&&typeof InventoryLibrary!=='undefined'&&document.readyState==='complete');return p.evaluate(()=>Backup.cloudSnapshot())}
 const getDigest=p=>p.evaluate(async()=>{
  const raw=ProgressSegmentsCore.canonical(Backup.cloudSnapshot()),d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
  return {hash:[...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,'0')).join(''),bytes:new TextEncoder().encode(raw).length}
 })
 try{
  const A=await attach(app,true),a=A.p
  await a.goto(app+'/index.html')
  const oldItem=await a.evaluate(()=>{
   let id
   World.change(s=>{
    Economy.earn(s,'usa','legacy-usa',true)
    s.placed.usa={world:true,id:'usa',ms:1000,mode:'easy',misses:[],end:Date.now()}
    const item=USHeritagePack(SGE.get('usa').names).filter(x=>x.tier===0)[0]
    Economy.buy(s,[item],0,s.revision,()=>0);id=item.id
   })
   return id
  })
  await A.c.setOffline(false);await a.evaluate(()=>ProgressCloud.sync());await badge(a,'Online backup up to date')
  const old=await published()
  assert.equal(rootRecord()[1].data.version,1)
  assert.equal(old.entries['sw.planet.solo'].items[oldItem].owned.length,2)
  const originalTag=old.entries['sw.profiles'][0].tag
  await A.c.setOffline(true);asset=fs.readFileSync(appFile);await a.goto(app+'/index.html?upgrade=1')
  assert.equal(sha(await capture(a)),sha(old),'Explicit old-client save migrated unchanged')
  const fixture=await a.evaluate(()=>{
   const now=Date.now(),actual=[]
   World.change(s=>{
    s.coins=234567
    for(const meta of CollectionShelves){
     const country=meta.country,names=SGE.get(country).names
     if(!s.unlocked[country])Economy.earn(s,country,'full-test-'+country,!meta.polar)
     if(!meta.polar)s.placed[country]={id:country,world:true,ms:1000,mode:'easy',end:now,misses:[],hints:0}
     const items=country==='usa'?USHeritagePack(names):country==='vietnam'?VietnamPack():['canada','mexico'].includes(country)?GlobalHeritagePack(country,names):Economy.config.tiers.flatMap((t,n)=>FieldGuide.page(meta,n,names))
     for(const item of items){
      const owned=Array.from({length:item.count},(_,i)=>i)
      s.items[item.id]={count:item.count,owned,fixed:owned.slice(),version:1,completed:now}
      Economy.place(s,item,country,item.locations[0].region)
      actual.push(item.id)
     }
    }
   })
   const runs=SGE.list().map((g,i)=>({id:g.id,attempt:'full-run-'+i,first:true,hints:0,misses:[],mode:'easy',end:now,ms:1000+i}))
   League.put('runs.solo',runs)
   for(const r of runs)SGE.write(League.store,'stormborn.record.'+r.id+'.easy',{seconds:r.ms/1000})
   return {count:actual.length,unique:new Set(actual).size,coins:World.totals().s.coins,placed:World.totals().placed.length,records:runs.length}
  })
  assert.deepEqual([fixture.count,fixture.unique,fixture.placed,fixture.records],[11950,11950,237,246])
  const full=await capture(a),before=await getDigest(a)
  assert(before.bytes>250000&&before.bytes<5000000)
  await A.c.setOffline(false);await a.evaluate(()=>ProgressCloud.sync())
  await badge(a,'Could not reach')
  assert.equal(rootRecord()[1].data.version,1)
  assert.equal(sha(await published()),sha(old),'Interrupted upload exposed partial or replaced old cloud save')
  assert.deepEqual(await getDigest(a),before,'Interrupted upload modified local progress')
  assert(rootRecord()[1].data.pending)
  const acceptedBefore=calls.filter(r=>r.action==='chunk-put'&&r.status===200).length
  await A.c.setOffline(true);await a.reload();await A.c.setOffline(false)
  await a.evaluate(()=>ProgressCloud.sync());await badge(a,'Online backup up to date')
  const root=rootRecord()[1].data,committed=await published()
  assert.equal(root.version,2);assert(root.segmented&&!root.snapshot)
  assert.equal(sha(committed),sha(full))
  assert.equal(committed.entries['sw.profiles'][0].tag,originalTag)
  assert.deepEqual(await getDigest(a),before)
  const initialWrites=calls.filter(r=>r.action==='chunk-put'&&r.status===200).length
  assert.equal(acceptedBefore,1)
  assert.equal(initialWrites,new Set(root.segmented.groups.flatMap(g=>g.parts.map(p=>p.hash))).size,'Resumable upload re-sent already stored chunk')
  const compact=await a.evaluate(()=>JSON.parse(localStorage.getItem('sw.progress.base.v1')))
  assert(compact.manifest&&!compact.snapshot)
  console.log('PASS actual v1→v2 full wallet migration, lost chunk response, resumable retry, atomic publication',JSON.stringify({fixture,before,initialWrites,parts:root.segmented.groups.flatMap(g=>g.parts).length,baseLocalBytes:Buffer.byteLength(JSON.stringify(compact)),maxRequest:Math.max(...calls.map(r=>r.requestBytes)),maxResponse:Math.max(...calls.map(r=>r.responseBytes))}))
  // Pair the other platform; full exact inventory is restored to staged local
  // pages (not a giant flat wallet) and can be edited after restore.
  const code=(await a.evaluate(()=>ProgressCloud.pair())).code
  const W=await attach(web,false),w=W.p
  await w.goto(web+'/')
  const receiverBefore=await getDigest(w)
  // Lost response while downloading: no restore happens before every part
  // is verified. Retrying the same code/generation resumes safely.
  await assert.rejects(w.evaluate(code=>ProgressCloud.redeem(code),code))
  assert.deepEqual(await getDigest(w),receiverBefore)
  await w.evaluate(code=>ProgressCloud.redeem(code),code)
  await w.waitForURL(u=>u.searchParams.get('transferred')==='1')
  await w.waitForFunction(()=>ProgressCloud.linked())
  const recovered=await capture(w)
  assert.equal(sha(recovered.entries['sw.planet.solo']),sha(full.entries['sw.planet.solo']))
  assert.equal(sha(recovered.entries['sw.runs.solo']),sha(full.entries['sw.runs.solo']))
  assert.equal(recovered.entries['sw.profiles'][0].tag,originalTag)
  assert.equal(await w.evaluate(()=>Object.keys(World.totals().s.items).length),11950)
  assert(await w.evaluate(()=>!!League.get('planet.solo').library),'Restored wallet must be segmented on device')
  console.log('PASS website paired full 11,950-item restoration, exact item IDs/wallet/placements/runs/player, segmented local pages')
  // Offline one-item update from the website; only its content bucket is sent.
  await W.c.setOffline(true)
  const updateId=538001
  await w.evaluate(id=>World.change(s=>{s.items[id].completed++}),updateId)
  const updated=await capture(w),beforeDelta=calls.filter(r=>r.action==='chunk-put').length
  await W.c.setOffline(false);await w.evaluate(()=>ProgressCloud.sync())
  await w.waitForFunction(()=>JSON.parse(localStorage.getItem('sw.progress.base.v1')).version===3)
  const changedWrites=calls.filter(r=>r.action==='chunk-put').length-beforeDelta
  assert.equal(changedWrites,1,'One-item edit should reuse unchanged chunks')
  assert.equal(sha(await published()),sha(updated))
  // Receiving old full local collection may need changed pages only.
  const appReload=a.waitForEvent('framenavigated',f=>f===a.mainFrame())
  await a.evaluate(()=>ProgressCloud.sync());await appReload
  await a.waitForFunction(()=>typeof InventoryLibrary!=='undefined'&&typeof World!=='undefined'&&JSON.parse(localStorage.getItem('sw.progress.base.v1')).version===3)
  assert.equal(sha((await capture(a)).entries['sw.planet.solo']),sha(updated.entries['sw.planet.solo']))
  console.log('PASS offline one-item edit, exactly one uploaded chunk, exact full old-device refresh')
  for(const action of ['chunk-put','chunk-get']){
   const limited=calls.find(r=>r.action===action&&r.status===429)
   const next=calls.find(r=>r.action===action&&r.status===200&&r.at>=limited.at)
   assert(next.at-limited.at>=900,'Retry-After was not respected')
  }
  assert.equal(initialWrites,new Set(root.segmented.groups.flatMap(g=>g.parts.map(p=>p.hash))).size)
  // Both large devices edit offline. The second sees an explicit conflict,
  // and choosing one does not discard the other (bounded IndexedDB recovery).
  await A.c.setOffline(true);await W.c.setOffline(true)
  await a.evaluate(()=>World.change(s=>{s.items[526001].completed+=11}))
  await w.evaluate(()=>World.change(s=>{s.items[538001].completed+=22}))
  const appEdit=await capture(a),webEdit=await capture(w),appHash=sha(appEdit.entries['sw.planet.solo']),webHash=sha(webEdit.entries['sw.planet.solo'])
  assert.notEqual(appHash,webHash)
  await A.c.setOffline(false);await a.evaluate(()=>ProgressCloud.sync())
  await a.waitForFunction(()=>JSON.parse(localStorage.getItem('sw.progress.base.v1')).version===4)
  assert.equal(sha((await published()).entries['sw.planet.solo']),appHash)
  await W.c.setOffline(false);await w.evaluate(()=>ProgressCloud.sync())
  await badge(w,'Both devices changed')
  assert.equal(sha((await capture(w)).entries['sw.planet.solo']),webHash)
  assert.equal(sha((await published()).entries['sw.planet.solo']),appHash)
  await w.evaluate(()=>ProgressCloud.keepLocal())
  await w.waitForFunction(()=>JSON.parse(localStorage.getItem('sw.progress.base.v1')).version===5)
  assert.equal(sha((await published()).entries['sw.planet.solo']),webHash)
  assert.match(await w.evaluate(()=>localStorage.getItem('sw.transfer.previous')),/^@worlds-recovery-v2:/)
  await W.c.setOffline(true)
  const recoveryReload=w.waitForEvent('framenavigated',f=>f===w.mainFrame())
  await w.evaluate(()=>ProgressCloud.recover());await recoveryReload
  await w.waitForFunction(()=>typeof InventoryLibrary!=='undefined'&&typeof World!=='undefined'&&new URLSearchParams(location.search).get('transferred')==='1')
  assert.equal(sha((await capture(w)).entries['sw.planet.solo']),appHash)
  assert.equal(sha((await published()).entries['sw.planet.solo']),webHash)
  console.log('PASS HTTP429 read/write Retry-After, interrupted paired download with untouched receiver, both-device large conflict and IndexedDB recovery preserve both copies')
  assert.deepEqual(A.errors,[]);assert.deepEqual(W.errors,[]);assert.deepEqual(unexpected,[])
  assert(calls.every(r=>r.requestBytes<250000&&r.responseBytes<250000))
  console.log(JSON.stringify({passed:true,requests:calls.length,initialWrites,changedWrites,maxRequestBytes:Math.max(...calls.map(r=>r.requestBytes)),maxResponseBytes:Math.max(...calls.map(r=>r.responseBytes)),fullSnapshotBytes:before.bytes,items:11950,elapsedNetworkMs:calls.reduce((n,r)=>n+r.ms,0)}))
  await A.c.close();await W.c.close()
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
