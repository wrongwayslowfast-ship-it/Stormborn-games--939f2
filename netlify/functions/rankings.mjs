import {getStore} from '@netlify/blobs'
import service from '../../rankings/service.cjs'
export default async request=>{
 const headers={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type',
  'Access-Control-Allow-Methods':'POST, OPTIONS','Cache-Control':'no-store'}
 if(request.method==='OPTIONS')return new Response(null,{headers,status:204})
 // Only the existing production origin opts in by default. Preserve operator overrides.
 const production=new URL(request.url).origin==='https://stormborngames.netlify.app'
 const enabled=(process.env.STORMBORN_SYNC??(production?'enabled':'disabled'))==='enabled'
 if(request.method!=='POST'||!enabled)return new Response(null,{status:403,headers})
 try{
  const raw=await request.text()
  if(raw.length>150000)return new Response(null,{status:413,headers})
  const store=getStore({name:'stormborn-rankings-v1',consistency:'strong'})
  const result=await service.handle(store,JSON.parse(raw))
  return Response.json(result,{headers})
 }catch(e){
  return new Response(null,{status:e instanceof RangeError||e instanceof SyntaxError?400:503,headers})
 }
}
