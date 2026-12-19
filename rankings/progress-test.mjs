import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {BlobsServer} from '@netlify/blobs/server'
import {getStore,setEnvironmentContext} from '@netlify/blobs'
import fn,{makeProgress} from '../netlify/functions/progress.mjs'

const directory=mkdtempSync('/tmp/worlds-progress-')
const server=new BlobsServer({directory,token:'test-only'})
const {port}=await server.start()
const host='https://stormborngames.netlify.app/.netlify/functions/progress'
let timestamp=1000
// The local emulator reads an ETag and renames in separate async steps.
 // Serialize emulator writes only, so it models hosted Blobs' documented atomic CAS.
 // Reads and handler requests still interleave: CAS conflicts and retry handling are exercised.
let writeTail=Promise.resolve()
const getProgressStore=()=>{
 const store=getStore({name:'stormborn-progress-v1',consistency:'strong'})
 return {getWithMetadata:(...args)=>store.getWithMetadata(...args),setJSON:(...args)=>{
  const write=writeTail.then(()=>store.setJSON(...args));writeTail=write.catch(()=>{});return write
 }}
}
const api=makeProgress({now:()=>timestamp,isEnabled:()=>true,getProgressStore})
const clone=n=>({stormborn:1,entries:{'sw.profiles':[{id:'solo',name:'Test',avatar:'🧭',country:'',tag:'test'}],
 'sw.active':'solo','sw.resume.solo':'usa','sw.builder.solo':null,'sw.planet.solo':{coins:n}}})
async function run(action,params={},credential,settings={}){
 const headers={'content-type':'application/json',origin:'https://localhost',...settings.headers}
 if(credential)headers.authorization='Bearer '+credential
 const response=await (settings.handler||api)(new Request(host,{method:'POST',headers,body:JSON.stringify({action,...params})}))
 return {status:response.status,headers:response.headers,data:await response.json()}
}
try{
 const apiURL='http://127.0.0.1:'+port
 setEnvironmentContext({apiURL,edgeURL:apiURL,uncachedEdgeURL:apiURL,siteID:'progress-test',token:'test-only'})
 const prev=process.env.STORMBORN_PROGRESS
 process.env.STORMBORN_PROGRESS="disabled"
 assert.equal((await run('create',{snapshot:clone(1)},null,{handler:fn})).status,503)
 if(prev!==undefined)process.env.STORMBORN_PROGRESS=prev
 else delete process.env.STORMBORN_PROGRESS
 const preview=await fn(new Request('https://deploy-preview-1--stormborngames.netlify.app/.netlify/functions/progress',{method:'POST',headers:{'content-type':'application/json'},body:'{"action":"get"}'}))
 assert.equal(preview.status,503)
 const preflight=await api(new Request(host,{method:'OPTIONS',headers:{origin:'https://localhost','access-control-request-headers':'authorization,content-type'}}))
 assert.equal(preflight.status,204)
 assert.equal(preflight.headers.get('access-control-allow-origin'),'https://localhost')
 assert.equal((await run('create',{snapshot:clone(1)},null,{headers:{origin:'https://unrelated.example'}})).status,403)
 assert.equal((await run('get')).status,401)
 for(const k of ['sw.sync.solo','sw.identity.solo','sw.queue.solo','sw.cards.solo','__proto__']){
  const invalid=clone(1)
  invalid.entries[k]=true
  if(k==='__proto__')Object.defineProperty(invalid.entries,k,{value:{},enumerable:true})
  assert.equal((await run('create',{snapshot:invalid})).status,400)
 }
 const groupLeak=clone(1);groupLeak.entries['sw.profiles'][0].group='test-only'
 assert.equal((await run('create',{snapshot:groupLeak})).status,400)
 const eventLeak=clone(1);eventLeak.entries['sge.session.v1.usa']={run:{events:[]}}
 assert.equal((await run('create',{snapshot:eventLeak})).status,400)
 const huge=clone(1);huge.entries['sw.planet.solo'].payload='x'.repeat(300000)
 assert.equal((await run('create',{snapshot:huge})).status,413)
 const root=clone(300)
 root.entries['sw.planet.solo'].items={100001:{owned:[1],fixed:[]}}
 const credential=(await run('create',{snapshot:root})).data.credential
 const putDelta=(changes,baseVersion=1)=>run('put',{changes,baseVersion},credential)
 for(const path of [['__proto__'],['sw.planet.solo','__proto__'],['sw.planet.solo','items','x'],['sw.progress.link.v1']])
  assert.equal((await putDelta([[path,1]])).status,400)
 const change=[[['sw.planet.solo','items','397001'],{owned:[2],fixed:[2]}],[['sw.planet.solo','coins'],280]]
 const edited=await putDelta(change)
 assert.equal(edited.status,200)
 assert.deepEqual(edited.data.snapshot.entries['sw.planet.solo'],{coins:280,items:{100001:{owned:[1],fixed:[]},397001:{owned:[2],fixed:[2]}}})
 assert.equal((await putDelta(change)).status,409)
 assert.equal((await putDelta([[['sw.profiles']]],2)).status,400)
 assert.equal((await run('get',{},credential)).data.version,2)
 console.log('PASS authenticated changed-item upload, retained sibling, rejected stale retry and invalid paths')
 const created=await run('create',{snapshot:clone(1)})
 assert.equal(created.status,200)
 assert.equal(created.headers.get('cache-control'),'no-store')
 assert.equal(created.data.version,1)
 const web=created.data.credential
 assert.deepEqual((await run('get',{},web)).data.snapshot,clone(1))
 const other=(await run('create',{snapshot:clone(199)})).data.credential
 assert.equal((await run('get',{},other.split('.')[0]+'.'+web.split('.')[1])).status,401)
 const {code,expiresAt}=(await run('pair',{},web)).data
 assert.equal(expiresAt,timestamp+300000)
 const race=await Promise.all([run('redeem',{code}),run('redeem',{code})])
 assert.deepEqual(race.map(r=>r.status).sort(),[200,410])
 const app=race.find(r=>r.status===200).data.credential
 assert.ok(app&&app!==web)
 const edits=await Promise.all([run('put',{snapshot:clone(2),baseVersion:1},app),run('put',{snapshot:clone(3),baseVersion:1},web)])
 assert.deepEqual(edits.map(r=>r.status).sort(),[200,409])
 const winner=edits.find(r=>r.status===200).data,loser=edits.find(r=>r.status===409).data
 assert.deepEqual(loser,{error:'conflict',...winner})
 assert.equal(winner.version,2)
 for(const device of [app,web])assert.deepEqual((await run('get',{},device)).data,winner)
 assert.deepEqual((await run('get',{},other)).data.snapshot,clone(199))
 assert.equal((await run('put',{snapshot:clone(9),baseVersion:1},web)).status,409)
 const first=(await run('pair',{},app)).data.code
 const second=(await run('pair',{},web)).data.code
 assert.equal((await run('redeem',{code:first})).status,410)
 timestamp+=300000
 assert.equal((await run('redeem',{code:second})).status,410)
 const store=getStore({name:'stormborn-progress-v1',consistency:'strong'})
 const persisted=await store.get('save/'+web.split('.')[0],{type:'json'})
 assert.equal(persisted.devices.length,2)
 assert.ok(!JSON.stringify(persisted).includes(web.split('.')[1]))
 assert.ok(!JSON.stringify(persisted).includes(app.split('.')[1]))
 assert.ok(!JSON.stringify(persisted).includes(second.split('.')[1]))
 assert.equal((await run('delete',{},app)).status,403)
 assert.deepEqual((await run('get',{},app)).data,winner)
 const unused=(await run('pair',{},web)).data.code
 const [deleted,possiblyEarlier]=await Promise.all([
  run('delete',{},web),run('put',{snapshot:clone(144),baseVersion:2},app)
 ])
 assert.deepEqual(deleted.data,{deleted:true})
 assert.ok([200,401].includes(possiblyEarlier.status))
 for(const device of [app,web])assert.equal((await run('get',{},device)).status,401)
 assert.equal((await run('redeem',{code:unused})).status,410)
 assert.equal((await run('put',{snapshot:clone(7),baseVersion:2},app)).status,401)
 assert.deepEqual(await store.get('save/'+web.split('.')[0],{type:'json'}),{deleted:true})
 assert.deepEqual((await run('get',{},other)).data.snapshot,clone(199))
 const generation=randomBytes(32).toString('base64url')
 assert.equal((await run('create',{generation:'X'.repeat(43),snapshot:clone(11)})).status,400)
 assert.equal((await run('create',{generation})).status,400)
 const beforeRetry=await Promise.all([
  run('create',{generation,snapshot:clone(11)}),
  run('create',{generation,snapshot:clone(12)})
 ])
 assert.equal(beforeRetry[0].status,200)
 assert.equal(beforeRetry[1].status,200)
 const seeded=beforeRetry[0].data
 assert.deepEqual(beforeRetry[1].data,seeded)
 assert.equal(seeded.version,1)
 const retry=await run('create',{generation,snapshot:clone(13)})
 assert.deepEqual(retry.data,seeded)
 const retryPair=(await run('pair',{},seeded.credential)).data.code
 const receiver=randomBytes(32).toString('base64url')
 const linkedRetry=await run('redeem',{code:retryPair,generation:receiver})
 assert.equal(linkedRetry.status,200)
 assert.equal((await run('redeem',{code:retryPair,generation:randomBytes(32).toString('base64url')})).status,410)
 timestamp+=300001
 assert.deepEqual((await run('redeem',{code:retryPair,generation:receiver})).data,linkedRetry.data)
 const seededUpdate=await run('put',{baseVersion:1,snapshot:clone(14)},seeded.credential)
 assert.equal(seededUpdate.status,200)
 assert.equal(seededUpdate.data.version,2)
 assert.deepEqual((await run('create',{generation,snapshot:clone(15)})).data,{credential:seeded.credential,...seededUpdate.data})
 assert.deepEqual((await run('create',{generation})).data,{credential:seeded.credential,...seededUpdate.data})
 assert.deepEqual((await run('get',{knownVersion:2},seeded.credential)).data,{version:2,unchanged:true})
 assert.deepEqual((await run('get',{knownVersion:1},seeded.credential)).data,seededUpdate.data)
 assert.deepEqual((await run('get',{knownVersion:null},seeded.credential)).data,seededUpdate.data)
 assert.equal((await run('get',{knownVersion:2},null)).status,401)
 assert.equal((await run('get',{knownVersion:'2'},seeded.credential)).status,400)
 const seededRecord=await store.get('save/'+seeded.credential.split('.')[0],{type:'json'})
 assert.ok(!JSON.stringify(seededRecord).includes(generation))
 assert.equal((await run('delete',{},seeded.credential)).status,200)
 const retired=await run('create',{generation,snapshot:clone(9)})
 assert.equal(retired.status,410)
 assert.deepEqual(retired.data,{error:'save-deleted'})
 assert.deepEqual(await store.get('save/'+seeded.credential.split('.')[0],{type:'json'}),{deleted:true})
 console.log('PASS: concurrent and later provisioning retries keep one credential and latest saved progress; unchanged reads omit snapshots; deletion is not reversed.')
 console.log('PASS: owner-only deletion invalidates devices and outstanding codes; racing writes cannot restore the save.')
 console.log('PASS: same snapshot on two paired devices; single redemption under contention; concurrent save version conflict; isolated profiles; CORS; expiry; private metadata rejection; no raw secrets persisted.')
}finally{await server.stop();rmSync(directory,{recursive:true,force:true})}
