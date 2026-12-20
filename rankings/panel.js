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
  collections[active].push(id)
 }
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
 let filter=null, refreshTimer, refreshing=false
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
   .filter(p=>p.value!=null).sort((a,b)=>(a.value-b.value)*(SRE.low.has(n)?1:-1))
  text('Rule',SRE.rules[n-1]+'. '+(SRE.low.has(n)?'Lower':'Higher')+' wins.'+(n<=6&&filtered.size>1?' Times adjusted to 10 weighted pieces on Normal. Select one map for actual times.':'')+
   ([28,29,30,32,35].includes(n)?' Compare the first three and latest three of at least six finishes on the same map and difficulty.':''))
  if(map==='!earth')text('Rule',n===23?'Percentage of the 198 countries placed.':n===19?'Unique countries placed.':'Placement results only. Each country counts as one piece. Difficulty and replay awards do not apply.')
  const online=scope==='online'
  el('Verify').hidden=!online
  el('Refresh').hidden=!online
  el('Competition').hidden=!online
  el('Refresh').disabled=refreshing||!navigator.onLine
  filter=online?{map,mode,period:val('Period'),n,timed:val('Verified')==='timed'}:null
  const cache=online?Sync.cached(filter):null
  if(online){
   results=(cache?.results||[]).map(r=>({...r,name:r.name+(r.self?' · you':'')}))
   if(fetchNew){clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(filter&&!el('Panel').hidden&&!el('Ranks').hidden)Sync.refresh(filter)},250)}
  }
  const table=el('Table');table.replaceChildren()
  let position=0
  results.forEach((p,i)=>{
   if(!i||SRE.format(n,p.value)!==SRE.format(n,results[i-1].value))position=i+1
   row(table,(position===1?'🏆 ':'#'+position+' ')+p.name,SRE.format(n,p.value))
  })
  if(!results.length)table.textContent=scope==='group'&&!code()?'Join a group in Groups first.':'No qualifying finishes for these filters yet.'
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
 function passport(){
  const box=el('Passport'),all=records(),history=runs(player)
  box.replaceChildren()
  const earth=World.totals()
  row(box,'Stormborn Coins',earth.s.coins.toLocaleString())
  row(box,'Earth assembled',earth.placed.length+' / 198')
  row(box,'Cultural objects',InventoryLibrary.stats(earth.s).completed)
  row(box,'Maps stamped',all.size+' / '+maps.size)
  row(box,'Tracked finishes',history.length)
  row(box,'Placements',history.reduce((a,r)=>a+maps.get(r.id).n,0))
  row(box,'Misses',history.reduce((a,r)=>a+r.misses.length,0))
  row(box,'Assists',history.reduce((a,r)=>a+r.hints,0))
  for(const [category,title] of [[10,'Accuracy'],[37,'Proficiency'],[28,'Improvement · points']]){
   row(box,title,SRE.format(category,SRE.score(category,history,maps)))
  }
  const h=document.createElement('h3');h.textContent='Trophy room';box.append(h)
  for(const [title,n] of [['First stamp',all.size],['Explorer',all.size>=10],['Perfect run',history.some(r=>!r.misses.length)],
    ['Solo navigator',history.some(r=>!r.hints)],['Triple crown',[...all.values()].some(t=>t.length===3)],
    ['World atlas',all.size===maps.size],['Planet builder',earth.placed.length===198],['Curator',InventoryLibrary.stats(earth.s).placed>0]])row(box,title,n?'🏅 Earned':'Locked')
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
  if(code()&&code()!==next&&!confirm('Leave your current group? Imported cards for this group will be cleared on this profile.'))return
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
  if(!confirm('Include your nickname, avatar, country and full finish history in this '+val('Audience')+' card?'))return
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
  if(audience()&&confirm('Clear imported cards for this audience?')){save(key(val('Audience')),[]);msg('Cards cleared.')}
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
  if(confirm('Send future results and your profile to '+url.origin+' for '+target+'?')){
   Sync.configure(url.origin,scope);msg('Sharing is enabled. Tap Open online standings.')
  }
 }))
 click('Stop',()=>{if(confirm('Stop sharing and discard pending uploads? Previously submitted scores stay online.'))Sync.disable()})
 click('Delete',async()=>{
  if(!Sync.settings()||!confirm('Delete this player’s scores from the selected online board?'))return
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
 const languageNames={"en":"English","vi":"Tiếng Việt","es":"Español","zh":"简体中文","hi":"हिन्दी","ar":"العربية","fr":"Français","pt":"Português","bn":"বাংলা","ru":"Русский","ja":"日本語","id":"Bahasa Indonesia"}
 let language='en'
 try{language=localStorage.getItem(languageKey)||((navigator.language||'en').toLowerCase().split('-')[0])}catch{}
 if(!Object.hasOwn(languageNames,language))language='en'
 const languageSelect=document.createElement('select')
 languageSelect.id='swLanguage'
 languageSelect.setAttribute('aria-label','Interface language / Ngôn ngữ')
 for(const [code,name] of Object.entries(languageNames))languageSelect.append(new Option('🌐 '+name,code))
 languageSelect.value=language
 languageSelect.style.cssText='margin-left:auto;max-width:100%;font-size:14px;min-height:40px'
 const header=document.querySelector('main header')||document.querySelector('header')
 if(header)header.append(languageSelect)
 const originals=new WeakMap()
 const translateNode=node=>{
  if(node.parentElement?.closest('script,style,select,textarea,input,svg,[contenteditable]'))return
  const current=node.nodeValue, previous=originals.get(node)
  const source=previous&&current===previous.rendered?previous.source:current
  const translated=dictionaries[language]?.[source.trim()]
  const rendered=translated?source.replace(source.trim(),translated):source
  originals.set(node,{source,rendered})
  if(current!==rendered)node.nodeValue=rendered
 }
 const translateTree=root=>{
  if(root.nodeType===3){translateNode(root);return}
  const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT)
  while(walker.nextNode())translateNode(walker.currentNode)
 }
 const applyLanguage=()=>{document.documentElement.lang=language;document.documentElement.dir=language==='ar'?'rtl':'ltr';translateTree(document.body)}
 languageSelect.onchange=()=>{language=languageSelect.value;try{localStorage.setItem(languageKey,language)}catch{}applyLanguage()}
 applyLanguage()
 new MutationObserver(records=>{for(const record of records){if(record.type==='characterData')translateNode(record.target);else for(const node of record.addedNodes)translateTree(node)}}).observe(document.body,{childList:true,subtree:true,characterData:true})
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
    if(!confirm('Privately back up this browser’s current game and create a one-time transfer to Android?'))return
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
   if(confirm('Save this device’s player profiles and progress privately online? This does not share your progress on the leaderboard.'))await ProgressCloud.enable()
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
  click('MoveUndo',cloudWork(()=>{
   if(!ProgressCloud.recover())text('MoveStatus','No changes made.')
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
