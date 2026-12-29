#!/usr/bin/env python3
"""Put the places in places.json (fish buoys, SS United States, reef camera spots) in data/structures.json.

    python3 -I tools/destin_places_2026_12/apply.py [--check | --undo]      safe to run again

--check: exit 1 if a run would change anything. --undo: take them off again.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
PATH = os.path.join(HERE, '..', '..', 'data', 'structures.json')
raw = open(PATH, encoding='utf-8').read()
st = json.loads(raw)
new = [] if '--undo' in sys.argv else json.load(open(os.path.join(HERE, 'places.json'), encoding='utf-8'))['features']
st['features'] = [f for f in st['features'] if not f['properties']['id'].startswith('DES-')] + new
st['metadata']['count'] = len(st['features'])
out = json.dumps(st, ensure_ascii=False, separators=(',', ':')) + ('\n' if raw.endswith('\n') else '')
print(len(new), 'places from Destin,', len(st['features']), 'in the file,', 'no change' if out == raw else 'changed')
if '--check' in sys.argv:
    sys.exit(out != raw)
if out != raw:
    open(PATH, 'w', encoding='utf-8').write(out)
