const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--no-sandbox']})
 try{
  const context=await browser.newContext()
  await context.route('https://worlds.test/**',r=>r.fulfill({contentType:r.request().url().endsWith('.js')?'text/javascript':'text/html',body:fs.readFileSync(r.request().url().endsWith('.js')?'storage/website-lab.js':'storage/website-lab.html')}))
  const page=await context.newPage();await page.goto('https://worlds.test/storage-lab.html')
  const result=await page.evaluate(async()=>{
   const w={coins:1500,placed:{usa:{},vietnam:{}},items:{}}
   for(let i=0;i<10000;i++){const count=[4,8,12,16,25][Math.floor(i/10)%5],owned=Array.from({length:count},(_,j)=>j);w.items[200001+Math.floor(i/50)*1000+i%50]={count,owned,fixed:owned,version:1}}
   localStorage.setItem('sw.profiles',JSON.stringify([{id:'solo',name:'Test',group:'secret'}]))
   localStorage.setItem('sw.planet.solo',JSON.stringify(w))
   localStorage.setItem('sw.progress.link.v1','private-credential')
   const before=JSON.stringify(localStorage),snap=LibraryPilot.capture()
   const r=await LibraryPilot.copy(snap),copy=await LibraryPilot.restore()
   const first=[...LibraryPilot.organize(snap).keys()].find(k=>k.includes('/inventory/'))
   return {pages:r.pages,items:Object.keys(copy.snapshot.entries['sw.planet.solo'].items).length,equal:LibraryPilot.canonical(snap)===LibraryPilot.canonical(copy.snapshot),unchanged:before===JSON.stringify(localStorage),privateExcluded:!JSON.stringify(copy).includes('private-credential')&&!JSON.stringify(copy).includes('secret'),pageSize:Object.keys((await LibraryPilot.readPage(first)).value).length}
  })
  assert.equal(result.items,10000);assert(result.equal&&result.unchanged&&result.privateExcluded);assert.equal(result.pageSize,10);assert.equal(result.pages,1002)
  await page.reload();await page.click('#read');await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('reopened'))
  assert.match(await page.locator('#result').innerText(),/10000/)
  await page.evaluate(()=>localStorage.removeItem('sw.profiles'))
  await page.click('#copy')
  await page.waitForFunction(()=>document.querySelector('#status').textContent.includes('Original game save unchanged'))
  assert.match(await page.locator('#result').innerText(),/10000/)
  console.log('PASS website IndexedDB library',JSON.stringify(result))
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
