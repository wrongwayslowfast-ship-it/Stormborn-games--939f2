import assert from 'node:assert/strict'
import {inventoryPages,changedPages,applyPages} from './inventory-pages.mjs'
const items=Object.fromEntries(Array.from({length:9850},(_,i)=>[100001+i,{owned:[0,1],completed:false}]))
assert.equal(Object.keys(inventoryPages(items)).length,985)
const next=structuredClone(items);next[100001].completed=true
const delta=changedPages(items,next)
assert.equal(Object.keys(delta).length,1)
assert.deepEqual(applyPages(items,delta),next)
assert.equal(items[100001].completed,false)
for(let i=100001;i<=100010;i++)delete next[i]
assert.deepEqual(applyPages(items,changedPages(items,next)),next)
assert.throws(()=>applyPages(items,{'10000':{'200001':{}}}))
assert.deepEqual(changedPages(items,structuredClone(items)),{})
console.log('PASS 9850 records, 985 pages, single-page delta, deletion and invalid page rejection')
