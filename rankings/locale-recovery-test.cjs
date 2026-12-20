// After a Netlify-equivalent build, run:
// NODE_PATH=… CHROMIUM_BINARY=… node rankings/locale-recovery-test.cjs
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const path = require('node:path')
const pack = require('./locale-recovery.json')
const scoringPack = require('./locale-scoring.json')
const heritagePack = require('./locale-heritage.json')
const themesPack = require('./locale-master-field-themes.json')
const accessibilityPack = require('./locale-accessibility.json')
const localeKey='stormborn.interface.language'
const base='https://stormborngames.netlify.app'
const homeTitle='Restore your game in the Android app'
const noProgress='No saved progress in this browser for the selected player. Open this page in the browser that shows your coins.'
const fallbackTitle='Open Stormborn Worlds'
const returnToSave='Return to your original game save'
const sync='Enable private online sync'
const locales=['en',...Object.keys(pack)]
const get=(locale,key)=>locale==='en'?key:pack[locale][key]
async function text(page,locator,expected){
 assert.equal((await page.locator(locator).innerText()).trim(),expected)
}
async function main(){
 assert.equal(locales.length,24)
 for(const locale of locales)for(const key of [homeTitle,noProgress,fallbackTitle,returnToSave,sync])
  assert.ok(get(locale,key),locale+': '+key)
 const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_BINARY||'/usr/bin/chromium',args:['--no-sandbox']
 })
 try {
 const context=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:'block'})
 const paths={'/':'index.html','/restore-app.html':'restore-app.html','/app-link.html':'app-link.html'}
 // Exercise the real origin guards locally by fulfilling only these requests
 // using local build files. No network or production save calls are allowed.
 await context.route('**/*',async r=>{
  const url=new URL(r.request().url())
  const file=url.origin===base&&paths[url.pathname]
  if(!file)return r.abort()
  return r.fulfill({path:path.join(__dirname,'../dist',file),contentType:'text/html; charset=utf-8'})
 })
 const page=await context.newPage()
 await page.addInitScript(k=>{
  if(!localStorage.getItem(k))localStorage.setItem(k,'de')
 },localeKey)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(base+'/restore-app.html',{waitUntil:'domcontentloaded'})
 const picker=page.locator('#restoreToolbar #swLanguage')
 await picker.waitFor()
 assert.equal(await picker.locator('option').count(),24)
 for(const locale of locales){
  await picker.selectOption(locale)
  await text(page,'#appRestore h1',get(locale,homeTitle))
  await text(page,'#restoreInfo',get(locale,noProgress))
  assert.equal(await page.title(),get(locale,homeTitle))
  assert.equal(await page.locator('html').getAttribute('dir'),['ar','fa','he'].includes(locale)?'rtl':'ltr')
 }
 await picker.selectOption('vi')
 await page.goto(base+'/',{waitUntil:'domcontentloaded'})
 assert.notEqual((await page.locator('#swCloudEnable').textContent()).trim(),sync)
 await page.goto(base+'/app-link.html?dispatch=unavailable#fake-secret',{waitUntil:'domcontentloaded'})
 assert.equal(new URL(page.url()).hash,'','The one-time fragment is removed before fallback rendering')
 assert.equal(await page.locator('#swLanguage').inputValue(),'vi')
 for(const locale of locales){
  await page.locator('#swLanguage').selectOption(locale)
  await text(page,'h1',get(locale,fallbackTitle))
  await text(page,'main a',get(locale,returnToSave))
 }
 await page.locator('#swLanguage').selectOption('he')
 await page.locator('main a').click()
 await text(page,'#appRestore h1',get('he',homeTitle))
 assert.equal(await picker.inputValue(),'he')
 await page.goto(base+'/',{waitUntil:'domcontentloaded'})
 const homePicker=page.locator('#swLanguage')
 await homePicker.selectOption('en')
 await page.locator('#swOpen').click()
 const scoring=page.locator('#swRanks details').last()
 await scoring.locator('summary').click()
 const rules=await scoring.locator('p').allTextContents()
 assert.equal(rules.length,3)
 for(const locale of locales.filter(x=>x!=='en')){
  await homePicker.selectOption(locale)
  const localized=await scoring.locator('p').allTextContents()
  for(const [i,value] of localized.entries()){
   assert.notEqual(value,rules[i],locale+' untranslated scoring rule '+i)
   if(['de','he','th'].includes(locale))assert.equal(value,scoringPack[locale][rules[i]])
  }
 }
 await homePicker.selectOption('en')
 await page.getByRole('button',{name:'Cultural collections',exact:true}).click()
 await page.locator('#packPick').selectOption('canada')
 await page.locator('#planet .pgrid button').first().click()
 await text(page,'#planet h3','Banff')
 const originalDescription='An interpretive collectible inspired by Banff.'
 const originalContext='Explore the regional heritage of Alberta. Artwork is symbolic, not a site reconstruction.'
 await text(page,'p[data-heritage-copy] >> nth=0',originalDescription)
 await text(page,'p[data-heritage-copy] >> nth=1',originalContext)
 for(const locale of locales.filter(x=>x!=='en')){
  await homePicker.selectOption(locale)
  await text(page,'#planet h3','Banff')
  await text(page,'p[data-heritage-copy] >> nth=0',heritagePack[locale]['An interpretive collectible inspired by {name}.'].replace('{name}','Banff'))
  const slotLabel=await page.locator('#planet .board [aria-label]').first().getAttribute('aria-label')
  assert.equal(slotLabel.replace(/[\u2066-\u2069]/g,''), accessibilityPack[locale]['Position {number}'].replace('{number}','1'), locale)
  await text(page,'p[data-heritage-copy] >> nth=1',heritagePack[locale]['Explore the regional heritage of {place}. Artwork is symbolic, not a site reconstruction.'].replace('{place}','Alberta'))
 }
 await homePicker.selectOption('en')
 await text(page,'p[data-heritage-copy] >> nth=0',originalDescription)
 console.log('24 locales passed for the three scoring explanations and structured Canada heritage card, including untouched names and English round trip.')
 await page.goto(base+'/',{waitUntil:'domcontentloaded'})
 await page.getByRole('button',{name:'Cultural collections',exact:true}).click()
 await page.locator('#packPick').selectOption('france')
 await page.locator('#planet .pgrid button').first().click()
 await text(page,'#planet h3','Moulin Blanc')
 const disclaimer='Map data © GeoNames, CC BY 4.0.'
 const theme='Power can come from moving air or water, sunlight or fuels. These resources vary by location.'
 await text(page,'p[data-heritage-copy] >> nth=1',theme+' '+disclaimer)
 for(const locale of locales.filter(x=>x!=='en')){
  await homePicker.selectOption(locale)
  await text(page,'#planet h3','Moulin Blanc')
  await text(page,'p[data-heritage-copy] >> nth=1',themesPack[locale][theme]+' '+heritagePack[locale][disclaimer])
  const sources=Object.keys(themesPack[locale])
  const actual=await page.evaluate(sources=>sources.map(source=>window.StormbornTranslate(source,true)),sources)
  for(const [i,source] of sources.entries())assert.equal(actual[i],themesPack[locale][source],locale+': '+source)
 }
 await homePicker.selectOption('en')
 await text(page,'p[data-heritage-copy] >> nth=1',theme+' '+disclaimer)
 console.log('24 locales: visible Moulin Blanc educational context and license; all 32 field templates checked in every non-English locale.')
 assert.deepEqual(errors,[])
 console.log('24 locales passed on the 390px recovery and installed-app fallback screens, including cross-page persistence, RTL and fragment removal. Only local fixtures were exercised.')
 } finally {await browser.close()}
}
main().catch(error=>{console.error(error);process.exitCode=1})

