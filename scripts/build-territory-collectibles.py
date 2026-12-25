"""Build only missing shelves using GeoNames and the existing FieldGuide contract.
Inputs: COUNTRY_GEOJSON MAP_UNIT_GEOJSON GEONAMES_ZIP_DIRECTORY.
GeoNames: https://download.geonames.org/export/dump/ CC BY 4.0.
Natural Earth: public-domain, exact pinned map source from geography manifest.
No new models, services, collectible renderer, currencies or rarity schema.
"""
from pathlib import Path
from collections import Counter,defaultdict
import json,math,hashlib,re,sys,zipfile,unicodedata
ROOT=Path(__file__).resolve().parents[1]
SOURCE='https://www.naturalearthdata.com/downloads/50m-cultural-vectors/50m-admin-0-countries-2/'
EXTRA_TYPES={'RK':'rock','ISLS':'island group','CHN':'channel','UPLD':'upland','PND':'pond','HLLS':'hills','SD':'sand area','DUNE':'dune','RFS':'reefs','RDGE':'ridge','PASS':'pass','GLCR':'glacier','PKS':'peaks'}
def load_js_json(file,marker):
    raw=file.read_text();start=raw.index(marker)+len(marker);tail=raw[start:].strip()
    # FieldData is the final JS object and intentionally has a trailing comma.
    if marker=='const FieldData=':tail=re.sub(r',\s*}\s*;?\s*$', '}',tail)
    return json.JSONDecoder().raw_decode(tail)[0]
def load_features(path):
    return json.loads(Path(path).read_text())['features']
def polygons(feature):
    g=feature['geometry']
    return [g['coordinates']] if g['type']=='Polygon' else g['coordinates']
def bbox(poly):
    x,y=zip(*(p[:2] for ring in poly for p in ring))
    return min(x),min(y),max(x),max(y)
def inside_ring(x,y,ring):
    flag=False
    for a,b in zip(ring,ring[1:]+ring[:1]):
        ax,ay=a[:2];bx,by=b[:2]
        if (ay>y)!=(by>y) and x<(bx-ax)*(y-ay)/(by-ay)+ax:flag=not flag
    return flag
def inside(x,y,poly):return sum(inside_ring(x,y,r) for r in poly)%2==1
def segment_distance(x,y,a,b):
    scale=max(.1,math.cos(math.radians(y)))
    ax,ay=(a[0]-x)*scale,a[1]-y;bx,by=(b[0]-x)*scale,b[1]-y
    dx,dy=bx-ax,by-ay
    t=max(0,min(1,-(ax*dx+ay*dy)/(dx*dx+dy*dy))) if dx or dy else 0
    return math.hypot(ax+t*dx,ay+t*dy)
def distance(x,y,poly):
    return min(segment_distance(x,y,a,b) for r in poly for a,b in zip(r,r[1:]+r[:1]))
def keyname(v):return unicodedata.normalize('NFKD',v).encode('ascii','ignore').decode().lower().strip()
def point_region(x,y,regions,margin):
    best=None
    for key,poly,bb in regions:
        bx,by,bX,bY=bb
        if x<bx-margin or x>bX+margin or y<by-margin or y>bY+margin:continue
        if inside(x,y,poly):return key,'inside',0
        d=distance(x,y,poly)
        if d<=margin and (best is None or d<best[2]):best=(key,'near-coast',d)
    return best
def entries(zipdir,code):
    filename=zipdir/(code+'.zip')
    if not filename.exists():return
    with zipfile.ZipFile(filename) as z:
        with z.open(code+'.txt') as stream:
            for line in stream:
                row=line.decode('utf-8').rstrip('\r\n').split('\t')
                if len(row)>=19:
                    yield row
def study_cards(title,feature,region_keys):
    # Map-specific studies, not invented attractions or assertions about a
    # local culture. Generalized source coordinates are identified as such.
    ps=polygons(feature)
    x,y=zip(*(p[:2] for poly in ps for ring in poly for p in ring))
    west,east,south,north=min(x),max(x),min(y),max(y)
    lon,lat=(west+east)/2,(south+north)/2
    dlon,dlat=east-west,north-south
    hemisphere=lambda z,p,n:f'{abs(z):.3f}° {p if z>=0 else n}'
    la=lambda z:hemisphere(z,'N','S')
    lo=lambda z:hemisphere(z,'E','W')
    coords=f'{la(lat)}, {lo(lon)}'
    count=len(ps);rings=sum(len(p) for p in ps);vertices=sum(len(r) for p in ps for r in p)
    ext_ns=dlat*111.195;ext_ew=dlon*111.195*max(.1,math.cos(math.radians(lat)))
    def lesson(name,category,description):return (name,category,description)
    L=[
      lesson('Mapped land outline',7,f'The public-domain source draws {count} polygon component(s) for {title}; this study depicts that generalized outline, not a local attraction.'),
      lesson('North edge',7,f'Northmost mapped latitude: {la(north)}. Compare this extremity with the southern outline edge.'),
      lesson('South edge',7,f'Southmost mapped latitude: {la(south)}. This is the generalized source geometry, not an exact survey.'),
      lesson('East edge',7,f'Eastmost mapped longitude: {lo(east)}. Use the map grid to identify the eastern extreme.'),
      lesson('West edge',7,f'Westmost mapped longitude: {lo(west)}. Use longitude to compare the western edge.'),
      lesson('Coordinate envelope',32,f'The center of the source bounding envelope is {coords}. It is not necessarily inside land.'),
      lesson('Latitude span',32,f'The mapped outline extends {dlat:.3f} degrees north to south. Latitude measures angle from the equator.'),
      lesson('Longitude span',32,f'The mapped outline extends {dlon:.3f} degrees east to west. Longitude measures angle from the prime meridian.'),
      lesson('North–south map extent',32,f'The source latitude span is approximately {ext_ns:.1f} km; this is a bounding extent, not a route length.'),
      lesson('East–west map extent',32,f'At the envelope midpoint latitude, the longitudinal bounding span is approximately {ext_ew:.1f} km; this is not a road or coastline length.'),
      lesson('Mapped components',7,f'The 1:50m source encodes {count} polygon component(s). Small islands can disappear at this scale.'),
      lesson('Boundary rings',32,f'The generalized geometry contains {rings} closed ring(s). Boundary rings define outlines or interior holes.'),
      lesson('Outline vertices',32,f'The source geometry contains {vertices} coordinate entries. A real shoreline or boundary has much more detail.'),
      lesson('Equator reference',32,f'The map envelope midpoint is {la(lat)}; latitude zero is the equator.'),
      lesson('Prime meridian reference',32,f'The map envelope midpoint is {lo(lon)}; longitude zero is the prime meridian.'),
      lesson('Northern hemisphere comparison',32,f'The northernmost mapped latitude is {la(north)}; use the equator as the reference line.'),
      lesson('Southern hemisphere comparison',32,f'The southernmost mapped latitude is {la(south)}; signed latitude distinguishes north and south.'),
      lesson('East–west orientation',32,f'The geometry runs from {lo(west)} to {lo(east)}. Longitude supplies the east–west orientation.'),
      lesson('North–south orientation',32,f'The geometry runs from {la(south)} to {la(north)}. Latitude supplies the north–south orientation.'),
      lesson('Cartographic scale',32,f'{title} is shown using Natural Earth 1:50,000,000 generalized mapping. One centimeter on a map at that nominal scale represents 500 km.'),
      lesson('Map generalization',32,f'The {count} mapped component(s) are simplified for small-world display. A detailed chart can resolve smaller land features.'),
      lesson('Outline versus boundary',32,f'The mapped outline for {title} is a geographic game shape. It is not a legal boundary determination.'),
      lesson('Land and water reading',5,f'Compare the filled mapped polygon of {title} with the surrounding unfilled area; the outline is a cartographic representation, not a water-depth chart.'),
      lesson('Spatial relationship',32,f'Locate the {count} displayed polygon component(s) relative to the midpoint coordinate {coords}.'),
      lesson('Bounding rectangle',32,f'The source coordinate rectangle is {dlat:.3f}° × {dlon:.3f}°. The entire rectangle is not land.'),
      lesson('Map orientation exercise',32,f'Find {la(north)} above {la(south)} on a north-up chart of {title}.'),
      lesson('Local projection',32,f'The territory puzzle uses a local latitude-scaled projection centered near {coords}; this improves outline proportions at the display scale.'),
      lesson('World projection comparison',32,f'The World Builder uses a shared longitude/latitude display grid, whereas the local puzzle rescales the outline to fit.'),
      lesson('Consistent identity',32,f'The source-defined area {title} keeps one World Builder identity even where the outline contains multiple polygon components.'),
      lesson('Map source classification',32,f'Natural Earth labels this geographic source unit {feature["properties"]["ADM0_A3"]}. The source identifier is not a game assertion about sovereignty.'),
      lesson('Coastline interpretation',7,f'Inspect the simplified edge of the {count} mapped component(s); features smaller than the dataset resolution are not mapped independently.'),
      lesson('Map frame width',32,f'The nominal frame spans {dlon:.3f}° of longitude. It may include empty space around mapped land.'),
      lesson('Map frame height',32,f'The nominal frame spans {dlat:.3f}° of latitude. It is useful for comparing shape proportions.'),
      lesson('Shape aspect study',32,f'The projected bounding extents are approximately {ext_ew:.1f} km east–west and {ext_ns:.1f} km north–south, using a simplified latitude correction.'),
      lesson('Distance versus angle',32,f'A longitude degree at {la(lat)} spans less ground than at the equator. The study uses the envelope midpoint only.'),
      lesson('Map resolution',32,f'The geometry has {vertices} stored coordinate entries, generalized at 1:50m. Zooming cannot recover omitted fine detail.'),
      lesson('Component navigation',32,f'The map contains {count} source component(s). Use the area picker when a component is hard to tap on a phone.'),
      lesson('World map zoom',32,f'Screen scale changes on zoom, but the mapped coordinate envelope near {coords} remains the same.'),
      lesson('Outline shape matching',7,f'Compare the generalized outline of {title} with the puzzle piece; matching geometry does not require a political interpretation.'),
      lesson('Map symbol study',32,f'The collectible is an illustrated study of the source geography. It is not a photograph or surveyed site marker.'),
      lesson('Meridian reading',32,f'Use {lo(lon)} as a reference meridian through the bounding envelope; it is not an official center line.'),
      lesson('Parallel reading',32,f'Use {la(lat)} as a reference parallel through the bounding envelope; it is not an official boundary.'),
      lesson('Source map area route',32,f'Complete the {title} geography puzzle to unlock this mapped World Builder area. This is a game linkage, not a sovereignty claim.'),
      lesson('Environmental map caution',40,f'Generalized maps of {title} help describe spatial relationships but do not establish habitats or species distributions without additional local evidence.'),
      lesson('Water boundary caution',5,f'The outline of {title} does not encode reefs, bathymetry or navigational hazards. Use authoritative charts in real-world navigation.'),
      lesson('Regional atlas study',32,f'Locate the source code {feature["properties"]["ADM0_A3"]} in the World Builder coverage catalog. Source map units can contain detached components.'),
      lesson('Center versus landmark',32,f'The envelope midpoint {coords} is a mathematical map reference, not a named landmark or capital.'),
      lesson('Cross-scale comparison',32,f'Compare the territory puzzle outline with the whole-world map: geometry represents the same source area at different display scales.'),
      lesson('Map evidence review',32,f'The game uses a public-domain map snapshot for {title}; the source defines the shape and resolution, not additional historical claims.'),
      lesson('Geography field notebook',32,f'Record {count} mapped component(s), {rings} ring(s) and the envelope midpoint {coords} as the starting observations for a map study.')
    ]
    out=[]
    for i,(name,category,desc) in enumerate(L):
        out.append([0,title+' · '+name,category,region_keys[i%len(region_keys)],'Map study — '+desc,SOURCE])
    return out

def main():
    features=load_features(sys.argv[1]);units=load_features(sys.argv[2]);zipdir=Path(sys.argv[3])
    bycode={f['properties']['ADM0_A3']:f for f in features};byunit={f['properties']['GU_A3']:f for f in units}
    games=json.loads((ROOT/'planet/territory-puzzles.json').read_text())
    manifest=json.loads((ROOT/'planet/geography-coverage.json').read_text())
    old_slots=load_js_json(ROOT/'planet/global-collections.js','const GlobalCollectionSlots=')
    old_field=load_js_json(ROOT/'planet/field-data.js','const FieldData=')
    old_types=load_js_json(ROOT/'planet/field-data.js','const FieldTypes=')
    old_refs={str(row[0]) for page in old_field.values() for row in json.loads(page) if row[0]}
    themes={}
    for codes,cat in re.findall(r"theme\('([^']+)',(\d+),", (ROOT/'planet/field.js').read_text()):
        themes.update({c:int(cat) for c in codes.split()})
    for c in EXTRA_TYPES:themes.setdefault(c,5 if c in ('CHN','PND','RFS') else 7)
    types={**old_types,**EXTRA_TYPES}
    used_refs=set(old_refs);shelves=[];pages={};stats={};hashes={}
    missing=set(x['id'] for x in games)-{x['country'] for x in old_slots}
    assert len(missing)==39
    route={x['puzzleId']:x for x in manifest['countryUnits'] if x['kind']=='independent'}
    bygame={x['id']:x for x in games}
    for offset,id in enumerate(sorted(missing-{'aland-islands'})+['aland-islands']):
        g=bygame[id];r=route[id];title=g['title'];source=bycode[r['sourceCode']]
        region_ids=list(g['names'])
        shelves.append(dict(country=id,title=title,region=g.get('region','caribbean'),first=500001+1000*offset,count=50,geographyExpansion=True))
        if id=='puerto-rico':locations=[]
        elif r['sourceCode']=='IOA':
            locations=[(key,poly,bbox(poly)) for key in ('CXR','CCK') for poly in polygons(byunit[key])]
        else:
            locations=[(key,poly,bbox(poly)) for key,poly in zip(region_ids,polygons(source))]
            assert len(locations)==len(region_ids),(id,len(locations),len(region_ids))
        if r['sourceCode']=='IOA':files=['CX','CC']
        elif r['sourceCode']=='ATC':files=['AU']
        elif r['sourceCode']=='KAS':files=['IN','PK','CN']
        else:files=[r['iso2']]
        records=[];pool_names=set()
        for code in files:
            f=zipdir/(code+'.zip')
            if not f.exists():continue
            hashes[code]=hashlib.sha256(f.read_bytes()).hexdigest()
            for row in entries(zipdir,code):
                ref,name,_,_,lat,lon,_,feature,cc,_,admin=row[:11]
                if ref in used_refs or not name.strip() or len(name)>100 or any(x in name for x in '<>&') or feature not in themes or feature not in types:continue
                if id=='puerto-rico':
                    if cc!='PR' or admin not in g['names']:continue
                    region,association,dist=admin,'municipio-code',0
                else:
                    # For disputed / no ISO2 source areas, only include points
                    # on or immediately adjacent to that exact mapped feature.
                    margin=.025 if r['sourceCode'] in ('ATC','KAS') else .11
                    match=point_region(float(lon),float(lat),locations,margin)
                    if not match and len(region_ids)==1 and r['sourceCode'] in ('PCN','IOT') and cc==r['iso2']:
                        # The territory's single generalized source outline omits
                        # some constituent islands. Retain real territory-wide
                        # sites, explicitly not claiming the marker is on that ring.
                        match=(region_ids[0],'territory-wide',1)
                    if not match and r['sourceCode']=='ATC' and ('ashmore' in name.lower() or 'cartier' in name.lower()) and -13<float(lat)<-11 and 122<float(lon)<125:
                        match=(region_ids[0],'territory-wide',1)
                    if not match:continue
                    region,association,dist=match
                    if r['sourceCode']=='IOA' and region!=('CXR' if code=='CX' else 'CCK'):continue
                normalized=keyname(name)
                if normalized in pool_names:continue
                pool_names.add(normalized)
                cat=themes[feature]
                # Prefer exact physical/administrative matches and documented
                # cultural landmarks, then diversify categories and regions.
                cultural=cat in (11,12,13,16,20,39,40)
                score=({'inside':0,'municipio-code':0,'near-coast':1,'territory-wide':2}[association],not cultural,dist,int(ref))
                records.append((score,cat,region,[int(ref),name,feature,region,float(lat),float(lon),association]))
        records.sort(key=lambda x:x[0])
        chosen=[];remaining=records.copy();cats=Counter();regions=Counter()
        while remaining and len(chosen)<50:
            # Give a broad regional/category representation without inventing
            # facilities that are not present in the gazetteer.
            idx=min(range(len(remaining)),key=lambda i:(remaining[i][0][0],cats[remaining[i][1]],regions[remaining[i][2]],remaining[i][0]))
            _,cat,region,item=remaining.pop(idx)
            if str(item[0]) in used_refs:continue
            chosen.append(item);used_refs.add(str(item[0]));cats[cat]+=1;regions[region]+=1
        real=len(chosen);fallback=study_cards(title,source,region_ids)
        chosen.extend(fallback[:50-real]);assert len(chosen)==50
        assert len({keyname(x[1]) for x in chosen})==50
        assert all(x[3] in g['names'] for x in chosen)
        for n in range(5):pages[id+'/'+str(n)]=json.dumps(chosen[n*10:(n+1)*10],ensure_ascii=False,separators=(',',':'))
        stats[id]={'namedGeoNames':real,'mapStudy':50-real,'exactOrAdmin':sum(bool(x[0]) and x[-1] in ('inside','municipio-code') for x in chosen),'nearMappedOutline':sum(bool(x[0]) and x[-1]=='near-coast' for x in chosen),'territoryWide':sum(bool(x[0]) and x[-1]=='territory-wide' for x in chosen),'categories':dict(Counter(str(themes[x[2]]) if x[0] else str(x[2]) for x in chosen)), 'sourceFiles':files}
        print(id,real,'named',50-real,'map studies',flush=True)
    artifact=dict(version=1,shelves=shelves,pages=pages,extraTypes=EXTRA_TYPES,stats=stats,geonamesFileHashes=hashes,source='GeoNames CC BY 4.0; Natural Earth public domain',oldShelfCount=200,newShelfCount=39,totalShelfCount=239,totalCollectibles=11950)
    (ROOT/'planet/territory-collectibles.json').write_text(json.dumps(artifact,ensure_ascii=False,separators=(',',':'))+'\n')
    print('Total new',sum(r['namedGeoNames'] for r in stats.values()),'named +',sum(r['mapStudy'] for r in stats.values()),'map studies = 1950')

if __name__=='__main__':main()
