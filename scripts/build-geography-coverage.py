"""Reconcile every displayed 1:50m Natural Earth map unit with one puzzle route.

Usage (from repo root):
    python scripts/build-geography-coverage.py COUNTRY_GEOJSON MAP_UNIT_GEOJSON

Inputs are pinned by SHA-256. No network calls and no third-party modules.
Generated paths preserve the existing World Builder projection exactly.
The base is v1.4.5; an already-generated candidate can be revalidated/rebuilt.
"""
from pathlib import Path
from collections import Counter
from math import cos,radians
import hashlib,json,re,sys,unicodedata

ROOT=Path(__file__).resolve().parents[1]
ATLAS=ROOT/'planet/atlas.json'
TERRITORIES=ROOT/'planet/territory-puzzles.json'
MANIFEST=ROOT/'planet/geography-coverage.json'
SOURCE_HASHES=('3e458fc036ad0a66411f2c1e6cac49c5d7bfb81cb1123bc513b22511a2b7fdeb','b8d421aca6e9e08e8cdf09cc26af111cc3e0deba4fe915611d58ade71e8a4db0')
def load_source(file,digest):
    raw=Path(file).read_bytes()
    assert hashlib.sha256(raw).hexdigest()==digest,'Wrong Natural Earth source snapshot'
    return json.loads(raw)['features']
def polygons(feature):
    g=feature['geometry']
    assert g['type'] in ('Polygon','MultiPolygon')
    return [g['coordinates']] if g['type']=='Polygon' else g['coordinates']
def rings(feature,project):
    result=[]
    for poly in polygons(feature):
        projected=[]
        for ring in poly:
            pts=[]
            for x,y,*_ in ring:
                q=project(x,y)
                if not pts or q!=pts[-1]:pts.append(q)
            if len(set(pts))>=3:projected.append(pts)
        if projected:result.append(projected)
    return result
def flat(polys):return [ring for poly in polys for ring in poly]
def project_world(x,y):return round(14+(180+x)*2.7,3),round(19+(85-y)*3,3)
def paths(polys):
    return ['M'+' '.join('%g,%g'%p for p in r)+'Z' for r in flat(polys)]
def box(rings):
    xx,yy=zip(*(p for ring in rings for p in ring))
    return [min(xx),min(yy),round(max(xx)-min(xx),3),round(max(yy)-min(yy),3)]
def signed_area(r):
    return sum(x*w-y*z for (x,y),(z,w) in zip(r,r[1:]+r[:1]))
def interior(rs):
    # Even/odd native SVG fill: choose the widest interior scanline span,
    # not a bounding-box center. Scan on the largest actual source ring.
    largest=max(rs,key=lambda r:abs(signed_area(r)))
    _,top,w,h=box([largest])
    lines=[(a,b,c,d) for r in rs for (a,b),(c,d) in zip(r,r[1:]+r[:1]) if b!=d]
    candidates=[]
    for i in range(1,64):
        y=top+h*i/64
        xs=sorted(a+(c-a)*(y-b)/(d-b) for a,b,c,d in lines if (b>y)!=(d>y))
        candidates.extend(((r-l)*(1-abs(i-32)/96),(l+r)/2,y) for l,r in zip(xs[::2],xs[1::2]))
    assert candidates
    _,x,y=max(candidates)
    # Do not quantize a tiny valid interior center back onto the coastline.
    return [round(x,8),round(y,8)],min(w,h)
def attributes(polys):
    rs=flat(polys);c,size=interior(rs)
    return dict(d=''.join(paths(polys)),c=c,b=box(rs),size=round(size,3))
def stable_slug(value):
    return re.sub(r'[^a-z0-9]+','-',unicodedata.normalize('NFKD',value).encode('ascii','ignore').decode().lower()).strip('-')
# Exact source code and user-facing name. Administrative/disputed status is
# recorded from the source; geography groups are navigation, never claims.
OVERRIDES={
'MNP':('northern-mariana-islands','Northern Mariana Islands','oceania',['Northern Marianas','CNMI']),
'VIR':('us-virgin-islands','U.S. Virgin Islands','caribbean',['United States Virgin Islands','US Virgin Islands','USVI']),
'GUM':('guam','Guam','oceania',[]),'ASM':('american-samoa','American Samoa','oceania',[]),
'SGS':('south-georgia-and-south-sandwich-islands','South Georgia and the South Sandwich Islands','south-america',['South Georgia and the Islands','South Sandwich Islands']),
'IOT':('british-indian-ocean-territory','British Indian Ocean Territory','asia',['Chagos Archipelago','BIOT']),
'SHN':('saint-helena-ascension-tristan-da-cunha','Saint Helena, Ascension and Tristan da Cunha','africa',['Saint Helena','St Helena','Ascension Island','Tristan da Cunha']),
'PCN':('pitcairn-islands','Pitcairn Islands','oceania',['Pitcairn']),
'AIA':('anguilla','Anguilla','caribbean',[]),'FLK':('falkland-islands','Falkland Islands / Islas Malvinas','south-america',['Malvinas','Falklands']),
'CYM':('cayman-islands','Cayman Islands','caribbean',[]),'BMU':('bermuda','Bermuda','north-america',[]),
'VGB':('british-virgin-islands','British Virgin Islands','caribbean',['BVI']),
'TCA':('turks-and-caicos-islands','Turks and Caicos Islands','caribbean',['Turks & Caicos','TCI']),
'MSR':('montserrat','Montserrat','caribbean',[]),'JEY':('jersey','Jersey','europe',['Channel Islands']),
'GGY':('guernsey','Guernsey','europe',['Channel Islands']),'IMN':('isle-of-man','Isle of Man','europe',['Mann']),
'NIU':('niue','Niue','oceania',[]),'COK':('cook-islands','Cook Islands','oceania',[]),
'ABW':('aruba','Aruba','caribbean',[]),'CUW':('curacao','Curaçao','caribbean',['Curacao']),
'SAH':('western-sahara','Western Sahara','africa',['Sahrawi territory']),
'SPM':('saint-pierre-and-miquelon','Saint Pierre and Miquelon','north-america',['St Pierre and Miquelon']),
'WLF':('wallis-and-futuna','Wallis and Futuna','oceania',[]),
'MAF':('saint-martin','Saint Martin','caribbean',['St Martin','French Saint Martin','Saint-Martin']),
'BLM':('saint-barthelemy','Saint Barthélemy','caribbean',['Saint Barthelemy','St Barts','St Barth','St Barths']),
'PYF':('french-polynesia','French Polynesia','oceania',['Tahiti']),
'NCL':('new-caledonia','New Caledonia','oceania',[]),
'ATF':('french-southern-and-antarctic-lands','French Southern and Antarctic Lands','oceania',['French Southern Territories','Kerguelen Islands','TAAF']),
'ALD':('aland-islands','Åland Islands (autonomous region)','europe',['Åland','Aland','Aland Islands','Ahvenanmaa','Åland Islands']),
'FRO':('faroe-islands','Faroe Islands','europe',['Faeroe Islands']),
'IOA':('indian-ocean-territories','Indian Ocean Territories','asia',['Christmas Island','Cocos Islands','Cocos (Keeling) Islands']),
'HMD':('heard-island-and-mcdonald-islands','Heard Island and McDonald Islands','oceania',['Heard Island','McDonald Islands']),
'NFK':('norfolk-island','Norfolk Island','oceania',[]),'ATC':('ashmore-and-cartier-islands','Ashmore and Cartier Islands','oceania',[]),
'KAS':('siachen-glacier','Siachen Glacier','asia',['Siachen']),
'SXM':('sint-maarten','Sint Maarten','caribbean',['Dutch Sint Maarten','St Maarten'])
}
MERGED={'CYN':'cyprus','SOL':'somalia','HKG':'china','MAC':'china'}
MERGED_NAMES={'CYN':'Northern Cyprus','SOL':'Somaliland','HKG':'Hong Kong','MAC':'Macao / Macau'}
NAMED_REGIONS={'HKG':'Hong Kong Special Administrative Region','MAC':'Macau Special Administrative Region'}
COMMON={
 'PRI':['Puerto Rico','PR'],'USA':['United States of America','USA','US'],'GBR':['United Kingdom','UK','Great Britain'],
 'VNM':['Viet Nam'],'CZE':['Czech Republic'],'TUR':['Turkey'],'SWZ':['Swaziland'],'MKD':['Macedonia'],
 'CIV':["Ivory Coast","Côte d'Ivoire"],'MMR':['Burma'],'KOR':['South Korea'],'PRK':['North Korea'],
 'VAT':['Vatican'],'RUS':['Russia','Russian Federation'],'TWN':['Taiwan'],'FSM':['Federated States of Micronesia'],
 'PSE':['Palestine'],'PSX':['Palestine'],'COD':['DR Congo','Democratic Republic of Congo'],'COG':['Republic of Congo']
}
def make_board(feature,meta,units):
    key,title,region,_=meta
    coords=[p[:2] for poly in polygons(feature) for ring in poly for p in ring]
    # Preserve longitude distribution across archipelagos; local projection
    # scales W/E by latitude and fits entire mapped outline into 1000x635.
    xs,ys=zip(*coords);xmin,xmax,ymin,ymax=min(xs),max(xs),min(ys),max(ys)
    aspect=max(.1,cos(radians((ymin+ymax)/2)))
    scale=min(920/max((xmax-xmin)*aspect,.00001),555/max(ymax-ymin,.00001))
    def project(x,y):return round(500+(x-(xmin+xmax)/2)*scale*aspect,6),round(317.5-(y-(ymin+ymax)/2)*scale,6)
    allpieces=rings(feature,project)
    names={};geometry={}
    if feature['properties']['ADM0_A3']=='IOA':
        for gu,label in [('CXR','Christmas Island'),('CCK','Cocos (Keeling) Islands')]:
            unit=units[gu]
            names[gu]=label;geometry[gu]=attributes(rings(unit,project))
    else:
        # Real source polygon components; not invented administrative divisions.
        # Unnamed components are explicitly described as outlines.
        for i,poly in enumerate(allpieces,1):
            piece=f'land-{i:02d}'
            names[piece]=title if len(allpieces)==1 else f'{title} · land outline {i}'
            geometry[piece]=attributes([poly])
    return dict(id=key,title=title,width=1000,height=635,pieceName='land outline',piecePlural='land outlines',region=region,names=names,geometry=geometry,
      sourceCode=feature['properties']['ADM0_A3'],boardKind='named-map-units' if key=='indian-ocean-territories' else 'source-outlines')

def write(path,value):
    path.write_text(json.dumps(value,ensure_ascii=False,separators=(',',':'))+'\n')

def main():
    countries,units=load_source(sys.argv[1],SOURCE_HASHES[0]),load_source(sys.argv[2],SOURCE_HASHES[1])
    bycode={f['properties']['ADM0_A3']:f for f in countries}
    byunit={f['properties']['GU_A3']:f for f in units}
    atlas=json.loads(ATLAS.read_text())
    games=json.loads(TERRITORIES.read_text())
    old_boards=[g for g in games if g['id']=='puerto-rico']
    assert len(old_boards)==1
    old_boards[0].setdefault('region','caribbean')
    ald=''.join(paths(rings(bycode['ALD'],project_world)))
    fin=atlas['geometry']['finland']
    if ald in fin['d']:
        assert 'aland-islands' not in atlas['geometry'] and ald not in atlas['land']
        fin['d']=fin['d'].replace(ald,'',1)
        atlas['land']+=ald
    present={v['iso']:id for id,v in atlas['geometry'].items() if v['iso'] not in OVERRIDES}
    assert len(present)==199
    for code in OVERRIDES:
        f=bycode[code];meta=OVERRIDES[code];key=meta[0]
        polys=rings(f,project_world);d=''.join(paths(polys))
        assert d
        if key not in atlas['geometry']:
            assert atlas['land'].count(d)==1,(code,'missing neutral geometry')
            atlas['land']=atlas['land'].replace(d,'',1)
            atlas['geometry'][key]={**attributes(polys),'iso':code}
        else:assert atlas['geometry'][key]['d']==d
        old_boards.append(make_board(f,meta,byunit))
    # Finland's existing regional puzzle remains unchanged, but Åland is
    # explicitly an independent gameplay area and has exactly one atlas route.
    assert ald not in atlas['geometry']['finland']['d']
    assert atlas['geometry']['aland-islands']['d']==ald
    assert not atlas['land'],'Unaccounted neutral geographic geometry'
    assert len(atlas['geometry'])==237
    write(ATLAS,atlas);write(TERRITORIES,old_boards)
    # Map every displayed source feature to exactly one completion owner.
    entries=[]
    for f in countries:
        p=f['properties'];code=p['ADM0_A3'];rr=paths(rings(f,project_world))
        if code=='ATA':
            placement=None;key='antarctica';kind='polar';evidence='separate polar board; globe cap, not country placement'
        elif code in MERGED:
            placement=key=MERGED[code];kind='parent';evidence='exact projected country-source rings included in parent World Builder geometry'
        elif code in OVERRIDES:
            placement=key=OVERRIDES[code][0];kind='independent';evidence='exact previously neutral rings now independent atlas geometry'
        else:
            placement=key=present[code];kind='independent';evidence='exact existing country-source rings retained'
        if placement:
            d=atlas['geometry'][placement]['d']
            assert all(r in d for r in rr),(code,key)
        title=MERGED_NAMES.get(code,OVERRIDES[code][1] if code in OVERRIDES else p['ADMIN'])
        aliases=list(dict.fromkeys(COMMON.get(code,[])+(OVERRIDES[code][3] if code in OVERRIDES else [])+[p['NAME'],p['NAME_LONG'],p['ISO_A2'],p['ISO_A3'],code]))
        row=dict(sourceCode=code,iso2=p['ISO_A2'],iso3=p['ISO_A3'],name=title,sourceType=p['TYPE'],kind=kind,puzzleId=key,placementId=placement,ringCount=len(rr),evidence=evidence,aliases=[a for a in aliases if a and a!='-99'])
        if code in NAMED_REGIONS:row['namedPuzzleRegion']=NAMED_REGIONS[code]
        if code=='ALD':row.update(status='Autonomous region of Finland; independent gameplay area only',statusSource='https://um.fi/the-special-status-of-the-aland-islands',existingRelatedPuzzle='finland',existingRelatedPuzzleRegion='Åland Islands')
        entries.append(row)
    assert len(entries)==242
    unit_entries=[]
    for f in units:
        p=f['properties'];code,gu=p['ADM0_A3'],p['GU_A3']
        if code==gu:continue
        parent=next(r for r in entries if r['sourceCode']==code)
        rr=paths(rings(f,project_world));source_rr=paths(rings(bycode[code],project_world))
        exact=sum(r in source_rr for r in rr)
        row=dict(sourceCode=gu,parentSourceCode=code,name=p['GEOUNIT'],sourceType=p['TYPE'],kind='parent',puzzleId=parent['puzzleId'],placementId=parent['placementId'],ringCount=len(rr),exactSourceRingCount=exact,
          evidence='Natural Earth map-unit ADM0_A3 association; exact projected disjoint rings match parent' if exact==len(rr) else 'Natural Earth map-unit ADM0_A3 association; shared internal boundaries are not separate World Builder rings',
          aliases=[p['GEOUNIT'],gu])
        if gu in ('CXR','CCK'):row['namedPuzzleRegion']=p['GEOUNIT']
        unit_entries.append(row)
    assert len(unit_entries)==34
    write(MANIFEST,dict(version=1,countrySourceSha256=SOURCE_HASHES[0],unitSourceSha256=SOURCE_HASHES[1],countrySourceCount=len(entries),mapUnitSourceCount=len(units),
      baselineWorldCount=199,baselinePuzzleCount=208,worldCount=237,puzzleCount=246,neutralCount=0,countryUnits=entries,constituentUnits=unit_entries,regionalPieceCount=sum(len(g['names']) for g in old_boards)-78+3480))
    print('242 country units, 34 distinct constituent aliases, 237 placement owners, 246 puzzles, zero neutral geometry')
    print('38 added outline/actual named group boards,',sum(len(g['names']) for g in old_boards)-78,'additional regional pieces')
if __name__=='__main__':main()
