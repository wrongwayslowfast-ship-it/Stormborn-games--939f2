const {chromium}=require('playwright'), assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
try{
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true});
p.setDefaultTimeout(5000)
p.on('pageerror',e=>console.log(e.message))
const server=require('http').createServer((q,r)=>{if(q.url==='/sw.js'){r.writeHead(200,{'Content-Type':'application/javascript'});r.end(require('fs').readFileSync('sw.js'));return}r.writeHead(200,{'Content-Type':'text/html'});r.end(data)}).listen(4169,'127.0.0.1');server.unref()
const data=require('fs').readFileSync(process.env.WORLDS_WEB_HTML||'/tmp/worlds-web-test.html'),url='http://127.0.0.1:4169/'
await p.goto(url)
const levels=await p.evaluate(()=>[...document.querySelectorAll('a[href^="?game"]')].map(a=>a.href).concat(location.origin+'/?game=usa'))
assert.equal(new Set(levels).size,246)
await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
await p.context().setOffline(true)
const play=async (page,link)=>{
 await page.goto(link)
 return page.evaluate(()=>{
 if(game.id!==new URLSearchParams(location.search).get("game"))throw Error(location.search)
 const pieces=[...document.querySelectorAll('.piece')]
 if(!pieces.length)throw Error('empty')
 for(let btn of pieces){
 btn.click()
 const slot=document.querySelector('.slot[data-state="'+btn.dataset.id+'"]')
 slot.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))
 if(!slot.classList.contains('done'))throw Error(btn.ariaLabel)
 }
 if(document.querySelector('#win').classList.contains('hidden')||document.querySelector('.piece'))throw Error('completion')
 return [document.title.split(' Puzzle')[0],pieces.length]
 })
}
p.on('console',m=>{if(m.type()==='warning') console.log(m.text())})
for(const link of levels) console.log(...await play(p,link))
assert.equal(await p.evaluate(()=>League.get('runs.solo',[]).length),246)
assert.equal(await p.evaluate(()=>World.totals().earned.length),237)
assert.equal(await p.evaluate(()=>World.totals().s.coins),61500)
await play(p,url+'?game=world')
await p.reload()
assert.equal(await p.innerText('#count'),'237/237')
assert.equal(await p.evaluate(()=>World.totals().s.coins),61500)
assert.equal(await p.evaluate(()=>League.get('runs.solo',[]).length),246)
console.log('World completed and restored without duplicate rewards')
}finally{await b.close()}
})()
