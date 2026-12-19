const {createHash}=require('node:crypto')
const SRE=require('./engine.js')
const maps=new Map(require('./catalog.json').map(m=>[m.id,{...m,pieces:m.sizes}]))
const ordered=[...maps.keys()].sort()
const hash=x=>createHash('sha256').update(x).digest('hex')
const key=x=>typeof x==='string'&&/^[a-f0-9]{24}$/.test(x)
function check(ok){if(!ok)throw new RangeError('Invalid request')}
function replay(run,now){
 check(SRE.valid(run,maps)&&key(run.uid))
 const {uid,id,mode,ms,end,hints,misses,challenge,events}=run
 const world=run.world===true
 if(world)check(!maps.get(id).board&&challenge===undefined)
 const m=world?{n:1}:maps.get(id)
 check(end<=now+60000&&end>now-366*86400000&&ms>=100*m.n&&ms<86400000)
 if(challenge!==undefined){
  check(Number.isInteger(challenge)&&ordered[challenge%maps.size]===id)
  check(SRE.modes[(challenge+Math.floor(challenge/maps.size))%3]===mode)
  check(Math.floor(end/86400000)===challenge)
 }
 check(Array.isArray(events)&&events.length===m.n+misses.length+hints&&events.length<=5000)
 const placed=new Set()
 let prev=0,errors=0,assists=0
 for(const event of events){
  check(Array.isArray(event)&&event.length===3)
  const [piece,target,t]=event
  check(Number.isInteger(piece)&&piece>=0&&piece<m.n&&!placed.has(piece))
  check(Number.isInteger(target)&&target>=-2&&target<m.n)
  check(Number.isInteger(t)&&t>=prev&&t<=ms)
  prev=t
  if(target===-2)assists++
  else if(target!==piece)check(misses[errors++]===piece)
  else placed.add(piece)
 }
 check(placed.size===m.n&&errors===misses.length&&assists===hints&&ms-prev<2000)
 return {uid,id,mode,ms,end,hints,misses,challenge,world}
}
async function update(store,k,fn){
 for(let n=0;n<5;n++){
  const old=await store.getWithMetadata(k,{type:'json'})
  const data=old?.data||{runs:[],starts:{}}
  const result=fn(data)
  if(result==='duplicate')return result
  const {modified}=await store.setJSON(k,data,old?{onlyIfMatch:old.etag}:{onlyIfNew:true})
  if(modified)return result
 }
 throw Error('Please retry')
}
async function handle(store,body,now=Date.now()){
 check(body&&typeof body==='object')
 const {scope,token,action,run,name,filter}=body
 check(key(scope)||scope==='world')
 check(typeof token==='string'&&/^[a-f0-9]{48}$/.test(token))
 const prefix=hash(scope)+'/', id=prefix+hash(token)
 if(action==='start'){
  check(key(run?.uid)&&maps.has(run.id)&&SRE.modes.includes(run.mode))
  return update(store,id,data=>{
   if(data.runs.some(r=>r.uid===run.uid)||data.starts[run.uid])return 'duplicate'
   data.starts={[run.uid]:{at:now,id:run.id,mode:run.mode}}
   return 'started'
  })
 }
 if(action==='finish'){
  check(typeof name==='string'&&name.length>0&&name.length<=40&&!/[\u0000-\u001f\u202a-\u202e]/.test(name))
  const r=replay(run,now)
  return update(store,id,data=>{
   if(data.runs.some(x=>x.uid===r.uid||(x.id===r.id&&x.mode===r.mode&&x.end===r.end)))return 'duplicate'
   if(r.world){
    check(data.runs.some(x=>!x.world&&x.id===r.id))
    if(data.runs.some(x=>x.world&&x.id===r.id))return 'duplicate'
   }
   const start=data.starts[r.uid]
   r.timed=!!start&&start.id===r.id&&start.mode===r.mode&&Math.abs(now-start.at-r.ms)<=Math.min(3000,r.ms*.2+400)
   if(r.timed)r.ms=Math.max(r.ms,now-start.at)
   delete data.starts[r.uid]
   r.first=run.first&&!data.runs.some(x=>x.id===r.id&&x.mode===r.mode)
   data.name=name
   data.runs.push(r)
   return r.timed?'timed':'community'
  })
 }
 if(action==='withdraw'){
  await store.delete(id)
  return 'removed'
 }
 check(action==='rank'&&filter)
 const {map,mode,period,n,timed}=filter
 check(Number.isInteger(n)&&n>=1&&n<=45&&['all',...SRE.modes].includes(mode))
 check(['all','day','week','month','season'].includes(period))
 const day=Math.floor(now/86400000),daily=map==='!daily'
 const selected=map==="!earth"?SRE.worldMaps(maps):new Map([...maps].filter(([k,m])=>daily?k===ordered[day%maps.size]:!map||map===k||map==='@'+m.region))
 check(selected.size>0)
 const from=new Date(now)
 from.setUTCHours(0,0,0,0)
 if(!daily){
  if(period==='week')from.setUTCDate(from.getUTCDate()-(from.getUTCDay()+6)%7)
  if(['month','season'].includes(period))from.setUTCDate(1)
  if(period==='season')from.setUTCMonth(Math.floor(from.getUTCMonth()/3)*3)
 }
 const results=[]
 const {blobs}=await store.list({prefix})
 for(let i=0;i<blobs.length;i+=12){
  await Promise.all(blobs.slice(i,i+12).map(async b=>{
   const data=await store.get(b.key,{type:'json'})
   if(!data?.name)return
   const eligible=data.runs.filter(r=>(!timed||r.timed)&&(!daily||r.challenge===day))
   const value=SRE.score(n,eligible,selected,mode,period==='all'&&!daily?0:+from)
   if(Number.isFinite(value))results.push({name:data.name,value,self:b.key===id})
  }))
 }
 results.sort((a,b)=>(a.value-b.value)*(SRE.low.has(n)?1:-1))
 return {results,at:now}
}
module.exports={handle}
