const League = (() => {
 const get=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('sw.'+key))??fallback}catch{return fallback}}
 const put=(key,value)=>{try{localStorage.setItem('sw.'+key,JSON.stringify(value));return true}catch{return false}}
 const uid=()=>Array.from(crypto.getRandomValues(new Uint8Array(12)),x=>x.toString(16).padStart(2,'0')).join('')
 const profiles=get('profiles',[{id:'solo',name:'Solo',avatar:'🧭',country:'',tag:uid()}])
 if(!profiles[0].tag)profiles[0].tag=uid()
 put('profiles',profiles)
 const player=profiles.find(p=>p.id===get('active','solo'))||profiles[0]
 const prefix=player.id==='solo'?'':'sw.player.'+player.id+'.'
 const store={
  getItem:key=>localStorage.getItem(prefix+key),
  setItem:(key,value)=>localStorage.setItem(prefix+key,value)
 }
 function begin(s){
  if(s.run)return
  const key='tried.'+player.id+'.'+s.game.id+'.'+s.mode
  const first=!get(key,false)&&!SGE.read(s.store,'stormborn.record.'+s.game.id+'.'+s.mode)&&!s.placed.size&&!s.misses&&!s.base
  s.run={attempt:uid(),first,hints:0,misses:[],legacy:!!(s.placed.size||s.misses||s.base)}
  put(key,true);Sync.start(s)
 }
 function finish(s){
  if(!s.run||s.run.legacy)return
  const key='runs.'+player.id, rows=get(key,[])
  const {events,consent,...data}=s.run
  const result={...data,challenge:s.challenge,id:s.game.id,mode:s.mode,end:Date.now(),ms:Math.max(1,s.baseMs)}
  rows.push(result)
  if(Sync.finish({...result,events,consent})===false)s.saveWarning=true
  if(!put(key,rows))s.saveWarning=true
 }
 function assist(s){if(s.selected){begin(s);Sync.event(s,-2);s.run.hints++;s.save()}}
 function createSession(game){
  const day=Math.floor(Date.now()/86400000)
  const games=SGE.list().sort((a,b)=>a.id<b.id?-1:1)
  const daily=new URLSearchParams(location.search).get('challenge')===String(day)&&games[day%games.length].id===game.id
  const s=new SGE.PuzzleSession(game,{store})
  if(daily){
   s.challenge=day
   s.key='sw.daily.session'
   const mode=SRE.modes[(day+Math.floor(day/games.length))%3]
   const reset=s.reset.bind(s)
   s.reset=()=>{
    let seed=day
    s.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
    reset(mode)
   }
   const restore=s.restore.bind(s)
   s.restore=()=>SGE.read(store,s.key)?.challenge===day&&restore()
   document.getElementById('mode').value=mode
   document.getElementById('mode').disabled=true
  }
  return s
 }
 return {get,put,uid,profiles,player,store,begin,finish,assist,createSession}
})()
