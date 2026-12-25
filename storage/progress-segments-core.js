// Shared deterministic wire format. No browser or server I/O.
// Full snapshots remain the existing Stormborn v1 data contract.
const ProgressSegmentsCore=(()=>{
 const FORMAT=2,BUCKETS=32,PART_BYTES=120000,MAX_BYTES=5000000,MAX_PARTS=96,MAX_ENTRIES=4096
 const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
 const walletKey=k=>/^sw\.planet\.(solo|[a-f0-9]{24})$/.test(k)
 const itemKey=k=>/^[0-9]{1,12}$/.test(k)&&String(Number(k))===k
 const bucket=k=>'i'+String(Number(k)%BUCKETS).padStart(2,'0')
 const groupKey=k=>k==='meta'||/^i(?:0[0-9]|[12][0-9]|3[01])$/.test(k)
 const canonical=v=>{
  if(v===undefined)throw Error('Undefined snapshot value')
  if(v===null||typeof v!=='object')return JSON.stringify(v)
  if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'
  return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}'
 }
 // Inventory IDs are stable across releases. Hash by numeric bucket, not by
 // list offset: a one-item purchase changes only its bucket and wallet metadata.
 function groups(snapshot){
  if(!object(snapshot)||snapshot.stormborn!==1||!object(snapshot.entries))throw Error('Invalid snapshot')
  const entries=Object.create(null),buckets=new Map()
  for(const [key,value] of Object.entries(snapshot.entries)){
   if(walletKey(key)&&object(value)&&object(value.items)){
    entries[key]={...value,items:{}}
    for(const [id,item] of Object.entries(value.items)){
     if(!itemKey(id))throw Error('Invalid inventory ID')
     const name=bucket(id)
     if(!buckets.has(name))buckets.set(name,Object.create(null))
     const group=buckets.get(name)
     if(!Object.hasOwn(group,key))group[key]=Object.create(null)
     group[key][id]=item
    }
   }else entries[key]=value
  }
  return [{key:'meta',text:canonical({stormborn:1,entries})},...[...buckets].sort(([a],[b])=>a.localeCompare(b)).map(([key,value])=>({key,text:canonical(value)}))]
 }
 function validManifest(m){
  if(!object(m)||Object.keys(m).sort().join(',')!=='bytes,format,groups'||m.format!==FORMAT||!Number.isSafeInteger(m.bytes)||m.bytes<1||m.bytes>MAX_BYTES||!Array.isArray(m.groups)||!m.groups.length||m.groups.length>BUCKETS+1||m.groups[0]?.key!=='meta')return false
  let count=0,total=0,last='',hashes=new Map()
  for(const g of m.groups){
   if(!object(g)||Object.keys(g).sort().join(',')!=='key,parts'||!groupKey(g.key)||g.key==='meta'&&last||g.key!=='meta'&&last!=='meta'&&g.key<=last||!Array.isArray(g.parts)||!g.parts.length)return false
   last=g.key
   for(const p of g.parts){
    if(!object(p)||Object.keys(p).sort().join(',')!=='bytes,hash'||typeof p.hash!=='string'||!/^([0-9a-f]{64})$/.test(p.hash)||!Number.isSafeInteger(p.bytes)||p.bytes<1||p.bytes>PART_BYTES||hashes.has(p.hash)&&hashes.get(p.hash)!==p.bytes)return false
    hashes.set(p.hash,p.bytes);count++;total+=p.bytes
   }
  }
  return count<=MAX_PARTS&&total===m.bytes
 }
 function reassemble(groupTexts){
  if(!Array.isArray(groupTexts)||groupTexts[0]?.key!=='meta')throw Error('Missing snapshot metadata')
  const result=JSON.parse(groupTexts[0].text)
  if(!object(result)||result.stormborn!==1||!object(result.entries))throw Error('Invalid snapshot metadata')
  let previous='meta'
  for(const {key,text} of groupTexts.slice(1)){
   if(!groupKey(key)||key==='meta'||previous!=='meta'&&key<=previous)throw Error('Invalid inventory group')
   previous=key
   const group=JSON.parse(text)
   if(!object(group))throw Error('Invalid inventory group')
   for(const [wallet,items] of Object.entries(group)){
    if(!walletKey(wallet)||!object(items)||!Object.hasOwn(result.entries,wallet)||!object(result.entries[wallet])||!object(result.entries[wallet].items))throw Error('Missing inventory wallet')
    const target=result.entries[wallet].items
    for(const [id,item] of Object.entries(items)){
     if(!itemKey(id)||bucket(id)!==key||Object.hasOwn(target,id))throw Error('Invalid or duplicate inventory ID')
     target[id]=item
    }
   }
  }
  return result
 }
 return {FORMAT,BUCKETS,PART_BYTES,MAX_BYTES,MAX_PARTS,MAX_ENTRIES,canonical,groups,validManifest,reassemble}
})()
if(typeof module!=='undefined')module.exports=ProgressSegmentsCore
