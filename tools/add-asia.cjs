'use strict';
module.exports=function addAsia(html,game){
 const replace=(from,to)=>{if(!html.includes(from)||html.indexOf(from)!==html.lastIndexOf(from))throw Error('Missing or ambiguous integration anchor: '+from.slice(0,100));html=html.replace(from,()=>to);};
 if(html.includes('SGE.register({"id":"asia"'))throw Error('Already integrated');
 replace('<h2>Future puzzle library</h2><div class="cards"><section class="card muted"><small>CONTINENT</small><h3>Asia</h3><p>Country pieces</p><span class="status">Planned</span></section>', '<h2>Asia</h2><div class="cards"><section class="card"><h3>Asia</h3><p>'+Object.keys(game.names).length+' countries and areas</p><a class="play" href="?game=asia">Play Asia puzzle →</a></section></div><h2>Future puzzle library</h2><div class="cards">');
 const marker='</script><script>/* Generic SVG puzzle renderer and pointer/keyboard input adapter. */';
 replace(marker, 'SGE.register('+JSON.stringify(game)+');if(new URLSearchParams(location.search).get("game")==="asia"){document.body.dataset.game="asia";europeIds.push("asia");}'+marker);
 replace('const {geometry,names,width:W,height:H}=game;', 'if(game.id==="asia"){document.querySelector("#gameScreen .stat").lastChild.textContent=" countries and areas";document.querySelector("#gameScreen .foot").textContent="Natural Earth 1:50m (public domain) · simplified boundaries; transcontinental countries shown in full · separate playable areas do not imply a position on sovereignty · not for navigation.";document.querySelector("#map").setAttribute("aria-label","Asia puzzle map");document.getElementById("neZoom").textContent="South Asia";document.querySelector(".trayhead h2").firstChild.textContent="Country pieces ";}const {geometry,names,width:W,height:H}=game;');
 replace("game.id==='mexico'?geometry['1'].c[0]", "game.id==='asia'?geometry.IND.c[0]:game.id==='mexico'?geometry['1'].c[0]");
 replace("game.id==='mexico'?geometry['1'].c[1]", "game.id==='asia'?geometry.IND.c[1]:game.id==='mexico'?geometry['1'].c[1]");
 replace('function targetAt(x,y){const p=mapPoint(x,y);','function targetAt(x,y){const micro=document.elementFromPoint(x,y)?.closest("[data-asia-target]");if(micro&&micro.dataset.asiaTarget===session.selected)return session.selected;const p=mapPoint(x,y);');
 replace('</script></body></html>', `</script><script>
 if(game.id==="asia"){
 const target=svgEl("circle",{fill:"#42c9ff","fill-opacity":".48",stroke:"#fff","stroke-width":"1",role:"button",tabindex:"0"});
 const refresh=()=>{const id=session.selected,g=geometry[id];if(!g||session.placed.has(id)||Math.min(g.b[2],g.b[3])>12||!(session.mode==="easy"||hintId===id)){target.remove();return;}target.dataset.asiaTarget=id;target.setAttribute("aria-label",names[id]+" location");target.setAttribute("cx",g.c[0]);target.setAttribute("cy",g.c[1]);const units=view[2]/Math.max(map.clientWidth,1);target.setAttribute("r",Math.max(1.5,Math.min(15,units*14)));if(!target.isConnected)map.append(target);};
 target.addEventListener("click",e=>{e.stopPropagation();if(Date.now()<blockMapClickUntil)return;if(session.selected===target.dataset.asiaTarget)place(session.selected);refresh();});target.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();if(session.selected===target.dataset.asiaTarget)place(session.selected);refresh();}});setInterval(refresh,100);
 }
 </script></body></html>`);
 return html.replaceAll('1.0.12','1.0.13');
};