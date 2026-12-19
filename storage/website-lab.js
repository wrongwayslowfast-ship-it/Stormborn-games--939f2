// Website-local library pilot. Does not change the existing game save or cloud credentials.
const DB='stormborn-library-pilot-v1',PAGE_SIZE=10
const request=r=>new Promise((resolve,reject)=>{r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
const done=t=>new Promise((resolve,reject)=>{t.oncomplete=resolve;t.onabort=()=>reject(t.error||Error('Transaction aborted'));t.onerror=()=>reject(t.error)})
const open=()=>new Promise((resolve,reject)=>{const r=indexedDB.open(DB,1);r.onupgradeneeded=()=>{r.result.createObjectStore('pages');r.result.createObjectStore('meta')};r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)})
const allowed=/^(sge\.session\.v1\.|stormborn\.record\.|sw\.(?:planet\.|builder\.|profiles$|active$|resume\.|runs\.|tried\.|player\.|daily\.session$))/
function capture(storage=localStorage){
 const entries=Object.create(null)
 for(let i=0;i<storage.length;i++){
  const k=storage.key(i)
  if(!allowed.test(k)||k.endsWith('.previous'))continue
  const v=JSON.parse(storage.getItem(k))
  if(k.startsWith('sw.planet.')&&v?.library){
   for(const d of Object.values(v.library)){
    if(!d.key.startsWith('sw.library.profiles/'+k.split('.')[2]+'/inventory/'))throw Error('Invalid inventory page')
    const page=JSON.parse(storage.getItem(d.key))
    if(!page)throw Error('Missing inventory page')
    Object.assign(v.items,page)
   }
   delete v.library
  }
  if(k==='sw.profiles')for(const p of v||[])delete p.group
  if((k.includes('session')||k.includes('builder.'))&&v?.run){delete v.run.events;delete v.run.consent}
  entries[k]=v
 }
 return {stormborn:1,entries}
}
function organize(snapshot){
 if(snapshot?.stormborn!==1||!snapshot.entries)throw Error('Invalid snapshot')
 const pages=new Map()
 for(const [key,value] of Object.entries(snapshot.entries)){
  if(!allowed.test(key))throw Error('Unexpected save key')
  if(/^sw\.planet\.(solo|[a-f0-9]{24})$/.test(key)&&value?.items&&typeof value.items==='object'){
   const {items,...world}=value
   const profile=key.slice('sw.planet.'.length)
   pages.set('profiles/'+profile+'/world',{key,value:world,kind:'world'})
   for(const [id,item] of Object.entries(items)){
    if(!/^\d+$/.test(id)||!Number.isSafeInteger(+id))throw Error('Invalid collectible ID')
    const n=Math.max(0,+id-1),country=Math.floor(n/1000),volume=Math.floor((n%1000)/100),page=Math.floor((n%100)/PAGE_SIZE)
    const path='profiles/'+profile+'/inventory/'+country+'/v-'+volume+'/p-'+page
    if(!pages.has(path))pages.set(path,{key,kind:'inventory',value:{}})
    pages.get(path).value[id]=item
   }
  }else pages.set('records/'+key,{key,value,kind:'record'})
 }
 return pages
}
async function copy(snapshot){
 const pages=organize(snapshot),db=await open()
 try{
  const t=db.transaction(['pages','meta'],'readwrite'),completion=done(t),p=t.objectStore('pages')
  p.clear()
  for(const [path,page] of pages)p.put(page,path)
  t.objectStore('meta').put({count:pages.size,at:Date.now()},'current')
  await completion
  return {pages:pages.size}
 }finally{db.close()}
}
async function restore(){
 const db=await open()
 try{
  const t=db.transaction(['pages','meta'],'readonly'),completion=done(t)
  const p=t.objectStore('pages'),m=t.objectStore('meta')
  const [all,meta]=await Promise.all([request(p.getAll()),request(m.get('current'))])
  await completion
  if(!meta)return null
  const entries=Object.create(null)
  for(const page of all)if(page.kind!=='inventory')entries[page.key]=page.kind==='world'?{...page.value,items:{}}:page.value
  for(const page of all)if(page.kind==='inventory')Object.assign(entries[page.key].items,page.value)
  return {snapshot:{stormborn:1,entries},pages:meta.count}
 }finally{db.close()}
}
async function readPage(path){
 const db=await open()
 try{const t=db.transaction('pages','readonly'),completion=done(t);const value=await request(t.objectStore('pages').get(path));await completion;return value}finally{db.close()}
}
function summary(s){
 const worlds=Object.entries(s.entries).filter(([k])=>/^sw\.planet\.(solo|[a-f0-9]{24})$/.test(k)).map(([,v])=>v)
 return {profiles:s.entries['sw.profiles']?.length||0,coins:worlds.reduce((n,w)=>n+(w.coins||0),0),countries:worlds.reduce((n,w)=>n+Object.keys(w.placed||{}).length,0),collectibles:worlds.reduce((n,w)=>n+Object.keys(w.items||{}).length,0)}
}
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
window.LibraryPilot={capture,organize,copy,restore,readPage,summary,canonical}
const $=id=>document.getElementById(id)
function show(s,pages){$('result').textContent=JSON.stringify({...summary(s),libraryPages:pages},null,2)}
async function run(fn){$('status').textContent='Checking…';try{await fn()}catch(e){$('status').textContent=e.message||String(e)}}
$('copy').onclick=()=>run(async()=>{
 const snapshot=capture()
 if(!Object.keys(snapshot.entries).some(k=>/^sw\.planet\.(solo|[a-f0-9]{24})$/.test(k)))throw Error('No existing game save in this browser. Open the game first.')
 const result=await copy(snapshot),loaded=await restore()
 if(canonical(snapshot)!==canonical(loaded.snapshot))throw Error('Library copy verification failed')
 show(loaded.snapshot,result.pages);$('status').textContent='Library copy verified. Original game save unchanged.'
})
$('read').onclick=()=>run(async()=>{const loaded=await restore();if(!loaded)throw Error('No library copy yet.');show(loaded.snapshot,loaded.pages);$('status').textContent='Stored library copy reopened successfully.'})
