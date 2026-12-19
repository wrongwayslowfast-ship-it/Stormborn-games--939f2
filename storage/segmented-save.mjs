// Isolated storage-engine prototype. Not connected to the production API.
// Adapter contract: getWithMetadata(key) -> {data,etag}|null;
// setJSON(key,data,{onlyIfNew:true}|{onlyIfMatch:etag}) -> {modified:boolean}.
import {createHash} from 'node:crypto'
const LIMIT=64000
const hash=bytes=>createHash('sha256').update(bytes).digest('hex')
const encode=v=>Buffer.from(JSON.stringify(v),'utf8')
const safeId=id=>{if(!/^[A-Za-z0-9_-]{1,80}$/.test(id))throw Error('Invalid save ID');return id}
const inventoryKey=k=>/^sw\.planet\.(solo|[a-f0-9]{24})$/.test(k)
const record=(key,value)=>({key,value})
export function segment(snapshot){
 if(snapshot?.stormborn!==1||!snapshot.entries||Array.isArray(snapshot.entries))throw Error('Invalid snapshot')
 const groups=[]
 for(const [key,value] of Object.entries(snapshot.entries).sort(([a],[b])=>a.localeCompare(b))){
  if(inventoryKey(key)&&value?.items&&typeof value.items==='object'){
   const {items,...rest}=value
   groups.push(record(key,rest))
   const buckets=new Map()
   for(const [id,item] of Object.entries(items)){
    if(!/^\d+$/.test(id)||!Number.isSafeInteger(Number(id)))throw Error('Invalid item ID')
    const bucket=Math.floor(Number(id)/1000)
    if(!buckets.has(bucket))buckets.set(bucket,{})
    buckets.get(bucket)[id]=item
   }
   for(const [bucket,values] of [...buckets].sort(([a],[b])=>a-b))groups.push(record(key+'/inventory/'+bucket,values))
  }else groups.push(record(key,value))
 }
 // Separate logical entries and country inventory buckets; changes to one bucket
 // do not require rewriting unrelated buckets. Large entries get byte-safe slices.
 return groups.map(({key,value})=>{
  const bytes=encode(value),parts=[]
  for(let offset=0;offset<bytes.length;offset+=LIMIT){
   const part=bytes.subarray(offset,offset+LIMIT)
   parts.push({hash:hash(part),data:part.toString('base64')})
  }
  return {key,parts}
 })
}
export function createSegmentedStorage(store){
 const prefix=id=>'prototype/'+safeId(id)+'/'
 async function read(id){
  const p=prefix(id),row=await store.getWithMetadata(p+'manifest')
  if(!row)return null
  const manifest=row.data,entries=Object.create(null),inventory=[]
  for(const group of manifest.groups){
   const parts=[]
   for(const digest of group.parts){
    const result=await store.getWithMetadata(p+'chunk/'+digest)
    if(!result)throw Error('Missing save segment')
    const bytes=Buffer.from(result.data.data,'base64')
    if(hash(bytes)!==digest)throw Error('Corrupt save segment')
    parts.push(bytes)
   }
   const value=JSON.parse(Buffer.concat(parts).toString('utf8'))
   const match=group.key.match(/^(sw\.planet\.(?:solo|[a-f0-9]{24}))\/inventory\/\d+$/)
   if(match)inventory.push([match[1],value])
   else entries[group.key]=inventoryKey(group.key)&&value&&typeof value==='object'?{...value,items:{}}:value
  }
  for(const [key,items] of inventory){
   if(!entries[key]?.items)throw Error('Missing inventory parent')
   Object.assign(entries[key].items,items)
  }
  return {revision:manifest.revision,snapshot:{stormborn:1,entries}}
 }
 async function put(id,snapshot,expectedRevision){
  const p=prefix(id),current=await store.getWithMetadata(p+'manifest')
  if((current?.data.revision||0)!==expectedRevision)return {conflict:true}
  const segments=segment(snapshot)
  let written=0,reused=0
  for(const group of segments)for(const part of group.parts){
   const key=p+'chunk/'+part.hash
   if(await store.getWithMetadata(key)){reused++;continue}
   const result=await store.setJSON(key,{data:part.data},{onlyIfNew:true})
   if(result.modified)written++;else reused++
  }
  const manifest={revision:expectedRevision+1,groups:segments.map(g=>({key:g.key,parts:g.parts.map(p=>p.hash)}))}
  const options=current?{onlyIfMatch:current.etag}:{onlyIfNew:true}
  const result=await store.setJSON(p+'manifest',manifest,options)
  if(!result.modified)return {conflict:true}
  return {revision:manifest.revision,written,reused,manifestBytes:encode(manifest).length}
 }
 return {read,put}
}
