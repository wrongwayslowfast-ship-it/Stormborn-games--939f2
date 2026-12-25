const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const crypto=require('node:crypto'),a=require('../planet/atlas.json'),m=require('../planet/geography-coverage.json')
const catalog=require('./catalog.json'),newPacks=require('../planet/territory-collectibles.json')
const territoryPuzzles=require('../planet/territory-puzzles.json')
const ids=new Set(Object.keys(a.geometry)),maps=new Map(catalog.map(x=>[x.id,x]))
assert.equal(ids.size,237);assert.equal(catalog.length,246);assert.equal(a.land,'')
assert.equal(m.countryUnits.length,242);assert.equal(m.constituentUnits.length,34)
assert.equal(m.countryUnits.filter(x=>x.kind==='independent').length,237)
assert.equal(m.countryUnits.filter(x=>x.kind==='parent').length,4)
assert.equal(m.countryUnits.filter(x=>x.kind==='polar').length,1)
assert.deepEqual([...ids].sort(),catalog.filter(x=>!x.board).map(x=>x.id).sort())
for(const r of [...m.countryUnits,...m.constituentUnits]){
 assert(maps.has(r.puzzleId),r.name)
 if(r.placementId)assert(ids.has(r.placementId),r.name)
 else assert.equal(r.puzzleId,'antarctica')
}
const owners=new Map()
for(const [id,g] of Object.entries(a.geometry))for(const ring of g.d.match(/M[^M]+Z/g)||[]){
 const old=owners.get(ring)
 assert(!old||old===id,'Duplicate displayed geometry ownership '+id+' / '+old)
 owners.set(ring,id)
}
assert.equal(territoryPuzzles.length,39)
assert.equal(newPacks.shelves.length,39)
assert.equal(newPacks.totalCollectibles,11950)
assert.equal(new Set(newPacks.shelves.flatMap(s=>Array.from({length:s.count},(_,i)=>s.first+i))).size,1950)
assert(ids.has('aland-islands'))
assert(m.countryUnits.find(x=>x.sourceCode==='ALD').placementId==='aland-islands')
console.log('PASS exact 242 source units / 34 constituent routes, all registration owners, no neutral or duplicate displayed rings, all 39 new shelves')
const baseline=process.argv[2]
if(baseline){
 const oldAtlas=JSON.parse(fs.readFileSync(path.join(baseline,'planet/atlas.json')))
 const oldCatalog=JSON.parse(fs.readFileSync(path.join(baseline,'rankings/catalog.json')))
 assert.equal(Object.keys(oldAtlas.geometry).length,199)
 for(const [id,row] of Object.entries(oldAtlas.geometry))assert.equal(JSON.stringify(a.geometry[id]),JSON.stringify(row),id+' old atlas geometry changed')
 for(const row of oldCatalog)assert.equal(JSON.stringify(maps.get(row.id)),JSON.stringify(row),row.id+' old ranking record changed')
 function readPack(root,supplemental){
  const read=name=>fs.readFileSync(path.join(root,'planet',name+'.js'),'utf8')
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8'),maps=new Map()
  for(const x of html.matchAll(/SGE\.register\((\{"id":.*?\})\);/g)){const g=JSON.parse(x[1]);maps.set(g.id,g)}
  const at=html.indexOf("root.SGE.register({id:'usa'")
  vm.runInNewContext(html.slice(html.lastIndexOf('<script>',at)+8,html.indexOf('</script>',at)),{SGE:{register:g=>maps.set(g.id,g)}})
  for(const g of JSON.parse(fs.readFileSync(path.join(root,'planet/territory-puzzles.json'))))maps.set(g.id,g)
  const Economy=require(path.resolve(root,'planet/economy.js'))
  const compiled=(supplemental?'const STORMBORN_TERRITORY_COLLECTIONS='+JSON.stringify(newPacks)+';\n':'')+['global-collections','vietnam','usa','field-data','field','field-art','art'].map(read).join('\n')
  return vm.runInNewContext(compiled+`
  ;({slots:CollectionShelves,art:postcard,pack(m){const names=SGE.get(m.country).names
  if(m.country==='usa')return USHeritagePack(names)
  if(m.country==='vietnam')return VietnamPack()
  if(['canada','mexico'].includes(m.country))return GlobalHeritagePack(m.country,names)
  return Economy.config.tiers.flatMap((t,n)=>FieldGuide.page(m,n,names))
  }})`,{Economy,SGE:maps})
 }
 const old=readPack(baseline,false),current=readPack(process.cwd(),true)
 assert.equal(old.slots.length,200);assert.equal(current.slots.length,239)
 let items=0
 for(const shelf of old.slots){
  const next=current.slots.find(x=>x.country===shelf.country)
  assert.equal(JSON.stringify(next),JSON.stringify(shelf),shelf.country+' old shelf allocation changed')
  const previous=old.pack(shelf),updated=current.pack(next)
  assert.equal(previous.length,50)
  assert.equal(JSON.stringify(updated),JSON.stringify(previous),shelf.country+' old item metadata changed')
  for(let j=0;j<50;j++){
   assert.equal(crypto.createHash('sha256').update(current.art(updated[j])).digest('hex'),crypto.createHash('sha256').update(old.art(previous[j])).digest('hex'),'old rendered illustration changed')
   items++
  }
 }
 assert.equal(items,10000)
 console.log('PASS old v1.4.5 199 atlas geometry objects, 208 ranking catalog rows, 200 shelves, 10,000 item metadata objects and rendered SVGs byte-equivalent')
}
