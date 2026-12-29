#!/usr/bin/env python3
"""Bring the places we already had west of Pensacola up to date: is each deep rig still standing (BOEM's list), its name where the chart had none,
and the no-anchoring note on the camera reefs at Alabama Alps.

    python3 -I tools/gulf_places_2026_12/fix_known.py RAW_DIR [--check]        safe to run again

Changes data/structures.json and the files it is built from (tools/panhandle_2026_12/platforms.json, tools/destin_places_2026_12/places.json).
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build  # noqa: E402

ROOT = build.ROOT
FILES = {'data/structures.json': None, 'tools/panhandle_2026_12/platforms.json': 1, 'tools/destin_places_2026_12/places.json': None}


def main():
    check = '--check' in sys.argv
    alps = next(a for a in json.load(open(os.path.join(HERE, 'areas.json'), encoding='utf-8'))['areas'] if a['name'] == 'Alabama Alps Reef')
    standing = build.Near()
    for p in build.rigs([a for a in sys.argv[1:] if not a.startswith('--')][0]): standing.add(p['at'], p)
    changed = 0
    for path, indent in FILES.items():
        full = os.path.join(ROOT, path)
        raw = open(full, encoding='utf-8').read()
        d = json.loads(raw)
        for f in d['features']:
            p, at = f['properties'], f['geometry']['coordinates']
            if p['id'].startswith('PAN-RIG-'):
                hit = standing.find(at, 300)
                if not hit: sys.exit(f"{p['name']} is not on BOEM's list any more: take it off the map")
                rig = hit[0][1]
                if p['name'].startswith('Rig ('): p['name'] = rig['name']
                if 'BOEM' not in ' '.join(p['sources']):
                    still = re.search(r"Still standing on the government's list of [^.]+\.", rig['description'])[0]
                    p['description'] = p['description'].replace(' Rigs get taken out, so check that it is still there before you run.', f' {still} Rigs get taken out, so check that it is there before you run far.')
                    p['sources'].append(rig['sources'][0])
            elif p['structure_type'] == 'survey_reef_camera' and build.in_ring(at, alps['ring']):
                p['regulation_note'] = 'Alabama Alps Reef coral area: fishing boats may not anchor here. Hook and line fishing is allowed.'
                p['name'] = 'Alabama Alps Reef survey spot'
        out = json.dumps(d, ensure_ascii=False, indent=indent, separators=None if indent else (',', ':')) + ('\n' if raw.endswith('\n') else '')
        print(path, 'no change' if out == raw else 'changed')
        changed += out != raw
        if out != raw and not check: open(full, 'w', encoding='utf-8').write(out)
    sys.exit(check and changed > 0)


if __name__ == '__main__':
    main() if len(sys.argv) > 1 else sys.exit(__doc__)
