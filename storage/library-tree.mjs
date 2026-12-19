// Layered, immutable library tree. Prototype only; no production routes.
// The root pointer is the only mutable record. Paths are private to a save ID.
import {createHash} from 'node:crypto'
const MAX_CHILDREN=256, MAX_NODE_BYTES=64000
const keyPattern=/^[\p{L}\p{N}_-]{1,100}$/u
const safe=s=>typeof s==='string'&&keyPattern.test(s)&&!['__proto__','constructor','prototype'].includes(s)
const pathOK=p=>Array.isArray(p)&&p.length>0&&p.length<=16&&p.every(safe)
const encode=x=>Buffer.from(JSON.stringify(x),'utf8')
const digest=x=>createHash('sha256').update(encode(x)).digest('hex')
const branch=children=>({kind:'branch',children:Object.fromEntries(Object.entries(children).sort(([a],[b])=>a<b?-1:a>b?1:0))})
export function createLibrary(store){
 const prefix=id=>{if(!safe(id))throw Error('Invalid library ID');return 'library-prototype/'+id+'/'}
 async function root(id){return await store.getWithMetadata(prefix(id)+'root')}
 async function load(p,hash,stats){
  if(!hash)return null
  if(!/^[a-f0-9]{64}$/.test(hash))throw Error('Invalid node reference')
  const row=await store.getWithMetadata(p+'node/'+hash);stats.reads++
  if(!row||digest(row.data)!==hash)throw Error('Missing or corrupt library node')
  return row.data
 }
 async function publish(p,node,stats){
  if(encode(node).length>MAX_NODE_BYTES)throw Error('Library page too large')
  if(node.kind==='branch'&&Object.keys(node.children).length>MAX_CHILDREN)throw Error('Shelf too wide; add another volume level')
  const hash=digest(node)
  const result=await store.setJSON(p+'node/'+hash,node,{onlyIfNew:true})
  if(result.modified)stats.writes++;else stats.reused++
  return hash
 }
 async function patch(id,expectedRevision,changes){
  if(!Number.isSafeInteger(expectedRevision)||expectedRevision<0||!Array.isArray(changes)||!changes.length)throw Error('Invalid transaction')
  const p=prefix(id),old=await root(id)
  if((old?.data.revision||0)!==expectedRevision)return {conflict:true}
  const stats={reads:0,writes:0,reused:0}
  const work=changes.map(c=>{
   if(!pathOK(c.path)||!Object.hasOwn(c,'value')||c.value===undefined)throw Error('Invalid library path or value')
   return {path:[...c.path],value:c.value}
  })
  const unique=new Set(work.map(c=>c.path.join('/')))
  if(unique.size!==work.length)throw Error('Duplicate page in transaction')
  async function edit(hash,rows){
   const end=rows.filter(r=>r.path.length===0)
   if(end.length){
    if(rows.length!==1)throw Error('Overlapping page paths')
    if(hash&&(await load(p,hash,stats)).kind!=='leaf')throw Error('Cannot replace a shelf with a page')
    return publish(p,{kind:'leaf',value:end[0].value},stats)
   }
   const node=await load(p,hash,stats)
   if(node&&node.kind!=='branch')throw Error('Cannot create a shelf under a page')
   const children=Object.assign(Object.create(null),node?.children||{})
   const groups=new Map()
   for(const r of rows){const [name,...path]=r.path;if(!groups.has(name))groups.set(name,[]);groups.get(name).push({path,value:r.value})}
   for(const [name,group] of groups)children[name]=await edit(children[name],group)
   return publish(p,branch(children),stats)
  }
  const next=await edit(old?.data.hash,work)
  const pointer={revision:expectedRevision+1,hash:next}
  const result=await store.setJSON(p+'root',pointer,old?{onlyIfMatch:old.etag}:{onlyIfNew:true})
  return result.modified?{revision:pointer.revision,rootBytes:encode(pointer).length,...stats}:{conflict:true}
 }
 async function view(id){
  const p=prefix(id),pointer=await root(id)
  if(!pointer)return null
  const stats={reads:0}
  async function locate(path){
   if(path.length&&!pathOK(path))throw Error('Invalid library path')
   let hash=pointer.data.hash
   for(const name of path){
    const node=await load(p,hash,stats)
    if(node?.kind!=='branch'||!Object.hasOwn(node.children,name))return null
    hash=node.children[name]
   }
   return load(p,hash,stats)
  }
  return {revision:pointer.data.revision,stats,
   async page(path){const n=await locate(path);if(n===null)return undefined;if(n.kind!=='leaf')throw Error('Path is a shelf, not a page');return n.value},
   async shelf(path=[]){const n=await locate(path);if(n===null)return [];if(n.kind!=='branch')throw Error('Path is a page, not a shelf');return Object.keys(n.children)}
  }
 }
 return {patch,view}
}
// Initial catalog range -> shelf path. Additional volumes can be allocated without
// changing existing paths. Ten collectible records per page, 100 pages per volume.
export function inventoryPath(profile,meta,id){
 const offset=id-meta.first
 if(!Number.isSafeInteger(offset)||offset<0||offset>=meta.count)throw Error('Item outside allocated shelf')
 const page=Math.floor(offset/10),volume=Math.floor(page/100)
 return ['profiles',profile,'inventory',meta.region,meta.country,'v-'+volume,'p-'+(page%100)]
}
