"""Compile the same self-contained game for the website and Android WebView."""
import argparse
import json
import re
import sys
from pathlib import Path
from worlds_i18n import load_master, warn_new_candidates

root = Path(__file__).resolve().parents[1]


def compile_game(android=False):
    s = (root / "index.html").read_text()
    for message in warn_new_candidates():
        locations = ", ".join(message["locations"])
        missing = ", ".join(message["not_in_json_packs"])
        print(f"Worlds localization: review new source {message['source']!r} ({locations}); "
              f"no JSON entry for {missing}. Translate it or document the intentional source fallback.",
              file=sys.stderr)

    def inject(name, family, value):
        nonlocal s
        marker = "<!-- " + family + ":" + name + " -->"
        if name in ("progress.js", "player-link.js") and marker not in s:
            anchor = "<!-- league:panel.js -->"
            s = s.replace(anchor, marker + "<!-- /league -->" + anchor, 1)
        if name == "library.js" and marker not in s:
            anchor = "<!-- planet:world.js -->"
            s = s.replace(anchor, marker + "<!-- /planet -->" + anchor, 1)
        if name in ("usa.js", "global-collections.js", "field-data.js", "field.js", "field-art.js") and marker not in s:
            anchor = "<!-- planet:art.js -->"
            s = s.replace(anchor, marker + "<!-- /planet -->" + anchor, 1)
        start = s.index(marker) + len(marker)
        end = s.index("<!-- /" + family + " -->", start)
        s = s[:start] + value + s[end:]

    for name in ["style.css", "panel.html", "engine.js", "storage.js", "sync.js", "backup.js", "progress.js", "player-link.js", "panel.js"]:
        content = (root / "rankings" / name).read_text()
        if name == "panel.js":
            locales = json.loads((root / "rankings" / "locale-extra.json").read_text())
            restore = json.loads((root / "rankings" / "locale-recovery.json").read_text())
            heritage = json.loads((root / "rankings" / "locale-heritage.json").read_text())
            scoring = json.loads((root / "rankings" / "locale-scoring.json").read_text())
            accessibility = json.loads((root / "rankings" / "locale-accessibility.json").read_text())
            for group in (heritage, scoring, accessibility):
                for code, messages in group.items():
                    restore.setdefault(code, {}).update(messages)
            master, _ = load_master(root / "rankings")
            master_copy = "const STORMBORN_MASTER_LOCALES = " + json.dumps(master, ensure_ascii=True).replace("<", "\\u003c") + ";\n"
            recovery_copy = "const STORMBORN_RECOVERY_LOCALES = " + json.dumps(restore, ensure_ascii=True).replace("<", "\\u003c") + ";\n"
            content = master_copy + recovery_copy + "const STORMBORN_EXTRA_LOCALES = " + json.dumps(locales, ensure_ascii=True).replace("<", "\\u003c") + ";\n" + content
        tag = {"css": "style", "js": "script"}.get(name.split(".")[-1])
        if tag:
            content = f"<{tag}>\n{content}</{tag}>"
        inject(name, "league", content)

    for name in ["atlas.json", "style.css", "economy.js", "library.js", "world.js", "vietnam.js", "usa.js", "global-collections.js", "field-data.js", "field.js", "field-art.js", "art.js", "ui.js"]:
        content = (root / "planet" / name).read_text()
        tag = "style" if name.endswith(".css") else "script"
        attrs = ' type="application/json" id="atlas-data"' if name.endswith(".json") else ""
        inject(name, "planet", f"<{tag}{attrs}>\n{content}</{tag}>")

    # Shared geography hit testing: screen-pixel tolerance, independent of zoom.
    old = "function targetAt(x,y){const p=mapPoint(x,y);if(session.selected&&paths[session.selected].isPointInFill(p))return session.selected;"
    new = """function selectedHit(x,y){
 const id=session.selected,path=paths[id];if(!id||!path||session.placed.has(id))return false;
 const rect=map.getBoundingClientRect();if(x<rect.left||x>rect.right||y<rect.top||y>rect.bottom)return false;
 const matrix=map.getScreenCTM();if(!matrix)return false;
 const inverse=matrix.inverse(),point=map.createSVGPoint();
 const hit=(dx,dy)=>{point.x=x+dx;point.y=y+dy;return path.isPointInFill(point.matrixTransform(inverse))};
 if(hit(0,0))return true;
 const radius=session.mode==='easy'?24:session.mode==='hard'?0:12;
 for(let dy=-radius;dy<=radius;dy+=3)for(let dx=-radius;dx<=radius;dx+=3)
  if(dx*dx+dy*dy<=radius*radius&&hit(dx,dy))return true;
 return false;
}
function targetAt(x,y){if(selectedHit(x,y))return session.selected;"""
    if old not in s:
        raise ValueError("Shared geography hit-test anchor missing")
    s = s.replace(old, new, 1)
    anchor = "map.addEventListener('wheel',e=>"
    if anchor not in s:
        raise ValueError("Shared geography click anchor missing")
    s = s.replace(anchor, """map.addEventListener('click',e=>{
 if(e.detail===0||!session.selected||!selectedHit(e.clientX,e.clientY))return;
 e.preventDefault();e.stopImmediatePropagation();place(session.selected);
},true);
""" + anchor, 1)

    version = json.loads((root / "release.json").read_text())["version"]
    if not re.fullmatch(r"\d+\.\d+\.\d+", version):
        raise ValueError("Invalid Worlds version")
    s = re.sub(r'<span class="brand">(?:OFFLINE EDITION|v\d+\.\d+\.\d+ · Works offline)</span>',
               f'<span class="brand">v{version} · Works offline</span>', s)
    s = re.sub(r'Stormborn Games · SGE \d+\.\d+\.\d+ · (?:Mobile offline edition · Records stay on your device\.|'
               r'Play offline\. Online rankings are optional\.)',
               f'Stormborn Games · SGE {version} · Play offline. Online rankings are optional.', s)
    s = re.sub(r'v\d+\.\d+\.\d+ · Pinch with two fingers', f'v{version} · Pinch with two fingers', s)
    # Shared geography placement: screen-pixel tolerance, independent of zoom.
    old = "function targetAt(x,y){const p=mapPoint(x,y);"
    new = """function selectedNear(x,y){
 const id=session.selected,p=paths[id];if(!id||!p)return false;
 if(p.isPointInFill(mapPoint(x,y)))return true;
 const mode=session.mode;if(mode==='hard')return false;
 const radius=mode==='easy'?18:9;
 const direct=document.elementFromPoint(x,y)?.closest('[data-state]')?.dataset.state;
 if(direct&&direct!==id&&!session.placed.has(direct))return false;
 for(let r=3;r<=radius;r+=3)for(let a=0;a<16;a++){
  const t=a*Math.PI/8;
  if(p.isPointInFill(mapPoint(x+r*Math.cos(t),y+r*Math.sin(t))))return true;
 }
 return false;
}
function targetAt(x,y){if(selectedNear(x,y))return session.selected;const p=mapPoint(x,y);"""
    if old not in s:
        raise ValueError("Geography placement anchor missing")
    s = s.replace(old, new, 1)
    old = "map.addEventListener('wheel',e=>"
    new = """map.addEventListener('click',e=>{
 if(!session.selected||!selectedNear(e.clientX,e.clientY))return;
 e.preventDefault();e.stopImmediatePropagation();place(session.selected);
},true);
map.addEventListener('wheel',e=>"""
    if old not in s:
        raise ValueError("Geography click anchor missing")
    s = s.replace(old, new, 1)
    old = "const pad=building?Math.min(b[2],b[3])*.06:3;"
    if old not in s:
        raise ValueError("Geography tray anchor missing")
    s = s.replace(old, "const pad=Math.max(.01,Math.min(b[2],b[3])*.06);", 1)
    if android:
        s = s.replace('<html lang="en">', '<html lang="en" data-worlds-app="android">', 1)
        s = s.replace('id="swSaveBadge" hidden', 'id="swSaveBadge"', 1)
        s = s.replace("location.href='/?game=usa'", "location.href='/index.html?game=usa'")
        s = s.replace("location.href='/'", "location.href='/index.html'")
    return s


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--out", type=Path, default=root / "index.html")
    p.add_argument("--android", action="store_true")
    args = p.parse_args()
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(compile_game(args.android))
