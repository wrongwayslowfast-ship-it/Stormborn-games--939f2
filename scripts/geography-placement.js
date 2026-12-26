// Multi-part territories can span hundreds of map units while their actual
// placement anchor lies in a tiny enclave. Size the existing hint marker by
// the *anchor-containing* polygon, not the bounding box of all disconnected land.
const anchorTargetSizes=new WeakMap()
function anchorTargetSize(g){
 if(!g)return Infinity;
 if(anchorTargetSizes.has(g))return anchorTargetSizes.get(g);
 const baseline=g.size??Math.min(g.b[2],g.b[3]);let result=baseline;
 if(Array.isArray(g.c)&&g.c.length===2&&typeof g.d==='string'){
  const [cx,cy]=g.c;
  // Our generated geography consists of simple absolute M/L/Z rings. If
  // an imported geometry uses other SVG commands, retain the legacy size.
  if(!/[^MLZ0-9.,+eE\s-]/.test(g.d))for(const match of g.d.matchAll(/M([^M]*?)Z/g)){
   const nums=match[1].match(/-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?/g)?.map(Number)??[];
   if(nums.length<6||nums.length%2||nums.some(n=>!Number.isFinite(n)))continue;
   let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,inside=false;
   for(let i=0,j=nums.length-2;i<nums.length;j=i,i+=2){
    const x=nums[i],y=nums[i+1],xx=nums[j],yy=nums[j+1];
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
    if((y>cy)!==(yy>cy)&&cx<(xx-x)*(cy-y)/(yy-y)+x)inside=!inside;
   }
   if(inside&&x1>x0&&y1>y0)result=Math.min(result,x1-x0,y1-y0);
  }
 }
 anchorTargetSizes.set(g,result);return result;
}

// Selected piece touch assistance. All hit distances are in screen CSS pixels,
// so the same tolerance works on the website and in the Android WebView.
const placementPaths = new WeakMap();
let placementContext;
function selectedNear(x,y){
 const id=session.selected,p=paths[id];
 if(!id||!p||session.placed.has(id))return false;
 const rect=map.getBoundingClientRect(),matrix=map.getScreenCTM();
 if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom||!matrix)return false;
 const point=mapPoint(x,y);
 if(p.isPointInFill(point))return true;
 const mode=session.mode;
 if(mode==='hard')return false;
 // Never steal a tap that belongs to a different geographic target,
 // even when the neighboring piece has already been completed.
 const direct=document.elementFromPoint(x,y)?.closest('[data-state]')?.dataset.state;
 if(direct&&direct!==id)return false;
 const radius=mode==='easy'?18:9;
 if(typeof building!=='undefined'&&building){
  const targets=worldAreasAt(x,y,radius);
  if(targets.length!==1||targets[0]!==id)return false;
 }
 const scale=Math.hypot(matrix.a,matrix.b);
 if(!Number.isFinite(scale)||scale<=0)return false;
 try{
  // A real round coastline stroke reaches even minute or detached islands
  // that a sparse grid of test points can miss.
  placementContext??=document.createElement('canvas').getContext('2d');
  if(placementContext&&typeof Path2D==='function'){
   let outline=placementPaths.get(p);
   if(!outline){outline=new Path2D(p.getAttribute('d'));placementPaths.set(p,outline);}
   placementContext.lineWidth=2*radius/scale;
   placementContext.lineJoin='round';
   placementContext.lineCap='round';
   return placementContext.isPointInStroke(outline,point.x,point.y);
  }
 }catch{/* Old WebView: retain conservative point sampling. */}
 for(let r=0;r<radius;){
  r=Math.min(radius,r+2);
  for(let a=0;a<24;a++){
   const t=a*Math.PI/12;
   if(p.isPointInFill(mapPoint(x+r*Math.cos(t),y+r*Math.sin(t))))return true;
  }
 }
 return false;
}

// Browse/assist the whole projected map. Full geometry bounding boxes include
// overseas rings that the tray's mainland bounding box intentionally omits.
// Distances use CSS pixels; exact polygon hits win, and an ambiguous cluster
// returns all plausible nearby areas for explicit user selection.
const geographyBoxes=new WeakMap()
function worldAreasAt(x,y,radius=12){
 if(!building)return []
 const rect=map.getBoundingClientRect(),matrix=map.getScreenCTM()
 if(!matrix||x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return []
 const scale=Math.hypot(matrix.a,matrix.b)
 if(!Number.isFinite(scale)||scale<=0)return []
 const point=mapPoint(x,y),margin=radius/scale,exact=[],nearby=[]
 for(const id of ids){
  const p=paths[id];if(!p)continue
  let b=geographyBoxes.get(p)
  if(!b){b=p.getBBox();geographyBoxes.set(p,b)}
  if(point.x<b.x-margin||point.x>b.x+b.width+margin||point.y<b.y-margin||point.y>b.y+b.height+margin)continue
  if(p.isPointInFill(point)){exact.push(id);continue}
  // Native distance-to-shore tests in the same SVG coordinate system; the
  // screen-space threshold does not change when the player pinches to zoom.
  let distance=null
  try{
   placementContext??=document.createElement('canvas').getContext('2d')
   if(placementContext&&typeof Path2D==='function'){
    let outline=placementPaths.get(p)
    if(!outline){outline=new Path2D(p.getAttribute('d'));placementPaths.set(p,outline)}
    placementContext.lineJoin='round';placementContext.lineCap='round'
    const within=css=>{placementContext.lineWidth=2*css/scale;return placementContext.isPointInStroke(outline,point.x,point.y)}
    if(within(radius)){let low=0,high=radius;for(let i=0;i<6;i++){let mid=(low+high)/2;if(within(mid))high=mid;else low=mid}distance=high}
   }
  }catch{/* Native fallback below. */}
  if(distance===null){
   // Older WebViews: sample a bounded screen-pixel search, not degree offsets.
   for(let r=2;r<=radius&&distance===null;r+=2)for(let a=0;a<20;a++){
    const t=a*Math.PI/10
    if(p.isPointInFill(mapPoint(x+r*Math.cos(t),y+r*Math.sin(t)))){distance=r;break}
   }
  }
  if(distance!==null)nearby.push({id,distance})
 }
 if(exact.length)return exact
 nearby.sort((a,b)=>a.distance-b.distance||a.id.localeCompare(b.id))
 if(!nearby.length)return []
 // More than one plausible target within a 3-pixel distance difference is
 // unresolved. Never silently pick one island in a closely spaced cluster.
 return nearby.filter(r=>r.distance-nearby[0].distance<=3).map(r=>r.id)
}
function worldCountryAt(x,y){
 const found=worldAreasAt(x,y)
 return found.length===1?found[0]:null
}
