// Authenticated caller supplies the already authorized per-account ID.
// Content refs are never accepted from the network; storage paths are scoped
// to the account and a server-generated random transaction.
import {createHash,randomBytes} from 'node:crypto'
import core from './progress-segments-core.js'
import limits from './progress-catalog-limits.json' with {type:'json'}
import Economy from '../planet/economy.js'
const {PART_BYTES,MAX_BYTES,MAX_PARTS,canonical,groups,validManifest,reassemble}=core
const ttl=10*60_000,grace=2*60_000,retiredBytes=10_000_000,retiredParts=MAX_PARTS*2
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
const idPattern=/^[A-Za-z0-9_-]{22}$/
const getRefs=m=>m?.groups?.flatMap(g=>g.parts)||[]
const uniq=refs=>[...new Map(refs.map(r=>[r.ref,r])).values()]
const pub=m=>({format:2,bytes:m.bytes,groups:m.groups.map(g=>({key:g.key,parts:g.parts.map(({hash,bytes})=>({hash,bytes}))}))})
const sign=m=>sha(Buffer.from(canonical(m)))
const ascii=b=>Buffer.from(b).toString('base64')
const decode=(data,part)=>{
 if(typeof data!=='string'||data.length>Math.ceil(PART_BYTES/3)*4||!/^([a-zA-Z0-9+/]{4})*([a-zA-Z0-9+/]{2}==|[a-zA-Z0-9+/]{3}=)?$/.test(data))throw Error('Invalid chunk encoding')
 const bytes=Buffer.from(data,'base64')
 if(ascii(bytes)!==data||bytes.length!==part.bytes||sha(bytes)!==part.hash)throw Error('Invalid chunk checksum')
 return bytes
}
const read=async(store,ref)=>store.getWithMetadata(ref,{type:'json',consistency:'strong'})
// Limit concurrent Blob calls (and memory), while avoiding a sequential
// network RTT for every part of a full save.
async function batch(values,fn,concurrency=8){
 const out=new Array(values.length);let at=0
 await Promise.all(Array.from({length:Math.min(values.length,concurrency)},async()=>{
  for(;;){const i=at++;if(i>=values.length)return;out[i]=await fn(values[i])}
 }))
 return out
}
const isRef=(r,id)=>r&&typeof r.ref==='string'&&idPattern.test(id)&&r.ref.startsWith('save-parts/'+id+'/')&&/^save-parts\/[A-Za-z0-9_-]{22}\/[A-Za-z0-9_-]{22}\/[a-f0-9]{64}$/.test(r.ref)&&r.ref.endsWith('/'+r.hash)
function encode(snapshot){
 const chunks=new Map(),list=[],total={n:0}
 for(const g of groups(snapshot)){
  const bytes=Buffer.from(g.text,'utf8'),parts=[]
  for(let i=0;i<bytes.length;i+=PART_BYTES){
   const chunk=bytes.subarray(i,i+PART_BYTES),hash=sha(chunk)
   chunks.set(hash,ascii(chunk));parts.push({hash,bytes:chunk.length});total.n+=chunk.length
  }
  list.push({key:g.key,parts})
 }
 const manifest={format:2,bytes:total.n,groups:list}
 if(!validManifest(manifest))throw Error('Snapshot exceeds segmented quota')
 return {manifest,chunks}
}
function sameManifest(a,b){return canonical(a)===canonical(b)}
function plan(id,manifest,version,owner,previous,now){
 if(!idPattern.test(id)||!validManifest(manifest))throw Error('Invalid manifest')
 const tx=randomBytes(16).toString('base64url')
 const reusable=new Map(getRefs(previous).map(r=>[r.hash,r]))
 const planned={format:2,bytes:manifest.bytes,groups:manifest.groups.map(g=>({key:g.key,parts:g.parts.map(p=>{
  const old=reusable.get(p.hash)
  return {...p,ref:old&&old.bytes===p.bytes&&isRef(old,id)?old.ref:'save-parts/'+id+'/'+tx+'/'+p.hash}
 })}))}
 return {tx,owner,baseVersion:version,expiresAt:now+ttl,fingerprint:sign(manifest),manifest:planned}
}
function pendingLive(p,version,now){return p&&p.baseVersion===version&&p.expiresAt>now}
function retirement(data,refs,now){
 const current=new Set(getRefs(data.segmented).map(r=>r.ref))
 const pending=new Set(getRefs(data.pending?.manifest).map(r=>r.ref))
 const retained=new Map((data.retired||[]).map(r=>[r.ref,r]))
 for(const r of uniq(refs))if(!current.has(r.ref)&&!pending.has(r.ref)&&!retained.has(r.ref))
  retained.set(r.ref,{ref:r.ref,hash:r.hash,bytes:r.bytes,after:now+grace})
 const list=[...retained.values()]
 if(list.length>retiredParts||list.reduce((n,r)=>n+r.bytes,0)>retiredBytes)return null
 const next={...data}
 if(list.length)next.retired=list;else delete next.retired
 return next
}
// One active staging lease. Retired staging refs have unique transaction keys,
// so later backups cannot reuse them. Never delete current/pending references.
async function prune(store,id,data,now){
 if(!data.retired?.length||typeof store.delete!=='function')return data
 const live=new Set([...getRefs(data.segmented),...getRefs(data.pending?.manifest)].map(r=>r.ref))
 const kept=(await batch(data.retired,async r=>{
  if(r.after>now||live.has(r.ref)||!isRef(r,id))return r
  try{await store.delete(r.ref);return null}catch{return r}
 })).filter(Boolean)
 if(kept.length===data.retired.length)return data
 const next={...data}
 if(kept.length)next.retired=kept;else delete next.retired
 return next
}
async function missing(store,id,planned,current){
 const old=new Set(getRefs(current).map(r=>r.ref))
 return (await batch(uniq(getRefs(planned)),async p=>{
  if(!isRef(p,id))throw Error('Invalid storage reference')
  if(old.has(p.ref))return null
  const row=await read(store,p.ref)
  if(!row)return p.hash
  decode(row.data?.data,p);return null
 })).filter(Boolean)
}
async function putChunk(store,id,pending,hash,data){
 const part=getRefs(pending.manifest).find(p=>p.hash===hash)
 if(!part||!isRef(part,id))return {error:'unknown-chunk'}
 decode(data,part)
 const existing=await read(store,part.ref)
 if(existing){decode(existing.data?.data,part);return {part,reused:true}}
 const put=await store.setJSON(part.ref,{data},{onlyIfNew:true})
 if(!put.modified){
  const row=await read(store,part.ref);if(!row)throw Error('Chunk write unavailable')
  decode(row.data?.data,part)
 }
 return {part,reused:!put.modified}
}
async function getChunk(store,id,manifest,hash){
 const part=getRefs(manifest).find(p=>p.hash===hash)
 if(!part||!isRef(part,id))return null
 const row=await read(store,part.ref)
 if(!row)throw Error('Missing committed chunk')
 decode(row.data?.data,part)
 return {hash,bytes:part.bytes,data:row.data.data}
}
async function materialize(store,id,m){
 if(!validManifest(pub(m)))throw Error('Invalid stored manifest')
 const texts=[],cache=new Map(),refs=uniq(getRefs(m))
 const bytes=await batch(refs,async part=>{
  if(!isRef(part,id))throw Error('Invalid storage reference')
  const r=await read(store,part.ref)
  return r?decode(r.data?.data,part):null
 })
 if(bytes.some(x=>x===null))return null
 refs.forEach((p,i)=>cache.set(p.ref,bytes[i]))
 for(const group of m.groups)texts.push({key:group.key,text:new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(group.parts.map(p=>cache.get(p.ref))))})
 const snapshot=reassemble(texts)
 if(!sameManifest(encode(snapshot).manifest,pub(m)))throw Error('Noncanonical committed manifest')
 return snapshot
}
function retiredTombstone(data,now){
 // No credentials or save content survive in the root; only server-generated
 // cleanup references. Deduplication makes delete safely repeatable.
 const refs=uniq([...getRefs(data.segmented),...getRefs(data.pending?.manifest),...(data.retired||[])])
 const staging=new Set(getRefs(data.pending?.manifest).map(r=>r.ref))
 // Keep a bounded deletion receipt for potentially in-flight staging writes.
 // Late chunk writers also check the tombstone and remove their own object.
 return refs.length?{deleted:true,retired:refs.map(r=>({ref:r.ref,hash:r.hash,bytes:r.bytes,after:staging.has(r.ref)?now+grace:now}))}:{deleted:true}
}
function validInventory(snapshot){
 const tier=[4,8,12,16,25],catalog=limits.ranges
 const profiles=new Set(snapshot.entries['sw.profiles'].map(p=>p.id))
 for(const [key,wallet] of Object.entries(snapshot.entries)){
  if(!key.startsWith('sw.planet.'))continue
  if(!/^sw\.planet\.(solo|[0-9a-f]{24})$/.test(key)||!profiles.has(key.slice(10)))return false
  try{Economy.validate(wallet)}catch{return false}
  if(!wallet.items||typeof wallet.items!=='object'||Array.isArray(wallet.items))return false
  const ids=Object.keys(wallet.items)
  if(ids.length>limits.catalogItems+limits.legacyUnknownPerProfile)return false
  let known=0,unknown=0
  for(const id of ids){
   if(!/^[0-9]{1,12}$/.test(id)||String(Number(id))!==id||!wallet.items[id]||typeof wallet.items[id]!=='object'||Array.isArray(wallet.items[id]))return false
   const numeric=Number(id),slot=wallet.items[id],range=catalog.find(r=>numeric>=r.first&&numeric<r.first+r.count)
   if(range)known++;else unknown++
   const count=range?tier[Math.floor((numeric-range.first)/10)]:25
   if(range&&slot.count!==undefined&&slot.count!==count)return false
   for(const field of ['owned','fixed']){
    const arr=slot[field]
    if(arr!==undefined&&(!Array.isArray(arr)||arr.length>count||new Set(arr).size!==arr.length||arr.some(n=>!Number.isInteger(n)||n<0||n>=count)))return false
   }
   if(Array.isArray(slot.fixed)&&Array.isArray(slot.owned)&&slot.fixed.some(n=>!slot.owned.includes(n)))return false
  }
  if(known>limits.catalogItems||unknown>limits.legacyUnknownPerProfile)return false
 }
 return true
}
export {core,encode,pub,sign,plan,pendingLive,retirement,prune,missing,putChunk,getChunk,materialize,retiredTombstone,validInventory,isRef,getRefs,uniq,read,decode,MAX_BYTES}
