// Web/Android v2 transport helper. No local mutation, credentials or fetches
// until the ProgressCloud owner supplies the authenticated call function.
const ProgressSegmentsClient=(()=>{
 const core=ProgressSegmentsCore,INLINE_BYTES=200000,CALL_BYTES=240000
 const encoder=new TextEncoder(),decoder=new TextDecoder('utf-8',{fatal:true})
 const size=v=>encoder.encode(JSON.stringify(v)).byteLength
 const large=s=>size(s)>INLINE_BYTES||Object.keys(s.entries).length>1000
 async function hash(bytes){
  if(!globalThis.crypto?.subtle)throw Error('Update the game to sync this larger save. Your full local progress remains on this device.')
  const data=await crypto.subtle.digest('SHA-256',bytes)
  return Array.from(new Uint8Array(data)).map(n=>n.toString(16).padStart(2,'0')).join('')
 }
 function base64(bytes){
  let text=''
  for(let i=0;i<bytes.length;i+=16384)text+=String.fromCharCode(...bytes.subarray(i,i+16384))
  return btoa(text)
 }
 function from64(s){
  if(typeof s!=='string'||s.length>Math.ceil(core.PART_BYTES/3)*4)throw Error('Online save integrity check failed. Local progress is unchanged.')
  const raw=atob(s),bytes=Uint8Array.from(raw,c=>c.charCodeAt(0))
  if(base64(bytes)!==s)throw Error('Online save integrity check failed. Local progress is unchanged.')
  return bytes
 }
 async function build(snapshot){
  const grouped=[],chunks=new Map();let bytes=0
  for(const group of core.groups(snapshot)){
   const raw=encoder.encode(group.text),parts=[]
   for(let i=0;i<raw.length;i+=core.PART_BYTES){
    const part=raw.slice(i,i+core.PART_BYTES),digest=await hash(part)
    parts.push({hash:digest,bytes:part.byteLength});bytes+=part.byteLength
    chunks.set(digest,base64(part))
   }
   grouped.push({key:group.key,parts})
  }
  const manifest={format:2,bytes,groups:grouped}
  if(!core.validManifest(manifest))throw Error('Online save is too large. Your full save is still on this device.')
  return {manifest,chunks}
 }
 async function transfer(call,plan,begin,credential){
  if(begin?.conflict||begin?.manifest||begin?.snapshot)return begin
  if(!begin||typeof begin.transfer!=='string'||!Array.isArray(begin.missing)||!Number.isSafeInteger(begin.version)||begin.missing.some(h=>!plan.chunks.has(h)))
   throw Error('A private save transfer is incomplete or busy. Sync again to resume. Your local progress is unchanged.')
  for(const h of new Set(begin.missing)){
   const r=await call('chunk-put',{transfer:begin.transfer,baseVersion:begin.version,hash:h,data:plan.chunks.get(h)},credential)
   if(r.conflict)return r
   if(r.accepted!==true)throw Error('A private save transfer is incomplete or busy. Sync again to resume. Your local progress is unchanged.')
  }
  return call('commit',{transfer:begin.transfer,baseVersion:begin.version},credential)
 }
 async function download(call,descriptor,credential){
  const {manifest,version}=descriptor
  if(!core.validManifest(manifest))throw Error('Online save integrity check failed. Local progress is unchanged.')
  const texts=[],parts=new Map()
  for(const group of manifest.groups){
   const arrays=[]
   for(const part of group.parts){
    if(!parts.has(part.hash)){
     const r=await call('chunk-get',{baseVersion:version,hash:part.hash},credential)
     if(r.conflict||r.version!==version)throw Error('A private save transfer is incomplete or busy. Sync again to resume. Your local progress is unchanged.')
     if(r.hash!==part.hash||r.bytes!==part.bytes)throw Error('Online save integrity check failed. Local progress is unchanged.')
     const bytes=from64(r.data)
     if(bytes.byteLength!==part.bytes||await hash(bytes)!==part.hash)throw Error('Online save integrity check failed. Local progress is unchanged.')
     parts.set(part.hash,bytes)
    }
    arrays.push(parts.get(part.hash))
   }
   const joined=new Uint8Array(arrays.reduce((n,a)=>n+a.byteLength,0))
   let at=0;for(const array of arrays){joined.set(array,at);at+=array.byteLength}
   texts.push({key:group.key,text:decoder.decode(joined)})
  }
  const snapshot=core.reassemble(texts)
  // Check exact canonical grouping as well as each hash before applying.
  if(core.canonical((await build(snapshot)).manifest)!==core.canonical(manifest))throw Error('Online save integrity check failed. Local progress is unchanged.')
  return snapshot
 }
 return {INLINE_BYTES,CALL_BYTES,size,large,build,transfer,download,sameManifest:(a,b)=>core.canonical(a)===core.canonical(b)}
})()
