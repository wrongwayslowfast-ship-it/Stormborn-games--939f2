import {createHash,hkdfSync,randomBytes,timingSafeEqual} from 'node:crypto'
import {getDeployStore,getStore} from '@netlify/blobs'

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
function validSnapshot(s,limit=maxBytes){
 if(!object(s)||Object.keys(s).length!==2||s.stormborn!==1||!object(s.entries)||!clean(s))return false
 const entries=Object.entries(s.entries)
 if(entries.length>1000||!entries.every(([k])=>k.length<=200&&allowedKey.test(k)))return false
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
const publicData=data=>({version:data.version,snapshot:data.snapshot})
const key=id=>'save/'+id
const enabled=request=>new URL(request.url).origin==='https://stormborngames.netlify.app'&&process.env.STORMBORN_PROGRESS!=='disabled'

export function makeProgress({getProgressStore=productionStore,now=Date.now,isEnabled=enabled}={}){
 return async request=>{
  const location=new URL(request.url),origin=request.headers.get('origin')
  const trusted=!origin||origin===location.origin||supportedClients.has(origin)||
   (localOrigins.has(location.origin)&&localOrigins.has(origin))
  const headers=new Headers({'Cache-Control':'no-store','Vary':'Origin','X-Content-Type-Options':'nosniff',
   'Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'POST, OPTIONS'})
  if(origin&&trusted)headers.set('Access-Control-Allow-Origin',origin)
  const send=(status,payload)=>Response.json(payload,{status,headers})
  const fail=(status,error)=>send(status,{error})
  if(!trusted)return fail(403,'origin-denied')
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(request.method!=='POST')return fail(405,'method-not-allowed')
  if(!isEnabled(request))return fail(503,'progress-unavailable')
  try{
   const input=await body(request)
   if(!object(input)||!['create','get','put','pair','redeem','delete'].includes(input.action))return fail(400,'invalid-request')
   const {action,snapshot,baseVersion,knownVersion,generation,code}=input
   if(action==='put'&&(input.changes===undefined?!validSnapshot(snapshot):snapshot!==undefined))return fail(400,'invalid-snapshot')
   if(action==='get'&&knownVersion!=null&&(!Number.isSafeInteger(knownVersion)||knownVersion<1))return fail(400,'invalid-version')
   if(action==='put'&&(!Number.isSafeInteger(baseVersion)||baseVersion<1))return fail(400,'invalid-version')
   const parsed=action==='redeem'?pairingPattern.exec(typeof code==='string'?code.trim():''):
    credentialPattern.exec(/^Bearer (.+)$/.exec(request.headers.get('authorization')||'')?.[1]||'')
   if(action!=='create'&&!parsed)return fail(action==='redeem'?410:401,action==='redeem'?'pairing-expired':'not-authorized')
   const store=getProgressStore(request)
   if(action==='create'){
    if(generation!==undefined){
     if(typeof generation!=='string'||!generationPattern.test(generation))return fail(400,'invalid-generation')
     const seed=Buffer.from(generation,'base64url')
     if(seed.length!==32||seed.toString('base64url')!==generation)return fail(400,'invalid-generation')
     const id=generationKey(seed,'profile-id',16),secret=generationKey(seed,'owner-credential',32)
     const hash=digest(secret),blobKey=key(id),credential=id+'.'+secret
     const load=()=>store.getWithMetadata(blobKey,{type:'json',consistency:'strong'})
     let row=await load()
     if(!row){
      if(!validSnapshot(snapshot))return fail(400,'invalid-snapshot')
      const data={version:1,snapshot,owner:hash,devices:[hash]}
      if((await store.setJSON(blobKey,data,{onlyIfNew:true})).modified)
       return send(200,{credential,...publicData(data)})
      // The other request won the race. Return the existing save, without writing.
      row=await load()
     }
     if(!row)return fail(503,'progress-unavailable')
     if(row.data.deleted)return fail(410,'save-deleted')
     if(!matches(row.data.owner,hash))return fail(503,'progress-unavailable')
     return send(200,{credential,...publicData(row.data)})
    }
    if(!validSnapshot(snapshot))return fail(400,'invalid-snapshot')
    const id=random(16),secret=random(32),data={version:1,snapshot,owner:digest(secret),devices:[digest(secret)]}
    if(!(await store.setJSON(key(id),data,{onlyIfNew:true})).modified)return fail(503,'progress-unavailable')
    return send(200,{credential:id+'.'+secret,...publicData(data)})
   }
   const [,id,secret]=parsed,hash=digest(secret),blobKey=key(id)
   for(let attempts=0;attempts<6;attempts++){
    const row=await store.getWithMetadata(blobKey,{type:'json',consistency:'strong'})
    if(!row)return fail(action==='redeem'?410:401,action==='redeem'?'pairing-expired':'not-authorized')
    if(!row.etag)return fail(503,'progress-unavailable')
    const data=row.data,options={onlyIfMatch:row.etag}
    if(data.deleted)return fail(action==='redeem'?410:401,action==='redeem'?'pairing-expired':'not-authorized')
    if(action==='redeem'){
     // Retry the same redemption after a lost response or cancelled local restore.
     // The code alone is never reusable: only the original receiving device's secret can retry.
     let deviceSecret
     if(generation!==undefined){
      if(typeof generation!=='string'||!generationPattern.test(generation))return fail(400,'invalid-generation')
      const seed=Buffer.from(generation,'base64url')
      if(seed.length!==32||seed.toString('base64url')!==generation)return fail(400,'invalid-generation')
      deviceSecret=generationKey(seed,'redeem:'+code.trim(),32)
      if(data.devices.some(value=>matches(value,digest(deviceSecret))))return send(200,{credential:id+'.'+deviceSecret,...publicData(data)})
     }else deviceSecret=random(32)
     if(!data.pairing||data.pairing.expiresAt<=now()||!matches(data.pairing.hash,hash))return fail(410,'pairing-expired')
     if(data.devices.length>=16)return fail(409,'device-limit')
     const devices=[...data.devices,digest(deviceSecret)]
     const {pairing,...rest}=data
     if((await store.setJSON(blobKey,{...rest,devices},options)).modified)
      return send(200,{credential:id+'.'+deviceSecret,...publicData(data)})
     continue
    }
    if(!data.devices.some(value=>matches(value,hash)))return fail(401,'not-authorized')
    if(action==='get')return send(200,knownVersion===data.version?{version:data.version,unchanged:true}:publicData(data))
    if(action==='delete'){
     if(!matches(data.owner??data.devices[0],hash))return fail(403,'owner-required')
     // Keep only a non-sensitive tombstone. CAS prevents in-flight older writes from
     // restoring these credentials, and outstanding pairing codes become unusable.
     if((await store.setJSON(blobKey,{deleted:true},options)).modified)return send(200,{deleted:true})
     continue
    }
    if(action==='pair'){
     if(data.devices.length>=16)return fail(409,'device-limit')
     const pairSecret=random(16),expiresAt=now()+pairingMs
     if((await store.setJSON(blobKey,{...data,pairing:{hash:digest(pairSecret),expiresAt}},options)).modified)
      return send(200,{code:id+'.'+pairSecret,expiresAt})
     continue
    }
    if(baseVersion!==data.version)return send(409,{error:'conflict',...publicData(data)})
    const next=input.changes===undefined?snapshot:applyDelta(data.snapshot,input.changes)
    if(!validSnapshot(next,3_000_000))return fail(400,'invalid-snapshot')
    const updated={...data,version:data.version+1,snapshot:next}
    if((await store.setJSON(blobKey,updated,options)).modified)return send(200,publicData(updated))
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
