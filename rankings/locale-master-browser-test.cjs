// Run from a Netlify-equivalent local build. All production requests are mocked.
const assert=require('node:assert/strict')
const path=require('node:path')
const {chromium}=require('playwright')
const dynamic=require('./locale-master-dynamic.json')
const home=require('./locale-master-home.json')
const base='https://stormborngames.netlify.app'
const lose='Replace all local profiles, groups, statistics and progress with this backup?'
const purchase='Spend 20 coins for Canada · Common · 4 draws · first new, then 25% new · repeats return 3 coins? Each missing piece has a 40% chance.'
const restore='Restored: 1,500 coins · 6 completed maps · 5 countries placed.'
const keys=['sw.profiles','sw.active']
const stripBidi=v=>v.replace(/[\u2066-\u2069]/g,'')
const substitute=(str,opts)=>str.replace(/\{(\w+)\}/g,(_,key)=>opts[key])
async function main(){
 const browser=await chromium.launch({executablePath:process.env.CHROMIUM_BINARY||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},serviceWorkers:'block'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.route('**/*',route=>{
   if(new URL(route.request().url()).origin===base&&new URL(route.request().url()).pathname==='/')
    return route.fulfill({path:path.join(__dirname,'../dist/index.html'),contentType:'text/html; charset=utf-8'})
   return route.abort()
  })
  await page.goto(base+'/',{waitUntil:'domcontentloaded'})
  const picker=page.locator('#swLanguage')
  await picker.selectOption('en')
  await page.locator('#swOpen').click()
  await page.locator('#swTabs button').nth(2).click()
  await page.locator('#swPlayers details summary').click()
  await page.locator('#swBackup').click()
  const backup=await page.locator('#swData').inputValue()
  assert.ok(JSON.parse(backup).entries['sw.profiles'].length)
  const getStore=()=>page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),keys)
  const before=await getStore()
  await page.evaluate(()=>{
   const node=document.createElement('img')
   node.id='localization-attribute-fixture'
   for(const key of ['alt','aria-description','aria-valuetext'])node.setAttribute(key,'Finish another geography puzzle for 250 coins.')
   document.body.append(node)
  })
  const image=page.locator('#localization-attribute-fixture')

  for(const [code,strings] of Object.entries(dynamic)){
   await picker.selectOption(code)
   const newHomeKeys=Object.keys(home[code]).filter(k=>!k.includes('{')&&home[code][k]!==k)
   const newHomeSources=[...newHomeKeys,'Daily · Madagascar · normal →','13 countries and territories']
   const newHomeTranslated=await page.evaluate(values=>values.map(value=>window.StormbornTranslate(value)),newHomeSources)
   for(let i=0;i<newHomeSources.length;i++)assert.notEqual(newHomeTranslated[i],newHomeSources[i],code+': untranslated '+newHomeSources[i])
   assert.match(stripBidi(newHomeTranslated.at(-1)),/13/)
   assert.ok(!stripBidi(await page.locator('#swDaily').textContent()).startsWith('Daily · '),code+': visible Daily label')
   const msgs=await page.evaluate(values=>values.map(value=>window.StormbornTranslate(value)),[
    purchase,restore,'Finish another geography puzzle for 250 coins.',
    'Received Banff #2 · repeat +4','Permanently place Banff in Alberta?',
    'Current invite code · 0123456789abcdef12345678',
   ])
   const readable=msgs.map(stripBidi)
   assert.notEqual(readable[0],purchase,code+' untranslated purchase')
   assert.ok(['20','25','3','40'].every(n=>readable[0].includes(n)),code+' lost purchase amounts')
   assert.equal(readable[1],substitute(strings['Restored: {coins} coins · {maps} completed maps · {countries} countries placed.'],{coins:'1,500',maps:'6',countries:'5'}),code)
   assert.equal(readable[2],substitute(strings['Finish another geography puzzle for {coins} coins.'],{coins:'250'}),code)
   for(const attr of ['alt','aria-description','aria-valuetext'])assert.equal(stripBidi(await image.getAttribute(attr)),readable[2],code+': '+attr)
   assert.ok(readable[3].includes('Banff #2')&&readable[3].includes('4'),code+' changed collectible name or reward')
   assert.equal(readable[4],substitute(strings['Permanently place {name} in {place}?'],{name:'Banff',place:'Alberta'}),code)
   assert.ok(!readable[5].startsWith('Current invite code')&&readable[5].endsWith('0123456789abcdef12345678'),code+' invite code')
   if(['ar','fa','he'].includes(code))assert.ok(msgs[5].includes('⁨0123456789abcdef12345678⁩'),code+' invite code isolation')
   const confirmPromise=page.waitForEvent('dialog').then(async dlg=>{
    assert.equal(dlg.type(),'confirm')
    const text=dlg.message();await dlg.dismiss();return text
   })
   await page.locator('#swRestore').click()
   assert.equal(await confirmPromise,await page.evaluate(v=>window.StormbornTranslate(v),lose))
   assert.notEqual(await page.evaluate(v=>window.StormbornTranslate(v),lose),lose,code+' untranslated backup prompt')
   assert.deepEqual(await getStore(),before,code+' dismissal changed local player state')
  }
  await picker.selectOption('en')
  assert.equal(await page.evaluate(v=>window.StormbornTranslate(v),purchase),purchase)
  assert.deepEqual(errors,[])
  console.log('24 locales: backup confirmation dismissed without changing player state, structured box/reward/restore messages, immutable proper names/numbers, English round trip.')
 }finally{await browser.close()}
}
main().catch(err=>{console.error(err);process.exitCode=1})

