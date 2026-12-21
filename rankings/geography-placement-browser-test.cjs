// Browser regression test for the compiled web and Android game. Only local fixtures.
const assert=require('node:assert/strict'),{chromium}=require('playwright')
const file=process.argv[2]
assert(file,'Pass the compiled HTML path')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const context=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  await context.route('**/*',r=>r.request().url().startsWith('http://localhost:4168/')?r.fulfill({path:file,contentType:'text/html'}):r.abort())
  const page=await context.newPage(),errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('dialog',d=>d.accept())
  async function open(mode,id){
   await page.goto('http://localhost:4168/?game=usa')
   await page.selectOption('#mode',mode)
   await page.locator('.piece[data-id="'+id+'"]').tap()
   await page.locator('#map').scrollIntoViewIfNeeded()
  }
  async function nearOcean(){
   return page.evaluate(()=>{
    const r=map.getBoundingClientRect(),id=session.selected
    // Search around the selected shape, not the entire map.
    const b=paths[id].getBoundingClientRect()
    for(let y=Math.ceil(Math.max(b.top-18,r.top,0));y<Math.min(b.bottom+18,r.bottom,innerHeight);y+=1){
     for(let x=Math.ceil(Math.max(b.left-18,r.left,0));x<Math.min(b.right+18,r.right,innerWidth);x+=1){
      if(!map.contains(document.elementFromPoint(x,y)))continue
      if(document.elementFromPoint(x,y)?.closest('[data-state]'))continue
      if(paths[id].isPointInFill(mapPoint(x,y)))continue
      if(selectedNear(x,y)&&targetAt(x,y)===id)return [x,y]
     }
    }
    return null
   })
  }
  async function placeNear(id){
   let point=await nearOcean()
   if(!point){
    // A visible 48px microstate marker can cover the entire expanded coastline.
    // In that case a real touch on that marker should place the selected piece.
    const marker=page.locator('#microstateTarget')
    assert(await marker.isVisible(),id+' must offer a visible reachable touch target')
    const r=await marker.boundingBox()
    assert(r)
    point=[r.x+r.width/2,r.y+r.height/2]
   }
   const before=await page.locator('#miss').innerText()
   await page.touchscreen.tap(...point)
   assert.match(await page.locator('#count').innerText(),/^1\//)
   assert.equal(await page.locator('#miss').innerText(),before)
   await page.reload()
   assert.match(await page.locator('#count').innerText(),/^1\//)
  }
  await open('easy','HI')
  await placeNear('Hawaii')
  // Start a distinct game session in normal mode and focus on Rhode Island.
  await open('normal','RI')
  await page.evaluate(()=>zoom(.35,...geometry.RI.c))
  await page.locator('#map').scrollIntoViewIfNeeded()
  await placeNear('Rhode Island')
  // Pinch and one-finger pan must never consume the selected piece or add a miss.
  await open('easy','HI')
  const box=await page.locator('#map').boundingBox()
  assert(box)
  const cx=Math.round(box.x+box.width/2),cy=Math.round(box.y+box.height/2)
  const before=await page.evaluate(()=>({count:session.placed.size,miss:document.getElementById('miss').textContent}))
  const cdp=await context.newCDPSession(page)
  const touch=async(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(([x,y,id])=>({x,y,id}))})
  await touch('touchStart',[[cx-30,cy,1],[cx+30,cy,2]])
  await touch('touchMove',[[cx-55,cy,1],[cx+55,cy,2]])
  await touch('touchEnd',[[cx+55,cy,2]])
  await touch('touchEnd',[])
  await touch('touchStart',[[cx,cy,1]])
  await touch('touchMove',[[cx+35,cy+20,1]])
  await touch('touchEnd',[])
  assert.deepEqual(await page.evaluate(()=>({count:session.placed.size,miss:document.getElementById('miss').textContent})),before,'Pan/pinch never place or count a miss')
  assert.deepEqual(errors,[])
  console.log('PASS mobile expanded touch targets for Hawaii and Rhode Island; no misses; reload retains placement')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
