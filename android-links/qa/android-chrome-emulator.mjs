// Run only against a disposable emulator. Uses the actual Android Chrome → signed APK flow.
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

const site='https://stormborngames.netlify.app'
const app='com.stormborn.worldpuzzles', chrome='com.android.chrome'
const startPage=site+'/restore-app.html?launch=android'
const wait=(ms)=>new Promise(r=>setTimeout(r,ms))
const adb=(...args)=>execFileSync('adb',args,{encoding:'utf8',timeout:25000,stdio:['ignore','pipe','pipe']}).trim()
const shell=(...a)=>adb('shell',...a)
const until=async(label,fn,ms=45000)=>{
 const end=Date.now()+ms
 while(Date.now()<end){try{const a=await fn();if(a)return a}catch{}await wait(850)}
 throw Error(label)
}
const devPage=async(port,match)=>fetch('http://127.0.0.1:'+port+'/json/list')
 .then(r=>r.json()).then(ts=>ts.find(t=>t.type==='page'&&match(t.url)))
async function connect(target){
 const socket=new WebSocket(target.webSocketDebuggerUrl), pending=new Map()
 let seq=0
 await new Promise((r,j)=>{socket.onopen=r;socket.onerror=j;setTimeout(()=>j(Error('CDP unavailable')),10000).unref()})
 socket.onmessage=event=>{
  const m=JSON.parse(event.data), resolve=pending.get(m.id)
  if(resolve){pending.delete(m.id);resolve(m)}
 }
 const send=async(method,params={})=>{
  const id=++seq
  const got=await new Promise((r,j)=>{
   pending.set(id,r);socket.send(JSON.stringify({id,method,params}))
   setTimeout(()=>{if(pending.delete(id))j(Error('CDP timeout: '+method))},15000).unref()
  })
  if(got.error)throw Error(method+' failed')
  return got.result
 }
 return {
  send, close:()=>socket.close(),
  eval:async expression=>{
   const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true})
   if(r.exceptionDetails)throw Error('JavaScript stage failed')
   return r.result?.value
  },
  tap:async selector=>{
   const box=await send('Runtime.evaluate',{expression:`(()=>{const e=document.querySelector(${JSON.stringify(selector)});e.scrollIntoView({block:'center'});const b=e.getBoundingClientRect();return [b.x+b.width/2,b.y+b.height/2]})()`,returnByValue:true})
   const [x,y]=box.result.value
   await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1})
   await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1})
  }
 }
}
const ui=()=>{
 shell('uiautomator','dump','/sdcard/qa.xml')
 return shell('cat','/sdcard/qa.xml')
}
function tapText(xml,pattern){
 for(const m of xml.matchAll(/<node\b[^>]+>/g)){
  const node=m[0],text=/\btext="([^"]*)"/.exec(node)?.[1]||'',b=/\bbounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(node)
  if(pattern.test(text)&&b){shell('input','tap',String((+b[1]+ +b[3])/2|0),String((+b[2]+ +b[4])/2|0));return true}
 }
 return false
}
let web,native,qaOwner,qaGuest
const approvalMode=process.env.WORLDS_QA_BROWSER_APPROVAL==='1'
try{
 assert.equal(shell('getprop','ro.kernel.qemu'),'1','Not running in an Android emulator')
 const version=shell('dumpsys','package',app).match(/versionName=([^\s]+)/)?.[1]
 assert.equal(version,approvalMode?'1.4.0':'1.3.0')
 console.log('Installed retained-signature APK v'+version+' on Android emulator')
 shell('pm','verify-app-links','--re-verify',app)
 console.log('Association state:',shell('pm','get-app-links',app).split('\n').filter(l=>l.includes('stormborngames.netlify.app')).join(' ').trim())
 shell('am','set-debug-app','--persistent',chrome)
 shell("printf '%s\n' 'chrome --disable-fre --no-default-browser-check' > /data/local/tmp/chrome-command-line")
 shell('am','start','-a','android.intent.action.VIEW','-d',startPage,'-p',chrome)
 adb('forward','tcp:9222','localabstract:chrome_devtools_remote')
 const page=await until('Android Chrome did not expose the restore page',async()=>{
  const t=await devPage(9222,u=>u.startsWith(site))
  if(t)return t
  try{const xml=ui();tapText(xml,/^(Use without an account|Continue without an account|Don.t sign in|No thanks|Skip|Not now|Accept & continue)$/i)}catch{}
 },90000)
 web=await connect(page)
 await until('Restore page did not load',()=>web.eval("!!document.querySelector('#restoreSource')"))
 if(process.env.WORLDS_QA_CUSTOM_TAB==='1'){
  web.close()
  shell('am','start','-n','com.stormborn.qa/.MainActivity')
  const customPage=await until('Custom Tab did not open',async()=>{
   const top=shell('dumpsys','activity','activities').split('\n').filter(l=>/topResumedActivity|mResumedActivity/.test(l)).join(' ')
   if(!/CustomTabActivity/i.test(top))return false
   return devPage(9222,u=>u.startsWith(site)&&u.includes('qa-customtab=1'))
  },60000)
  web=await connect(customPage)
  await until('Custom Tab restore page did not load',()=>web.eval("!!document.querySelector('#restoreSource')"))
  console.log('Confirmed actual Chrome Custom Tab, matching the embedded browser path.')
 }
 await web.eval(`(()=>{
  const w=World.totals().s
  for(const name of ['usa','canada','mexico','singapore','vietnam']){
   Economy.earn(w,name,'qa-'+name,true)
   w.placed[name]={id:name,world:true,misses:[],ms:750}
  }
  Economy.earn(w,'usa','qa-repeat',true)
  League.put('planet.solo',w)
  location.reload()
  return true
 })()`)
 await until('The test save is not visible on the restore page',()=>web.eval("document.querySelector('#restoreSource')?.textContent.includes('1,500 coins · 5 countries placed')"))
 if(approvalMode){
  web.close();web=null
  shell('am','start','-n',app+'/.MainActivity')
  native=await until('Installed app did not expose a WebView',async()=>{
   const pid=shell('pidof',app).split(/\s+/)[0]
   if(!pid)return false
   adb('forward','tcp:9223','localabstract:webview_devtools_remote_'+pid)
   const t=await devPage(9223,u=>u.startsWith('https://localhost'))
   return t?connect(t):false
  },40000)
  await until('App browser-approval entry point not visible',()=>native.eval("document.getElementById('swConnectBrowser')&&!document.getElementById('swConnectBrowser').hidden && !!JSON.parse(localStorage.getItem('sw.progress.link.v1')||'null')?.credential"))
  qaGuest=await native.eval("JSON.parse(localStorage.getItem('sw.progress.link.v1')||'null')?.credential")
  await native.tap('#swConnectBrowser')
  const approvalPage=await until('App did not open Chrome for browser approval',()=>devPage(9222,u=>u.startsWith(site)&&u.includes('device=1')),65000)
  web=await connect(approvalPage)
  await until('App opened Chrome, but the original browser test save was not available',()=>web.eval("document.querySelector('#restoreSource')?.textContent.includes('1,500 coins · 5 countries placed')"))
  await web.tap('#restorePrepare')
  await until('Browser did not approve the original save',()=>web.eval("document.querySelector('#restoreInfo')?.textContent.includes('Approved. Go back')"),65000)
  qaOwner=await web.eval("JSON.parse(localStorage.getItem('sw.progress.link.v1')||'null')?.credential")
  console.log('Android app opened Chrome with the existing save, and Chrome approved it without clipboard or launch URI.')
  shell('input','keyevent','4')
 }else{
 await web.tap('#restorePrepare')
 await until('Website did not prepare the package-scoped link',()=>web.eval("document.querySelector('#restoreOpenApp')?.href.startsWith('intent:')"))
 qaOwner=await web.eval("JSON.parse(localStorage.getItem('sw.progress.link.v1')||'null')?.credential")
 console.log('Android Chrome prepared the synthetic 1,500-coin save without copying a code')
 shell('am','force-stop',app)
 await web.tap('#restoreOpenApp')
 await until('Android Chrome stayed in the browser; app launch was not dispatched',()=>{
  const resumed=shell('dumpsys','activity','activities').split('\n').filter(l=>/topResumedActivity|mResumedActivity/.test(l)).join(' ')
  return resumed.includes(app)
 },25000)
 console.log('Android dispatched the actual Chrome tap to the installed app from a cold start')
 }
 await until('App launched but did not show the restore preview',()=>{
  const m=ui()
  return m.includes('1,500 coins')&&m.includes('5 placed countries')
 },35000)
 if(!tapText(ui(),/^OK$/i))throw Error('Restore preview appeared but could not be confirmed on emulator')
 const linked=await until('Restore confirmation did not complete',async()=>{
  const pid=shell('pidof',app).split(/\s+/)[0]
  if(!pid)return false
  adb('forward','tcp:9223','localabstract:webview_devtools_remote_'+pid)
  const t=await devPage(9223,u=>u.startsWith('https://localhost'))
  if(!t)return false
  native??=await connect(t)
  return native.eval("typeof World!=='undefined' && World.totals().s.coins===1500 && World.totals().placed.length===5")
 },40000)
 assert.equal(linked,true)
 if(approvalMode){
  // World is available earlier in the document than the shelf registry.
  // Restoration navigates the WebView, so wait for the new page and its UI.
  const counts=await until('Restored app did not finish loading collections',()=>native.eval(`
   document.readyState==='complete' &&
   typeof CollectionShelves!=='undefined' && document.querySelector('#planet .phero') &&
   World.totals().s.coins===1500 && World.totals().placed.length===5 &&
   [CollectionShelves.length,...['greenland','arctic','antarctica'].map(id=>Object.keys(SGE.get(id).names).length)]
  `),60000)
  assert.deepEqual(counts,[200,6,8,8])
  console.log('Bundled Android WebView registered all collections and three new boards.')
 }
 console.log(approvalMode?'PASS: signed app opened Android Chrome, received the existing browser save on return, and restored 1,500 coins and 5 countries without a code.':'PASS: actual Android Chrome tap → signed Android app → restore preview → 1,500 coins and 5 countries loaded.')
}finally{
 native?.close();web?.close()
 for(const qaCredential of new Set([qaOwner,qaGuest].filter(Boolean))){
  try{
   const r=await fetch(site+'/.netlify/functions/progress',{
    method:'POST',headers:{Authorization:'Bearer '+qaCredential,'Content-Type':'application/json'},
    body:'{"action":"delete"}',signal:AbortSignal.timeout(12000)
   })
   console.log('Synthetic source cleanup status:',r.status)
  }catch{console.log('Synthetic source cleanup was not confirmed.')}
 }
}
