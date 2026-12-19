#!/usr/bin/env python3
"""Collect the regional-list research (project files) into repo inputs for apply.py.

Reads /mnt/project-files/hotspots/regional-2026-12-19/ (research/*.json, backcheck.json,
new_species/*.json) and writes regional_tiers.json and new_species.json next to this file.
Run once; apply.py only needs the two output files."""
import json, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
SRC = pathlib.Path('/mnt/project-files/hotspots/regional-2026-12-19')
REGIONS = ['NE', 'ECF', 'SE', 'KEYS', 'SW', 'BIGBEND', 'PAN']

tiers = {r: {} for r in REGIONS}
evidence = {r: {} for r in REGIONS}
subareas = []
for f in ['ne_ecf.json', 'se_keys.json', 'gulf.json']:
    d = json.loads((SRC / 'research' / f).read_text())
    for r, v in d['regions'].items():
        for k, x in v.items():
            tiers[r][k] = x['tier']; evidence[r][k] = {'conf': x.get('conf'), 'evidence': x.get('evidence')}
    subareas += d.get('subareas', [])
    for n in d['new_species']:
        for r, t in n['tiers'].items():
            tiers[r][n['id']] = t

new = {}
for p in sorted((SRC / 'new_species').glob('*.json')):
    e = json.loads(p.read_text())
    new[e['id']] = e
for sid in new:
    for r in REGIONS:
        tiers[r].setdefault(sid, 'rare')

# Back-check (research/backcheck.json) decisions, applied by hand here so they're explicit:
tiers['KEYS']['red_snapper'] = 'occasional'
tiers['BIGBEND']['gulf_kingfish'] = 'occasional'
tiers['BIGBEND']['common_snook'] = 'rare'      # north of the Suwannee; BIGBEND_S makes it common to the south
tiers['SW']['yellowedge_grouper'] = 'rare'

byid = {s['id']: s for s in subareas}
def sub(sid, **kw):
    s = byid[sid]
    return {'id': sid, 'parent': s['parent'], **kw}

final_sub = [
    {'id': 'ECF_TC', 'parent': 'ECF', 'name': 'Treasure Coast (Sebastian Inlet to St. Lucie)',
     'bbox': [-81.2, 27.2, -78.8, 27.86],
     'tiers': {k: v for k, v in byid['ECF_TC']['differs'].items() if k in tiers['ECF'] and k != 'weakfish'},
     'why': 'The Gulf Stream runs about 21 nm off Fort Pierce vs 35-44 nm off Canaveral, and Fort Pierce reports add tropical reef fish (mutton, lane, yellowtail) that Ponce and Canaveral reports never name.'},
    {'id': 'SE_NORTH', 'parent': 'SE', 'name': 'Martin and Palm Beach',
     'bbox': [-80.95, 26.32, -79.45, 27.2],
     'tiers': {k: v for k, v in byid['SE_NORTH']['differs'].items() if k in tiers['SE']},
     'why': 'St. Lucie and Lake Worth lagoons hold a trout, redfish and pompano fishery; bonefish thin out north of Biscayne Bay.'},
    {'id': 'SE_SOUTH', 'parent': 'SE', 'name': 'Broward and Miami-Dade',
     'bbox': [-80.95, 25.25, -79.45, 26.32],
     'tiers': {**{k: v for k, v in byid['SE_SOUTH']['differs'].items() if k in tiers['SE']}, 'florida_pompano': 'common', 'bluefish': 'occasional'},
     'why': 'Biscayne Bay bonefish; seatrout and redfish are scarce. Broward piers still have a winter pompano and bluefish run (back-check fix).'},
    {'id': 'BIGBEND_S', 'parent': 'BIGBEND', 'name': 'Pasco to Cedar Key (south of the Suwannee)',
     'bbox': [-85.25, 28.17, -82.3, 29.3],
     'tiers': {'common_snook': 'common', 'tarpon': 'common', 'ladyfish': 'common'},
     'why': 'Snook are established from Anclote and Crystal River to Cedar Key but rare from Steinhatchee to Apalachicola; the Homosassa tarpon fishery fits the same line.'},
]
for s in final_sub:
    for k, v in s['tiers'].items():
        assert v in ('common', 'occasional', 'rare'), (s['id'], k, v)

out = {'tiers': tiers, 'evidence': evidence, 'subareas': final_sub}
(HERE / 'regional_tiers.json').write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n')
(HERE / 'new_species.json').write_text(json.dumps(new, indent=1, ensure_ascii=False) + '\n')
print('species with tiers:', len(tiers['NE']), 'new:', len(new))
