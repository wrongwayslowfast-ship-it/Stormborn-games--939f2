const assert=require('node:assert/strict'),fs=require('node:fs')
const {chromium}=require('playwright')
const server=require('http').createServer((q,r)=>{
 const js=q.url==='/sw.js'
 r.writeHead(200,{'Content-Type':js?'application/javascript':'text/html'})
 fs.createReadStream(js?'sw.js':'index.html').pipe(r)
}).listen(4186,'127.0.0.1')
const url='http://127.0.0.1:4186/'
const dir=fs.mkdtempSync('/tmp/planet-')
let ctx,p
const errors=[]
async function open(offline=false){
 if(ctx)await ctx.close()
 ctx=await chromium.launchPersistentContext(dir,{executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox'],viewport:{width:390,height:844},hasTouch:true})
 p=ctx.pages()[0]
 p.setDefaultTimeout(15000)
 p.on('dialog',d=>d.accept())
 p.on('pageerror',e=>{console.log(e.message);errors.push(e.message)})
 await ctx.setOffline(offline)
}
const go=async path=>p.goto(url+path)
const wallet=()=>p.evaluate(()=>World.totals().s.coins)
const play=async count=>p.evaluate(count=>{
 for(let i=0;i<count;i++){
  if(session.complete)document.getElementById('again').click()
  for(const b of [...document.querySelectorAll('.piece')]){
   b.click()
   document.querySelector('.slot[data-state="'+b.dataset.id+'"]').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter'}))
  }
  if(!session.complete)throw Error('Incomplete run')
 }
},count)
;(async()=>{
 try{
 await open()
 await go('')
 await p.evaluate(()=>navigator.serviceWorker.ready.then(()=>true))
 await ctx.setOffline(true)
 assert.equal(await wallet(),0)
 await go('?game=asia')
 await play(1)
 assert.equal(await wallet(),250)
 assert.equal(await p.evaluate(()=>World.totals().earned.length),0)
 await go('?game=vietnam')
 await play(1)
 assert.equal(await wallet(),500)
 await p.reload()
 assert.equal(await wallet(),500)
 await play(1)
 assert.equal(await wallet(),750)
 assert.equal(await p.evaluate(()=>World.totals().earned.length),1)
 await go('')
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.locator('#planet .main').tap()
 await p.waitForSelector('body[data-game="world"] .piece')
 await p.locator('.piece').tap()
 await p.tap('#hint')
 assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
 await p.locator('#microstateTarget').tap()
 assert.equal(await p.innerText('#count'),'1/237')
 await p.reload()
 assert.equal(await p.innerText('#count'),'1/237')
 await p.selectOption('#visitCountry','vietnam')
 assert.match(await p.innerText('#countryInfo'),/Placed/)
 console.log('Regional reward, unlock, replay, deferral, world placement, restart and revisit passed')
 const bad=await p.evaluate(()=>ids.filter(id=>!paths[id].isPointInFill(Object.assign(map.createSVGPoint(),{x:geometry[id].c[0],y:geometry[id].c[1]}))))
 assert.deepEqual(bad,[])
 await go('?game=palestine')
 await play(327)
 assert.equal(await wallet(),82500)
 console.log('330 geography completions, 82,500 coins')
 await go('')
 const click=async l=>p.evaluate(label=>{
 const b=[...document.querySelectorAll('#planet button')].find(b=>b.textContent===label)
 if(!b)throw Error('Missing '+label)
 b.click()
 },l)
 await click('Boxes')
 for(let k=0;k<5;k++){
  await p.evaluate(k=>{
   const box=()=>document.querySelectorAll('#planet .pgrid button')[k]
   for(let i=0;i<25&&!box().disabled;i++)box().click()
   if(!box().disabled)throw Error(document.querySelector('#planetNotice').innerText)
  },k)
 }
 assert.equal(await wallet(),100)
 console.log('All five tiers purchased via box UI')
 await click('Inventory')
 for(let k=0;k<5;k++){
  const tier=['Common','Uncommon','Rare','Epic','Legendary'][k]
  await click(tier)
  for(let j=0;j<10;j++){
   await p.evaluate(j=>document.querySelectorAll('#planet .pgrid button')[j].click(),j)
   if(!j){
    const tile=p.locator('[data-tile]').first(),i=await tile.getAttribute('data-tile')
    const target=p.locator('[data-target="'+i+'"]')
    await tile.dragTo(target,{timeout:5000})
    assert.equal(await p.locator('[data-tile="'+i+'"]').count(),0)
   }
   await p.evaluate(()=>{
    const tile=document.querySelector('[data-tile]')
    tile.click()
    document.querySelector('[data-target="'+((+tile.dataset.tile+1)%document.querySelectorAll('[data-target]').length)+'"]').click()
    if(!document.querySelector('#planetNotice').textContent.includes('different'))throw Error('Incorrect position accepted')
    while(document.querySelector('[data-tile]')){
     const b=document.querySelector('[data-tile]'),i=b.dataset.tile
     b.click()
     document.querySelector('[data-target="'+i+'"]').click()
     if(document.querySelector('[data-tile="'+i+'"]'))throw Error('Unable to fit '+i)
    }
   })
   await p.evaluate(()=>[...document.querySelectorAll('#planet button')].find(b=>b.textContent.startsWith('Place in ')).click())
   await p.evaluate(idx=>{
    const item=VietnamPack()[idx],id=item.locations[0].region
    if(idx===0){
     document.getElementById('regionPick').value='11'
     const button=[...document.querySelectorAll('#planet button')].find(b=>b.textContent==='Confirm placement')
     button.click()
     if(World.totals().s.items[item.id].location)throw Error('Accepted wrong region')
    }
    document.getElementById('regionPick').value=id
    document.querySelector('#planet .playarea button.main').click()
    if(World.totals().s.items[item.id].location.region!==id)throw Error('Wrong location')
   },k*10+j)
   await click('Inventory')
  }
  console.log('Completed',tier)
 }
 await open(true)
 await go('?planet=my')
 assert.equal(await p.evaluate(()=>Object.values(World.totals().s.items).filter(a=>a.location).length),50)
 assert.equal(await wallet(),100)
 await p.locator('.placed button').first().tap()
 await p.waitForSelector('#planet a')
 await go('?rankings=1')
 await p.selectOption('#swScope','me')
 await p.selectOption('#swMap','!earth')
 await p.selectOption('#swCategory','19')
 assert.match(await p.innerText('#swTable'),/1/)
 await p.click('#swTabs button:nth-child(3)')
 await p.fill('#swName','Sam')
 await p.click('#swNew')
 await p.waitForFunction(()=>typeof World!=='undefined'&&League.player.name==='Sam')
 assert.equal(await wallet(),0)
 assert.deepEqual(errors,[])
 console.log('All objects, source view, restart, Earth ranking and profile isolation passed')
 }finally{if(ctx)await ctx.close();server.close();fs.rmSync(dir,{recursive:true,force:true})}
})()
