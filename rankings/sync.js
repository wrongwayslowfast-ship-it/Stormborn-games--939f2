// Reading live rankings is available without publishing scores. Publishing remains opt-in.
const Sync=(()=>{
 const {player,get,put,uid,profiles}=League
 const settings=(p=player)=>get('sync.'+p.id,null)
 const audience=(p,c)=>c?.scope==='world'||(c?.scope&&p.group===c.scope)
 const viewToken=uid()+uid()
 const board=()=>{const c=settings();return audience(player,c)?c:{url:'https://stormborngames.netlify.app',scope:player.group||'world',token:viewToken,consent:'read-only'}}
 const boardKey=c=>JSON.stringify([c.url,c.scope,c.token,c.consent])
 const filterKey=(c,f)=>'cache.'+player.id+'.'+c.scope+'.'+(c.consent==='read-only'?'read.':'')+JSON.stringify(f)
 const pending=p=>get('queue.'+p.id,[])
 const listeners=new Set()
 const notify=()=>listeners.forEach(fn=>fn())
 let status='',refreshError='',inFlight=null
 async function call(c,data){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),12000)
  try{
   const res=await fetch(c.url+'/.netlify/functions/rankings',{method:'POST',credentials:'omit',redirect:'error',
    headers:{'Content-Type':'application/json'},signal:controller.signal,body:JSON.stringify({...data,scope:c.scope,token:c.token})})
   if(res.status===400||res.status===413)return 'rejected'
   if(!res.ok)throw Error('Service unavailable')
   return await res.json()
  }finally{clearTimeout(timer)}
 }
 function start(s){
  const c=settings()
  if(!audience(player,c))return
  s.run.uid=uid()
  s.run.events=[]
  s.run.consent=c.consent
  if(navigator.onLine)call(c,{action:'start',run:{uid:s.run.uid,id:s.game.id==="world"?s.selected:s.game.id,mode:s.mode}}).catch(()=>{})
 }
 function event(s,target){
  if(s.run?.events)s.run.events.push([s.game.id==="world"?0:s.ids.indexOf(s.selected),s.game.id==="world"&&target>=0?0:target,s.elapsedMs])
 }
 function finish(run){
  const c=settings()
  if(!run.events||run.consent!==c?.consent||!audience(player,c))return
  const queue=pending(player)
  queue.push(run)
  if(!put('queue.'+player.id,queue))return false
  flush()
  return true
 }
 // A restored browser may have several game tabs receiving online at once.
 // The server also deduplicates for browsers without the Web Locks API.
 function flush(){
  if(inFlight)return inFlight
  if(!navigator.onLine)return Promise.resolve()
  const sending=navigator.locks?navigator.locks.request('stormborn-queue',sendPending):sendPending()
  inFlight=sending.finally(()=>{inFlight=null;notify()})
  return inFlight
 }
 async function sendPending(){
  if(!navigator.onLine)return
  status=''
  for(const p of profiles){
   // Keep attempts in order per player. A failed host must not block other profiles.
   try{
    const c=settings(p)
    if(!audience(p,c))continue
    for(const run of pending(p)){
     if(run.consent!==c.consent||settings(p)?.consent!==c.consent)break
     const name=[p.avatar,p.name,p.country].filter(Boolean).join(' ')
     const response=await call(c,{action:'finish',run,name})
     if(settings(p)?.consent!==c.consent)break
     if(!['timed','community','duplicate','rejected'].includes(response))throw Error()
     if(response==='rejected')put('rejected.'+p.id,get('rejected.'+p.id,0)+1)
     put('queue.'+p.id,pending(p).filter(x=>x.uid!==run.uid))
    }
   }catch{
    if(p.id===player.id)status='Sync paused. Will retry automatically.'
   }
  }
 }
 function cached(f){
  return get(filterKey(board(),f),null)
 }
 let sequence=0
 async function refresh(f){
  const c=board(),ticket=++sequence
  if(!navigator.onLine)return
  try{
   // Reconnection can take longer than a fixed refresh delay.
   if(inFlight)await inFlight
   if(ticket!==sequence||boardKey(board())!==boardKey(c)||!navigator.onLine)return
   const data=await call(c,{action:'rank',filter:f})
   if(!Array.isArray(data?.results)||!Number.isFinite(data.at)||boardKey(board())!==boardKey(c)||
      !data.results.every(r=>typeof r?.name==='string'&&r.name.length<=40&&Number.isFinite(r.value)))throw Error()
   if(data.total!==undefined&&(!Number.isSafeInteger(data.total)||data.total<0||data.offset!==(f.offset??0)||
      data.limit!==f.limit||data.results.length>f.limit||!data.results.every(r=>Number.isSafeInteger(r.position)&&r.position>=1&&r.position<=data.total)||
      (data.self!==null&&(!data.self?.self||typeof data.self.name!=='string'||data.self.name.length>40||!Number.isFinite(data.self.value)||!Number.isSafeInteger(data.self.position)))))throw Error()
   if(ticket!==sequence)return
   // Bound expendable cache space so it cannot displace puzzle saves.
   const name=filterKey(c,f)
   const all=Object.keys(localStorage).filter(k=>k.startsWith('sw.cache.')&&k!=='sw.'+name)
     .map(k=>({key:k,at:get(k.slice(3),null)?.at||0,length:localStorage[k].length})).sort((a,b)=>a.at-b.at)
   let bytes=JSON.stringify(data).length+all.reduce((total,item)=>total+item.length,0)
   while(all.length&&(bytes>300000||all.length>=40)){
    const last=all.shift()
    localStorage.removeItem(last.key);bytes-=last.length
   }
   if(bytes>300000||!put(name,data))throw Error()
   refreshError=''
  }catch{
   if(ticket!==sequence||boardKey(board())!==boardKey(c))return
   refreshError='Cannot refresh. Showing saved standings if available.'
  }
  notify()
 }
 function configure(url,scope){
  const parsed=new URL(url)
  if((parsed.protocol!=='https:'&&!(parsed.protocol==='http:'&&['127.0.0.1','localhost'].includes(parsed.hostname)))||parsed.username||parsed.password)throw Error('Use a trusted HTTPS address.')
  const k='identity.'+player.id+'.'+parsed.origin
  const token=get(k,null)||uid()+uid()
  if(!put(k,token)||!put('sync.'+player.id,{url:parsed.origin,scope,token,consent:uid()}))throw Error('Storage unavailable.')
  status='Sharing enabled for new attempts.'
  notify()
 }
 function disable(){
  sequence++
  refreshError=''
  put('sync.'+player.id,null);put('queue.'+player.id,[])
  for(const key of Object.keys(localStorage))if(key.startsWith('sw.cache.'+player.id+'.'))localStorage.removeItem(key)
  status='Sharing off.'
  notify()
 }
 async function withdraw(){
  if(await call(settings(),{action:'withdraw'})!=='removed')throw Error('Removal unsuccessful.')
  disable()
 }
 const reconnectListeners=new Set()
 let reconnectTimer
 function reconnect(){
  clearTimeout(reconnectTimer)
  if(document.hidden||!navigator.onLine){notify();return}
  reconnectTimer=setTimeout(async()=>{
   if(document.hidden||!navigator.onLine){notify();return}
   // Only an explicitly enabled, matching audience may send queued scores.
   if(profiles.some(p=>pending(p).length&&audience(p,settings(p))))await flush()
   if(!document.hidden&&navigator.onLine)reconnectListeners.forEach(fn=>fn())
   notify()
  },250)
 }
 addEventListener('online',reconnect)
 addEventListener('offline',()=>{clearTimeout(reconnectTimer);notify()})
 addEventListener('pageshow',reconnect)
 addEventListener('focus',reconnect)
 document.addEventListener('visibilitychange',reconnect)
 // Some WebViews resume with no online event. Retry only while visible,
 // including an open opted-in board whose network became reachable again.
 setInterval(()=>{
  if(profiles.some(p=>pending(p).length&&audience(p,settings(p)))||reconnectListeners.size)reconnect()
 },60000)
 return {start,event,finish,settings,board,configure,disable,withdraw,refresh,cached,flush,pending,listeners,reconnectListeners,info:()=>[status,refreshError].filter(Boolean).join(' ')}
})()
