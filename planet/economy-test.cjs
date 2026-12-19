const E=require('./economy.js'),assert=require('node:assert/strict')
const s=E.empty()
for(let i=0;i<400;i++)assert(E.earn(s,'vietnam','run'+i,true))
assert(!E.earn(s,'vietnam','run1',true))
assert.equal(s.coins,100000)
assert.equal(E.categories.length,40)
let pieces=0
for(const [tier,t] of E.config.tiers.entries()){
 const items=Array.from({length:10},(_,i)=>({id:1+tier*10+i,count:t.count,tier,version:1,collection:'VN',locations:[{country:'vietnam',region:'01'}]}))
 while(E.missing(s,items).length){
  const rev=s.revision
  E.buy(s,items,tier,rev)
  assert.throws(()=>E.buy(s,items,tier,rev))
 }
 assert.throws(()=>E.buy(s,items,tier,s.revision))
 for(const item of items){
  assert.throws(()=>E.place(s,item,'vietnam','01'))
  for(let i=0;i<t.count;i++){
   assert(!E.fit(s,item,i,i+1))
   assert(E.fit(s,item,i,i))
   assert(!E.fit(s,item,i,i))
   pieces++
  }
  s.placed.vietnam={world:true,id:'vietnam',misses:[]}
  assert.throws(()=>E.place(s,item,'vietnam','02'))
  E.place(s,item,'vietnam','01')
 }
}
assert.equal(pieces,650)
E.validate(JSON.parse(JSON.stringify(s)))
console.log('All 5 tiers, 50 objects, 650 pieces, balance',s.coins)
const demo=E.empty(),batch=[{id:900,tier:0,count:4,version:1,collection:'test'}]
E.earn(demo,'test','1',false)
E.config.duplicatePolicy='convert'
E.config.newPieceRate=0
E.config.tiers[0].duplicateRefund=2
E.buy(demo,batch,0,0)
assert.equal(E.odds(demo,batch,0).chance,50)
E.buy(demo,batch,0,1)
assert.equal(demo.coins,212)
assert.equal(demo.items[900].owned.length,3)
E.buy(demo,batch,0,2)
assert.equal(demo.items[900].owned.length,4)
