"""Build Asia once from Natural Earth 50m countries and geoBoundaries gbOpen ADM1.
Usage: python scripts/build-asia.py CACHE_DIR
"""
import json, pathlib, sys, html, math, urllib.request
cache=pathlib.Path(sys.argv[1])
cache.mkdir(exist_ok=True)
def source(file,url):
 path=cache/file
 if not path.exists():
  urllib.request.urlretrieve(url,path)
 return json.loads(path.read_text())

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

codes={}

names={}
geo={}
for f in source('world.json','https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson')['features']:
 p=f['properties']; k=p['ISO_A2_EH']
 if p['CONTINENT']!='Asia' and k!='MV':continue
 if k=='AU' or p['ADMIN']=='Siachen Glacier':continue
 if k in ('MO','HK'):k='CN'
 elif k=='-99':k='CY'
 else:names[k]={'TL':'Timor-Leste','TR':'Türkiye'}.get(k,p['ADMIN'])
 if k not in codes or p['ISO_A2_EH']==k:codes[k]=p['ISO_A3_EH']
 g=f['geometry']; polys=g['coordinates']
 if g['type']=='Polygon':polys=[polys]
 for poly in polys:
  pts=list(dict.fromkeys((round((x-24)*7.8,1),round((58-y)*8.85,1)) for x,y in poly[0]))
  if len(pts)>2:geo.setdefault(k,[]).append(pts)
def area(q):return abs(sum(x*b-y*a for (x,y),(a,b) in zip(q,q[1:]+q[:1])))
for k,outlines in geo.items():
 q=max(outlines,key=area)
 xs,ys=zip(*(v for r in outlines for v in r))
 x,y=min(xs),min(ys);w,h=max(xs)-x,max(ys)-y
 spans=[]
 for i in range(1,20):
  yy=min(t[1] for t in q)+(max(t[1] for t in q)-min(t[1] for t in q))*i/20
  xx=sorted(a+(c-a)*(yy-b)/(d-b) for (a,b),(c,d) in zip(q,q[1:]+q[:1]) if (b>yy)!=(d>yy))
  spans.extend(((b-a)*(1-abs(i-10)/14),(a+b)/2,yy) for a,b in zip(xx[::2],xx[1::2]))
 _,cx,cy=max(spans)
 geo[k]=dict(d=''.join('M'+' '.join('%g,%g'%v for v in r)+'Z' for r in outlines),b=[x,y,round(w,1),round(h,1)],c=[round(cx,1),round(cy,1)])
games=[dict(id='asia',title='Asia',pieceName='country',piecePlural='countries',width=1000,height=635,names=names,geometry=geo)]
page=pathlib.Path('index.html')
s=page.read_text()
assert 'const asiaIds=' not in s
cards='<h2>Asia</h2><div class="cards">'
for k in ['asia']+sorted(names,key=names.get):
 if k=='asia':
  title,key,count='Asia','asia','49 countries'
 else:
  title=names[k]
  key=title.lower().replace('ü','u').replace(' ','-')
  if k in ['TR','CY','AZ','AM','GE','VN']:
   assert f'?game={key}"' in s
   count='Regional puzzle'
  else:
   iso=codes[k]
   features=source(iso,f'https://media.githubusercontent.com/media/wmgeolab/geoBoundaries/main/releaseData/gbOpen/{iso}/ADM1/geoBoundaries-{iso}-ADM1_simplified.geojson')['features']
   games.append(make(key,title,features,'region'))
   count=f'{len(features)} regions'
 cards+=f'<section class="card"><h3>{html.escape(title)}</h3><p>{count}</p><a class="play" href="?game={key}">Play puzzle →</a></section>'
assert len(games)==44 and len(names)==49
reg='<script>\n'+''.join('SGE.register('+json.dumps(g,separators=(',',':')).replace('</','<\\/')+');\n' for g in games)
reg+='const asiaIds='+json.dumps([g['id'] for g in games])+';\nif(asiaIds.includes(requestedEurope))document.body.dataset.game=requestedEurope;\n</script>'
marker='<script>/* Generic SVG puzzle renderer'
assert marker in s
s=s.replace(marker,reg+marker,1).replace('<h2>Europe</h2>',cards+'</div><h2>Europe</h2>',1)
s=s.replace('<section class="card muted"><small>CONTINENT</small><h3>Asia</h3><p>Country pieces</p><span class="status">Planned</span></section>','')
page.write_text(s)
