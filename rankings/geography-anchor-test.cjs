// Audit all SVG placement targets using Chromium's actual fill rules, not bounding-box centers.
// Optional --repair writes proposed anchor-only corrections for review; never changes saved games.
const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict')
const [file,repair]=process.argv.slice(2);assert(file)
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 try{
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true})
 await p.route('**/*',r=>r.request().isNavigationRequest()?r.fulfill({path:file,contentType:'text/html'}):r.abort())
 const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.goto('https://geography-audit.invalid/')
 const result=await p.evaluate(repair=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  svg.style.cssText='position:absolute;left:-10000px'
  document.body.append(svg)
  const slot=document.createElementNS(svg.namespaceURI,'path')
  svg.append(slot);slot.setAttribute('fill-rule','evenodd')
  const point=svg.createSVGPoint()
  function inside(x,y){point.x=x;point.y=y;return slot.isPointInFill(point)}
  // Interior anchor search with native SVG winding and adaptive boxes.
  function fix(){
   const box=slot.getBBox(),{x,y,width:w,height:h}=box
   let best=null,bestScore=-1
   for(let res of [24,60,120]){
    for(let i=0;i<res;i++)for(let j=0;j<res;j++){
     const cx=x+(i+.5)*w/res,cy=y+(j+.5)*h/res
     if(!inside(cx,cy))continue
     let lo=0,hi=Math.min(w,h)/2
     for(let k=0;k<7;k++){
      const d=(lo+hi)/2
      if([0,1,2,3,4,5,6,7].every(a=>inside(cx+d*Math.cos(a*Math.PI/4),cy+d*Math.sin(a*Math.PI/4))))lo=d
      else hi=d
     }
     if(lo>bestScore){best=[cx,cy];bestScore=lo}
    }
    if(best)break
   }
   if(!best)return null
   const rounded=best.map(n=>Math.round(n*1000)/1000)
   return inside(...rounded)?rounded:best
  }
  function audit(g){
   const bad=[],corrections={}
   for(const [id,m] of Object.entries(g.geometry)){
    slot.setAttribute('d',m.d)
    if(!inside(...m.c)){
     bad.push({map:g.id,id,name:g.names[id],c:m.c})
     if(repair){const q=fix();if(q)corrections[id]=q}
    }
   }
   return {bad,corrections,count:Object.keys(g.geometry).length}
  }
  const world=audit(World.game),maps=SGE.list().map(g=>({id:g.id,...audit(g)}))
  return {world,regions:maps.length,regionPieces:maps.reduce((n,m)=>n+m.count,0),regionBad:maps.flatMap(m=>m.bad),corrections:Object.fromEntries(maps.filter(m=>Object.keys(m.corrections).length).map(m=>[m.id,m.corrections]))}
 },!!repair)
 assert.deepEqual(errors,[])
 const corrections=Object.values(result.corrections).reduce((n,m)=>n+Object.keys(m).length,0)
 console.log(JSON.stringify({worldPieces:result.world.count,worldInvalid:result.world.bad,registeredPuzzles:result.regions,regionalPieces:result.regionPieces,regionalInvalid:result.regionBad.length,corrections}))
 assert.equal(result.world.count,237);assert.deepEqual(result.world.bad,[]);assert.equal(result.regions,246);assert.equal(result.regionPieces,3574)
 if(repair){assert.equal(corrections,result.regionBad.length);fs.writeFileSync(repair,JSON.stringify(result.corrections,null,2)+'\n')}
 else assert.deepEqual(result.regionBad,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
