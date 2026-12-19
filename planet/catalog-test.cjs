const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const Economy=require('./economy.js')
const {items,art}=vm.runInNewContext(['vietnam','art'].map(n=>fs.readFileSync('planet/'+n+'.js','utf8')).join('\n')+'\n;({items:VietnamPack(),art:postcard})',{Economy})
const rows=JSON.parse(fs.readFileSync('rankings/catalog.json'))
const atlas=JSON.parse(fs.readFileSync('planet/atlas.json'))
assert.equal(Object.keys(atlas.geometry).length,197)
assert.deepEqual(Object.keys(atlas.geometry).sort(),rows.filter(m=>!m.board).map(m=>m.id).sort())
assert.equal(new Set(Object.values(atlas.geometry).map(m=>m.iso)).size,197)
const vn=JSON.parse(fs.readFileSync('index.html','utf8').match(/SGE.register\((\{"id":"vietnam".*?\})\);/)[1])
assert.equal(items.length,50)
for(const k of ['art','id','name'])assert.equal(new Set(items.map(i=>i[k])).size,50)
assert.equal(new Set(items.map(art)).size,50)
for(const [k,t] of Economy.config.tiers.entries()){
 const group=items.filter(i=>i.tier===k)
 assert.equal(group.length,10)
 for(const item of group){
  assert.equal(item.rows*item.cols,t.count)
  assert(vn.names[item.locations[0].region])
  assert(item.cultures.length&&item.context&&item.description&&item.version&&item.type)
  assert(Economy.categories[item.category-1])
  assert.equal(new URL(item.sources[0]).hostname,'vietnam.travel')
  assert(!/undefined|NaN/.test(art(item)))
 }
}
console.log('Validated 197 unique countries, 50 distinct illustrations, metadata and 5 layouts')

const usa=JSON.parse(fs.readFileSync('index.html','utf8').match(/SGE.register\((\{"id":"usa".*?\})\);/)[1])
const us=vm.runInNewContext(fs.readFileSync('planet/usa.js','utf8')+'\n;USHeritagePack(names)',{Economy,names:usa.names})
assert.equal(us.length,50)
assert.equal(new Set(us.map(i=>i.locations[0].region)).size,50)
assert.equal(new Set([...items,...us].map(i=>i.id)).size,100)
assert.equal(new Set(us.map(art)).size,50)
for(const [k,t] of Economy.config.tiers.entries()){
 const group=us.filter(i=>i.tier===k)
 assert.equal(group.length,10)
 for(const item of group){
  assert.equal(item.rows*item.cols,t.count)
  assert(usa.names[item.locations[0].region])
  assert(Economy.categories[item.category-1])
  assert(!/undefined|NaN/.test(art(item)))
 }
}
console.log('Validated US heritage pack, all 50 states, distinct IDs, art, placement and five tiers')
