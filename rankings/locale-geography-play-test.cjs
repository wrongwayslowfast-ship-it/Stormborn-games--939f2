// Isolated web/Android fixture. No live API, accounts or saved player data.
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const pack = require('./locale-master-geography-play.json')
const file=process.argv[2]
if(!file)throw Error('Pass compiled HTML path')
const plain=value=>value.replace(/[\u2066-\u2069]/g,'')
;(async()=>{
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'})
  await c.route('**/*',r=>r.request().url().startsWith('https://qa.worlds.invalid/')?r.fulfill({path:file,contentType:'text/html; charset=utf-8'}):r.abort())
  const p=await c.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.goto('https://qa.worlds.invalid/?game=usa')
  const translate=source=>p.evaluate(source=>window.StormbornTranslate(source),source)
  const same=async (selector,source,code)=>{
   const expected=await translate(source)
   if(code!=='en')assert.notEqual(expected,source,code+': '+source)
   const actual=await p.locator(selector).textContent()
   assert.equal(plain(actual.trim()),plain(expected),code+': '+selector)
  }
  for(const code of ['en',...Object.keys(pack)]){
   await p.locator('#swLanguage').selectOption(code)
   await p.evaluate(()=>reset())
   await same('#status','Drag a piece to the map, or tap a piece and then tap its location.',code)
   await same('#reset','New game',code)
   const {area,other,count}=await p.evaluate(()=>{const id=ids[0];setSelected(id);return {area:names[id],other:ids[1],count:ids.length-1}})
   await same('#selection','Selected: '+area,code)
   await same('#status','Place '+area+' on the map.',code)
   await p.locator('#hint').click()
   await same('#status','The highlighted area is '+area+'.',code)
   await p.evaluate(id=>place(id),other)
   await same('#status','Not quite — try another location for '+area+'.',code)
   await p.evaluate(()=>place(ids[0]))
   await same('#status',area+' fits! '+count+' states left.',code)
   assert.match(await p.locator('#count').innerText(),/^1\//)
   const dialogPromise=p.waitForEvent('dialog').then(async d=>{const message=d.message();await d.dismiss();return message})
   await p.locator('#mode').selectOption('normal')
   const prompt='Changing difficulty starts a new puzzle. Continue?'
   assert.equal(await dialogPromise,await translate(prompt))
   assert.equal(await p.locator('#mode').inputValue(),'easy')
   assert.match(await p.locator('#count').innerText(),/^1\//)
   const feedback=await p.evaluate(()=>{
    const raw=['Try placing Hawaii inside its map location.','Matches: 269 · Independent placements: 237 · Linked subareas: 32','Could not save. Check available storage and try again.','All 50 states placed in 2:10 with 3 misses. Great work! 4 assists · 130.000s Storage full. Ranking could not be saved.']
    return raw.map(s=>({s,t:window.StormbornTranslate(s)}))
   })
   for(const {s,t} of feedback)if(code!=='en')assert.notEqual(t,s,code+': '+s)
   assert.match(plain(feedback[3].t),/50/);assert.match(plain(feedback[3].t),/2:10/);assert.match(plain(feedback[3].t),/130\.000/)
   const label=await p.evaluate(()=>paths[ids[1]].getAttribute('aria-label'))
   if(code!=='en')assert.notEqual(label,await p.evaluate(()=>names[ids[1]]+' location'),code+': map accessibility')
   if(code!=='en')assert.notEqual(await p.title(),'United States Puzzle · Stormborn',code+': puzzle title')
  }
  // Translated button labels must not alter the zoom action.
  await p.goto('https://qa.worlds.invalid/?game=asia')
  await p.locator('#swLanguage').selectOption('vi')
  assert.notEqual(await p.locator('#neZoom').textContent(),'Zoom to piece')
  await p.evaluate(()=>setSelected(ids[0]))
  await p.locator('#neZoom').click()
  assert.equal(Math.round(await p.evaluate(()=>view[2])),220,'zoom to selected piece uses stable action')
  await p.evaluate(()=>showLibrary())
  await p.locator('#swLanguage').selectOption('ar')
  assert.equal(await p.title(),'Stormborn '+await translate('World Puzzles')+' · Mobile')
  assert.deepEqual(errors,[])
  console.log('PASS 24 languages: real puzzle selection, hint, miss, placement, retained save on canceled difficulty change, feedback, title and map aria-label; translated zoom action preserved')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
