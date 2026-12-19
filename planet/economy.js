// Amounts are balancing defaults. Coins have no monetary value.
const Economy=(()=>{
 const tiers=['Common','Uncommon','Rare','Epic','Legendary'].map((name,i)=>({
  name, price:[20,100,500,1000,2500][i],rows:[2,2,3,4,5][i],cols:[2,4,4,4,5][i],
  count:[4,8,12,16,25][i],draws:[2,4,6,8,13][i],duplicateRefund:0
 }))
 const config={reward:250,tiers,duplicatePolicy:'redraw',newPieceRate:1}
 const categories='Agriculture|Farming equipment|Farm animals|Wildlife|Aquatic life|Vegetation|Natural landscapes|Waterways|Traditional housing|Modern architecture|Historical architecture|Religious architecture|Monuments|Traditional clothing|Musical instruments|Performing arts|Food|Beverages|Handicrafts|Historical artifacts|Road transportation|Railway transportation|Water transportation|Air transportation|Space exploration|Infrastructure|Energy production|Manufacturing|Mining and natural resources|Commercial buildings|Public services|Science and technology|Sports|Festivals|National symbols|Historical figures|Mythology and folklore|Prehistoric life|Archaeological sites|Environmental conservation'.split('|')
 const empty=()=>({version:1,revision:0,coins:0,earned:{},unlocked:{},placed:{},items:{},preferences:{}})
 const check=(ok,message)=>{if(!ok)throw Error(message)}
 function validate(s){
  check(s?.version===1&&Number.isSafeInteger(s.coins)&&s.coins>=0&&Number.isSafeInteger(s.revision),'Invalid world save')
  for(const k of ['earned','unlocked','placed','items','preferences'])check(s[k]&&typeof s[k]==='object'&&!Array.isArray(s[k]),'Missing world data')
  for(const [id,r] of Object.entries(s.placed))check(s.unlocked[id]&&r.id===id&&r.world===true&&Array.isArray(r.misses),'Invalid world placement')
  for(const [id,item] of Object.entries(s.items)){
   check(/^\d+$/.test(id)&&Array.isArray(item.owned)&&Array.isArray(item.fixed)&&tiers.some(t=>t.count===item.count),'Invalid inventory')
   for(const list of [item.owned,item.fixed])check(new Set(list).size===list.length&&list.every(i=>Number.isInteger(i)&&i>=0&&i<item.count),'Invalid piece')
   check(item.fixed.every(i=>item.owned.includes(i))&&(!item.location||item.fixed.length===item.count),'Unassembled object')
  }
  return s
 }
 function earn(s,id,attempt,country){
  check(typeof attempt==='string'&&attempt.length>0,'Missing completion ID')
  if(Object.hasOwn(s.earned,attempt))return false
  s.earned[attempt]=id
  s.coins+=config.reward
  if(country)s.unlocked[id]=true
  return true
 }
 function inventory(s,item){
  return s.items[item.id]||{count:item.count,owned:[],fixed:[],version:item.version}
 }
 function missing(s,items){
  return items.flatMap(item=>{
   const owned=inventory(s,item).owned
   return Array.from({length:item.count},(_,i)=>i).filter(i=>!owned.includes(i)).map(i=>[item,i])
  })
 }
 function odds(s,items,tier){
  const t=tiers[tier],n=missing(s,items).length,draws=Math.min(n,t.draws)
  const rate=config.duplicatePolicy==='convert'&&items.some(i=>inventory(s,i).owned.length)?config.newPieceRate:1
  check(rate>=0&&rate<=1&&t.duplicateRefund>=0&&Number.isSafeInteger(t.duplicateRefund)&&t.duplicateRefund*t.draws<t.price,'Invalid box settings')
  return {draws,rate,chance:n?100*(1+(draws-1)*rate)/n:0}
 }
 function buy(s,items,tier,revision,random=Math.random){
  const t=tiers[tier]
  check(s.revision===revision,'Inventory changed. Review this purchase again.')
  check(t&&items.every(a=>a.tier===tier&&a.collection===items[0].collection),'Wrong box')
  const pool=missing(s,items),won=[]
  check(pool.length,'Every piece is already owned.')
  check(s.coins>=t.price,'Complete more geography puzzles to earn coins.')
  const {rate,draws}=odds(s,items,tier)
  const owned=items.flatMap(item=>inventory(s,item).owned.map(i=>[item,i]))
  // First draw always advances the collection, even with conversion enabled.
  for(let d=0;d<draws;d++){
   if(d&&rate<1&&random()>=rate){
    won.push([...owned[Math.floor(random()*owned.length)],t.duplicateRefund])
    s.coins+=t.duplicateRefund
    continue
   }
   const [item,i]=pool.splice(Math.floor(random()*pool.length),1)[0]
   const slot=inventory(s,item)
   check(!slot.owned.includes(i),'Duplicate piece')
   slot.owned.push(i);s.items[item.id]=slot;won.push([item,i])
  }
  s.coins-=t.price
  s.revision++
  return won
 }
 function fit(s,item,i,target){
  const slot=inventory(s,item)
  if(i!==target||!slot.owned.includes(i)||slot.fixed.includes(i))return false
  slot.fixed.push(i)
  if(slot.fixed.length===item.count)slot.completed=Date.now()
  return true
 }
 function canPlace(s,country){
  if(country==='arctic'||country==='antarctica')return Object.values(s.earned).includes(country)
  return !!s.placed[country]
 }
 function place(s,item,country,region){
  const slot=inventory(s,item)
  check(slot.fixed.length===item.count&&slot.completed&&!slot.location,'Finish the puzzle first or visit its existing location.')
  check(canPlace(s,country)&&item.locations.some(l=>l.country===country&&l.region===region),'Choose a matching region after placing its country or completing its polar puzzle.')
  slot.location={country,region,at:Date.now()}
 }
 return {config,categories,empty,validate,earn,inventory,missing,odds,buy,fit,place,canPlace}
})()
if(typeof module!=='undefined')module.exports=Economy
