import json, math, urllib.request, pathlib, html
countries={'argentina':('ARG','Argentina',24),'bolivia':('BOL','Bolivia',9),'brazil':('BRA','Brazil',27),'chile':('CHL','Chile',16),'colombia':('COL','Colombia',33),'ecuador':('ECU','Ecuador',24),'guyana':('GUY','Guyana',10),'paraguay':('PRY','Paraguay',18),'peru':('PER','Peru',26),'suriname':('SUR','Suriname',10),'uruguay':('URY','Uruguay',19),'venezuela':('VEN','Venezuela',25)}
def get(url):
    with urllib.request.urlopen(url,timeout=120) as r: return json.load(r)
def boundary(iso,level):
    meta=get(f'https://www.geoboundaries.org/api/current/gbOpen/{iso}/{level}/')
    return get(meta['simplifiedGeometryGeoJSON'].replace('https://github.com/wmgeolab/geoBoundaries/raw/','https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/'))
def rings(g):
    if g['type']=='Polygon': return g['coordinates']
    if g['type']=='MultiPolygon': return [r for p in g['coordinates'] for r in p]
    raise ValueError(g['type'])
def make(key,title,features,piece):
    allpts=[p for f in features for r in rings(f['geometry']) for p in r]
    factor=math.cos(math.radians(sum(p[1] for p in allpts)/len(allpts)))
    x0=min(p[0]*factor for p in allpts); x1=max(p[0]*factor for p in allpts)
    y0=min(p[1] for p in allpts); y1=max(p[1] for p in allpts)
    scale=min(920/(x1-x0),555/(y1-y0))
    def xy(p): return (round(500+(p[0]*factor-(x0+x1)/2)*scale,1),round(317.5+((y0+y1)/2-p[1])*scale,1))
    geometry={}; names={}
    for i,f in enumerate(features):
        prop=f['properties']; name=prop.get('shapeName') or prop.get('name')
        assert name
        id=str(i+1); names[id]=name
        rr=[]
        for ring in rings(f['geometry']):
            pts=[]
            for p in ring:
                q=xy(p)
                if not pts or q!=pts[-1]: pts.append(q)
            if len(set(pts))>=3: rr.append(pts)
        assert rr, name
        pts=[p for r in rr for p in r]; a=min(p[0] for p in pts); b=min(p[1] for p in pts); w=max(p[0] for p in pts)-a; h=max(p[1] for p in pts)-b
        geometry[id]={'d':''.join('M'+'L'.join(f'{x:g},{y:g}' for x,y in r)+'Z' for r in rr),'b':[a,b,max(w,0.2),max(h,0.2)],'c':[a+w/2,b+h/2]}
    return dict(id=key,title=title,pieceName=piece,piecePlural='countries and territories' if key=='south-america' else 'regions',width=1000,height=635,geometry=geometry,names=names)
games=[]
for key,(iso,title,expected) in countries.items():
    f=boundary(iso,'ADM1')['features']
    print(title,len(f),'planned',expected,flush=True)
    games.append(make(key,title,f,'region'))
f=get('https://raw.githubusercontent.com/codeforgermany/click_that_hood/main/public/data/south-america.geojson')['features']
# Retain twelve sovereign countries and French Guiana; omit other territories from this edition.
f=[x for x in f if 'falkland' not in x['properties']['name'].lower() and 'south georgia' not in x['properties']['name'].lower()]
assert len(f)==13, [x['properties']['name'] for x in f]
games.append(make('south-america','South America',f,'country or territory'))
p=pathlib.Path('index.html'); s=p.read_text()
marker='<script>/* Generic SVG puzzle renderer'
assert marker in s
reg='<script>'+''.join('SGE.register('+json.dumps(g,ensure_ascii=True,separators=(',',':')).replace('</','<\\/')+');' for g in games)+'const southIds='+json.dumps([g['id'] for g in games])+';const requestedSouth=new URLSearchParams(location.search).get("game");if(southIds.includes(requestedSouth))document.body.dataset.game=requestedSouth;</script>'
s=s.replace(marker,reg+marker,1)
cards='<h2>South America</h2><div class="cards">'+''.join('<section class="card"><h3>'+html.escape(g['title'])+'</h3><p>'+str(len(g['names']))+' '+g['piecePlural']+'</p><a class="play" href="?game='+g['id']+'">Play puzzle →</a></section>' for g in games)+'</div>'
s=s.replace('<h2>Future puzzle library</h2>',cards+'<h2>Future puzzle library</h2>',1)
s=s.replace('<section class="card muted"><small>CONTINENT</small><h3>South America</h3><p>Country pieces</p><span class="status">Planned</span></section>','')
s=s.replace('const game=SGE.get(document.body.dataset.game);','const game=SGE.get(document.body.dataset.game);if(southIds.includes(game.id)){document.querySelector("#gameScreen h1").textContent=game.title+" Puzzle";document.querySelector("#gameScreen header p").textContent="Rebuild "+game.title+", one "+game.pieceName+" at a time.";document.querySelector("#gameScreen .stat").lastChild.textContent=" regions";document.querySelector("#win h2").textContent=game.title+" complete!";document.querySelector("#gameScreen .foot").textContent="Simplified boundaries · geoBoundaries (CC BY 4.0) / Click That Hood · not for navigation.";document.getElementById("neZoom").textContent="Zoom region";document.querySelectorAll("#map .inset,#map .mapnote").forEach(e=>e.remove());}',1)
s=s.replace('1.0.9','1.0.10')
p.write_text(s)
print('New puzzles:',len(games),'pieces:',sum(len(g['names']) for g in games))
