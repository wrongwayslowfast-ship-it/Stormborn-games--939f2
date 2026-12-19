const Backup=(()=>{
 const allowed=k=>/^(sge\.session\.v1\.|stormborn\.record\.|sw\.(?:planet\.|builder\.|profiles$|active$|runs\.|tried\.|player\.|daily\.session$))/.test(k)
 function snapshot(){
  const entries={}
  for(const k of Object.keys(localStorage).filter(allowed))entries[k]=JSON.parse(localStorage[k])
  // Never export invite codes or connection credentials.
  for(const p of entries['sw.profiles']||[])delete p.group
  return entries
 }
 function prepare(){return JSON.stringify({stormborn:1,entries:snapshot()})}
 function restore(raw,maps){
  const {stormborn,entries}=JSON.parse(raw)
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
   if(k.startsWith('sw.planet.'))Economy.validate(v)
   if(k.startsWith('sw.runs.'))check(ids.has(k.slice(8))&&Array.isArray(v)&&v.every(r=>SRE.valid(r,maps)))
   if(k.includes('stormborn.record.'))check(Number.isFinite(v.seconds)&&v.seconds>=0)
   if(k.includes('session.')){
    check(SRE.modes.includes(v.mode)&&Array.isArray(v.placed)&&Array.isArray(v.order)&&Number.isSafeInteger(v.elapsed)&&Number.isSafeInteger(v.misses))
    if(v.run)check(Array.isArray(v.run.misses)&&Number.isInteger(v.run.hints)&&(!v.run.events||Array.isArray(v.run.events)))
    if(v.ms!=null)check(Number.isSafeInteger(v.ms)&&v.ms>=0)
   }
  }
  if(League.profiles.some(p=>Sync.pending(p).length||Sync.settings(p)))throw Error('Sync pending results and turn off online sharing before restoring.')
  if(!confirm('Replace all local profiles, groups, statistics and progress with this backup?'))return
  const keys=Object.keys(localStorage).filter(k=>allowed(k)||/^sw\.(cards|cache|rejected)\./.test(k))
  const old=keys.map(k=>[k,localStorage[k]])
  try{
   for(const k of keys)localStorage.removeItem(k)
   for(const [k,v] of Object.entries(entries))localStorage.setItem(k,JSON.stringify(v))
  }catch(e){
   for(const k of Object.keys(entries))localStorage.removeItem(k)
   for(const [k,v] of old)localStorage.setItem(k,v)
   throw e
  }
  location.href=location.pathname+'?rankings=1'
 }
 return {prepare,restore}
})()
