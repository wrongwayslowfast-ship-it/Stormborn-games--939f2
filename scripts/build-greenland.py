"""Insert Greenland once. Pass the GRL ADM1 geoBoundaries file. Needs pyproj and shapely."""
import json,sys
from pathlib import Path
from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform,polylabel
from shapely import affinity
page=Path('index.html')
s=page.read_text()
assert '?game=greenland' not in s
# Arctic polar stereographic with central meridian 45 W.
project=Transformer.from_crs('EPSG:4326','EPSG:3413',always_xy=True)
shapes={}
for f in json.loads(Path(sys.argv[1]).read_text())['features']:
    name=f['properties']['shapeName']
    shapes[name]=transform(project.transform,shape(f['geometry'])).simplify(500)
assert len(shapes)==6
bounds=[a.bounds for a in shapes.values()]
west,south,east,north=[f(col) for f,col in zip([min,min,max,max],zip(*bounds))]
scale=min(900/(east-west),570/(north-south))
game=dict(id='greenland',title='Greenland',width=1000,height=635,pieceName='region',piecePlural='regions',names={},geometry={})
for i,(title,obj) in enumerate(shapes.items(),1):
    key=str(i)
    pol=affinity.affine_transform(obj,[scale,0,0,-scale,500-(east+west)*scale/2,317.5+(north+south)*scale/2])
    polys=list(pol.geoms) if pol.geom_type=='MultiPolygon' else [pol]
    anchor=polylabel(max(polys,key=lambda a:a.area).buffer(0),tolerance=.4)
    d=''
    for p in polys:
        for ring in [p.exterior,*p.interiors]:
            d+='M'+' '.join(f'{x:.2f},{y:.2f}' for x,y in ring.coords)+'Z'
    x,y,r,b=pol.bounds
    game['names'][key]=title
    game['geometry'][key]=dict(d=d,c=[round(anchor.x,2),round(anchor.y,2)],b=[x,y,r-x,b-y],size=min(r-x,b-y))
card='<section class="feature" style="margin-top:12px"><div><span class="brand">NORTH AMERICA · ARCTIC</span><h2>Greenland · Kalaallit Nunaat</h2><p>Five municipalities and Northeast Greenland National Park. Greenland is an autonomous territory within the Kingdom of Denmark.</p><a class="play" href="?game=greenland">Play Greenland puzzle →</a></div></section>'
s=s.replace('<h2 id="south-america">',card+'<h2 id="south-america">',1)
s=s.replace('const regionIds=',"SGE.register("+json.dumps(game,separators=(',',':'))+");\nif(requestedEurope==='greenland')document.body.dataset.game='greenland';\nconst regionIds=",1)
s=s.replace('if(europeIds.includes(game.id)||asiaIds.includes(game.id)||regionIds.includes(game.id))',"if(game.id==='greenland'||europeIds.includes(game.id)||asiaIds.includes(game.id)||regionIds.includes(game.id))")
s=s.replace("document.getElementById('map').setAttribute('aria-label',game.title", """if(game.id==='greenland'){
 document.querySelector('#gameScreen header p').textContent='Kalaallit Nunaat · Arctic North America · Autonomous within the Kingdom of Denmark'
 document.querySelector('#gameScreen .foot').innerHTML='Five municipalities and the national park. Simplified 2020 boundaries, geoBoundaries / Wikipedia · <a style="color:inherit" href="https://creativecommons.org/licenses/by-sa/3.0/de/" target="_blank" rel="noopener">CC BY-SA 3.0 DE</a>'
}
document.getElementById('map').setAttribute('aria-label',game.title""",1)
s=s.replace('All 197 countries are in place.','All 198 countries and territories are in place.')
page.write_text(s)
