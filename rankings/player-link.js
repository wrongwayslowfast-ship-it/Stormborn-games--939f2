// Expiring device approval; only the app can poll, and only endpoints holding the
// browser-fragment key can encrypt or decrypt the one-time restore credential.
const PlayerLink=(()=>{
 const host='https://stormborngames.netlify.app',endpoint=host+'/.netlify/functions/player-link'
 const keyName='sw.player-link.pending.v1'
 const token=/^[A-Za-z0-9_-]{43}$/,code=/^[A-Za-z0-9_-]{22}\.[A-Za-z0-9_-]{22}$/
 const b64=u=>btoa(String.fromCharCode(...new Uint8Array(u))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')
 const bytes=s=>Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),x=>x.charCodeAt(0))
 const rand=n=>crypto.getRandomValues(new Uint8Array(n))
 const txt=new TextEncoder()
 const cryptoKey=(secret,uses)=>crypto.subtle.importKey('raw',bytes(secret),'AES-GCM',false,uses)
 const opts=(id,iv)=>({name:'AES-GCM',iv,additionalData:txt.encode('stormborn-worlds-link-v1:'+id)})
 const read=()=>{try{return JSON.parse(localStorage.getItem(keyName))}catch{return null}}
 const save=v=>localStorage.setItem(keyName,JSON.stringify(v))
 async function call(input){
  const abort=new AbortController(),timer=setTimeout(()=>abort.abort(),9000)
  try{
   const r=await fetch(endpoint,{method:'POST',credentials:'omit',redirect:'error',cache:'no-store',keepalive:input.action==='finish',headers:{'Content-Type':'application/json'},body:JSON.stringify(input),signal:abort.signal})
   const b=await r.json()
   if(!r.ok){const e=Error(b.error||'Connection unavailable. Your save stays on this device.');e.status=r.status;throw e}
   return b
  }finally{clearTimeout(timer)}
 }
 async function start(){
  let p=read()
  if(!p||p.expires<=Date.now()){p={key:b64(rand(32)),secret:b64(rand(32)),expires:Date.now()+300000};save(p)}
  const r=await call({action:'start',key:p.key})
  if(!token.test(r.id)||!token.test(r.approve)||!Number.isFinite(r.expiresAt))throw Error('Invalid connection response.')
  p={...p,id:r.id,grant:r.approve,expires:r.expiresAt}
  save(p)
  return host+'/restore-app.html?device=1#connect='+[p.id,p.grant,p.secret].join('.')
 }
 function parse(hash){
  const raw=new URLSearchParams(hash.slice(1)).get('connect')||''
  const parts=raw.split('.')
  if(parts.length!==3||!parts.every(s=>token.test(s)))return null
  return {id:parts[0],grant:parts[1],secret:parts[2]}
 }
 async function reserve(p){
  const lease=b64(rand(32))
  await call({action:'reserve',id:p.id,approve:p.grant,lease})
  return lease
 }
 async function approve(p,credential,lease){
  if(!p||!token.test(p.id)||!token.test(p.grant)||!token.test(p.secret)||!code.test(credential))throw Error('Invalid approval.')
  const iv=rand(12)
  const encrypted=await crypto.subtle.encrypt(opts(p.id,iv),await cryptoKey(p.secret,['encrypt']),txt.encode(credential))
  return call({action:'approve',id:p.id,approve:p.grant,lease,iv:b64(iv),data:b64(encrypted)})
 }
 async function check(){
  const p=read()
  if(!p?.id)return null
  if(p.expires<=Date.now()){localStorage.removeItem(keyName);throw Error('The connection expired. Start a new one from the app.')}
  const r=await call({action:'status',key:p.key})
  if(!r.payload)return null
  const clear=await crypto.subtle.decrypt(opts(p.id,bytes(r.payload.iv)),await cryptoKey(p.secret,['decrypt']),bytes(r.payload.data))
  const value=new TextDecoder().decode(clear)
  if(!code.test(value))throw Error('The received save approval wasn’t valid.')
  return value
 }
 function close(){
  const p=read()
  localStorage.removeItem(keyName)
  if(p)void call({action:'finish',key:p.key}).catch(()=>{})
 }
 return {start,parse,reserve,approve,check,close,pending:()=>!!read()}
})()
