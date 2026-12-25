// A synthetic fully-completed v1.4.5 save: no real accounts, writes or external services.
// The 199 legacy placements/208 records must remain exactly unchanged after upgrade.
const {chromium}=require('playwright'),assert=require('node:assert/strict'),fs=require('node:fs')
const files=process.argv.slice(2,4),oldFiles=process.argv.slice(4)
assert.equal(files.length,2);assert([0,2].includes(oldFiles.length))
const original=require('./legacy-geography.json'),legacy={maps:[...original.maps,'puerto-rico'],world:[...original.world,'puerto-rico']}
assert.equal(new Set(legacy.maps).size,208);assert.equal(new Set(legacy.world).size,199)
;(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--disable-dev-shm-usage']})
 try{
 for(let i=0;i<2;i++){
  const origin=i?'https://localhost':'https://legacy-world-audit.invalid'
  let html=fs.readFileSync(oldFiles[i]||files[i])
  const c=await b.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,serviceWorkers:'block'})
  await c.route('**/*',r=>r.request().url().startsWith(origin+'/')&&r.request().isNavigationRequest()?r.fulfill({body:html,contentType:'text/html'}):r.abort())
  if(i)await c.addInitScript(()=>window.Capacitor={isNativePlatform:()=>true,getPlatform:()=> 'android'})
  const p=await c.newPage(),errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.goto(origin+'/')
  await p.evaluate(({maps,world})=>{
   const country=new Set(world),end=Date.now()
   World.change(s=>{
    for(const id of maps){
     Economy.earn(s,id,'legacy-complete-'+id,country.has(id))
     if(country.has(id))s.placed[id]={world:true,id,ms:1000,mode:'easy',first:true,hints:0,misses:[],end}
    }
   })
   for(const id of maps)SGE.write(League.store,'stormborn.record.'+id+'.easy',{seconds:1})
   League.put('runs.'+League.player.id,maps.map(id=>({attempt:'legacy-complete-'+id,id,first:true,hints:0,misses:[],mode:'easy',end,ms:1000})))
  },legacy)
  const snapshot=()=>p.evaluate(({maps})=>JSON.stringify({
   wallet:localStorage.getItem('sw.planet.'+League.player.id),
   runs:localStorage.getItem('sw.runs.'+League.player.id),
   records:maps.map(id=>League.store.getItem('stormborn.record.'+id+'.easy'))
  }),legacy)
  const before=await snapshot()
  const passport=()=>p.evaluate(()=>{
   if(document.getElementById('swPanel').hidden)document.getElementById('swOpen').click()
   document.getElementById('swTabs').children[1].click()
   const rows=[...document.querySelectorAll('#swPassport .sw-row')]
   const text=label=>rows.find(r=>r.firstChild?.textContent===label)?.lastChild?.textContent
   return {earth:text('Earth assembled'),maps:text('Maps stamped'),planet:text('Planet builder'),atlas:text('World atlas')}
  })
  const old=await passport()
  assert.equal(old.earth,oldFiles.length?('199 / '+await p.evaluate(()=>Object.keys(World.game.geometry).length)):'199 / 237')
  assert.equal(old.maps,oldFiles.length?('208 / '+await p.evaluate(()=>SGE.list().length)):'208 / 246')
  assert.equal(old.planet,'🏅 Earned');assert.equal(old.atlas,'🏅 Earned')
  html=fs.readFileSync(files[i]);await p.goto(origin+'/?upgrade=1')
  assert.equal(await snapshot(),before,'Legacy wallet, records and runs must never be rewritten by upgrade')
  const current=await passport()
  assert.deepEqual(current,{earth:'199 / 237',maps:'208 / 246',planet:'🏅 Earned',atlas:'🏅 Earned'})
  // Equal counts with the wrong set are not legacy trophies.
  await p.evaluate(()=>{
   World.change(s=>{
    delete s.placed.barbados
    Economy.earn(s,'aland-islands','fixture-aland',true)
    s.placed['aland-islands']={world:true,id:'aland-islands',ms:1000,mode:'easy',first:true,hints:0,misses:[],end:Date.now()}
   })
   SGE.write(League.store,'stormborn.record.barbados.easy',null)
   SGE.write(League.store,'stormborn.record.aland-islands.easy',{seconds:1})
  })
  const replaced=await passport()
  assert.deepEqual(replaced,{earth:'199 / 237',maps:'208 / 246',planet:'Locked',atlas:'Locked'})
  assert.deepEqual(errors,[])
  console.log(origin+' PASS 199 v1.4.5 placements / 208 v1.4.5 map records, trophies retained, wallet/runs/records byte-identical, near-count replacement rejected')
  await c.close()
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
