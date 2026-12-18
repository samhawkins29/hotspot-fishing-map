#!/usr/bin/env python3
"""Apply the 2026-12-18 science round to data/hotspot-rules.json.

Inputs (this folder): evidence_patch.json (SST, seasons, spawning, forage from the literature round),
offshore_patch.json (depth bands, weights, slope term, structure settings from the offshore review,
with the independent back-check's adjustments), structure_scoring_patch.json, new_species.json.
Per-species science summaries with citations: /hotspots/science/species/ in the project files.
Run once from the repo root: python3 tools/science_2026_12/apply.py
"""
import json, copy, pathlib
HERE = pathlib.Path(__file__).parent
RULES = HERE.parent.parent / 'data' / 'hotspot-rules.json'
load = lambda n: json.loads((HERE / n).read_text())
rules = json.loads(RULES.read_text())
if rules.get('science_round') == '2026-12-18':
    raise SystemExit('already applied')
byid = {s['id']: s for s in rules['species']}
src_ids = {s['id'] for s in rules['sources']}
changelog = {}

def add_sources(lst):
    for s in lst:
        if s['id'] not in src_ids:
            rules['sources'].append(s); src_ids.add(s['id'])

def deep(a, b):
    for k, v in b.items():
        if isinstance(v, dict) and isinstance(a.get(k), dict) and k not in ('depth_ft', 'sst_c', 'sst_f'):
            deep(a[k], v)
        else:
            a[k] = copy.deepcopy(v)

# 1. literature round (SST, season, spawning, forage, confidence)
ev = load('evidence_patch.json')
add_sources(ev.pop('_new_sources', []))
for sid, patch in ev.items():
    sp = byid[sid]
    note = patch.pop('_changelog', '')
    for k, v in patch.items():
        if k == 'why': sp.setdefault('why', {}).update(v)
        else: sp[k] = copy.deepcopy(v)
    if 'sources' in patch and 'sst_source_ids' in sp:
        sp['sst_source_ids'] = [x for x in sp['sst_source_ids'] if x in patch['sources']] or sp['sst_source_ids']
    changelog.setdefault(sid, []).append(note)

# 2. offshore review (depth, weights, slope, structure)
SLOPE_WHY = {
    'steep': 'Drop-offs, humps and canyon walls gather bait; water near steep bottom scores higher.',
    'shelf_break': 'The shelf edge, where the bottom starts dropping off, is a gathering line; water near it scores higher.',
}
off = load('offshore_patch.json')
for sid, patch in off.items():
    sp = byid[sid]
    before = {k: copy.deepcopy(sp.get(k)) for k in ('weights', 'depth_ft')}
    patch = copy.deepcopy(patch)
    if 'slope' in patch and not patch['slope'].get('target'):
        patch.pop('slope'); patch.get('weights', {}).pop('slope', None)
    deep(sp, patch)
    if 'weights' in patch:
        sp['weights'] = patch['weights']
        if sp.get('weights', {}).get('slope', 0) and not sp.get('slope', {}).get('target'):
            sp['weights'].pop('slope')
    if sp.get('slope', {}).get('target'):
        sp.setdefault('why', {})['slope'] = SLOPE_WHY[sp['slope']['target']]
    bits = []
    if before['weights'] != sp.get('weights'): bits.append(f"weights {before['weights']} -> {sp['weights']}")
    if before['depth_ft'] != sp.get('depth_ft'): bits.append(f"depth {before['depth_ft']} -> {sp['depth_ft']}")
    for k in ('depth_ft_by_region', 'seasonal_depth', 'slope'):
        if k in patch: bits.append(f'{k} set')
    if 'front' in patch and 'floor' in patch['front']: bits.append(f"front floor {patch['front']['floor']}")
    changelog.setdefault(sid, []).append('; '.join(bits))

# 3. structure scoring
ss = load('structure_scoring_patch.json')
sc = rules['scoring']['structure_scoring']
sc['type_quality'].update(ss['type_quality'])
sc['position_error_nm'] = ss['position_error_nm']
sc['density_bonus'] = ss['density_bonus']
sc['relief_scaling'] = ss['relief_scaling']
sc['combine'] = ('K = max over candidates of k (k includes relief scaling for species with relief_pref and any '
                 'species type_multiplier), plus a density bonus of density_bonus.per_candidate per other candidate, '
                 'capped at density_bonus.cap.')
# survey hard-bottom stations now score as their own type (rounded positions get position_error_nm)
for sp in rules['species']:
    pt = sp.get('structure', {}).get('preferred_types', [])
    if 'hardbottom_polygon' in pt and 'survey_hardbottom_station' not in pt:
        pt.append('survey_hardbottom_station')

# 4. slope factor settings (engine computes it from the depth grid)
rules['scoring']['slope'] = {
    'about': ('Optional factor for species with a "slope" block. The worker computes the bottom gradient (ft per nm) '
              'from the depth grid, marks "steep" cells (gradient >= steep_ft_per_nm[region], bottom >= min_depth_ft, '
              'not next to land) and "shelf_break" cells (steep AND inside shelf_break_depth_ft[region]), then the '
              'distance d (nm) from every cell to the nearest one. S_slope = floor + (1 - floor) * exp(-d / decay_nm) '
              'within max_distance_nm, else floor. It enters the weighted geometric mean with weights.slope.'),
    'steep_ft_per_nm': {'NE': 80, 'ECF': 80, 'SE': 80, 'KEYS': 80, 'SW': 40, 'BIGBEND': 40, 'PAN': 40},
    'shelf_break_depth_ft': {'NE': [150, 1000], 'ECF': [200, 1200], 'SE': [90, 1000], 'KEYS': [150, 1200],
                             'SW': [300, 1500], 'BIGBEND': [300, 1500], 'PAN': [250, 1500]},
    'min_depth_ft': 90, 'max_distance_nm': 15,
    'evidence': ('Descriptive and agency evidence (ICCAT manuals, Kraus et al. 2011 blue marlin, Teo & Block 2010 '
                 'yellowfin, SAFMC dolphin-wahoo EFH-HAPCs); no Florida model gives a weight, so weights are 0.05-0.30. '
                 'Thresholds come from the app depth grid (pelagic depth review, 2026-12-18).'),
}
rules['scoring']['front_floor'] = ('S_front = floor + (1 - floor) * F with species.front.floor (default 0.5). '
                                   'A cell with no front data gets max(floor, 0.5) and its confidence drops one level.')

# 5. new species
ns = load('new_species.json')
add_sources(ns.get('_new_sources', []))
for sp in ns['species']:
    if sp['id'] in byid: continue
    if sp['id'] in ('silk_snapper', 'queen_snapper', 'blackfin_snapper'):
        # the structure layer has almost nothing this deep: score depth and the shelf edge instead
        sp['weights'] = {'sst': 0, 'front': 0, 'chl': 0, 'depth': 0.6, 'struct': 0.15, 'slope': 0.25}
        sp['structure']['weight'] = 0.15; sp['structure']['floor'] = 0.4
        sp['slope'] = {'weight': 0.25, 'target': 'shelf_break', 'decay_nm': 1.5, 'max_distance_nm': 5, 'floor': 0.4,
                       'notes': 'Deep snappers hold on shelf-edge and upper-slope rock; mapped structure is sparse this deep.'}
        sp.setdefault('why', {})['slope'] = SLOPE_WHY['shelf_break']
    rules['species'].append(sp); byid[sp['id']] = sp
    changelog.setdefault(sp['id'], []).append('new species')

rules['science_round'] = '2026-12-18'
rules['version'] = '1.1'
rules['generated'] = '2026-12-18'
rules.setdefault('known_gaps', []).append(
    'Slope/shelf-break weights rest on descriptive evidence; most season arrays for the 26 species added 2026-12-18 are estimates.')
RULES.write_text(json.dumps(rules, indent=1, ensure_ascii=False) + '\n')
(HERE / 'changelog.json').write_text(json.dumps({k: [x for x in v if x] for k, v in changelog.items()}, indent=1) + '\n')
print('species', len(rules['species']), 'sources', len(rules['sources']))
