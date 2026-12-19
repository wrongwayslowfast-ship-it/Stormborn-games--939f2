// Isolated browser regression tests. All requests go to an in-memory test board.
const assert=require('node:assert/strict')
const {chromium}=require('playwright')
const {handle}=require('./service.cjs')
const db=require('./service-test.cjs')()
const origin='http://localhost:4198'
const html=require('node:fs').readFileSync('index.html')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const p=await browser.newPage({viewport:{width:360,height:800},hasTouch:true})
  const errors=[],requests=[]
  let failRank=false,failFirst=true
  p.setDefaultTimeout(10000)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('dialog',dialog=>dialog.accept())
  await p.route('**/*',async route=>{
   const req=route.request()
   if(!req.url().startsWith(origin+'/'))return route.abort()
   if(req.method()==='GET')return route.fulfill({body:html,contentType:'text/html'})
   const q=req.postDataJSON()
   requests.push(q.action)
   if(q.action==='rank'&&failRank||q.action==='finish'&&q.name==='First'&&failFirst)
    return route.fulfill({status:503})
   return route.fulfill({json:await handle(db,q)})
  })
  await p.goto(origin+'/?rankings=1')
  await p.tap('#swTabs button:nth-child(4)')
  await p.tap('#swCreate')
  const group=await p.inputValue('#swCode')
  assert.match(group,/^[a-f0-9]{24}$/)
  await p.getByText('Optional online competition',{exact:true}).tap()
  assert.equal(await p.inputValue('#swShare'),'group')
  assert.deepEqual(requests,[])
  await p.fill('#swHost',origin)
  await p.tap('#swConnect')
  const card={v:1,tag:'d'.repeat(24),audience:group,name:'Family',rows:[]}
  await p.fill('#swCard',JSON.stringify(card))
  await p.tap('#swImport')
  assert.match(await p.innerText('#swMessage'),/Card saved/)
  await p.tap('#swLeave')
  assert.match(await p.innerText('#swMessage'),/Stop group sharing/)
  assert.equal(await p.evaluate(g=>League.get('cards.solo.'+g,[]).length,group),1)
  assert.equal(await p.evaluate(()=>Sync.settings().scope),group)

  // The first queued profile's service is unavailable. The second must still upload.
  await p.evaluate(async()=>{
   const {player,profiles,uid,put}=League
   const first={id:uid(),name:'First',group:player.group}
   profiles.unshift(first)
   put('sync.'+first.id,{...Sync.settings(),token:uid()+uid(),consent:uid()})
   for(const profile of profiles){
    const run={uid:uid(),consent:Sync.settings(profile).consent,id:'singapore',mode:'easy',end:Date.now(),
     ms:5000,hints:0,misses:[],first:true,events:[0,1,2,3,4].map(i=>[i,i,(i+1)*1000])}
    put('queue.'+profile.id,[run])
   }
   await Sync.flush()
  })
  const queues=()=>p.evaluate(()=>League.profiles.map(profile=>Sync.pending(profile).length))
  assert.deepEqual(await queues(),[1,0])
  await p.tap('#swTabs button:first-child')
  await p.selectOption('#swScope','online')
  await p.waitForSelector('#swTable .sw-row')
  assert.match(await p.innerText('#swNote'),/Private group/)
  assert.equal(await p.locator('#swTable .sw-row').count(),1)
  failFirst=false
  failRank=true
  await p.tap('#swRefresh')
  await p.waitForFunction(()=>document.querySelector('#swNote').textContent.includes('Cannot refresh'))
  assert.equal(await p.locator('#swTable .sw-row').count(),1)
  assert.deepEqual(await queues(),[0,0])
  failRank=false
  // Android can return to the foreground without a browser online event.
  await p.evaluate(()=>window.dispatchEvent(new Event('focus')))
  await p.waitForFunction(()=>document.querySelectorAll('#swTable .sw-row').length===2)
  assert.doesNotMatch(await p.innerText('#swNote'),/Cannot refresh/)
  assert.equal(requests.filter(a=>a==='finish').length,3)
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  await p.context().setOffline(true)
  await p.waitForFunction(()=>document.querySelector('#swRefresh').disabled)
  assert.match(await p.innerText('#swNote'),/offline/)
  assert.equal(await p.locator('#swTable .sw-row').count(),2)
  assert.deepEqual(errors,[])
  console.log('Private selection, blocked leave, profile retries, cached standings and touch refresh passed')
 }finally{await browser.close()}
})()
