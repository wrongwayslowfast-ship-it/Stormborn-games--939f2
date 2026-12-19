"""One-time polar board import from Natural Earth 1:50m admin_0_countries.
Requires shapely 2 and pyproj. Coordinates are illustrative, not treaty boundaries.
"""
from pathlib import Path
import json,sys
from shapely.geometry import shape,box
from shapely.ops import transform,polylabel
from shapely import affinity, get_parts, unary_union
from pyproj import Transformer

features=json.loads(Path(sys.argv[1]).read_text())['features']
world={f['properties']['ADM0_A3']:f['geometry'] for f in features}
def board(key,title,regions,epsg):
    tr=Transformer.from_crs(4326,epsg,always_xy=True)
    def project(parts):
        return unary_union([transform(tr.transform,p.segmentize(.3)).buffer(0) for p in get_parts(parts) if p.area]).simplify(3400)
    shapes=[project(v) for v in regions.values()]
    west,south,east,north=unary_union(shapes).bounds
    scale=min(900/(east-west),570/(north-south))
    game=dict(id=key,title=title,width=1000,height=635,pieceName='region',piecePlural='regions',names={},geometry={})
    for i,(name,geom) in enumerate(zip(regions,shapes),1):
        pol=affinity.affine_transform(geom,[scale,0,0,-scale,500-(east+west)*scale/2,317.5+(north+south)*scale/2])
        polys=[p for p in get_parts(pol) if p.area>.005]
        anchor=polylabel(max(polys,key=lambda a:a.area),tolerance=.2)
        d=''
        for p in polys:
            for ring in [p.exterior,*p.interiors]:
                d+='M'+' '.join(f'{x:.2f},{y:.2f}' for x,y in ring.coords)+'Z'
        x,y,r,b=pol.bounds
        game['names'][i]=name
        game['geometry'][i]=dict(d=d,c=[round(anchor.x,2),round(anchor.y,2)],b=[x,y,r-x,b-y],size=min(r-x,b-y))
    return 'SGE.register('+json.dumps(game,separators=(',',':'))+');\n'
names={'USA':'Alaska · United States','CAN':'Canada','GRL':'Greenland · Kingdom of Denmark','ISL':'Iceland','NOR':'Norway','SWE':'Sweden','FIN':'Finland','RUS':'Russia'}
arctic={n:shape(world[k]).buffer(0).intersection(box(-180,64,180,90)) for k,n in names.items()}
ice=shape(world['ATA']).buffer(0)
def degree(x):
    return str(abs(x))+'°'+(('W' if x<0 else 'E') if 0<abs(x)<180 else '')
south={degree(x)+' to '+degree(x+45):ice.intersection(box(x,-90,x+45,-60)) for x in range(-180,180,45)}
register=board('arctic','Arctic',arctic,3413)+board('antarctica','Antarctica',south,3031)
page=Path('index.html')
s=page.read_text()
assert '?game=arctic' not in s
s=s.replace('<a href="#south-america">','<a href="#poles">Polar regions</a><a href="#south-america">',1)
s=s.replace('<h2 id="south-america">','''<h2 id="poles">Polar regions</h2>
<section class="feature"><div><span class="brand">NORTH POLE</span><h2>Arctic</h2><p>Assemble the land around the Arctic Ocean. This view extends to 64° N to include northern Iceland.</p><a class="play" href="?game=arctic">Play Arctic puzzle →</a></div></section>
<section class="feature" style="margin-top:12px"><div><span class="brand">SOUTH POLE</span><h2>Antarctica</h2><p>Meet at the South Pole by joining eight longitude sectors. These are puzzle divisions with no political meaning.</p><a class="play" href="?game=antarctica">Play Antarctica puzzle →</a></div></section><h2 id="south-america">''',1)
s=s.replace("if(requestedEurope==='greenland')document.body.dataset.game='greenland';",register+"const polarIds=['arctic','antarctica'];\nif(requestedEurope==='greenland'||polarIds.includes(requestedEurope))document.body.dataset.game=requestedEurope;")
s=s.replace("if(game.id==='greenland'||europeIds", "if(polarIds.includes(game.id)||game.id==='greenland'||europeIds")
s=s.replace("if(continental || regionIds", "if(game.id==='greenland'||polarIds.includes(game.id)||continental || regionIds")
s=s.replace("if(game.id==='greenland'){", """if(polarIds.includes(game.id)){
 document.querySelector('#gameScreen header p').textContent=game.id==='arctic'?'North Pole · Land north of 64° N · Eight regional pieces':'South Pole · Eight 45° longitude sectors · No political boundaries'
 document.querySelector('#gameScreen .foot').textContent='Natural Earth · Polar stereographic projection. Earn coins on every replay.'
}
if(game.id==='greenland'){""",1)
page.write_text(s)
