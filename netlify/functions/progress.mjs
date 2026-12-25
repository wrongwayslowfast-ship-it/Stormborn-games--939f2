import {createHash,hkdfSync,randomBytes,timingSafeEqual} from 'node:crypto'
import {getDeployStore,getStore} from '@netlify/blobs'
import * as segments from '../../storage/progress-segments.mjs'

const maxBytes=250_000
const pairingMs=5*60_000
const profileLimit=48
const supportedClients=new Set(['https://localhost','http://localhost'])
const localOrigins=new Set(['https://localhost','http://localhost','http://127.0.0.1'])
const random=n=>randomBytes(n).toString('base64url')
const digest=secret=>createHash('sha256').update(secret).digest('hex')
const matches=(a,b)=>typeof a==='string'&&/^[a-f0-9]{64}$/.test(a)&&timingSafeEqual(Buffer.from(a,'hex'),Buffer.from(b,'hex'))
// A generation seed is a 32-byte client-held secret, persisted before any request.
// Never store or return it; IDs and bearer credentials have separate HKDF contexts.
const generationPattern=/^[A-Za-z0-9_-]{43}$/
const generationKey=(seed,context,bytes)=>Buffer.from(hkdfSync('sha256',seed,'stormborn-worlds-progress-v1',context,bytes)).toString('base64url')
const credentialPattern=/^([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{43})$/
const pairingPattern=/^([A-Za-z0-9_-]{22})\.([A-Za-z0-9_-]{22})$/
const allowedKey=/^(sge\.session\.v1\.|stormborn\.record\.|sw\.(?:planet\.|builder\.|profiles$|active$|resume\.|runs\.|tried\.|player\.|daily\.session$))/
const forbidden=new Set(['__proto__','prototype','constructor'])
const object=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)
const clean=(o,depth=0)=>{
 if(depth>32)return false
 if(typeof o==='number')return Number.isFinite(o)
 if(!o||typeof o!=='object')return true
 return Object.entries(o).every(([k,v])=>!forbidden.has(k)&&clean(v,depth+1))
}
// Patches are accepted only against an exact, authenticated base version.
// Paths are bounded to entries, wallet fields, and individual item IDs.
function applyDelta(base,changes){
 if(!Array.isArray(changes)||!changes.length||changes.length>10000||!clean(changes))return null
 const next=structuredClone(base)
 for(const change of changes){
  if(!Array.isArray(change)||change.length<1||change.length>2)return null
  const [path,v]=change
  if(!Array.isArray(path)||!path.length||path.length>3||path.some(k=>typeof k!=='string'||forbidden.has(k)||k.length>200))return null
  if(!allowedKey.test(path[0])||path.length>1&&!/^sw\.planet\.(solo|[0-9a-f]{24})$/.test(path[0]))return null
  if(path.length===3&&(path[1]!=='items'||!/^\d{1,12}$/.test(path[2])))return null
  let node=next.entries
  for(const k of path.slice(0,-1)){
   if(!Object.hasOwn(node,k)||!object(node[k]))return null
   node=node[k]
  }
  if(change.length===1)delete node[path.at(-1)]
  else node[path.at(-1)]=v
 }
 return next
}
function validSnapshot(s,limit=maxBytes,entryLimit=1000){
 if(!object(s)||Object.keys(s).length!==2||s.stormborn!==1||!object(s.entries)||!clean(s))return false
 const entries=Object.entries(s.entries)
 if(entries.length>entryLimit||!entries.every(([k])=>k.length<=200&&allowedKey.test(k)))return false
 const profiles=s.entries['sw.profiles'],ids=new Set()
 if(!Array.isArray(profiles)||!profiles.length||profiles.length>profileLimit)return false
 for(const p of profiles){
  if(!object(p)||!['id','name','avatar','country','tag'].every(k=>typeof p[k]==='string')||
     Object.keys(p).some(k=>!['id','name','avatar','country','tag'].includes(k))||
     !/^(solo|[0-9a-f]{24})$/.test(p.id)||ids.has(p.id)||p.name.length>22||[p.avatar,p.country,p.tag].some(x=>x.length>64))return false
  ids.add(p.id)
 }
 if(!ids.has('solo')||('sw.active'in s.entries&&!ids.has(s.entries['sw.active'])))return false
 if(entries.some(([k,v])=>(k.includes('session')||k.includes('builder.'))&&object(v?.run)&&('consent'in v.run||'events'in v.run)))return false
 return Buffer.byteLength(JSON.stringify(s))<=limit-1024
}
class Failure extends Error{
 constructor(status,code){super(code);this.status=status;this.code=code}
}
async function body(request){
 const size=request.headers.get('content-length')
 if(size&&Number(size)>maxBytes)throw new Failure(413,'snapshot-too-large')
 if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))throw new Failure(415,'invalid-content-type')
 if(!request.body)throw new Failure(400,'invalid-request')
 const reader=request.body.getReader(),chunks=[]
 let count=0
 try{
  while(true){
   const {value,done}=await reader.read();if(done)break
   count+=value.length
   if(count>maxBytes){try{await reader.cancel()}catch{};throw new Failure(413,'snapshot-too-large')}
   chunks.push(value)
  }
 }finally{reader.releaseLock()}
 try{return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(Buffer.concat(chunks,count)))}
 catch{throw new Failure(400,'invalid-request')}
}
const prodOrigin='https://stormborngames.netlify.app'
const productionStore=request=>{
 const options={name:'stormborn-progress-v1',consistency:'strong'}
 return new URL(request.url).origin===prodOrigin?getStore(options):getDeployStore(options)
}
const key=id=>'save/'+id
const enabled=request=>new URL(request.url).origin==='https://stormborngames.netlify.app'&&process.env.STORMBORN_PROGRESS!=='disabled'
const isModern=input=>input.protocol===2
function legacyVisible(data){
 return !data.provisional&&!data.segmented&&validSnapshot(data.snapshot)
}
function publicData(data,modern){
 if(data.provisional)throw new Failure(409,'save-pending')
 if(data.segmented){
  if(!modern)throw new Failure(426,'client-update-required')
  return {version:data.version,manifest:segments.pub(data.segmented)}
 }
 if(legacyVisible(data))return {version:data.version,snapshot:data.snapshot}
 // A historical v1 delta could previously grow beyond 250 KB. Modern
 // clients can read that old snapshot incrementally; keep the old root
 // intact until a successful authenticated v2 commit.
 if(!modern)throw new Failure(426,'client-update-required')
 if(!validSnapshot(data.snapshot,segments.MAX_BYTES,segments.core.MAX_ENTRIES))throw new Failure(503,'progress-unavailable')
 return {version:data.version,manifest:segments.encode(data.snapshot).manifest}
}
function seedIdentity(generation){
 if(typeof generation!=='string'||!generationPattern.test(generation))throw new Failure(400,'invalid-generation')
 const seed=Buffer.from(generation,'base64url')
 if(seed.length!==32||seed.toString('base64url')!==generation)throw new Failure(400,'invalid-generation')
 const id=generationKey(seed,'profile-id',16),secret=generationKey(seed,'owner-credential',32)
 return {seed,id,secret,hash:digest(secret),credential:id+'.'+secret}
}
function requireManifest(m){
 if(!segments.core.validManifest(m))throw new Failure(400,'invalid-manifest')
}
async function beginStage(store,id,data,manifest,hash,now){
 requireManifest(manifest)
 let next=await segments.prune(store,id,data,now)
 const old=next.pending
 if(segments.pendingLive(old,next.version,now)&&matches(old.owner,hash)&&old.fingerprint===segments.sign(manifest))
  return {next,pending:old}
 if(segments.pendingLive(old,next.version,now)&&!matches(old.owner,hash))
  throw new Failure(409,'upload-in-progress')
 if(old){
  next={...next};delete next.pending
  next=segments.retirement(next,segments.getRefs(old.manifest),now)
  if(!next)throw new Failure(429,'cleanup-pending')
 }
 const pending=segments.plan(id,manifest,next.version,hash,next.segmented,now)
 return {next:{...next,pending},pending}
}
async function stageResponse(store,id,data,credential){
 const pending=data.pending
 return {version:data.version,transfer:pending.tx,expiresAt:pending.expiresAt,missing:await segments.missing(store,id,pending.manifest,data.segmented),...(credential?{credential}:{})}
}
async function cleanDeleted(store,id,row,now){
 if(!row?.data?.deleted||!row.data.retired?.length)return
 try{
  const cleaned=await segments.prune(store,id,row.data,now)
  if(cleaned!==row.data)await store.setJSON(key(id),cleaned,{onlyIfMatch:row.etag})
 }catch{/* A deleted account stays revoked; bounded cleanup metadata remains. */}
}

export function makeProgress({getProgressStore=productionStore,now=Date.now,isEnabled=enabled}={}){
 return async request=>{
  const location=new URL(request.url),origin=request.headers.get('origin')
  const trusted=!origin||origin===location.origin||supportedClients.has(origin)||
   (localOrigins.has(location.origin)&&localOrigins.has(origin))
  const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff',
   'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Expose-Headers':'Retry-After'})
  if(origin&&trusted)headers.set('Access-Control-Allow-Origin',origin)
  // All v2 manifests and data fragments fit the original per-call budget.
  const send=(status,payload)=>{
   if(Buffer.byteLength(JSON.stringify(payload))>maxBytes)throw new Failure(426,'client-update-required')
   return Response.json(payload,{status,headers})
  }
  const fail=(status,error)=>send(status,{error})
  if(!trusted)return fail(403,'origin-denied')
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(request.method!=='POST')return fail(405,'method-not-allowed')
  if(!isEnabled(request))return fail(503,'progress-unavailable')
  try{
   const input=await body(request)
   const v2actions=['create-begin','begin','chunk-put','chunk-get','commit']
   if(!object(input)||!['create','get','put','pair','redeem','delete',...v2actions].includes(input.action))return fail(400,'invalid-request')
   const {action,snapshot,baseVersion,knownVersion,generation,code}=input,modern=isModern(input)
   if(v2actions.includes(action)&&!modern)return fail(400,'invalid-protocol')
   if(action==='put'&&(input.changes===undefined?!validSnapshot(snapshot):snapshot!==undefined))return fail(400,'invalid-snapshot')
   if(action==='get'&&knownVersion!=null&&(!Number.isSafeInteger(knownVersion)||knownVersion<1))return fail(400,'invalid-version')
   if(['put','begin','chunk-get'].includes(action)&&(!Number.isSafeInteger(baseVersion)||baseVersion<1))return fail(400,'invalid-version')
   if(['begin','create-begin'].includes(action))requireManifest(input.manifest)
   const parsed=action==='redeem'?pairingPattern.exec(typeof code==='string'?code.trim():''):
    credentialPattern.exec(/^Bearer (.+)$/.exec(request.headers.get('authorization')||'')?.[1]||'')
   if(!['create','create-begin'].includes(action)&&!parsed)return fail(action==='redeem'?410:401,action==='redeem'?'pairing-expired':'not-authorized')
   const store=getProgressStore(request)
   if(action==='create-begin'){
    // Initial large save is provisional and has no published snapshot until
    // authenticated commit. The existing client-held generation secret is
    // used for the same deterministic account/owner on every retry.
    const {id,hash,credential}=seedIdentity(generation),blobKey=key(id)
    for(let attempts=0;attempts<6;attempts++){
     const row=await store.getWithMetadata(blobKey,{type:'json',consistency:'strong'})
     if(row?.data.deleted)return fail(410,'save-deleted')
     if(row&&!matches(row.data.owner,hash))return fail(503,'progress-unavailable')
     if(row?.data.version>0)return send(200,{credential,...publicData(row.data,true)})
     const data=row?.data||{version:0,provisional:true,owner:hash,devices:[hash]}
     const {next,pending}=await beginStage(store,id,data,input.manifest,hash,now())
     if(next===data|| (await store.setJSON(blobKey,next,row?{onlyIfMatch:row.etag}:{onlyIfNew:true})).modified)
      return send(200,await stageResponse(store,id,{...next,pending},credential))
    }
    return fail(503,'progress-unavailable')
   }
   if(action==='create'){
    if(generation!==undefined){
     const {id,hash,credential}=seedIdentity(generation),blobKey=key(id)
     const load=()=>store.getWithMetadata(blobKey,{type:'json',consistency:'strong'})
     let row=await load()
     if(!row){
      if(!validSnapshot(snapshot))return fail(400,'invalid-snapshot')
      const data={version:1,snapshot,owner:hash,devices:[hash]}
      if((await store.setJSON(blobKey,data,{onlyIfNew:true})).modified)
       return send(200,{credential,...publicData(data,modern)})
      row=await load()
     }
     if(!row)return fail(503,'progress-unavailable')
     if(row.data.deleted){await cleanDeleted(store,id,row,now());return fail(410,'save-deleted')}
     if(!matches(row.data.owner,hash))return fail(503,'progress-unavailable')
     return send(200,{credential,...publicData(row.data,modern)})
    }
    if(!validSnapshot(snapshot))return fail(400,'invalid-snapshot')
    const id=random(16),secret=random(32),data={version:1,snapshot,owner:digest(secret),devices:[digest(secret)]}
    if(!(await store.setJSON(key(id),data,{onlyIfNew:true})).modified)return fail(503,'progress-unavailable')
    return send(200,{credential:id+'.'+secret,...publicData(data,modern)})
   }
   const [,id,secret]=parsed,hash=digest(secret),blobKey=key(id)
   const conflict=data=>send(409,{error:'conflict',...publicData(data,modern)})
   for(let attempts=0;attempts<6;attempts++){
    const row=await store.getWithMetadata(blobKey,{type:'json',consistency:'strong'})
    if(!row)return fail(action==='redeem'?410:401,action==='redeem'?'pairing-expired':'not-authorized')
    if(!row.etag)return fail(503,'progress-unavailable')
    const data=row.data,options={onlyIfMatch:row.etag}
    if(data.deleted){await cleanDeleted(store,id,row,now());return fail(action==='redeem'?410:401,action==='redeem'?'pairing-expired':'not-authorized')}
    if(action==='redeem'){
     let deviceSecret
     if(generation!==undefined){
      const {seed}=seedIdentity(generation)
      deviceSecret=generationKey(seed,'redeem:'+code.trim(),32)
      if(data.devices.some(value=>matches(value,digest(deviceSecret))))return send(200,{credential:id+'.'+deviceSecret,...publicData(data,modern)})
     }else deviceSecret=random(32)
     if(!data.pairing||data.pairing.expiresAt<=now()||!matches(data.pairing.hash,hash))return fail(410,'pairing-expired')
     // Verify representation before consuming an older client's code.
     const view=publicData(data,modern)
     if(data.devices.length>=16)return fail(409,'device-limit')
     const devices=[...data.devices,digest(deviceSecret)]
     const {pairing,...rest}=data
     if((await store.setJSON(blobKey,{...rest,devices},options)).modified)
      return send(200,{credential:id+'.'+deviceSecret,...view})
     continue
    }
    if(!data.devices.some(value=>matches(value,hash)))return fail(401,'not-authorized')
    if(action==='delete'){
     if(!matches(data.owner??data.devices[0],hash))return fail(403,'owner-required')
     const tombstone=segments.retiredTombstone(data,now())
     if((await store.setJSON(blobKey,tombstone,options)).modified){
      await cleanDeleted(store,id,await store.getWithMetadata(blobKey,{type:'json',consistency:'strong'}),now())
      return send(200,{deleted:true})
     }
     continue
    }
    if(action==='get'){
     if(modern&&(data.retired?.some(r=>r.after<=now())||data.pending&&!segments.pendingLive(data.pending,data.version,now()))){
      let cleaned=await segments.prune(store,id,data,now())
      if(cleaned.pending&&!segments.pendingLive(cleaned.pending,cleaned.version,now())){
       const expired=cleaned.pending,without={...cleaned};delete without.pending
       // If the retired queue is temporarily full, keep the bounded expired
       // staging lease until grace cleanup frees capacity.
       cleaned=segments.retirement(without,segments.getRefs(expired.manifest),now())||cleaned
      }
      if(cleaned!==data){
       await store.setJSON(blobKey,cleaned,options)
       continue
      }
     }
     if(!modern&&!legacyVisible(data))return fail(data.provisional?409:426,data.provisional?'save-pending':'client-update-required')
     if(data.provisional)return fail(409,'save-pending')
     return send(200,knownVersion===data.version?{version:data.version,unchanged:true}:publicData(data,modern))
    }
    if(action==='pair'){
     publicData(data,modern) // refuse pairing if the representation is unsupported
     if(data.devices.length>=16)return fail(409,'device-limit')
     const pairSecret=random(16),expiresAt=now()+pairingMs
     if((await store.setJSON(blobKey,{...data,pairing:{hash:digest(pairSecret),expiresAt}},options)).modified)
      return send(200,{code:id+'.'+pairSecret,expiresAt})
     continue
    }
    if(action==='chunk-get'){
     if(data.provisional)return fail(409,'save-pending')
     if(baseVersion!==data.version)return conflict(data)
     let chunk
     if(data.segmented)chunk=await segments.getChunk(store,id,data.segmented,input.hash)
     else{
      const {manifest,chunks}=segments.encode(data.snapshot)
      const p=manifest.groups.flatMap(g=>g.parts).find(p=>p.hash===input.hash)
      if(p)chunk={...p,data:chunks.get(p.hash)}
     }
     return chunk?send(200,{version:data.version,...chunk}):fail(404,'chunk-not-found')
    }
    if(action==='begin'){
     if(data.provisional)return fail(409,'save-pending')
     if(baseVersion!==data.version)return conflict(data)
     const {next}=await beginStage(store,id,data,input.manifest,hash,now())
     if(next===data||(await store.setJSON(blobKey,next,options)).modified)
      return send(200,await stageResponse(store,id,next))
     continue
    }
    if(action==='chunk-put'||action==='commit'){
     const tx=input.transfer
     if(typeof tx!=='string'||!(/^[A-Za-z0-9_-]{22}$/).test(tx))return fail(400,'invalid-transfer')
     const last=data.lastTransfer
     // An already committed transaction is idempotent after a lost response.
     if(last?.tx===tx&&matches(last.owner,hash)&&last.version===data.version){
      if(action==='commit')return send(200,publicData(data,true))
      const p=segments.getRefs(data.segmented).find(p=>p.hash===input.hash)
      if(!p)return fail(400,'unknown-chunk')
      try{segments.decode(input.data,p)}catch{return fail(400,'chunk-checksum')}
      return send(200,{accepted:true,reused:true})
     }
     const pending=data.pending
     if(!pending||pending.tx!==tx||!matches(pending.owner,hash)||!segments.pendingLive(pending,data.version,now())){
      if(Number.isSafeInteger(input.baseVersion)&&input.baseVersion!==data.version&&!data.provisional)return conflict(data)
      return fail(409,'upload-expired')
     }
     if(action==='chunk-put'){
      const part=segments.getRefs(pending.manifest).find(p=>p.hash===input.hash)
      if(!part)return fail(400,'unknown-chunk')
      try{segments.decode(input.data,part)}catch{return fail(400,'chunk-checksum')}
      const result=await segments.putChunk(store,id,pending,input.hash,input.data)
      // A cancellation/deletion might win while a chunk is in flight.
      // Only remove this transaction's unreferenced object, never an old
      // reused part that a prior committed version may still be reading.
      const latest=await store.getWithMetadata(blobKey,{type:'json',consistency:'strong'})
      const live=latest?.data?.pending?.tx===tx||segments.getRefs(latest?.data?.segmented).some(p=>p.ref===part.ref)
      if(!live){
       if(part.ref.startsWith('save-parts/'+id+'/'+tx+'/')&&typeof store.delete==='function')try{await store.delete(part.ref)}catch{}
       return fail(409,'upload-expired')
      }
      return send(200,{accepted:true,reused:result.reused})
     }
     let nextSnapshot
     try{nextSnapshot=await segments.materialize(store,id,pending.manifest)}catch{return fail(400,'invalid-chunked-snapshot')}
     if(!nextSnapshot)return fail(409,'chunks-missing')
     if(!validSnapshot(nextSnapshot,segments.MAX_BYTES,segments.core.MAX_ENTRIES)||!segments.validInventory(nextSnapshot))return fail(400,'invalid-snapshot')
     let updated=await segments.prune(store,id,data,now())
     updated={...updated,version:data.version+1,segmented:pending.manifest,lastTransfer:{tx,owner:hash,baseVersion:data.version,version:data.version+1}}
     delete updated.snapshot;delete updated.pending;delete updated.provisional
     updated=segments.retirement(updated,segments.getRefs(data.segmented),now())
     if(!updated)return fail(429,'cleanup-pending')
     if((await store.setJSON(blobKey,updated,options)).modified)return send(200,publicData(updated,true))
     continue
    }
    // Established ordinary v1 path. A large/segmented account never accepts
    // a legacy put; an old client cannot silently truncate/downgrade it.
    if(!legacyVisible(data))return fail(426,'client-update-required')
    if(baseVersion!==data.version)return conflict(data)
    const next=input.changes===undefined?snapshot:applyDelta(data.snapshot,input.changes)
    if(!validSnapshot(next,3_000_000))return fail(400,'invalid-snapshot')
    if(!validSnapshot(next))return fail(426,'client-update-required')
    let updated=await segments.prune(store,id,data,now())
    updated={...updated,version:data.version+1,snapshot:next}
    if(updated.pending){
     delete updated.pending
     updated=segments.retirement(updated,segments.getRefs(data.pending.manifest),now())
     if(!updated)return fail(429,'cleanup-pending')
    }
    if((await store.setJSON(blobKey,updated,options)).modified)return send(200,publicData(updated,modern))
   }
   return fail(503,'progress-unavailable')
  }catch(err){
   return err instanceof Failure?fail(err.status,err.code):fail(503,'progress-unavailable')
  }
 }
}

export default makeProgress()

// Netlify applies this limit using its edge client address (not a caller header).
// Set STORMBORN_PROGRESS=disabled in the Functions environment for an emergency stop.
export const config={
 path:'/.netlify/functions/progress',
 rateLimit:{windowLimit:60,windowSize:60,aggregateBy:['ip','domain']}
}
