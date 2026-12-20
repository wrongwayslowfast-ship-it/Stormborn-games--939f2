// Give the selected small or multipart shape a finger-sized coastline buffer.
// Place it below the real map paths so exact neighboring land always wins.
const touchTarget=svgEl('path',{'aria-hidden':'true',fill:'none',stroke:'transparent','stroke-linejoin':'round','stroke-linecap':'round','vector-effect':'non-scaling-stroke','pointer-events':'stroke',cursor:'pointer'});
touchTarget.id='selectedTouchTarget';
touchTarget.style.display='none';
map.insertBefore(touchTarget,$('slots'));
touchTarget.addEventListener('click',()=>place(session.selected));
function updateTouchTarget(){
 const id=session.selected;
 touchTarget.style.display='none';
 delete touchTarget.dataset.state;
 if(!id||$('gameScreen').hidden)return;
 const {b,d,size}=geometry[id], scale=map.getScreenCTM()?.a;
 if(!scale)return;
 const small=(size??Math.min(b[2],b[3]))*scale<48;
 const multipart=(d.match(/[Mm]/g)||[]).length>1;
 if(!small&&!multipart)return;
 touchTarget.setAttribute('d',d);
 touchTarget.setAttribute('stroke-width',small?36:24);
 touchTarget.dataset.state=id;
 touchTarget.style.display='';
}
