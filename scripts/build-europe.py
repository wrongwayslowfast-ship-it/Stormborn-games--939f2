import json, math, urllib.request, pathlib, html
countries=[["DNK","Denmark"],["EST","Estonia"],["FIN","Finland"],["ISL","Iceland"],["IRL","Ireland"],["LVA","Latvia"],["LTU","Lithuania"],["NOR","Norway"],["SWE","Sweden"],["GBR","United Kingdom"],["AUT","Austria"],["BEL","Belgium"],["FRA","France"],["DEU","Germany"],["LIE","Liechtenstein"],["LUX","Luxembourg"],["MCO","Monaco"],["NLD","Netherlands"],["CHE","Switzerland"],["ALB","Albania"],["AND","Andorra"],["BIH","Bosnia and Herzegovina"],["HRV","Croatia"],["GRC","Greece"],["XKX","Kosovo"],["MLT","Malta"],["MNE","Montenegro"],["MKD","North Macedonia"],["PRT","Portugal"],["SMR","San Marino"],["SRB","Serbia"],["SVN","Slovenia"],["ESP","Spain"],["VAT","Vatican City"],["BLR","Belarus"],["BGR","Bulgaria"],["CZE","Czechia"],["HUN","Hungary"],["MDA","Moldova"],["POL","Poland"],["ROU","Romania"],["RUS","Russia"],["SVK","Slovakia"],["UKR","Ukraine"],["ARM","Armenia"],["AZE","Azerbaijan"],["CYP","Cyprus"],["GEO","Georgia"],["TUR","Türkiye"],["ITA","Italy"]]
def get(url):
    with urllib.request.urlopen(url,timeout=120) as r: return json.load(r)
def boundary(iso,level):
    return get(f'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/{iso}/{level}/geoBoundaries-{iso}-{level}_simplified.geojson')
def rings(g):
    if g['type']=='Polygon': return g['coordinates']
    if g['type']=='MultiPolygon': return [r for p in g['coordinates'] for r in p]
    raise ValueError(g['type'])
def make(key,title,features,piece):
    allpts=[p for f in features for r in rings(f['geometry']) for p in r]
    factor=math.cos(math.radians(sum(p[1] for p in allpts)/len(allpts)))
    x0=min(p[0]*factor for p in allpts); x1=max(p[0]*factor for p in allpts)
    y0=min(p[1] for p in allpts); y1=max(p[1] for p in allpts)
    scale=min(920/max(x1-x0,0.000001),555/max(y1-y0,0.000001))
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
        if not rr:
            x,y=xy(allpts[0] if not rings(f['geometry']) else rings(f['geometry'])[0][0]); rr=[[(x-0.3,y-0.3),(x+0.3,y-0.3),(x+0.3,y+0.3),(x-0.3,y+0.3)]]
        pts=[p for r in rr for p in r]; a=min(p[0] for p in pts); b=min(p[1] for p in pts); w=max(p[0] for p in pts)-a; h=max(p[1] for p in pts)-b
        geometry[id]={'d':''.join('M'+'L'.join(f'{x:g},{y:g}' for x,y in r)+'Z' for r in rr),'b':[a,b,max(w,0.2),max(h,0.2)],'c':[a+w/2,b+h/2]}
    return dict(id=key,title=title,pieceName=piece,piecePlural='countries and territories' if key=='europe' else 'regions',width=1000,height=635,geometry=geometry,names=names)
games=[]
continent=[]
for iso,title in countries:
    key=title.lower().replace('ü','u').replace(' ','-')
    try:
        f=boundary(iso,'ADM1')['features']
    except Exception:
        if iso not in ('VAT','MCO'): raise
        f=boundary(iso,'ADM0')['features']
    print(title,len(f),flush=True)
    games.append(make(key,title,f,'region' if len(f)>1 else 'country'))
    national=boundary(iso,'ADM0')['features']
    polygons=[]
    for feature in national:
        g=feature['geometry']
        polygons.extend([g['coordinates']] if g['type']=='Polygon' else g['coordinates'])
    continent.append({'properties':{'name':title},'geometry':{'type':'MultiPolygon','coordinates':polygons}})
# Keep the continental view focused on Europe; omit distant overseas polygons.
for f in continent:
    polys=f['geometry']['coordinates']
    local=[p for p in polys if any(-32<=q[0]<=65 and 30<=q[1]<=82 for q in p[0])]
    if local: f['geometry']['coordinates']=local
    # Clip Russia's continental display to its western extent using a separate map dataset if needed.
    if f['properties']['name']=='Russia':
        for p in f['geometry']['coordinates']:
            for ring in p:
                for q in ring: q[0]=min(65,max(-32,q[0]))
games.append(make('europe','Europe',continent,'country'))
assert len(games)==51
p=pathlib.Path('index.html'); s=p.read_text()
marker='<script>/* Generic SVG puzzle renderer'
assert marker in s
assert 'const europeIds=' not in s, 'Europe already installed'
reg='<script>'+''.join('SGE.register('+json.dumps(g,ensure_ascii=True,separators=(',',':')).replace('</','<\\/')+');' for g in games)+'const europeIds='+json.dumps([g['id'] for g in games])+';const requestedEurope=new URLSearchParams(location.search).get("game");if(europeIds.includes(requestedEurope))document.body.dataset.game=requestedEurope;</script>'
s=s.replace(marker,reg+marker,1)
cards='<h2>Europe</h2><div class="cards">'+''.join('<section class="card"><h3>'+html.escape(g['title'])+'</h3><p>'+str(len(g['names']))+' '+g['piecePlural']+'</p><a class="play" href="?game='+g['id']+'">Play puzzle →</a></section>' for g in games)+'</div>'
s=s.replace('<h2>Future puzzle library</h2>',cards+'<h2>Future puzzle library</h2>',1)
s=s.replace('<section class="card muted"><small>CONTINENT</small><h3>Europe</h3><p>Country pieces</p><span class="status">Planned</span></section>','')
s=s.replace('const game=SGE.get(document.body.dataset.game);','const game=SGE.get(document.body.dataset.game);if(europeIds.includes(game.id)){document.querySelector("#gameScreen h1").textContent=game.title+" Puzzle";document.querySelector("#gameScreen header p").textContent="Rebuild "+game.title+", one "+game.pieceName+" at a time.";document.querySelector("#gameScreen .stat").lastChild.textContent=" regions";document.querySelector("#win h2").textContent=game.title+" complete!";document.querySelector("#gameScreen .foot").textContent="Simplified boundaries · geoBoundaries (CC BY 4.0) / Click That Hood · not for navigation.";document.getElementById("neZoom").textContent="Zoom region";document.querySelectorAll("#map .inset,#map .mapnote").forEach(e=>e.remove());}',1)
s=s.replace('1.0.10','1.0.11')
p.write_text(s)
print('New puzzles:',len(games),'pieces:',sum(len(g['names']) for g in games))
