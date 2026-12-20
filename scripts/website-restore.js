;(()=>{
 if(location.origin!=='https://stormborngames.netlify.app'||ProgressCloud.android)return
 const path='/restore-app.html'
 const deviceRequest=PlayerLink.parse(location.hash)
 const deviceView=new URLSearchParams(location.search).has('device')
 const current=()=>World.totals()
 const hasProgress=({s,earned,placed})=>s.coins>0||earned.length>0||placed.length>0||Object.keys(s.earned).length>0||Object.keys(s.items).length>0||
  League.get('runs.'+League.player.id,[]).length>0||Object.entries(Backup.cloudSnapshot().entries).some(([k,v])=>k.includes('sge.session.v1.')&&(v?.placed?.length>0||v?.elapsed>0||v?.ms>0))
 if(![path,'/restore-app','/restore-app/'].includes(location.pathname)&&!new URLSearchParams(location.search).has('restore-app')){
  const link=document.createElement('a')
  link.href=path
  link.textContent='Restore this save in the Android app'
  link.style.cssText='display:inline-flex;padding:10px 0;color:var(--accent,#8bdaff)'
  document.getElementById('swMove').before(link)
  return
 }
 const page=document.createElement('main')
 page.id='appRestore'
 page.style.cssText='max-width:580px;margin:0 auto;padding:25px 18px;line-height:1.5'
 for(const element of document.body.children){if(!['STYLE','SCRIPT'].includes(element.tagName))element.hidden=true}
 page.innerHTML='<header id="restoreToolbar" style="display:flex;flex-wrap:wrap;align-items:center;gap:10px"><a href="/">← Back to Stormborn Worlds</a></header><h1>Restore your game in the Android app</h1><p id="restoreSource"></p><p id="restoreHelp">Connect this browser’s existing game save directly to the installed Android app. Your browser progress stays here, and your scores won’t be shared.</p><button id="restorePrepare" type="button">Prepare Android connection</button><p id="restoreInfo" role="status"></p><div id="restoreReady" hidden><a id="restoreOpenApp" rel="noreferrer" referrerpolicy="no-referrer">Open installed Stormborn Worlds app</a><p>Review and confirm your incoming progress in the app. If your installed version does not support direct opening, the code below is a fallback.</p><label for="restoreCode">One-time code</label> <input id="restoreCode" type="text" readonly autocomplete="off" spellcheck="false"> <button id="restoreCopy" type="button">Copy code</button><p>Open the installed app, tap <strong>Restore existing game progress</strong>, then <strong>Paste pairing code → Link this device</strong>. Confirm that the coins match this page.</p></div>'
 document.body.append(page)
 document.title=window.StormbornTranslate?.('Restore your game in the Android app')||'Restore your game in the Android app'
 const by=id=>document.getElementById(id)
 const show=t=>{by('restoreInfo').textContent=t}
 const update=()=>{
  const total=current()
  const nickname=document.createElement('bdi')
  nickname.textContent=League.player.name
  nickname.setAttribute('data-no-translate','')
  by('restoreSource').replaceChildren(nickname,' · ',total.s.coins.toLocaleString()+' coins',' · ',total.placed.length+' countries placed')
  by('restorePrepare').disabled=!hasProgress(total)
 }
 update()
 if(by('restorePrepare').disabled)show('No saved progress in this browser for the selected player. Open this page in the browser that shows your coins.')
 if(deviceView){
  history.replaceState(null,'',location.pathname+location.search)
  by('restoreHelp').textContent='Approve only if the browser save above is the one you want. Then go back to the app to confirm. No code is needed.'
  by('restorePrepare').textContent='Approve this website save'
  if(!deviceRequest){
   by('restorePrepare').disabled=true
   show('Open this approval from the installed app. Your browser save is unchanged.')
  }
 }

 let expires=0
 const prepare=async()=>{
  if(!hasProgress(current()))throw Error('No existing save was found here.')
  if(!ProgressCloud.linked()||!ProgressCloud.automatic())await ProgressCloud.enable()
  if(!ProgressCloud.linked())throw Error('Couldn’t reach the private save service. Your browser progress is untouched.')
  return ProgressCloud.pair()
 }
 by('restorePrepare').onclick=async()=>{
  by('restorePrepare').disabled=true
  by('restoreReady').hidden=true
  show(deviceView?'Saving your existing progress privately…':'Preparing your private restore code…')
  try{
   if(deviceView&&!deviceRequest)throw Error('This approval must be opened from the app.')
   const lease=deviceView?await PlayerLink.reserve(deviceRequest):null
   const result=await prepare()
   if(deviceView){
    await PlayerLink.approve(deviceRequest,result.code,lease)
    show('Approved. Go back to Stormborn Worlds to review and confirm. This browser’s save stays intact.')
    by('restorePrepare').hidden=true
    return
   }
   if(!/^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/.test(result.code))throw Error('The save service did not return a valid connection.')
   expires=result.expiresAt
   by('restoreCode').value=result.code
   // Package-scoped Android intent avoids the browser keeping a same-site HTTPS
   // click in its own tab. Android parses the last #Intent marker; the earlier
   // fragment stays in the exact HTTPS App Link that the signed app accepts.
   const https='https://stormborngames.netlify.app/app-link#restore='+result.code
   const android=(navigator.userAgentData?.platform==='Android'||/Android/i.test(navigator.userAgent))
   const cleanFallback=encodeURIComponent('https://stormborngames.netlify.app/app-link.html?dispatch=unavailable')
   by('restoreOpenApp').href=android
    ?https.replace(/^https:/,'intent:')+'#Intent;scheme=https;package=com.stormborn.worldpuzzles;S.browser_fallback_url='+cleanFallback+';end'
    :https
   by('restoreReady').hidden=false
   show('Connection ready. Tap Open installed Stormborn Worlds app. The link expires in five minutes.')
  }catch(e){by('restoreInfo').replaceChildren(document.createTextNode(e.message||String(e)),document.createTextNode(' No app save was changed.'))}
  finally{update()}
 }
 by('restoreOpenApp').onclick=e=>{
  if(!expires||Date.now()>=expires){
   e.preventDefault()
   show('This connection expired. Tap Prepare Android connection to make a fresh one.')
  }
 }
 by('restoreCopy').onclick=async()=>{
  if(!expires||Date.now()>=expires){show('This code expired. Tap Prepare Android connection again.');return}
  try{
   await navigator.clipboard.writeText(by('restoreCode').value)
   show('Code copied. Open the Android app now.')
  }catch{
   by('restoreCode').removeAttribute('readonly')
   by('restoreCode').select()
   by('restoreCode').setAttribute('readonly','')
   show('Select and copy the code using your phone’s Copy menu.')
  }
 }
})()
