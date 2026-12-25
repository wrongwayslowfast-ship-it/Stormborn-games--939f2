;(()=>{

 const root=$('planet')
 const localizedConfirm=message=>window.confirm(window.StormbornTranslate?.(message)||message)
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
   btn('Tutorial',tutorial)+btn('Settings',settings)+'</nav>'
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
  const globe='<div><div class="earth-stage"><canvas id="earthGlobe" width="640" height="640" aria-label="Rotatable Earth" tabindex="0" style="width:100%;height:auto;display:block;touch-action:none"></canvas><button id="pole-arctic" class="pole-target" type="button" hidden>North Pole</button><button id="pole-antarctica" class="pole-target" type="button" hidden>South Pole</button></div><div class="pbar"><button id="earthWest" aria-label="Rotate west">←</button><button id="earthEast" aria-label="Rotate east">→</button><button id="earthNorth" aria-label="Rotate north">↑</button><button id="earthSouth" aria-label="Rotate south">↓</button><button id="earthIn" aria-label="Zoom in">+</button><button id="earthOut" aria-label="Zoom out">−</button></div><p id="polarStatus" role="status">Select a polar region.</p></div>'

  present('<div class="phero">'+globe+'<div>'+header('MY PLANET')+'<h2>World Builder</h2><p>'+placed.length+' / '+Object.keys(World.game.geometry).length+' countries and territories placed · '+objects+' objects</p>'+
   (earned.length?btn(ready.length?'Place countries · '+ready.length:'Explore Earth',()=>goto('world'),'main'):'<p>Finish a country puzzle to unlock Earth.</p>')+
   '<div class="pbar">'+btn('Cultural collections',()=>list(false))+
   ['arctic','antarctica'].map(id=>btn(destinations[id]+' · '+(groups[id]||0)+'/50',()=>myWorld(id))).join('')+'</div>'+
   '<section class="polar-panel"><h3>Polar regions</h3><div class="pbar">'+
   ['arctic','antarctica'].map(id=>'<button type="button" id="polarPiece-'+id+'" aria-pressed="false"><strong>'+SGE.get(id).title+'</strong><small></small></button>').join('')+
   '</div></section>'+
   (ProgressCloud.android?'':'<a href="/storage-lab.html" target="_blank" rel="noopener">Storage laboratory (website)</a>')+'</div></div>'+nav(),scroll)
  mountEarth(s,groups,query.get('polar'))
 }
 function mountEarth(state,groups,requestedPolar){
  const canvas=$('earthGlobe'),ctx=canvas.getContext('2d'),rad=Math.PI/180
  let lon=0,lat=15,zoom=1,frame=0,selectedPolar=null
  const polarIds=['arctic','antarctica']
  const statusNode=$('polarStatus')
  const poleVectors={arctic:[0,0,1],antarctica:[0,0,-1]}
  const poleButtons=Object.fromEntries(polarIds.map(id=>[id,$('pole-'+id)]))
  const pieceButtons=Object.fromEntries(polarIds.map(id=>[id,$('polarPiece-'+id)]))
  function updatePieces(){
   for(const id of polarIds){
    const status=World.polarStatus(state,id),button=pieceButtons[id]
    button.setAttribute('aria-pressed',String(selectedPolar===id))
    button.classList.toggle('chosen',selectedPolar===id)
    button.querySelector('small').textContent=status==='placed'?'Region placed':status==='ready'?'Ready to place':'Finish the polar puzzle first.'
    poleButtons[id].classList.toggle('placed',status==='placed')
   }
  }
  function selectPolar(id){
   const status=World.polarStatus(state,id)
   if(status==='locked'){goto(id);return}
   if(status==='placed'){statusNode.textContent='Region placed';return}
   selectedPolar=id;statusNode.textContent='Rotate Earth and tap the correct pole.'
   updatePieces();refresh();canvas.parentElement.scrollIntoView({block:'start'})
  }
  function placePolar(id){
   if(!selectedPolar){statusNode.textContent='Select a polar region.';return}
   if(id!==selectedPolar){statusNode.textContent='Try the other pole.';return}
   try{
    if(!World.placePolar(id)){statusNode.textContent='Finish the polar puzzle first.';return}
    state=World.totals().s;selectedPolar=null
    statusNode.textContent='Region placed';updatePieces();refresh()
   }catch{statusNode.textContent='Could not save. Check available storage and try again.'}
  }
  for(const id of polarIds){
   pieceButtons[id].onclick=()=>selectPolar(id)
   poleButtons[id].onclick=()=>placePolar(id)
  }
  updatePieces()
  if(polarIds.includes(requestedPolar)&&World.polarStatus(state,requestedPolar)==='ready'){
   selectedPolar=requestedPolar;statusNode.textContent='Rotate Earth and tap the correct pole.';updatePieces()
  }
  const points=new Map(),pointers=new Map()
  const vector=(x,y)=>{const a=((x-14)/2.7-180)*rad,b=(85-(y-19)/3)*rad;return [Math.cos(b)*Math.cos(a),Math.cos(b)*Math.sin(a),Math.sin(b)]}
  function rings(d){return d.split('M').filter(Boolean).map(r=>Array.from(r.matchAll(/(-?[\d.]+),(-?[\d.]+)/g),m=>vector(+m[1],+m[2]))).filter(r=>r.length>2)}
  const shapes=Object.entries(World.game.geometry).map(([id,p])=>({id,rings:rings(p.d),center:vector(...p.c)}))
  const land=JSON.parse(document.getElementById('atlas-data').textContent).land
  shapes.unshift({id:'',rings:rings(land)})
  // Natural Earth 1:110m simplified Antarctic coastline; triangulate toward the pole to preserve the cap at the horizon.
  const ice=[[-179.1,-84.1],[-143.1,-85],[-153.6,-83.7],[-152.9,-82],[-156.8,-81.1],[-146.4,-80.3],[-155.3,-79.1],[-158.4,-76.9],[-151.3,-77.4],[-146.1,-76.5],[-146.2,-75.4],[-135.2,-74.3],[-121.1,-74.5],[-113.9,-73.7],[-107.6,-75.2],[-100.1,-74.9],[-103.7,-72.6],[-74.9,-73.9],[-67.4,-72.5],[-68.5,-69.7],[-67.7,-67.3],[-63.6,-64.9],[-57.8,-63.3],[-62,-64.8],[-62.1,-66.2],[-65.7,-68],[-61.8,-70.7],[-60.8,-73.7],[-70.6,-76.6],[-77.2,-76.7],[-73.7,-77.9],[-78,-79.2],[-58.2,-83.2],[-28.5,-80.3],[-29.7,-79.3],[-35.6,-79.5],[-35.8,-78.3],[-17.5,-75.1],[-15.7,-74.5],[-16.5,-73.9],[-15.4,-73.1],[-6.9,-70.9],[-0.2,-71.6],[7.7,-69.9],[10.8,-70.8],[13.4,-70],[27.1,-70.5],[33.9,-68.5],[38.6,-69.8],[54.5,-65.8],[61.4,-68],[68.9,-67.9],[69.7,-69.2],[67.8,-70.3],[69.1,-70.7],[67.9,-71.9],[69.9,-72.3],[73.9,-69.9],[88,-66.2],[95.8,-67.4],[99.7,-67.2],[102.8,-65.6],[106.2,-66.9],[113.6,-65.9],[119.8,-67.3],[134.8,-66.2],[135.1,-65.3],[137.5,-67],[145.5,-66.9],[148.8,-68.4],[171.2,-71.7],[163.6,-76.2],[164.7,-78.2],[167,-78.8],[161.8,-79.2],[159.8,-80.9],[169.4,-83.8],[180,-84.7]].map(([a,b])=>vector(14+(180+a)*2.7,19+(85-b)*3))
  const south=poleVectors.antarctica
  shapes.push({id:'antarctica',rings:ice.map((v,i)=>[south,v,ice[(i+1)%ice.length]]),center:south,ice:true})
  function draw(){
   frame=0
   const a=lon*rad,b=lat*rad,R=302*zoom,C=320
   const project=v=>[v[1]*Math.cos(a)-v[0]*Math.sin(a),v[2]*Math.cos(b)-(v[0]*Math.cos(a)+v[1]*Math.sin(a))*Math.sin(b),(v[0]*Math.cos(a)+v[1]*Math.sin(a))*Math.cos(b)+v[2]*Math.sin(b)]
   const xy=p=>[C+R*p[0],C-R*p[1]]
   ctx.clearRect(0,0,640,640);ctx.save();ctx.beginPath();ctx.arc(C,C,R,0,Math.PI*2);ctx.clip()
   ctx.fillStyle='#163d61';ctx.fillRect(0,0,640,640)
   function outline(ring){
    const p=ring.map(project),out=[]
    for(let i=0;i<p.length;i++){const u=p[i],v=p[(i+1)%p.length];if(u[2]>=0)out.push(u);if((u[2]>=0)!==(v[2]>=0)){const t=u[2]/(u[2]-v[2]),x=u[0]+t*(v[0]-u[0]),y=u[1]+t*(v[1]-u[1]),n=Math.hypot(x,y)||1;out.push([x/n,y/n,0])}}
    if(out.length<3)return
    ctx.moveTo(...xy(out[0]))
    for(let i=1;i<out.length;i++)ctx.lineTo(...xy(out[i]))
    ctx.closePath()
   }
   for(const shape of shapes){ctx.fillStyle=shape.ice?(World.polarStatus(state,'antarctica')==='placed'?'#ffc971':'#e4f2f5'):state.placed[shape.id]?'#ffc971':shape.id?'#67bac1':'#657b89';if(shape.ice){for(const ring of shape.rings){ctx.beginPath();outline(ring);ctx.fill()}continue}ctx.beginPath();for(const ring of shape.rings)outline(ring);ctx.fill('evenodd');ctx.strokeStyle='#163a50';ctx.lineWidth=.65;ctx.stroke()}
   if(World.polarStatus(state,'arctic')==='placed'){
    const ring=[],b=66.56*rad
    for(let i=0;i<360;i+=4){const a=i*rad;ring.push([Math.cos(b)*Math.cos(a),Math.cos(b)*Math.sin(a),Math.sin(b)])}
    ctx.fillStyle='rgba(255,201,113,.32)'
    for(let i=0;i<ring.length;i++){ctx.beginPath();outline([poleVectors.arctic,ring[i],ring[(i+1)%ring.length]]);ctx.fill()}
   }
   // Polar circles are geographic guides, not invented country boundaries.
   for(const pole of [-66.56,66.56]){ctx.beginPath();let pen=false;for(let i=0;i<=360;i+=2){const a=i*rad,b=pole*rad,p=project([Math.cos(b)*Math.cos(a),Math.cos(b)*Math.sin(a),Math.sin(b)]);if(p[2]<0){pen=false;continue}const q=xy(p);if(pen)ctx.lineTo(...q);else ctx.moveTo(...q);pen=true}ctx.strokeStyle='#d5eef5';ctx.setLineDash([4,5]);ctx.stroke();ctx.setLineDash([])}
   points.clear()
   if(!state.preferences.hide)for(const shape of shapes){if(!shape.center||!groups[shape.id])continue;const p=project(shape.center);if(p[2]<0)continue;const [x,y]=xy(p);ctx.beginPath();ctx.arc(x,y,10,0,Math.PI*2);ctx.fillStyle='#ffc25b';ctx.fill();ctx.fillStyle='#132c36';ctx.font='12px sans-serif';ctx.textAlign='center';ctx.fillText(groups[shape.id],x,y+4);points.set(shape.id,[x,y])}
   const shade=ctx.createRadialGradient(C-R*.32,C-R*.36,R*.12,C,C,R);shade.addColorStop(0,'rgba(255,255,255,.12)');shade.addColorStop(.65,'rgba(0,0,0,0)');shade.addColorStop(1,'rgba(0,12,30,.38)');ctx.fillStyle=shade;ctx.fillRect(0,0,640,640)
   ctx.restore()
   // The two targets follow the projected poles, disappear on the far side
   // and are never placed by a pan or pinch on the canvas. Keyboard users
   // can focus either visible target button.
   for(const id of polarIds){
    const projected=project(poleVectors[id]),[x,y]=xy(projected),button=poleButtons[id]
    button.hidden=projected[2]<=0.025||x<20||x>620||y<20||y>620
    button.style.left=(x/640*100)+'%'
    button.style.top=(y/640*100)+'%'
    button.classList.toggle('chosen',selectedPolar===id)
   }
  }
  function refresh(){if(!frame)frame=requestAnimationFrame(draw)}
  function move(dx,dy){lon=(lon+dx)%360;lat=Math.max(-90,Math.min(90,lat+dy));refresh()}
  function scale(f){zoom=Math.max(.8,Math.min(4,zoom*f));refresh()}
  for(const [id,fn] of [['earthWest',()=>move(-20,0)],['earthEast',()=>move(20,0)],['earthNorth',()=>move(0,20)],['earthSouth',()=>move(0,-20)],['earthIn',()=>scale(1.2)],['earthOut',()=>scale(1/1.2)]])$(id).onclick=fn
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);pointers.set(e.pointerId,[e.clientX,e.clientY])}
  canvas.onpointermove=e=>{if(!pointers.has(e.pointerId))return;const old=pointers.get(e.pointerId),next=[e.clientX,e.clientY],other=[...pointers.entries()].find(([id])=>id!==e.pointerId)?.[1];pointers.set(e.pointerId,next);if(other){const d=Math.hypot(old[0]-other[0],old[1]-other[1]);if(d>5)scale(Math.hypot(next[0]-other[0],next[1]-other[1])/d)}else move((old[0]-next[0])*180/canvas.clientWidth/zoom,(next[1]-old[1])*180/canvas.clientWidth/zoom)}
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=e=>pointers.delete(e.pointerId)
  canvas.onwheel=e=>{e.preventDefault();scale(Math.exp(-e.deltaY*.001)) }
  canvas.addEventListener('keydown',e=>{const f={ArrowLeft:()=>move(-15,0),ArrowRight:()=>move(15,0),ArrowUp:()=>move(0,15),ArrowDown:()=>move(0,-15),'+':()=>scale(1.2),'-':()=>scale(1/1.2)}[e.key];if(f){e.preventDefault();f()}})
  draw()
 }
 // A self-contained practice board. No wallet, rankings, timer, persistence
 // or network calls: replaying or quitting cannot affect real puzzle progress.
 function tutorial(){
  buttons.length=0
  let selected=null,fitted=new Set(),drag=null
  const paths=['M15 15L78 10 87 48 65 85 20 75 8 48Z','M20 8L66 20 94 50 70 88 35 90 14 61Z']
  const icon=(i,filled)=>'<svg viewBox="0 0 100 100" aria-hidden="true"><path d="'+paths[i]+'" fill="'+(filled?['#83edd2','#ffd17a'][i]:'none')+'" stroke="'+(filled?'#113b4c':'#80aabc')+'" stroke-width="3" stroke-linejoin="round"/></svg>'
  present('<section class="pbox worlds-tutorial"><h2>Tutorial</h2><p>Practice only — no coins or scores.</p>'+
   '<p>Drag a piece to the map, or tap a piece and then tap its location.</p>'+
   '<div class="tutorial-map" aria-label="Practice map">'+[1,0].map(i=>'<button data-tutorial-target="'+i+'" aria-label="Position '+(i+1)+'">'+icon(i,false)+'</button>').join('')+'</div>'+
   '<div class="tutorial-tray">'+[0,1].map(i=>'<button data-tutorial-piece="'+i+'" aria-pressed="false" aria-label="Piece '+(i+1)+'">'+icon(i,true)+'</button>').join('')+'</div>'+
   '<p id="tutorialStatus" role="status">Choose a piece</p><div class="pbar">'+
   btn('Replay tutorial',tutorial)+btn('Exit tutorial',()=>home(), 'main')+'</div></section>')
  const status=$('tutorialStatus')
  const loose=[...root.querySelectorAll('[data-tutorial-piece]')]
  const targets=[...root.querySelectorAll('[data-tutorial-target]')]
  function choose(i){
   if(fitted.has(i))return
   selected=i
   for(const b of loose){const on=+b.dataset.tutorialPiece===i;b.classList.toggle('chosen',on);b.setAttribute('aria-pressed',String(on))}
   status.textContent='Piece selected. Choose its position.'
  }
  function fit(i){
   if(fitted.has(i))return
   if(selected===null){status.textContent='Choose a piece first.';return}
   if(i!==selected){status.textContent='Try a different position.';return}
   fitted.add(i);selected=null
   const piece=loose.find(b=>+b.dataset.tutorialPiece===i)
   piece.disabled=true;piece.classList.remove('chosen');piece.setAttribute('aria-pressed','false')
   const target=targets.find(b=>+b.dataset.tutorialTarget===i)
   target.innerHTML=icon(i,true);target.disabled=true
   status.textContent=fitted.size===2?'Practice complete!':'Piece fitted.'
  }
  for(const target of targets)target.onclick=()=>fit(+target.dataset.tutorialTarget)
  for(const piece of loose){
   const i=+piece.dataset.tutorialPiece
   piece.onclick=()=>choose(i)
   piece.onpointerdown=e=>{if(e.button!==0)return;choose(i);drag={id:e.pointerId,x:e.clientX,y:e.clientY,ghost:null};piece.setPointerCapture(e.pointerId)}
   piece.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return
    if(!drag.ghost&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<6)return
    if(!drag.ghost){drag.ghost=piece.cloneNode(true);drag.ghost.removeAttribute('data-tutorial-piece');drag.ghost.style.cssText='position:fixed;z-index:99;width:72px;height:72px;padding:0;pointer-events:none;opacity:.85';root.append(drag.ghost)}
    drag.ghost.style.left=e.clientX-36+'px';drag.ghost.style.top=e.clientY-36+'px'
   }
   piece.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return
    const moved=!!drag.ghost;drag.ghost?.remove();drag=null
    if(moved){const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-tutorial-target]');if(target)fit(+target.dataset.tutorialTarget)}
   }
   piece.onpointercancel=()=>{drag?.ghost?.remove();drag=null}
  }
 }
 function settings(){
  mount('SETTINGS',()=>btn(World.totals().s.preferences.hide?'Show object clusters':'Hide object clusters',()=>{
   World.change(s=>s.preferences.hide=!s.preferences.hide);settings()
  })+'<p>These settings belong to this player. Use Rankings → Players for backups and profile switching.</p>'+
  btn('Tutorial',tutorial)+btn('Players and backups',()=>{if($('swPanel').hidden)$('swOpen').click();$('swTabs').children[2].click();$('league').scrollIntoView()})+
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
    if(!localizedConfirm('Spend '+t.price+' coins for '+registry.get(pack).title+' · '+t.name+' · '+contents+'? Each missing piece has a '+(chance).toFixed(2)+'% chance.'))return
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
  return '<h3 data-no-translate>'+item.name+'</h3><small data-heritage-copy>'+item.place+' · '+Economy.categories[item.category-1]+'</small><p data-heritage-copy>'+item.description+'</p><p data-heritage-copy>'+item.context+'</p><p data-heritage-copy>'+item.cultures.join(' · ')+'</p><p data-heritage-copy>Original illustration · '+item.type+'</p>'+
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
  if(!Object.hasOwn(destinations,country)){
   if(World.game.geometry[country]){
    const g=SGE.get(country)
    mount('MY WORLD',()=>'<h2>'+g.title+'</h2><p>Geography puzzle available. No cultural collection is available for this territory yet.</p><div class="pbar">'+btn('Visit geography puzzle',()=>goto(country))+(s.unlocked[country]&&!s.placed[country]?btn('Place country',()=>location.href='?game=world&place='+encodeURIComponent(country)):'')+btn('Planet Earth',()=>goto('world'),'',!earned.length)+'</div>')
    return
   }
   country=collection(pack)[0].locations[0].country
  }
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
   if(!localizedConfirm('Permanently place '+toPlace.name+' in '+g.names[id]+'?'))return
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
 else if(query.get('planet')==='tutorial')tutorial()
 else home(false)
})()
