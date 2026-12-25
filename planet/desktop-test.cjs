const {webkit,chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const engine=process.argv[2]==='webkit'?webkit:chromium
const data=fs.readFileSync('index.html')
const port=engine===webkit?4187:4188,url='http://127.0.0.1:'+port+'/'
const server=require('http').createServer((req,res)=>{
 const worker=req.url==='/sw.js'
 res.writeHead(200,{'Content-Type':worker?'application/javascript':'text/html'})
 res.end(worker?fs.readFileSync('sw.js'):data)
}).listen(port,'127.0.0.1')
;(async()=>{
 let b
 try{
 b=await engine.launch(engine===webkit?{executablePath:process.env.WEBKIT_BIN}:{executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 const p=await b.newPage({viewport:{width:1280,height:880}})
 const errors=[]
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 p.on('dialog',d=>d.accept())
 await p.goto(url+'?game=vietnam')
 await p.evaluate(()=>{
  for(const b of [...document.querySelectorAll('.piece')]){
   b.click()
   document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
  }
 })
 await p.click('#placeNow')
 await p.waitForSelector('body[data-game=world]')
 await p.click('#hint')
 await p.click('#microstateTarget')
 assert.equal(await p.innerText('#count'),'1/199')
 await p.click('#library')
 await p.locator('#planet').getByText('Boxes',{exact:true}).click()
 await p.locator('#planet .pgrid button').first().click()
 await p.locator('#planet .pgrid button').first().click()
 await p.locator('#planet').getByText('Inventory',{exact:true}).click()
 await p.locator('#planet .pgrid button').first().click()
 const n=await p.locator('[data-tile]').count()
 assert(n>0)
 const first=p.locator('[data-tile]').first(),id=await first.getAttribute('data-tile')
 await first.dragTo(p.locator('[data-target="'+id+'"]'))
 assert.equal(await p.locator('[data-tile]').count(),n-1)
 const backup=await p.evaluate(()=>Backup.prepare())
 await p.goto(url+'?rankings=1')
 await p.evaluate(()=>localStorage.clear())
 await p.click('#swTabs button:nth-child(3)')
 await p.getByText('Device backup and restore',{exact:true}).click()
 await p.fill('#swData',backup)
 await p.click('#swRestore')
 await p.waitForFunction(()=>document.querySelector('#planet .money')?.textContent.includes('210'))
 assert.equal(await p.evaluate(()=>World.totals().placed.length),1)
 assert.equal(await p.evaluate(()=>Object.values(World.totals().s.items).reduce((a,i)=>a+i.fixed.length,0)),1)
 assert.deepEqual(errors,[])
 console.log(engine.name(),'desktop placement, purchase, drag and backup passed')
 }finally{if(b)await b.close();server.close()}
})()
