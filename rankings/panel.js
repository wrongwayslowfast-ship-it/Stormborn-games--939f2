;(()=>{
 const {get,put,uid,profiles,player,store}=League
 const el=id=>document.getElementById('sw'+id)
 const val=id=>el(id).value
 const text=(id,s)=>el(id).textContent=s
 const click=(id,fn)=>el(id).onclick=fn
 const option=(box,label,value)=>box.append(new Option(label,value))
 const group=(box,label)=>{const g=document.createElement('optgroup');g.label=label;box.append(g);return g}
 const row=(box,label,value)=>{
  const line=document.createElement('div'),b=document.createElement('strong')
  line.className='sw-row';b.textContent=value;line.append(label,b);box.append(line);return line
 }
 const collections={'arctic':['arctic'],'antarctica':['antarctica'],'north-america':['usa','mexico','canada','greenland'],'south-america':southIds,asia:[...asiaIds,'vietnam'],europe:europeIds}
 let active
 for(const id of regionIds){
  if(['africa','oceania','central-america','caribbean'].includes(id))collections[active=id]=[]
  if(typeof STORMBORN_TERRITORY_REGIONS==='undefined'||!STORMBORN_TERRITORY_REGIONS[id])collections[active].push(id)
 }
 if(typeof STORMBORN_TERRITORY_REGIONS!=='undefined')for(const [id,region] of Object.entries(STORMBORN_TERRITORY_REGIONS))if(!collections[region].includes(id))collections[region].push(id)
 const maps=SRE.catalog(SGE.list(),collections)
 const titles=Object.fromEntries(Object.keys(collections).map(k=>[k,maps.get(k)?.title||'North America']))
 const label=p=>[p.avatar,p.name,p.country].filter(Boolean).join(' ')
 const runs=p=>get('runs.'+p.id,[]).filter(r=>SRE.valid(r,maps))
 const avatars=['','🧭','🌎','🦉','🦊','🐢','🐋','🦁','🐼','🚀','🏔️']
 const code=()=>player.group||''
 const key=scope=>'cards.'+player.id+'.'+(scope==='group'?code():'world')
 const msg=s=>text('Message',s)
 const save=(k,v)=>{if(!put(k,v))throw Error('Browser storage is unavailable or full.')}
 const safe=fn=>()=>{try{fn()}catch(e){msg(e instanceof SyntaxError?'Check the pasted card.':e.message)}}
 const day=Math.floor(Date.now()/86400000)
 const daily=[...maps.values()].sort((a,b)=>a.id<b.id?-1:1)[day%maps.size]
 const dailyMode=SRE.modes[(day+Math.floor(day/maps.size))%3]
 function start(period){
  const d=new Date()
  d.setUTCHours(0,0,0,0)
  if(period==='all')return 0
  if(period==='week')d.setUTCDate(d.getUTCDate()-(d.getUTCDay()+6)%7)
  if(period==='month'||period==='season')d.setUTCDate(1)
  if(period==='season')d.setUTCMonth(Math.floor(d.getUTCMonth()/3)*3)
  return +d
 }
 function records(){
  const all=new Map()
  for(const m of maps.values()){
   const times=SRE.modes.flatMap(d=>{
    const r=SGE.read(store,'stormborn.record.'+m.id+'.'+d)
    return r?[d+' '+timeText(r.seconds)]:[]
   })
   if(times.length)all.set(m.id,times)
  }
  return all
 }
 function refresh(){
  const n=records().size
  text('Who',label(player))
  text('Progress',n+' / '+maps.size+' maps completed')
  el('Fill').style.width=(100*n/maps.size)+'%'
  text('Daily','Daily · '+daily.title+' · '+dailyMode+' →')
 }
 click('Daily',()=>{
  location.href='?game='+encodeURIComponent(daily.id)+'&challenge='+day
 })
 const params=new URLSearchParams(location.search)
 if(session.challenge===day){
  const banner=document.createElement('small')
  banner.textContent='Daily challenge · '+dailyMode+' · UTC'
  gameScreen.querySelector('header').prepend(banner)
 }
 const sections=['Ranks','Passport','Players','Groups']
 function tab(i){
  sections.forEach((id,j)=>{
   el(id).hidden=i!==j
   el('Tabs').children[j].setAttribute('aria-pressed',String(j===i))
  })
  msg('')
  if(i===0)rank()
  if(i===1)passport()
  if(i===3)groupInfo()
 }
 Array.from(el('Tabs').children).forEach((b,i)=>b.onclick=()=>tab(i))
 function open(show){
  el('Panel').hidden=!show
  el('Open').setAttribute('aria-expanded',String(show))
  text('Open',show?'Close ×':'Online rankings ↗')
  if(show){el('Scope').value='online';tab(0)}
 }
 click('Open',()=>open(el('Panel').hidden))
 const catNames=['Speed and performance','Accuracy and precision','Exploration and completion','Improvement and mastery','Elite and overall']
 catNames.forEach((title,j)=>{
  const g=group(el('Category'),title)
  SRE.names.slice(j*9,j*9+9).forEach((name,i)=>option(g,name,9*j+i+1))
 })
 el('Category').value='45'
 option(el('Map'),'World Builder · placements','!earth')
 option(el('Map'),'Daily · '+daily.title,'!daily')
 const regions=group(el('Map'),'Collections')
 for(const [id,title] of Object.entries(titles)){
  option(regions,title+' collection','@'+id)
  const g=group(el('Map'),title)
  for(const k of collections[id])option(g,maps.get(k).title+(k===id?' board':''),k)
 }
 let filter=null, refreshTimer, refreshing=false, rankOffset=0, rankPageKey=""
 function rank(fetchNew=true){
  const n=Number(val('Category')), map=val('Map'), scope=val('Scope')
  const filtered=map==='!earth'?SRE.worldMaps(maps):new Map([...maps].filter(([id,m])=>!map||id===map||'@'+m.region===map))
  const isDaily=map==='!daily'
  const mode=map==='!earth'?'all':isDaily?dailyMode:val('Mode'), since=isDaily?start('day'):start(val('Period'))
  el('Mode').disabled=el('Period').disabled=isDaily
  if(isDaily){filtered.set(daily.id,daily);el('Mode').value=dailyMode;el('Period').value='day'}
  if(map==='!earth'){
   el('Mode').disabled=true;el('Mode').value='all'
  }
  const list=scope==='family'?profiles:scope==='group'?profiles.filter(p=>code()&&p.group===code()):[player]
  const entrants=list.map(p=>({name:label(p),rows:map==='!earth'?Object.values(get('planet.'+p.id,{placed:{}}).placed):runs(p),tag:p.tag}))
  if(scope==='world'||(scope==='group'&&code())){
   for(const card of get(key(scope),[]))if(!entrants.some(x=>x.tag===card.tag))entrants.push(card)
  }
  let results=entrants.map(p=>({...p,value:SRE.score(n,isDaily?p.rows.filter(r=>r.challenge===day):p.rows,filtered,mode,since)}))
   .filter(p=>p.value!=null).sort((a,b)=>(a.value-b.value)*(SRE.low.has(n)?1:-1)||(a.name<b.name?-1:a.name>b.name?1:0)||(a.tag<b.tag?-1:a.tag>b.tag?1:0))
  text('Rule',SRE.rules[n-1]+'. '+(SRE.low.has(n)?'Lower':'Higher')+' wins.'+(n<=6&&filtered.size>1?' Times adjusted to 10 weighted pieces on Normal. Select one map for actual times.':'')+
   ([28,29,30,32,35].includes(n)?' Compare the first three and latest three of at least six finishes on the same map and difficulty.':''))
  if(map==='!earth')text('Rule',n===23?'Percentage of the '+SRE.worldMaps(maps).size+' countries placed.':n===19?'Unique countries placed.':'Placement results only. Each country counts as one piece. Difficulty and replay awards do not apply.')
  const online=scope==='online'
  el('Verify').hidden=!online
  el('Refresh').hidden=!online
  el('Competition').hidden=!online
  el('Refresh').disabled=refreshing||!navigator.onLine
  const base=online?{map,mode,period:val('Period'),n,timed:val('Verified')==='timed'}:null
  const pageKey=JSON.stringify([base,scope,online?Sync.board().scope:null])
  if(pageKey!==rankPageKey){rankOffset=0;rankPageKey=pageKey}
  filter=online?{...base,limit:100,offset:rankOffset}:null
  const cache=online?Sync.cached(filter):null
  if(online){
   results=(cache?.results||[]).map(r=>({...r,name:r.name+(r.self?' · you':'')}))
   if(fetchNew){clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(filter&&!el('Panel').hidden&&!el('Ranks').hidden)Sync.refresh(filter)},250)}
  }
  const table=el('Table');table.replaceChildren()
  let position=0
  results.forEach((p,i)=>{
   if(Number.isInteger(p.position)&&p.position>0)position=p.position
   else if(!i||SRE.format(n,p.value)!==SRE.format(n,results[i-1].value))position=i+1
   row(table,(position===1?'🏆 ':'#'+position+' ')+p.name,SRE.format(n,p.value)).setAttribute('data-no-translate','')
  })
  if(!results.length)table.textContent=scope==='group'&&!code()?'Join a group in Groups first.':'No qualifying finishes for these filters yet.'
  const paginated=online&&Number.isSafeInteger(cache?.total)&&cache?.offset===rankOffset
  el('RankPager').hidden=!online||(!paginated&&!rankOffset)||(paginated&&cache.total<=100&&!rankOffset)
  el('PrevRank').disabled=rankOffset===0
  el('NextRank').disabled=!paginated||rankOffset+100>=cache.total
  text('RankPage',paginated?((cache.results.length?rankOffset+1:0)+'–'+Math.min(rankOffset+cache.results.length,cache.total)+' / '+cache.total):'…')
  const own=el('OwnRank');own.replaceChildren()
  own.hidden=!paginated||!cache.self||results.some(r=>r.self)
  if(!own.hidden)row(own,'#'+cache.self.position+' '+cache.self.name+' · you',SRE.format(n,cache.self.value)).setAttribute('data-no-translate','')
  if(online){
   const c=Sync.settings(),board=Sync.board()
   if(!cache)table.textContent=navigator.onLine?'Loading live standings, or waiting for the server.':'Offline. Standings will load when you reconnect.'
   const pending=Sync.pending(player).length
   text('Note',(board.scope==='world'?'Worldwide':'Private group')+' · '+(c?'Competing':'Viewing only · scores private')+' · '+(cache?'Last sync '+new Date(cache.at).toLocaleString():'Not yet connected')+
    (pending?' · '+pending+' pending':'')+(navigator.onLine?'':' · offline')+(navigator.onLine?' '+Sync.info():''))
   return
  }
  text('Note',scope==='world'?'Your results and manually exchanged cards only. No live global placement.':
    scope==='group'?'Current group · Imported cards are self-reported.':'Stored in this browser. No account required.')
 }
 for(const id of ['Scope','Period','Map','Mode','Category','Verified'])el(id).onchange=rank
 click('PrevRank',()=>{rankOffset=Math.max(0,rankOffset-100);rank()})
 click('NextRank',()=>{rankOffset+=100;rank()})
 function passport(){
  const box=el('Passport'),all=records(),history=runs(player)
  box.replaceChildren()
  const earth=World.totals()
  row(box,'Stormborn Coins',earth.s.coins.toLocaleString())
  row(box,'Earth assembled',earth.placed.length+' / '+SRE.worldMaps(maps).size)
  row(box,'Cultural objects',InventoryLibrary.stats(earth.s).completed)
  row(box,'Maps stamped',all.size+' / '+maps.size)
  row(box,'Tracked finishes',history.length)
  row(box,'Placements',history.reduce((a,r)=>a+maps.get(r.id).n,0))
  row(box,'Misses',history.reduce((a,r)=>a+r.misses.length,0))
  row(box,'Assists',history.reduce((a,r)=>a+r.hints,0))
  for(const [category,title] of [[10,'Accuracy'],[37,'Proficiency'],[28,'Improvement · points']]){
   row(box,title,SRE.format(category,SRE.score(category,history,maps)))
  }
  // The original trophy requirements are permanent; adding Puerto Rico
  // expands the completion denominator but cannot revoke a legacy trophy.
  const legacy=typeof STORMBORN_LEGACY_GEOGRAPHY==='undefined'?{maps:[...maps.keys()],world:[...SRE.worldMaps(maps).keys()]}:STORMBORN_LEGACY_GEOGRAPHY
  const placed=new Set(earth.placed)
  const h=document.createElement('h3');h.textContent='Trophy room';box.append(h)
  for(const [title,n] of [['First stamp',all.size],['Explorer',all.size>=10],['Perfect run',history.some(r=>!r.misses.length)],
    ['Solo navigator',history.some(r=>!r.hints)],['Triple crown',[...all.values()].some(t=>t.length===3)],
    ['World atlas',legacy.maps.every(id=>all.has(id))],['Planet builder',legacy.world.every(id=>placed.has(id))],['Curator',InventoryLibrary.stats(earth.s).placed>0]])row(box,title,n?'🏅 Earned':'Locked')
  for(const [region,ids] of Object.entries(collections)){
   const d=document.createElement('details'),s=document.createElement('summary')
   s.textContent=titles[region]+' · '+ids.filter(id=>all.has(id)).length+'/'+ids.length
   d.append(s)
   for(const id of ids)row(d,maps.get(id).title,all.get(id)?.join(' · ')||'—')
   box.append(d)
  }
  const recent=document.createElement('h3');recent.textContent='Recent finishes';box.append(recent)
  for(const r of history.slice(-10).reverse())row(box,maps.get(r.id).title+' · '+r.mode,(r.ms/1000).toFixed(2)+'s · '+r.misses.length+' misses · '+r.hints+' assists')
 }
 function switchTo(p){
  save('active',p.id)
  location.href=location.pathname+'?rankings=1'
 }
 for(const p of profiles){
  const b=document.createElement('button');b.textContent=label(p);b.setAttribute('aria-pressed',String(p===player))
  b.onclick=safe(()=>switchTo(p));el('List').append(b)
 }
 for(const a of avatars)option(el('Avatar'),a||'No avatar',a)
 el('Name').value=player.name;el('Avatar').value=player.avatar;el('Country').value=player.country
 for(const id of ['Edit','New'])click(id,safe(()=>{
  const name=val('Name').trim(),country=val('Country').trim().toUpperCase()
  if(!name||!/^(?:[A-Z]{2})?$/.test(country))return msg('Enter a nickname and leave the country blank or use two letters.')
  const p=id==='New'?{id:uid(),tag:uid()}:player
  if(profiles.some(x=>x!==p&&x.name.toLowerCase()===name.toLowerCase()))return msg('Choose a different nickname for this player.')
  Object.assign(p,{name,country,avatar:val('Avatar')})
  if(id==='New')profiles.push(p)
  save('profiles',profiles);switchTo(p)
 }))
 function groupInfo(){
  text('GroupList',code()?'Current invite code · '+code():'No active group')
  el('Code').value=code()
  el('Card').value=''
 }
 for(const action of ['Create','Join','Leave'])click(action,safe(()=>{
  const next=action==='Create'?uid():action==='Join'?val('Code').trim().toLowerCase():''
  if(action==='Join'&&!/^[a-f0-9]{24}$/.test(next))return msg('Enter the 24-character invite code.')
  if(Sync.settings()?.scope===code()&&next!==code())return msg('Stop group sharing before changing groups.')
  if(code()&&code()!==next&&!localizedConfirm('Leave your current group? Imported cards for this group will be cleared on this profile.'))return
  const previous=code()&&code()!==next?key('group'):null
  save('profiles',profiles.map(p=>p===player?{...p,group:next}:p))
  player.group=next;groupInfo()
  if(previous)save(previous,[])
  if(!Sync.settings())el('Share').value=next?'group':'world'
  msg(!next?'Group left.':Sync.settings()?.scope==='world'?'You are still sharing worldwide. Stop sharing before switching to the group.':'Group ready. Use Online standings for shared scores or Private group for cards.')
 }))
 const audience=()=>val('Audience')==='world'?'world':code()
 el('Audience').onchange=()=>{el('Card').value=''}
 click('Export',safe(()=>{
  if(!audience())return msg('Create or join a group first.')
  if(runs(player).length>2500)return msg('History exceeds the 2,500-finish card limit.')
  if(!localizedConfirm('Include your nickname, avatar, country and full finish history in this '+val('Audience')+' card?'))return
  el('Card').value=JSON.stringify({v:1,audience:audience(),tag:player.tag,name:label(player),rows:[...runs(player),...Object.values(World.totals().s.placed)].map(({uid,attempt,...r})=>r)})
  if(val('Card').length>500000){el('Card').value='';return msg('History exceeds the card size limit.')}
  msg('Card prepared on this device. Copy and share it privately.')
 }))
 click('Copy',async()=>{
  el('Card').select()
  try{await navigator.clipboard.writeText(val('Card'));msg('Copied.')}catch{msg('Use your device’s Copy command on the selected text.')}
 })
 click('Import',safe(()=>{
  if(!audience())return msg('Join a group first.')
  if(val('Card').length>500000)return msg('Card exceeds 500,000 characters.')
  const c=JSON.parse(val('Card'))
  if(!c||c.v!==1||c.audience!==audience()||typeof c.tag!=='string'||!/^[a-f0-9]{24}$/.test(c.tag)||
    typeof c.name!=='string'||!c.name.trim()||c.name.length>40||!Array.isArray(c.rows)||c.rows.length>2500||
    !c.rows.every(r=>SRE.valid(r,maps)))return msg('Invalid card or wrong audience.')
  if(c.tag===player.tag)return msg('Your results are already included.')
  const k=key(val('Audience')),cards=get(k,[]).filter(x=>x.tag!==c.tag)
  cards.push({tag:c.tag,name:c.name+' · imported',rows:c.rows})
  save(k,cards);msg('Card saved. Reimporting replaces this player’s earlier card.')
 }))
 click('Clear',safe(()=>{
  if(audience()&&localizedConfirm('Clear imported cards for this audience?')){save(key(val('Audience')),[]);msg('Cards cleared.')}
 }))
 function health(){
  const c=Sync.settings()
  if(!c&&el('Share').disabled&&code())el('Share').value='group'
  el('Share').disabled=el('Host').disabled=!!c
  el('Sync').disabled=refreshing||!navigator.onLine
  el('OnlineBoard').hidden=false
  text('Health',(c?'Sharing · '+(c.scope==='world'?'World':'Group'):'Sharing off')+' · '+Sync.pending(player).length+' pending · '+get('rejected.'+player.id,0)+' declined. '+Sync.info())
  if(filter)rank(false)
 }
 el('Host').value=Sync.settings()?.url||'https://stormborngames.netlify.app'
 el('Share').value=(Sync.settings()?.scope||code()||'world')==='world'?'world':'group'
 Sync.listeners.add(health)
 click('Connect',safe(()=>{
  if(Sync.settings())return msg('Turn off existing sharing first.')
  const scope=val('Share')==='world'?'world':code()
  if(!scope)return msg('Create or join a group first.')
  const url=new URL(val('Host'))
  const target=scope==='world'?'worldwide standings':'your current private group'
  if(localizedConfirm('Send future results and your profile to '+url.origin+' for '+target+'?')){
   Sync.configure(url.origin,scope);msg('Sharing is enabled. Tap Open online standings.')
  }
 }))
 click('Stop',()=>{if(localizedConfirm('Stop sharing and discard pending uploads? Previously submitted scores stay online.'))Sync.disable()})
 click('Delete',async()=>{
  if(!Sync.settings()||!localizedConfirm('Delete this player’s scores from the selected online board?'))return
  try{await Sync.withdraw();msg('Online scores removed.')}catch{msg('Could not remove scores. Check your connection and retry.')}
 })
 async function syncNow(){
  if(refreshing||!navigator.onLine)return
  clearTimeout(refreshTimer)
  refreshing=true
  el('Refresh').disabled=el('Sync').disabled=true
  text('Refresh','Refreshing…')
  try{await Sync.flush();if(filter)await Sync.refresh(filter)}
  finally{
   refreshing=false
   el('Sync').disabled=false
   text('Refresh','Refresh standings')
   health()
  }
 }
 click('OnlineBoard',()=>{el('Scope').value='online';tab(0)})
 click('Competition',()=>{tab(3);el('CompetitionSettings').open=true})
 click('Sync',syncNow)
 click('Refresh',syncNow)
 click('Backup',safe(()=>{el('Data').value=Backup.prepare();msg('Backup ready. Save the file or copy the text somewhere private.')}))
 click('SaveFile',safe(()=>{
  const a=document.createElement('a')
  a.download='Stormborn-'+new Date().toISOString().slice(0,10)+'.json'
  a.href=URL.createObjectURL(new Blob([Backup.prepare()],{type:'application/json'}));a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),10000)
  msg('If your device does not download files, use Copy backup.')
 }))
 click('CopyBackup',async()=>{
  el('Data').value=Backup.prepare();el('Data').select()
  try{await navigator.clipboard.writeText(val('Data'));msg('Backup copied.')}catch{msg('Use the device Copy command.')}
 })
 el('File').onchange=async()=>{const f=el('File').files[0];if(f)el('Data').value=await f.text()}
 click('Restore',safe(()=>Backup.restore(val('Data'),maps)))

 // Offline interface language pilot. Never touches player or cloud storage.
 const languageKey='stormborn.interface.language'
 const dictionaries={vi:{
 'World Puzzles':'Ghép hình thế giới','Build the world, one piece at a time. Always free to play.':'Xây dựng thế giới, từng mảnh ghép một. Luôn miễn phí.',
 'World Builder':'Xây dựng thế giới','World Map':'Bản đồ thế giới','Geography puzzles':'Ghép hình địa lý','Boxes':'Hộp quà','Inventory':'Kho đồ','Collections':'Bộ sưu tập','My World':'Thế giới của tôi','Progress':'Tiến độ','Settings':'Cài đặt','Your journey':'Hành trình của bạn','Online rankings ↗':'Bảng xếp hạng trực tuyến ↗','Save & Sync':'Lưu và đồng bộ','Restore existing game progress':'Khôi phục tiến độ trò chơi','Open official game website ↗':'Mở trang web chính thức ↗','Connect my website save':'Kết nối bản lưu trên web','Game saves and online sync':'Lưu trò chơi và đồng bộ trực tuyến','Cultural collections':'Bộ sưu tập văn hóa','Polar regions':'Vùng cực','South America':'Nam Mỹ','North America':'Bắc Mỹ','Asia':'Châu Á','Europe':'Châu Âu','Africa':'Châu Phi','Oceania':'Châu Đại Dương','Continue World Builder':'Tiếp tục xây dựng thế giới','Finish a country puzzle to unlock Earth.':'Hoàn thành một câu đố quốc gia để mở khóa Trái Đất.','Progress saves automatically on this device. When online, tap Save & Sync on each linked device to share your latest progress.':'Tiến độ tự động lưu trên thiết bị này. Khi có mạng, nhấn Lưu và đồng bộ trên mỗi thiết bị đã liên kết để chia sẻ tiến độ mới nhất.','This device’s progress saved · Online backup up to date':'Đã lưu tiến độ trên thiết bị · Bản sao trực tuyến đã cập nhật'
 }}
 Object.assign(dictionaries,{"es":{"World Puzzles":"Puzles del mundo","World Builder":"Construye el mundo","World Map":"Mapa mundial","Geography puzzles":"Puzles geográficos","Boxes":"Cajas","Inventory":"Inventario","Collections":"Colecciones","My World":"Mi mundo","Progress":"Progreso","Settings":"Configuración","Your journey":"Tu viaje","Save & Sync":"Guardar y sincronizar","Restore existing game progress":"Restaurar progreso del juego","Open official game website ↗":"Abrir sitio web oficial ↗","Connect my website save":"Conectar mi partida web","Game saves and online sync":"Partidas guardadas y sincronización","Cultural collections":"Colecciones culturales","Polar regions":"Regiones polares","Continue World Builder":"Continuar construyendo el mundo"},"zh":{"World Puzzles":"世界拼图","World Builder":"世界建造","World Map":"世界地图","Geography puzzles":"地理拼图","Boxes":"宝箱","Inventory":"物品栏","Collections":"收藏","My World":"我的世界","Progress":"进度","Settings":"设置","Your journey":"你的旅程","Save & Sync":"保存并同步","Restore existing game progress":"恢复已有游戏进度","Open official game website ↗":"打开官方网站 ↗","Connect my website save":"连接网页存档","Game saves and online sync":"游戏存档与在线同步","Cultural collections":"文化收藏","Polar regions":"极地地区","Continue World Builder":"继续建造世界"},"hi":{"World Puzzles":"विश्व पहेलियाँ","World Builder":"विश्व निर्माण","World Map":"विश्व मानचित्र","Geography puzzles":"भूगोल पहेलियाँ","Boxes":"बक्से","Inventory":"सामग्री","Collections":"संग्रह","My World":"मेरा संसार","Progress":"प्रगति","Settings":"सेटिंग्स","Your journey":"आपकी यात्रा","Save & Sync":"सहेजें और सिंक करें","Restore existing game progress":"पुरानी खेल प्रगति बहाल करें","Open official game website ↗":"आधिकारिक वेबसाइट खोलें ↗","Connect my website save":"वेब सेव जोड़ें","Game saves and online sync":"खेल सेव और ऑनलाइन सिंक","Cultural collections":"सांस्कृतिक संग्रह","Polar regions":"ध्रुवीय क्षेत्र","Continue World Builder":"विश्व निर्माण जारी रखें"},"ar":{"World Puzzles":"ألغاز العالم","World Builder":"بناء العالم","World Map":"خريطة العالم","Geography puzzles":"ألغاز الجغرافيا","Boxes":"الصناديق","Inventory":"المخزون","Collections":"المجموعات","My World":"عالمي","Progress":"التقدم","Settings":"الإعدادات","Your journey":"رحلتك","Save & Sync":"حفظ ومزامنة","Restore existing game progress":"استعادة تقدم اللعبة","Open official game website ↗":"فتح الموقع الرسمي ↗","Connect my website save":"ربط حفظ الموقع","Game saves and online sync":"حفظ اللعبة والمزامنة عبر الإنترنت","Cultural collections":"المجموعات الثقافية","Polar regions":"المناطق القطبية","Continue World Builder":"متابعة بناء العالم"},"fr":{"World Puzzles":"Puzzles du monde","World Builder":"Construction du monde","World Map":"Carte du monde","Geography puzzles":"Puzzles géographiques","Boxes":"Boîtes","Inventory":"Inventaire","Collections":"Collections","My World":"Mon monde","Progress":"Progression","Settings":"Paramètres","Your journey":"Votre voyage","Save & Sync":"Enregistrer et synchroniser","Restore existing game progress":"Restaurer la progression","Open official game website ↗":"Ouvrir le site officiel ↗","Connect my website save":"Connecter ma sauvegarde web","Game saves and online sync":"Sauvegardes et synchronisation","Cultural collections":"Collections culturelles","Polar regions":"Régions polaires","Continue World Builder":"Continuer la construction du monde"},"pt":{"World Puzzles":"Quebra-cabeças do mundo","World Builder":"Construção do mundo","World Map":"Mapa-múndi","Geography puzzles":"Quebra-cabeças geográficos","Boxes":"Caixas","Inventory":"Inventário","Collections":"Coleções","My World":"Meu mundo","Progress":"Progresso","Settings":"Configurações","Your journey":"Sua jornada","Save & Sync":"Salvar e sincronizar","Restore existing game progress":"Restaurar progresso do jogo","Open official game website ↗":"Abrir site oficial ↗","Connect my website save":"Conectar meu jogo salvo na web","Game saves and online sync":"Jogos salvos e sincronização","Cultural collections":"Coleções culturais","Polar regions":"Regiões polares","Continue World Builder":"Continuar construindo o mundo"},"bn":{"World Puzzles":"বিশ্বের ধাঁধা","World Builder":"বিশ্ব নির্মাণ","World Map":"বিশ্ব মানচিত্র","Geography puzzles":"ভূগোলের ধাঁধা","Boxes":"বাক্স","Inventory":"মজুত","Collections":"সংগ্রহ","My World":"আমার বিশ্ব","Progress":"অগ্রগতি","Settings":"সেটিংস","Your journey":"আপনার যাত্রা","Save & Sync":"সংরক্ষণ ও সিঙ্ক","Restore existing game progress":"আগের গেমের অগ্রগতি ফিরিয়ে আনুন","Open official game website ↗":"অফিশিয়াল ওয়েবসাইট খুলুন ↗","Connect my website save":"ওয়েব সেভ সংযুক্ত করুন","Game saves and online sync":"গেম সেভ ও অনলাইন সিঙ্ক","Cultural collections":"সাংস্কৃতিক সংগ্রহ","Polar regions":"মেরু অঞ্চল","Continue World Builder":"বিশ্ব নির্মাণ চালিয়ে যান"},"ru":{"World Puzzles":"Пазлы мира","World Builder":"Создание мира","World Map":"Карта мира","Geography puzzles":"Географические пазлы","Boxes":"Коробки","Inventory":"Инвентарь","Collections":"Коллекции","My World":"Мой мир","Progress":"Прогресс","Settings":"Настройки","Your journey":"Ваше путешествие","Save & Sync":"Сохранить и синхронизировать","Restore existing game progress":"Восстановить прогресс игры","Open official game website ↗":"Открыть официальный сайт ↗","Connect my website save":"Подключить сохранение с сайта","Game saves and online sync":"Сохранения и синхронизация","Cultural collections":"Культурные коллекции","Polar regions":"Полярные регионы","Continue World Builder":"Продолжить создание мира"},"ja":{"World Puzzles":"世界パズル","World Builder":"世界づくり","World Map":"世界地図","Geography puzzles":"地理パズル","Boxes":"ボックス","Inventory":"持ち物","Collections":"コレクション","My World":"マイワールド","Progress":"進捗","Settings":"設定","Your journey":"あなたの旅","Save & Sync":"保存と同期","Restore existing game progress":"ゲームの進捗を復元","Open official game website ↗":"公式サイトを開く ↗","Connect my website save":"ウェブ版のセーブを接続","Game saves and online sync":"ゲーム保存とオンライン同期","Cultural collections":"文化コレクション","Polar regions":"極地","Continue World Builder":"世界づくりを続ける"},"id":{"World Puzzles":"Teka-teki dunia","World Builder":"Membangun dunia","World Map":"Peta dunia","Geography puzzles":"Teka-teki geografi","Boxes":"Kotak","Inventory":"Inventaris","Collections":"Koleksi","My World":"Duniaku","Progress":"Kemajuan","Settings":"Pengaturan","Your journey":"Perjalanan Anda","Save & Sync":"Simpan dan sinkronkan","Restore existing game progress":"Pulihkan kemajuan permainan","Open official game website ↗":"Buka situs resmi ↗","Connect my website save":"Hubungkan simpanan web","Game saves and online sync":"Simpanan permainan dan sinkronisasi","Cultural collections":"Koleksi budaya","Polar regions":"Wilayah kutub","Continue World Builder":"Lanjutkan membangun dunia"}})
 for(const [code,entries] of Object.entries({"vi":{"Explore Earth":"Khám phá Trái Đất","← Home":"← Trang chủ","Choose a box":"Chọn hộp","Collection":"Bộ sưu tập","Common":"Thường","Uncommon":"Không thường","Rare":"Hiếm","Epic":"Sử thi","Legendary":"Huyền thoại","Ready to place":"Sẵn sàng đặt","Placed ✓":"Đã đặt ✓","Tier complete":"Hoàn thành cấp","Picture guide":"Hình hướng dẫn","Planet Earth":"Hành tinh Trái Đất","Choose a continent":"Chọn châu lục","Visit geography puzzle":"Chơi ghép hình địa lý","View collection":"Xem bộ sưu tập","Full map":"Toàn bản đồ","Confirm placement":"Xác nhận vị trí","All regions":"Tất cả vùng","Drag a piece or tap it and then its position.":"Kéo mảnh ghép hoặc chạm vào mảnh rồi chọn vị trí.","Select a loose piece first.":"Chọn một mảnh ghép trước.","Try a different position.":"Thử vị trí khác.","Piece fitted.":"Đã ghép mảnh.","Piece selected. Choose its position.":"Đã chọn mảnh. Chọn vị trí."},"es":{"Explore Earth":"Explorar la Tierra","← Home":"← Inicio","Choose a box":"Elegir una caja","Collection":"Colección","Common":"Común","Uncommon":"Poco común","Rare":"Raro","Epic":"Épico","Legendary":"Legendario","Ready to place":"Listo para colocar","Placed ✓":"Colocado ✓","Tier complete":"Nivel completo","Picture guide":"Guía visual","Planet Earth":"Planeta Tierra","Choose a continent":"Elegir continente","Visit geography puzzle":"Jugar puzle geográfico","View collection":"Ver colección","Full map":"Mapa completo","Confirm placement":"Confirmar ubicación","All regions":"Todas las regiones","Drag a piece or tap it and then its position.":"Arrastra una pieza o tócala y luego toca su posición.","Select a loose piece first.":"Selecciona una pieza primero.","Try a different position.":"Prueba otra posición.","Piece fitted.":"Pieza encajada.","Piece selected. Choose its position.":"Pieza seleccionada. Elige su posición."},"zh":{"Explore Earth":"探索地球","← Home":"← 首页","Choose a box":"选择宝箱","Collection":"收藏","Common":"普通","Uncommon":"非凡","Rare":"稀有","Epic":"史诗","Legendary":"传说","Ready to place":"可以放置","Placed ✓":"已放置 ✓","Tier complete":"等级完成","Picture guide":"图片指南","Planet Earth":"地球","Choose a continent":"选择大洲","Visit geography puzzle":"进入地理拼图","View collection":"查看收藏","Full map":"完整地图","Confirm placement":"确认放置","All regions":"所有地区","Drag a piece or tap it and then its position.":"拖动拼图，或先点击拼图再点击位置。","Select a loose piece first.":"请先选择拼图。","Try a different position.":"试试其他位置。","Piece fitted.":"拼图已就位。","Piece selected. Choose its position.":"已选中拼图。请选择位置。"},"hi":{"Explore Earth":"पृथ्वी खोजें","← Home":"← होम","Choose a box":"बक्सा चुनें","Collection":"संग्रह","Common":"सामान्य","Uncommon":"असामान्य","Rare":"दुर्लभ","Epic":"महाकाव्य","Legendary":"पौराणिक","Ready to place":"रखने के लिए तैयार","Placed ✓":"रखा गया ✓","Tier complete":"स्तर पूरा","Picture guide":"चित्र मार्गदर्शिका","Planet Earth":"पृथ्वी ग्रह","Choose a continent":"महाद्वीप चुनें","Visit geography puzzle":"भूगोल पहेली खेलें","View collection":"संग्रह देखें","Full map":"पूरा मानचित्र","Confirm placement":"स्थान की पुष्टि करें","All regions":"सभी क्षेत्र","Drag a piece or tap it and then its position.":"टुकड़ा खींचें या उसे और फिर उसके स्थान को टैप करें।","Select a loose piece first.":"पहले एक टुकड़ा चुनें।","Try a different position.":"दूसरा स्थान आज़माएँ।","Piece fitted.":"टुकड़ा जुड़ गया।","Piece selected. Choose its position.":"टुकड़ा चुना गया। स्थान चुनें।"},"ar":{"Explore Earth":"استكشف الأرض","← Home":"← الرئيسية","Choose a box":"اختر صندوقًا","Collection":"مجموعة","Common":"شائع","Uncommon":"غير شائع","Rare":"نادر","Epic":"ملحمي","Legendary":"أسطوري","Ready to place":"جاهز للوضع","Placed ✓":"تم الوضع ✓","Tier complete":"اكتمل المستوى","Picture guide":"دليل الصورة","Planet Earth":"كوكب الأرض","Choose a continent":"اختر قارة","Visit geography puzzle":"العب لغز الجغرافيا","View collection":"عرض المجموعة","Full map":"الخريطة الكاملة","Confirm placement":"تأكيد الوضع","All regions":"جميع المناطق","Drag a piece or tap it and then its position.":"اسحب قطعة أو اضغط عليها ثم على مكانها.","Select a loose piece first.":"اختر قطعة أولًا.","Try a different position.":"جرّب مكانًا آخر.","Piece fitted.":"تم تركيب القطعة.","Piece selected. Choose its position.":"تم اختيار القطعة. اختر مكانها."},"fr":{"Explore Earth":"Explorer la Terre","← Home":"← Accueil","Choose a box":"Choisir une boîte","Collection":"Collection","Common":"Commun","Uncommon":"Peu commun","Rare":"Rare","Epic":"Épique","Legendary":"Légendaire","Ready to place":"Prêt à placer","Placed ✓":"Placé ✓","Tier complete":"Niveau terminé","Picture guide":"Guide illustré","Planet Earth":"Planète Terre","Choose a continent":"Choisir un continent","Visit geography puzzle":"Jouer au puzzle géographique","View collection":"Voir la collection","Full map":"Carte entière","Confirm placement":"Confirmer le placement","All regions":"Toutes les régions","Drag a piece or tap it and then its position.":"Glissez une pièce ou touchez-la puis sa position.","Select a loose piece first.":"Sélectionnez d’abord une pièce.","Try a different position.":"Essayez une autre position.","Piece fitted.":"Pièce assemblée.","Piece selected. Choose its position.":"Pièce sélectionnée. Choisissez sa position."},"pt":{"Explore Earth":"Explorar a Terra","← Home":"← Início","Choose a box":"Escolher uma caixa","Collection":"Coleção","Common":"Comum","Uncommon":"Incomum","Rare":"Raro","Epic":"Épico","Legendary":"Lendário","Ready to place":"Pronto para colocar","Placed ✓":"Colocado ✓","Tier complete":"Nível concluído","Picture guide":"Guia visual","Planet Earth":"Planeta Terra","Choose a continent":"Escolher continente","Visit geography puzzle":"Jogar quebra-cabeça geográfico","View collection":"Ver coleção","Full map":"Mapa completo","Confirm placement":"Confirmar posição","All regions":"Todas as regiões","Drag a piece or tap it and then its position.":"Arraste uma peça ou toque nela e depois na posição.","Select a loose piece first.":"Selecione uma peça primeiro.","Try a different position.":"Tente outra posição.","Piece fitted.":"Peça encaixada.","Piece selected. Choose its position.":"Peça selecionada. Escolha sua posição."},"bn":{"Explore Earth":"পৃথিবী ঘুরে দেখুন","← Home":"← হোম","Choose a box":"বাক্স বেছে নিন","Collection":"সংগ্রহ","Common":"সাধারণ","Uncommon":"অসাধারণ","Rare":"বিরল","Epic":"মহাকাব্যিক","Legendary":"কিংবদন্তি","Ready to place":"স্থাপনের জন্য প্রস্তুত","Placed ✓":"স্থাপিত ✓","Tier complete":"স্তর সম্পূর্ণ","Picture guide":"ছবির নির্দেশিকা","Planet Earth":"পৃথিবী গ্রহ","Choose a continent":"মহাদেশ বেছে নিন","Visit geography puzzle":"ভূগোলের ধাঁধা খেলুন","View collection":"সংগ্রহ দেখুন","Full map":"সম্পূর্ণ মানচিত্র","Confirm placement":"স্থাপন নিশ্চিত করুন","All regions":"সব অঞ্চল","Drag a piece or tap it and then its position.":"টুকরো টানুন অথবা টুকরো ও তার অবস্থানে ট্যাপ করুন।","Select a loose piece first.":"প্রথমে একটি টুকরো বেছে নিন।","Try a different position.":"অন্য অবস্থান চেষ্টা করুন।","Piece fitted.":"টুকরো বসানো হয়েছে।","Piece selected. Choose its position.":"টুকরো নির্বাচিত। অবস্থান বেছে নিন।"},"ru":{"Explore Earth":"Исследовать Землю","← Home":"← Главная","Choose a box":"Выбрать коробку","Collection":"Коллекция","Common":"Обычный","Uncommon":"Необычный","Rare":"Редкий","Epic":"Эпический","Legendary":"Легендарный","Ready to place":"Готово к размещению","Placed ✓":"Размещено ✓","Tier complete":"Уровень завершён","Picture guide":"Образец изображения","Planet Earth":"Планета Земля","Choose a continent":"Выбрать континент","Visit geography puzzle":"Играть в географический пазл","View collection":"Открыть коллекцию","Full map":"Вся карта","Confirm placement":"Подтвердить размещение","All regions":"Все регионы","Drag a piece or tap it and then its position.":"Перетащите деталь или нажмите на неё, а затем на её место.","Select a loose piece first.":"Сначала выберите деталь.","Try a different position.":"Попробуйте другое место.","Piece fitted.":"Деталь установлена.","Piece selected. Choose its position.":"Деталь выбрана. Выберите место."},"ja":{"Explore Earth":"地球を探索","← Home":"← ホーム","Choose a box":"ボックスを選択","Collection":"コレクション","Common":"コモン","Uncommon":"アンコモン","Rare":"レア","Epic":"エピック","Legendary":"レジェンド","Ready to place":"配置可能","Placed ✓":"配置済み ✓","Tier complete":"ランク完了","Picture guide":"画像ガイド","Planet Earth":"地球","Choose a continent":"大陸を選択","Visit geography puzzle":"地理パズルで遊ぶ","View collection":"コレクションを見る","Full map":"地図全体","Confirm placement":"配置を確定","All regions":"すべての地域","Drag a piece or tap it and then its position.":"ピースをドラッグするか、ピースと配置先を順にタップしてください。","Select a loose piece first.":"先にピースを選んでください。","Try a different position.":"別の位置を試してください。","Piece fitted.":"ピースを配置しました。","Piece selected. Choose its position.":"ピースを選択しました。位置を選んでください。"},"id":{"Explore Earth":"Jelajahi Bumi","← Home":"← Beranda","Choose a box":"Pilih kotak","Collection":"Koleksi","Common":"Umum","Uncommon":"Tidak umum","Rare":"Langka","Epic":"Epik","Legendary":"Legendaris","Ready to place":"Siap ditempatkan","Placed ✓":"Ditempatkan ✓","Tier complete":"Tingkat selesai","Picture guide":"Panduan gambar","Planet Earth":"Planet Bumi","Choose a continent":"Pilih benua","Visit geography puzzle":"Mainkan teka-teki geografi","View collection":"Lihat koleksi","Full map":"Peta lengkap","Confirm placement":"Konfirmasi penempatan","All regions":"Semua wilayah","Drag a piece or tap it and then its position.":"Seret kepingan atau ketuk kepingan lalu posisinya.","Select a loose piece first.":"Pilih kepingan terlebih dahulu.","Try a different position.":"Coba posisi lain.","Piece fitted.":"Kepingan terpasang.","Piece selected. Choose its position.":"Kepingan dipilih. Pilih posisinya."}}))Object.assign(dictionaries[code],entries)
 for(const [code,entries] of Object.entries({"vi":{"Central America":"Trung Mỹ","Caribbean":"Caribe","Available now":"Có thể chơi ngay","Choose a region":"Chọn vùng","All placed objects":"Tất cả vật phẩm đã đặt","Assemble a collectible in Inventory to bring it here.":"Lắp ráp vật phẩm trong kho để đưa đến đây.","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"Ghép lại tất cả 50 tiểu bang. Ba mức độ khó, gợi ý và đồng hồ bấm giờ.","Reassemble all 34 provinces and cities.":"Ghép lại tất cả 34 tỉnh và thành phố.","Play / resume USA puzzle →":"Chơi / tiếp tục ghép hình Hoa Kỳ →","Play Vietnam puzzle →":"Chơi ghép hình Việt Nam →","Best times":"Thời gian tốt nhất","Current progress":"Tiến độ hiện tại","easy":"dễ","medium":"trung bình","hard":"khó","states":"tiểu bang","coins":"xu","objects":"vật phẩm","maps completed":"bản đồ đã hoàn thành","Works offline":"Chơi ngoại tuyến","North America":"Bắc Mỹ","Asia":"Châu Á","United States":"Hoa Kỳ","Vietnam":"Việt Nam"},"es":{"Central America":"América Central","Caribbean":"Caribe","Available now":"Disponible ahora","Choose a region":"Elegir región","All placed objects":"Todos los objetos colocados","Assemble a collectible in Inventory to bring it here.":"Monta un objeto en el inventario para traerlo aquí.","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"Reconstruye los 50 estados. Tres niveles de dificultad, pistas y cronómetro.","Reassemble all 34 provinces and cities.":"Reconstruye las 34 provincias y ciudades.","Play / resume USA puzzle →":"Jugar / continuar puzle de EE. UU. →","Play Vietnam puzzle →":"Jugar puzle de Vietnam →","Best times":"Mejores tiempos","Current progress":"Progreso actual","easy":"fácil","medium":"medio","hard":"difícil","states":"estados","coins":"monedas","objects":"objetos","maps completed":"mapas completados","Works offline":"Funciona sin conexión","North America":"América del Norte","Asia":"Asia","United States":"Estados Unidos","Vietnam":"Vietnam"},"zh":{"Central America":"中美洲","Caribbean":"加勒比地区","Available now":"现已开放","Choose a region":"选择地区","All placed objects":"所有已放置物品","Assemble a collectible in Inventory to bring it here.":"在库存中组装收藏品后即可放到这里。","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"拼合全部50个州。提供三种难度、提示和计时器。","Reassemble all 34 provinces and cities.":"拼合全部34个省市。","Play / resume USA puzzle →":"开始或继续美国拼图 →","Play Vietnam puzzle →":"开始越南拼图 →","Best times":"最佳用时","Current progress":"当前进度","easy":"简单","medium":"中等","hard":"困难","states":"州","coins":"金币","objects":"物品","maps completed":"已完成地图","Works offline":"支持离线","North America":"北美洲","Asia":"亚洲","United States":"美国","Vietnam":"越南"},"hi":{"Central America":"मध्य अमेरिका","Caribbean":"कैरेबियन","Available now":"अब उपलब्ध","Choose a region":"क्षेत्र चुनें","All placed objects":"सभी रखी वस्तुएँ","Assemble a collectible in Inventory to bring it here.":"यहाँ लाने के लिए भंडार में संग्रहणीय वस्तु जोड़ें।","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"सभी 50 राज्य जोड़ें। तीन कठिनाई स्तर, संकेत और टाइमर।","Reassemble all 34 provinces and cities.":"सभी 34 प्रांत और शहर जोड़ें।","Play / resume USA puzzle →":"अमेरिका पहेली खेलें / जारी रखें →","Play Vietnam puzzle →":"वियतनाम पहेली खेलें →","Best times":"सर्वश्रेष्ठ समय","Current progress":"वर्तमान प्रगति","easy":"आसान","medium":"मध्यम","hard":"कठिन","states":"राज्य","coins":"सिक्के","objects":"वस्तुएँ","maps completed":"पूर्ण मानचित्र","Works offline":"ऑफ़लाइन चलता है","North America":"उत्तरी अमेरिका","Asia":"एशिया","United States":"संयुक्त राज्य अमेरिका","Vietnam":"वियतनाम"},"ar":{"Central America":"أمريكا الوسطى","Caribbean":"الكاريبي","Available now":"متاح الآن","Choose a region":"اختر منطقة","All placed objects":"جميع العناصر الموضوعة","Assemble a collectible in Inventory to bring it here.":"جمّع عنصرًا في المخزون لإحضاره إلى هنا.","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"أعد تجميع الولايات الخمسين. ثلاثة مستويات صعوبة وتلميحات ومؤقت.","Reassemble all 34 provinces and cities.":"أعد تجميع المقاطعات والمدن الـ34.","Play / resume USA puzzle →":"العب / تابع لغز الولايات المتحدة →","Play Vietnam puzzle →":"العب لغز فيتنام →","Best times":"أفضل الأوقات","Current progress":"التقدم الحالي","easy":"سهل","medium":"متوسط","hard":"صعب","states":"ولايات","coins":"عملات","objects":"عناصر","maps completed":"خرائط مكتملة","Works offline":"يعمل دون اتصال","North America":"أمريكا الشمالية","Asia":"آسيا","United States":"الولايات المتحدة","Vietnam":"فيتنام"},"fr":{"Central America":"Amérique centrale","Caribbean":"Caraïbes","Available now":"Disponible maintenant","Choose a region":"Choisir une région","All placed objects":"Tous les objets placés","Assemble a collectible in Inventory to bring it here.":"Assemblez un objet dans l’inventaire pour le placer ici.","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"Reconstituez les 50 États. Trois niveaux de difficulté, indices et chronomètre.","Reassemble all 34 provinces and cities.":"Reconstituez les 34 provinces et villes.","Play / resume USA puzzle →":"Jouer / reprendre le puzzle des États-Unis →","Play Vietnam puzzle →":"Jouer au puzzle du Vietnam →","Best times":"Meilleurs temps","Current progress":"Progression actuelle","easy":"facile","medium":"moyen","hard":"difficile","states":"États","coins":"pièces","objects":"objets","maps completed":"cartes terminées","Works offline":"Fonctionne hors ligne","North America":"Amérique du Nord","Asia":"Asie","United States":"États-Unis","Vietnam":"Vietnam"},"pt":{"Central America":"América Central","Caribbean":"Caribe","Available now":"Disponível agora","Choose a region":"Escolher região","All placed objects":"Todos os objetos colocados","Assemble a collectible in Inventory to bring it here.":"Monte um item no inventário para trazê-lo aqui.","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"Remonte os 50 estados. Três níveis de dificuldade, dicas e cronômetro.","Reassemble all 34 provinces and cities.":"Remonte as 34 províncias e cidades.","Play / resume USA puzzle →":"Jogar / continuar puzzle dos EUA →","Play Vietnam puzzle →":"Jogar puzzle do Vietnã →","Best times":"Melhores tempos","Current progress":"Progresso atual","easy":"fácil","medium":"médio","hard":"difícil","states":"estados","coins":"moedas","objects":"objetos","maps completed":"mapas concluídos","Works offline":"Funciona offline","North America":"América do Norte","Asia":"Ásia","United States":"Estados Unidos","Vietnam":"Vietnã"},"bn":{"Central America":"মধ্য আমেরিকা","Caribbean":"ক্যারিবীয় অঞ্চল","Available now":"এখন উপলব্ধ","Choose a region":"অঞ্চল বেছে নিন","All placed objects":"সব স্থাপিত বস্তু","Assemble a collectible in Inventory to bring it here.":"এখানে আনতে সংগ্রহশালায় একটি বস্তু জোড়া লাগান।","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"সব ৫০টি রাজ্য জোড়া লাগান। তিনটি কঠিনতার স্তর, ইঙ্গিত ও টাইমার।","Reassemble all 34 provinces and cities.":"সব ৩৪টি প্রদেশ ও শহর জোড়া লাগান।","Play / resume USA puzzle →":"যুক্তরাষ্ট্রের ধাঁধা খেলুন / চালিয়ে যান →","Play Vietnam puzzle →":"ভিয়েতনামের ধাঁধা খেলুন →","Best times":"সেরা সময়","Current progress":"বর্তমান অগ্রগতি","easy":"সহজ","medium":"মাঝারি","hard":"কঠিন","states":"রাজ্য","coins":"মুদ্রা","objects":"বস্তু","maps completed":"সম্পূর্ণ মানচিত্র","Works offline":"অফলাইনে চলে","North America":"উত্তর আমেরিকা","Asia":"এশিয়া","United States":"যুক্তরাষ্ট্র","Vietnam":"ভিয়েতনাম"},"ru":{"Central America":"Центральная Америка","Caribbean":"Карибский регион","Available now":"Доступно сейчас","Choose a region":"Выбрать регион","All placed objects":"Все размещённые предметы","Assemble a collectible in Inventory to bring it here.":"Соберите предмет в инвентаре, чтобы разместить его здесь.","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"Соберите все 50 штатов. Три уровня сложности, подсказки и таймер.","Reassemble all 34 provinces and cities.":"Соберите все 34 провинции и города.","Play / resume USA puzzle →":"Играть / продолжить пазл США →","Play Vietnam puzzle →":"Играть в пазл Вьетнама →","Best times":"Лучшее время","Current progress":"Текущий прогресс","easy":"легко","medium":"средне","hard":"сложно","states":"штатов","coins":"монеты","objects":"предметы","maps completed":"карты завершены","Works offline":"Работает офлайн","North America":"Северная Америка","Asia":"Азия","United States":"США","Vietnam":"Вьетнам"},"ja":{"Central America":"中央アメリカ","Caribbean":"カリブ海地域","Available now":"プレイ可能","Choose a region":"地域を選択","All placed objects":"配置済みの全アイテム","Assemble a collectible in Inventory to bring it here.":"インベントリでアイテムを組み立ててここに配置しましょう。","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"全50州を組み立てます。3段階の難易度、ヒント、タイマー付き。","Reassemble all 34 provinces and cities.":"全34省・市を組み立てます。","Play / resume USA puzzle →":"米国パズルを開始・再開 →","Play Vietnam puzzle →":"ベトナムパズルを開始 →","Best times":"ベストタイム","Current progress":"現在の進捗","easy":"簡単","medium":"普通","hard":"難しい","states":"州","coins":"コイン","objects":"アイテム","maps completed":"完成した地図","Works offline":"オフライン対応","North America":"北アメリカ","Asia":"アジア","United States":"アメリカ合衆国","Vietnam":"ベトナム"},"id":{"Central America":"Amerika Tengah","Caribbean":"Karibia","Available now":"Tersedia sekarang","Choose a region":"Pilih wilayah","All placed objects":"Semua objek yang ditempatkan","Assemble a collectible in Inventory to bring it here.":"Rakit koleksi di inventaris untuk membawanya ke sini.","Reassemble all 50 states. Three difficulty levels, hints and a timer.":"Susun kembali 50 negara bagian. Tiga tingkat kesulitan, petunjuk dan timer.","Reassemble all 34 provinces and cities.":"Susun kembali 34 provinsi dan kota.","Play / resume USA puzzle →":"Mainkan / lanjutkan puzzle AS →","Play Vietnam puzzle →":"Mainkan puzzle Vietnam →","Best times":"Waktu terbaik","Current progress":"Progres saat ini","easy":"mudah","medium":"sedang","hard":"sulit","states":"negara bagian","coins":"koin","objects":"objek","maps completed":"peta selesai","Works offline":"Berfungsi offline","North America":"Amerika Utara","Asia":"Asia","United States":"Amerika Serikat","Vietnam":"Vietnam"}}))Object.assign(dictionaries[code],entries)
 const extraLocales=typeof STORMBORN_EXTRA_LOCALES==='undefined'?{}:STORMBORN_EXTRA_LOCALES
 const recoveryLocales=typeof STORMBORN_RECOVERY_LOCALES==='undefined'?{}:STORMBORN_RECOVERY_LOCALES
 for(const [code,{strings}] of Object.entries(extraLocales))dictionaries[code]=strings
 const languageNames={"en":"English","vi":"Tiếng Việt","es":"Español","zh":"简体中文","hi":"हिन्दी","ar":"العربية","fr":"Français","pt":"Português","bn":"বাংলা","ru":"Русский","ja":"日本語","id":"Bahasa Indonesia"}
 for(const [code,{name}] of Object.entries(extraLocales))languageNames[code]=name
 const resolveLanguage=value=>{
  const code=(value||'').toLowerCase().split('-')[0]
  const normalized=({tl:'fil',iw:'he'})[code]||code
  return Object.hasOwn(languageNames,normalized)?normalized:null
 }
 let language=resolveLanguage(navigator.language)||'en'
 try{language=resolveLanguage(localStorage.getItem(languageKey))||language}catch{}
 const languageSelect=document.createElement('select')
 languageSelect.id='swLanguage'
 languageSelect.setAttribute('aria-label','Interface language / Ngôn ngữ')
 for(const [code,name] of Object.entries(languageNames)){
  const opt=new Option('🌐 '+name,code);opt.lang=code;opt.dir=['ar','fa','he'].includes(code)?'rtl':'ltr';languageSelect.append(opt)
 }
 languageSelect.value=language
 languageSelect.style.cssText='margin-inline-start:auto;max-width:100%;font-size:14px;min-height:40px'
 const homeHeader=document.querySelector('#landing header')
 const puzzleHeader=document.querySelector('#gameScreen header')
 const dockLanguage=()=>{
  const header=document.querySelector('#restoreToolbar')||(gameScreen.hidden?homeHeader:puzzleHeader)
  if(header&&languageSelect.parentNode!==header)header.append(languageSelect)
 }
 dockLanguage()
 new MutationObserver(dockLanguage).observe(gameScreen,{attributes:true,attributeFilter:['hidden']})
 new MutationObserver(dockLanguage).observe(document.body,{childList:true})
 const regionNames=new Map()
 try{
  const english=new Intl.DisplayNames(['en'],{type:'region',fallback:'none'})
  for(let a=65;a<=90;a++)for(let b=65;b<=90;b++){
   const code=String.fromCharCode(a,b),name=english.of(code)
   if(name)regionNames.set(name,code)
  }
  for(const [alias,code] of Object.entries({'Việt Nam':'VN','Vietnam':'VN','South Korea':'KR','North Korea':'KP','Czech Republic':'CZ','Ivory Coast':'CI','Côte d’Ivoire':'CI','East Timor':'TL','United States of America':'US'}))regionNames.set(alias,code)
 }catch{}
 const gameLabels={
 vi:'Chơi ghép hình →|vùng|quốc gia|thời gian|lần sai|Gợi ý|Phóng to gợi ý|Phóng to mảnh ghép|← Thư viện ghép hình|Chọn mảnh ghép quốc gia|Quay lại một quốc gia...|Các quốc gia của bạn|Tự động phóng to (Dễ)|Đã đặt tất cả quốc gia đã mở khóa. Hoàn thành một câu đố quốc gia khác để thêm vào đây.',
 es:'Jugar puzle →|regiones|países|tiempo|fallos|Pista|Ampliar pista|Ampliar pieza|← Biblioteca de puzles|Elige una pieza de país|Volver a un país...|Tus países|Zoom automático (Fácil)|Todos los países obtenidos están colocados. Completa otro puzle de país para añadirlo aquí.',
 zh:'开始拼图 →|地区|国家|时间|错误|提示|放大提示|放大拼图|← 拼图库|选择国家拼图|重访国家...|你的国家|自动缩放（简单）|已放置所有获得的国家。完成另一个国家拼图即可添加。',
 hi:'पहेली खेलें →|क्षेत्र|देश|समय|गलतियाँ|संकेत|संकेत पर ज़ूम|टुकड़े पर ज़ूम|← पहेली पुस्तकालय|देश का टुकड़ा चुनें|देश फिर देखें...|आपके देश|स्वतः ज़ूम (आसान)|सभी अर्जित देश रखे गए हैं। नया देश जोड़ने के लिए उसकी पहेली पूरी करें।',
 ar:'العب اللغز →|مناطق|دول|الوقت|أخطاء|تلميح|تكبير التلميح|تكبير القطعة|← مكتبة الألغاز|اختر قطعة دولة|زيارة دولة مجددًا...|دولك|تكبير تلقائي (سهل)|تم وضع جميع الدول المكتسبة. أكمل لغز دولة أخرى لإضافتها هنا.',
 fr:'Jouer au puzzle →|régions|pays|temps|erreurs|Indice|Zoom sur indice|Zoom sur pièce|← Bibliothèque de puzzles|Choisir une pièce de pays|Revisiter un pays...|Vos pays|Zoom automatique (Facile)|Tous les pays obtenus sont placés. Terminez un autre puzzle de pays pour l’ajouter ici.',
 pt:'Jogar puzzle →|regiões|países|tempo|erros|Dica|Ampliar dica|Ampliar peça|← Biblioteca de puzzles|Escolha uma peça de país|Revisitar um país...|Seus países|Zoom automático (Fácil)|Todos os países obtidos foram colocados. Complete outro puzzle de país para adicioná-lo aqui.',
 bn:'ধাঁধা খেলুন →|অঞ্চল|দেশ|সময়|ভুল|ইঙ্গিত|ইঙ্গিতে জুম|টুকরোতে জুম|← ধাঁধার সংগ্রহ|দেশের টুকরো বেছে নিন|আবার দেশ দেখুন...|আপনার দেশগুলো|স্বয়ংক্রিয় জুম (সহজ)|অর্জিত সব দেশ স্থাপিত হয়েছে। আরেকটি দেশের ধাঁধা শেষ করে এখানে যোগ করুন।',
 ru:'Играть в пазл →|регионов|стран|время|ошибок|Подсказка|Приблизить подсказку|Приблизить деталь|← Библиотека пазлов|Выберите деталь страны|Вернуться к стране...|Ваши страны|Автомасштаб (Легко)|Все полученные страны размещены. Соберите пазл другой страны, чтобы добавить её сюда.',
 ja:'パズルで遊ぶ →|地域|国|時間|ミス|ヒント|ヒントを拡大|ピースを拡大|← パズルライブラリ|国のピースを選択|国を再訪...|あなたの国|自動ズーム（簡単）|獲得した国はすべて配置済みです。別の国のパズルを完成させて追加しましょう。',
 id:'Mainkan puzzle →|wilayah|negara|waktu|kesalahan|Petunjuk|Perbesar petunjuk|Perbesar kepingan|← Pustaka puzzle|Pilih kepingan negara|Kunjungi kembali negara...|Negara Anda|Zoom otomatis (Mudah)|Semua negara yang diperoleh telah ditempatkan. Selesaikan puzzle negara lain untuk menambahkannya.'
 }
 const gameKeys=['Play puzzle →','regions','countries','time','misses','Hint','Zoom to hint','Zoom to piece','← Puzzle library','Choose a country piece','Revisit a country...','Your countries','Auto zoom (Easy)','All earned countries placed. Complete another country puzzle to add it here.']
 for(const [code,row] of Object.entries(gameLabels))row.split('|').forEach((v,i)=>dictionaries[code][gameKeys[i]]=v)
 const localizedRegions=new Map()
 for(const [code,entries] of Object.entries({"vi":{"Each box guarantees progress. No cash or purchases outside the game.":"Mỗi hộp đều đảm bảo tiến độ. Không cần tiền thật hay mua hàng ngoài trò chơi.","collections":"bộ sưu tập","puzzles each":"câu đố mỗi bộ","new pieces":"mảnh mới","missing":"còn thiếu","Chance per missing piece":"Xác suất cho mỗi mảnh còn thiếu","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"Mọi phần thưởng đều đến từ việc chơi. Các mảnh nằm trong kho cho đến khi bạn lắp ráp."},"es":{"Each box guarantees progress. No cash or purchases outside the game.":"Cada caja garantiza progreso. Sin dinero real ni compras fuera del juego.","collections":"colecciones","puzzles each":"puzles cada una","new pieces":"piezas nuevas","missing":"faltantes","Chance per missing piece":"Probabilidad por pieza faltante","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"Todas las recompensas se obtienen jugando. Tus piezas quedan en el inventario hasta que las montes."},"zh":{"Each box guarantees progress. No cash or purchases outside the game.":"每个宝箱都保证进度。无需现金或游戏外购买。","collections":"收藏","puzzles each":"个拼图每套","new pieces":"新拼图","missing":"缺失","Chance per missing piece":"每个缺失拼图的概率","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"所有奖励均来自游戏。拼图保留在库存中，直到组装。"},"hi":{"Each box guarantees progress. No cash or purchases outside the game.":"हर बक्सा प्रगति सुनिश्चित करता है। असली पैसे या खेल के बाहर खरीद नहीं।","collections":"संग्रह","puzzles each":"पहेलियाँ प्रति संग्रह","new pieces":"नए टुकड़े","missing":"बाकी","Chance per missing piece":"हर बाकी टुकड़े की संभावना","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"सभी पुरस्कार खेलने से मिलते हैं। जोड़ने तक टुकड़े भंडार में रहते हैं।"},"ar":{"Each box guarantees progress. No cash or purchases outside the game.":"يضمن كل صندوق تقدمًا. لا أموال حقيقية أو مشتريات خارج اللعبة.","collections":"مجموعات","puzzles each":"ألغاز لكل مجموعة","new pieces":"قطع جديدة","missing":"ناقصة","Chance per missing piece":"احتمال كل قطعة ناقصة","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"كل المكافآت من اللعب. تبقى القطع في المخزون حتى تجمعها."},"fr":{"Each box guarantees progress. No cash or purchases outside the game.":"Chaque boîte garantit une progression. Aucun argent réel ni achat hors du jeu.","collections":"collections","puzzles each":"puzzles chacune","new pieces":"nouvelles pièces","missing":"manquantes","Chance per missing piece":"Probabilité par pièce manquante","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"Toutes les récompenses viennent du jeu. Les pièces restent dans votre inventaire jusqu’à leur assemblage."},"pt":{"Each box guarantees progress. No cash or purchases outside the game.":"Cada caixa garante progresso. Sem dinheiro real ou compras fora do jogo.","collections":"coleções","puzzles each":"puzzles cada","new pieces":"peças novas","missing":"faltantes","Chance per missing piece":"Chance por peça faltante","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"Todas as recompensas vêm do jogo. As peças ficam no inventário até serem montadas."},"bn":{"Each box guarantees progress. No cash or purchases outside the game.":"প্রতিটি বাক্স অগ্রগতি নিশ্চিত করে। আসল টাকা বা গেমের বাইরে কেনাকাটা নেই।","collections":"সংগ্রহ","puzzles each":"প্রতিটিতে ধাঁধা","new pieces":"নতুন টুকরো","missing":"বাকি","Chance per missing piece":"প্রতি বাকি টুকরোর সম্ভাবনা","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"সব পুরস্কার খেলে পাওয়া যায়। জোড়া লাগানো পর্যন্ত টুকরো সংগ্রহশালায় থাকে।"},"ru":{"Each box guarantees progress. No cash or purchases outside the game.":"Каждая коробка гарантирует прогресс. Без реальных денег и покупок вне игры.","collections":"коллекций","puzzles each":"пазлов в каждой","new pieces":"новых деталей","missing":"не хватает","Chance per missing piece":"Вероятность для каждой недостающей детали","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"Все награды получаются в игре. Детали остаются в инвентаре до сборки."},"ja":{"Each box guarantees progress. No cash or purchases outside the game.":"各ボックスで必ず進捗が得られます。現金やゲーム外購入は不要です。","collections":"コレクション","puzzles each":"パズルずつ","new pieces":"新しいピース","missing":"不足","Chance per missing piece":"不足ピースごとの確率","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"報酬はすべてプレイで獲得します。組み立てるまでピースはインベントリに残ります。"},"id":{"Each box guarantees progress. No cash or purchases outside the game.":"Setiap kotak menjamin kemajuan. Tanpa uang nyata atau pembelian di luar game.","collections":"koleksi","puzzles each":"puzzle per koleksi","new pieces":"kepingan baru","missing":"kurang","Chance per missing piece":"Peluang per kepingan yang kurang","Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.":"Semua hadiah berasal dari permainan. Kepingan tetap di inventaris hingga dirakit."}}))Object.assign(dictionaries[code],entries)
 for(const [code,entries] of Object.entries({"vi":{"Pinch with two fingers; drag with one finger to move.":"Chụm hai ngón tay để thu phóng; kéo bằng một ngón để di chuyển.","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · Các vùng không chơi được có màu xám. Chọn quốc gia đã tô màu để chơi lại.","State pieces":"Mảnh ghép địa lý","Shuffled pieces":"Mảnh ghép đã xáo trộn","Solo":"Chơi đơn","Place":"Đặt","on the map.":"trên bản đồ."},"es":{"Pinch with two fingers; drag with one finger to move.":"Pellizca con dos dedos; arrastra con uno para mover.","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · Los territorios no jugables aparecen en gris. Elige un país coloreado para volver.","State pieces":"Piezas geográficas","Shuffled pieces":"Piezas mezcladas","Solo":"Individual","Place":"Coloca","on the map.":"en el mapa."},"zh":{"Pinch with two fingers; drag with one finger to move.":"双指缩放，单指拖动。","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · 不可玩的地区显示为灰色。选择已填色国家重新游玩。","State pieces":"地理拼图","Shuffled pieces":"打乱的拼图","Solo":"单人","Place":"放置","on the map.":"到地图上。"},"hi":{"Pinch with two fingers; drag with one finger to move.":"दो उँगलियों से ज़ूम करें; एक से खींचें।","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · न खेलने योग्य क्षेत्र धूसर हैं। रंगीन देश फिर खेलने के लिए चुनें।","State pieces":"भौगोलिक टुकड़े","Shuffled pieces":"मिश्रित टुकड़े","Solo":"एकल","Place":"रखें","on the map.":"मानचित्र पर।"},"ar":{"Pinch with two fingers; drag with one finger to move.":"قرّب بإصبعين واسحب بإصبع واحد للتحريك.","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · المناطق غير القابلة للعب بالرمادي. اختر دولة ملونة لإعادة اللعب.","State pieces":"قطع جغرافية","Shuffled pieces":"قطع مبعثرة","Solo":"فردي","Place":"ضع","on the map.":"على الخريطة."},"fr":{"Pinch with two fingers; drag with one finger to move.":"Pincez avec deux doigts ; glissez avec un doigt pour déplacer.","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · Les territoires non jouables sont gris. Choisissez un pays coloré pour rejouer.","State pieces":"Pièces géographiques","Shuffled pieces":"Pièces mélangées","Solo":"Solo","Place":"Placez","on the map.":"sur la carte."},"pt":{"Pinch with two fingers; drag with one finger to move.":"Use dois dedos para ampliar e um para mover.","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · Territórios não jogáveis aparecem em cinza. Escolha um país colorido para jogar novamente.","State pieces":"Peças geográficas","Shuffled pieces":"Peças embaralhadas","Solo":"Solo","Place":"Coloque","on the map.":"no mapa."},"bn":{"Pinch with two fingers; drag with one finger to move.":"দুই আঙুলে জুম করুন; এক আঙুলে সরান।","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · খেলার অযোগ্য অঞ্চল ধূসর। আবার খেলতে রঙিন দেশ বেছে নিন।","State pieces":"ভৌগোলিক টুকরো","Shuffled pieces":"এলোমেলো টুকরো","Solo":"একক","Place":"বসান","on the map.":"মানচিত্রে।"},"ru":{"Pinch with two fingers; drag with one finger to move.":"Масштабируйте двумя пальцами, перемещайте одним.","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · Недоступные территории серые. Выберите окрашенную страну для повторной игры.","State pieces":"Географические детали","Shuffled pieces":"Перемешанные детали","Solo":"Одиночная игра","Place":"Поместите","on the map.":"на карту."},"ja":{"Pinch with two fingers; drag with one finger to move.":"2本指で拡大縮小し、1本指で移動します。","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · プレイできない地域は灰色です。色付きの国を選んで再プレイできます。","State pieces":"地理ピース","Shuffled pieces":"シャッフル済みピース","Solo":"ソロ","Place":"配置","on the map.":"地図上に。"},"id":{"Pinch with two fingers; drag with one finger to move.":"Cubit dengan dua jari; seret dengan satu jari untuk bergerak.","Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.":"Natural Earth · Wilayah yang tidak dapat dimainkan berwarna abu-abu. Pilih negara berwarna untuk bermain lagi.","State pieces":"Kepingan geografis","Shuffled pieces":"Kepingan acak","Solo":"Solo","Place":"Tempatkan","on the map.":"di peta."}}))Object.assign(dictionaries[code],entries)
 for(const [code,entries] of Object.entries({"vi":{"Rotatable Earth":"Trái Đất xoay được","Rotate west":"Xoay về tây","Rotate east":"Xoay về đông","Rotate north":"Xoay về bắc","Rotate south":"Xoay về nam","Zoom in":"Phóng to","Zoom out":"Thu nhỏ","countries and territories placed":"quốc gia và vùng lãnh thổ đã đặt","pieces owned":"mảnh ghép sở hữu","assembled":"đã lắp ráp","fitted":"đã ghép","owned":"sở hữu","Missing pieces":"Mảnh ghép còn thiếu","None":"Không có","Complete! Your object has been saved.":"Hoàn thành! Vật phẩm đã được lưu.","Polar collection unlocked.":"Đã mở khóa bộ sưu tập vùng cực.","Finish this polar puzzle to place its objects.":"Hoàn thành câu đố vùng cực để đặt vật phẩm.","Show object clusters":"Hiển thị nhóm vật phẩm","Hide object clusters":"Ẩn nhóm vật phẩm","Checking your existing game save…":"Đang kiểm tra dữ liệu trò chơi đã lưu…"},"es":{"Rotatable Earth":"Tierra giratoria","Rotate west":"Girar al oeste","Rotate east":"Girar al este","Rotate north":"Girar al norte","Rotate south":"Girar al sur","Zoom in":"Acercar","Zoom out":"Alejar","countries and territories placed":"países y territorios colocados","pieces owned":"piezas obtenidas","assembled":"ensamblados","fitted":"encajadas","owned":"obtenidas","Missing pieces":"Piezas faltantes","None":"Ninguna","Complete! Your object has been saved.":"¡Completo! Tu objeto se ha guardado.","Polar collection unlocked.":"Colección polar desbloqueada.","Finish this polar puzzle to place its objects.":"Completa este rompecabezas polar para colocar sus objetos.","Show object clusters":"Mostrar grupos de objetos","Hide object clusters":"Ocultar grupos de objetos","Checking your existing game save…":"Comprobando tu partida guardada…"},"zh":{"Rotatable Earth":"可旋转地球","Rotate west":"向西旋转","Rotate east":"向东旋转","Rotate north":"向北旋转","Rotate south":"向南旋转","Zoom in":"放大","Zoom out":"缩小","countries and territories placed":"已放置的国家和地区","pieces owned":"已拥有的拼图片","assembled":"已组装","fitted":"已拼合","owned":"已拥有","Missing pieces":"缺少的拼图片","None":"无","Complete! Your object has been saved.":"完成！物品已保存。","Polar collection unlocked.":"极地收藏已解锁。","Finish this polar puzzle to place its objects.":"完成极地拼图以放置物品。","Show object clusters":"显示物品群组","Hide object clusters":"隐藏物品群组","Checking your existing game save…":"正在检查游戏存档…"},"hi":{"Rotatable Earth":"घूमने वाली पृथ्वी","Rotate west":"पश्चिम घुमाएँ","Rotate east":"पूर्व घुमाएँ","Rotate north":"उत्तर घुमाएँ","Rotate south":"दक्षिण घुमाएँ","Zoom in":"ज़ूम इन","Zoom out":"ज़ूम आउट","countries and territories placed":"रखे गए देश और क्षेत्र","pieces owned":"प्राप्त टुकड़े","assembled":"जोड़े गए","fitted":"फिट किए गए","owned":"प्राप्त","Missing pieces":"बाकी टुकड़े","None":"कोई नहीं","Complete! Your object has been saved.":"पूरा! आपकी वस्तु सहेज दी गई है।","Polar collection unlocked.":"ध्रुवीय संग्रह खुल गया।","Finish this polar puzzle to place its objects.":"वस्तुएँ रखने के लिए ध्रुवीय पहेली पूरी करें।","Show object clusters":"वस्तु समूह दिखाएँ","Hide object clusters":"वस्तु समूह छिपाएँ","Checking your existing game save…":"सहेजा गया खेल जाँच रहे हैं…"},"ar":{"Rotatable Earth":"كرة أرضية قابلة للدوران","Rotate west":"تدوير غربًا","Rotate east":"تدوير شرقًا","Rotate north":"تدوير شمالًا","Rotate south":"تدوير جنوبًا","Zoom in":"تكبير","Zoom out":"تصغير","countries and territories placed":"دول وأقاليم موضوعة","pieces owned":"قطع مملوكة","assembled":"مجمعة","fitted":"مثبتة","owned":"مملوكة","Missing pieces":"القطع الناقصة","None":"لا شيء","Complete! Your object has been saved.":"اكتمل! تم حفظ العنصر.","Polar collection unlocked.":"تم فتح المجموعة القطبية.","Finish this polar puzzle to place its objects.":"أكمل اللغز القطبي لوضع عناصره.","Show object clusters":"إظهار مجموعات العناصر","Hide object clusters":"إخفاء مجموعات العناصر","Checking your existing game save…":"جارٍ التحقق من حفظ اللعبة…"},"fr":{"Rotatable Earth":"Globe rotatif","Rotate west":"Tourner vers l’ouest","Rotate east":"Tourner vers l’est","Rotate north":"Tourner vers le nord","Rotate south":"Tourner vers le sud","Zoom in":"Zoom avant","Zoom out":"Zoom arrière","countries and territories placed":"pays et territoires placés","pieces owned":"pièces possédées","assembled":"assemblés","fitted":"emboîtées","owned":"possédées","Missing pieces":"Pièces manquantes","None":"Aucune","Complete! Your object has been saved.":"Terminé ! Votre objet a été enregistré.","Polar collection unlocked.":"Collection polaire déverrouillée.","Finish this polar puzzle to place its objects.":"Terminez ce puzzle polaire pour placer ses objets.","Show object clusters":"Afficher les groupes d’objets","Hide object clusters":"Masquer les groupes d’objets","Checking your existing game save…":"Vérification de votre sauvegarde…"},"pt":{"Rotatable Earth":"Globo giratório","Rotate west":"Girar para oeste","Rotate east":"Girar para leste","Rotate north":"Girar para norte","Rotate south":"Girar para sul","Zoom in":"Ampliar","Zoom out":"Reduzir","countries and territories placed":"países e territórios colocados","pieces owned":"peças obtidas","assembled":"montados","fitted":"encaixadas","owned":"obtidas","Missing pieces":"Peças faltantes","None":"Nenhuma","Complete! Your object has been saved.":"Concluído! Seu objeto foi salvo.","Polar collection unlocked.":"Coleção polar desbloqueada.","Finish this polar puzzle to place its objects.":"Conclua este quebra-cabeça polar para colocar seus objetos.","Show object clusters":"Mostrar grupos de objetos","Hide object clusters":"Ocultar grupos de objetos","Checking your existing game save…":"Verificando seu jogo salvo…"},"bn":{"Rotatable Earth":"ঘূর্ণনযোগ্য পৃথিবী","Rotate west":"পশ্চিমে ঘোরান","Rotate east":"পূর্বে ঘোরান","Rotate north":"উত্তরে ঘোরান","Rotate south":"দক্ষিণে ঘোরান","Zoom in":"বড় করুন","Zoom out":"ছোট করুন","countries and territories placed":"স্থাপিত দেশ ও অঞ্চল","pieces owned":"সংগৃহীত টুকরো","assembled":"সংযোজিত","fitted":"মেলানো","owned":"সংগৃহীত","Missing pieces":"অনুপস্থিত টুকরো","None":"কোনোটিই নয়","Complete! Your object has been saved.":"সম্পূর্ণ! আপনার বস্তু সংরক্ষিত হয়েছে।","Polar collection unlocked.":"মেরু সংগ্রহ উন্মুক্ত।","Finish this polar puzzle to place its objects.":"বস্তু স্থাপন করতে মেরু ধাঁধা সম্পূর্ণ করুন।","Show object clusters":"বস্তুর দল দেখান","Hide object clusters":"বস্তুর দল লুকান","Checking your existing game save…":"সংরক্ষিত খেলা পরীক্ষা করা হচ্ছে…"},"ru":{"Rotatable Earth":"Вращаемый глобус","Rotate west":"Повернуть на запад","Rotate east":"Повернуть на восток","Rotate north":"Повернуть на север","Rotate south":"Повернуть на юг","Zoom in":"Приблизить","Zoom out":"Отдалить","countries and territories placed":"размещено стран и территорий","pieces owned":"получено деталей","assembled":"собрано","fitted":"установлено","owned":"получено","Missing pieces":"Недостающие детали","None":"Нет","Complete! Your object has been saved.":"Готово! Объект сохранён.","Polar collection unlocked.":"Полярная коллекция открыта.","Finish this polar puzzle to place its objects.":"Завершите полярную головоломку для размещения объектов.","Show object clusters":"Показать группы объектов","Hide object clusters":"Скрыть группы объектов","Checking your existing game save…":"Проверяем сохранение игры…"},"ja":{"Rotatable Earth":"回転できる地球儀","Rotate west":"西へ回転","Rotate east":"東へ回転","Rotate north":"北へ回転","Rotate south":"南へ回転","Zoom in":"拡大","Zoom out":"縮小","countries and territories placed":"配置済みの国と地域","pieces owned":"所持ピース","assembled":"組み立て済み","fitted":"配置済み","owned":"所持","Missing pieces":"不足ピース","None":"なし","Complete! Your object has been saved.":"完成！アイテムを保存しました。","Polar collection unlocked.":"極地コレクションが解放されました。","Finish this polar puzzle to place its objects.":"極地パズルを完成させてアイテムを配置してください。","Show object clusters":"アイテムのグループを表示","Hide object clusters":"アイテムのグループを非表示","Checking your existing game save…":"セーブデータを確認中…"},"id":{"Rotatable Earth":"Bumi yang dapat diputar","Rotate west":"Putar ke barat","Rotate east":"Putar ke timur","Rotate north":"Putar ke utara","Rotate south":"Putar ke selatan","Zoom in":"Perbesar","Zoom out":"Perkecil","countries and territories placed":"negara dan wilayah ditempatkan","pieces owned":"keping dimiliki","assembled":"dirakit","fitted":"terpasang","owned":"dimiliki","Missing pieces":"Keping yang kurang","None":"Tidak ada","Complete! Your object has been saved.":"Selesai! Objek Anda telah disimpan.","Polar collection unlocked.":"Koleksi kutub terbuka.","Finish this polar puzzle to place its objects.":"Selesaikan teka-teki kutub untuk menempatkan objeknya.","Show object clusters":"Tampilkan kelompok objek","Hide object clusters":"Sembunyikan kelompok objek","Checking your existing game save…":"Memeriksa simpanan permainan…"}}))Object.assign(dictionaries[code],entries)
 // Arabic UI copy and count labels: use neutral labels instead of English-style plurals.
 Object.assign(dictionaries.ar,{
 "Build the world, one piece at a time. Always free to play.": "ابنِ العالم قطعةً تلو الأخرى. اللعب مجاني دائمًا.",
 "Geography puzzles": "ألغاز جغرافية",
 "World Builder": "بناء العالم",
 "Save & Sync": "الحفظ والمزامنة",
 "Connect my website save": "ربط بيانات اللعبة المحفوظة على الموقع",
 "Restore existing game progress": "استعادة تقدم اللعبة المحفوظ",
 "Open official game website ↗": "فتح الموقع الرسمي للعبة ↗",
 "Online rankings ↗": "التصنيفات عبر الإنترنت ↗",
 "Close ×": "إغلاق ×",
 "← Home": "الرئيسية →",
 "← Puzzle library": "مكتبة الألغاز →",
 "Play puzzle →": "العب اللغز ←",
 "Play / resume USA puzzle →": "العب أو تابع لغز الولايات المتحدة ←",
 "Play Vietnam puzzle →": "العب لغز فيتنام ←",
 "Uncommon": "غير مألوف",
 "Ready to place": "جاهز للتثبيت",
 "Placed ✓": "تم التثبيت ✓",
 "Confirm placement": "تأكيد التثبيت",
 "Shuffled pieces": "قطع مخلوطة",
 "State pieces": "قطع الخريطة",
 "Tier complete": "اكتمل مستوى الندرة",
 "Picture guide": "الصورة المرجعية",
 "Pinch with two fingers; drag with one finger to move.": "استخدم إصبعين للتكبير والتصغير، واسحب بإصبع واحد للتحريك.",
 "Natural Earth · Unplayable territories shown in grey. Choose a filled country to revisit it.": "Natural Earth · تظهر المناطق غير القابلة للعب باللون الرمادي. اختر دولة ملوّنة للعب من جديد.",
 "Each box guarantees progress. No cash or purchases outside the game.": "يضمن كل صندوق إحراز تقدم. لا حاجة إلى أموال حقيقية أو مشتريات خارج اللعبة.",
 "Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.": "تحصل على جميع المكافآت من خلال اللعب. تبقى قطعك في المخزون حتى تُجمّعها.",
 "Chance per missing piece": "احتمال الحصول على كل قطعة ناقصة",
 "Checking your existing game save…": "جارٍ التحقق من بيانات اللعبة المحفوظة…",
 "Progress saves automatically on this device. When online, tap Save & Sync on each linked device to share your latest progress.": "يُحفظ تقدمك تلقائيًا على هذا الجهاز. عند الاتصال بالإنترنت، اضغط على الحفظ والمزامنة في كل جهاز مرتبط لمزامنة أحدث تقدم.",
 "This device’s progress saved · Online backup up to date": "تم حفظ تقدم هذا الجهاز · النسخة الاحتياطية عبر الإنترنت محدّثة",
 "Finish a country puzzle to unlock Earth.": "أكمل لغز دولة لفتح خريطة الأرض.",
 "South America": "أمريكا الجنوبية",
 "Europe": "أوروبا",
 "Africa": "أفريقيا",
 "Oceania": "أوقيانوسيا",
 "Arctic": "القطب الشمالي",
 "Antarctica": "القارة القطبية الجنوبية",
 "North Pole": "القطب الشمالي",
 "South Pole": "القطب الجنوبي",
 "NORTH POLE": "القطب الشمالي",
 "SOUTH POLE": "القطب الجنوبي",
 "MY PLANET": "كوكبي",
 "COLLECTIBLE BOXES": "صناديق المقتنيات",
 "INVENTORY": "المخزون",
 "CULTURAL COLLECTIONS": "المجموعات الثقافية",
 "POLAR REGIONS": "المناطق القطبية",
 "Explore a country": "استكشف دولة",
 "Regional object map": "خريطة العناصر الإقليمية",
 "Choose a region": "اختر منطقة",
 "Original illustration": "رسم أصلي",
 "Continue last puzzle": "متابعة اللغز الأخير",
 "Checking online sync. You can play offline.": "جارٍ التحقق من المزامنة عبر الإنترنت. يمكنك اللعب دون اتصال.",
 "Cancel connection": "إلغاء الربط",
 "Transfer my progress to Android": "نقل تقدمي إلى أندرويد",
 "Open installed Stormborn Worlds app": "فتح تطبيق Stormborn Worlds المثبّت",
 "Shared game save": "بيانات اللعبة المحفوظة المشتركة",
 "Link the website and Android app to one private save. The game always saves on this device first. Nothing syncs until you link.": "اربط الموقع وتطبيق أندرويد ببيانات حفظ خاصة مشتركة. تحفظ اللعبة تقدمك على هذا الجهاز أولًا دائمًا، ولا تبدأ المزامنة إلا بعد الربط.",
 "Enable private online sync": "تفعيل المزامنة الخاصة عبر الإنترنت",
 "Pause private online sync": "إيقاف المزامنة الخاصة مؤقتًا",
 "Link another device or an existing save (optional)": "ربط جهاز آخر أو بيانات حفظ موجودة (اختياري)",
 "Skip this if you're playing on one device. To bring progress from another device, get a pairing code there and enter it here.": "تجاوز هذه الخطوة إذا كنت تلعب على جهاز واحد. لنقل تقدمك من جهاز آخر، احصل على رمز الربط من ذلك الجهاز وأدخله هنا.",
 "Get one-time pairing code": "الحصول على رمز ربط لمرة واحدة",
 "Copy pairing code": "نسخ رمز الربط",
 "Pairing code": "رمز الربط",
 "Paste pairing code": "لصق رمز الربط",
 "Restore this game save": "استعادة بيانات اللعبة هذه",
 "Restore entered code": "الاستعادة باستخدام الرمز المدخل",
 "Sync now": "المزامنة الآن",
 "Keep this device’s progress": "الاحتفاظ بتقدم هذا الجهاز",
 "Use online progress": "استخدام التقدم المحفوظ عبر الإنترنت",
 "Delete shared online save": "حذف بيانات الحفظ المشتركة عبر الإنترنت",
 "Switch to recovery save": "الانتقال إلى نسخة الاسترداد",
 "Rankings": "التصنيفات",
 "Passport": "جواز السفر",
 "Players": "اللاعبون",
 "Groups": "المجموعات",
 "Compare": "مقارنة",
 "Live online standings": "الترتيب المباشر عبر الإنترنت",
 "Personal": "شخصي",
 "On this device": "على هذا الجهاز",
 "Private group": "مجموعة خاصة",
 "World · exchanged": "العالم · نتائج متبادلة",
 "Period": "الفترة",
 "All time": "كل الأوقات",
 "Today": "اليوم",
 "This week": "هذا الأسبوع",
 "This month": "هذا الشهر",
 "This season · quarter": "هذا الموسم · ربع السنة",
 "Map or collection": "خريطة أو مجموعة",
 "All maps": "جميع الخرائط",
 "Difficulty": "الصعوبة",
 "All levels": "جميع المستويات",
 "Easy": "سهل",
 "Normal": "متوسط",
 "Hard": "صعب",
 "normal": "متوسط",
 "Ranking": "التصنيف",
 "Eligible scores": "النتائج المؤهلة",
 "All accepted · includes offline": "جميع النتائج المقبولة · تشمل اللعب دون اتصال",
 "Server-timed only": "النتائج المؤقتة بواسطة الخادم فقط",
 "Refresh standings": "تحديث الترتيب",
 "Refreshing…": "جارٍ التحديث…",
 "Compete online / Family groups": "المنافسة عبر الإنترنت / المجموعات العائلية",
 "Scoring guide": "دليل احتساب النقاط",
 "Play on this device": "اللعب على هذا الجهاز",
 "Each profile keeps separate saves. Anyone using this browser can switch players. Use a nickname and leave out personal details.": "يحتفظ كل ملف شخصي بتقدم مستقل. يمكن لأي شخص يستخدم هذا المتصفح تبديل اللاعب. استخدم اسمًا مستعارًا وتجنّب المعلومات الشخصية.",
 "Nickname": "الاسم المستعار",
 "Avatar": "الصورة الرمزية",
 "No avatar": "بدون صورة رمزية",
 "Country code · optional": "رمز الدولة · اختياري",
 "Two letters": "حرفان",
 "Save profile": "حفظ الملف الشخصي",
 "Add as new player": "إضافة لاعب جديد",
 "Device backup and restore": "النسخ الاحتياطي والاستعادة على الجهاز",
 "Create backup": "إنشاء نسخة احتياطية",
 "Save file": "حفظ الملف",
 "Copy backup": "نسخ البيانات الاحتياطية",
 "Backup text": "نص النسخة الاحتياطية",
 "Open a saved backup": "فتح نسخة احتياطية محفوظة",
 "Restore backup": "استعادة النسخة الاحتياطية",
 "Family tournament": "بطولة عائلية",
 "Invite code": "رمز الدعوة",
 "Create group": "إنشاء مجموعة",
 "Join group": "الانضمام إلى مجموعة",
 "Leave": "مغادرة",
 "Optional online competition": "المنافسة الاختيارية عبر الإنترنت",
 "Stormborn server address": "عنوان خادم Stormborn",
 "Share new results with": "مشاركة النتائج الجديدة مع",
 "Current private group": "المجموعة الخاصة الحالية",
 "Worldwide standings": "الترتيب العالمي",
 "Enable sharing": "تفعيل المشاركة",
 "Stop sharing": "إيقاف المشاركة",
 "Open online standings": "فتح الترتيب عبر الإنترنت",
 "Remove my online scores": "حذف نتائجي من الإنترنت",
 "Exchange score cards": "تبادل بطاقات النتائج",
 "Audience": "جهة المشاركة",
 "Current group": "المجموعة الحالية",
 "World · public card": "العالم · بطاقة عامة",
 "Prepare my card": "إعداد بطاقتي",
 "Copy": "نسخ",
 "Score card": "بطاقة النتائج",
 "Paste a card here to import": "ألصق بطاقة هنا لاستيرادها",
 "Import card": "استيراد بطاقة",
 "Remove imported cards": "حذف البطاقات المستوردة",
 "Stormborn Coins": "عملات Stormborn",
 "Earth assembled": "الأرض المجمّعة",
 "Cultural objects": "مقتنيات ثقافية",
 "Maps stamped": "الخرائط المكتملة",
 "Tracked finishes": "مرات الإكمال المسجلة",
 "Placements": "القطع المثبّتة",
 "Misses": "الأخطاء",
 "Assists": "المساعدات",
 "Trophy room": "قاعة الجوائز",
 "Recent finishes": "الإنجازات الأخيرة",
 "Locked": "مغلق",
 "🏅 Earned": "🏅 تم الحصول عليه",
 "No active group": "لا توجد مجموعة نشطة",
 "Cards cleared.": "تم حذف البطاقات.",
 "No changes made.": "لم تُجرَ أي تغييرات.",
 "Progress synced.": "تمت مزامنة التقدم.",
 "Checking online save…": "جارٍ التحقق من بيانات الحفظ عبر الإنترنت…",
 "Saving your existing progress online…": "جارٍ حفظ تقدمك الحالي عبر الإنترنت…",
 "Offline. Your progress is saved on this device. Sync when connected.": "أنت غير متصل بالإنترنت. تقدمك محفوظ على هذا الجهاز. زامن تقدمك عند الاتصال.",
 "Progress saved locally. Enable private online sync to share progress.": "تم حفظ التقدم على الجهاز. فعّل المزامنة الخاصة عبر الإنترنت لمشاركة التقدم بين أجهزتك.",
 "You are offline. Local progress remains saved. Open the website when connected.": "أنت غير متصل بالإنترنت. تقدمك محفوظ على الجهاز. افتح الموقع عند الاتصال.",
 "Restore cancelled. Your original save is safe. Retry with Restore entered code.": "أُلغيت الاستعادة. بياناتك الأصلية آمنة. حاول مجددًا باستخدام رمز الاستعادة المدخل.",
 "Enter the one-time pairing code first.": "أدخل رمز الربط لمرة واحدة أولًا.",
 "Connection cancelled. Your saves were not changed.": "أُلغي الربط. لم تتغير بيانات الحفظ.",
 "Approve the save in Chrome, then return to this app. No code is needed.": "وافق على ربط بيانات الحفظ في Chrome، ثم عُد إلى التطبيق. لا حاجة إلى رمز.",
 "Progress loaded. Your game saves locally, even offline.": "تم تحميل التقدم. تحفظ اللعبة تقدمك على الجهاز حتى دون اتصال.",
 "Code entered. Tap Restore this game save or Restore entered code.": "تم إدخال الرمز. اضغط على استعادة بيانات اللعبة أو الاستعادة باستخدام الرمز المدخل.",
 "Get a new pairing code first.": "احصل على رمز ربط جديد أولًا.",
 "Paste or enter the pairing code in the field.": "ألصق رمز الربط أو أدخله في الحقل.",
 "Copy your one-time pairing code from the website first.": "انسخ رمز الربط لمرة واحدة من الموقع أولًا.",
 "Code copied. Switch to the other device’s Shared game save section.": "تم نسخ الرمز. انتقل إلى قسم بيانات الحفظ المشتركة على الجهاز الآخر.",
 "Play now. No account, website, or pairing needed. The app saves on this phone, even offline, and privately syncs when you’re connected. You can pause online sync here. Scores are never shared unless you turn on rankings.": "ابدأ اللعب الآن، دون حساب أو موقع أو ربط. يحفظ التطبيق تقدمك على هذا الهاتف حتى دون اتصال، ويزامنه بشكل خاص عند الاتصال بالإنترنت. يمكنك إيقاف المزامنة مؤقتًا هنا. لا تُشارك النتائج إلا إذا فعّلت التصنيفات.",
 "Leave your current group? Imported cards for this group will be cleared on this profile.": "هل تريد مغادرة مجموعتك الحالية؟ ستُحذف بطاقات هذه المجموعة المستوردة من هذا الملف الشخصي.",
 "Clear imported cards for this audience?": "هل تريد حذف البطاقات المستوردة لهذه الجهة؟",
 "Stop sharing and discard pending uploads? Previously submitted scores stay online.": "هل تريد إيقاف المشاركة وإلغاء عمليات الرفع المعلّقة؟ ستظل النتائج المرسلة سابقًا على الإنترنت.",
 "Delete this player’s scores from the selected online board?": "هل تريد حذف نتائج هذا اللاعب من لوحة الترتيب المحددة؟",
 "Privately back up this browser’s current game and create a one-time transfer to Android?": "هل تريد إنشاء نسخة احتياطية خاصة للعبة الحالية في هذا المتصفح ونقلها إلى أندرويد لمرة واحدة؟",
 "Save this device’s player profiles and progress privately online? This does not share your progress on the leaderboard.": "هل تريد حفظ ملفات اللاعبين وتقدمهم على هذا الجهاز بشكل خاص عبر الإنترنت؟ لن يؤدي ذلك إلى مشاركة تقدمك على لوحة الترتيب.",
 "Join a group in Groups first.": "انضم إلى مجموعة من قسم المجموعات أولًا.",
 "No qualifying finishes for these filters yet.": "لا توجد نتائج مؤهلة لهذه الخيارات حتى الآن.",
 "Loading live standings, or waiting for the server.": "جارٍ تحميل الترتيب المباشر أو انتظار الخادم.",
 "Offline. Standings will load when you reconnect.": "أنت غير متصل. سيُحمّل الترتيب عند إعادة الاتصال.",
 "Works offline": "يعمل دون اتصال",
 "missing": "ناقصة",
 "owned": "مملوكة",
 "fitted": "مثبّتة",
 "assembled": "مجمّعة"
})
 Object.assign(dictionaries.ar,{
 "STORMBORN": "Stormborn",
 "Place countries": "تثبيت الدول",
 "Storage laboratory (website)": "مختبر التخزين (الموقع الإلكتروني)",
 "Landscapes & living traditions": "المناظر الطبيعية والتقاليد الحية",
 "Heritage & landscapes": "التراث والمناظر الطبيعية",
 "Daily": "التحدي اليومي",
 "Daily challenge": "التحدي اليومي",
 "UTC": "التوقيت العالمي المنسق",
 "Continue": "متابعة",
 "Worldwide": "عالمي",
 "Competing": "مشارك في المنافسة",
 "Viewing only": "عرض فقط",
 "scores private": "النتائج خاصة",
 "Not yet connected": "لم يتم الاتصال بعد",
 "Sharing off": "المشاركة متوقفة",
 "Save all local profiles, records, attempts and unfinished games. Keep this file private. Sharing settings, credentials, invite codes, pending uploads and other players’ cards stay on the original device.": "احفظ جميع الملفات الشخصية والسجلات والمحاولات والألعاب غير المكتملة على الجهاز. احتفظ بهذا الملف بشكل خاص. تبقى إعدادات المشاركة وبيانات الاعتماد ورموز الدعوة وعمليات الرفع المعلّقة وبطاقات اللاعبين الآخرين على الجهاز الأصلي.",
 "Share an invite code privately. To compete online, each player joins the group and enables sharing with Current private group. Compare scores under Online standings. For offline play, exchange score cards and choose Private group.": "شارك رمز الدعوة بشكل خاص. للمنافسة عبر الإنترنت، ينضم كل لاعب إلى المجموعة ويفعّل المشاركة مع المجموعة الخاصة الحالية. قارن النتائج في الترتيب عبر الإنترنت. للعب دون اتصال، تبادل بطاقات النتائج واختر المجموعة الخاصة.",
 "Sharing is optional. You can view live standings without sharing your scores. Choose a nickname without personal details if you want to compete. The official server is filled in for you. New attempts share your display name, avatar, optional country, finish history and placement timing with that server. Anyone with a group code can see group standings. Offline results are queued and marked as community scores.": "المشاركة اختيارية. يمكنك عرض الترتيب المباشر دون مشاركة نتائجك. اختر اسمًا مستعارًا دون معلومات شخصية إذا أردت المنافسة. يُحدَّد الخادم الرسمي تلقائيًا. عند المحاولات الجديدة، يُشارك اسم العرض والصورة الرمزية والدولة الاختيارية وسجل الإكمال وتوقيت تثبيت القطع مع الخادم. يمكن لأي شخص لديه رمز المجموعة رؤية ترتيبها. تُرسل نتائج اللعب دون اتصال عند توفر الاتصال وتُصنّف على أنها نتائج المجتمع.",
 "Cards include your nickname, avatar, optional country, player tag and full finish history with timestamps. Only share with people you trust. A code groups cards together. It doesn’t encrypt them. Score cards are separate from optional online competition.": "تتضمن البطاقات اسمك المستعار وصورتك الرمزية والدولة الاختيارية ومعرّف اللاعب وسجل الإكمال الكامل مع أوقاته. شاركها فقط مع أشخاص تثق بهم. يجمع الرمز البطاقات معًا لكنه لا يشفّرها. بطاقات النتائج منفصلة عن المنافسة الاختيارية عبر الإنترنت.",
 "Times use active play from your first selection. An abandoned start counts as an attempt. Hint, Zoom to hint, Zoom to piece and automatic focus count as assistance. A miss belongs to the piece in your hand.": "يُحتسب وقت اللعب الفعلي بدءًا من اختيارك الأول. تُحتسب البداية المتروكة محاولة. يُعد التلميح والتكبير إلى التلميح أو القطعة والتركيز التلقائي من وسائل المساعدة. يُسجّل الخطأ على القطعة التي تحملها.",
 "Overall scores average the best result per map and difficulty. Pace compares your time with a target of 3, 4 or 5 seconds per piece on Easy, Normal or Hard. Small pieces add half a piece. Meeting the target earns 50 pace points. Faster times approach 100. Small pieces measure under 45 map units across their narrower side and large ones at least 90.": "تُحسب النتائج الإجمالية من متوسط أفضل نتيجة لكل خريطة ومستوى صعوبة. تُقارن سرعتك بهدف قدره 3 أو 4 أو 5 ثوانٍ لكل قطعة في المستويات السهل والمتوسط والصعب. تُضيف القطع الصغيرة نصف قطعة إلى الحساب. تحقيق الوقت المستهدف يمنح 50 نقطة سرعة، والأوقات الأسرع تقترب من 100 نقطة. عرض الجانب الأضيق للقطع الصغيرة أقل من 45 وحدة على الخريطة، وللقطع الكبيرة 90 وحدة على الأقل.",
 "Periods start at midnight UTC, weeks on Monday. Seasonal standings reset quarterly. Older records still appear in your passport. Detailed rankings start with new attempts. Exchanged results are unverified.": "تبدأ الفترات عند منتصف الليل بالتوقيت العالمي المنسق، وتبدأ الأسابيع يوم الاثنين. يُعاد ضبط الترتيب الموسمي كل ربع سنة. تظل السجلات القديمة ظاهرة في جواز سفرك. تبدأ التصنيفات المفصلة من المحاولات الجديدة. النتائج المتبادلة غير متحقق منها.",
 "Meet at the South Pole by joining eight longitude sectors. These are puzzle divisions with no political meaning.": "التقِ عند القطب الجنوبي بتجميع ثمانية قطاعات طولية. هذه تقسيمات للغز لا تحمل أي دلالة سياسية."
})
 Object.assign(dictionaries.ar,{"SETTINGS":"الإعدادات","PUZZLE INVENTORY":"مخزون الألغاز","MY WORLD":"عالمي","COMMON":"شائع","UNCOMMON":"غير مألوف","RARE":"نادر","EPIC":"ملحمي","LEGENDARY":"أسطوري"})
 // Follow-up: save transfer notices and native country aliases.
 Object.assign(dictionaries.ar,{"Uncommon":"غير شائع","Shuffled pieces":"قطع مختلطة","Could not check the connection. Your save is unchanged.":"تعذر التحقق من الاتصال. لم تتغير بياناتك المحفوظة.","Transfer ready. Tap Open installed Stormborn Worlds app to review and restore your progress.":"النقل جاهز. اضغط على فتح تطبيق Stormborn Worlds المثبّت لمراجعة تقدمك واستعادته.","On the website with your existing progress, tap Transfer my progress to Android, then Open installed Stormborn Worlds app.":"على الموقع الذي يحتوي على تقدمك المحفوظ، اضغط على نقل تقدمي إلى أندرويد، ثم فتح تطبيق Stormborn Worlds المثبّت.","Online sync unavailable: this app is not running at its expected address. Local play is still available.":"المزامنة عبر الإنترنت غير متاحة: لا يعمل التطبيق من عنوانه المتوقع. لا يزال اللعب على الجهاز متاحًا.","Backup copied.":"تم نسخ النسخة الاحتياطية.","Use the device Copy command.":"استخدم أمر النسخ على الجهاز.","Canada":"كندا","México":"المكسيك","Mexico":"المكسيك","Greenland · Kalaallit Nunaat":"غرينلاند · كالاليت نونات","Complete! Your object has been saved.":"اكتمل التجميع! تم حفظ العنصر."})
 const interfaceLabels={"en":"Interface language","vi":"Ngôn ngữ giao diện","es":"Idioma de la interfaz","zh":"界面语言","hi":"इंटरफ़ेस की भाषा","ar":"لغة الواجهة","fr":"Langue de l’interface","pt":"Idioma da interface","bn":"ইন্টারফেসের ভাষা","ru":"Язык интерфейса","ja":"表示言語","id":"Bahasa antarmuka"}
 for(const [code,strings] of Object.entries(recoveryLocales))dictionaries[code]={...strings,...dictionaries[code]}
 const masterLocales=typeof STORMBORN_MASTER_LOCALES==='undefined'?{}:STORMBORN_MASTER_LOCALES
 for(const [code,strings] of Object.entries(masterLocales))dictionaries[code]={...strings,...dictionaries[code]}
 const arabicDynamic=function arabicDynamic(clean,dict,regionName) {
 const iso=v=>'\u2066'+v+'\u2069';
 const n='([\\d,.]+(?:\\s*\\/\\s*[\\d,.]+)?)';
 const amountLabels={'regions':'عدد المناطق','countries':'عدد الدول','misses':'عدد الأخطاء','states':'عدد الولايات','coins':'العملات','objects':'عدد العناصر','maps completed':'الخرائط المكتملة','countries and territories placed':'الدول والأقاليم المثبّتة','pieces owned':'القطع المملوكة','assembled':'القطع المجمّعة','fitted':'القطع المثبّتة','owned':'القطع المملوكة','missing':'القطع الناقصة','new pieces':'القطع الجديدة','collections':'عدد المجموعات','puzzles each':'الألغاز في كل مجموعة','assists':'عدد المساعدات','countries on Earth':'الدول على الأرض','regions decorated':'المناطق المزيّنة'};
 const quantity=v=>{const m=v.match(new RegExp('^(◉\\s*)?'+n+' (.+)$'));return m&&amountLabels[m[3]]?(m[1]||'')+amountLabels[m[3]]+': '+iso(m[2]):null};
 let m=clean.match(/^(Position|Piece) (\d+)$/);if(m)return (m[1]==='Position'?'الموضع ':'القطعة ')+iso(m[2]);
 m=clean.match(/^Chance per missing piece ([\d.]+)%$/);if(m)return dict['Chance per missing piece']+': '+iso(m[1]+'%');
 m=clean.match(/^(Continue|Play) (.+?)(?: puzzle →)?$/);if(m){const name=dict[m[2]]||regionName(m[2]);if(name)return (m[1]==='Continue'?'متابعة ':'العب لغز ')+name+(m[1]==='Play'?' ←':'');}
 m=clean.match(/^One-time code: (\S+)(?:\. Keep it private\. Use it promptly in the other device’s Shared game save section\.)?$/);if(m)return 'رمز الربط لمرة واحدة: '+iso(m[1])+(clean.includes('Keep it private')?' · احتفظ به سرًا واستخدمه سريعًا في قسم بيانات الحفظ المشتركة على الجهاز الآخر.':'');
 m=clean.match(/^Restored: ([\d,.]+) coins · (\d+) completed maps · (\d+) countries placed\.$/);
 if(m)return 'تمت الاستعادة: العملات: '+iso(m[1])+' · الخرائط المكتملة: '+iso(m[2])+' · الدول المثبّتة: '+iso(m[3]);
 m=clean.match(/^Open (https?:\/\/\S+) in your browser\. Your local save is unchanged\.$/);
 if(m)return 'افتح '+iso(m[1])+' في متصفحك. لم تتغير بياناتك المحفوظة على الجهاز.';
 m=clean.match(/^Current invite code · (.+)$/);if(m)return 'رمز الدعوة الحالي: '+iso(m[1]);
 m=clean.match(/^Finish another geography puzzle for ([\d,.]+) coins\.$/);if(m)return 'أكمل لغزًا جغرافيًا آخر للحصول على '+iso(m[1])+' عملة.';
 m=clean.match(/^Permanently place (.+) in (.+)\?$/);if(m)return 'هل تريد تثبيت «'+m[1]+'» نهائيًا في «'+m[2]+'»؟';
 m=clean.match(/^Spend ([\d,.]+) coins for (.+?) · (Common|Uncommon|Rare|Epic|Legendary) · (.+?)\? Each missing piece has a ([\d.]+)% chance\.$/i);if(m){const pack=dict[m[2]]||arabicDynamic(m[2],dict,regionName)||regionName(m[2])||m[2];const contents=dict[m[4]]||arabicDynamic(m[4],dict,regionName)||m[4];return 'هل تريد إنفاق '+iso(m[1])+' عملة على '+pack+' · '+(dict[m[3]]||m[3])+' · '+contents+'؟ احتمال الحصول على كل قطعة ناقصة: '+iso(m[5]+'%')+'.';}
 m=clean.match(/^(\d+) draws$/);if(m)return 'عدد السحوبات: '+iso(m[1]);
 m=clean.match(/^first new, then ([\d.]+)% new$/);if(m)return 'الأولى جديدة، ثم احتمال قطعة جديدة: '+iso(m[1]+'%');
 m=clean.match(/^repeats return ([\d,.]+) coins$/);if(m)return 'القطع المكررة تعيد '+iso(m[1])+' عملة';
 m=clean.match(/^(.+) is now part of your world\.$/);if(m)return 'أصبح «'+m[1]+'» جزءًا من عالمك.';
 m=clean.match(/^v([\d.]+) · (.+)$/);if(m&&dict[m[2]])return iso('v'+m[1])+' · '+dict[m[2]];
 m=clean.match(/^Include your nickname, avatar, country and full finish history in this (group|world) card\?$/);if(m)return 'هل تريد تضمين اسمك المستعار وصورتك الرمزية ودولتك وسجل الإكمال الكامل في '+(m[1]==='group'?'بطاقة المجموعة':'البطاقة العامة')+'؟';
 m=clean.match(/^Send future results and your profile to (.+) for (.+)\?$/);if(m)return 'هل تريد إرسال نتائجك المستقبلية وملفك الشخصي إلى '+iso(m[1])+' للمشاركة في '+(dict[m[2]]||m[2])+'؟';
 m=clean.match(/^(\d+) of (\d+) regions decorated$/);if(m)return 'المناطق المزيّنة: '+iso(m[1]+' / '+m[2]);
 m=clean.match(/^(\d+(?:\.\d+)?)s$/);if(m)return iso(m[1])+' ث';

 if(clean.includes(' · ')){
  const parts=clean.split(' · ');
  const rendered=parts.map(v=>quantity(v)||dict[v]||regionName(v)||(/^[\d,.]+(?:\/[\d,.]+)?%?$/.test(v)||/^v\d+\.\d+\.\d+$/.test(v)?iso(v):null)||arabicDynamic(v,dict,regionName)||v);
  if(rendered.some((v,i)=>v!==parts[i]))return rendered.join(' · ');
 }
 return quantity(clean);
}
 const arabicRegion=name=>{try{const code=regionNames.get(name);return code?new Intl.DisplayNames(['ar'],{type:'region',fallback:'none'}).of(code):null}catch{return null}}
 const rtlLanguages=new Set(['ar','fa','he'])
 const localizedRegion=name=>{
  const code=regionNames.get(name)
  if(!code||language==='en')return null
  try{
   if(!localizedRegions.has(language))localizedRegions.set(language,new Intl.DisplayNames([language],{type:'region',fallback:'none'}))
   return localizedRegions.get(language).of(code)
  }catch{return null}
 }
 // Translate shared description templates without translating any user profile,
 // data IDs, or the proper names interpolated from the cultural catalog.
 const heritageTemplates=[
  [/^An interpretive collectible inspired by (.+)\.$/,'An interpretive collectible inspired by {name}.','name'],
  [/^Explore the regional heritage of (.+)\. Artwork is symbolic, not a site reconstruction\.$/,'Explore the regional heritage of {place}. Artwork is symbolic, not a site reconstruction.','place'],
  [/^(.+) regional collection$/,'{name} regional collection','name'],
  [/^(.+) regional heritage$/,'{name} regional heritage','name']
 ]
 const heritageCopy=(value,dict)=>{
  if(Object.hasOwn(dict,value))return dict[value]
  const usInterpretation=value.match(/^A collectible interpretation of (.+) in (.+)\.$/)
  const usTemplate=dict['A collectible interpretation of {name} in {place}.']
  if(usInterpretation&&usTemplate)return usTemplate.replace(/\{(name|place)\}/g,(_,key)=>safeSlot(usInterpretation[key==='name'?1:2]))
  for(const [pattern,key,placeholder] of heritageTemplates){
   const match=value.match(pattern)
   if(match&&Object.hasOwn(dict,key))return dict[key].replace('{'+placeholder+'}',()=>match[1])
  }
  for(const key of ['The marker represents one regional connection.','Map data © GeoNames, CC BY 4.0.']){
   const suffix=' '+key
   if(value.endsWith(suffix)&&Object.hasOwn(dict,key)){
    const prefix=value.slice(0,-suffix.length)
    return (dict[prefix]||prefix)+' '+dict[key]
   }
  }
  const parts=value.split(' · ')
  if(parts.length>1)return parts.map(part=>heritageCopy(part,dict)).join(' · ')
  return value
 }
 // Dynamic phrases are matched only against anchored, known source patterns.
 // Interpolated values are never treated as HTML or written back to player data.
 const dynamicMessages=[
  [/^Selected: (.+)$/,'Selected: {area}',['area']],
  [/^Place (.+) on the map\.$/,'Place {area} on the map.',['area']],
  [/^Not quite — try another location for (.+)\.$/,'Not quite — try another location for {area}.',['area']],
  [/^Try placing (.+) inside its map location\.$/,'Try placing {area} inside its map location.',['area']],
  [/^(.+) fits! (\d+) (?:countries(?: and territories)?|federal entities|provinces and (?:cities|territories)|regions|states|municipios|land outlines|geography areas|pieces) left\.$/,'{area} fits! {count} pieces left.',['area','count']],
  [/^The highlighted area is (.+)\.$/,'The highlighted area is {area}.',['area']],
  [/^You completed (.+)!$/,'You completed {area}!',['area']],
  [/^All (\d+) (?:countries(?: and territories)?|federal entities|provinces and (?:cities|territories)|regions|states|municipios|land outlines|geography areas|pieces) placed in (\d+:\d{2}) with (\d+) misses\. Great work!$/,'All {count} pieces placed in {time} with {misses} misses. Great work!',['count','time','misses']],
  [/^(\d+) assists$/,'{count} assists',['count']],
  [/^(\d+) matching areas$/,'{count} matching areas',['count']],
  [/^Matches: (\d+) · Independent placements: (\d+) · Linked subareas: (\d+)$/,'Matches: {count} · Independent placements: {independent} · Linked subareas: {linked}',['count','independent','linked']],
  [/^Daily · (.+) · (easy|normal|hard) →$/,'Daily · {country} · {difficulty} →',['country','difficulty']],
  [/^(\d+) countries and territories$/,'{count} countries and territories',['count']],
  [/^Finish another geography puzzle for ([\d,.]+) coins\.$/,'Finish another geography puzzle for {coins} coins.',['coins']],
  [/^Received (.+)$/,'Received {pieces}',['pieces']],
  [/^(.+) is now part of your world\.$/,'{name} is now part of your world.',['name']],
  [/^(\d+) draws$/,'{count} draws',['count']],
  [/^first new, then ([\d.]+)% new$/,'first new, then {percent}% new',['percent']],
  [/^repeats return ([\d,.]+) coins$/,'repeats return {coins} coins',['coins']],
  [/^repeat \+([\d,.]+)$/,'repeat +{coins}',['coins']],
  [/^Permanently place (.+) in (.+)\?$/,'Permanently place {name} in {place}?',['name','place']],
  [/^Spend ([\d,.]+) coins for (.+?) · (Common|Uncommon|Rare|Epic|Legendary) · (.+?)\? Each missing piece has a ([\d.]+)% chance\.$/,'Spend {coins} coins for {pack} · {rarity} · {contents}? Each missing piece has a {chance}% chance.',['coins','pack','rarity','contents','chance']],
  [/^That region doesn’t match\. Find (.+) in (.+)\.$/,'That region doesn’t match. Find {place} in {regions}.',['place','regions']],
  [/^Restored: ([\d,.]+) coins · (\d+) completed maps · (\d+) countries placed\.$/,'Restored: {coins} coins · {maps} completed maps · {countries} countries placed.',['coins','maps','countries']],
  [/^Use the save for (.+) with ([\d,.]+) coins and (\d+) placed countries\? Your current app progress stays available under Switch to recovery save\. This does not merge the two saves\.$/,'Use the save for {name} with {coins} coins and {countries} placed countries? Your current app progress stays available under Switch to recovery save. This does not merge the two saves.',['name','coins','countries']],
  [/^Rebuild (.+?), one .+ at a time\.$/,'Rebuild {country}, one piece at a time.',['country']],
  [/^(.+) Puzzle$/,'{country} Puzzle',['country']],
  [/^(.+) complete!$/,'{country} complete!',['country']]
 ]
 const safeSlot=value=>rtlLanguages.has(language)?'\u2068'+value+'\u2069':value
 const dynamicCopy=(value,dict)=>{
  for(const [pattern,key,slots] of dynamicMessages){
   const template=dict[key], match=template&&value.match(pattern)
   if(!match)continue
   const args=Object.fromEntries(slots.map((name,i)=>[name,match[i+1]]))
   for(const key of ['contents','rarity'])if(Object.hasOwn(args,key))args[key]=translateMessage(args[key])
   if(args.country){const name=args.country==='the USA'?'United States':args.country==='México'?'Mexico':args.country;args.country=dict[name]||localizedRegion(name)||name}
   if(args.area)args.area=dict[args.area]||localizedRegion(args.area)||args.area
   if(args.pack)args.pack=dict[args.pack]||localizedRegion(args.pack)||translateMessage(args.pack)
   if(args.difficulty)args.difficulty=dict[args.difficulty]||dict[args.difficulty[0].toUpperCase()+args.difficulty.slice(1)]||args.difficulty
   if(args.pieces)args.pieces=args.pieces.split(' · ').map(part=>/^repeat \+\d+$/.test(part)?translateMessage(part):part).join(' · ')
   return template.replace(/\{([a-zA-Z]+)\}/g,(_,key)=>safeSlot(args[key]))
  }
  return null
 }
 const translateMessage=(value,heritage=false)=>{
  const dict=dictionaries[language]||{}
  if(Object.hasOwn(dict,value))return dict[value]
  if(language==='en')return value
  if(heritage)return heritageCopy(value,dict)
  if(/^Choose a (?:country(?: or territory)?|province(?: or territory)?|region|state) piece$/.test(value))return dict['Choose a piece']||value
  // Victory can append assist count and storage failure to the same text node.
  const victory=value.match(/^(All \d+ .+? Great work!)(?: (\d+ assists) · ([\d.]+s))?( Storage full\. Ranking could not be saved\.)$/)
  if(victory)return translateMessage(victory[1])+(victory[2]?' '+translateMessage(victory[2])+' · '+safeSlot(victory[3]):'')+' '+translateMessage(victory[4].trim())
  const finished=value.match(/^(All \d+ .+? Great work!) (\d+ assists) · ([\d.]+s)$/)
  if(finished)return translateMessage(finished[1])+' '+translateMessage(finished[2])+' · '+safeSlot(finished[3])
  // Country label aliases use ISO display names, while retaining the native Greenland name.
  if(value==='México')return dict.Mexico||localizedRegion('Mexico')||value
  if(value==='Greenland · Kalaallit Nunaat')return (dict.Greenland||localizedRegion('Greenland')||'Greenland')+' · Kalaallit Nunaat'
  const invite=value.match(/^Current invite code · ([a-f0-9]{24})$/)
  if(invite&&Object.hasOwn(dict,'Current invite code'))return dict['Current invite code']+' · '+safeSlot(invite[1])
  const dynamic=dynamicCopy(value,dict)
  if(dynamic!==null)return dynamic
  if(language==='ar'){
   const ar=arabicDynamic(value,dict,arabicRegion)
   if(ar)return ar
  }
  const numberedControl=value.match(/^(Piece|Position) (\d+)$/)
  if(numberedControl){
   const [,type,number]=numberedControl
   const template=dict[type+' {number}']
   if(template)return template.replace('{number}',()=>rtlLanguages.has(language)?'\u2066'+number+'\u2069':number)
  }
  const label=key=>Object.hasOwn(dict,key)?dict[key]:key
  if(Object.hasOwn(extraLocales,language)){
   const version=value.match(/^(v[\d.]+) · (.+)$/)
   if(version&&Object.hasOwn(dict,version[2]))return version[1]+' · '+dict[version[2]]
   const brand=value.match(/^(STORMBORN · )(.+)$/)
   if(brand&&Object.hasOwn(dict,brand[2]))return brand[1]+dict[brand[2]]
   const footer=value.match(/^(Stormborn Games · SGE [\d.]+ · )(.+)$/)
   if(footer&&Object.hasOwn(dict,footer[2]))return footer[1]+dict[footer[2]]
   const action=value.match(/^(Play) (.+?) puzzle →$/)
   if(action&&(Object.hasOwn(dict,action[2])||regionNames.has(action[2])))
    return label('Play')+' · '+(dict[action[2]]||localizedRegion(action[2])||action[2])
  }
  const tokens=value.split(' · ')
  if(tokens.length>1)return tokens.map(part=>translateMessage(part)).join(' · ')
  return value
 }
 window.StormbornTranslate=translateMessage
 const localizedConfirm=value=>window.confirm(translateMessage(value))
 const rtlStyle=document.createElement('style')
 rtlStyle.textContent='html[dir=rtl] #planet .board,html[dir=rtl] #planet .loose,html[dir=rtl] #map,html[dir=rtl] #earthGlobe,html[dir=rtl] #planet .regionMap,html[dir=rtl] #swCloudCode,html[dir=rtl] #swCode,html[dir=rtl] #swHost,html[dir=rtl] #swCountry,html[dir=rtl] #swData,html[dir=rtl] #swCard{direction:ltr}html[dir=rtl] #planet .pgrid>button,html[dir=rtl] #planet .placed button{text-align:start}html[dir=rtl] #planet .pbar .money{margin-left:0;margin-inline-start:auto}html[dir=rtl] #planet h2,html[dir=rtl] #planet h3,html[dir=rtl] h1,html[dir=rtl] .brand,html[dir=rtl] .eyebrow{letter-spacing:normal;line-height:1.4}'
 document.head.append(rtlStyle)
 const originals=new WeakMap()
 const translateNode=node=>{
  if(node.parentElement?.closest('script,style,#swLanguage,textarea,input,svg,#swWho,#swList,[contenteditable],[data-no-translate]'))return
  const current=node.nodeValue, previous=originals.get(node)
  const source=previous&&current===previous.rendered?previous.source:current
  const dict=dictionaries[language]||{}
  const clean=source.trim()
  const label=key=>Object.hasOwn(dict,key)?dict[key]:key
  const message=translateMessage(clean,!!node.parentElement?.closest('[data-heritage-copy]'))
  let translated=message!==clean?message:null
  if(!translated&&language!=='en'){
   const stats=clean.match(/^(\d+(?:\s*\/\s*\d+)?) (countries and territories placed|pieces owned|assembled|fitted|owned) · (\d+) (objects|missing|owned|fitted|%)$/)
   if(stats)translated=stats[1]+' '+label(stats[2])+' · '+stats[3]+' '+(dict[stats[4]]||stats[4])
   const assembled=clean.match(/^(\d+\s*\/\s*\d+) assembled · (\d+)%$/)
   if(assembled)translated=assembled[1]+' '+label('assembled')+' · '+assembled[2]+'%'
   const missing=clean.match(/^Missing pieces · (.*)$/)
   if(missing)translated=label('Missing pieces')+' · '+(dict[missing[1]]||missing[1])
   const gesture=clean.match(/^(v[\d.]+ · )(Pinch with two fingers; drag with one finger to move\.)$/)
   if(gesture)translated=gesture[1]+label(gesture[2])
   const tray=clean.match(/^(State pieces|Ready to place) \((\d+)\)$/)
   if(tray)translated=label(tray[1])+' ('+tray[2]+')'

   const boxStat=clean.match(/^(\d+) collections · (\d+) puzzles each$/)
   if(boxStat)translated=boxStat[1]+' '+label('collections')+' · '+boxStat[2]+' '+label('puzzles each')
   const pieces=clean.match(/^(\d+) new pieces · (\d+) missing$/)
   if(pieces)translated=pieces[1]+' '+label('new pieces')+' · '+pieces[2]+' '+label('missing')
   const odds=clean.match(/^Chance per missing piece ([\d.]+)%$/)
   if(odds)translated=label('Chance per missing piece')+' '+odds[1]+'%'

   if(node.parentElement?.closest('h1,h2,h3,h4,option,.collections'))translated=localizedRegion(clean)||translated
   const count=clean.match(/^(\d+(?:\/\d+)?)\s+(regions|countries|misses)$/)
   if(count)translated=count[1]+' '+label(count[2])

   const numbered=clean.match(/^(.+?) · (\d+)$/)
   if(numbered&&dict[numbered[1].toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase())])translated=dict[numbered[1].toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase())]+' · '+numbered[2]
   const stat=clean.match(/^(Best times|Current progress) · (.*)$/)
   if(stat)translated=label(stat[1])+' · '+stat[2].replace(/\b(easy|medium|hard|states)\b/g,k=>dict[k]||k)
   const quantity=clean.match(/^(◉\s*)?([\d,.]+(?:\s*\/\s*[\d,.]+)?) (coins|objects|maps completed)$/)
   if(quantity)translated=(quantity[1]||'')+quantity[2]+' '+label(quantity[3])
  }
  const rendered=translated?source.replace(source.trim(),()=>translated):source
  originals.set(node,{source,rendered})
  if(current!==rendered)node.nodeValue=rendered
 }
 const attributeOriginals=new WeakMap()
 const localizedAttributes=['aria-label','aria-description','aria-valuetext','title','placeholder','alt','label']
 const localizedSelectors=localizedAttributes.map(key=>key==='label'?'optgroup[label]':'['+key+']').join(',')
 const translateAttributes=(root,deep=true)=>{
  if(root.nodeType!==1)return
  const nodes=deep?[root,...root.querySelectorAll(localizedSelectors)]:[root]
  for(const node of nodes){
   if(node.closest('#swLanguage,[contenteditable],[data-no-translate]'))continue
   const saved=attributeOriginals.get(node)||{}
   for(const attr of localizedAttributes){
    if(!node.hasAttribute(attr))continue
    const current=node.getAttribute(attr),prior=saved[attr],source=prior&&current===prior.rendered?prior.source:current
    const area=attr==='aria-label'&&node.matches('.slot[data-state]')?source.match(/^(.+) location$/):null
    const template=area&&(dictionaries[language]||{})['{area} location']
    const rendered=template?template.replace('{area}',()=>safeSlot((dictionaries[language]||{})[area[1]]||localizedRegion(area[1])||area[1])):translateMessage(source)
    saved[attr]={source,rendered}
    if(current!==rendered)node.setAttribute(attr,rendered)
   }
   attributeOriginals.set(node,saved)
  }
 }
 const translateTree=root=>{
  if(root.nodeType===3){translateNode(root);return}
  translateAttributes(root)
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  while(walker.nextNode())translateNode(walker.currentNode)
 }
 const applyLanguage=()=>{
  document.documentElement.lang=language
  document.documentElement.dir=rtlLanguages.has(language)?'rtl':'ltr'
  languageSelect.setAttribute('aria-label',extraLocales[language]?.strings['Interface language']||interfaceLabels[language]||interfaceLabels.en)
  if(document.getElementById('appRestore'))document.title=translateMessage('Restore your game in the Android app')
  else if(gameScreen.hidden)document.title='Stormborn '+translateMessage('World Puzzles')+' · Mobile'
  else document.title=translateMessage(game.title+' Puzzle')+' · Stormborn'
  translateTree(document.body)
 }
 languageSelect.onchange=()=>{language=languageSelect.value;try{localStorage.setItem(languageKey,language)}catch{}applyLanguage()}
 applyLanguage()
 new MutationObserver(records=>{for(const record of records){if(record.type==='characterData')translateNode(record.target);else if(record.type==='attributes')translateAttributes(record.target,false);else for(const node of record.addedNodes)translateTree(node)}}).observe(document.body,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:localizedAttributes})
 const nativeAndroid=ProgressCloud.android
 const requestedGame=params.get('game')
 const resumable=id=>typeof id==='string'&&(id==='world'?World.totals().earned.length>0:!!SGE.get(id))
 const resumeKey='resume.'+player.id
 if(!params.has('challenge')&&resumable(requestedGame))put(resumeKey,requestedGame)
 const resume=get(resumeKey,null)
 if(nativeAndroid&&!requestedGame&&resumable(resume)){
  el('Resume').hidden=false
  text('Resume','Continue '+(resume==='world'?'World Builder':SGE.get(resume).title))
  click('Resume',()=>{location.href='?game='+encodeURIComponent(resume)})
 }
 const quickSave=document.createElement('button')
 quickSave.type='button'
 quickSave.id='swQuickSave'
 quickSave.textContent='Save & Sync'
 const quickHelp=document.createElement('p')
 quickHelp.textContent='Progress saves automatically on this device. When online, tap Save & Sync on each linked device to share your latest progress.'
 const officialSite=document.createElement('button')
 officialSite.type='button'
 officialSite.id='swOfficialSite'
 officialSite.textContent='Open official game website ↗'
 officialSite.onclick=async()=>{
  const url='https://stormborngames.netlify.app/'
  if(!navigator.onLine){text('SaveBadge','You are offline. Local progress remains saved. Open the website when connected.');return}
  try{
   if(nativeAndroid&&window.Capacitor?.isPluginAvailable?.('Browser'))await window.Capacitor.Plugins.Browser.open({url})
   else window.open(url,'_blank','noopener,noreferrer')
  }catch(e){text('SaveBadge','Open '+url+' in your browser. Your local save is unchanged.')}
 }
 el('SaveBadge').before(quickSave,quickHelp)
 el('RestoreExisting').after(officialSite)
 if(!nativeAndroid)officialSite.hidden=true
 el('SaveBadge').hidden=false
 let pairingCode=''
 const setupCloud=()=>{
  const linked=ProgressCloud.linked()
  const auto=ProgressCloud.automatic()
  el('CloudEnable').hidden=auto
  el('CloudPause').hidden=!auto
  el('CloudPaste').hidden=!nativeAndroid||!window.Capacitor?.isPluginAvailable?.('Clipboard')
  el('CloudPair').hidden=!linked||!auto
  const hasCode=!!val('CloudCode').trim()
  el('CloudSync').hidden=!auto&&!hasCode
  text('CloudSync',hasCode?'Restore entered code':'Sync now')
  if(!auto)el('CloudPairText').hidden=el('CloudCopy').hidden=true
  el('MoveUndo').hidden=!Backup.hasPrevious()
  el('CloudDelete').hidden=!ProgressCloud.owns()
 }
 const transferStatus=message=>{el('TransferStatus').hidden=false;text('TransferStatus',message);text('RestoreStatus',message)}
 const handoffLink=code=>'https://stormborngames.netlify.app/app-link#restore='+encodeURIComponent(code)
 let restoring=false
 const restoreEntered=async(code,onApplied)=>{
  if(restoring)return
  if(!code.trim())throw Error('Enter the one-time pairing code first.')
  restoring=true
  el('Move').open=true;el('OptionalLink').open=true
  transferStatus('Checking your existing game save…')
  try{if(!await ProgressCloud.redeem(code.trim(),onApplied))transferStatus('Restore cancelled. Your original save is safe. Retry with Restore entered code.')}
  finally{restoring=false}
 }
 const cloudWork=fn=>async e=>{
  const button=e.currentTarget
  button.disabled=true
  try{await fn();setupCloud()}
  catch(e){text('MoveStatus',e.message);transferStatus(e.message)}
  finally{button.disabled=false}
 }
 quickSave.onclick=cloudWork(async()=>{
  if(!navigator.onLine){text('SaveBadge','Offline. Your progress is saved on this device. Sync when connected.');return}
  if(!ProgressCloud.trusted||!ProgressCloud.automatic()){el('Move').open=true;text('SaveBadge','Progress saved locally. Enable private online sync to share progress.');return}
  text('SaveBadge','Checking online save…')
  await ProgressCloud.sync()
 })
 if(ProgressCloud.trusted){
  if(nativeAndroid&&window.Capacitor?.isPluginAvailable?.('Browser')){
   const bridge=window.Capacitor.Plugins.Browser
   let checking=false,shownPreview=false
   const pendingState=()=>{el('CancelBrowser').hidden=!PlayerLink.pending()}
   const finishApproval=async()=>{
    if(checking||shownPreview||restoring||!PlayerLink.pending()||document.hidden||!navigator.onLine||params.has('game'))return
    checking=true
    try{
     const code=await PlayerLink.check()
     if(!code)return
     shownPreview=true
     await restoreEntered(code,()=>PlayerLink.close())
    }catch(e){
     shownPreview=false
     transferStatus(e.message||'Could not check the connection. Your save is unchanged.')
    }finally{checking=false;pendingState()}
   }
   el('ConnectBrowser').hidden=false
   pendingState()
   click('ConnectBrowser',cloudWork(async()=>{
    shownPreview=false
    const url=await PlayerLink.start()
    pendingState()
    transferStatus('Approve the save in Chrome, then return to this app. No code is needed.')
    await bridge.open({url})
   }))
   click('CancelBrowser',()=>{PlayerLink.close();pendingState();transferStatus('Connection cancelled. Your saves were not changed.')})
   Promise.resolve(bridge.addListener('browserFinished',finishApproval)).catch(()=>{})
   document.addEventListener('visibilitychange',finishApproval)
   addEventListener('online',finishApproval)
   setInterval(finishApproval,4500)
   void finishApproval()
  }
  if(nativeAndroid){
   el('SaveBadge').hidden=false
   el('RestoreExisting').hidden=false
   click('RestoreExisting',cloudWork(async()=>{
    el('Move').open=true;el('OptionalLink').open=true
    const pending=ProgressCloud.pendingRestore()
    let code=val('CloudCode').trim()||pending
    if(!code&&window.Capacitor?.isPluginAvailable?.('Clipboard')){
     try{const r=await window.Capacitor.Plugins.Clipboard.read();const v=r?.value?.trim();if(/^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(v))code=v}catch{}
    }
    if(code){el('CloudCode').value=code;setupCloud();await restoreEntered(code)}
    else{transferStatus('On the website with your existing progress, tap Transfer my progress to Android, then Open installed Stormborn Worlds app.');el('CloudCode').focus()}
   }))
   text('MoveTitle','Game saves and online sync')
   text('MoveHelp','Play now. No account, website, or pairing needed. The app saves on this phone, even offline, and privately syncs when you’re connected. You can pause online sync here. Scores are never shared unless you turn on rankings.')
  }
  if(!nativeAndroid){
   el('SendToApp').hidden=false
   click('SendToApp',cloudWork(async()=>{
    if(!localizedConfirm('Privately back up this browser’s current game and create a one-time transfer to Android?'))return
    el('Move').open=true;el('OptionalLink').open=true
    transferStatus('Saving your existing progress online…')
    const r=await ProgressCloud.pair();pairingCode=r.code
    text('CloudPairText','One-time code: '+pairingCode);el('CloudPairText').hidden=el('CloudCopy').hidden=false
    const link=el('OpenApp');link.href=handoffLink(pairingCode);link.hidden=false
    transferStatus('Transfer ready. Tap Open installed Stormborn Worlds app to review and restore your progress.')
    try{await navigator.clipboard.writeText(pairingCode)}catch{}
   }))
  }
  setupCloud()
  if(params.has('transferred')){
   el('Move').open=true
   text('MoveStatus','Progress loaded. Your game saves locally, even offline.')
   const earth=World.totals();transferStatus('Restored: '+earth.s.coins.toLocaleString()+' coins · '+records().size+' completed maps · '+earth.placed.length+' countries placed.')
   params.delete('transferred')
   history.replaceState(null,'',location.pathname+(params.size?'?'+params:''))
  }
  click('CloudEnable',cloudWork(async()=>{
   if(localizedConfirm('Save this device’s player profiles and progress privately online? This does not share your progress on the leaderboard.'))await ProgressCloud.enable()
  }))
  click('CloudPause',cloudWork(()=>ProgressCloud.pause()))
  click('CloudPair',cloudWork(async()=>{
   const r=await ProgressCloud.pair()
   pairingCode=r.code
   text('CloudPairText','One-time code: '+pairingCode+'. Keep it private. Use it promptly in the other device’s Shared game save section.')
   el('CloudPairText').hidden=el('CloudCopy').hidden=false
  }))
  click('CloudCopy',cloudWork(async()=>{
   if(!pairingCode)throw Error('Get a new pairing code first.')
   if(nativeAndroid&&window.Capacitor?.isPluginAvailable?.('Clipboard'))await window.Capacitor.Plugins.Clipboard.write({string:pairingCode})
   else await navigator.clipboard.writeText(pairingCode)
   text('MoveStatus','Code copied. Switch to the other device’s Shared game save section.')
  }))
  click('CloudPaste',cloudWork(async()=>{
   if(!window.Capacitor?.isPluginAvailable?.('Clipboard'))throw Error('Paste or enter the pairing code in the field.')
   const r=await window.Capacitor.Plugins.Clipboard.read()
   if(r?.type!=='text/plain'||!r.value?.trim()||r.value.trim().length>160)throw Error('Copy your one-time pairing code from the website first.')
   el('CloudCode').value=r.value.trim();setupCloud();transferStatus('Code entered. Tap Restore this game save or Restore entered code.')
  }))
  el('CloudCode').addEventListener('input',()=>{setupCloud();if(val('CloudCode').trim())transferStatus('Code entered. Tap Restore this game save or Restore entered code.')})
  el('CloudCode').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();el('CloudJoin').click()}})
  click('CloudJoin',cloudWork(()=>restoreEntered(val('CloudCode'))))
  click('CloudSync',cloudWork(()=>val('CloudCode').trim()?restoreEntered(val('CloudCode')):ProgressCloud.sync()))
  click('CloudKeep',cloudWork(()=>ProgressCloud.keepLocal()))
  click('CloudUse',cloudWork(()=>ProgressCloud.useOnline()))
  click('CloudDelete',cloudWork(()=>ProgressCloud.deleteCloud()))
  click('MoveUndo',cloudWork(async()=>{
   if(!await ProgressCloud.recover())text('MoveStatus','No changes made.')
  }))
  // Android App Links deliver a short-lived credential directly into the installed app.
  // Never navigate the WebView to an untrusted URL; the fragment is processed locally.
  if(nativeAndroid&&window.Capacitor?.isPluginAvailable?.('App')){
   const bridge=window.Capacitor.Plugins.App, queuedKey='sw.app.handoff.queued', seenKey='sw.app.handoff.seen'
   const consume=async code=>{
    if(restoring||!/^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(code)||sessionStorage.getItem(seenKey)===code)return
    if(new URLSearchParams(location.search).has('game')){
     sessionStorage.setItem(queuedKey,code);location.href=location.pathname;return
    }
    sessionStorage.removeItem(queuedKey)
    el('CloudCode').value=code;setupCloud()
    el('Move').open=true;el('OptionalLink').open=true
    document.getElementById('league').scrollIntoView()
    try{await restoreEntered(code,()=>sessionStorage.setItem(seenKey,code))}catch(e){transferStatus(e.message)}
   }
   const receive=event=>{
    try{
     const url=new URL(event?.url)
     if(url.origin!=='https://stormborngames.netlify.app'||url.pathname!=='/app-link'||url.search||url.username||url.password)return
     const code=new URLSearchParams(url.hash.slice(1)).get('restore')||''
     void consume(code)
    }catch{}
   }
   Promise.resolve(bridge.addListener('appUrlOpen',receive)).catch(()=>{})
   Promise.resolve(bridge.getLaunchUrl()).then(receive).catch(()=>{})
   const queued=sessionStorage.getItem(queuedKey)
   if(queued)void consume(queued)
  }
  ProgressCloud.start(maps,(message,conflict)=>{
   text('MoveStatus',message)
   text('SaveBadge',message==='Progress synced.'?'This device’s progress saved · Online backup up to date':message)
   setupCloud()
   el('CloudKeep').hidden=el('CloudUse').hidden=!conflict
   el('MoveUndo').hidden=!Backup.hasPrevious()
   if(conflict)el('Move').open=true
  })
 }else{
  el('Move').hidden=true
  text('SaveBadge','Online sync unavailable: this app is not running at its expected address. Local play is still available.')
 }
 Sync.reconnectListeners.add(()=>{
  if(filter&&!el('Panel').hidden&&!el('Ranks').hidden)rank()
 })
 health()
 if(profiles.some(p=>Sync.pending(p).length))Sync.flush()
 refresh()
 $('library').addEventListener('click',refresh)
 if(params.has('rankings')){open(true);document.getElementById('league').scrollIntoView()}
})()
if('serviceWorker' in navigator && location.hostname!=='localhost' && /^https?:$/.test(location.protocol)){
 navigator.serviceWorker.register('./sw.js').catch(()=>{})
}
