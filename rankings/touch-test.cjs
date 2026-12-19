const {chromium}=require('playwright'), assert=require('assert');
(async()=>{
const b=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']});
try{
const p=await b.newPage({viewport:{width:390,height:844},hasTouch:true});
p.setDefaultTimeout(5000)
p.on('pageerror',e=>console.log(e.message))
const url='http://localhost:4168/';await p.route('http://localhost:4168/**',route=>route.fulfill({path:process.cwd()+'/index.html',contentType:'text/html'}))
for(const [key,mode] of [['oceania','easy'],['central-america','normal'],['caribbean','hard'],['africa','easy'],['kiribati','normal'],['belize','easy']]){
await p.goto(url+'?game='+key)
await p.selectOption('#mode',mode)
let n=await p.locator('.piece').count()
for(let i=0;i<n;i++){
 const piece=p.locator('.piece').first()
 await piece.tap()
 await p.locator('#hint').tap()
 await p.locator('#map').scrollIntoViewIfNeeded()
 const locate=()=>p.evaluate(()=>{
 const path=document.querySelector('.slot.hint'),marker=document.querySelector('#microstateTarget')
 for(const el of [marker,path]){
 const r=el.getBoundingClientRect()
 for(let k=0;k<3000;k++){
 let x=r.x+r.width*(k?Math.random():.5),y=r.y+r.height*(k?Math.random():.5)
 if(el.contains(document.elementFromPoint(Math.round(x),Math.round(y))))return [Math.round(x),Math.round(y)]
 }
 }
 })
 let point=await locate()
 if(!point){await p.locator('#focus').tap();point=await locate()}
 if(!point)throw Error('no target '+key+' '+i)
 await p.touchscreen.tap(...point)
 assert.equal(await p.locator('#count').innerText(),(i+1)+'/'+n)
 if(i===0){await p.reload(); assert.equal(await p.locator('#count').innerText(),'1/'+n)}
}
console.log(key,mode,await p.locator('#wintext').innerText())
await p.locator('#library').tap()
await p.waitForSelector('#playUSA',{state:'visible'})
}
}finally{await b.close()}
})()
