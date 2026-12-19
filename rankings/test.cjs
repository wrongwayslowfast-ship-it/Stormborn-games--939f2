const assert=require('node:assert/strict')
const S=require('./engine.js')
const game=id=>({id,title:id,names:Object.fromEntries(Array.from({length:30},(_,i)=>[i,'' ])),geometry:Array.from({length:30},(_,i)=>({size:i?100:12,b:[0,0,10,10]}))})
const maps=S.catalog(['a','b','c'].map(game),{a:['a','b'],c:['c']})
const rows=[]
for(const id of maps.keys())for(const mode of S.modes)for(let i=0;i<6;i++){
 rows.push({id,mode,ms:60000-5000*i,end:Date.now()-(6-i)*86400000,hints:5-i,first:!i,misses:i===5?[]:[0]})
}
assert.equal(S.names.length,45)
assert.equal(S.rules.length,45)
for(let n=1;n<=45;n++){
 assert(Number.isFinite(S.score(n,rows,maps)),S.names[n-1])
 assert.equal(S.score(n,[],maps),null)
 assert.equal(S.score(n,rows,maps,'all',Date.now()),null)
}
assert.equal(S.score(29,rows.slice(0,5),maps),null)
assert.equal(S.score(19,rows,maps),3)
assert.equal(S.score(25,rows,maps),3)
assert.equal(S.score(3,rows,new Map([['a',maps.get('a')]])),35)
assert.equal(S.score(2,rows,new Map([['a',maps.get('a')]])),60)
assert.equal(S.score(45,rows,maps),S.score(45,[...rows,...rows],maps))
assert(!S.valid({...rows[0],misses:[30]},maps))
console.log('45 categories passed')
// Every board takes exactly its reference time. Pace is 50 and skill is 72.5.
// Three maps, one multi-map collection, perfect placements, all difficulties, no assists.
const reference=rows.map(r=>({...r,ms:[91500,122000,152500][S.modes.indexOf(r.mode)],misses:[],hints:0}))
const expected=[
 40,40,40,40,40,40,1800/122,0,183,
 100,3,0,3,3,3,100,100,0,
 3,1,1,30,100,3,3,90,1,
 0,0,0,0,0,3,72.5,0,72.5,
 72.5,50,100,72.5,72.5,72.5,72.5,100,89
]
expected.forEach((v,i)=>{
 const actual=S.score(i+1,reference,maps)
 assert(Math.abs(actual-v)<1e-8,S.names[i]+' '+actual+' expected '+v)
})
console.log('45 reference values passed')
