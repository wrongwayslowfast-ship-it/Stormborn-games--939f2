const assert=require('node:assert/strict')
const {handle}=require('./service.cjs')
function memory(){
 const db=new Map()
 return {
  getWithMetadata:async k=>structuredClone(db.get(k)),
  get:async k=>structuredClone(db.get(k)?.data),
  delete:async k=>db.delete(k),
  list:async({prefix})=>({blobs:[...db.keys()].filter(k=>k.startsWith(prefix)).map(key=>({key}))}),
  setJSON:async(k,data,options)=>{
   const etag=db.get(k)?.etag
   if(options.onlyIfNew?etag:options.onlyIfMatch!==etag)return {modified:false}
   db.set(k,{data:structuredClone(data),etag:(etag||0)+1})
   return {modified:true}
  }
 }
}
module.exports=memory
if(require.main===module)(async()=>{
 const db=memory(),token='a'.repeat(48),scope='world',now=Date.now()
 const run={id:'singapore',mode:'normal',first:true,uid:'1'.repeat(24),misses:[0],hints:1,ms:6000,end:now,
  events:[[0,-2,100],[0,-1,200],...[0,1,2,3,4].map(i=>[i,i,(i+2)*1000])]}
 const base={token,scope,run,name:'Player'}
 const call=(action,more={},t=now)=>handle(db,{...base,action,...more},t)
 await call('start',{},now-6000)
 const sends=await Promise.all([call('finish'),call('finish')])
 assert.deepEqual(sends.sort(),['duplicate','timed'])
 assert.equal(await call('finish',{run:{...run,uid:'f'.repeat(24)}}),'duplicate')
 const filter={map:'singapore',mode:'all',period:'week',n:10,timed:true}
 const rank=(options={},params={})=>call('rank',{filter:{...filter,...options},...params})
 assert.equal((await rank()).results[0].value,500/6)
 assert.equal((await rank({map:'usa'})).results.length,0)
 assert.equal((await rank({},{scope:'b'.repeat(24)})).results.length,0)
 for(const change of [{hints:0},{misses:[]},{ms:3},{events:[]},{id:'usa'},{mode:'evil'}]){
  await assert.rejects(call('finish',{run:{...run,...change}}),RangeError)
 }
 const group='c'.repeat(24)
 assert.equal(await call('finish',{scope:group}),'community')
 assert.equal((await rank({},{scope:group})).results.length,0)
 assert.equal((await rank({timed:false},{scope:group})).results.length,1)
 const world={...run,world:true,uid:'3'.repeat(24),events:[[0,0,1000]],end:now+100,ms:1000,hints:0,misses:[]}
 await assert.rejects(call('finish',{scope:'b'.repeat(24),run:world}),RangeError)
 assert.equal(await call('finish',{run:world}),'community')
 assert.equal(await call('finish',{run:{...world,uid:'4'.repeat(24),end:now+200}}),'duplicate')
 assert.equal((await rank({map:'!earth',n:19,timed:false})).results[0].value,1)
 assert.equal((await rank({map:'!earth',n:23,timed:false})).results[0].value,100/237)
 assert.equal((await rank({timed:false})).results[0].value,500/6)
 await call('withdraw')
 assert.equal((await rank()).results.length,0)
 console.log('Server replay checks, timing, duplicate retries, group isolation, filtering and deletion passed')
})()
