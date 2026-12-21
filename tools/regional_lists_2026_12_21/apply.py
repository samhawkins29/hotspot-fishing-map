#!/usr/bin/env python3
"""Region fish lists and 20 commonly caught fish (port of PR #29 onto the Dec 21 main).

What it does, every run (safe to re-run on top of other people's edits):
  data/hotspot-rules.json
    - adds each of the 20 new fish from new_species.json if it isn't there yet (an existing entry is
      left alone, so later hand edits stick); the nurse shark harvest line is replaced by a pointer
      to the FWC/NOAA rules (limits and prohibited lists come only from data/fish-rules.json)
    - adds the new fish's sources if their id isn't there yet
    - SETS the whole "regional_species" block (common / occasional / rare per region, 4 sub-areas,
      local names) from regional_tiers.json, listing every fish now in the file. A fish with no
      researched tier is left out of every list, which the app treats as "show it" (not hidden).
  data/tackle.json
    - adds a starter tackle entry for each new fish that has none (typical practice unless marked)

Existing fish's season, depth and scoring values are never touched.
The file is written back with the repo's own JSON style (indent 1, UTF-8), so only the added
parts show in the diff.

  python3 -I tools/regional_lists_2026_12_21/apply.py           apply
  python3 -I tools/regional_lists_2026_12_21/apply.py --check   exit 1 if a run would change anything

Inputs (this folder): regional_tiers.json and new_species.json, copied unchanged from PR #29
(tools/regional_2026_12/, built by its prepare.py from the project-files research of 2026-12-19).
"""
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
RULES = ROOT / 'data' / 'hotspot-rules.json'
TACKLE = ROOT / 'data' / 'tackle.json'
REGIONS = ['NE', 'ECF', 'SE', 'KEYS', 'SW', 'BIGBEND', 'PAN']
TIERS = ('common', 'occasional', 'rare')

NURSE_NOTE = ('Check the FWC shark rules (including the list of sharks you may not keep) and the federal HMS shark '
              'rules before keeping one; the rules block on this card is copied from FWC and NOAA daily. '
              'Shore-based shark fishing needs the free FWC shore-based shark fishing permit.')

# Starter tackle for the new fish. "estimate" = typical practice, no tackle source checked yet;
# the technique lines in each fish's rules entry (rules_techniques) carry the PR #29 sources.
TACKLE_NEW = {
    'bank_sea_bass': {'profile': 'reef_light', 'baits': ['Cut squid strips', 'Cut fish'],
                      'focus': ['Mixed in with black sea bass on ledges and live bottom: same small hooks and baits.',
                                'Learn to tell the two apart before you keep any.'],
                      'basis': 'estimate', 'sources': ['rules_techniques']},
    'bar_jack': {'setups': ['light_spin'], 'rigs': ['chum_freeline', 'jig_soft'], 'baits': ['Small pieces of shrimp'],
                 'lures': ['Small jigs', 'Small flies'],
                 'focus': ['Chum over shallow patch reefs and the reef line, then cast small jigs into the slick.'],
                 'variations': ['Catch them on a sabiki or small jig to use as live bait for bigger fish.'],
                 'basis': 'estimate', 'sources': ['rules_techniques']},
    'bluestriped_grunt': {'profile': 'reef_light', 'setups': ['light_spin'], 'baits': ['Small pieces of shrimp', 'Squid strips'],
                          'focus': ['Anchor up-current of patch reefs, chum lightly and fish small baits on the bottom; evenings are good.'],
                          'basis': 'estimate', 'sources': ['rules_techniques']},
    'french_grunt': {'profile': 'reef_light', 'setups': ['light_spin'], 'baits': ['Small pieces of shrimp', 'Squid strips'],
                     'focus': ['Small hooks on shallow reefs and ledges; mostly caught while fishing for snapper.'],
                     'basis': 'estimate', 'sources': ['rules_techniques']},
    'gafftopsail_catfish': {'setups': ['inshore_spin', 'surf'], 'rigs': ['fishfinder', 'surf_dropper'],
                            'baits': ['Live shrimp', 'Cut bait', 'Small crabs'], 'lures': ['Spoons', 'Soft plastics'],
                            'focus': ['Passes, channels, the surf and piers; they fight hard.',
                                      'Sharp, venomous spines and slime: hold the fish with a towel or lip gripper.'],
                            'variations': [], 'basis': 'estimate', 'sources': ['rules_techniques', 'fwc_handling']},
    'graysby': {'profile': 'reef_light', 'baits': ['Small live baits', 'Cut bait'],
                'focus': ['Drop tight into holes on coral heads and ledges and pull them out of the rocks fast.'],
                'basis': 'estimate', 'sources': ['rules_techniques']},
    'hardhead_catfish': {'setups': ['inshore_spin'], 'rigs': ['fishfinder'], 'baits': ['Shrimp', 'Cut bait'], 'lures': [],
                         'focus': ['Bites almost any natural bait on the bottom in murky water.',
                                   'To avoid them, fish lures or live bait off the bottom.',
                                   'Sharp, venomous spines: unhook with pliers and keep hands clear.'],
                         'variations': [], 'basis': 'estimate', 'sources': ['rules_techniques', 'fwc_handling']},
    'horse_eye_jack': {'setups': ['medium_spin'], 'rigs': ['jig_soft', 'float_live'], 'baits': ['Live pilchards or pinfish'],
                       'lures': ['Bucktail jigs', 'Swimming plugs'],
                       'focus': ['At night work bridge shadow lines and inlets; by day look for schools over wrecks and reef edges.'],
                       'variations': [], 'basis': 'estimate', 'sources': ['rules_techniques']},
    'jolthead_porgy': {'profile': 'reef_light', 'baits': ['Cut squid', 'Shrimp', 'Crab pieces'],
                       'focus': ['Fish the reef edge and the sand next to it; wary fish, so use light leader and a small hook.'],
                       'basis': 'estimate', 'sources': ['rules_techniques']},
    'knobbed_porgy': {'profile': 'reef_light', 'baits': ['Cut squid', 'Shrimp', 'Cut bait'],
                      'focus': ['Anchor on ledges and live bottom in about 60-180 ft; small, strong hooks.'],
                      'basis': 'estimate', 'sources': ['rules_techniques']},
    'margate': {'profile': 'reef_light', 'baits': ['Shrimp', 'Squid', 'Cut fish'],
                'focus': ['Anchor near the sand edge of a patch reef or wreck and chum; late afternoon into night is best.'],
                'basis': 'estimate', 'sources': ['rules_techniques']},
    'nurse_shark': {'profile': 'shark', 'baits': ['Cut bait or squid on the bottom'],
                    'focus': ['Mostly hooked by accident at night on reefs, ledges and bridges.',
                              'Use circle hooks and carry a cutting tool; check the FWC shark rules before keeping one.'],
                    'basis': 'estimate', 'sources': ['rules_techniques', 'fwc_sharks']},
    'pigfish': {'setups': ['light_spin'], 'rigs': ['shrimp_float'], 'baits': ['Bits of shrimp'], 'lures': [],
                'focus': ['Mostly caught as live bait: small hooks over grass flats and channel edges, or a bait trap.',
                          'Free-line or cork a live pigfish for big spotted seatrout.'],
                'variations': [], 'basis': 'estimate', 'sources': ['rules_techniques']},
    'pinfish': {'setups': ['light_spin'], 'rigs': ['sabiki'], 'baits': ['Bits of shrimp or squid'], 'lures': [],
                'focus': ['Top live bait for snook, redfish, trout and grouper: small hooks over grass, docks and pilings.',
                          'A pinfish trap baited with crushed crab or fish fills the well fast; keep them in well-aerated water.'],
                'variations': [], 'basis': 'estimate', 'sources': ['rules_techniques']},
    'sand_perch': {'profile': 'reef_light', 'setups': ['light_spin'], 'baits': ['Cut squid', 'Shrimp'],
                   'focus': ['Sand and shell bottom near reefs, bays and bridges; often kept as grouper bait.',
                             'Sharp gill covers: handle with care.'],
                   'basis': 'estimate', 'sources': ['rules_techniques']},
    'schoolmaster': {'setups': ['light_spin'], 'rigs': ['chum_freeline', 'knocker_light'], 'baits': ['Live shrimp', 'Small baitfish'],
                     'lures': [], 'focus': ['Patch reefs, coral heads and mangrove edges; wary in clear water, so use light leader and a little chum.'],
                     'variations': [], 'basis': 'estimate', 'sources': ['rules_techniques']},
    'silver_perch': {'setups': ['light_spin'], 'rigs': ['fishfinder'], 'baits': ['Shrimp', 'Bloodworms'], 'lures': [],
                     'focus': ["Jacksonville 'yellowtail': small hooks on the bottom around the St. Johns River, docks and jetties.",
                               'Best on a moving tide and at night.'],
                     'variations': [], 'basis': 'estimate', 'sources': ['rules_techniques']},
    'spottail_pinfish': {'setups': ['light_spin'], 'rigs': ['knocker_light'], 'baits': ['Shrimp bits', 'Clam', 'Fiddler crab'],
                         'lures': [], 'focus': ['Small hooks tight to jetty rocks and nearshore reefs, often next to sheepshead.'],
                         'variations': [], 'basis': 'estimate', 'sources': ['rules_techniques']},
    'tomtate': {'profile': 'reef_light', 'baits': ['Squid bits', 'Shrimp'],
                'focus': ['Small hooks over low ledges and live bottom; often kept as live or cut bait for grouper and snapper.'],
                'basis': 'estimate', 'sources': ['rules_techniques']},
    'whitebone_porgy': {'profile': 'reef_light', 'baits': ['Cut squid', 'Cut bait'],
                        'focus': ["Called 'ringtail' around Jacksonville: anchor on ledges and live bottom in about 50-120 ft."],
                        'basis': 'estimate', 'sources': ['rules_techniques']},
}


def dump(obj):
    return json.dumps(obj, indent=1, ensure_ascii=False) + '\n'


def insert_after(d, after_key, key, value):
    """Return dict d with key set to value; a new key goes right after after_key (keeps key order)."""
    if key in d or after_key not in d:
        d[key] = value
        return d
    out = {}
    for k, v in d.items():
        out[k] = v
        if k == after_key:
            out[key] = value
    return out


def build(rules, tackle):
    T = json.loads((HERE / 'regional_tiers.json').read_text())
    new = json.loads((HERE / 'new_species.json').read_text())
    log = []

    have = {s['id'] for s in rules['species']}
    src_ids = {s['id'] for s in rules['sources']}
    for sid, e in new.items():
        e = json.loads(json.dumps(e))
        for s in e.pop('new_sources', []):
            if s['id'] not in src_ids:
                rules['sources'].append(s)
                src_ids.add(s['id'])
                log.append(f'source {s["id"]}')
        if sid == 'nurse_shark':
            e['regulatory_note'] = NURSE_NOTE
        missing = [x for x in e.get('sources', []) + e.get('sst_source_ids', []) if x not in src_ids]
        assert not missing, (sid, missing)
        if sid not in have:
            rules['species'].append(e)
            have.add(sid)
            log.append(f'fish {sid}')
    ids = [s['id'] for s in rules['species']]

    regions = {}
    for r in REGIONS:
        t = T['tiers'][r]
        regions[r] = {k: [sid for sid in ids if t.get(sid) == k] for k in TIERS}
    subs = []
    for s in T['subareas']:
        parent = T['tiers'][s['parent']]
        o = {k: sorted(sid for sid, t in s['tiers'].items() if t == k and sid in have and t != parent.get(sid)) for k in TIERS}
        subs.append({'id': s['id'], 'parent': s['parent'], 'name': s['name'], 'bbox': s['bbox'], **o, 'why': s['why']})
    block = {
        'about': ('Which fish people actually catch in each region. "common" and "occasional" fish show in that region\'s '
                  'fish list and are scored there; "rare" fish (strays, or only on far trips outside the region\'s normal '
                  'range) are hidden from the list and get no hot spots there. Sub-areas override their parent region '
                  'inside their bbox. A fish missing from every list of a region is treated as occasional (shown). '
                  'Written by tools/regional_lists_2026_12_21/apply.py: edit regional_tiers.json there and re-run.'),
        'researched': '2026-12-19',
        'basis': ('FWC regional guides and species pages, Biscayne National Park creel data, SEFIS/SERFS and headboat '
                  'summaries, Florida Sea Grant/IFAS, pier and charter reports and angler forums; 3 regional research '
                  'passes plus an independent back-check (PR #29). MRIP query tools were not reachable, so many tiers '
                  'are judgment calls (labeled estimates; per-fish evidence is in regional_tiers.json and project files '
                  'hotspots/regional-2026-12-19/research/).'),
        'regions': regions,
        'subareas': subs,
        'local_names': {'NE': {'sand_seatrout': 'White trout (sand seatrout)'},
                        'ECF': {'sand_seatrout': 'White trout (sand seatrout)'}},
        'local_names_note': ('In NE Florida "white trout" or "silver trout" are sand seatrout and sand seatrout x weakfish '
                             'hybrids (FWC manages them together); silver perch are locally called "yellowtail".'),
    }
    if rules.get('regional_species') != block:
        log.append('regional_species block')
    rules = insert_after(rules, 'excluded_species', 'regional_species', block)

    for sid, e in TACKLE_NEW.items():
        if sid in have and sid not in tackle['species']:
            tackle['species'][sid] = e
            log.append(f'tackle {sid}')
    return rules, tackle, log, regions, subs


def main():
    check = '--check' in sys.argv
    r_txt, t_txt = RULES.read_text(), TACKLE.read_text()
    rules, tackle, log, regions, subs = build(json.loads(r_txt), json.loads(t_txt))
    r_new, t_new = dump(rules), dump(tackle)
    changed = (r_new != r_txt) or (t_new != t_txt)
    if check:
        print('up to date' if not changed else 'would change: ' + ', '.join(log or ['formatting']))
        sys.exit(1 if changed else 0)
    if r_new != r_txt:
        RULES.write_text(r_new)
    if t_new != t_txt:
        TACKLE.write_text(t_new)
    print('changed: ' + ', '.join(log) if log else 'nothing to change')
    print('species', len(rules['species']), 'sources', len(rules['sources']))
    for r in REGIONS:
        print(r, {k: len(v) for k, v in regions[r].items()})
    for s in subs:
        print(s['id'], {k: s[k] for k in TIERS})


if __name__ == '__main__':
    main()
