"""Import four collections into v1.0.13. Usage: python scripts/build-regions.py CACHE"""
import html
import json
import math
import re
import sys
import urllib.request
from pathlib import Path

cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True)
groups = {
    "Africa": "DZA AGO BEN BWA BFA BDI CPV CMR CAF TCD COM COG COD CIV DJI EGY GNQ ERI SWZ ETH GAB GMB GHA GIN GNB KEN LSO LBR LBY MDG MWI MLI MRT MUS MAR MOZ NAM NER NGA RWA STP SEN SYC SLE SOM ZAF SSD SDN TZA TGO TUN UGA ZMB ZWE",
    "Oceania": "AUS FJI KIR MHL FSM NRU NZL PLW PNG WSM SLB TON TUV VUT",
    "Central America": "BLZ CRI SLV GTM HND NIC PAN",
    "Caribbean": "ATG BHS BRB CUB DMA DOM GRD HTI JAM KNA LCA VCT TTO",
}


def fetch(name, url):
    path = cache / name
    if not path.exists():
        urllib.request.urlretrieve(url, path)
    return json.loads(path.read_text())["features"]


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


def make(title, pieces, pacific, regional=False):
    def lon(x):
        return x+360 if pacific and x<0 else x
    west,south,w,h = bounds((lon(x),y) for _,rr in pieces for ring in rr for x,y,*_ in ring)
    factor = math.cos(math.radians(south+h/2))
    scale = min(910/(w*factor),550/h)
    def project(x,y,*_):
        return (round(500+(lon(x)-west-w/2)*scale*factor,2),
                round(317.5+(south+h/2-y)*scale,2))
    names, geometry = {}, {}
    for i,(name,rr) in enumerate(pieces,1):
        key = str(i)
        names[key] = name
        outlines = []
        for ring in rr:
            pts = []
            for point in ring:
                pt = project(*point)
                if not pts or pts[-1]!=pt:
                    pts.append(pt)
            if len(set(pts))>=3:
                outlines.append(pts)
        assert outlines, (title,name)
        center, size = anchor(outlines)
        path = ''.join('M'+' '.join('%g,%g'%pt for pt in pts)+'Z' for pts in outlines)
        geometry[key] = dict(d=path,b=bounds(p for r in outlines for p in r),c=center,size=size)
    assert len(set(names.values())) == len(names) > 1
    return dict(id=title.lower().replace(' ','-'),title=title,width=1000,height=635,
                pieceName='country' if regional else 'region',
                piecePlural='countries' if regional else 'regions',names=names,geometry=geometry)


world = {f['properties']['ADM0_A3']:f for f in fetch('world.json',
    'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson')}
world['SSD'] = world['SDS']
titles = dict(SWZ='Eswatini', TZA='Tanzania', BHS='Bahamas', FSM='Micronesia')
games = []
cards = []
for group, codes in groups.items():
    pacific = group == 'Oceania'
    countries, shapes = [], []
    for iso in codes.split():
        feature = world[iso]
        title = titles.get(iso,feature['properties']['ADMIN'])
        rr = rings(feature)
        if iso == 'SOM':
            rr = rr + rings(world['SOL'])
        shapes.append((title,rr))
        features = fetch(iso, 'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/'
            f'main/releaseData/gbOpen/{iso}/ADM1/geoBoundaries-{iso}-ADM1_simplified.geojson')
        # Drop a zero-height fragment of Angola incorrectly included in Namibia.
        if iso == "NAM":
            features = [f for f in features if f["properties"]["shapeISO"] != "AO-CNN"]
        countries.append(make(title,[(f['properties']['shapeName'],rings(f)) for f in features],pacific))
    cards.append(f'<h2 id="{group.lower().replace(" ","-")}">{group}</h2><div class="cards">')
    for g in [make(group,shapes,pacific,True), *sorted(countries,key=lambda c:c['title'])]:
        games.append(g)
        cards.append(f'<section class="card"><h3>{html.escape(g["title"])}</h3>'
                     f'<p>{len(g["names"])} {g["piecePlural"]}</p>'
                     f'<a class="play" href="?game={g["id"]}">Play puzzle →</a></section>')
    cards.append('</div>')

page = Path("index.html")
s = page.read_text()
assert "const regionIds=" not in s
ids = [g['id'] for g in games]
assert len(set(ids)) == 92 and not set(ids).intersection(re.findall(r'\?game=([\w-]+)',s))
assert len({tuple(sorted(p['d'] for p in g['geometry'].values())) for g in games}) == 92
# Shared Asia entries use the original Europe and Vietnam puzzle IDs.
s,n = re.subn(r'<section class="card"><h3>[^<]+</h3><p>Regional puzzle</p>.*?</section>', '', s)
assert n == 6
start = s.index('<h2>Future puzzle library')
end = s.index('<section class="card muted"><small>GLOBAL',start)
s = s[:start]+''.join(cards)+'<h2>Future puzzle library</h2><div class="cards">'+s[end:]
links = re.findall(r'href="\?game=([^"]+)',s)
assert len(links)==len(set(links))==203
marker = '<script>/* Generic SVG puzzle renderer'
data = ''.join('SGE.register('+json.dumps(g,separators=(',',':')).replace('</','<\\/')+');\n' for g in games)
s = s.replace(marker,'<script>\n'+data+'const regionIds='+json.dumps(ids)+';\n'
    'if(regionIds.includes(requestedEurope))document.body.dataset.game=requestedEurope;\n</script>'+marker)
page.write_text(s)
print(len(games),sum(len(g["names"]) for g in games))
