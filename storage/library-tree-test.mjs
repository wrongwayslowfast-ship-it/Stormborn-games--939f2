import assert from 'node:assert/strict'
import fs from 'node:fs'
import vm from 'node:vm'
import {createRequire} from 'node:module'
import {createLibrary,inventoryPath} from './library-tree.mjs'
const require=createRequire(import.meta.url)
const Economy=require('../planet/economy.js')
const expanded=process.env.EXPANDED==='1'
const extra=expanded?'const STORMBORN_TERRITORY_COLLECTIONS='+fs.readFileSync('planet/territory-collectibles.json','utf8')+';\n':''
const slots=vm.runInNewContext(extra+fs.readFileSync('planet/global-collections.js','utf8')+'\n;CollectionShelves',{Economy})
const map=new Map();let etag=0,interrupt=false
const store={
 async getWithMetadata(key){return structuredClone(map.get(key)||null)},
 async setJSON(key,data,options){
  if(interrupt&&key.endsWith('/root')){interrupt=false;throw Error('Interrupted root publish')}
  const prev=map.get(key)
  if(options.onlyIfNew&&prev||options.onlyIfMatch&&prev?.etag!==options.onlyIfMatch)return {modified:false}
  map.set(key,{data:structuredClone(data),etag:String(++etag)});return {modified:true}
 }
}
const library=createLibrary(store), pages=new Map()
let total=0
for(const meta of slots)for(let i=0;i<meta.count;i++){
 const id=meta.first+i,count=Economy.config.tiers[Math.floor(i/10)].count,owned=Array.from({length:count},(_,j)=>j)
 const path=inventoryPath('solo',meta,id),key=path.join('/')
 if(!pages.has(key))pages.set(key,{path,value:{}})
 pages.get(key).value[id]={count,owned,fixed:[...owned],version:1,completed:1797696000000}
 total++
}
assert.equal(total,expanded?11950:10000);assert.equal(pages.size,expanded?1195:1000)
const wallet=['profiles','solo','wallet'],changes=[...pages.values(),{path:wallet,value:{coins:1500,revision:1}}]
const first=await library.patch('qa-player',0,changes)
assert.equal(first.revision,1)
assert(first.rootBytes<150)
const before=await library.view('qa-player')
const paths=[...pages.values()]
for(const x of paths)assert.deepEqual(await before.page(x.path),x.value)
const fresh=await library.view('qa-player')
const usa=slots.find(m=>m.country==='usa'),selected=inventoryPath('solo',usa,usa.first)
assert.deepEqual(await fresh.page(selected),pages.get(selected.join('/')).value)
assert(fresh.stats.reads<=8)
const shelf=await fresh.shelf(['profiles','solo','inventory','north-america','usa','v-0'])
assert.equal(shelf.length,5)
const page=structuredClone(pages.get(selected.join('/')).value);page[usa.first].completed++
const second=await library.patch('qa-player',1,[{path:selected,value:page},{path:wallet,value:{coins:1480,revision:2}}])
assert.equal(second.revision,2)
assert(second.writes<=9)
const after=await library.view('qa-player')
assert.deepEqual(await after.page(selected),page)
assert.deepEqual(await after.page(wallet),{coins:1480,revision:2})
assert.deepEqual(await before.page(wallet),{coins:1500,revision:1})
assert.deepEqual(await before.page(selected),pages.get(selected.join('/')).value)
assert.equal((await library.patch('qa-player',1,[{path:wallet,value:{coins:0}}])).conflict,true)
interrupt=true
await assert.rejects(()=>library.patch('qa-player',2,[{path:wallet,value:{coins:0}}]))
assert.deepEqual(await (await library.view('qa-player')).page(wallet),{coins:1480,revision:2})
assert.equal(await library.view('other-player'),null)
await library.patch('other-player',0,[{path:wallet,value:{coins:5}}])
assert.deepEqual(await (await library.view('other-player')).page(wallet),{coins:5})
assert.equal((await library.view('qa-player')).revision,2)
console.log('PASS layered library',JSON.stringify({items:total,pages:pages.size,first,atomicPageAndWalletUpdate:second,onePageReadNodes:8,interruptedSavePreserved:true,oldRevisionReadable:true,independentLibraries:true}))
