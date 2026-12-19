"""Keep the Android and static web game fully self-contained."""
from pathlib import Path
root = Path(__file__).resolve().parents[1]
page = root / 'index.html'
s = page.read_text()
for name in ['style.css', 'panel.html', 'engine.js', 'storage.js', 'sync.js', 'backup.js', 'panel.js']:
    marker = '<!-- league:' + name + ' -->'
    start = s.index(marker) + len(marker)
    end = s.index('<!-- /league -->', start)
    content = (root / 'rankings' / name).read_text()
    tag = {'css': 'style', 'js': 'script'}.get(name.split('.')[-1])
    if tag:
        content = f'<{tag}>\n{content}</{tag}>'
    s = s[:start] + content + s[end:]
page.write_text(s)

for name in ['atlas.json','style.css','economy.js','world.js','vietnam.js','art.js','ui.js']:
    marker = '<!-- planet:' + name + ' -->'
    start = s.index(marker) + len(marker)
    end = s.index('<!-- /planet -->', start)
    content = (root / 'planet' / name).read_text()
    tag = 'style' if name.endswith('.css') else 'script'
    attrs = ' type="application/json" id="atlas-data"' if name.endswith('.json') else ''
    s = s[:start] + f'<{tag}{attrs}>\n{content}</{tag}>' + s[end:]
page.write_text(s)
