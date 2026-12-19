import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {createRequire} from 'node:module'
import {gzipSync} from 'node:zlib'
import {performance} from 'node:perf_hooks'
import {makeProgress} from '../netlify/functions/progress.mjs'
const require=createRequire(import.meta.url)
const Economy=require('../planet/economy.js')
const src=['global-collections','art'].map(n=>fs.readFileSync('planet/'+n+'.js','utf8')).join('\n')
const {slots,postcard}=vm.runInNewContext(src+'\n;({slots:GlobalCollectionSlots,postcard})',{Economy})
const catalog=JSON.parse(fs.readFileSync('rankings/catalog.json','utf8')).filter(m=>!m.board)
assert.equal(slots.length,197)
assert.deepEqual(slots.map(x=>x.country).sort(),catalog.map(x=>x.id).sort())
const html=fs.readFileSync('index.html','utf8')
const maps=new Map()
for(const m of html.matchAll(/SGE\.register\((\{"id":".*?"\}\s*.*?\})\);/g)){
 try{const g=JSON.parse(m[1]);maps.set(g.id,g)}catch{}
}
// The actual registration object has nested fields; use the same extraction as the existing catalog tests.
function region(country){
 const m=html.match(new RegExp('SGE.register\\((\\{"id":"'+country.replace(/[.*+?^$${}()|[\]\\]/g,'\\$&')+'".*?\\})\\);'))
 assert(m,'Missing geography registration '+country)
 return Object.keys(JSON.parse(m[1]).names)[0]
}
const s=Economy.empty(), items=[], seen=new Set()
const stamp=1797696000000, motifs=['peak','lake','road','flower','arch']
const start=performance.now()
let svgBytes=0,pieces=0
for(const meta of slots){
 const r=region(meta.country)
 Economy.earn(s,meta.country,'qa-'+meta.country,true)
 s.placed[meta.country]={id:meta.country,world:true,misses:[],ms:500}
 for(let i=0;i<50;i++){
  const tier=Math.floor(i/10), {count,cols,rows}=Economy.config.tiers[tier]
  const item={id:meta.first+i,name:'QA only '+meta.title+' '+(i+1),caption:meta.title,collection:meta.country,art:motifs[tier],tier,count,cols,rows,version:1,category:i%40+1,description:'Synthetic capacity test only. Not a real cultural entry. '.repeat(5),context:'Test description, placement, and rarity metadata.',locations:[{country:meta.country,region:r}],countries:[meta.country],cultures:['Test only'],sources:[]}
  assert(!seen.has(item.id));seen.add(item.id);items.push(item)
  const svg=postcard(item)
  assert(!/undefined|NaN/.test(svg))
  svgBytes+=Buffer.byteLength(svg)
  pieces+=count
 }
}
assert.equal(items.length,9850);assert.equal(pieces,128050)
const catalogJson=JSON.stringify(items)
console.log('CATALOG',JSON.stringify({items:items.length,pieces,catalogBytes:Buffer.byteLength(catalogJson),gzipBytes:gzipSync(catalogJson).length,totalRenderedSvgBytes:svgBytes,renderAndCatalogMs:Math.round(performance.now()-start)}))
const snapshot={stormborn:1,entries:{'sw.profiles':[{id:'solo',name:'QA synthetic',avatar:'',country:'',tag:'qa-only'}],'sw.active':'solo','sw.planet.solo':s}}
const map=new Map();let etag=0
const storage={getWithMetadata:async k=>structuredClone(map.get(k)||null),setJSON:async(k,data,o={})=>{const prev=map.get(k);if(o.onlyIfNew&&prev||o.onlyIfMatch&&o.onlyIfMatch!==prev?.etag)return {modified:false};map.set(k,{data:structuredClone(data),etag:String(++etag)});return {modified:true}}}
const handler=makeProgress({isEnabled:()=>true,getProgressStore:()=>storage})
async function request(action,body,credential){
 const raw=JSON.stringify({action,...body})
 const r=await handler(new Request('https://stormborngames.netlify.app/.netlify/functions/progress',{method:'POST',headers:{'content-type':'application/json',origin:'https://localhost',...(credential?{authorization:'Bearer '+credential}:{})},body:raw}))
 return {status:r.status,data:await r.json(),bytes:Buffer.byteLength(raw)}
}
const initial=await request('create',{snapshot})
assert.equal(initial.status,200)
let version=initial.data.version
const reports=[]
for(let i=0;i<items.length;i++){
 const item=items[i],owned=Array.from({length:item.count},(_,j)=>j)
 s.items[item.id]={count:item.count,owned,fixed:[...owned],version:1,completed:stamp,location:{country:item.countries[0],region:item.locations[0].region,at:stamp}}
 if([50,200,1000,1250,2000,5000,9850].includes(i+1)){
  Economy.validate(s)
  const r=await request('put',{snapshot,baseVersion:version},initial.data.credential)
  reports.push({items:i+1,bytes:r.bytes,status:r.status,error:r.data.error||null})
  if(r.status===200)version=r.data.version
 }
}
assert.equal(reports[0].status,200)
assert.equal(reports.at(-1).status,413)
const persisted=await request('get',{},initial.data.credential)
assert.equal(persisted.status,200)
assert.equal(persisted.data.version,version)
console.log('SAVE_CAPACITY',JSON.stringify(reports))
console.log('PASS: full synthetic catalog renders; current backend rejects oversized saves without changing the last accepted save. Full-scale save support is a release blocker.')
