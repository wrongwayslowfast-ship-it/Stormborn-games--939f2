// Pure scoring functions shared by the library and the results screen.
const SRE = (() => {
 const names = [
 'Speed Champion','Natural Talent','Flawless Speed','Independent Speed','Absolute Speed','Speed Master','Rapid Placement','Consistent Speed','Continental Racer',
 'Accuracy Champion','Perfectionist','Precision Master','Independent Explorer','Unassisted Master','First-Try Master','Small-Piece Specialist','Large-Piece Specialist','Accuracy Consistency',
 'World Explorer','Continental Explorer','Country Explorer','Regional Explorer','Completion Champion','Difficulty Master','Triple Crown','Cartography Master','Continental Perfectionist',
 'Most Improved','Speed Improvement','Accuracy Improvement','Record Breaker','Learning Champion','Challenge Climber','Memory Master','Independent Learner','Versatility Master',
 'Proficiency Champion','Efficiency Champion','Clean Performance','All-Round Champion','Continental Champion','National Map Champion','Elite Cartographer','Grandmaster','Stormborn World Champion']
 const rules = [
 'Fastest finish','Fastest first attempt','Fastest without misses','Fastest without assistance','Fastest without misses or assistance','Average time across completed runs','Correct placements per minute','Lowest relative time variation over 3+ runs on the same map and difficulty','Lowest sum of best times for a complete collection',
 'Correct placements divided by all placements','Distinct flawless maps','Misses per 100 placements','Distinct unassisted maps','Distinct flawless, unassisted maps','Flawless first attempts','Accuracy on small pieces','Accuracy on large pieces','Lowest variation in accuracy across 3+ runs per map and difficulty',
 'Distinct maps','Complete collections','Distinct country puzzles','Distinct internal regions placed','Share of selected maps completed','Distinct Hard maps','Maps completed on all three difficulties','Distinct pieces placed on Hard without a miss on that piece','Complete collections with every map flawless',
 'Proficiency gain in points','Time saved as a percentage','Accuracy gain in percentage points','New personal best times after the initial finish','Maps with improved proficiency','Maps advanced to a higher difficulty','Replay proficiency after at least one day','Reduction in hints per 100 pieces','Average proficiency across at least two collections',
 '55% pace and 45% accuracy','Pace relative to piece count, small pieces and difficulty','Accuracy discounted for assistance','Average proficiency across all three difficulties','Proficiency on regional boards','Proficiency on country maps','Proficiency on maps with 30+ pieces','Equal parts clean play, Hard coverage and completion','40% proficiency, 20% clean play, 20% completion and 20% triple crowns']
 const modes=['easy','normal','hard']
 const mean=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null
 const unique=a=>new Set(a).size
 function group(rows,key){
  const groups=new Map()
  for(const row of rows){
   const k=key(row)
   if(!groups.has(k))groups.set(k,[])
   groups.get(k).push(row)
  }
  return [...groups.values()]
 }
 function catalog(games,collections){
  const maps=new Map()
  for(const g of games){
   const pieces=Object.keys(g.names)
   const sizes=pieces.map(k=>{
    const {size,b}=g.geometry[k]
    const n=size??Math.min(b[2],b[3])
    return n<45?'small':n>=90?'large':'medium'
   })
   const region=Object.keys(collections).find(k=>collections[k].includes(g.id))
   if(!region)throw Error('Missing collection '+g.id)
   maps.set(g.id,{id:g.id,title:g.title,region,board:region===g.id,pieces,sizes,n:pieces.length,
    weight:pieces.length+sizes.filter(s=>s==='small').length*.5})
  }
  return maps
 }
 function valid(r,maps){
  const m=maps.get(r?.id)
  return !!m && modes.includes(r.mode) && typeof r.first==='boolean' &&
   Number.isSafeInteger(r.end)&&r.end>0&&r.end<=Date.now()+60000 &&
   Number.isSafeInteger(r.ms)&&r.ms>0&&r.ms<31536000000 &&
   Number.isSafeInteger(r.hints)&&r.hints>=0&&r.hints<100000 &&
   Array.isArray(r.misses)&&r.misses.length<=10000&&r.misses.every(i=>Number.isInteger(i)&&i>=0&&i<m.n)
 }
 function metrics(r,m){
  const time=r.ms/1000, acc=100*m.n/(m.n+r.misses.length)
  const expected=m.weight*[3,4,5][modes.indexOf(r.mode)]
  const pace=100*expected/(expected+time)
  const clean=acc*m.n/(m.n+r.hints)
  return {...r,m,time,acc,pace,clean,skill:.55*pace+.45*acc}
 }
 const low=new Set([1,2,3,4,5,6,8,9,12,18])
 const pct=new Set([8,10,16,17,18,23,29])
 function worldMaps(maps){
  return new Map([...maps].filter(([,m])=>!m.board).map(([k,m])=>[k,{...m,world:true,n:1,pieces:[k],sizes:['medium'],weight:1}]))
 }
 function score(number,history,maps,mode='all',since=0){
  const rows=history.filter(r=>maps.has(r.id)&&!!maps.get(r.id).world===!!r.world&&r.end>=since&&(mode==='all'||mode===r.mode))
    .sort((a,b)=>a.end-b.end).map(r=>metrics(r,maps.get(r.id)))
  if(!rows.length)return null
  const byMap=group(rows,r=>r.id)
  const sets=group(rows,r=>r.id+'/'+r.mode)
  const count=pred=>unique(rows.filter(pred).map(r=>r.id))
  // Normalize broad speed contests to ten weighted pieces on Normal.
  const duration=r=>maps.size===1||number===9?r.time:r.time*40/(r.m.weight*[3,4,5][modes.indexOf(r.mode)])
  const fastest=a=>a.length?a.reduce((v,r)=>Math.min(v,duration(r)),Infinity):null
  const balanced=(a,key)=>mean(group(a,r=>r.id).map(g=>mean(group(g,r=>r.mode).map(h=>Math.max(...h.map(r=>r[key]))))))
  const skill=balanced(rows,'skill'),clean=balanced(rows,'clean')
  const coverage=100*byMap.length/maps.size, hard=count(r=>r.mode==='hard')
  const crowns=byMap.filter(g=>unique(g.map(r=>r.mode))===3).length
  const spread=key=>mean(sets.filter(g=>g.length>=3).map(g=>{
   const avg=mean(g.map(r=>r[key]))
   return 100*Math.sqrt(mean(g.map(r=>(r[key]-avg)**2)))/avg
  }))
  const accuracy=size=>{
   let hits=0,errors=0
   for(const r of rows){
    hits+=r.m.sizes.filter(s=>!size||s===size).length
    errors+=r.misses.filter(i=>!size||r.m.sizes[i]===size).length
   }
   return hits?100*hits/(hits+errors):null
  }
  const collections=group([...maps.values()],m=>m.region).filter(g=>g.length>1&&g.every(m=>byMap.some(a=>a[0].id===m.id)))
  const pairs=sets.filter(g=>g.length>=6).map(g=>[g.slice(0,3),g.slice(-3)])
  const avg=(g,k)=>mean(g.map(r=>r[k]))
  const gain=fn=>mean(pairs.map(([a,b])=>fn(a,b)))
  switch(number){
   case 1:return fastest(rows)
   case 2:return fastest(rows.filter(r=>r.first))
   case 3:return fastest(rows.filter(r=>!r.misses.length))
   case 4:return fastest(rows.filter(r=>!r.hints))
   case 5:return fastest(rows.filter(r=>!r.hints&&!r.misses.length))
   case 6:return mean(rows.map(duration))
   case 7:return 60*mean(rows.map(r=>r.m.n))/avg(rows,'time')
   case 8:return spread('time')
   case 9:return collections.length?Math.min(...collections.map(g=>g.reduce((sum,m)=>sum+fastest(rows.filter(r=>r.id===m.id)),0))):null
   case 10:return accuracy()
   case 11:return count(r=>!r.misses.length)
   case 12:return 100-accuracy()
   case 13:return count(r=>!r.hints)
   case 14:return count(r=>!r.hints&&!r.misses.length)
   case 15:return count(r=>r.first&&!r.misses.length)
   case 16:return accuracy('small')
   case 17:return accuracy('large')
   case 18:return spread('acc')
   case 19:return byMap.length
   case 20:return collections.length
   case 21:return count(r=>!r.m.board)
   case 22:return byMap.reduce((s,[r])=>s+(r.m.board?0:r.m.n),0)
   case 23:return coverage
   case 24:return hard
   case 25:return crowns
   case 26:return unique(rows.filter(r=>r.mode==='hard').flatMap(r=>r.m.pieces.map((_,i)=>r.misses.includes(i)?null:r.id+'/'+i).filter(Boolean)))
   case 27:return collections.filter(g=>g.every(m=>rows.some(r=>r.id===m.id&&!r.misses.length))).length
   case 28:return gain((a,b)=>avg(b,'skill')-avg(a,'skill'))
   case 29:return gain((a,b)=>100*(1-avg(b,'time')/avg(a,'time')))
   case 30:return gain((a,b)=>avg(b,'acc')-avg(a,'acc'))
   case 31:return sets.reduce((n,g)=>{let best=g[0].ms;for(const r of g)if(r.ms<best){best=r.ms;n++}return n},0)
   case 32:return pairs.length?unique(pairs.filter(([a,b])=>avg(b,'skill')>avg(a,'skill')).map(([a])=>a[0].id)):null
   case 33:return byMap.filter(g=>g.some((r,i)=>g.slice(0,i).some(x=>modes.indexOf(x.mode)<modes.indexOf(r.mode)))).length
   case 34:return balanced(sets.flatMap(g=>g.filter(r=>r.end-g[0].end>=86400000)),'skill')
   case 35:return gain((a,b)=>100*(avg(a,'hints')-avg(b,'hints'))/a[0].m.n)
   case 36:{const groups=group(rows,r=>r.m.region);return groups.length>=2?mean(groups.map(g=>balanced(g,'skill'))):null}
   case 37:return skill
   case 38:return balanced(rows,'pace')
   case 39:return clean
   case 40:return unique(rows.map(r=>r.mode))===3?mean(modes.map(d=>balanced(rows.filter(r=>r.mode===d),'skill'))):null
   case 41:return balanced(rows.filter(r=>r.m.board),'skill')
   case 42:return balanced(rows.filter(r=>!r.m.board),'skill')
   case 43:return balanced(rows.filter(r=>r.m.n>=30),'skill')
   case 44:return (clean+100*hard/maps.size+coverage)/3
   case 45:return .4*skill+.2*clean+.2*coverage+20*crowns/maps.size
  }
 }
 function format(n,v){
  if(v==null)return '—'
  if(n<=6||n===9)return v.toFixed(3)+' s'
  return Number(v.toFixed(2))+(pct.has(n)?'%':'')
 }
 return {worldMaps,names,rules,modes,low,catalog,valid,score,format}
})()
if(typeof module!=='undefined')module.exports=SRE
