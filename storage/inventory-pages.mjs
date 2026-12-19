// Deterministic inventory page codec for incremental sync. No credentials or network.
export function inventoryPages(items) {
 const pages = new Map()
 for (const [id,value] of Object.entries(items)) {
  if (!/^[1-9][0-9]{0,14}$/.test(id) || !Number.isSafeInteger(Number(id))) throw Error('Invalid item ID')
  const key=String(Math.floor((Number(id)-1)/10))
  if(!pages.has(key)) pages.set(key,{})
  pages.get(key)[id]=value
 }
 return Object.fromEntries(pages)
}
function canonical(v) {
 if(Array.isArray(v)) return v.map(canonical)
 if(v && typeof v==='object') return Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])]))
 return v
}
export function changedPages(before,after) {
 const a=inventoryPages(before),b=inventoryPages(after)
 return Object.fromEntries([...new Set([...Object.keys(a),...Object.keys(b)])].filter(k=>JSON.stringify(canonical(a[k]))!==JSON.stringify(canonical(b[k]))).map(k=>[k,b[k]??null]))
}
export function applyPages(items,changes) {
 const pages=inventoryPages(items)
 for(const [key,page] of Object.entries(changes)){
  if(!/^(0|[1-9][0-9]{0,14})$/.test(key))throw Error('Invalid page')
  if(page===null){delete pages[key];continue}
  if(!page||typeof page!=='object'||Array.isArray(page)||Object.keys(page).length>10||Object.keys(inventoryPages(page)).some(k=>k!==key))throw Error('Invalid page contents')
  pages[key]=page
 }
 return Object.assign({},...Object.values(pages))
}
