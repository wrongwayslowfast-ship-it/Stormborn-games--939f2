const Backup=(()=>{
 const previousKey='sw.transfer.previous'
 const allowed=k=>/^(sge\.session\.v1\.|stormborn\.record\.|sw\.(?:planet\.|builder\.|profiles$|active$|resume\.|runs\.|tried\.|player\.|daily\.session$))/.test(k)
 function snapshot(){
  const entries={}
  for(const k of Object.keys(localStorage).filter(allowed))entries[k]=JSON.parse(localStorage[k])
  for(const [k,v] of Object.entries(entries)){
   if(k.startsWith('sw.planet.')&&v?.library)InventoryLibrary.expand(k.split('.')[2],v)
  }
  // Never export invite codes or connection credentials.
  for(const p of entries['sw.profiles']||[])delete p.group
  return entries
 }
 function prepare(){return JSON.stringify({stormborn:1,entries:snapshot()})}
 function cloudSnapshot(){
  const entries=snapshot()
  for(const [k,v] of Object.entries(entries)){
   if((k.includes('session')||k.includes('builder.'))&&v?.run){
    delete v.run.consent
    delete v.run.events
   }
   // This is a redundant local rollback, not a second cloud wallet.
   if(k.startsWith('sw.planet.')&&k.endsWith('.previous')){
    const current=k.slice(0,-9)
    try{Economy.validate(entries[current])}catch{entries[current]=v}
    delete entries[k]
   }
  }
  return {stormborn:1,entries}
 }
 function restore(raw,maps,mode={}){
  const {recovery=false,auto=false,cloud=false,noReload=false,segmented:forceSegmented=false,externalRecovery=false}=mode
  const segmented=forceSegmented||new TextEncoder().encode(raw).byteLength>200000
  let parsed
  try{parsed=JSON.parse(raw)}catch{throw Error('Invalid or incompatible game save.')}
  const {stormborn,entries}=parsed||{}
  const list=entries?.['sw.profiles']
  function check(ok){if(!ok)throw Error('Invalid or incompatible backup.')}
  check(stormborn===1&&Array.isArray(list)&&list.length&&list.some(p=>p.id==='solo'))
  const ids=new Set()
  for(const p of list){
   check(typeof p.id==='string'&&/^(solo|[0-9a-f]{24})$/.test(p.id)&&!ids.has(p.id)&&typeof p.name==='string'&&p.name.length<=22)
   check(typeof p.avatar==='string'&&typeof p.country==='string'&&typeof p.tag==='string'&&!p.group)
   ids.add(p.id)
  }
  check(!entries['sw.active']||ids.has(entries['sw.active']))
  for(const [k,v] of Object.entries(entries)){
   check(allowed(k))
   if(cloud&&(k.includes('session')||k.includes('builder.'))&&v?.run){
    delete v.run.consent
    delete v.run.events
   }
   if(k.startsWith('sw.planet.')){check(!v?.library);Economy.validate(v)}
   if(k.startsWith('sw.runs.'))check(ids.has(k.slice(8))&&Array.isArray(v)&&v.every(r=>SRE.valid(r,maps)))
   if(k.includes('stormborn.record.'))check(Number.isFinite(v.seconds)&&v.seconds>=0)
   if(k.includes('session.')){
    check(SRE.modes.includes(v.mode)&&Array.isArray(v.placed)&&Array.isArray(v.order)&&Number.isSafeInteger(v.elapsed)&&Number.isSafeInteger(v.misses))
    if(v.run)check(Array.isArray(v.run.misses)&&Number.isInteger(v.run.hints)&&(!v.run.events||Array.isArray(v.run.events)))
    if(v.ms!=null)check(Number.isSafeInteger(v.ms)&&v.ms>=0)
   }
  }
  const destination=new Map(League.profiles.map(p=>[p.id,p]))
  const samePlayer=p=>destination.get(p.id)?.tag===p.tag
  if(League.profiles.some(p=>(Sync.pending(p).length||Sync.settings(p))&&(!cloud||!list.some(x=>x.id===p.id&&samePlayer(x)))))
   throw Error('Sync pending rankings and turn off sharing for a different player before replacing this save.')
  if(cloud){
   for(const profile of list){
    const current=destination.get(profile.id)
    if(samePlayer(profile)&&current.group)profile.group=current.group
   }
  }
  const active=entries['sw.active']||'solo'
  const world=entries['sw.planet.'+active]||entries['sw.planet.'+active+'.previous']
  const name=list.find(p=>p.id===active)?.name
  const prompt=recovery
   ? 'Use the save for '+name+' with '+(world?.coins||0).toLocaleString()+' coins and '+Object.keys(world?.placed||{}).length+' placed countries? Your current app progress stays available under Switch to recovery save. This does not merge the two saves.'
   : 'Replace all local profiles, groups, statistics and progress with this backup?'
  if(!auto&&!confirm(globalThis.StormbornTranslate?.(prompt)??prompt))return false
  const keys=Object.keys(localStorage).filter(k=>allowed(k)||(!cloud&&/^sw\.(cards|cache|rejected)\./.test(k)))
  const old=keys.map(k=>[k,localStorage[k]])
  const previous=recovery&&!externalRecovery?localStorage.getItem(previousKey):null
  const before=recovery&&!externalRecovery?prepare():null
  const created=[],publish={...entries},keep=new Set(),reuse=new Map()
  // Stage new immutable inventory pages while existing wallet roots are
  // untouched; on quota failure remove only these unpublished pages.
  if(segmented){
   try{
    for(const [k,v] of Object.entries(entries))if(k.startsWith('sw.planet.')){
     const profile=k.split('.')[2],raw=JSON.parse(localStorage.getItem(k)||'null')
     const staged=InventoryLibrary.stageRestore(profile,v,raw,reuse)
     publish[k]=staged.wallet;created.push(...staged.created)
     for(const d of Object.values(staged.wallet.library||{}))keep.add(d.key)
    }
   }catch(e){for(const k of created)localStorage.removeItem(k);throw e}
  }
  try{
   if(recovery&&!externalRecovery)localStorage.setItem(previousKey,before)
   for(const k of keys)localStorage.removeItem(k)
   for(const [k,v] of Object.entries(publish))localStorage.setItem(k,JSON.stringify(v))
  }catch(e){
   for(const k of Object.keys(publish))localStorage.removeItem(k)
   for(const k of created)localStorage.removeItem(k)
   if(recovery&&!externalRecovery){
    if(previous===null)localStorage.removeItem(previousKey)
    else localStorage.setItem(previousKey,previous)
   }
   for(const [k,v] of old)localStorage.setItem(k,v)
   throw e
  }
  // Old pages are reclaimed only after successfully publishing new wallet
  // roots. Failed restores leave every old page and wallet untouched.
  for(const k of Object.keys(localStorage))if(k.startsWith('sw.library.profiles/')&&!keep.has(k))localStorage.removeItem(k)
  if(!noReload)location.href=location.pathname+(recovery?'?transferred=1':'?rankings=1')
  return true
 }
 function switchPrevious(maps,noReload=false){
  const raw=localStorage.getItem(previousKey)
  if(raw===null)throw Error('No previous app save is stored.')
  return restore(raw,maps,{recovery:true,cloud:true,noReload})
 }
 function restoreCloud(snapshot,maps,{joining=false}={}){
  return restore(JSON.stringify(snapshot),maps,{recovery:joining,auto:!joining,cloud:true,noReload:true})
 }
 const keepRecovery=snapshot=>localStorage.setItem(previousKey,JSON.stringify(snapshot))
 // A large recovery save must not duplicate megabytes inside localStorage.
 // Use two bounded private IndexedDB slots; publish the small pointer only
 // after the alternate recovery slot has been durably written.
 const marker='@worlds-recovery-v2:'
 const isMarker=raw=>typeof raw==='string'&&/^@worlds-recovery-v2:[AB]$/.test(raw)
 function db(){
  return new Promise((resolve,reject)=>{
   if(!globalThis.indexedDB){reject(Error('Recovery save is unavailable. Your local progress is unchanged.'));return}
   const req=indexedDB.open('stormborn-private-recovery-v2',1)
   req.onupgradeneeded=()=>req.result.createObjectStore('recovery')
   req.onsuccess=()=>resolve(req.result)
   req.onerror=()=>reject(Error('Recovery save is unavailable. Your local progress is unchanged.'))
  })
 }
 async function slotOp(slot,value){
  const conn=await db()
  return new Promise((resolve,reject)=>{
   let result
   const tx=conn.transaction('recovery',value===undefined?'readonly':'readwrite')
   const store=tx.objectStore('recovery'),req=value===undefined?store.get(slot):store.put(value,slot)
   req.onsuccess=()=>{result=req.result}
   tx.oncomplete=()=>{conn.close();resolve(result)}
   tx.onerror=tx.onabort=()=>{conn.close();reject(Error('Recovery save is unavailable. Your local progress is unchanged.'))}
  })
 }
 async function stageRecovery(raw){
  const before=localStorage.getItem(previousKey),slot=before===marker+'A'?'B':'A'
  await slotOp(slot,raw)
  let active=false
  return {activate(){localStorage.setItem(previousKey,marker+slot);active=true},rollback(){
   if(!active)return
   if(before===null)localStorage.removeItem(previousKey)
   else localStorage.setItem(previousKey,before)
  }}
 }
 async function keepRecoveryLarge(snapshot){
  const pending=await stageRecovery(JSON.stringify(snapshot));pending.activate()
 }
 async function restoreCloudLarge(snapshot,maps,{joining=false}={}){
  const pending=joining?await stageRecovery(prepare()):null
  try{
   pending?.activate()
   const applied=restore(JSON.stringify(snapshot),maps,{recovery:joining,auto:!joining,cloud:true,noReload:true,segmented:true,externalRecovery:joining})
   if(!applied)pending?.rollback()
   return applied
  }catch(e){pending?.rollback();throw e}
 }
 async function switchPreviousSafe(maps,noReload=false){
  const stored=localStorage.getItem(previousKey)
  if(stored===null)throw Error('No previous app save is stored.')
  const raw=isMarker(stored)?await slotOp(stored.slice(-1)):stored
  if(typeof raw!=='string')throw Error('Recovery save is unavailable. Your local progress is unchanged.')
  const current=prepare()
  if(!isMarker(stored)&&Math.max(new TextEncoder().encode(raw).length,new TextEncoder().encode(current).length)<200000)return switchPrevious(maps,noReload)
  const pending=await stageRecovery(current)
  try{
   pending.activate()
   const applied=restore(raw,maps,{recovery:true,cloud:true,noReload,segmented:true,externalRecovery:true})
   if(!applied)pending.rollback()
   return applied
  }catch(e){pending.rollback();throw e}
 }
 return {prepare,restore,cloudSnapshot,restoreCloud,restoreCloudLarge,keepRecovery,keepRecoveryLarge,switchPrevious,switchPreviousSafe,hasPrevious:()=>localStorage.getItem(previousKey)!==null}
})()
