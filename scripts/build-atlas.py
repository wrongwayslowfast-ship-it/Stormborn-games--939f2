"""Rebuild the world layer from the Natural Earth 1:50m country data cache."""
import sys,json
from pathlib import Path

def rings(feature):
    geom = feature["geometry"]
    assert geom["type"] in ("Polygon", "MultiPolygon")
    coords = geom["coordinates"]
    return coords if geom["type"] == "Polygon" else [r for poly in coords for r in poly]


def bounds(points):
    x, y = zip(*points)
    return [min(x), min(y), round(max(x)-min(x), 2), round(max(y)-min(y), 2)]


def anchor(outlines):
    # Find an interior point on the widest island, avoiding holes and ocean.
    lines = [(a,b,c,d) for ring in outlines for (a,b),(c,d) in zip(ring,ring[1:]+ring[:1]) if b != d]
    largest = max(outlines, key=lambda r: abs(sum(a*d-b*c for (a,b),(c,d) in zip(r,r[1:]+r[:1]))))
    _, top, width, height = bounds(largest)
    spans = []
    for i in range(1,16):
        y = top + height*i/16
        xs = sorted(a+(c-a)*(y-b)/(d-b) for a,b,c,d in lines if (b>y)!=(d>y))
        spans.extend(((r-l)*(1-abs(i-8)/12), (l+r)/2, y) for l,r in zip(xs[::2], xs[1::2]))
    _, x, y = max(spans)
    return [round(x,3),round(y,3)], min(width,height)


features = json.loads(Path(sys.argv[1]).read_text())['features']
world = {f['properties']['ADM0_A3']:f for f in features}
codes = {f['properties']['ADMIN'].lower().replace(' ','-'):k for k,f in world.items()}
codes.update({'usa':'USA','serbia':'SRB','vatican-city':'VAT','turkiye':'TUR',
              'timor-leste':'TLS','tanzania':'TZA','micronesia':'FSM','bahamas':'BHS'})
coverage=json.loads(Path('planet/geography-coverage.json').read_text())
codes.update({x['puzzleId']:x['sourceCode'] for x in coverage['countryUnits'] if x['kind']=='independent'})
catalog = json.loads(Path('rankings/catalog.json').read_text())
atlas = {}
used = set()


def project(iso):
    result = []
    for r in rings(world[iso]):
        pts = []
        for lon,lat,*_ in r:
            q = (round(14+(180+lon)*2.7,3),round(19+(85-lat)*3,3))
            if not pts or pts[-1]!=q:
                pts.append(q)
        if len(set(pts))>=3:
            result.append(pts)
    return result


def path(rings):
    return ''.join('M'+' '.join('%g,%g'%q for q in ring)+'Z' for ring in rings)


for g in catalog:
    if g['board']:
        continue
    k = g['id']
    iso = codes[k]
    assert iso not in used
    keys = [iso]+{'CYP':['CYN'],'SOM':['SOL'],'CHN':['HKG','MAC']}.get(iso,[])
    used.update(keys)
    outlines = [r for code in keys for r in project(code)]
    c,size = anchor(outlines)
    # Keep distant outlying islands on the globe; frame the main landmass in the tray.
    nearby = [r for r in outlines if abs(r[0][0]-c[0])<120 and abs(r[0][1]-c[1])<100]
    b = bounds(p for r in nearby or outlines for p in r)
    atlas[k] = dict(d=path(outlines),c=c,b=b,size=size,iso=iso)
assert len(atlas)==coverage["worldCount"]
land = path([r for code in world if code not in used and code!='ATA' for r in project(code)])
assert not land,'Unaccounted neutral geography'
Path('planet/atlas.json').write_text(json.dumps(dict(geometry=atlas,land=land),separators=(',',':')))
