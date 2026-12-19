// Run with Node, Playwright and Chromium from the repository root.
const {chromium}=require('playwright'), assert=require('assert')
;(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
const data=require('fs').readFileSync('index.html'),url='http://127.0.0.1:4173/'
const server=require('http').createServer((q,r)=>{r.writeHead(200,{'Content-Type':'text/html'});r.end(data)}).listen(4173,'127.0.0.1')
try{
 const errors=[]
 async function page(){
 const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true})
 p.on('pageerror',e=>{errors.push(e.message);console.log('ERROR',e.message)})
 p.on('dialog',d=>d.accept())
 p.setDefaultTimeout(6000)
 return p
 }
 const p=await page()
 await p.goto(url+'?rankings=1')
 console.log(await p.locator('#swTable').innerText(),await p.locator('#swProgress').innerText())
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 const play=async p=>{
 await p.goto(url+'?game=singapore')
 await p.locator('.piece').first().tap()
 await p.locator('#hint').tap()
 await p.reload()
 await p.evaluate(()=>{
 for(const b of [...document.querySelectorAll('.piece')]){
 b.click()
 document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
 }
 })
 console.log(await p.locator('#wintext').innerText())
 await p.getByText('View rankings',{exact:true}).click()
 await p.waitForSelector('#swPanel')
 }
 await play(p)
 assert.match(await p.locator('#swProgress').innerText(),/^1 /)
 await p.locator('#swCategory').selectOption('4')
 assert.match(await p.locator('#swTable').innerText(),/No qualifying/)
 await p.getByText('Groups',{exact:true}).click()
 await p.click('#swCreate')
 const code=await p.inputValue('#swCode')
 await p.click('#swExport')
 const card=await p.inputValue('#swCard')
 console.log('Card length',card.length)
 const q=await page()
 await q.goto(url+'?rankings=1')
 await q.getByText('Groups',{exact:true}).click()
 await q.fill('#swCode',code);await q.click('#swJoin')
 await q.fill('#swCard',card);await q.click('#swImport')
 console.log(await q.innerText('#swMessage'))
 await q.click('#swTabs button:first-child');await q.selectOption('#swScope','group')
 assert.match(await q.innerText('#swTable'),/imported/)
 await p.getByText('Players',{exact:true}).click()
 await p.fill('#swName','Lake');await p.click('#swNew')
 await p.waitForFunction(()=>document.querySelector('#swWho').innerText.includes('Lake'))
 assert.match(await p.innerText('#swProgress'),/^0 /)
 await play(p)
 await p.selectOption('#swScope','family')
 console.log(await p.innerText('#swTable'))
 assert.equal(await p.locator('#swTable .sw-row').count(),2)
 await p.click('#swDaily');await p.waitForSelector('#gameScreen')
 console.log('Daily',await p.title(),await p.inputValue('#mode'))
 const order=await p.evaluate(()=>session.order)
 await q.click('#swDaily');await q.waitForSelector('#gameScreen')
 assert.deepEqual(await q.evaluate(()=>session.order),order)
 await p.reload();assert.deepEqual(await p.evaluate(()=>session.order),order)
 const legacy=await page()
 await legacy.goto(url)
 await legacy.evaluate(()=>{
  localStorage.setItem('stormborn.record.canada.easy',JSON.stringify({seconds:42,misses:0}))
  let save={version:1,mode:'easy',order:Object.keys(SGE.get('canada').names),misses:0}
  delete save.run;delete save.ms;save.placed=[save.order[0]];save.elapsed=16
  localStorage.setItem('sge.session.v1.canada',JSON.stringify(save))
 })
 await legacy.goto(url+'?game=canada')
 assert.equal(await legacy.innerText('#count'),'1/13')
 assert.equal(await legacy.innerText('#time'),'0:16')
 await legacy.goto(url+'?rankings=1')
 assert.match(await legacy.innerText('#swProgress'),/^1 /)
 await legacy.click('#swTabs button:nth-child(2)')
 assert.match(await legacy.textContent('#swPassport'),/0:42/)
 console.log('Legacy progress, passport and daily shuffle passed')
 assert.deepEqual(errors,[])
}finally{await b.close();server.close()}
})()
