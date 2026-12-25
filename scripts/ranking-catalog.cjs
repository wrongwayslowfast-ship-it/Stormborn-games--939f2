// Extract only the map metadata needed to check results. Never accept client geometry.
const fs=require('node:fs'), SRE=require('../rankings/engine.js')
const html=fs.readFileSync('index.html','utf8')
const games=[...html.matchAll(/SGE\.register\((\{"id":.*?\})\);/g)].map(m=>JSON.parse(m[1]))
const geometry=JSON.parse(html.match(/^const geometry=(\{.*\});$/m)[1])
games.unshift({id:'usa',title:'United States',names:geometry,geometry})
function ids(name){return JSON.parse(html.match(new RegExp('const '+name+'=(\\[.*?\\]);'))[1])}
const groups={'arctic':['arctic'],'antarctica':['antarctica'],'north-america':['usa','mexico','canada','greenland'],'south-america':ids('southIds'),asia:[...ids('asiaIds'),'vietnam'],europe:ids('europeIds')}
let region
for(const id of ids('regionIds')){
 if(['africa','oceania','central-america','caribbean'].includes(id))groups[region=id]=[]
 groups[region].push(id)
}
for(const territory of JSON.parse(fs.readFileSync("planet/territory-puzzles.json"))){
 if(!games.some(g=>g.id===territory.id))games.push(territory)
 const group=groups[territory.region||'caribbean'];if(!group.includes(territory.id))group.push(territory.id)
}
const maps=SRE.catalog(games,groups)
if(maps.size!==246)throw Error('Unexpected catalog size')
fs.writeFileSync('rankings/catalog.json',JSON.stringify([...maps.values()].map(({pieces,...m})=>m)))
