"""Register supplemental territory puzzles in both offline game builds."""
import json
import re
from html import escape
from pathlib import Path
root=Path(__file__).resolve().parents[1]

def insert_territories(page):
    games=json.loads((root/'planet/territory-puzzles.json').read_text())
    marker=re.search(r'const regionIds=(\[.*?\]);',page)
    assert marker
    ids=json.loads(marker[1])
    cards={}
    registrations=[]
    for game in games:
        key=game['id']
        # Idempotent if compiler has previously been run on index.html itself.
        if key in ids:
            assert 'SGE.register({"id":"'+key+'"' in page
            continue
        ids.append(key)
        registrations.append('SGE.register('+json.dumps(game,ensure_ascii=False,separators=(',',':'))+');\n')
        cards.setdefault(game.get('region','caribbean'),[]).append('<section class="card"><h3>'+escape(game['title'])+'</h3><p>'+str(len(game['names']))+' '+escape(game['piecePlural'])+'</p><a class="play" href="?game='+escape(key)+'">Play puzzle →</a></section>')
    anchors=json.loads((root/'planet/geography-anchors.json').read_text())
    correction='// Verified interior anchors; original geometry paths, IDs and scores are unchanged.\n'+(
        'for(const [mapId,pieces] of Object.entries('+json.dumps(anchors,separators=(',',':'))+')){'
        'const game=SGE.get(mapId);for(const [pieceId,c] of Object.entries(pieces)){'
        'if(!game?.geometry[pieceId])throw Error("Unknown corrected geography target");game.geometry[pieceId].c=c;}}\n')
    if '// Verified interior anchors;' in page:
        correction=''
    coverage=json.loads((root/'planet/geography-coverage.json').read_text())
    regions={g['id']:g.get('region','caribbean') for g in games}
    manifest='const STORMBORN_GEOGRAPHY_COVERAGE = '+json.dumps(coverage,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+';\n'
    manifest+='const STORMBORN_TERRITORY_REGIONS = '+json.dumps(regions,separators=(',',':'))+';\n'
    page=page[:marker.start()]+''.join(registrations)+correction+manifest+'const regionIds='+json.dumps(ids)+';'+page[marker.end():]
    headings={'south-america':'South America','asia':'Asia','europe':'Europe','africa':'Africa','oceania':'Oceania','caribbean':'Caribbean'}
    for region,items in cards.items():
        if region=='north-america':
            marker='<h2 id="south-america">South America</h2>'
            addition='<h2 id="north-america-territories">North America · territories</h2><div class="cards">'+''.join(items)+'</div>'
            assert marker in page
            page=page.replace(marker,addition+marker,1)
        else:
            heading='<h2 id="'+region+'">'+headings[region]+'</h2><div class="cards">'
            assert heading in page,region
            page=page.replace(heading,heading+''.join(items),1)
    return page.replace('All 198 countries and territories are in place.','All 237 countries and territories are in place.')
