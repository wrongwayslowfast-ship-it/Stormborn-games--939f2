// Private progress is independent of optional public/family leaderboard sharing.
const ProgressCloud=(()=>{
 const configKey='sw.progress.link.v1'
 const baseKey='sw.progress.base.v1'
 const autoKey='sw.progress.automatic.v1'
 const pendingKey='sw.progress.provision.v1'
 const previousLinkKey='sw.progress.previous-link.v1'
 const restoreKey='sw.progress.restore.v1'
 const endpoint='https://stormborngames.netlify.app/.netlify/functions/progress'
 // The signed bundle identifies itself even if the optional bridge is absent or late.
 const android=document.documentElement.dataset.worldsApp==='android'
 const trusted=android?location.origin==='https://localhost':location.origin==='https://stormborngames.netlify.app'
 const read=k=>JSON.parse(localStorage.getItem(k)||'null')
 const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v))
 const linked=()=>!!read(configKey)?.credential
 const owns=()=>read(configKey)?.owner===true
 const automatic=()=>{
  const preference=read(autoKey)
  return preference===null?android||linked():preference===true
 }
 const pause=()=>{write(autoKey,false);show('Private online sync is paused. Progress keeps saving here.')}
 function generation(){
  let value=localStorage.getItem(pendingKey)
  if(!value){
   value=btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
   localStorage.setItem(pendingKey,value)
  }
  return value
 }
 function stashLink(){
  if(linked())write(previousLinkKey,{config:read(configKey),base:read(baseKey),automatic:read(autoKey)})
 }
 function dropLink(){
  localStorage.removeItem(configKey)
  localStorage.removeItem(baseKey)
  localStorage.removeItem(pendingKey)
 }
 const canonical=v=>Array.isArray(v)?'['+v.map(canonical).join(',')+']':v&&typeof v==='object'
  ?'{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}':JSON.stringify(v)
 const same=(a,b)=>canonical(a)===canonical(b)
 const incompatible=Symbol('conflict')
 function value(base,local,remote){
  if(same(local,remote)||same(remote,base))return local
  if(same(local,base))return remote
  return incompatible
 }
 function dictionary(base,local,remote){
  const result=Object.create(null)
  for(const k of new Set([...Object.keys(base),...Object.keys(local),...Object.keys(remote)])){
   const v=value(base[k],local[k],remote[k])
   if(v===incompatible)return incompatible
   if(v!==undefined)result[k]=v
  }
  return result
 }
 // Earn-only wallets can be safely combined by immutable completion ID.
 // Never infer or add simultaneous spends from balances.
 function wallet(base,local,remote){
  if(!base||!local||!remote)return incompatible
  try{[base,local,remote].forEach(Economy.validate)}catch{return incompatible}
  if(!same(base.items,local.items)||!same(base.items,remote.items))return incompatible
  const earnedOnly=w=>{
   if(Object.entries(base.earned).some(([k,v])=>w.earned[k]!==v))return false
   return w.coins===base.coins+Economy.config.reward*(Object.keys(w.earned).length-Object.keys(base.earned).length)
  }
  if(!earnedOnly(local)||!earnedOnly(remote))return incompatible
  const earned=dictionary(base.earned,local.earned,remote.earned)
  const unlocked=dictionary(base.unlocked,local.unlocked,remote.unlocked)
  const placed=dictionary(base.placed,local.placed,remote.placed)
  const preferences=dictionary(base.preferences,local.preferences,remote.preferences)
  if([earned,unlocked,placed,preferences].includes(incompatible))return incompatible
  const coins=base.coins+Economy.config.reward*(Object.keys(earned).length-Object.keys(base.earned).length)
  const result={...base,earned,unlocked,placed,preferences,coins,revision:Math.max(local.revision,remote.revision)+1}
  try{return Economy.validate(result)}catch{return incompatible}
 }
 function runs(base,local,remote){
  const old=base??[]
  if(![old,local,remote].every(Array.isArray)||!same(old,local.slice(0,old.length))||!same(old,remote.slice(0,old.length)))return incompatible
  const byAttempt=new Map()
  for(const r of [...local.slice(old.length),...remote.slice(old.length)]){
   if(!r?.attempt||(byAttempt.has(r.attempt)&&!same(byAttempt.get(r.attempt),r)))return incompatible
   byAttempt.set(r.attempt,r)
  }
  return old.concat([...byAttempt.values()].sort((a,b)=>a.end-b.end||(a.attempt<b.attempt?-1:a.attempt>b.attempt?1:0)))
 }
 function combine(base,local,remote){
  if(!base||!local||!remote||
   !same(base.entries['sw.profiles'],local.entries['sw.profiles'])||
   !same(base.entries['sw.profiles'],remote.entries['sw.profiles']))return null
  const a=base.entries,b=local.entries,c=remote.entries,entries=Object.create(null)
  for(const k of new Set([...Object.keys(a),...Object.keys(b),...Object.keys(c)])){
   let v=value(a[k],b[k],c[k])
   if(v===incompatible&&k.startsWith('sw.planet.'))v=wallet(a[k],b[k],c[k])
   if(v===incompatible&&k.startsWith('sw.runs.'))v=runs(a[k],b[k],c[k])
   if(v===incompatible&&k.startsWith('sw.resume.'))v=b[k]
   if(v===incompatible)return null
   if(v!==undefined)entries[k]=v
  }
  return {stormborn:1,entries}
 }
 const capture=()=>Backup.cloudSnapshot()
 const valid=r=>r&&Number.isSafeInteger(r.version)&&r.version>0&&r.snapshot?.stormborn===1
 let listener=()=>{}, timer, conflict=null, busy=null, joining=false, maps
 async function call(action,body={},credential=read(configKey)?.credential){
  if(!trusted)throw Error('Shared saves are available on the official website and Android app.')
  if(!navigator.onLine)throw Error('Offline. Your progress is saved on this device.')
  const abort=new AbortController(), timeout=setTimeout(()=>abort.abort(),10000)
  try{
   const response=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',signal:abort.signal,
    headers:{'Content-Type':'application/json',...(credential?{Authorization:'Bearer '+credential}:{})},
    body:JSON.stringify({action,...body})})
   const data=await response.json().catch(()=>null)
   if(response.status===409&&data?.error==='conflict'&&valid(data))return {...data,conflict:true}
   if(response.status===401||response.status===403)throw Error('Save link not accepted. Local progress is unchanged.')
   if(response.status===404||response.status===410){
    if(action==='create'){
     pause()
     localStorage.removeItem(pendingKey)
     throw Error('This online save was removed. Local progress is still here. Resume sync to start a new online save.')
    }
    throw Error('That pairing code expired or was used. Get a new code from your other device.')
   }
   if(response.status===409&&data?.error==='device-limit')throw Error('This save has reached its linked-device limit. Your existing progress is unchanged.')
   if(response.status===400&&data?.error==='invalid-snapshot')throw Error('The online service rejected this save format. Your original progress is still on this device.')
   if(response.status===413)throw Error('Online save is too large. Your full save is still on this device.')
   if(!response.ok||!data)throw Error('Online save unavailable. Progress is still on this device.')
   return data
  }catch(e){
   if(e.name==='AbortError'||e instanceof TypeError)throw Error('Could not reach your online save. Your game is still saved here.')
   throw e
  }finally{clearTimeout(timeout)}
 }
 function accept(result,credential=read(configKey)?.credential,owner=owns()){
  if(!valid(result)||typeof credential!=='string'||!credential)throw Error('Invalid online save response.')
  // Commit the comparison snapshot and its matching revision together.
  write(baseKey,{version:result.version,snapshot:result.snapshot})
  write(configKey,{credential,owner})
 }
 function show(message){listener(message,!!conflict)}
 async function provision(){
  const snapshot=capture()
  const result=await call('create',{snapshot,generation:generation()},null)
  accept(result,result.credential,true)
  localStorage.removeItem(pendingKey)
  // If the first response was lost, or more play happened during setup, don't drop it.
  if(!same(capture(),result.snapshot))return result
  show('Progress synced.')
  return null
 }
 async function enable(){
  write(autoKey,true)
  return sync()
 }
 async function pair(){
  if(!automatic()||!linked())await enable()
  await sync()
  if(!linked())throw Error('Could not create the online backup. Your original progress is still here.')
  if(conflict)throw Error('Choose which save to use before pairing another device.')
  const base=read(baseKey)
  if(!base||!same(capture(),base.snapshot))throw Error('Your latest progress has not reached the shared save yet. Sync before pairing.')
  const r=await call('pair')
  if(typeof r.code!=='string'||!r.code)throw Error('Pairing is unavailable right now.')
  return r
 }
 function apply(result,credential,joining=false,newPeer=false,onApplied){
  const rec= Backup.restoreCloud(result.snapshot,maps,{joining})
  if(!rec)return false
  if(newPeer)stashLink()
  accept(result,credential,newPeer?false:owns())
  if(newPeer){write(autoKey,true);localStorage.removeItem(pendingKey)}
  if(newPeer)localStorage.removeItem(restoreKey)
  try{onApplied?.()}catch{}
  if(joining)location.href=location.pathname+'?transferred=1'
  else location.reload()
  return true
 }
 async function redeem(code,onApplied){
  if(joining)throw Error('Another device link is already being checked.')
  joining=true
  try{
   if(busy)await busy
   const normalized=code.trim()
   if(!/^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(normalized))throw Error('That is not a valid game transfer code.')
   let pending=read(restoreKey)
   if(pending?.code!==normalized){
    pending={code:normalized,generation:btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')}
    write(restoreKey,pending)
   }
   const result=await call('redeem',{code:normalized,generation:pending.generation},null)
   if(!valid(result)||!result.credential)throw Error('No valid online save was found.')
   // Preserve the receiving secret until local restore succeeds, including after reload.
   return apply(result,result.credential,true,true,onApplied)
  }finally{joining=false}
 }
 // Keep legacy snapshots for initial pairing. For subsequent uploads send
 // changed entries and collectible records, preserving version conflict checks.
 function upload(remote,next){
  const changes=[]
  function compare(a,b,path){
   for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
    const branch=path.concat(key)
    if(!Object.hasOwn(b,key)){changes.push([branch]);continue}
    if(same(a[key],b[key]))continue
    if(a[key]&&b[key]&&(!path.length&&key.startsWith('sw.planet.')||path.length===1&&key==='items')){
     compare(a[key],b[key],branch)
    }else changes.push([branch,b[key]])
   }
  }
  compare(remote.snapshot.entries,next.entries,[])
  return call('put',{baseVersion:remote.version,changes})
 }
 async function step(){
  if(!automatic()||document.hidden||joining)return
  if(!navigator.onLine){show('Offline. Your progress is saved here and will sync when you reconnect.');return}
  let remote
  if(!linked()){
   remote=await provision()
   if(!remote)return
  }
  if(!automatic()||joining)return
  const base=read(baseKey)
  if(!remote){
   remote=await call('get',base?{knownVersion:base.version}:{})
   if(remote?.unchanged===true&&base?.version===remote.version)remote=base
  }
  if(!valid(remote))throw Error('Invalid online save response.')
  if(!automatic()||joining)return
  const local=capture()
  if(same(local,remote.snapshot)){accept(remote);conflict=null;show('Progress synced.');return}
  if(base&&same(local,base.snapshot)){
   // Don't replace a running game or its in-memory state. Apply from the home screen.
   if(new URLSearchParams(location.search).has('game')){show('A newer save is online. Return to Home to load it.');return}
   apply(remote);return
  }
  if(base&&same(remote.snapshot,base.snapshot)){
   const r=await upload(remote,local)
   if(!r.conflict){accept(r);conflict=null;show('Progress synced.');return}
   conflict=r
  }else{
   const merged=combine(base?.snapshot,local,remote.snapshot)
   if(merged&&!new URLSearchParams(location.search).has('game')){
    const result=await upload(remote,merged)
    if(!result.conflict){
     if(same(local,capture())){apply(result);return}
     // Keep any progress made while the request was in flight.
     conflict=result
    }else conflict=result
   }else if(merged){show('Other progress is ready to combine. Return to Home to sync it.');return}
   else conflict=remote
  }
  show('Both devices changed. Both saves are intact. Choose which one to continue.')
 }
 function sync(){
  if(!busy&&trusted)busy=Promise.resolve().then(step).catch(e=>show(e.message)).finally(()=>busy=null)
  return busy
 }
 async function keepLocal(){
  if(!conflict)return
  const remote=conflict
  if(!confirm(globalThis.StormbornTranslate?.('Continue with the progress on this device? The other progress stays available as a recovery save here.')??'Continue with the progress on this device? The other progress stays available as a recovery save here.'))return
  Backup.keepRecovery(remote.snapshot)
  const result=await upload(remote,capture())
  if(result.conflict){conflict=result;show('The online save changed again. Both copies are still intact. Review before choosing.');return}
  accept(result);conflict=null;show('This device’s progress is now the shared save.')
 }
 function useOnline(){
  if(!conflict)return
  if(!confirm(globalThis.StormbornTranslate?.('Continue with the online progress? The progress on this device will be kept as a recovery save.')??'Continue with the online progress? The progress on this device will be kept as a recovery save.'))return
  apply(conflict,read(configKey)?.credential,true)
 }
 async function deleteCloud(){
  if(!owns()||busy)throw Error('Try again on the device that created this shared save, after sync finishes.')
  if(!confirm(globalThis.StormbornTranslate?.('Delete the shared online save and disconnect all devices? The local games on each device will stay.')??'Delete the shared online save and disconnect all devices? The local games on each device will stay.'))return
  const result=await call('delete')
  if(result?.deleted!==true)throw Error('Could not confirm online deletion. Local progress was not touched.')
  write(autoKey,false)
  dropLink()
  conflict=null
  show('Online save deleted. Progress remains on this device.')
 }
 function recover(){
  if(busy)throw Error('Sync is running. Try again in a moment.')
  if(linked()&&!confirm(globalThis.StormbornTranslate?.('Restore the recovery copy on this device and disconnect it from the shared save? The online copy and other devices stay unchanged.')??'Restore the recovery copy on this device and disconnect it from the shared save? The online copy and other devices stay unchanged.'))return false
  if(!Backup.switchPrevious(maps,true))return false
  const prior=read(previousLinkKey)
  dropLink()
  write(autoKey,false)
  const recovered=Backup.cloudSnapshot().entries['sw.profiles']
  const priorProfiles=prior?.base?.snapshot?.entries?.['sw.profiles']
  if(prior?.config?.credential&&priorProfiles&&same(recovered.map(p=>p.tag),priorProfiles.map(p=>p.tag))){
   write(configKey,prior.config);write(baseKey,prior.base)
  }
  localStorage.removeItem(previousLinkKey)
  location.href=location.pathname+'?transferred=1'
  return true
 }
 function start(gameMaps,update){
  maps=gameMaps;listener=update
  if(!trusted)return
  const wake=()=>{clearTimeout(timer);timer=setTimeout(sync,350)}
  for(const name of ['online','offline','focus','pageshow'])addEventListener(name,wake)
  document.addEventListener('visibilitychange',wake)
  // Periodic checks cover a WebView reopening without a separate online event.
  setInterval(wake,45000)
  wake()
 }
 return {android,trusted,linked,start,sync,enable,pair,redeem,pendingRestore:()=>read(restoreKey)?.code||'',keepLocal,useOnline,recover,owns,deleteCloud,automatic,pause}
})()
