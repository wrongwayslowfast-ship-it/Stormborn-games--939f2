#!/usr/bin/env node
// Usage: build dist/index.html (same as Netlify), serve dist, then
// NODE_PATH=... node rankings/locale-web-test.cjs http://127.0.0.1:PORT
const assert = require('node:assert/strict')
const { chromium } = require('playwright')
const locales = require('./locale-extra.json')
const base = process.argv[2]
if (!base) throw new Error('Pass the web build URL')
const rtl = new Set(['ar', 'fa', 'he'])
const english = ['World Puzzles', 'Boxes', 'Collections', 'My World', 'Settings', 'Geography puzzles']
const same = async (locator,value) => assert.equal((await locator.innerText()).trim(),value)
async function main(){
 const browser = await chromium.launch({executablePath:process.env.CHROMIUM_BINARY||'/usr/bin/chromium',args:['--no-sandbox']})
 try {
  assert.equal(Object.keys(locales).length,12)
  const page = await browser.newPage({viewport:{width:390,height:844}})
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(base, {waitUntil:'domcontentloaded'})
  const picker = page.locator('#swLanguage')
  await picker.waitFor()
  assert.equal(await picker.locator('option').count(),24)
  assert.equal(await picker.locator('option[value="fil"]').getAttribute('lang'),'fil')
  for (const [code,{strings}] of Object.entries(locales)){
   await picker.selectOption(code)
   assert.equal(await page.locator('html').getAttribute('lang'),code)
   assert.equal(await page.locator('html').getAttribute('dir'),rtl.has(code)?'rtl':'ltr')
   assert.equal(await picker.getAttribute('aria-label'),strings['Interface language'])
   await same(page.locator('h1:visible').first(),strings['World Puzzles'])
   const planet = await page.locator('#planet').innerText()
   for(const key of english.slice(1)) assert.ok(planet.includes(strings[key]),code+': '+key)
   assert.ok((await page.title()).includes(strings['World Puzzles']))
   assert.doesNotMatch(await page.locator('body').innerText(),/\bundefined\b/,code)
  }
  await picker.selectOption('fa')
  await page.getByRole('button',{name:locales.fa.strings.Boxes,exact:true}).first().click()
  await page.getByText(locales.fa.strings['Choose a box'],{exact:true}).waitFor()
  await page.reload({waitUntil:'domcontentloaded'})
  assert.equal(await picker.inputValue(),'fa')
  await picker.selectOption('he')
  await page.locator('#swOpen').click()
  const tabs=page.locator('#swTabs button')
  for(const [i,key] of ['Rankings','Passport','Players','Groups'].entries())await same(tabs.nth(i),locales.he.strings[key])
  await tabs.nth(2).click()
  await page.locator('#swName').fill('Play')
  await picker.selectOption('de')
  assert.equal(await page.locator('#swName').inputValue(),'Play')
  await picker.selectOption('ar')
  await same(page.locator('h1:visible').first(),'ألغاز العالم')
  await picker.selectOption('en')
  await same(page.locator('h1:visible').first(),'World Puzzles')
  await page.setViewportSize({width:1365,height:900})
  await picker.selectOption('he')
  await page.goto(new URL('?game=usa',base).href,{waitUntil:'domcontentloaded'})
  assert.equal(await page.locator('html').getAttribute('dir'),'rtl')
  const map=page.locator('#map')
  assert.equal(await map.evaluate(node=>getComputedStyle(node).direction),'ltr')
  await same(page.locator('#hint'),locales.he.strings.Hint)
  await picker.selectOption('en')
  await same(page.locator('#hint'),'Hint')
  assert.deepEqual(errors,[])
  const fresh=await browser.newPage({locale:'fil-PH'})
  await fresh.goto(base,{waitUntil:'domcontentloaded'})
  assert.equal(await fresh.locator('#swLanguage').inputValue(),'fil')
  console.log('Passed: 24 menu choices, 12 translated homes at 390 px, RTL, preference/reload, box/shop, rankings/players, unchanged typed nickname, Arabic/English switching, desktop USA puzzle direction and hint, initial Filipino browser locale.')
 } finally { await browser.close() }
}
main().catch(error=>{console.error(error);process.exitCode=1})

