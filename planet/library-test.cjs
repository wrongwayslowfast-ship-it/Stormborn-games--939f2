const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const Economy=require('./economy.js')
const rows=new Map(),key='planet.solo'
let serial=0,reads=0,deny=false
const localStorage={
 setItem(k,v){rows.set(k,v)},
 getItem(k){if(k.startsWith('sw.library.'))reads++;return rows.get(k)??null},
 removeItem(k){rows.delete(k)}
}
const League={
 uid:()=>String(++serial),
 get:(k,def=null)=>JSON.parse(localStorage.getItem('sw.'+k))??def,
 put(k,v){if(deny&&k===key)return false;localStorage.setItem('sw.'+k,JSON.stringify(v));return true}
}
const src=['global-collections','library'].map(n=>fs.readFileSync('planet/'+n+'.js','utf8')).join('\n')
const {lib,slots}=vm.runInNewContext(src+';({lib:InventoryLibrary,slots:CollectionShelves})',{Economy,League,localStorage,JSON})
const old=Economy.empty()
old.coins=1950
old.items[100001]={count:4,owned:[3,0,2],fixed:[2],version:1}
old.items[110041]={count:25,owned:[24,3],fixed:[3],version:1}
old.items[1]={count:4,owned:[],fixed:[],version:1}
const json=JSON.stringify(old)
const view=(id='solo')=>lib.open(id,League.get('planet.'+id))
const edit=fn=>{
 const before=JSON.stringify(League.get(key)),{state,commit}=view()
 fn(state);commit(key,before)
}
League.put(key,old)
assert.deepEqual(view().state.items[100001].fixed,[2])
assert.equal(serial,0)
edit(s=>Economy.earn(s,'greenland','reward1',true))
assert.equal(JSON.stringify(League.get(key+'.previous')),json)
assert.equal(serial,2)
assert.deepEqual(Object.keys(League.get(key).items),['1'])
assert.deepEqual(lib.expand('solo',League.get(key)).items,old.items)
const first=JSON.stringify(League.get(key)),savedPages=rows.size
deny=true
assert.throws(()=>edit(s=>{s.coins-=20;s.items[100001].fixed.push(0)}),/storage full/)
assert.equal(rows.size,savedPages)
assert.equal(JSON.stringify(League.get(key)),first)
deny=false
reads=0
edit(s=>s.items[100001].fixed.push(0))
assert.equal(reads,1)
assert.equal(League.get(key).library[110041].key,JSON.parse(first).library[110041].key)
assert.deepEqual(lib.expand('solo',League.get(key+'.previous')).items,old.items)
assert.throws(()=>lib.expand('another',League.get(key)),/path/)
const before=serial
edit(s=>{
 for(const meta of slots)for(let i=0;i<50;i++){
  const count=Economy.config.tiers[Math.floor(i/10)].count,owned=Array.from({length:count},(_,n)=>n)
  s.items[meta.first+i]={count,owned,fixed:owned.slice(),version:1,completed:123,location:{country:meta.country,region:'1',at:321}}
 }
})
assert.equal(serial-before,1000)
reads=0
const current=view().state
assert.equal(lib.stats(current).placed,10000)
assert.equal(reads,0)
assert.equal(current.items[397050].fixed.length,25)
assert.equal(current.items[397049].fixed.length,25)
assert.equal(reads,1)
assert.equal(Object.keys(lib.expand('solo',League.get(key)).items).length,10001)
console.log('PASS 1.3.1 migration, unknown IDs, interrupted wallet/page publish, rollback, isolation, 1000 pages, one-page read, metadata-only stats')
