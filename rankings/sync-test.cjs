const assert=require('node:assert/strict'),fs=require('node:fs')
const {chromium}=require('playwright')
const {handle}=require('./service.cjs')
const db=require('./service-test.cjs')()
const data=fs.readFileSync('index.html'),url='http://127.0.0.1:4192'
let submissions=0,accepted=0
const server=require('http').createServer(async(req,res)=>{
 if(req.url==='/sw.js'){res.writeHead(200,{'Content-Type':'application/javascript'});res.end(fs.readFileSync('sw.js'));return}
 if(req.method==='POST'){
  let raw=''
  for await(const chunk of req)raw+=chunk
  try{
   const q=JSON.parse(raw)
   // Model a slow connection. The open board must wait for the queued finish.
   if(q.action==='finish'&&!accepted)await new Promise(resolve=>setTimeout(resolve,1500))
   const result=await handle(db,q)
   if(q.action==='finish'){submissions++;if(result!=='duplicate')accepted++}
   res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(result))
  }catch(e){console.error(e);res.writeHead(400);res.end()}
 }else{res.writeHead(200,{'Content-Type':'text/html'});res.end(data)}
}).listen(4192,'127.0.0.1')
;(async()=>{
 const dir=fs.mkdtempSync('/tmp/sw-check-')
 let browser,p
 const errors=[]
 async function restart(){
  if(browser)await browser.close()
  browser=await chromium.launchPersistentContext(dir,{executablePath:'/usr/bin/chromium',args:['--no-sandbox'],viewport:{width:390,height:844}})
  p=browser.pages()[0]
  p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
  p.on('dialog',d=>d.accept())
  p.setDefaultTimeout(12000)
 }
 async function rankings(){
  await p.goto(url+'/?rankings=1')
  await p.waitForSelector('#swTable')
 }
 try{
  await restart()
  await rankings()
  await p.click('#swTabs button:nth-child(4)')
  await p.getByText('Optional online competition',{exact:true}).click()
  assert.equal(await p.inputValue('#swHost'),'https://stormborngames.netlify.app')
  await p.fill('#swHost',url)
  await p.selectOption('#swShare','world')
  await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
  await p.click('#swConnect')
  await browser.setOffline(true);await p.goto(url+"/?game=singapore")
  await browser.setOffline(true)
  async function place(){
   await p.evaluate(()=>{
    const b=document.querySelector('.piece')
    b.click();document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
   })
  }
  await place()
  await restart()
  await browser.setOffline(true);await p.goto(url+"/?game=singapore")
  assert.equal(await p.innerText('#count'),'1/5')
  await browser.setOffline(true)
  await p.evaluate(()=>document.querySelector(".piece").click())
  await p.waitForTimeout(650)
  for(let i=0;i<4;i++)await place()
  assert.equal(await p.innerText('#count'),'5/5')
  assert.equal(await p.evaluate(()=>Sync.pending(League.player).length),1)
  assert.equal(submissions,0)
  const other=await browser.newPage()
  await other.goto(url+'/?rankings=1')
  await other.selectOption('#swScope','online')
  await other.waitForFunction(()=>document.querySelector('#swNote').textContent.includes('1 pending'))
  await browser.setOffline(false)
  await p.waitForFunction(()=>Sync.pending(League.player).length===0)
  await other.waitForSelector('#swTable .sw-row')
  assert.doesNotMatch(await other.innerText('#swNote'),/pending|offline/)
  await other.close()
  assert.equal(accepted,1);assert.equal(submissions,1)
  await rankings()
  await p.selectOption('#swScope','online')
  await p.waitForSelector('#swTable .sw-row')
  await browser.setOffline(true)
  await p.waitForFunction(()=>document.querySelector('#swNote').textContent.includes('offline'))
  assert.match(await p.innerText('#swNote'),/Last sync/)
  await p.goto(url+'/?game=world&place=singapore')
  await p.click('#hint')
  await p.click('#microstateTarget')
  assert.equal(await p.innerText('#count'),'1/199')
  assert.equal(await p.evaluate(()=>Sync.pending(League.player).length),1)
  await browser.setOffline(false)
  await p.waitForFunction(()=>Sync.pending(League.player).length===0)
  assert.equal(accepted,2);assert.equal(submissions,2)
  await rankings()
  await p.selectOption('#swScope','online')
  await p.selectOption('#swMap','!earth')
  await p.selectOption('#swCategory','19')
  await p.waitForSelector('#swTable .sw-row')
  assert.equal(await p.innerText('#swTable strong'),'1')
  await p.click('#swTabs button:nth-child(3)')
  await p.getByText('Device backup and restore',{exact:true}).click()
  await p.click('#swBackup')
  const backup=await p.inputValue('#swData')
  assert(!backup.includes('token')&&!backup.includes('sw.identity.'))
  await browser.setOffline(false)
  await p.evaluate(()=>{Sync.disable();localStorage.clear()})
  await rankings()
  assert.match(await p.innerText('#swProgress'),/^0 /)
  await p.click('#swTabs button:nth-child(3)')
  await p.getByText('Device backup and restore',{exact:true}).click()
  await p.fill('#swData',backup)
  await p.click('#swRestore')
  await p.waitForFunction(()=>document.querySelector('#swProgress').textContent.startsWith('1 /'))
  assert.equal(accepted,2);assert.equal(submissions,2)
  assert.equal(await p.evaluate(()=>World.totals().placed.length),1)
  assert.deepEqual(errors,[])
  console.log('Browser restart, offline queue, reconnect, cached ranking timestamp, backup and restore passed')
 }finally{if(browser)await browser.close();server.close();fs.rmSync(dir,{recursive:true,force:true})}
})()
