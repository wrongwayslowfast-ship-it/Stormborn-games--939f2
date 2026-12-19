import {getStore} from '@netlify/blobs'
import {createHash,timingSafeEqual} from 'node:crypto'

const website='https://stormborngames.netlify.app',device='https://localhost',lifetime=5*60*1000
const token=/^[A-Za-z0-9_-]{43}$/
const cipher=/^[A-Za-z0-9_-]{80,96}$/
const hash=(domain,s)=>createHash('sha256').update(domain+'\0'+s).digest('base64url')
const equal=(a,b)=>typeof a==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b))
const ident=k=>hash('stormborn-link-id-v1',k)
const approval=k=>hash('stormborn-link-approval-v1',k)

export function makePlayerLink({store=()=>getStore({name:'stormborn-player-link-v1',consistency:'strong'}),clock=Date.now,enabled=true}={}){
 return async req=>{
  const origin=req.headers.get('origin')
  const headers={'cache-control':'no-store','content-type':'application/json','vary':'Origin'}
  if(origin===website||origin===device)headers['access-control-allow-origin']=origin
  if(origin!==website&&origin!==device)return Response.json({error:'Not allowed.'},{status:403,headers})
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...headers,'access-control-allow-headers':'content-type','access-control-allow-methods':'POST, OPTIONS'}})
  const out=(status,body)=>Response.json(body,{status,headers})
  if(!enabled||req.method!=='POST')return out(405,{error:'Connection unavailable.'})
  try{
   const raw=await req.text()
   if(raw.length>1500)return out(413,{error:'Invalid request.'})
   let q;try{q=JSON.parse(raw)}catch{return out(400,{error:'Invalid request.'})}
   if(!q||typeof q!=='object')return out(400,{error:'Invalid request.'})
   const db=store()
   if(origin===device&&(q.action==='start'||q.action==='status'||q.action==='finish')){
    if(!token.test(q.key||''))return out(400,{error:'Invalid device request.'})
    const id=ident(q.key),key='link/'+id
    if(q.action==='start'){
     const approve=approval(q.key)
     const row={grantHash:hash('stormborn-link-grant-v1',approve),expires:clock()+lifetime}
     const set=await db.setJSON(key,row,{onlyIfNew:true})
     const state=set.modified?row:await db.get(key,{type:'json',consistency:'strong'})
     if(!state||state.expires<=clock()||state.finished)return out(410,{error:'This request expired. Start a new connection in the app.'})
     return out(200,{id,approve,expiresAt:state.expires})
    }
    const found=await db.getWithMetadata(key,{type:'json',consistency:'strong'})
    if(!found||found.data.expires<=clock()||found.data.finished)return out(410,{error:'This request is no longer active.'})
    if(q.action==='finish'){
     // Tombstone preserves safety if approval was in flight. Never resurrect a request.
     const ok=await db.setJSON(key,{expires:found.data.expires,finished:true},{onlyIfMatch:found.etag})
     return out(ok.modified?200:409,{finished:ok.modified})
    }
    return found.data.payload?out(200,{payload:found.data.payload}):out(200,{pending:true})
   }
   if(origin===website&&(q.action==='reserve'||q.action==='approve')){
    if(!token.test(q.id||'')||!token.test(q.approve||'')||!token.test(q.lease||''))return out(400,{error:'Invalid connection.'})
    const key='link/'+q.id, leaseHash=hash('stormborn-link-lease-v1',q.lease)
    const found=await db.getWithMetadata(key,{type:'json',consistency:'strong'})
    if(!found||found.data.expires<=clock()||found.data.finished||!equal(found.data.grantHash,hash('stormborn-link-grant-v1',q.approve)))return out(410,{error:'This request is no longer active.'})
    const current=found.data
    if(current.payload)return out(409,{error:'A save has already been approved for this request. Return to the app.'})
    if(q.action==='reserve'){
     if(current.leaseUntil>clock()){
      if(equal(current.leaseHash,leaseHash))return out(200,{reserved:true})
      return out(409,{error:'Another approval is in progress.'})
     }
     const reserved=await db.setJSON(key,{...current,leaseHash,leaseUntil:Math.min(clock()+60000,current.expires)},{onlyIfMatch:found.etag})
     return reserved.modified?out(200,{reserved:true}):out(409,{error:'The request changed. Return to the app.'})
    }
    if(current.leaseUntil<=clock()||!equal(current.leaseHash,leaseHash))return out(409,{error:'The approval expired. Start again from the app.'})
    if(!/^[A-Za-z0-9_-]{16}$/.test(q.iv||'')||!cipher.test(q.data||''))return out(400,{error:'Invalid connection.'})
    const write=await db.setJSON(key,{...current,payload:{iv:q.iv,data:q.data}},{onlyIfMatch:found.etag})
    return write.modified?out(200,{approved:true}):out(409,{error:'The request changed. Return to the app.'})
   }
   return out(400,{error:'Invalid connection action.'})
  }catch{return out(503,{error:'Connection unavailable. No save was replaced.'})}
 }
}
export default req=>makePlayerLink({enabled:new URL(req.url).origin===website&&process.env.STORMBORN_PROGRESS!=='disabled'})(req)
export const config={path:'/.netlify/functions/player-link',rateLimit:{windowLimit:60,windowSize:60,aggregateBy:['ip','domain']}}
