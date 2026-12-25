"""Check the offline catalog without building or modifying the game."""
import json
import math
import re
from pathlib import Path
from territory_puzzles import insert_territories

page = insert_territories((Path(__file__).resolve().parents[1] / 'index.html').read_text())
links = re.findall(r'href="\?game=([^"]+)"', page)
assert page.count('id="playUSA"') == 1
links.append('usa')
assert len(links) == len(set(links)), 'Repeated puzzle in library'

# The original US board is a JS literal. All expansions use JSON.
assert page.count("SGE.register({id:'usa'") == 1
boards = {'usa'}
maps = set()
decoder = json.JSONDecoder()
for match in re.finditer(r'SGE.register\((?=\{"id":)', page):
    board, _ = decoder.raw_decode(page, match.end())
    key = board['id']
    assert key not in boards, key
    boards.add(key)
    geometry = board['geometry']
    assert geometry.keys() == board['names'].keys(), key
    signature = tuple(sorted(piece['d'] for piece in geometry.values()))
    assert signature not in maps, key
    maps.add(signature)
    for piece in geometry.values():
        assert piece['d'] and all(map(math.isfinite, piece['b'] + piece['c'])), key
assert len(boards) == page.count('SGE.register(')
assert set(links) == boards, set(links) ^ boards
print(f'{len(boards)} unique puzzles, each listed once')
