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
    cards=[]
    registrations=[]
    for game in games:
        key=game['id']
        # Idempotent if compiler has previously been run on index.html itself.
        if key in ids:
            assert 'SGE.register({"id":"'+key+'"' in page
            continue
        ids.append(key)
        registrations.append('SGE.register('+json.dumps(game,ensure_ascii=False,separators=(',',':'))+');\n')
        cards.append('<section class="card"><h3>'+escape(game['title'])+'</h3><p>'+str(len(game['names']))+' '+escape(game['piecePlural'])+'</p><a class="play" href="?game='+escape(key)+'">Play puzzle →</a></section>')
    anchors=json.loads((root/'planet/geography-anchors.json').read_text())
    correction='// Verified interior anchors; original geometry paths, IDs and scores are unchanged.\n'+(
        'for(const [mapId,pieces] of Object.entries('+json.dumps(anchors,separators=(',',':'))+')){'
        'const game=SGE.get(mapId);for(const [pieceId,c] of Object.entries(pieces)){'
        'if(!game?.geometry[pieceId])throw Error("Unknown corrected geography target");game.geometry[pieceId].c=c;}}\n')
    if '// Verified interior anchors;' in page:
        correction=''
    page=page[:marker.start()]+''.join(registrations)+correction+'const regionIds='+json.dumps(ids)+';'+page[marker.end():]
    heading='<h2 id="caribbean">Caribbean</h2><div class="cards">'
    assert heading in page
    # Put new territory adjacent to existing Caribbean puzzles.
    page=page.replace(heading,heading+''.join(cards),1)
    return page.replace('All 198 countries and territories are in place.','All 199 countries and territories are in place.')
