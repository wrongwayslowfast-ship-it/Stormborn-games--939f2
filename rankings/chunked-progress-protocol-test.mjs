// Versioned production endpoint against an isolated CAS emulator, no network.
import assert from 'node:assert/strict'
import {randomBytes,createHash} from 'node:crypto'
import {readFileSync} from 'node:fs'
import {makeProgress} from '../netlify/functions/progress.mjs'
import * as seg from '../storage/progress-segments.mjs'
import Economy from '../planet/economy.js'
const limits=JSON.parse(readFileSync(new URL('../storage/progress-catalog-limits.json',import.meta.url)))
const ranges=limits.ranges,atlas=JSON.parse(readFileSync(new URL('../planet/atlas.json',import.meta.url)))
const catalog=JSON.parse(readFileSync(new URL('./catalog.json',import.meta.url)))
const canonical=seg.core.canonical
let clock=1798150000000,etag=0,writes=0,reads=0,deletes=0,failRoot=false
const db=new Map(),metrics=[]
const store={
 async getWithMetadata(key){reads++;return structuredClone(db.get(key)||null)},
 async setJSON(key,value,opts={}){
  if(failRoot&&/^save\/[A-Za-z0-9_-]{22}$/.test(key)&&value.segmented&&!value.pending){failRoot=false;throw Error('simulated root interruption')}
  const prior=db.get(key)
  if(opts.onlyIfNew&&prior||opts.onlyIfMatch&&prior?.etag!==opts.onlyIfMatch)return {modified:false}
  db.set(key,{data:structuredClone(value),etag:String(++etag)});writes++;return {modified:true}
 },
 async delete(key){deletes++;db.delete(key)}
}
const endpoint='https://stormborngames.netlify.app/.netlify/functions/progress'
const api=makeProgress({getProgressStore:()=>store,now:()=>clock,isEnabled:()=>true})
async function call(action,params={},cred,protocol=2,origin='https://localhost'){
 const raw=JSON.stringify({action,...(protocol===2?{protocol}:{}),...params}),headers={'Content-Type':'application/json',origin}
 if(cred)headers.authorization='Bearer '+cred
 const t=performance.now(),r=await api(new Request(endpoint,{method:'POST',headers,body:raw})),text=await r.text()
 metrics.push({action,status:r.status,requestBytes:Buffer.byteLength(raw),responseBytes:Buffer.byteLength(text),ms:performance.now()-t})
 assert(Buffer.byteLength(text)<=250000,'Oversize response')
 return {status:r.status,data:JSON.parse(text),headers:r.headers}
}
const seed=()=>randomBytes(32).toString('base64url')
const root=cred=>db.get('save/'+cred.split('.')[0]).data
function snapshot(tag,full=false){
 const w=Economy.empty();w.coins=123456
 if(full){
  for(const id of Object.keys(atlas.geometry)){
   Economy.earn(w,id,'earn-'+id,true);w.placed[id]={id,world:true,ms:1000,mode:'easy',misses:[],hints:0,end:clock}
  }
  for(const range of ranges)for(let i=0;i<range.count;i++){
   const count=Economy.config.tiers[Math.floor(i/10)].count,owned=Array.from({length:count},(_,j)=>j)
   w.items[range.first+i]={count,owned,fixed:owned.slice(),version:1,completed:clock,location:{country:'usa',region:'FL',at:clock}}
  }
 }
 const entries={'sw.profiles':[{id:'solo',name:'QA',avatar:'',country:'',tag}],'sw.active':'solo','sw.planet.solo':w,'sw.runs.solo':full?catalog.map((r,i)=>({id:r.id,attempt:'qa-run-'+i,first:true,hints:0,misses:[],mode:'easy',ms:1000+i,end:clock})):[]}
 return {stormborn:1,entries}
}
async function prepare(cred,value,base){
 const plan=seg.encode(value)
 const r=await call('begin',{baseVersion:base,manifest:plan.manifest},cred)
 assert.equal(r.status,200);return {...plan,...r.data}
}
async function fill(cred,plan,skip=new Set()){
 for(const hash of plan.missing.filter(h=>!skip.has(h))){
  const r=await call('chunk-put',{transfer:plan.transfer,baseVersion:plan.version,hash,data:plan.chunks.get(hash)},cred)
  assert.equal(r.status,200);assert(r.data.accepted)
 }
}
async function fetchAll(cred,version,manifest){
 const texts=[],cache=new Map()
 for(const g of manifest.groups){
  const parts=[]
  for(const p of g.parts){
   if(!cache.has(p.hash)){
    const r=await call('chunk-get',{baseVersion:version,hash:p.hash},cred)
    assert.equal(r.status,200)
    cache.set(p.hash,seg.decode(r.data.data,p))
   }
   parts.push(cache.get(p.hash))
  }
  texts.push({key:g.key,text:new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(parts))})
 }
 return seg.core.reassemble(texts)
}
const same=(a,b)=>assert.equal(canonical(a),canonical(b))
const expect=async(p,status,error)=>{const r=await p;assert.equal(r.status,status);if(error)assert.equal(r.data.error,error);return r}
const old=snapshot('legacy'),oldCreate=await expect(call('create',{generation:seed(),snapshot:old},null,1),200)
const cred=oldCreate.data.credential
same(oldCreate.data.snapshot,old)
const other=(await expect(call('create',{generation:seed(),snapshot:snapshot('other')},null,1),200)).data.credential
// True full fixture and private auth/CORS failures.
const all=snapshot('legacy',true),plan=await prepare(cred,all,1)
assert.equal(all.entries['sw.planet.solo'].items[538001].count,4)
assert.equal(Object.keys(all.entries['sw.planet.solo'].items).length,11950)
const p=plan.manifest.groups[0].parts[0],first=plan.missing[0]
await expect(call('begin',{baseVersion:1,manifest:plan.manifest},cred,2,'https://evil.invalid'),403,'origin-denied')
await expect(call('chunk-put',{transfer:plan.transfer,baseVersion:1,hash:first,data:plan.chunks.get(first)},other),409,'upload-expired')
await expect(call('chunk-put',{transfer:plan.transfer,baseVersion:1,hash:first,data:plan.chunks.get(first)}),401,'not-authorized')
await expect(call('chunk-put',{transfer:plan.transfer,baseVersion:1,hash:first,data:'AAAA'},cred),400,'chunk-checksum')
await expect(call('chunk-put',{transfer:plan.transfer,baseVersion:1,hash:'0'.repeat(64),data:'AAAA'},cred),400,'unknown-chunk')
const firstResult=await expect(call('chunk-put',{transfer:plan.transfer,baseVersion:1,hash:first,data:plan.chunks.get(first)},cred),200)
assert.equal(firstResult.data.reused,false)
const dup=await expect(call('chunk-put',{transfer:plan.transfer,baseVersion:1,hash:first,data:plan.chunks.get(first)},cred),200)
assert.equal(dup.data.reused,true)
await expect(call('commit',{transfer:plan.transfer,baseVersion:1},cred),409,'chunks-missing')
same((await expect(call('get',{},cred,1),200)).data.snapshot,old)
const resumed=await prepare(cred,all,1)
assert.equal(resumed.transfer,plan.transfer);assert.equal(resumed.missing.length,plan.missing.length-1)
await fill(cred,resumed)
failRoot=true
await expect(call('commit',{transfer:plan.transfer,baseVersion:1},cred),503)
assert.equal(root(cred).version,1);same(root(cred).snapshot,old)
const committed=await expect(call('commit',{transfer:plan.transfer,baseVersion:1},cred),200)
assert.equal(committed.data.version,2)
assert(!root(cred).snapshot)
same(await fetchAll(cred,2,committed.data.manifest),all)
same((await expect(call('commit',{transfer:plan.transfer,baseVersion:1},cred),200)).data,committed.data)
await expect(call('get',{},cred,1),426,'client-update-required')
await expect(call('put',{baseVersion:2,snapshot:old},cred,1),426,'client-update-required')
await expect(call('pair',{},cred,1),426,'client-update-required')
await expect(call('chunk-get',{baseVersion:1,hash:p.hash},other),404,'chunk-not-found')
await expect(call('chunk-get',{baseVersion:1,hash:p.hash},cred),409,'conflict')
// Legacy pairing attempt cannot consume a modern pairing code.
const code=(await expect(call('pair',{},cred),200)).data.code
await expect(call('redeem',{code,generation:seed()},null,1),426,'client-update-required')
const receiver=seed(),peer=(await expect(call('redeem',{code,generation:receiver},null,2,'https://stormborngames.netlify.app'),200)).data
assert.equal(peer.version,2)
same((await expect(call('redeem',{code,generation:receiver},null),200)).data,peer)
await expect(call('redeem',{code,generation:seed()},null),410,'pairing-expired')
console.log('PASS auth/CORS, corrupt and unknown chunks, duplicate and missing chunk checks, interrupted CAS retained old v1, exact full 11,950 roundtrip and v1 update-required/pairing protection')
// One item edit only its stable group; concurrent different owner is locked,
// and stale version result contains only bounded current descriptor.
const edited=structuredClone(all);edited.entries['sw.planet.solo'].items[538001].completed++
const edit=await prepare(cred,edited,2);assert.equal(edit.missing.length,1)
await expect(call('begin',{baseVersion:2,manifest:seg.encode(all).manifest},peer.credential),409,'upload-in-progress')
await fill(cred,edit)
await expect(call('commit',{transfer:edit.transfer,baseVersion:2},cred),200)
assert.equal(root(cred).version,3)
const stale=await expect(call('begin',{baseVersion:2,manifest:seg.encode(all).manifest},peer.credential),409,'conflict')
assert.equal(stale.data.version,3)
same(await fetchAll(peer.credential,3,stale.data.manifest),edited)
// Malicious manifest ordering/over-quota and catalog-invalid item should reject.
const reversed=structuredClone(plan.manifest);reversed.groups.reverse()
await expect(call('begin',{baseVersion:3,manifest:reversed},cred),400,'invalid-manifest')
const wrong=structuredClone(edited);wrong.entries['sw.planet.solo'].items[538001].count=25
const wrongPlan=await prepare(cred,wrong,3);await fill(cred,wrongPlan)
await expect(call('commit',{transfer:wrongPlan.transfer,baseVersion:3},cred),400,'invalid-snapshot')
assert.equal(root(cred).version,3)
const over=structuredClone(edited)
for(let n=0;n<257;n++)over.entries['sw.planet.solo'].items[800000+n]={count:4,owned:[],fixed:[],version:1}
const tooMany=await prepare(cred,over,3);await fill(cred,tooMany)
await expect(call('commit',{transfer:tooMany.transfer,baseVersion:3},cred),400,'invalid-snapshot')
assert.equal(root(cred).version,3)
const wrongAlias=structuredClone(edited);wrongAlias.entries['sw.planet.solo'].items['000538001']={count:4,owned:[],fixed:[],version:1}
assert.throws(()=>seg.encode(wrongAlias))
console.log('PASS exactly one changed chunk, concurrent-device lease, stale revision conflict, manifest ordering, catalog count/rarity/ID quotas')
// Force corrupted staged blob and verify atomic old version retention.
const changed=structuredClone(edited);changed.entries['sw.planet.solo'].items[526001].completed++
const corrupt=await prepare(cred,changed,3);await fill(cred,corrupt)
const corruptRef=seg.getRefs(root(cred).pending.manifest).find(r=>r.hash===corrupt.missing[0]).ref
db.get(corruptRef).data.data='AAAA'
await expect(call('commit',{transfer:corrupt.transfer,baseVersion:3},cred),400,'invalid-chunked-snapshot')
assert.equal(root(cred).version,3)
same(await fetchAll(cred,3,seg.pub(root(cred).segmented)),edited)
// Pending lease replacement/cleanup, including legacy put racing a v2 stage.
const stalePending=corrupt.transfer
const safe=await prepare(cred,edited,3)
await expect(call('chunk-put',{transfer:stalePending,baseVersion:3,hash:corrupt.missing[0],data:corrupt.chunks.get(corrupt.missing[0])},cred),409,'upload-expired')
await expect(call('commit',{transfer:safe.transfer,baseVersion:3},cred),200)
assert.equal(root(cred).version,4)
const retiredBefore=root(cred).retired.length;assert(retiredBefore>0)
clock+=120001
await expect(call('get',{},cred),200)
assert((root(cred).retired||[]).length<retiredBefore)
assert(!db.has(corruptRef))
const legacy2=(await expect(call('create',{snapshot:snapshot('race')},null,1),200)).data.credential
const race=await prepare(legacy2,all,1)
await expect(call('put',{baseVersion:1,snapshot:snapshot('race-new')},legacy2,1),200)
await expect(call('commit',{transfer:race.transfer,baseVersion:1},legacy2),409,'conflict')
assert.equal(root(legacy2).snapshot.entries['sw.profiles'][0].tag,'race-new')
// Existing old oversized inline snapshot is readable by negotiated v2
// without destroying it, then can be converted after an authenticated commit.
const legacyBig=(await expect(call('create',{snapshot:old},null,1),200)).data.credential
db.get('save/'+legacyBig.split('.')[0]).data.snapshot=structuredClone(all)
await expect(call('get',{},legacyBig,1),426,'client-update-required')
const descriptor=(await expect(call('get',{},legacyBig),200)).data
same(await fetchAll(legacyBig,1,descriptor.manifest),all)
assert(root(legacyBig).snapshot)
const migrated=await prepare(legacyBig,edited,1);await fill(legacyBig,migrated)
await expect(call('commit',{transfer:migrated.transfer,baseVersion:1},legacyBig),200)
assert(!root(legacyBig).snapshot)
console.log('PASS corrupt staged part rejected, prior committed cloud exact, stale/cancelled stage, grace cleanup, old v1 write race and oversized legacy read/migration')
// A new large first provision is unpublished until commit, and same generation
// resumes after interruption. Check isolated profiles concurrent stress below.
const generation=seed(),big=seg.encode(all)
const create=(await expect(call('create-begin',{generation,manifest:big.manifest}),200)).data
assert.equal(create.version,0)
await expect(call('get',{},create.credential),409,'save-pending')
await expect(call('create',{generation,snapshot:old},null,1),409,'save-pending')
const createRetry=(await expect(call('create-begin',{generation,manifest:big.manifest}),200)).data
assert.equal(createRetry.credential,create.credential);assert.equal(createRetry.transfer,create.transfer)
await fill(create.credential,{...big,...create})
await expect(call('commit',{transfer:create.transfer,baseVersion:0},create.credential),200)
assert.equal(root(create.credential).version,1)
same((await expect(call('create-begin',{generation,manifest:big.manifest}),200)).data.manifest,big.manifest)
await expect(call('delete',{},peer.credential),403,'owner-required')
await expect(call('delete',{},cred),200)
await expect(call('get',{},cred),401,'not-authorized')
await expect(call('get',{},peer.credential),401,'not-authorized')
await expect(call('chunk-get',{baseVersion:4,hash:p.hash},cred),401,'not-authorized')
assert(root(cred).deleted)
console.log('PASS provisional first creation retry, atomic publication, owner-only deletion and revoked peer access')
const quota=(await expect(call('create',{snapshot:snapshot('quota')},null,1),200)).data.credential
let refused=false
for(let attempt=0;attempt<8;attempt++){
 const v=structuredClone(all)
 for(const slot of Object.values(v.entries['sw.planet.solo'].items))slot.completed+=attempt
 const q=await call('begin',{baseVersion:1,manifest:seg.encode(v).manifest},quota)
 if(q.status===429){refused=true;assert.equal(q.data.error,'cleanup-pending');break}
 assert.equal(q.status,200)
 const retired=root(quota).retired||[]
 assert(retired.reduce((n,r)=>n+r.bytes,0)<=10000000&&retired.length<=192)
}
assert(refused,'Repeated staging must reach bounded cleanup quota')
assert.equal(root(quota).version,1)
clock+=120001
await expect(call('get',{},quota),200)
assert((root(quota).retired||[]).length<192)
await expect(call('begin',{baseVersion:1,manifest:big.manifest},quota),200)
clock+=600001
await expect(call('get',{},quota),200)
assert(!root(quota).pending,'Expired active upload is retired without requiring a new upload')
console.log('PASS bounded repeated staging, cleanup grace, expired lease retirement and preserved cloud root')

// Concurrent isolated accounts. Small per-user test v2 snapshots are still
// validated wallets. Different account IDs may never reuse another's refs.
const stressStart=performance.now(),stress=await Promise.all(Array.from({length:25},async(_,i)=>{
 const v=snapshot('stress-'+i),w=v.entries['sw.planet.solo']
 for(let n=0;n<50;n++){const count=Economy.config.tiers[Math.floor(n/10)].count;w.items[538001+n]={count,owned:[0],fixed:[],version:1}}
 const p=seg.encode(v),r=(await expect(call('create-begin',{generation:seed(),manifest:p.manifest}),200)).data
 await fill(r.credential,{...p,...r})
 const done=(await expect(call('commit',{transfer:r.transfer,baseVersion:0},r.credential),200)).data
 same(await fetchAll(r.credential,1,done.manifest),v)
 return {id:r.credential.split('.')[0],refs:seg.getRefs(root(r.credential).segmented).map(x=>x.ref)}
}))
assert.equal(new Set(stress.map(x=>x.id)).size,25)
assert(stress.every(x=>x.refs.every(ref=>ref.startsWith('save-parts/'+x.id+'/'))))
assert.equal(new Set(stress.flatMap(x=>x.refs)).size,stress.flatMap(x=>x.refs).length)
const fullStress=await Promise.all(Array.from({length:3},async(_,i)=>{
 const v=snapshot('full-stress-'+i,true),p=seg.encode(v),r=(await expect(call('create-begin',{generation:seed(),manifest:p.manifest}),200)).data
 await fill(r.credential,{...p,...r})
 const done=(await expect(call('commit',{transfer:r.transfer,baseVersion:0},r.credential),200)).data
 same(await fetchAll(r.credential,1,done.manifest),v)
 return r.credential.split('.')[0]
}))
assert.equal(new Set(fullStress).size,3)
assert(metrics.every(x=>x.requestBytes<=250000&&x.responseBytes<=250000))
console.log(JSON.stringify({passed:true,fullItems:11950,fullManifestBytes:big.manifest.bytes,fullParts:big.manifest.groups.flatMap(g=>g.parts).length,oneItemChunks:edit.missing.length,
 isolatedOrdinaryUsers:25,isolatedFullUsers:3,stressWallMs:performance.now()-stressStart,requests:metrics.length,totalRequestBytes:metrics.reduce((n,x)=>n+x.requestBytes,0),totalResponseBytes:metrics.reduce((n,x)=>n+x.responseBytes,0),maxRequestBytes:Math.max(...metrics.map(x=>x.requestBytes)),maxResponseBytes:Math.max(...metrics.map(x=>x.responseBytes)),emulatorReads:reads,emulatorWrites:writes,emulatorDeletes:deletes,p95Ms:metrics.map(x=>x.ms).sort((a,b)=>a-b)[Math.floor(metrics.length*.95)]}))
