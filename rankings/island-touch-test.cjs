const assert=require('node:assert/strict');
const {chromium}=require('playwright');
const file=process.argv[2]||'index.html';
(async()=>{
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
 try{
  const context=await b.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  await context.route('**/*',r=>r.request().url().startsWith('http://localhost:4168/')?r.fulfill({path:file,contentType:'text/html'}):r.abort());
  const p=await context.newPage();
  p.on('dialog',d=>d.accept());
  async function open(game,id,mode='easy'){
   await p.goto('http://localhost:4168/?game='+game);
   await p.selectOption('#mode',mode);
   await p.locator('.piece[data-id="'+id+'"]').tap();
   await p.locator('#map').scrollIntoViewIfNeeded();
  }
  async function softPoint(){
   return p.evaluate(()=>{
    const target=document.querySelector('#selectedTouchTarget');
    const map=document.querySelector('#map');
    const r=map.getBoundingClientRect();
    for(let y=Math.ceil(Math.max(r.top,0));y<Math.min(r.bottom,innerHeight);y+=2){
     for(let x=Math.ceil(Math.max(r.left,0));x<Math.min(r.right,innerWidth);x+=2){
      if(document.elementFromPoint(x,y)!==target)continue;
      if(targetAt(x,y)!==session.selected)continue;
      return [x,y];
     }
    }
    return null;
   });
  }
  async function hit(allowMarker=false){
   let point=await softPoint();
   if(!point&&allowMarker){const r=await p.locator("#microstateTarget").boundingBox();if(r)point=[r.x+r.width/2,r.y+r.height/2]}
   assert.ok(point,'expected reachable expanded target');
   const before=await p.locator('#miss').innerText();
   await p.touchscreen.tap(...point);
   assert.equal(await p.locator('#count').innerText(), '1/'+await p.evaluate(()=>ids.length));
   assert.equal(await p.locator('#miss').innerText(),before);
   assert.equal(await p.locator('#selectedTouchTarget').evaluate(el=>el.style.display),'none');
   await p.reload();assert.match(await p.locator('#count').innerText(),/^1\//);
  }
  await open('usa','HI');await hit();
  console.log('Hawaii: near-island touch and reload passed');
  await open('usa','RI','normal');
  await p.evaluate(()=>zoom(.65,...geometry.RI.c));
  await p.locator('#map').scrollIntoViewIfNeeded();
  // The actual neighbor retains precedence over the transparent coastline buffer.
  assert.equal(await p.evaluate(()=>document.querySelector('#selectedTouchTarget').compareDocumentPosition(document.querySelector('#slots'))&Node.DOCUMENT_POSITION_FOLLOWING),4);
  await hit(true);
  console.log('Rhode Island: zoomed touch and reload passed');
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
