'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const game=require('../maps/asia.json'), addAsia=require('./add-asia.cjs');
const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
const out=addAsia(html,game);
const tags=[...out.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(m=>m[1]);
for(const s of tags)new vm.Script(s);
const ctx=vm.createContext({});vm.runInContext(tags[0],ctx);ctx.SGE.register(game);
const ids=Object.keys(game.names);assert.equal(ids.length,52);
for(const id of ids){const g=game.geometry[id];assert.ok(g.d.startsWith('M'));const [x,y,w,h]=g.b;assert.ok(x>=0&&y>=0&&w>0&&h>0&&x+w<=1000.01&&y+h<=635.01);}
const store={data:{},getItem(k){return this.data[k]},setItem(k,v){this.data[k]=v}};
for(const mode of ['easy','normal','hard']){const session=new ctx.SGE.PuzzleSession(game,{store});session.reset(mode);session.select(ids[0]);assert.equal(session.place(ids[1]),'miss');for(const id of ids){assert.ok(session.select(id));session.place(id);}assert.ok(session.complete);assert.equal(session.placed.size,52);const saved=new ctx.SGE.PuzzleSession(game,{store});assert.ok(saved.restore());assert.ok(saved.complete);assert.equal(saved.mode,mode);}
assert.ok(out.includes('href="?game=asia"'));assert.ok(out.includes('europeIds.push("asia")'));assert.ok(out.includes('href="?game=europe"'));assert.ok(out.includes('href="?game=south-america"'));
console.log('Asia: 52 shapes, syntax, all three difficulty sessions, misses, completion, restoration and library links passed.');
