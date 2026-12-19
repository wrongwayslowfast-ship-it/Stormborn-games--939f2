// Separate from the public rankings API. Only an explicitly linked device synchronizes.
const ProgressCloud=(()=>{
 const configKey='sw.progress.link.v1'
 const baseKey='sw.progress.base.v1'
 const endpoint='https://stormborngames.netlify.app/.netlify/functions/progress'
 const trusted=location.origin==='https://stormborngames.netlify.app'||
  (location.origin==='https://localhost'&&window.Capacitor?.getPlatform?.()==='android')
 const read=k=>JSON.parse(localStorage.getItem(k)||'null')
 const write=(k,v)=>localStorage.setItem(k,JSON.stringify(v))
 const linked=()=>!!read(configKey)?.credential
 const owns=()=>read(configKey)?.owner===true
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
  const preferences=value(base.preferences,local.preferences,remote.preferences)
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
 let listener=()=>{}, timer, conflict=null, busy=null, maps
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
   if(response.status===404||response.status===410)throw Error('That pairing code expired or was already used. Create a new code on the website.')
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
 async function enable(){
  if(linked())return
  const snapshot=capture()
  const result=await call('create',{snapshot},null)
  accept(result,result.credential,true)
  show('Shared save enabled on this device.')
 }
 async function pair(){
  if(!linked())throw Error('Enable shared saves first.')
  await sync()
  if(conflict)throw Error('Choose which save to use before pairing another device.')
  const base=read(baseKey)
  if(!base||!same(capture(),base.snapshot))throw Error('Your latest progress has not reached the shared save yet. Sync before pairing.')
  const r=await call('pair')
  if(typeof r.code!=='string'||!r.code)throw Error('Pairing is unavailable right now.')
  return r
 }
 function apply(result,credential,joining=false){
  const rec= Backup.restoreCloud(result.snapshot,maps,{joining})
  if(!rec)return false
  accept(result,credential)
  if(joining)location.href=location.pathname+'?transferred=1'
  else location.reload()
  return true
 }
 async function redeem(code){
  if(linked())throw Error('This device is already linked. No progress was replaced.')
  const result=await call('redeem',{code:code.trim()},null)
  if(!valid(result)||!result.credential)throw Error('No valid online save was found.')
  return apply(result,result.credential,true)
 }
 async function step(){
  if(!linked()||document.hidden)return
  if(!navigator.onLine){show('Offline. Your progress is saved here and will sync when you reconnect.');return}
  const base=read(baseKey)
  const remote=await call('get')
  if(!valid(remote))throw Error('Invalid online save response.')
  const local=capture()
  if(same(local,remote.snapshot)){accept(remote);conflict=null;show('Progress synced.');return}
  if(base&&same(local,base.snapshot)){
   // Don't replace a running game or its in-memory state. Apply from the home screen.
   if(new URLSearchParams(location.search).has('game')){show('A newer save is online. Return to Home to load it.');return}
   apply(remote);return
  }
  if(base&&same(remote.snapshot,base.snapshot)){
   const r=await call('put',{baseVersion:remote.version,snapshot:local})
   if(!r.conflict){accept(r);conflict=null;show('Progress synced.');return}
   conflict=r
  }else{
   const merged=combine(base?.snapshot,local,remote.snapshot)
   if(merged&&!new URLSearchParams(location.search).has('game')){
    const result=await call('put',{baseVersion:remote.version,snapshot:merged})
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
  if(!confirm('Continue with the progress on this device? The other progress stays available as a recovery save here.'))return
  Backup.keepRecovery(remote.snapshot)
  const result=await call('put',{baseVersion:remote.version,snapshot:capture()})
  if(result.conflict){conflict=result;show('The online save changed again. Both copies are still intact. Review before choosing.');return}
  accept(result);conflict=null;show('This device’s progress is now the shared save.')
 }
 function useOnline(){
  if(!conflict)return
  if(!confirm('Continue with the online progress? The progress on this device will be kept as a recovery save.'))return
  apply(conflict,read(configKey)?.credential,true)
 }
 async function deleteCloud(){
  if(!owns()||busy)throw Error('Try again on the device that created this shared save, after sync finishes.')
  if(!confirm('Delete the shared online save and disconnect all devices? The local games on each device will stay.'))return
  const result=await call('delete')
  if(result?.deleted!==true)throw Error('Could not confirm online deletion. Local progress was not touched.')
  localStorage.removeItem(configKey)
  localStorage.removeItem(baseKey)
  conflict=null
  show('Online save deleted. Progress remains on this device.')
 }
 function recover(){
  if(busy)throw Error('Sync is running. Try again in a moment.')
  if(linked()&&!confirm('Restore the recovery copy on this device and disconnect it from the shared save? The online copy and other devices stay unchanged.'))return false
  if(!Backup.switchPrevious(maps,true))return false
  localStorage.removeItem(configKey)
  localStorage.removeItem(baseKey)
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
 return {trusted,linked,start,sync,enable,pair,redeem,keepLocal,useOnline,recover,owns,deleteCloud}
})()
