// Real client private sync with isolated existing progress handler and fake Blob
// store. The official URLs are intercepted in-process; no live service calls.
const fs=require('node:fs'),assert=require('node:assert/strict'),{chromium}=require('playwright')
const [webFile,appFile,oldFile]=process.argv.slice(2)
assert(webFile&&appFile)
const web='https://stormborngames.netlify.app',app='https://localhost'
;(async()=>{
 const {makeProgress}=await import('../netlify/functions/progress.mjs')
 const seg=await import('../storage/progress-segments.mjs')
 const db=new Map(),calls=[],unexpected=[]
 let revision=0
 const store={
  getWithMetadata:async k=>structuredClone(db.get(k)||null),
  setJSON:async(k,v,o={})=>{const prior=db.get(k);if(o.onlyIfNew&&prior||o.onlyIfMatch&&prior?.etag!==o.onlyIfMatch)return {modified:false};db.set(k,{data:structuredClone(v),etag:String(++revision)});return {modified:true}},
  delete:async k=>db.delete(k)
 }
 const backend=makeProgress({isEnabled:()=>true,getProgressStore:()=>store})
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 let native=fs.readFileSync(oldFile||appFile)
 const webBytes=fs.readFileSync(webFile)
 async function connect(origin,offline){
  const c=await b.newContext({hasTouch:true,isMobile:true,viewport:{width:390,height:844},serviceWorkers:'block'})
  await c.route('**/*',async r=>{
   const q=r.request(),u=new URL(q.url())
   if(u.origin===origin&&q.isNavigationRequest())return r.fulfill({body:origin===app?native:webBytes,contentType:'text/html'})
   if(u.origin===web&&u.pathname==='/.netlify/functions/progress'){
    const raw=q.postData(),start=performance.now()
    const res=await backend(new Request(q.url(),{method:q.method(),headers:{...q.headers(),origin},body:raw||undefined}))
    const parsed=raw?JSON.parse(raw):{}
    calls.push({origin,action:parsed.action||q.method(),status:res.status,bytes:raw?Buffer.byteLength(raw):0,elapsedMs:performance.now()-start})
    return r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:await res.text()})
   }
   if(u.origin===web&&u.pathname==='/.netlify/functions/rankings'){unexpected.push('ranking');return r.abort()}
   unexpected.push(q.url());return r.abort()
  })
  await c.setOffline(offline)
  const p=await c.newPage();p.on('dialog',d=>d.accept())
  return [c,p]
 }
 const cloud=()=>[...db.values()].find(x=>x.data?.snapshot)?.data.snapshot
 const oldLocal=p=>p.evaluate(()=>JSON.stringify({wallet:localStorage.getItem('sw.planet.solo'),pages:Object.fromEntries(Object.keys(localStorage).filter(k=>k.startsWith('sw.library.profiles/solo/')).sort().map(k=>[k,localStorage.getItem(k)]))}))
 try{
  const [ac,a]=await connect(app,true)
  await a.goto(app+'/index.html')
  const legacy=await a.evaluate(()=>{
   let id
   World.change(s=>{
    Economy.earn(s,'usa','fixture-old-usa',true)
    s.placed.usa={world:true,id:'usa',ms:1000,mode:'easy',misses:[],end:Date.now()}
    const item=USHeritagePack(SGE.get('usa').names).filter(x=>x.tier===0)[0]
    Economy.buy(s,[item],0,s.revision,()=>0);id=item.id
   })
   return {id,player:League.player.tag,coins:World.totals().s.coins}
  })
  const before=await oldLocal(a)
  native=fs.readFileSync(appFile);await a.goto(app+'/index.html?upgrade=1')
  assert.equal(await oldLocal(a),before)
  const inserted=await a.evaluate(()=>{
   const ids=[]
   World.change(s=>{
    // Ordinary fixture of three complete 50-item shelves, using actual
    // existing box, fit and placement functions. Test-only funded wallet.
    s.coins=500000
    for(const country of ['puerto-rico','aland-islands','sint-maarten']){
     Economy.earn(s,country,'fixture-'+country,true)
     s.placed[country]={world:true,id:country,ms:1000,mode:'easy',misses:[],end:Date.now()}
     const meta=CollectionShelves.find(x=>x.country===country)
     for(let tier=0;tier<5;tier++){
      const items=FieldGuide.page(meta,tier,SGE.get(country).names)
      while(Economy.missing(s,items).length)Economy.buy(s,items,tier,s.revision,()=>0)
      for(const item of items){for(let j=0;j<item.count;j++)Economy.fit(s,item,j,j);Economy.place(s,item,country,item.locations[0].region);ids.push(item.id)}
     }
    }
   })
   return ids
  })
  assert.equal(new Set(inserted).size,150)
  await ac.setOffline(false)
  await a.evaluate(()=>ProgressCloud.sync())
  await a.waitForFunction(()=>ProgressCloud.linked()&&document.getElementById('swSaveBadge').textContent.includes('Online backup up to date'))
  const ordinary=cloud()
  assert(inserted.every(id=>ordinary.entries['sw.planet.solo'].items[id]?.location))
  assert(ordinary.entries['sw.planet.solo'].items[legacy.id].owned.length===2)
  const ordinaryBytes=Buffer.byteLength(JSON.stringify(ordinary))
  assert(ordinaryBytes<249000)
  const code=(await a.evaluate(()=>ProgressCloud.pair())).code
  const [wc,w]=await connect(web,false);await w.goto(web+'/')
  await w.evaluate(code=>ProgressCloud.redeem(code),code)
  await w.waitForURL(u=>u.searchParams.get('transferred')==='1')
  await w.waitForFunction(()=>ProgressCloud.linked())
  const recovered=await w.evaluate(ids=>ids.every(id=>World.totals().s.items[id]?.location),inserted)
  assert(recovered)
  assert.equal(await w.evaluate(()=>League.player.tag),legacy.player)
  assert.equal(await w.evaluate(id=>World.totals().s.items[id].owned.length,legacy.id),2)
  // A new isolated ordinary delta from the Android origin contains another
  // new-range item, and the website can recover the unchanged protocol.
  await ac.setOffline(true)
  const deltaItem=await a.evaluate(()=>{
   let id
   World.change(s=>{
    const meta=CollectionShelves.find(m=>m.country==='anguilla')
    const item=FieldGuide.page(meta,0,SGE.get('anguilla').names)[0]
    Economy.buy(s,[item],0,s.revision,()=>0);id=item.id
   })
   return id
  })
  await ac.setOffline(false);await a.evaluate(()=>ProgressCloud.sync())
  await a.waitForFunction(()=>document.getElementById('swSaveBadge').textContent.includes('Online backup up to date'))
  assert.equal(cloud().entries['sw.planet.solo'].items[deltaItem].owned.length,2)
  assert(calls.some(r=>r.action==='put'&&r.status===200))
  // The prior 250KB regression now negotiates a successful bounded v2 full save.
  await ac.setOffline(true)
  const full=await a.evaluate(async()=>{
   World.change(s=>{
    for(const meta of CollectionShelves)for(let i=0;i<meta.count;i++){
     const id=meta.first+i,count=Economy.config.tiers[Math.floor(i/10)].count
     if(!s.items[id])s.items[id]={count,owned:Array.from({length:count},(_,j)=>j),fixed:[],version:1}
    }
   })
   const raw=JSON.stringify(Backup.cloudSnapshot()),digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw))
   return {hash:Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join(''),bytes:new TextEncoder().encode(raw).byteLength,count:Object.keys(Backup.cloudSnapshot().entries['sw.planet.solo'].items).length}
  })
  assert.equal(full.count,11950);assert(full.bytes>250000)
  await ac.setOffline(false);await a.evaluate(()=>ProgressCloud.sync())
  await a.waitForFunction(()=>document.getElementById('swSaveBadge').textContent.includes('Online backup up to date'))
  const after=await a.evaluate(async()=>{const raw=JSON.stringify(Backup.cloudSnapshot()),digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(raw));return {hash:Array.from(new Uint8Array(digest)).map(x=>x.toString(16).padStart(2,'0')).join(''),bytes:new TextEncoder().encode(raw).byteLength,count:Object.keys(Backup.cloudSnapshot().entries['sw.planet.solo'].items).length}})
  assert.deepEqual(after,full,'Large local save changed during v2 upload')
  const [key,row]=[...db.entries()].find(([k])=>/^save\/[A-Za-z0-9_-]{22}$/.test(k))
  assert(row.data.segmented&&!row.data.snapshot)
  const stored=await seg.materialize(store,key.slice(5),row.data.segmented)
  const local=await a.evaluate(()=>Backup.cloudSnapshot())
  assert.equal(seg.core.canonical(stored),seg.core.canonical(local))
  assert(calls.some(r=>r.action==='commit'&&r.status===200))
  assert(calls.every(r=>r.bytes<250000))
  assert.deepEqual(unexpected,[])
  console.log(JSON.stringify({ordinaryItems:150,ordinarySnapshotBytes:ordinaryBytes,ordinaryCreateAndDeltaPass:true,pairedWebRestorePass:true,largeLocal:full,largeV2SyncPass:true,localByteIdentical:true,cloudExact:true,requests:calls}))
  await ac.close();await wc.close()
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
