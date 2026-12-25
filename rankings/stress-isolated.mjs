// Isolated test only: real rankings function / local official Netlify Blobs
// emulator, Node simulated Android-origin clients, no live token or host.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import vm from 'node:vm'
import http from 'node:http'
import {createHash,webcrypto} from 'node:crypto'
import {performance} from 'node:perf_hooks'
import {BlobsServer} from '@netlify/blobs/server'
import {setEnvironmentContext,getStore} from '@netlify/blobs'
import fn from '../netlify/functions/rankings.mjs'
import service from './service.cjs'
import memory from './service-test.cjs'
const N=Number(process.argv[2]||100),output=process.argv[3]||`stress-${N}.json`,concurrency=32
assert([100,1000,10000].includes(N))
const source=fs.readFileSync(new URL('./sync.js',import.meta.url),'utf8')
const hash=(s,n)=>createHash('sha256').update(s).digest('hex').slice(0,n)
const scope=i=>hash('test-family-'+Math.floor(i/10),24)
const token=i=>hash('local-synthetic-player-token-'+i,48)
const name=i=>i===0||i===1?'Synthetic duplicate name':`Synthetic P${String(i).padStart(5,'0')}`
const now=Date.now(),scoreMS=i=>5000+(i%31)*100
const uid=(i,stage)=>hash(i+':'+stage,24)
const run=(i,stage,ms=scoreMS(i))=>({id:'singapore',mode:'normal',uid:uid(i,stage),attempt:uid(i,'attempt-'+stage),first:true,end:now-1000,ms,hints:0,misses:[],events:[0,1,2,3,4].map((p)=>[p,p,Math.round(ms*(p+1)/5)])})
const filter={map:'singapore',mode:'all',n:1,period:'all',timed:false}
const store=getStore;const readStored=async(i,target='world')=>store({name:'stormborn-rankings-v1',consistency:'strong'}).get(hash(target,64)+'/'+hash(token(i),64),{type:'json'})
const results={players:N,version:process.env.VERSION||'baseline',environment:'loopback HTTP, actual Netlify function, official local Blobs emulator; synthetic Node clients, not physical Android',concurrency,tests:[],metrics:{},started:new Date().toISOString(),host:{node:process.version,cpus:os.cpus().length,totalMemory:os.totalmem()}}
const events=[],cpu0=process.cpuUsage(),wall0=performance.now()
let peakRSS=process.memoryUsage().rss
const poll=setInterval(()=>peakRSS=Math.max(peakRSS,process.memoryUsage().rss),100);poll.unref()
const test=async(name,task)=>{try{const detail=await task();results.tests.push({name,pass:true,detail});console.log('PASS',name,detail??'')}catch(e){results.tests.push({name,pass:false,detail:e.message});console.log('FAIL',name,e.message)}}
const stats=values=>{const a=values.slice().sort((a,b)=>a-b);const p=q=>a[Math.min(a.length-1,Math.ceil(q*a.length)-1)]??null;return {count:a.length,minMs:a[0]??null,p50Ms:p(.5),p95Ms:p(.95),p99Ms:p(.99),maxMs:a.at(-1)??null,meanMs:a.length?a.reduce((a,b)=>a+b,0)/a.length:null}}
const directory=fs.mkdtempSync('/tmp/worlds-rank-stress-')
const blobs=new BlobsServer({directory,token:'test-only-local'})
const {port}=await blobs.start()
const apiURL='http://127.0.0.1:'+port
setEnvironmentContext({apiURL,edgeURL:apiURL,uncachedEdgeURL:apiURL,siteID:'local-stress-test',token:'test-only-local'})
process.env.STORMBORN_SYNC='enabled'
const HTTP=http.createServer(async(req,res)=>{
 const start=performance.now();let raw=''
 for await(const chunk of req){raw+=chunk;if(raw.length>160000){res.writeHead(413);res.end();return}}
 try{
  assert.equal(req.url,'/.netlify/functions/rankings')
  const result=await fn(new Request('http://127.0.0.1'+req.url,{method:req.method,body:raw,headers:{'content-type':'application/json'}}))
  const text=await result.text()
  const action=JSON.parse(raw).action
  events.push({action,status:result.status,serverMs:performance.now()-start,bytes:Buffer.byteLength(text)})
  res.writeHead(result.status,{'content-type':'application/json'});res.end(text)
 }catch(e){res.writeHead(503);res.end()}
})
await new Promise(r=>HTTP.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+HTTP.address().port
const origFetch=globalThis.fetch
const safeFetch=async(url,options)=>{const u=new URL(typeof url==='string'?url:url.url);assert.equal(u.origin,origin,'Isolated client may not contact other service');return origFetch(url,options)}
const request=async(action,i,params={})=>{const body={action,token:token(i),scope:'world',name:name(i),run:run(i,'global'),...params}
 const start=performance.now(),resp=await safeFetch(origin+'/.netlify/functions/rankings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
 const text=await resp.text();let data;try{data=JSON.parse(text)}catch{}return {status:resp.status,data,ms:performance.now()-start,bytes:Buffer.byteLength(text)}}
const checked=async(...args)=>{const r=await request(...args);assert.equal(r.status,200);return r}
const batch=async(count,task)=>{let k=0;const out=[];await Promise.all(Array.from({length:Math.min(concurrency,count)},async()=>{for(;;){const i=k++;if(i>=count)break;out[i]=await task(i)}}));return out}
function profile(i,target){
 const state=new Map(),handlers={},player={id:'solo',name:name(i),avatar:'',country:'',group:scope(i)},navigator={onLine:false}
 const get=(k,d)=>state.has(k)?structuredClone(state.get(k)):d,put=(k,v)=>{state.set(k,structuredClone(v));return true}
 let seq=0,storedToken=token(i), identityKey='identity.solo.'+origin;put(identityKey,storedToken)
 const context=vm.createContext({League:{player,profiles:[player],get,put,uid:()=>uid(i,'generated-'+seq++)},navigator,
  document:{hidden:false,addEventListener:(k,f)=>{handlers[k]=f}},addEventListener:(k,f)=>{handlers[k]=f},
  localStorage:{removeItem(){}},URL,AbortController,fetch:safeFetch,setTimeout,clearTimeout,setInterval:()=>0})
 vm.runInContext(source+';globalThis.testSync=Sync;',context)
 const S=context.testSync;S.configure(origin,target)
 const R=run(i,target),attempt={game:{id:R.id},mode:R.mode,run:{first:true,hints:0,misses:[]},ids:[0,1,2,3,4]}
 S.start(attempt)
 for(let p=0;p<5;p++){attempt.selected=p;attempt.elapsedMs=R.events[p][2];S.event(attempt,p)}
 assert.equal(S.finish({...R,...attempt.run,id:R.id,mode:R.mode,end:R.end,ms:R.ms}),true)
 assert.equal(S.pending(player).length,1)
 return {S,player,navigator,handlers,state}
}
async function offlineProfiles(target){
 const begin=performance.now()
 const latencies=await batch(N,async i=>{
  const p=profile(i,target(i)),t=performance.now()
  // Actual Sync's online event schedules automatic flush, not a manual call.
  await new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error('auto sync timed out '+i)),18000)
   p.S.listeners.add(()=>{if(p.S.pending(p.player).length===0){clearTimeout(timeout);resolve()}})
   p.navigator.onLine=true;p.handlers.online()
  })
  return performance.now()-t
 })
 return {times:stats(latencies),wallMs:performance.now()-begin,players:N}
}
try{
 await test('Global offline queue + automatic sync for all synthetic profiles',async()=>{const x=await offlineProfiles(()=> 'world');results.metrics.globalSync=x;return x})
 await test('Private family offline queue + automatic sync for all synthetic profiles',async()=>{const x=await offlineProfiles(scope);results.metrics.familySync=x;return x})
 let global
 await test('Global and private group exact membership + score truth',async()=>{
  const first=await checked('rank',0,{filter});global=first.data;assert.equal(global.results.length,N)
  const map=new Map(global.results.map(r=>[r.name,r.value]));for(let i=2;i<N;i++)assert.equal(map.get(name(i)),scoreMS(i)/1000)
  assert.equal(global.results.filter(r=>r.name===name(0)).length,2,'same display name means distinct device token')
  assert.equal(global.results.filter(r=>r.self).length,1)
  assert(global.results.every((r,i)=>!i||r.value>=global.results[i-1].value))
  const privateA=await checked('rank',0,{scope:scope(0),filter}),privateB=await checked('rank',11,{scope:scope(11),filter}),outsider=await checked('rank',0,{scope:hash('never-used-family',24),filter})
  assert.equal(privateA.data.results.length,10);assert.equal(privateB.data.results.length,10);assert.equal(outsider.data.results.length,0)
  assert(privateB.data.results.every(r=>!privateA.data.results.some(s=>s.name===r.name)))
  assert.equal(privateA.data.results.filter(r=>r.self).length,1)
  results.metrics.globalRead={ms:first.ms,bytes:first.bytes,rows:N};results.metrics.familyRead={ms:privateA.ms,bytes:privateA.bytes,rows:10}
  return {global:N,privateA:10,privateB:10,outsider:0}
 })
 await test('Ranking response fits 300 KB Android/browser offline cache',async()=>{
  const r=await checked('rank',0,{filter:{...filter,limit:100,offset:0}});if(r.data.total===undefined)assert(JSON.stringify(r.data).length<=300000,`Full response ${JSON.stringify(r.data).length} characters exceeds 300000 cache budget`)
  else{assert(r.data.total===N&&r.data.results.length<=100);assert(JSON.stringify(r.data).length<=300000);assert(r.data.results.every(x=>Number.isInteger(x.position)));assert.equal(r.data.self.self,true);const tail=await checked('rank',0,{filter:{...filter,limit:100,offset:Math.max(0,N-100)}});assert.equal(tail.data.total,N);assert.equal(tail.data.results.length,100);assert(tail.data.results[0].position<=Math.max(1,N-99));results.metrics.paginatedRead={firstMs:r.ms,firstBytes:r.bytes,lastMs:tail.ms,lastBytes:tail.bytes}}
  return r.bytes
 })
 await test('Repeat global identical-score ordering',async()=>{
  const visits=[];for(let j=0;j<3;j++){const r=await checked('rank',0,{filter});visits.push(r.data.results.map(q=>[q.name,q.value,q.self]))}
  assert.deepEqual(visits[0],visits[1]);assert.deepEqual(visits[1],visits[2]);return 'same order across 3 reads'
 })
 await test('Adversarial tie order under reversed storage response completion',async()=>{
  const db=memory();for(let i=0;i<12;i++)await service.handle(db,{action:'finish',token:token(i),scope:'world',name:name(i),run:run(i,'equal',5000)},now)
  let flip=false;const orig=db.get
  db.get=async k=>{const n=parseInt(k.at(-1),16);await new Promise(r=>setTimeout(r,flip?15-n:n));return orig(k)}
  const query={action:'rank',token:token(0),scope:'world',filter}
  const a=await service.handle(db,query,now);flip=true;const b=await service.handle(db,query,now)
  assert.deepEqual(a.results,b.results);return 'tie order deterministic'
 })
 await test('Concurrent duplicate retries same token/run: exactly one retained',async()=>{
  const r=run(N+1,'retry');const responses=await Promise.all(Array.from({length:12},()=>request('finish',N+1,{run:r})))
  assert.equal(responses.filter(r=>r.status===200&&r.data==='community').length,1)
  assert.equal(responses.filter(r=>r.status===200&&r.data==='duplicate').length,11)
  assert.equal((await readStored(N+1)).runs.length,1)
  return {submitted:12,accepted:1,duplicate:11}
 })
 await test('Simultaneous distinct device finishes on same profile, same timestamp',async()=>{
  const i=N+2,runA=run(i,'deviceA',6000),runB=run(i,'deviceB',6000)
  const r=await Promise.all([request('finish',i,{run:runA}),request('finish',i,{run:runB})])
  assert(r.every(x=>x.status===200&&x.data==='community'),`Expected two independent UIDs; got ${JSON.stringify(r.map(x=>x.data))}`)
  assert.equal((await readStored(i)).runs.length,2,'both distinct attempts must persist')
  return {accepted:2,persisted:2}
 })
 await test('Two concurrent valid timed starts for one profile retain both server-timed finishes',async()=>{
  const i=N+3,a=run(i,'timedA',1000),b=run(i,'timedB',1000),db=memory()
  const call=(r,action,t)=>service.handle(db,{token:token(i),scope:'world',name:name(i),run:r,action},t)
  await Promise.all([call(a,'start',now-1000),call(b,'start',now-1000)])
  const finals=await Promise.all([call({...a,end:now},'finish',now),call({...b,end:now+1},'finish',now)])
  assert.deepEqual(finals,['timed','timed']);return finals
 })
 await test('Replay validation rejects 10 invalid inputs',async()=>{
  const cases=[{ms:-5},{ms:1},{events:[]},{events:[[0,0,1],[0,0,2],[2,2,3],[3,3,4],[4,4,5]]},{mode:'invalid'},{end:Date.now()+120000},{hints:1},{misses:[0]},{uid:'malformed'},{world:true}]
  const r=await Promise.all(cases.map((c,j)=>request('finish',N+10+j,{run:{...run(N+10+j,'invalid'),...c}})))
  assert(r.every(x=>x.status===400),JSON.stringify(r.map(x=>x.status)));return {rejected:10}
 })
 await test('Malformed token/scope and unsafe display name rejected',async()=>{
  const cases=[{token:'bad'},{scope:'bad'},{name:'A\u0000B'},{name:'x'.repeat(41)}]
  const r=await Promise.all(cases.map((c,j)=>request('finish',N+30+j,c)));assert(r.every(x=>x.status===400));return {rejected:4}
 })
 await test('No token leakage; third-party withdrawal cannot delete another player',async()=>{
  await checked('withdraw',N+100,{scope:scope(0)})
  const r=await checked('rank',0,{scope:scope(0),filter})
  assert.equal(r.data.results.length,10);assert(r.data.results.every(v=>!('token'in v)&&!('key'in v)&&!('runs'in v)));return 'scoped identity retained'
 })
 results.metrics.http={finish:stats(events.filter(e=>e.action==='finish').map(e=>e.serverMs)),rank:stats(events.filter(e=>e.action==='rank').map(e=>e.serverMs)),statuses:Object.fromEntries([...new Set(events.map(e=>e.status))].map(s=>[s,events.filter(e=>e.status===s).length]))}
}finally{
 clearInterval(poll);results.wallMs=performance.now()-wall0;results.cpuMs=Object.values(process.cpuUsage(cpu0)).reduce((a,b)=>a+b,0)/1000;results.peakProcessRSSBytes=peakRSS
 results.passed=results.tests.filter(t=>t.pass).length;results.failed=results.tests.filter(t=>!t.pass).length
 fs.writeFileSync(output,JSON.stringify(results,null,2));console.log('RESULT',results.passed,results.failed,results.wallMs.toFixed(1))
 await new Promise(r=>HTTP.close(r));await blobs.stop();fs.rmSync(directory,{recursive:true,force:true})
}
