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
