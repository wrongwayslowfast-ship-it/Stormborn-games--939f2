import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {BlobsServer} from '@netlify/blobs/server'
import {setEnvironmentContext} from '@netlify/blobs'
import fn from '../netlify/functions/rankings.mjs'
const directory=mkdtempSync('/tmp/league-')
const server=new BlobsServer({directory,token:'test-only'})
const {port}=await server.start()
try{
 const apiURL='http://127.0.0.1:'+port
 setEnvironmentContext({apiURL,edgeURL:apiURL,uncachedEdgeURL:apiURL,siteID:'local-test',token:'test-only'})
 delete process.env.STORMBORN_SYNC
 const probe=origin=>fn(new Request(origin,{method:'POST',body:'{}'})).then(r=>r.status)
 assert.equal(await probe('https://preview.netlify.app'),403)
 assert.equal(await probe('https://stormborngames.netlify.app'),400)
 process.env.STORMBORN_SYNC='disabled'
 assert.equal(await probe('https://stormborngames.netlify.app'),403)
 process.env.STORMBORN_SYNC='enabled'
 const run={id:'singapore',mode:'hard',uid:'f'.repeat(24),first:true,end:Date.now(),ms:5000,hints:0,misses:[],events:[0,1,2,3,4].map(i=>[i,i,1000*(i+1)])}
 const scope='9'.repeat(24)
 async function request(action,params={}){
  const res=await fn(new Request('http://localhost/',{method:'POST',body:JSON.stringify({action,token:'a'.repeat(48),scope,name:'Solo',run,...params})}))
  assert.equal(res.status,200)
  return res.json()
 }
 assert.equal(await request('finish'),'community')
 assert.equal(await request('finish'),'duplicate')
 const filter={map:'@asia',mode:'all',n:19,period:'all'}
 assert.equal((await request('rank',{filter})).results[0].value,1)
 assert.equal((await request('rank',{filter,scope:'world'})).results.length,0)
 assert.equal(await request('withdraw'),'removed')
 console.log('Netlify function and local Blobs emulator passed')
}finally{await server.stop();rmSync(directory,{recursive:true,force:true})}
