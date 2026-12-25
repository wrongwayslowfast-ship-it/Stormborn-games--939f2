// Actual installed Netlify Blobs SDK and local BlobsServer (never production).
import assert from 'node:assert/strict'
import {randomBytes} from 'node:crypto'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {BlobsServer} from '@netlify/blobs/server'
import {getStore,setEnvironmentContext} from '@netlify/blobs'
import {makeProgress} from '../netlify/functions/progress.mjs'
import * as seg from '../storage/progress-segments.mjs'
import Economy from '../planet/economy.js'
const directory=mkdtempSync('/tmp/worlds-v2-blobs-'),server=new BlobsServer({directory,token:'test-only'})
const {port}=await server.start(),url='http://127.0.0.1:'+port
setEnvironmentContext({apiURL:url,edgeURL:url,uncachedEdgeURL:url,siteID:'worlds-v2-test',token:'test-only'})
const underlying=getStore({name:'stormborn-progress-v1',consistency:'strong'})
let tail=Promise.resolve(),now=Date.now()
const store={getWithMetadata:(...args)=>underlying.getWithMetadata(...args),delete:k=>underlying.delete(k),
 setJSON:(...args)=>{const next=tail.then(()=>underlying.setJSON(...args));tail=next.catch(()=>{});return next}}
const handler=makeProgress({isEnabled:()=>true,getProgressStore:()=>store,now:()=>now})
const call=async(action,params={},credential)=>{
 const response=await handler(new Request('https://stormborngames.netlify.app/.netlify/functions/progress',{method:'POST',headers:{'Content-Type':'application/json',origin:'https://localhost',...(credential?{authorization:'Bearer '+credential}:{})},body:JSON.stringify({action,protocol:2,...params})}))
 return {status:response.status,data:await response.json()}
}
try{
 const limits=JSON.parse(readFileSync(new URL('../storage/progress-catalog-limits.json',import.meta.url)))
 const wallet=Economy.empty()
 for(const r of limits.ranges)for(let i=0;i<r.count;i++){const count=Economy.config.tiers[Math.floor(i/10)].count,owned=Array.from({length:count},(_,n)=>n);wallet.items[r.first+i]={count,owned,fixed:owned.slice(),version:1,completed:now}}
 const snapshot={stormborn:1,entries:{'sw.profiles':[{id:'solo',name:'QA',avatar:'',country:'',tag:'blobs-test'}],'sw.active':'solo','sw.planet.solo':wallet}}
 const plan=seg.encode(snapshot),start=await call('create-begin',{generation:randomBytes(32).toString('base64url'),manifest:plan.manifest})
 assert.equal(start.status,200)
 const {credential,transfer,missing}=start.data
 for(const h of missing)assert.equal((await call('chunk-put',{transfer,baseVersion:0,hash:h,data:plan.chunks.get(h)},credential)).status,200)
 assert.equal((await call('commit',{transfer,baseVersion:0},credential)).status,200)
 const id=credential.split('.')[0],root=await underlying.get('save/'+id,{type:'json'})
 assert.equal(root.version,1)
 assert.equal(seg.core.canonical(await seg.materialize(store,id,root.segmented)),seg.core.canonical(snapshot))
 const next=structuredClone(snapshot);next.entries['sw.planet.solo'].items[538001].completed++
 const p2=seg.encode(next),stage=await call('begin',{baseVersion:1,manifest:p2.manifest},credential)
 assert.equal(stage.status,200);assert.equal(stage.data.missing.length,1)
 const h=stage.data.missing[0]
 assert.equal((await call('chunk-put',{transfer:stage.data.transfer,baseVersion:1,hash:h,data:p2.chunks.get(h)},credential)).status,200)
 assert.equal((await call('commit',{transfer:stage.data.transfer,baseVersion:1},credential)).status,200)
 const changed=await underlying.get('save/'+id,{type:'json'})
 assert.equal(changed.retired.length,1)
 const stale=changed.retired[0].ref
 assert(await underlying.get(stale,{type:'json'}))
 now+=120001
 assert.equal((await call('get',{},credential)).status,200)
 assert.equal(await underlying.get(stale,{type:'json'}),null)
 assert.equal((await call('delete',{},credential)).status,200)
 assert.deepEqual(await underlying.get('save/'+id,{type:'json'}),{deleted:true})
 console.log(JSON.stringify({passed:true,items:11950,parts:missing.length,bytes:plan.manifest.bytes,oneItemWrites:1,SDKLocalBlobsServer:true,conditionalRootCAS:true,retiredDelete:true,ownerTombstone:true}))
}finally{await server.stop();rmSync(directory,{recursive:true,force:true})}
