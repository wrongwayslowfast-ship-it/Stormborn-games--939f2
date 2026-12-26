"""Compile the same self-contained game for the website and Android WebView."""
import argparse
import json
import re
import sys
from pathlib import Path
from worlds_i18n import load_master, warn_new_candidates
from territory_puzzles import insert_territories

root = Path(__file__).resolve().parents[1]


def compile_game(android=False):
    s = insert_territories((root / "index.html").read_text())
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
        if name == "progress.js":
            content = (root / "storage" / "progress-segments-core.js").read_text() + "\n" + (root / "rankings" / "progress-segments-client.js").read_text() + "\n" + content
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
            legacy = json.loads((root / "rankings" / "legacy-geography.json").read_text())
            assert len(legacy["maps"]) == 207 and len(legacy["world"]) == 198
            legacy_copy = "const STORMBORN_LEGACY_GEOGRAPHY = " + json.dumps(legacy, separators=(',', ':')) + ";\n"
            content = master_copy + recovery_copy + legacy_copy + "const STORMBORN_EXTRA_LOCALES = " + json.dumps(locales, ensure_ascii=True).replace("<", "\\u003c") + ";\n" + content
        tag = {"css": "style", "js": "script"}.get(name.split(".")[-1])
        if tag:
            content = f"<{tag}>\n{content}</{tag}>"
        inject(name, "league", content)

    for name in ["atlas.json", "style.css", "economy.js", "library.js", "world.js", "vietnam.js", "usa.js", "global-collections.js", "field-data.js", "field.js", "field-art.js", "art.js", "ui.js"]:
        content = (root / "planet" / name).read_text()
        if name=='global-collections.js':
            territory_collections=json.loads((root/'planet/territory-collectibles.json').read_text())
            content='const STORMBORN_TERRITORY_COLLECTIONS = '+json.dumps(territory_collections,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')+';\n'+content
        tag = "style" if name.endswith(".css") else "script"
        attrs = ' type="application/json" id="atlas-data"' if name.endswith(".json") else ""
        inject(name, "planet", f"<{tag}{attrs}>\n{content}</{tag}>")

    # Segmented inventory needs the permanent collection address table during
    # World Builder's initial render, not only after the home UI loads. Existing
    # players with purchased pieces otherwise hit CollectionShelves before its
    # definition. Move the unchanged catalog before InventoryLibrary/World.
    collection_start = s.index("<!-- planet:global-collections.js -->")
    collection_end = s.index("<!-- /planet -->", collection_start) + len("<!-- /planet -->")
    collection_block = s[collection_start:collection_end]
    s = s[:collection_start] + s[collection_end:]
    library_start = s.index("<!-- planet:library.js -->")
    s = s[:library_start] + collection_block + s[library_start:]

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
    new = (root / "scripts" / "geography-placement.js").read_text() + "\n" \
        + "function targetAt(x,y){if(selectedNear(x,y))return session.selected;if(building){const point=mapPoint(x,y);const exact=ids.filter(id=>paths[id]?.isPointInFill(point));return exact.length===1?exact[0]:null;}const p=mapPoint(x,y);"
    if old not in s:
        raise ValueError("Geography placement anchor missing")
    s = s.replace(old, new, 1)
    old = "map.addEventListener('wheel',e=>"
    new = """// Use the original touch coordinate, not Chromium's adjusted synthetic click.
// Keep pan and pinch gestures out of placement, including the last lifted finger.
let placementMultiTouch=false;
map.addEventListener('touchstart',e=>{
 if(e.touches.length===1&&!touchNav)placementMultiTouch=false;
 if(e.touches.length>1)placementMultiTouch=true;
},{capture:true,passive:true});
map.addEventListener('touchend',e=>{
 if(placementMultiTouch||(!session.selected&&!building)||suppressClick||!touchNav||touchNav.moved||touchNav.n!==1||e.touches.length||e.changedTouches.length!==1)return;
 const t=e.changedTouches[0];
 if(Math.hypot(t.clientX-touchNav.x,t.clientY-touchNav.y)>5)return;
 // Chromium may retarget a near-ocean tap to an adjacent SVG path. The exact
 // screen coordinate preserves neighboring geography and hard-mode accuracy.
 if(!session.selected){
  if(e.target.closest?.('#objectLayer'))return;
  const candidates=worldAreasAt(t.clientX,t.clientY);
  e.preventDefault();blockMapClickUntil=Date.now()+350;
  if(candidates.length===1)World.card(candidates[0]);
  else if(candidates.length>1)World.chooseNearby(candidates);
  return;
 }
 if(building&&session.selected&&session.mode!=='hard'){
  const near=worldAreasAt(t.clientX,t.clientY,session.mode==='easy'?18:9);
  if(near.length>1&&near.includes(session.selected)){
   e.preventDefault();blockMapClickUntil=Date.now()+350;World.chooseNearby(near,true);return;
  }
 }
 const target=targetAt(t.clientX,t.clientY);
 e.preventDefault();blockMapClickUntil=Date.now()+350;
 if(target)place(target);
},{capture:true,passive:false});
map.addEventListener('click',e=>{
 if(e.detail===0||suppressClick||Date.now()<blockMapClickUntil)return;
 if(building&&!session.selected&&!e.target.closest?.('#objectLayer')){
  const candidates=worldAreasAt(e.clientX,e.clientY);
  if(candidates.length){e.preventDefault();e.stopImmediatePropagation();if(candidates.length===1)World.card(candidates[0]);else World.chooseNearby(candidates)}
  return;
 }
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
    # Multipart pieces can have a large total bounding box yet a tiny actual
    # anchor, e.g. India/Puducherry. Use the anchored ring for marker and auto zoom.
    for source, replacement in [
        ("const size=geometry[id].size ?? Math.min(b[2],b[3]);", "const size=anchorTargetSize(geometry[id]);"),
        ("(geometry[id].size??Math.min(geometry[id].b[2],geometry[id].b[3]))<45", "anchorTargetSize(geometry[id])<45"),
    ]:
        if s.count(source) != 1:
            raise ValueError("Geography anchor component size hook missing or duplicated")
        s = s.replace(source, replacement, 1)
    # The existing microstate marker can be visually transparent but still
    # intercept taps on adjacent geography. Make hidden markers noninteractive.
    old = "marker.style.opacity=session.mode==='easy'||hintId===id||Math.max(b[2],b[3])<=12?'1':'0';"
    if old not in s:
        raise ValueError("Geography marker anchor missing")
    s = s.replace(old, "if(session.mode!=='easy'&&hintId!==id&&Math.max(b[2],b[3])>12)return;\n marker.style.opacity='1';", 1)
    # Localized display text must never be used as an interaction identifier.
    locale_anchors = [
        ("document.getElementById('neZoom').textContent='Zoom to piece';",
         "document.getElementById('neZoom').dataset.action='piece';document.getElementById('neZoom').textContent='Zoom to piece';"),
        ("$('neZoom').textContent==='Zoom to piece'", "$('neZoom').dataset.action==='piece'"),
        ("confirm('Changing difficulty starts a new puzzle. Continue?')",
         "confirm(window.StormbornTranslate?.('Changing difficulty starts a new puzzle. Continue?')||'Changing difficulty starts a new puzzle. Continue?')"),
        ("document.title=game.title+' Puzzle · Stormborn'",
         "document.title=(window.StormbornTranslate?.(game.title+' Puzzle')||game.title+' Puzzle')+' · Stormborn'"),
        ("document.title='Stormborn World Puzzles · Mobile'",
         "document.title='Stormborn '+(window.StormbornTranslate?.('World Puzzles')||'World Puzzles')+' · Mobile'"),
    ]
    for source, replacement in locale_anchors:
        if s.count(source) != 1:
            raise ValueError("Geography localization anchor missing or duplicated: " + source)
        s = s.replace(source, replacement, 1)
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
