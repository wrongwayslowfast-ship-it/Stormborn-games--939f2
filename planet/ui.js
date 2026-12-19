;(()=>{

 const root=$('planet')
 const {config,inventory}=Economy
 const {tiers}=config
 const colors=['#88dfbc','#89ceff','#cca6ff','#ff96ac','#ffd078']
 const registry=new Map([['vn',{first:100001,last:100050,title:'Vietnam · Landscapes & living traditions',load:VietnamPack}],['usa',{first:110001,last:110050,title:'United States · Heritage & landscapes',load:()=>USHeritagePack(SGE.get('usa').names)}]])

 const packKey=country=>country==='vietnam'?'vn':country
 for(const meta of CollectionShelves){
  const key=packKey(meta.country)
  if(registry.has(key))continue
  registry.set(key,{...meta,last:meta.first+meta.count-1,load:()=>{
   const names=SGE.get(meta.country).names
   return ['canada','mexico'].includes(key)?GlobalHeritagePack(key,names):
    tiers.flatMap((_,i)=>FieldGuide.page(meta,i,names))
  }})
 }
 const destinations=Object.fromEntries(CollectionShelves.map(m=>[m.country,m.title]))
 const packs=new Map()
 function collection(key){
  if(!packs.has(key)){
   const items=registry.get(key).load()
   for(const item of items){
    if(!item.locations.every(l=>SGE.get(l.country)?.names[l.region])||!item.sources.length||
       item.count!==item.cols*item.rows||item.count!==tiers[item.tier].count||
       !Economy.categories[item.category-1]||!item.cultures.length)throw Error('Invalid collection '+item.name)
   }
   if(new Set(items.map(i=>i.id)).size!==items.length)throw Error('Duplicate collectible')
   if(packs.size>=2)packs.delete(packs.keys().next().value)
   packs.set(key,items)
  }
  return packs.get(key)
 }
 const query=new URLSearchParams(location.search)
 const preference='collection.'+League.player.id
 const requested=packKey(query.get('collection')||League.get(preference,'vn'))
 let pack=registry.has(requested)?requested:'vn',tier=0,message='',screen='',selected=null
 const art=item=>'<svg class="art" viewBox="0 0 240 240" aria-label="'+item.name+'">'+postcard(item)+'</svg>'
 const buttons=[]
 function btn(label,fn,css='',disabled=false){
  const id=buttons.push(fn)-1
  return '<button class="'+css+'" data-do="'+id+'" '+(disabled?'disabled':'')+'>'+label+'</button>'
 }
 function goto(id){location.href='?game='+encodeURIComponent(id)}
 function notice(t){message=t;const n=$('planetNotice');if(n)n.textContent=t}
 function error(e){notice(e.message||String(e))}
 function header(title){
  const {s}=World.totals()
  return '<div class="pbar"><small>STORMBORN · '+title+'</small><span class="money">◉ '+s.coins.toLocaleString()+' coins</span></div>'
 }
 function present(html,scroll=true){
  root.innerHTML=html
  const picker=$('packPick')
  if(picker)picker.onchange=()=>{
   pack=picker.value;League.put(preference,pack)
   screen==='shop'?shop():list(screen==='inventory')
  }
  if(scroll)root.scrollIntoView({block:'start'})
  notice(message)
 }
 function nav(){
  return '<nav class="pbar">'+btn('World Map',()=>goto('world'),'',!World.totals().earned.length)+
   btn('Geography puzzles',()=>{home(false);document.querySelector('.collections').scrollIntoView()})+
   btn('Boxes',()=>shop())+btn('Inventory',()=>list(true))+btn('Collections',()=>list(false))+
   btn('My World',()=>myWorld())+btn('Progress',()=>{if($('swPanel').hidden)$('swOpen').click();$('swTabs').children[1].click();$('league').scrollIntoView()})+
   btn('Settings',settings)+'</nav>'
 }
 function mount(title,make,scroll=true){
  buttons.length=0;message=''
  const top='<div class="pbar">'+btn('← Home',()=>home())+btn('Boxes',()=>shop())+btn('Inventory',()=>list(true))+btn('My World',()=>myWorld())+'</div>'
  present('<section class="pbox">'+header(title)+top+'<div id="planetNotice" role="status" class="notice"></div>'+make()+'</section>',scroll)
 }
 root.addEventListener('click',e=>{
  const b=e.target.closest('[data-do]')
  if(!b||b.disabled||e.detail>1)return
  try{buttons[Number(b.dataset.do)]()}catch(err){error(err)}
 })
 function home(scroll=true){
  buttons.length=0
  const {s,ready,earned,placed}=World.totals()
  const {placed:objects,groups}=InventoryLibrary.stats(s)
  const globe='<svg viewBox="0 0 1000 530" aria-hidden="true"><path fill="#6babc2" d="'+World.game.geometry.canada.d+'"/>'+
   Object.entries(World.game.geometry).filter(([id])=>id!=='canada').map(([id,p])=>'<path fill="'+(s.placed[id]?'#ffc971':'#67bac1')+'" stroke="#163a50" stroke-width=".8" d="'+p.d+'"/>').join('')+'</svg>'
  present('<div class="phero">'+globe+'<div>'+header('MY PLANET')+'<h2>World Builder</h2><p>'+placed.length+' / 198 countries and territories placed · '+objects+' objects</p>'+
   (earned.length?btn(ready.length?'Place countries · '+ready.length:'Explore Earth',()=>goto('world'),'main'):'<p>Finish a country puzzle to unlock Earth.</p>')+
   '<div class="pbar">'+btn('Cultural collections',()=>list(false))+
   ['arctic','antarctica'].map(id=>btn(destinations[id]+' · '+(groups[id]||0)+'/50',()=>myWorld(id))).join('')+'</div>'+
   (ProgressCloud.android?'':'<a href="/storage-lab.html" target="_blank" rel="noopener">Storage laboratory (website)</a>')+'</div></div>'+nav(),scroll)
 }
 function settings(){
  mount('SETTINGS',()=>btn(World.totals().s.preferences.hide?'Show object clusters':'Hide object clusters',()=>{
   World.change(s=>s.preferences.hide=!s.preferences.hide);settings()
  })+'<p>These settings belong to this player. Use Rankings → Players for backups and profile switching.</p>'+
  btn('Players and backups',()=>{if($('swPanel').hidden)$('swOpen').click();$('swTabs').children[2].click();$('league').scrollIntoView()})+
  '<p>Earn '+config.reward+' coins for each geography finish, including replays. Coins have no cash value. Country maps unlock Earth pieces. Finish a polar board to place its objects in My World.</p>')
 }
 function choosePack(){
  const groups=new Map()
  for(const {country,title,region} of CollectionShelves){
   if(!groups.has(region))groups.set(region,[])
   groups.get(region).push([packKey(country),title])
  }
  const choices=[...groups].sort().map(([region,rows])=>{
   const label=region.replaceAll('-',' ').replace(/\b[a-z]/g,c=>c.toUpperCase())
   return '<optgroup label="'+label+'">'+rows.sort((a,b)=>a[1].localeCompare(b[1])).map(([id,title])=>
    '<option value="'+id+'" '+(pack===id?'selected':'')+'>'+title+'</option>').join('')+'</optgroup>'
  }).join('')
  return '<label class="pack-choice">Collection <select id="packPick">'+choices+'</select></label>'+
    '<small>'+registry.size+' collections · 50 puzzles each</small>'
 }
 function shop(){
  screen='shop'
  const {s}=World.totals()
  mount('COLLECTIBLE BOXES',()=>choosePack()+'<h2>Choose a box</h2><p>Each box guarantees progress. No cash or purchases outside the game.</p><div class="pgrid">'+tiers.map((t,k)=>{
   const items=collection(pack).filter(a=>a.tier===k),n=Economy.missing(s,items).length,{draws:d,rate,chance}=Economy.odds(s,items,k)
   const contents=rate===1?d+' new pieces':d+' draws · first new, then '+(rate*100)+'% new · repeats return '+t.duplicateRefund+' coins'
   return btn('<small style="color:'+colors[k]+'">'+t.name+'</small><h3>◉ '+t.price.toLocaleString()+'</h3>'+(n?contents+' · '+n+' missing<br>Chance per missing piece '+Number((chance).toFixed(2))+'%':'Tier complete'),()=>{
    if(s.coins<t.price)return notice('Finish another geography puzzle for '+config.reward+' coins.')
    if(!confirm('Spend '+t.price+' coins for '+registry.get(pack).title+' · '+t.name+' · '+contents+'? Each missing piece has a '+(chance).toFixed(2)+'% chance.'))return
    const won=World.change(state=>Economy.buy(state,items,k,s.revision))
    tier=k;shop()
    notice('Received '+won.map(([item,i,refund])=>item.name+' #'+(i+1)+(refund==null?'':' · repeat +'+refund)).join(' · '))
   },'',!n)
  }).join('')+'</div><p>Every reward comes from gameplay. Your pieces stay in Inventory until you assemble them.</p>')
 }
 function list(owned){
  screen=owned?'inventory':'collection'
  const {s}=World.totals(),all=collection(pack),done=all.filter(i=>inventory(s,i).completed).length
  const have=all.reduce((v,i)=>v+inventory(s,i).owned.length,0),total=all.reduce((v,i)=>v+i.count,0)
  const items=all.filter(i=>i.tier===tier&&(!owned||inventory(s,i).owned.length))
  mount(owned?'PUZZLE INVENTORY':'CULTURAL COLLECTIONS',()=>choosePack()+
   '<h2>'+done+' / '+all.length+' assembled · '+Math.round(100*done/all.length)+'%</h2><progress max="'+total+'" value="'+have+'"></progress><p>'+have+' pieces owned · '+(total-have)+' missing</p><div class="pbar">'+
   tiers.map((t,k)=>btn(t.name,()=>{tier=k;list(owned)},tier===k?'chosen':'')).join('')+'</div>'+
   (items.length?'<div class="pgrid">'+items.map(item=>{
    const a=inventory(s,item)
    return btn(art(item)+'<strong>'+item.name+'</strong><small>'+item.place+'</small>'+
     (a.location?'Placed ✓':a.completed?'Ready to place':a.owned.length+'/'+item.count+' owned · '+a.fixed.length+' fitted'),()=>puzzle(item))
   }).join('')+'</div>':'<p>No pieces in this tier yet. Open a box or select another rarity.</p>'))
 }
 function story(item){
  return '<h3>'+item.name+'</h3><small>'+item.place+' · '+Economy.categories[item.category-1]+'</small><p>'+item.description+'</p><p>'+item.context+'</p><p>'+item.cultures.join(' · ')+'</p><p>Original illustration · '+item.type+'</p>'+
    item.sources.map(url=>'<a href="'+url+'" rel="noopener noreferrer" target="_blank">Source · Heritage reference ↗</a>').join('')
 }
 function puzzle(item,scroll=true){
  selected=null
  const {s}=World.totals(),slot=inventory(s,item),{rows,cols,count}=item
  const destination=item.locations[0].country
  const tile=i=>'<svg viewBox="'+[i%cols*240/cols,Math.floor(i/cols)*240/rows,240/cols,240/rows].join(' ')+'" preserveAspectRatio="none"><use href="#postcard"/></svg>'
  const indices=Array.from({length:count},(_,i)=>i)
  const missing=indices.filter(i=>!slot.owned.includes(i))
  mount(tiers[item.tier].name.toUpperCase()+' · '+item.name,()=>{
   const source='<svg width="0" height="0" style="position:absolute"><defs><g id="postcard">'+postcard(item)+'</g></defs></svg>'
   const board='<div class="board" style="grid-template-columns:repeat('+cols+',1fr);grid-template-rows:repeat('+rows+',1fr)">'+indices.map(i=>'<button data-target="'+i+'" aria-label="Position '+(i+1)+'" class="'+(slot.fixed.includes(i)?'fixed':'empty')+'">'+(slot.fixed.includes(i)?tile(i):i+1)+'</button>').join('')+'</div>'
   const tray='<div class="loose">'+slot.owned.filter(i=>!slot.fixed.includes(i)).map(i=>'<button data-tile="'+i+'" aria-label="Piece '+(i+1)+'">'+tile(i)+'</button>').join('')+'</div>'
   return source+'<div class="playarea"><div>'+board+'</div><div><strong>'+slot.fixed.length+' / '+count+' fitted · '+slot.owned.length+' owned</strong>'+
   (slot.completed?(slot.location?'<p>Placed in '+SGE.get(slot.location.country).names[slot.location.region]+' ✓</p>'+btn('View in My World',()=>myWorld(slot.location.country,slot.location.region)) :
    Economy.canPlace(s,destination)?btn('Place in '+item.place,()=>myWorld(destination,null,item),'main'):
    s.unlocked[destination]?btn('Place '+destinations[destination]+' on Earth',()=>location.href='?game=world&place='+encodeURIComponent(destination),'main'):btn('Complete '+destinations[destination]+' first',()=>goto(destination),'main')):
    '<p>Drag a piece or tap it and then its position.</p>'+tray+'<p>Missing pieces · '+(missing.map(i=>i+1).join(', ')||'None')+'</p><details><summary>Picture guide</summary>'+art(item)+'</details>')+
    '</div></div>'+story(item)
  },scroll)
  function fit(i){
   if(selected===null)return notice('Select a loose piece first.')
   if(!World.change(state=>Economy.fit(state,item,selected,i)))return notice('Try a different position.')
   puzzle(item,false)
   if($('planetNotice'))notice(World.totals().s.items[item.id].completed?'Complete! Your object has been saved.':'Piece fitted.')
  }
  for(const cell of root.querySelectorAll('[data-target]'))cell.onclick=()=>fit(+cell.dataset.target)
  for(const piece of root.querySelectorAll('[data-tile]')){
   const choose=()=>{
    selected=+piece.dataset.tile
    root.querySelectorAll('[data-tile]').forEach(p=>p.classList.toggle('chosen',p===piece))
    notice('Piece selected. Choose its position.')
   }
   piece.onclick=choose
   let ghost,start
   piece.onpointerdown=e=>{choose();start=[e.clientX,e.clientY];piece.setPointerCapture(e.pointerId)}
   piece.onpointermove=e=>{
    if(!start||Math.hypot(e.clientX-start[0],e.clientY-start[1])<6&&!ghost)return
    if(!ghost){
     ghost=piece.cloneNode(true);ghost.removeAttribute('data-tile')
     ghost.style.cssText='position:fixed;width:82px;height:82px;padding:0;pointer-events:none;opacity:.85;z-index:100'
     root.append(ghost)
    }
    ghost.style.left=e.clientX-41+'px';ghost.style.top=e.clientY-41+'px'
   }
   piece.onpointerup=e=>{
    start=null
    if(!ghost)return
    ghost.remove();ghost=null
    const cell=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-target]')
    if(cell)fit(+cell.dataset.target)
   }
   piece.onpointercancel=()=>{start=null;ghost?.remove();ghost=null}
  }
 }
 function myWorld(country=query.get('country')||World.totals().placed[0]||collection(pack)[0].locations[0].country,region=null,toPlace=null){
  const {s,earned,placed}=World.totals()
  if(!Object.hasOwn(destinations,country))country=collection(pack)[0].locations[0].country
  const g=SGE.get(country)
  const objects=collection(packKey(country)).filter(i=>s.items[i.id]?.location?.country===country)
  const inRegion=id=>objects.filter(i=>s.items[i.id].location.region===id)
  const chosen=region?inRegion(region):objects
  const counts=Object.keys(g.names).filter(id=>inRegion(id).length)
  mount('MY WORLD',()=>'<div class="pbar">'+btn('Planet Earth',()=>goto('world'),'',!earned.length)+
   btn('Choose a continent',()=>{home(false);document.querySelector('.collections').scrollIntoView()})+
   '<select id="countryPick" aria-label="Explore a country">'+Object.keys(destinations).sort((a,b)=>destinations[a].localeCompare(destinations[b])).map(id=>'<option value="'+id+'" '+(id===country?'selected':'')+'>'+destinations[id]+'</option>').join('')+'</select></div>'+
   '<h2>'+g.title+' · '+objects.length+' objects</h2><p>'+counts.length+' of '+Object.keys(g.names).length+' regions decorated · '+placed.length+' countries on Earth</p>'+
   (polarIds.includes(country)?'<p>'+(Economy.canPlace(s,country)?'Polar collection unlocked.':'Finish this polar puzzle to place its objects.')+'</p>':'')+
   (toPlace?'<p>Choose the region for '+toPlace.name+' · '+toPlace.place+'.</p>':
    '<div class="pbar">'+btn('Visit geography puzzle',()=>goto(country))+btn('View collection',()=>{pack=packKey(country);League.put(preference,pack);list(false)})+(s.unlocked[country]&&!s.placed[country]?btn('Place country',()=>location.href='?game=world&place='+encodeURIComponent(country)):'')+'</div>')+
   '<div class="playarea"><div><svg class="regionMap" viewBox="0 0 1000 635" aria-label="Regional object map" id="regionalMap">'+
   Object.keys(g.names).map(id=>'<path tabindex="0" role="button" aria-label="'+g.names[id]+'" data-region="'+id+'" fill="'+(id===region?'#eba951':inRegion(id).length?'#208b86':'#214761')+'" fill-rule="evenodd" d="'+g.geometry[id].d+'"/>').join('')+
   (s.preferences.hide?'':counts.map(id=>{
    const [x,y]=g.geometry[id].c
    return '<g data-region="'+id+'" transform="translate('+x+' '+y+')"><circle r="14" fill="#ffc663"/><text text-anchor="middle" y="6" fill="#102b40">'+inRegion(id).length+'</text></g>'
   }).join(''))+'</svg></div><div><div class="pbar">'+btn('−',()=>zoomRegion(1.5))+btn('+',()=>zoomRegion(.65))+btn('Full map',()=>show([0,0,1000,635]))+'</div>'+
   '<select aria-label="Choose a region" id="regionPick"><option value="">Choose a region</option>'+Object.entries(g.names).map(([id,name])=>'<option value="'+id+'" '+(id===region?'selected':'')+'>'+name+'</option>').join('')+'</select>'+
   (toPlace?btn('Confirm placement',()=>choose($('regionPick').value),'main'):'<h3>'+(g.names[region]||'All placed objects')+'</h3><div class="placed">'+chosen.map(i=>btn(art(i)+i.name,()=>puzzle(i))).join('')+'</div>'+
   (region?btn('All regions',()=>myWorld(country)):'')+(!chosen.length?'<p>Assemble a collectible in Inventory to bring it here.</p>':''))+'</div></div>')
  $('countryPick').disabled=!!toPlace
  $('countryPick').onchange=e=>myWorld(e.target.value)
  function choose(id){
   if(!id)return
   if(!toPlace)return myWorld(country,id)
   if(!toPlace.locations.some(l=>l.country===country&&l.region===id))return notice('That region doesn’t match. Find '+toPlace.place+' in '+toPlace.locations.map(l=>SGE.get(l.country).names[l.region]).join(' or ')+'.')
   if(!confirm('Permanently place '+toPlace.name+' in '+g.names[id]+'?'))return
   World.change(state=>Economy.place(state,toPlace,country,id));myWorld(country,id)
   notice(toPlace.name+' is now part of your world.')
  }
  if(!toPlace)$('regionPick').onchange=e=>choose(e.target.value)
  const svg=$('regionalMap'),touches=new Map()
  let box=[0,0,1000,635],moved=false
  function show(v){
   const w=Math.max(50,Math.min(1000,v[2])),h=.635*w
   box=[Math.max(0,Math.min(1000-w,v[0])),Math.max(0,Math.min(635-h,v[1])),w,h]
   svg.setAttribute('viewBox',box.join(' '))
  }
  function zoomRegion(factor){
   const w=Math.max(50,Math.min(1000,box[2]*factor))
   show([box[0]+(box[2]-w)/2,box[1]+(box[3]-w*.635)/2,w])
  }
  svg.onwheel=e=>{e.preventDefault();zoomRegion(e.deltaY>0?1.25:.8)}
  svg.onpointerdown=e=>{
   if(!touches.size)moved=false
   touches.set(e.pointerId,[e.clientX,e.clientY])
   svg.setPointerCapture(e.pointerId)
  }
  svg.onpointermove=e=>{
   const old=touches.get(e.pointerId)
   if(!old)return
   const dx=e.clientX-old[0],dy=e.clientY-old[1]
   if(!moved&&Math.hypot(dx,dy)<5)return
   moved=true
   const other=[...touches.values()].find(x=>x!==old)
   if(other)zoomRegion(Math.hypot(other[0]-old[0],other[1]-old[1])/Math.max(1,Math.hypot(other[0]-e.clientX,other[1]-e.clientY)))
   else{const k=svg.getScreenCTM().a;show([box[0]-dx/k,box[1]-dy/k,box[2]])}
   touches.set(e.pointerId,[e.clientX,e.clientY])
  }
  svg.onpointerup=e=>{touches.delete(e.pointerId);if(!moved)choose(document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-region]')?.dataset.region)}
  svg.onpointercancel=e=>touches.delete(e.pointerId)
  svg.onkeydown=e=>{if(e.key==='Enter')choose(e.target.dataset.region)}
 }
 window.addEventListener('pageshow',e=>{if(e.persisted)home(false)})
 $('library').addEventListener('click',()=>{if(game.id==='usa')home(false)})
 if(!gameScreen.hidden)return
 if(query.get('planet')==='my')myWorld()
 else if(query.get('planet')==='collections')list(false)
 else if(query.get('planet')==='inventory')list(true)
 else home(false)
})()
