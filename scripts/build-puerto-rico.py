"""Add Puerto Rico from Census 2024 1:500k municipios and Natural Earth 1:50m.

Usage: python scripts/build-puerto-rico.py COUNTY_ZIP NATURAL_EARTH_GEOJSON
Offline regeneration only; dependencies pyshp and shapely. No network calls.
Preserve every previously registered atlas shape and move only PRI out of neutral land.
"""
import json, sys
from pathlib import Path
from shapefile import Reader
from shapely.geometry import shape
from shapely.ops import transform, polylabel

root=Path(__file__).resolve().parents[1]
reader=Reader(sys.argv[1],encoding='utf-8')
records=[r for r in reader.iterShapeRecords() if r.record['STATEFP']=='72']
assert len(records)==78 and len({r.record['COUNTYFP'] for r in records})==78
shapes={r.record['COUNTYFP']:shape(r.shape.__geo_interface__) for r in records}
names={r.record['COUNTYFP']:r.record['NAME'] for r in records}
assert all(s.is_valid and not s.is_empty for s in shapes.values())
xmin=min(s.bounds[0] for s in shapes.values()); xmax=max(s.bounds[2] for s in shapes.values())
ymin=min(s.bounds[1] for s in shapes.values()); ymax=max(s.bounds[3] for s in shapes.values())
# Local map, preserving approximate physical aspect ratio at PR latitude.
from math import cos,radians
ratio=cos(radians((ymin+ymax)/2))
scale=min(920/((xmax-xmin)*ratio),555/(ymax-ymin))
def proj(x,y,z=None):return (500+(x-(xmin+xmax)/2)*scale*ratio,317.5-(y-(ymin+ymax)/2)*scale)
def polygons(s):return [s] if s.geom_type=='Polygon' else list(s.geoms)
def points(r):return [(round(x,3),round(y,3)) for x,y in r.coords]
def path(rings):return ''.join('M'+' '.join('%g,%g'%q for q in r)+'Z' for r in rings)
def attrs(s):
    largest=max(polygons(s),key=lambda p:p.area)
    c=polylabel(largest,tolerance=.01)
    x,y,X,Y=s.bounds
    bx,by,bX,bY=largest.bounds
    d=path([points(r) for p in polygons(s) for r in [p.exterior,*p.interiors]])
    return dict(d=d,c=[round(c.x,3),round(c.y,3)],b=[round(x,3),round(y,3),round(X-x,3),round(Y-y,3)],size=round(min(bX-bx,bY-by),3))
game=dict(id='puerto-rico',title='Puerto Rico',width=1000,height=635,pieceName='municipio',piecePlural='municipios',names={k:names[k] for k in sorted(names)},geometry={k:attrs(transform(proj,shapes[k])) for k in sorted(names)})
territory_file=root/'planet/territory-puzzles.json'
existing=json.loads(territory_file.read_text()) if territory_file.exists() else []
for i,prior in enumerate(existing):
    if prior['id']=='puerto-rico':
        if 'region' in prior:game['region']=prior['region']
        existing[i]=game
        break
else:existing.append(game)
territory_file.write_text(json.dumps(existing,ensure_ascii=False,separators=(',',':'))+'\n')

feature=next(f for f in json.loads(Path(sys.argv[2]).read_text())['features'] if f['properties']['ADM0_A3']=='PRI')
assert feature['properties']['ISO_A2']=='PR' and feature['properties']['ISO_A3']=='PRI'
s=transform(lambda x,y,z=None:(14+(180+x)*2.7,19+(85-y)*3),shape(feature['geometry']))
world=attrs(s)
# Match the existing generator's rounded, consecutive-coordinate-deduplicated path.
rings=[]
for p in polygons(s):
    for r in [p.exterior,*p.interiors]:
        ring=[]
        for q in points(r):
            if not ring or ring[-1]!=q:ring.append(q)
        if len(set(ring))>=3:rings.append(ring)
world['d']=path(rings);world['iso']='PRI'
atlas_path=root/'planet/atlas.json'
atlas=json.loads(atlas_path.read_text())
if 'puerto-rico' in atlas['geometry']:
    assert atlas['geometry']['puerto-rico']['d']==world['d']
    world=atlas['geometry']['puerto-rico']
else:
    assert len(atlas['geometry'])==198
    assert atlas['land'].count(world['d'])==1,'PRI must occur exactly once in original neutral land'
    atlas['land']=atlas['land'].replace(world['d'],'',1)
atlas['geometry']['puerto-rico']=world
coverage_file=root/'planet/geography-coverage.json'
expected=json.loads(coverage_file.read_text())['worldCount'] if coverage_file.exists() else 199
assert len(atlas['geometry'])==expected
atlas_path.write_text(json.dumps(atlas,separators=(',',':')))
print('78 Puerto Rico municipios and',expected,'playable atlas entries')
