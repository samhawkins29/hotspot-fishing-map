#!/usr/bin/env python3
"""Add region-specific species lists and 20 new species to data/hotspot-rules.json.

Inputs (this folder): regional_tiers.json (per-region tiers + sub-areas, from prepare.py)
and new_species.json (20 full rules entries). Refuses to run twice.
Does NOT touch existing species' season arrays (another change owns those)."""
import json, pathlib, sys
HERE = pathlib.Path(__file__).resolve().parent
RULES = HERE.parent.parent / 'data' / 'hotspot-rules.json'
REGIONS = ['NE', 'ECF', 'SE', 'KEYS', 'SW', 'BIGBEND', 'PAN']

rules = json.loads(RULES.read_text())
if 'regional_species' in rules:
    sys.exit('regional_species already present: apply.py has run')
T = json.loads((HERE / 'regional_tiers.json').read_text())
new = json.loads((HERE / 'new_species.json').read_text())

have = {s['id'] for s in rules['species']}
src_ids = {s['id'] for s in rules['sources']}
for sid, e in new.items():
    assert sid not in have, sid
    for s in e.pop('new_sources', []):
        if s['id'] not in src_ids:
            rules['sources'].append(s); src_ids.add(s['id'])
    rules['species'].append(e)
ids = [s['id'] for s in rules['species']]

def lists(tiers):
    out = {'common': [], 'occasional': [], 'rare': []}
    for sid in ids:
        out[tiers[sid]].append(sid)
    return out

regions = {}
for r in REGIONS:
    missing = [sid for sid in ids if sid not in T['tiers'][r]]
    assert not missing, (r, missing)
    regions[r] = lists(T['tiers'][r])

subs = []
for s in T['subareas']:
    o = {'common': [], 'occasional': [], 'rare': []}
    for sid, t in s['tiers'].items():
        if sid in ids and t != T['tiers'][s['parent']][sid]:
            o[t].append(sid)
    subs.append({'id': s['id'], 'parent': s['parent'], 'name': s['name'], 'bbox': s['bbox'], **{k: sorted(v) for k, v in o.items()}, 'why': s['why']})

rules['regional_species'] = {
    'about': 'Which fish people actually catch in each region. "common" and "occasional" fish show in that region\'s fish list and are scored there; "rare" fish (strays, or only on far trips outside the region\'s normal range) are hidden from the list and get no hot spots there. Sub-areas override their parent region inside their bbox. Every species must appear in exactly one list per region.',
    'researched': '2026-12-19',
    'basis': 'FWC regional guides and species pages, Biscayne National Park creel data, SEFIS/SERFS and headboat summaries, Florida Sea Grant/IFAS, pier and charter reports, The Hull Truth and Florida Sportsman forums; 3 regional research passes plus an independent back-check. MRIP query tools were not reachable. Many tiers are judgment calls (see per-species evidence in project files hotspots/regional-2026-12-19/research/).',
    'regions': regions,
    'subareas': subs,
    'local_names': {'NE': {'sand_seatrout': 'White trout (sand seatrout)'}, 'ECF': {'sand_seatrout': 'White trout (sand seatrout)'}},
    'local_names_note': 'In NE Florida "white trout" or "silver trout" are sand seatrout and sand seatrout x weakfish hybrids (FWC manages them together); silver perch are locally called "yellowtail".',
}
RULES.write_text(json.dumps(rules, indent=1, ensure_ascii=False) + '\n')
print('species', len(rules['species']), 'sources', len(rules['sources']))
for r in REGIONS:
    print(r, {k: len(v) for k, v in regions[r].items()})
for s in subs:
    print(s['id'], {k: s[k] for k in ('common', 'occasional', 'rare')})
