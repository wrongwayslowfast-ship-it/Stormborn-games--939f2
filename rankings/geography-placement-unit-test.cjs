const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync('scripts/geography-placement.js','utf8')
const island={x:20.5,y:20.5,r:.1}
let scale=1,direct=null,strokeCalls=0,hasCanvas=true
const distance=(x,y)=>Math.hypot(x-island.x,y-island.y)
const p={isPointInFill:q=>distance(q.x,q.y)<=island.r,getAttribute:()=> 'island'}
class Path2D{constructor(d){assert.equal(d,'island')}}
const ctx={isPointInStroke(outline,x,y){strokeCalls++;assert(outline instanceof Path2D);assert.equal(this.lineJoin,'round');return Math.abs(distance(x,y)-island.r)<=this.lineWidth/2;}}
const session={selected:'HI',mode:'easy',placed:new Set()}
const map={getBoundingClientRect:()=>({left:0,top:0,right:500,bottom:500}),getScreenCTM:()=>({a:scale,b:0})}
const document={elementFromPoint:()=>direct&&({closest:()=>({dataset:{state:direct}})}),createElement:()=>({getContext:()=>hasCanvas?ctx:null})}
const near=vm.runInNewContext(source+'\nselectedNear',{session,paths:{HI:p},map,document,Path2D,mapPoint:(x,y)=>({x:x/scale,y:y/scale})})
assert(near(20.5,20.5),'Exact fill')
assert(near(33.2,29),'Very small detached island within easy radius')
assert(!near(45,20.5),'No unlimited tolerance')
session.mode='normal';assert(near(28,20.5));assert(!near(33.2,29))
scale=4;assert(near(89,82));assert(!near(96,82),'Constant screen-pixel tolerance while zoomed')
direct='neighbor';assert(!near(89,82),'Other unplaced land wins')
session.placed.add('neighbor');assert(!near(89,82),'Other placed land wins')
direct=null;session.mode='hard';assert(!near(89,82));assert(near(82,82),'Hard mode exact fill')
session.placed.add('HI');assert(!near(82,82),'Already completed selection ignored')
session.placed.delete('HI');session.selected=null;assert(!near(82,82))
session.selected='HI';session.mode='easy';assert(!near(-1,82),'No outside-map placement')
assert(strokeCalls>=5)
scale=1;hasCanvas=false
const fallback=vm.runInNewContext(source+'\nselectedNear',{session,paths:{HI:p},map,document,Path2D:undefined,mapPoint:(x,y)=>({x,y})})
assert(fallback(18.5,20.5),'Conservative old WebView fallback')
assert(!fallback(50,20.5),'Fallback remains bounded')
console.log('PASS geography hit tests: tiny island, 18px/9px radius, zoom, placed/unplaced neighbor, hard mode, completed selection, outside map')
