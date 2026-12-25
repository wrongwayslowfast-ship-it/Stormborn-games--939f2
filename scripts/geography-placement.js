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

// Browse the world without requiring an earned piece. Exact polygons take
// priority over a small screen-space area around tiny-island interior anchors.
// If two islands are comparably close, leave the tap unassigned; the accessible
// all-country picker offers an unambiguous alternative.
function worldCountryAt(x,y){
 if(!building||session.selected)return null;
 const rect=map.getBoundingClientRect(),matrix=map.getScreenCTM();
 if(!matrix||x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return null;
 const point=mapPoint(x,y),candidates=[];
 for(const id of ids){
  const p=paths[id];if(!p)continue;
  if(p.isPointInFill(point))return id;
  const {c,b}=geometry[id],screen=map.createSVGPoint();[screen.x,screen.y]=c;
  const q=screen.matrixTransform(matrix),scale=Math.hypot(matrix.a,matrix.b);
  if(Math.min(b[2],b[3])*scale>=18)continue;
  const distance=Math.hypot(q.x-x,q.y-y);
  if(distance<=10)candidates.push([distance,id]);
 }
 candidates.sort((a,b)=>a[0]-b[0]);
 return candidates.length&&(!candidates[1]||candidates[1][0]-candidates[0][0]>=2)?candidates[0][1]:null;
}
