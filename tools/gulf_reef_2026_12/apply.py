#!/usr/bin/env python3
"""Gulf depth ranges for red and vermilion snapper, yellowedge grouper and tilefish (2026-12-23). Safe to re-run: it only sets values.

    python3 -I tools/gulf_reef_2026_12/apply.py [--check]

Why and test results: README.md in this folder.
"""
import json, os, sys

HERE = os.path.dirname(os.path.abspath(__file__))
HOT = os.path.join(HERE, '..', '..', 'data', 'hotspot-rules.json')
CAM, SHELF, PC, BP = 'gulf_atlas_occurrence', 'sedar45_rd10', 'sedar31_dw28', 'nrda_longline'
# from longline sets of 1995-2013; the later years carry it, see README.md (deep_check.py)
DEEP = [
    ('golden_tilefish', ('PAN', 'BIGBEND'), (300, 680, 1250, 1600), 'Off the Panhandle and Big Bend, NOAA longlines caught them most in about 700-1,300 ft.'),
    ('yellowedge_grouper', ('PAN', 'SW'), (350, 550, 900, 1150), 'NOAA longlines off Gulf Florida caught them most in about 400-900 ft.'),
    ('blueline_tilefish', ('SW',), (98, 400, 900, 1300), 'Off southwest Florida, NOAA longlines caught nearly all of them in about 400-900 ft.'),
]

# fish, region, (min, opt_min, opt_max, max), card text, sources
BANDS = [
    ('red_snapper', 'BIGBEND', (50, 150, 300, 450), 'In the Big Bend, NOAA reef cameras saw them about five times as often past 200 ft as in 80-150 ft.', [CAM, SHELF, PC]),
    ('red_snapper', 'SW', (60, 170, 330, 500), 'Off southwest Florida red snapper are mostly a deep fish, best in about 200-330 ft.', [CAM, SHELF]),
    ('vermilion_snapper', 'BIGBEND', (50, 130, 300, 450), 'In the Big Bend, NOAA reef cameras saw them two to three times as often past about 120 ft as shallower.', [CAM, SHELF]),
    ('vermilion_snapper', 'SW', (60, 170, 330, 450), 'Off southwest Florida they are mostly a deep fish, best in about 200-330 ft.', [CAM, SHELF]),
]
BANDS += [(fish, region, band, text, [BP]) for fish, regions, band, text in DEEP for region in regions]

raw = open(HOT, encoding='utf-8').read()
rules = json.loads(raw)
species = {s['id']: s for s in rules['species']}
for fish, region, band, text, sources in BANDS:
    s = species[fish]
    new = dict(zip(('min', 'opt_min', 'opt_max', 'max'), band))
    old = s.setdefault('depth_ft_by_region', {}).get(region, s['depth_ft'])
    if old != new:
        print(f'{fish} {region}: {list(old.values())} -> {list(new.values())}')
    s['depth_ft_by_region'][region] = new
    s.setdefault('why_by_region', {}).setdefault(region, {})['depth'] = text
    s['sources'] += [i for i in sources if i not in s['sources']]
have = {x['id'] for x in rules['sources']}
rules['sources'] += [x for x in json.load(open(os.path.join(HERE, 'sources.json'))) if x['id'] not in have]
if '--check' not in sys.argv:
    indent = 1 if raw.startswith('{\n "') else 2 if raw.startswith('{\n  "') else None
    with open(HOT, 'w', encoding='utf-8') as f:
        f.write(json.dumps(rules, ensure_ascii=False, indent=indent) + ('\n' if raw.endswith('\n') else ''))
