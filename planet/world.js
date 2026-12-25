const World=(()=>{
 const {player,get,put,store}=League
 const key='planet.'+player.id
 const atlas=JSON.parse(document.getElementById('atlas-data').textContent)
 const ids=Object.keys(atlas.geometry),names=Object.fromEntries(ids.map(id=>[id,SGE.get(id).title]))
 const game={id:'world',title:'World Builder',width:1000,height:530,pieceName:'country',piecePlural:'countries',names,geometry:atlas.geometry}
 function read(){
  for(const k of [key,key+'.previous']){
   const data=get(k,null)
   if(data)try{return Economy.validate(data)}catch{}
  }
  return null
 }
 function change(fn){
  const raw=read()||Economy.empty()
  const old=JSON.stringify(raw)
  const {state,commit}=InventoryLibrary.open(player.id,raw)
  const result=fn(state)
  commit(key,old)
  return result
 }
 if(!read()){
  const completed=new Set(get('runs.'+player.id,[]).map(r=>r.id))
  for(const g of SGE.list())if(SRE.modes.some(m=>SGE.read(store,'stormborn.record.'+g.id+'.'+m)))completed.add(g.id)
  const s=Economy.empty()
  for(const id of completed)if(SGE.get(id))Economy.earn(s,id,'legacy-'+id,!!names[id])
  put(key,s)
 }
 function reward(s){
  if(!s.run)return
  const token=s.run.attempt||('legacy-'+s.game.id)
  try{s.rewarded=change(state=>Economy.earn(state,s.game.id,token,!!names[s.game.id]))}
  catch{s.saveWarning=true}
 }
 function totals(){
  const s=InventoryLibrary.open(player.id,read()||Economy.empty()).state,earned=Object.keys(s.unlocked),placed=Object.keys(s.placed)
  return {s,earned,placed,ready:earned.filter(k=>!s.placed[k])}
 }
 const active=new URLSearchParams(location.search).get('game')==='world'&&totals().earned.length>0
 function setup(){
  document.body.dataset.game='world'
  const q=selector=>document.querySelector('#gameScreen '+selector)
  q('h1').textContent='World Builder'
  q('header p').textContent=player.name+' · '+totals().s.coins.toLocaleString()+' Stormborn Coins'
  q('.stat').lastChild.textContent=' countries'
  q('.trayhead h2').firstChild.textContent='Ready to place '
  q('.traynav p').textContent='Your countries'
  q('#win h2').textContent='Earth assembled!'
  q('#mode').hidden=q('#again').hidden=true
  q('#neZoom').textContent='Zoom to piece'
  q('#reset').textContent='My World'
  q('.foot').textContent='Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.'
  q('#progress').setAttribute('aria-label','Countries placed')
  q('#map').insertAdjacentHTML('afterbegin','<path fill="#395060" fill-rule="evenodd" d="'+atlas.land+'"/>')
  document.querySelectorAll('#map .inset,#map .mapnote').forEach(n=>n.remove())
 }
 function restore(s){
  const {ready,placed}=totals()
  s.order=ready;s.placed=new Set(placed)
  s.save=()=>{
   if(!s.selected||!s.run)return true
   return SGE.write(store,'sw.builder.'+s.selected,{run:s.run,ms:s.elapsedMs})
  }
  return true
 }
 function select(s,id){
  if(!s.order.includes(id)||s.placed.has(id))return false
  if(s.selected!==id){
   s.pause()
   const prev=SGE.read(store,'sw.builder.'+id)
   s.run=prev?.run||{first:true,hints:0,misses:[],world:true}
   s.baseMs=prev?.ms||0;s.misses=s.run.misses.length
   s.selected=id
   if(!prev)Sync.start(s)
  }
  s.begin()
  return true
 }
 function commit(s){
  const id=s.selected,ms=Math.max(1,s.elapsedMs)
  const {events,consent,...info}=s.run
  const row={...info,id,ms,end:Date.now(),mode:s.mode}
  try{
   const added=change(state=>{
    if(!state.unlocked[id]||state.placed[id])return false
    state.placed[id]=row
    return true
   })
   if(added)Sync.finish({...row,events,consent})
   SGE.write(store,'sw.builder.'+id,null)
   s.baseMs=0;s.started=null;s.run=null
   return true
  }catch{return false}
 }
 function card(id){
  const s=totals().s
  const lines=SRE.modes.map(m=>[m,SGE.read(store,'stormborn.record.'+id+'.'+m)]).filter(a=>a[1])
  const box=document.getElementById('countryInfo')
  box.replaceChildren()
  const title=document.createElement('h2');title.textContent=names[id];box.append(title)
  const info=document.createElement('p'),r=s.placed[id]
  info.textContent=(r?'Placed in '+(r.ms/1000).toFixed(1)+'s · '+r.misses.length+' misses · '+r.hints+' assists. ':s.unlocked[id]?'Ready for placement. ':'Finish this country puzzle to unlock it. ')+lines.map(([m,x])=>m+' '+timeText(x.seconds)).join(' · ')
  box.append(info)
  for(const [label,url] of [['Visit puzzle','?game='+encodeURIComponent(id)],...(typeof CollectionShelves!=='undefined'&&CollectionShelves.some(m=>m.country===id)?[['My World','?planet=my&country='+encodeURIComponent(id)]]:[]),['Close','']]){
   const b=document.createElement('button');b.textContent=label;b.onclick=()=>url?location.href=url:box.close();box.append(b)
  }
  box.showModal()
 }
 function afterRender(){
  const {ready,placed}=totals()
  const select=document.getElementById('visitCountry')
  if(select.options.length!==ids.length+1){
   select.replaceChildren(new Option('Choose a country or territory…',''))
   for(const id of ids.slice().sort((a,b)=>names[a].localeCompare(names[b])))select.add(new Option(names[id],id))
  }
  select.hidden=false
  select.onchange=()=>{if(select.value)card(select.value);select.value=''}
  if(!ready.length&&!session.complete)say('All earned countries placed. Complete another country puzzle to add it here.')
  if(session.complete)say('Your world is complete. Keep building with cultural objects.')
  const s=totals().s,{groups,placed:count}=InventoryLibrary.stats(s)
  const layer=document.getElementById('objectLayer')
  layer.replaceChildren()
  if(count&&!s.preferences.hide){
   for(const [id,n] of Object.entries(groups)){
    if(!atlas.geometry[id])continue
    const [x,y]=atlas.geometry[id].c
    const badge=svgEl('g',{transform:'translate('+x+' '+y+')',role:'button','aria-label':names[id]+' objects',tabindex:0})
    badge.append(svgEl('circle',{r:10,fill:'#ffc25b',stroke:'#06253a'}))
    const t=svgEl('text',{x:0,y:4,'text-anchor':'middle','font-size':11,fill:'#132c36'});t.textContent=n;badge.append(t)
    badge.onclick=()=>location.href='?planet=my&country='+encodeURIComponent(id)
    badge.onkeydown=e=>{if(e.key==='Enter')badge.onclick()}
    layer.append(badge)
   }
  }
 }
 // Polar regions are permanent per-player decorations, not country placements.
 // Keep these flags inside the existing versioned wallet so backups and updates
 // retain them without changing country totals, scores or legacy save keys.
 const poles=['arctic','antarctica']
 const polarKey=id=>'polarPlaced.'+id
 function polarStatus(state,id){
  if(!poles.includes(id))return 'locked'
  if(state.preferences[polarKey(id)]===true)return 'placed'
  return Object.values(state.earned).includes(id)?'ready':'locked'
 }
 function placePolar(id){
  if(!poles.includes(id))return false
  return change(state=>{
   if(polarStatus(state,id)!=='ready')return false
   state.preferences[polarKey(id)]=true
   state.revision++
   return true
  })
 }
 function offer(s){
  const button=document.getElementById('placeNow')
  const {s:state}=totals(),id=s.game.id
  const polar=poles.includes(id)
  const available=polar?polarStatus(state,id)==='ready':state.unlocked[id]&&!state.placed[id]
  button.hidden=!available
  button.textContent=polar?'Place on Earth':'Place country now'
  button.onclick=()=>location.href=polar?'?polar='+encodeURIComponent(id):'?game=world&place='+encodeURIComponent(id)
  const label=document.getElementById('rewardText')
  label.textContent=(s.rewarded?'+'+Economy.config.reward+' Stormborn Coins · ':'')+state.coins.toLocaleString()+' coins'+(available?' · Your piece is saved. Place it now or later.':'')
 }
 return {game,active,setup,restore,select,commit,card,afterRender,totals,change,reward,offer,names,polarStatus,placePolar}
})()
