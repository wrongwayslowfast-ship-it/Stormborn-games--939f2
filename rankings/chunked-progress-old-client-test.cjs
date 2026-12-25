// Actual previous Android bundle on the same private account after a modern
// device commits a segmented save. All requests intercepted, no live records.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const oldFile=process.argv[2];assert(oldFile)
const web='https://stormborngames.netlify.app',app='https://localhost'
;(async()=>{
 const {makeProgress}=await import('../netlify/functions/progress.mjs')
 const seg=await import('../storage/progress-segments.mjs'),records=new Map(),calls=[]
 let etag=0
 const store={getWithMetadata:async k=>structuredClone(records.get(k)||null),setJSON:async(k,v,o={})=>{const prior=records.get(k);if(o.onlyIfNew&&prior||o.onlyIfMatch&&prior?.etag!==o.onlyIfMatch)return {modified:false};records.set(k,{data:structuredClone(v),etag:String(++etag)});return {modified:true}},delete:async k=>records.delete(k)}
 const backend=makeProgress({isEnabled:()=>true,getProgressStore:()=>store})
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'});await c.setOffline(true)
  await c.route('**/*',async r=>{
   const q=r.request(),url=new URL(q.url())
   if(url.origin===app&&q.isNavigationRequest())return r.fulfill({path:oldFile,contentType:'text/html'})
   if(url.origin===web&&url.pathname==='/.netlify/functions/progress'){
    const raw=q.postData(),input=JSON.parse(raw||'{}'),res=await backend(new Request(q.url(),{method:q.method(),headers:{...q.headers(),origin:app},body:raw||undefined})),text=await res.text()
    calls.push({action:input.action,protocol:input.protocol||1,status:res.status,text})
    return r.fulfill({status:res.status,headers:Object.fromEntries(res.headers),body:text})
   }
   return r.abort()
  })
  const p=await c.newPage();await p.goto(app+'/index.html')
  await p.evaluate(()=>World.change(s=>Economy.earn(s,'usa','old-fixture',true)))
  await c.setOffline(false);await p.evaluate(()=>ProgressCloud.sync())
  await p.waitForFunction(()=>ProgressCloud.linked()&&document.getElementById('swSaveBadge').textContent.includes('Online backup up to date'))
  const old=await p.evaluate(()=>Backup.cloudSnapshot()),credential=await p.evaluate(()=>JSON.parse(localStorage.getItem('sw.progress.link.v1')).credential)
  // A modern authorized peer commits v2; the old installed APK is unchanged.
  const updated=structuredClone(old),wallet=updated.entries['sw.planet.solo']
  const ranges=require('../storage/progress-catalog-limits.json').ranges
  for(const r of ranges)for(let i=0;i<r.count;i++){const count=[4,8,12,16,25][Math.floor(i/10)];wallet.items[r.first+i]={count,owned:[0],fixed:[],version:1}}
  const plan=seg.encode(updated),request=async(action,args={})=>{const res=await backend(new Request(web+'/.netlify/functions/progress',{method:'POST',headers:{'Content-Type':'application/json',authorization:'Bearer '+credential,origin:web},body:JSON.stringify({action,protocol:2,...args})}));assert.equal(res.status,200);return res.json()}
  await c.setOffline(true)
  const stage=await request('begin',{baseVersion:1,manifest:plan.manifest})
  for(const h of stage.missing)await request('chunk-put',{transfer:stage.transfer,baseVersion:1,hash:h,data:plan.chunks.get(h)})
  await request('commit',{transfer:stage.transfer,baseVersion:1})
  // The old client has a legitimate newer local edit, but must not send a
  // truncated legacy put or overwrite any full v2 cloud data.
  await p.evaluate(()=>World.change(s=>Economy.earn(s,'usa','old-offline-second',true)))
  const before=await p.evaluate(()=>Backup.cloudSnapshot())
  await c.setOffline(false);await p.evaluate(()=>ProgressCloud.sync())
  await p.waitForFunction(()=>document.getElementById('swSaveBadge').textContent.includes('Online save unavailable. Progress is still on this device.'))
  assert.equal(seg.core.canonical(await p.evaluate(()=>Backup.cloudSnapshot())),seg.core.canonical(before))
  const root=records.get('save/'+credential.split('.')[0]).data
  assert.equal(root.version,2)
  assert.equal(seg.core.canonical(await seg.materialize(store,credential.split('.')[0],root.segmented)),seg.core.canonical(updated))
  assert(calls.some(r=>r.protocol===1&&r.action==='get'&&r.status===426&&JSON.parse(r.text).error==='client-update-required'))
  assert(!calls.some(r=>r.action==='put'))
  console.log('PASS real previous Android bundle receives HTTP 426 explicit protocol update-required (legacy UI generic local-preserved notice), retains exact offline progress and never submits legacy overwrite')
  await c.close()
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
