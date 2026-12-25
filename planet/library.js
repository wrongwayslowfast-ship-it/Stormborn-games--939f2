// A page is immutable while referenced. Publish the wallet and new page pointers
// together with one setItem. Rollback and v1.3.1 exports retain the old shape.
const InventoryLibrary=(()=>{
 let ranges
 function address(id){
  if(!ranges){
   ranges=new Map()
   for(const meta of CollectionShelves)for(let i=0;i<meta.count;i+=1000)ranges.set(meta.first+i,meta)
  }
  const first=Math.floor((id-1)/1000)*1000+1,meta=ranges.get(first)
  const i=+id-meta?.first
  if(!meta||!Number.isInteger(i)||i<0||i>=meta.count)return
  return {start:meta.first+10*Math.floor(i/10),country:meta.country,
   path:meta.region+'/'+meta.country+'/v-'+Math.floor(i/1000)+'/p-'+Math.floor(i/10)%100}
 }
 const prefix=profile=>'sw.library.profiles/'+profile+'/inventory/'
 function load(profile,start,desc){
  if(!desc)return {}
  const here=address(+start)
  if(!here||here.start!==+start||!desc.key.startsWith(prefix(profile)+here.path+'/'))throw Error('Invalid library path')
  const page=JSON.parse(localStorage.getItem(desc.key))
  if(!page||Object.keys(page).some(id=>address(+id)?.start!==+start))throw Error('Missing or damaged inventory page')
  Economy.validate({...Economy.empty(),items:page})
  return page
 }
 function expand(profile,s){
  if(!s?.library)return s
  for(const [id,d] of Object.entries(s.library))Object.assign(s.items,load(profile,id,d))
  delete s.library
  return s
 }
 function stats(s){
  let completed=0,placed=0
  const groups={}
  function count(country,n){
   if(!n)return
   placed+=n;groups[country]=(groups[country]||0)+n
  }
  for(const [start,d] of Object.entries(s.library||{})){
   completed+=d.done;count(address(+start).country,d.placed)
  }
  for(const slot of Object.values(s.items.toJSON?.()||s.items)){
   if(slot.completed)completed++
   if(slot.location)count(slot.location.country,1)
  }
  return {groups,completed,placed}
 }
 function open(profile,raw){
  const legacy=raw.items,loaded=new Map(),library={...raw.library}
  function readPage(here){
   const {start}=here
   if(!loaded.has(start)){
    const page=load(profile,start,library[start])
    loaded.set(start,{page,here,before:JSON.stringify(page)})
   }
   return loaded.get(start).page
  }
  const items=new Proxy(legacy,{
   get(target,k){
    if(k==='toJSON')return ()=>legacy
    if(typeof k!=='string'||Object.hasOwn(target,k))return target[k]
    const here=address(k)
    return here&&library[here.start]?readPage(here)[k]:undefined
   },
   set(target,k,value){
    const here=address(k)
    if(here&&!Object.hasOwn(target,k)){
     const page=readPage(here)
     page[k]=value
     library[here.start]??={}
    }else target[k]=value
    return true
   },
   ownKeys(){
    const keys=new Set(Object.keys(legacy))
    for(const start of Object.keys(library))for(const id of Object.keys(readPage(address(start))))keys.add(id)
    return [...keys]
   },
   getOwnPropertyDescriptor(target,k){
    return Object.getOwnPropertyDescriptor(target,k)||{enumerable:true,configurable:true,writable:true}
   }
  })
  const state={...raw,items}
  function commit(key,old){
   // Migrate recognized IDs only on a successful edit. Keep unknown/future IDs.
   for(const id of Object.keys(legacy)){
    const here=address(id)
    if(here){readPage(here)[id]=legacy[id];delete legacy[id]}
   }
   const next={...state,items:legacy}
   const created=[]
   try{
    for(const {page,before,here} of loaded.values()){
     const encoded=JSON.stringify(page)
     if(encoded===before)continue
     Economy.validate({...Economy.empty(),items:page})
     const records=Object.values(page),path=prefix(profile)+here.path+'/'+League.uid()
     localStorage.setItem(path,encoded)
     created.push(path)
     library[here.start]={key:path,done:records.filter(i=>i.completed).length,placed:records.filter(i=>i.location).length}
    }
    if(Object.keys(library).length)next.library=library
    if(!created.length&&JSON.stringify(next)===old)return
    Economy.validate(next)
    const stale=League.get(key+'.previous',null)
    const saved=JSON.parse(old)
    if(!League.put(key+'.previous',saved)||!League.put(key,next))throw Error('Device storage full. Back up your game and free space.')
    // Only release versions superseded by both the live and rollback roots.
    for(const [id,d] of Object.entries(stale?.library||{})){
     if(d.key!==saved.library?.[id]?.key&&d.key!==library[id]?.key&&d.key?.startsWith(prefix(profile))){
      try{localStorage.removeItem(d.key)}catch{}
     }
    }
   }catch(error){
    for(const path of created)localStorage.removeItem(path)
    throw error
   }
  }
  return {state,commit}
 }
 // Stage a fully validated incoming wallet as ten-item immutable pages,
 // without first writing a multi-megabyte flat wallet. Reuse unchanged
 // previously published pages; never delete or overwrite a live page.
 function stageRestore(profile,expanded,oldRaw,reuse){
  Economy.validate(expanded)
  const next={...expanded,items:{}},pages=new Map(),created=[]
  delete next.library
  for(const [id,item] of Object.entries(expanded.items)){
   const here=address(id)
   if(!here){next.items[id]=item;continue}
   if(!pages.has(here.start))pages.set(here.start,{here,page:{}})
   pages.get(here.start).page[id]=item
  }
  const library={}
  try{
   for(const {here,page} of pages.values()){
    const encoded=JSON.stringify(page),signature=ProgressSegmentsCore.canonical(page),cacheKey=profile+'/'+here.start+'/'+signature
    let desc=reuse.get(cacheKey)
    const previous=oldRaw?.library?.[here.start]
    if(!desc&&previous){
     // An unreadable rollback page is never used for reuse.
     try{if(ProgressSegmentsCore.canonical(load(profile,here.start,previous))===signature)desc=previous}catch{}
    }
    if(!desc){
     const key=prefix(profile)+here.path+'/'+League.uid()
     const records=Object.values(page)
     desc={key,done:records.filter(i=>i.completed).length,placed:records.filter(i=>i.location).length}
     localStorage.setItem(key,encoded);created.push(key)
    }
    library[here.start]=desc;reuse.set(cacheKey,desc)
   }
   if(Object.keys(library).length)next.library=library
   Economy.validate(next)
   return {wallet:next,created}
  }catch(e){for(const key of created)localStorage.removeItem(key);throw e}
 }
 return {open,expand,stats,stageRestore}
})()
