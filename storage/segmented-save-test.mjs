import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {createRequire} from 'node:module'
import {createSegmentedStorage,segment} from './segmented-save.mjs'
const require=createRequire(import.meta.url)
const Economy=require('../planet/economy.js')
const expanded=process.env.EXPANDED==='1'
const extra=expanded?'const STORMBORN_TERRITORY_COLLECTIONS='+fs.readFileSync('planet/territory-collectibles.json','utf8')+';\n':''
const slots=vm.runInNewContext(extra+fs.readFileSync('planet/global-collections.js','utf8')+'\n;CollectionShelves',{Economy})
const map=new Map()
let etag=0,failNextManifest=false
const adapter={
 async getWithMetadata(k){return structuredClone(map.get(k)||null)},
 async setJSON(k,data,opts={}){
  if(failNextManifest&&k.endsWith('/manifest')){failNextManifest=false;throw Error('Simulated interrupted commit')}
  const prev=map.get(k)
  if(opts.onlyIfNew&&prev||opts.onlyIfMatch&&opts.onlyIfMatch!==prev?.etag)return {modified:false}
  map.set(k,{data:structuredClone(data),etag:String(++etag)})
  return {modified:true}
 }
}
const engine=createSegmentedStorage(adapter)
const world=Economy.empty()
for(const m of slots){
 Economy.earn(world,m.country,'qa-'+m.country,true)
 if(!m.polar)world.placed[m.country]={id:m.country,world:true,misses:[],ms:500}
 for(let i=0;i<50;i++){
  const count=Economy.config.tiers[Math.floor(i/10)].count
  const owned=Array.from({length:count},(_,j)=>j)
  world.items[m.first+i]={count,owned,fixed:[...owned],version:1,completed:1797696000000,location:{country:m.country,region:'test',at:1797696000000}}
 }
}
assert.equal(Object.keys(world.items).length,expanded?11950:10000)
Economy.validate(world)
const snapshot={stormborn:1,entries:{'sw.profiles':[{id:'solo',name:'QA',avatar:'',country:'',tag:'qa'}],'sw.active':'solo','sw.planet.solo':world,'sw.runs.solo':[{text:'日本語🌎'.repeat(20000)}]}}
const normalized=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v)
const check=(actual,expected)=>assert.equal(normalized(actual),normalized(expected))
const groups=segment(snapshot)
assert(groups.every(g=>g.parts.every(p=>Buffer.from(p.data,'base64').length<=64000)))
const first=await engine.put('qa-player',snapshot,0)
assert.equal(first.revision,1)
check((await engine.read('qa-player')).snapshot,snapshot)
const changed=structuredClone(snapshot)
changed.entries['sw.planet.solo'].items[100001].completed++
const second=await engine.put('qa-player',changed,1)
assert.equal(second.revision,2)
assert.equal(second.written,1)
check((await engine.read('qa-player')).snapshot,changed)
assert.equal((await engine.put('qa-player',snapshot,1)).conflict,true)
failNextManifest=true
await assert.rejects(()=>engine.put('qa-player',snapshot,2))
check((await engine.read('qa-player')).snapshot,changed)
assert.equal((await engine.read('qa-player')).revision,2)
assert.equal(await engine.read('other-player'),null)
await engine.put('other-player',snapshot,0)
check((await engine.read('other-player')).snapshot,snapshot)
check((await engine.read('qa-player')).snapshot,changed)
console.log('PASS segmented storage prototype',JSON.stringify({items:Object.keys(world.items).length,rawSnapshotBytes:Buffer.byteLength(JSON.stringify(snapshot)),initial:first,oneItemUpdate:second,staleRevisionRejected:true,interruptedCommitPreserved:true,independentSaveNamespaces:true}))
