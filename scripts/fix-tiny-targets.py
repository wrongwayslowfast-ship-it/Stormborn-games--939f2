from pathlib import Path
p=Path('index.html')
s=p.read_text()
def rep(a,b):
 global s
 assert a in s,a
 s=s.replace(a,b,1)
rep("function clearHint(){","function clearHint(){document.getElementById('tinyHintTarget')?.remove();")
rep("function targetAt(x,y){const p=mapPoint(x,y);","function targetAt(x,y){const p=mapPoint(x,y);const marker=document.getElementById('tinyHintTarget');if(marker&&session.selected===hintId&&Math.hypot(p.x-Number(marker.getAttribute('cx')),p.y-Number(marker.getAttribute('cy')))<=Number(marker.getAttribute('r')))return hintId;")
rep("paths[session.selected].classList.add('hint');say(","paths[session.selected].classList.add('hint');const g=geometry[hintId];if(Math.min(g.b[2],g.b[3])<8){const [cx,cy]=g.c;const marker=svgEl('circle',{id:'tinyHintTarget',cx,cy,r:Math.max(2,view[2]*0.035),fill:'#ffd54f','fill-opacity':'.65',stroke:'#fff','stroke-width':'2','vector-effect':'non-scaling-stroke',role:'button','aria-label':'Place '+names[hintId]});marker.addEventListener('click',()=>place(hintId));map.append(marker);}say(")
rep("map.setAttribute('viewBox',view.join(' '));","map.setAttribute('viewBox',view.join(' '));document.getElementById('tinyHintTarget')?.setAttribute('r',Math.max(2,w*0.035));")
s=s.replace('1.0.11','1.0.12')
p.write_text(s)
