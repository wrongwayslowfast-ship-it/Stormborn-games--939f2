"""Inventory and validation for the public Worlds website copy.

This checker validates tracked messages and finds candidate source strings in
player-facing markup and notification calls. Content datasets, interpolated
strings and dynamically generated UI require additional runtime coverage.
"""
import argparse
from collections import defaultdict
from html.parser import HTMLParser
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
DIR = ROOT / "rankings"
LANGUAGES = set("ar bn de es fa fil fr he hi id it ja ko nl pl pt ru sw th tr uk vi zh".split())
PARAM = re.compile(r"\{([A-Za-z][A-Za-z0-9_]*)\}")

def strict_json_pairs(entries):
    result = {}
    for key, value in entries:
        if key in result:
            raise ValueError(f"Duplicate JSON key: {key!r}")
        result[key] = value
    return result

def read(path):
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=strict_json_pairs)

def validate_message(path, code, source, value):
    if not isinstance(value, str) or not value.strip():
        raise ValueError(f"{path.name}: {code}: empty or invalid translation for {source!r}")
    if sorted(PARAM.findall(source)) != sorted(PARAM.findall(value)):
        raise ValueError(f"{path.name}: {code}: placeholder mismatch for {source!r}")

def load_master(folder=DIR):
    groups = {}
    merged = {code: {} for code in sorted(LANGUAGES)}
    paths = sorted(folder.glob("locale-master-*.json"))
    manifest_path = folder / "translation-inventory.json"
    manifest = read(manifest_path) if manifest_path.exists() else {}
    expected_files = set(manifest)
    actual_files = {path.name for path in paths}
    if expected_files - actual_files:
        raise ValueError(f"Required translation packs missing: {sorted(expected_files - actual_files)}")
    for path in paths:
        group = read(path)
        if set(group) != LANGUAGES:
            raise ValueError(f"{path.name}: missing locale(s) {sorted(LANGUAGES-set(group))}; unknown locale(s) {sorted(set(group)-LANGUAGES)}")
        if not all(isinstance(messages, dict) for messages in group.values()):
            raise ValueError(f"{path.name}: expected locale dictionaries")
        keys = set().union(*(set(messages) for messages in group.values()))
        if not keys:
            raise ValueError(f"{path.name}: no source strings")
        required = set(manifest.get(path.name, [])) | keys
        groups[path.name] = sorted(required)
        for code, messages in group.items():
            missing = required - set(messages)
            if missing:
                raise ValueError(f"{path.name}: {code}: missing {sorted(missing)}")
            for source, value in messages.items():
                validate_message(path, code, source, value)
                previous = merged[code].get(source)
                if previous is not None and previous != value:
                    raise ValueError(f"{path.name}: {code}: conflicting translation for {source!r}")
                merged[code][source] = value
    for path in sorted(folder.glob("locale-tailored-*.json")):
        for code, messages in read(path).items():
            if code not in LANGUAGES:
                raise ValueError(f"{path.name}: unknown locale {code!r}")
            for source, value in messages.items():
                validate_message(path, code, source, value)
                merged[code].setdefault(source, value)
    return merged, groups

class Markup(HTMLParser):
    def __init__(self):
        super().__init__()
        self.entries = set()
        self.skip = []
    def add(self,text):
        if text and text.strip() and re.search("[A-Za-z]",text):
            self.entries.add(text.strip())
    def handle_starttag(self,tag,attrs):
        for key,value in attrs:
            if key in {"aria-label","aria-description","aria-valuetext","placeholder","title","alt"}:
                self.add(value)
        if tag in {"script","style","svg"}:
            self.skip.append(tag)
    def handle_endtag(self,tag):
        if self.skip and self.skip[-1]==tag:
            self.skip.pop()
    def handle_data(self,text):
        if not self.skip:
            self.add(text)

def inventory():
    merged, groups = load_master()
    baseline = {code:dict(values) for code,values in merged.items()}
    for path in DIR.glob('locale-*.json'):
        if path.name.startswith(('locale-master-','locale-tailored-')):
            continue
        for code, data in read(path).items():
            if code in baseline:
                baseline[code].update(data.get('strings',data))
    packed = defaultdict(set)
    for file,keys in groups.items():
        for key in keys:
            packed[key].add(file)
    candidates = defaultdict(set)
    markup_files = ('index.html','rankings/panel.html','android-links/app-link.html','storage/website-lab.html')
    for file in markup_files:
        parser=Markup()
        parser.feed((ROOT/file).read_text(encoding="utf-8"))
        for entry in parser.entries:
            candidates[entry].add(file)
    js_files=('planet/ui.js','rankings/panel.js','rankings/backup.js','rankings/progress.js',
              'rankings/player-link.js','rankings/sync.js','scripts/website-restore.js','storage/website-lab.js')
    quoted_call=re.compile(r"\b(?:msg|notice|show|transferStatus|confirm|localizedConfirm|Error)\(\s*(['\"])((?:\\.|(?!\1).)*?)\1",re.S)
    for file in js_files:
        content=(ROOT/file).read_text(encoding='utf-8')
        for match in quoted_call.finditer(content):
            entry=re.sub(r"\\(['\"\\])",r"\1",match[2]).strip()
            if entry and '\n' not in entry:
                candidates[entry].add(file)
    return {
        'locales':['en', *sorted(LANGUAGES)],
        'managed_packs':groups,
        'managed_messages':len(packed),
        'source_candidates':len(candidates),
        'scope_note':'Candidate omissions are based on bundled JSON only. Historical inline dictionaries, computed phrases and hand-authored data need runtime or content checks.',
        'candidates':[
            {'source':source,'locations':sorted(files),'managed_in':sorted(packed[source]),
             'not_in_json_packs':sorted(code for code in LANGUAGES if source not in baseline[code])}
            for source,files in sorted(candidates.items())
        ],
    }

def warn_new_candidates(report=None, baseline_path=DIR / "translation-source-baseline.json"):
    """Return new source candidates still lacking JSON-pack coverage."""
    if not baseline_path.exists():
        return []
    known = set(read(baseline_path))
    findings = []
    if report is None:
        report = inventory()
    for entry in report["candidates"]:
        if entry["source"] not in known and entry["not_in_json_packs"]:
            findings.append(entry)
    return findings

if __name__ == "__main__":
    cli=argparse.ArgumentParser()
    cli.add_argument('--inventory',action='store_true',help='emit a JSON inventory of source candidates and pack gaps')
    args=cli.parse_args()
    if args.inventory:
        print(json.dumps(inventory(),ensure_ascii=False,indent=2))
    else:
        _,groups=load_master()
        print(f"Validated {len(groups)} master packs and their required entries across 23 non-English locales.")

