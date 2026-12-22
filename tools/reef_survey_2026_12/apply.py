#!/usr/bin/env python3
"""Reef fish depth bands checked against survey catches (2026-12-22).

Every change SETS a value, so this is safe to re-run after other pull requests touch the rules:

    python3 -I tools/reef_survey_2026_12/apply.py          # apply
    python3 -I tools/reef_survey_2026_12/apply.py --check  # list what would change

Bands were fitted on SERFS trap sets from 2016, 2017 and 2019 (Atlantic) and diver counts of
good-sized fish from before 2010 (Keys), rounded, and kept only where published work agrees or is
silent. Later years were held back for the test in dev/reef-survey-check.mjs. See README.md.
After the first test, bands that hid real catch sites or that an older survey (MARMAP 1988-2000)
disagreed with (vermilion, bank sea bass) were loosened toward the old value, never tightened: README.md lists them.
"""
import json, os, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HOT = os.path.join(ROOT, 'data', 'hotspot-rules.json')
SRC = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sources.json')
CHECK = '--check' in sys.argv
S16, SEAMAP, RVC, RG = 'bacheler2016', 'seamapsa_serfs', 'rvc_keys', 'sedar42_dw04'
GULF_RG = 'Gulf surveys find adults most often in about 65-200 ft, fewer past about 260 ft.'

# fish, region, (min, opt_min, opt_max, max[, gate_max]), card text, sources
B = [
    ('black_sea_bass', 'NE', (15, 45, 70, 300), 'Off NE Florida survey traps caught them far more often in under about 100 ft than deeper.', [SEAMAP, S16]),
    ('red_porgy', 'NE', (100, 150, 300, 500), 'A deeper fish: off NE Florida survey traps caught almost none shallower than about 110 ft and the most past 180 ft.', [SEAMAP, S16]),
    ('red_porgy', 'ECF', (100, 165, 300, 500), 'A deeper fish: off east-central Florida survey traps caught them only past about 135 ft.', [SEAMAP, S16]),
    ('tomtate', 'NE', (10, 30, 70, 300), 'Most common in under about 100 ft off NE Florida, thinning out deeper.', [SEAMAP]),
    ('tomtate', 'ECF', (10, 30, 70, 300), 'Most common in under about 90 ft off east-central Florida, thinning out deeper.', [SEAMAP]),
    ('sand_perch', 'NE', (3, 20, 105, 180), 'Mostly shallower than about 105 ft off NE Florida; survey traps caught none past 180 ft.', [SEAMAP]),
    ('vermilion_snapper', 'ECF', (50, 75, 180, 450), 'Off east-central Florida survey traps catch them from about 75 ft out to about 180 ft.', [SEAMAP]),
    ('gray_triggerfish', 'ECF', (40, 60, 135, 300), 'Off east-central Florida survey traps caught the most in about 60-135 ft.', [SEAMAP]),
    ('bank_sea_bass', 'ECF', (30, 80, 180, 500), 'Off east-central Florida survey traps caught most of them in about 80-180 ft.', [SEAMAP]),
    ('scamp', 'NE', (50, 160, 330, 620), 'Off NE Florida scamp live on the outer shelf and shelf edge, about 160 ft and deeper.', [SEAMAP, S16]),
    ('scamp', 'ECF', (50, 160, 330, 620), 'Off east-central Florida scamp are mostly on the outer shelf and shelf edge, about 160 ft and deeper.', [SEAMAP, S16]),
    ('snowy_grouper', 'NE', (230, 450, 800, 1000), 'Best past about 450 ft; surveys also catch some from about 235 ft at the shelf edge.', [SEAMAP]),
    ('gray_triggerfish', 'KEYS', (5, 30, 220, 400), 'In the Keys divers see them from shallow patch reefs out to the deep reef.', [RVC]),
    ('mutton_snapper', 'KEYS', (0, 60, 120, 300), 'In the Keys good-sized muttons are most common past about 35-60 ft.', [RVC]),
    ('lane_snapper', 'KEYS', (0, 60, 130, 400), 'In the Keys good-sized lanes are most common past about 55 ft.', [RVC]),
    ('rock_hind', 'KEYS', (10, 70, 180, 330), 'In the Keys good-sized rock hind are most common past about 55 ft.', [RVC]),
    # Gulf: from a published survey model, tested afterwards on NOAA camera counts per 10-minute square
    ('red_grouper', 'SW', (20, 65, 230, 450), GULF_RG, [RG]),
    ('red_grouper', 'BIGBEND', (20, 65, 230, 450), GULF_RG, [RG]),
    ('red_grouper', 'PAN', (20, 65, 230, 450), GULF_RG, [RG]),
]


def main():
    r = json.load(open(HOT))
    by = {s['id']: s for s in r['species']}
    log = []
    for fish, reg, band, text, src in B:
        s = by[fish]
        new = dict(zip(('min', 'opt_min', 'opt_max', 'max'), band))
        if len(band) > 4:
            new['gate_max'] = band[4]
        d = s.setdefault('depth_ft_by_region', {})
        old = d.get(reg) or {k: s['depth_ft'][k] for k in ('min', 'opt_min', 'opt_max', 'max')}
        if old != new:
            log.append(f"{fish} {reg}: {list(old.values())} -> {list(new.values())}")
        d[reg] = new
        s.setdefault('why_by_region', {}).setdefault(reg, {})['depth'] = text
        for i in src:
            if i not in s['sources']:
                s['sources'].append(i)
    # The spring band was 150-330 ft from spawning depth alone; the survey model has adults scarce past 330 ft.
    for w in by['red_grouper']['seasonal_depth']:
        if 'SW' in w.get('regions', []):
            w['opt_min'], w['opt_max'] = 100, 260
            w['note'] = ('Spring spawners use low-relief rocky bottom averaging about 230 ft, but Gulf surveys find most adults '
                         'shallower, so this range is an estimate between the two; some deep areas have seasonal closures, check current rules.')
    r['status'] = ('Reef fish depths off NE and east-central Florida and in the Keys checked against survey catches (Dec 2026, '
                   'dev/reef-survey-check.mjs), and Gulf depths against coarse camera counts; southeast Florida, winter and all other fish are not validated against catch data')
    have = {x['id'] for x in r['sources']}
    for x in json.load(open(SRC)):
        if x['id'] not in have:
            r['sources'].append(x)
    missing = {i for b in B for i in b[4]} - {x['id'] for x in r['sources']}
    assert not missing, missing
    r['reef_survey_round'] = {'date': '2026-12-22', 'what': 'Reef fish depth bands off NE and east-central Florida and in the Keys '
                              'set from survey catches and tested on later survey years. Applied by tools/reef_survey_2026_12/apply.py.'}
    print('\n'.join(log) or 'no changes')
    if not CHECK:
        with open(HOT, 'w', encoding='utf-8') as f:
            f.write(json.dumps(r, ensure_ascii=False, indent=1) + '\n')


main()
