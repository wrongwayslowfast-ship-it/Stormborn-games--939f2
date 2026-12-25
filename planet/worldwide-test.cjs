const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const {createHash}=require('node:crypto')
const Economy=require('./economy.js')
const maps=new Map()
const html=fs.readFileSync('index.html','utf8')
for(const match of html.matchAll(/SGE\.register\((\{"id":.*?\})\);/g)){
 const map=JSON.parse(match[1]);maps.set(map.id,map)
}
const usaAt=html.indexOf("root.SGE.register({id:'usa'")
vm.runInNewContext(html.slice(html.lastIndexOf('<script>',usaAt)+8,html.indexOf('</script>',usaAt)),{SGE:{register:m=>maps.set(m.id,m)}})
for(const map of require('./territory-puzzles.json'))maps.set(map.id,map)
const supplemental='const STORMBORN_TERRITORY_COLLECTIONS='+JSON.stringify(require('./territory-collectibles.json'))+';\n'
const compiled=supplemental+['global-collections','vietnam','usa','field-data','field','field-art','art'].map(n=>fs.readFileSync('planet/'+n+'.js','utf8')).join('\n')
const {slots,art,pack}=vm.runInNewContext(compiled+`
;({slots:CollectionShelves,art:postcard,pack(m){
 const names=SGE.get(m.country).names
 if(m.country==='usa')return USHeritagePack(names)
 if(m.country==='vietnam')return VietnamPack()
 if(['canada','mexico'].includes(m.country))return GlobalHeritagePack(m.country,names)
 return Economy.config.tiers.flatMap((t,n)=>FieldGuide.page(m,n,names))
}})`,{Economy,SGE:maps})
const keys=new Set(),images=new Set(),refs=new Set()
let tiles=0
const hash=str=>createHash('sha256').update(str).digest('hex')
for(const meta of slots){
 const {country}=meta,all=pack(meta),s=Economy.empty()
 s.coins=82400
 if(meta.polar){
  assert(!Economy.canPlace(s,country))
  s.earned.run=country
 }else s.unlocked[country]=true;if(!meta.polar)s.placed[country]={id:country,world:true,misses:[]}
 assert.equal(new Set(all.map(a=>a.name)).size,50,country)
 for(const [k,t] of Economy.config.tiers.entries()){
  const tier=all.filter(a=>a.tier===k)
  assert.equal(tier.length,10)
  for(let n=0;n<20;n++)Economy.buy(s,tier,k,s.revision,()=>.4)
  assert.equal(Economy.missing(s,tier).length,0)
  assert.throws(()=>Economy.buy(s,tier,k,s.revision))
  for(const item of tier){
   const {id,name,count,locations}=item
   assert.ok(id>=meta.first&&id<meta.first+50&&!keys.has(id),name)
   keys.add(id)
   if(item.ref){assert(!refs.has(item.ref));refs.add(item.ref)}
   assert(count===t.count&&item.cols*item.rows===count&&item.description&&item.context&&item.sources.length)
   assert(Economy.categories[item.category-1]&&item.cultures.length)
   const {region}=locations[0]
   assert(locations[0].country===country&&maps.get(country).names[region],country+' '+name)
   const svg=art(item)
   assert(!/undefined|NaN|Infinity|<script/.test(svg),name)
   assert(!images.has(hash(svg)),'Duplicate art '+name)
   images.add(hash(svg))
   assert(!Economy.fit(s,item,1,0))
   for(let i=0;i<count;i++){assert(Economy.fit(s,item,i,i));tiles++}
   assert.throws(()=>Economy.place(s,item,country,'invalid'))
   Economy.place(s,item,country,region)
   assert.throws(()=>Economy.place(s,item,country,region))
  }
 }
 assert.equal(s.coins,0)
 assert.equal(Object.values(Economy.validate(JSON.parse(JSON.stringify(s))).items).filter(a=>a.location).length,50)
}
assert.equal(tiles,155350)
assert.equal(keys.size,11950)
console.log('PASS',slots.length,'packs,',images.size,'distinct SVGs,',refs.size,'distinct GeoNames IDs,',tiles,'tiles earned through boxes, fitted, placed and round-tripped in the engine')
