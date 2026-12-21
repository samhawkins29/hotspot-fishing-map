#!/usr/bin/env python3
"""Import Samuel's Rig Book (github.com/samhawkins29/Rig-Book) into the trip prep rundown.

    python3 -I tools/import_rigbook.py /path/to/Rig-Book

Writes:
  data/rigbook.json        Florida rigs from the Rig Book, each tied to the fish ids in data/hotspot-rules.json
  data/rig-sizing.json     the Rig Book's sourced swivel and crimp-sleeve charts and matching rules (data/sizing.json),
                           used to match swivels and crimps to the line in trip prep size sets (dev/rig-art-check.mjs)
  data/rig-knots.json      the Rig Book's knot guides (data/knots.json): step-by-step drawings and sources, shown as
                           "How to tie" in the tap card of a knot or crimp (js/rig-art.js)
Rig drawings are drawn by js/rig-art.js (tap a part to see what it is and why it's used), not the Rig Book's code.

Safe to re-run whenever the Rig Book changes: the Rig Book is the source of truth for these rigs, this file is a copy.
Rules (see docs/TRIP-PREP.md, "Rig Book rigs"):
  - Only rigs fished in Florida waters (Rig Book regions gulf, south-atlantic, florida-keys) or Samuel's own rigs.
  - Free-text Rig Book targets are matched to our fish ids with TARGETS below; unmatched targets are listed.
  - Size, bag and season limits never come from here: sentences with limit-like text are dropped (and listed).
  - Each part's "why" (and its source link) and notes come along for the tap-a-part card; photos are left out.
"""
import json
import re
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RIG_BOOK_URL = 'https://samhawkins29.github.io/Rig-Book/'

# Rig Book region -> our hot spot regions
FL_REGIONS = {
    'gulf': ['SW', 'BIGBEND', 'PAN'],
    'south-atlantic': ['NE', 'ECF', 'SE', 'KEYS'],
    'florida-keys': ['KEYS', 'SE'],
}
ALL_REGIONS = ['NE', 'ECF', 'SE', 'KEYS', 'SW', 'BIGBEND', 'PAN']

# Rig Book target text (lower case) -> fish ids. Targets not here are not shown (they print as "unmatched").
TARGETS = {
    'wahoo': ['wahoo'],
    'sailfish': ['sailfish'],
    'white marlin': ['white_marlin'],
    'blue marlin': ['blue_marlin'],
    'billfish': ['sailfish', 'white_marlin', 'blue_marlin'],
    'dolphin': ['dolphinfish'],
    'tuna': ['blackfin_tuna', 'yellowfin_tuna'],
    'yellowfin tuna': ['yellowfin_tuna'],
    'blackfin tuna': ['blackfin_tuna'],
    'bluefin tuna': ['bluefin_tuna'],
    'bigeye tuna': ['bigeye_tuna'],
    'king mackerel': ['king_mackerel'],
    'kingfish': ['king_mackerel'],
    'vermilion snapper': ['vermilion_snapper'],
    'triggerfish': ['gray_triggerfish'],
    'gray triggerfish': ['gray_triggerfish'],
    'red snapper': ['red_snapper'],
    'mangrove snapper': ['gray_snapper'],
    'gag grouper': ['gag'],
    'red grouper': ['red_grouper'],
    'scamp': ['scamp'],
    'grouper': ['gag', 'red_grouper', 'scamp', 'black_grouper'],
    'snapper': ['red_snapper', 'gray_snapper'],
    'grunts': ['white_grunt'],
    'sea bass': ['black_sea_bass'],
    'greater amberjack': ['greater_amberjack'],
    'amberjack': ['greater_amberjack'],
    'swordfish': ['swordfish'],
    'golden tilefish': ['golden_tilefish'],
    'blueline tilefish': ['blueline_tilefish'],
    'snowy grouper': ['snowy_grouper'],
    'yellowedge grouper': ['yellowedge_grouper'],
    'queen snapper': ['queen_snapper'],
    'tarpon': ['tarpon'],
    'spotted seatrout': ['spotted_seatrout'],
    'speckled trout': ['spotted_seatrout'],
    'redfish': ['red_drum'],
    'bull redfish': ['red_drum'],
    'red drum': ['red_drum'],
    'sheepshead': ['sheepshead'],
    'snook': ['common_snook'],
    'cobia': ['cobia'],
    'yellowtail snapper': ['yellowtail_snapper'],
    'mutton snapper': ['mutton_snapper'],
    'bonefish': ['bonefish'],
    'permit': ['permit'],
    'bluefish': ['bluefish'],
    'black sea bass': ['black_sea_bass'],
}

# Samuel's own rigs that name no fish in the Rig Book yet. Samuel confirmed 2026-12-20: the Nomad DTX is for wahoo
# and kings; the slow pitch jig is a blanket rig for almost any reef or bottom fish ("anything will hit it, it gets a
# reaction strike"). 'REEF' expands to every reef_bottom fish except SLOW_PITCH_SKIP, plus SLOW_PITCH_ALSO.
SAMUEL_TARGETS = {
    'nomad-dtx-trolling': ['wahoo', 'king_mackerel'],
    'slow-pitch-jig': ['REEF'],
}
SAMUEL_CONFIRMED = {'nomad-dtx-trolling', 'slow-pitch-jig'}
# Not for a slow pitch jig: protected or no-take (goliath), speared (lionfish), rarely on jigs (hogfish, spadefish),
# deep-drop fish past normal slow pitch depth (tilefish, snowy and yellowedge grouper, queen and silk snapper).
SLOW_PITCH_SKIP = {'goliath_grouper', 'lionfish', 'hogfish', 'atlantic_spadefish', 'golden_tilefish', 'blueline_tilefish',
                   'snowy_grouper', 'yellowedge_grouper', 'queen_snapper', 'silk_snapper'}
SLOW_PITCH_ALSO = ['king_mackerel', 'blackfin_tuna', 'cobia', 'banded_rudderfish']

LIMIT = re.compile(r'\b\d+\s*(?:-|to)?\s*\d*\s*(?:inch|inches|in\.)\s*(?:fork|total|minimum)|\bbag limit\b|\bper person\b'
                   r'|\bper vessel\b|\bper boat\b|\bslot\b|\bclosed season\b|\bopen season\b', re.I)
dropped = []
# Sites the project never copies from (CLAUDE.md rule 1). Their links are dropped from rig sources on import.
BLOCKED_SOURCES = re.compile(r'fishtrack\.com|navionics|garmin\.com|activecaptain|divespots\.com', re.I)


def clean(text, where):
    """Drop sentences that read like a size, bag or season limit (those come only from data/fish-rules.json)."""
    if not text:
        return text
    keep = []
    for s in re.split(r'(?<=[.!?])\s+', str(text)):
        if LIMIT.search(s):
            dropped.append(f'{where}: {s[:100]}')
        else:
            keep.append(s)
    return ' '.join(keep).strip()


def part(p, where):
    out = {'type': p.get('type'), 'label': clean(p.get('label') or '', where)}
    for k in ('size', 'length'):
        if p.get(k) is not None and p.get(k) != '':
            out[k] = clean(p[k], where)
        elif p.get(k) is None:
            out[k] = None  # "not set" in the Rig Book
    if p.get('count'):
        out['count'] = p['count']
    for k in ('why', 'notes'):
        if p.get(k):
            out[k] = clean(p[k], where)
    if p.get('whySource') and not BLOCKED_SOURCES.search(p['whySource']):
        out['whySource'] = p['whySource']
    if p.get('sizeFrom') == 'chart':
        out['sizeFrom'] = 'chart'
    if p.get('branch'):
        b = p['branch']
        out['branch'] = {'parts': [part(x, where) for x in b.get('parts') or []],
                         'connections': [conn(x, where) for x in b.get('connections') or []]}
    return out


def conn(c, where):
    out = {'type': c.get('type'), 'name': clean(c.get('name'), where) if c.get('name') else None}
    if c.get('notes'):
        out['notes'] = clean(c['notes'], where)
    if c.get('size'):
        out['size'] = clean(c['size'], where)
        if c.get('sizeFrom') == 'chart':
            out['sizeFrom'] = 'chart'
    return out


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    src = Path(sys.argv[1])
    book = json.loads((src / 'data/rigs.json').read_text())
    rules = json.loads((ROOT / 'data/hotspot-rules.json').read_text())
    fish_ids = {s['id'] for s in rules['species']}
    try:
        commit = subprocess.run(['git', '-C', str(src), 'rev-parse', '--short', 'HEAD'], capture_output=True, text=True).stdout.strip()
    except OSError:
        commit = ''

    rigs, unmatched, skipped = [], {}, []
    for r in book['rigs']:
        regions = r.get('regions') or []
        mine = r.get('origin') == 'samuel'
        fl = sorted({x for g in regions for x in FL_REGIONS.get(g, [])})
        if not fl and not mine:
            skipped.append(r['id'])
            continue
        if mine and not regions:
            fl = ALL_REGIONS
        species = []
        for t in r.get('targets') or []:
            ids = TARGETS.get(t.strip().lower())
            if ids:
                species += ids
            else:
                unmatched.setdefault(t, []).append(r['id'])
        if not species and r['id'] in SAMUEL_TARGETS:
            species = []
            for t in SAMUEL_TARGETS[r['id']]:
                if t == 'REEF':
                    species += [s['id'] for s in rules['species'] if s['group'] == 'reef_bottom' and s['id'] not in SLOW_PITCH_SKIP]
                    species += SLOW_PITCH_ALSO
                else:
                    species.append(t)
        species = [s for s in dict.fromkeys(species) if s in fish_ids]
        if not species:
            skipped.append(r['id'] + ' (no Florida fish)')
            continue
        w = r['id']
        rigs.append({
            'id': r['id'], 'name': r['name'], 'category': r.get('category'), 'origin': r.get('origin'),
            'tier': r.get('tier'), 'species': species, 'regions': fl, 'book_regions': regions,
            'guessed_fish': r['id'] in SAMUEL_TARGETS and r['id'] not in SAMUEL_CONFIRMED and not r.get('targets'),
            'summary': clean(r.get('summary'), w), 'captain': r.get('captain'), 'boat': r.get('boat'),
            'notes': clean(r.get('notes'), w + '.notes'),
            'parts': [part(p, w) for p in r.get('parts') or []],
            'connections': [conn(c, w) for c in r.get('connections') or []],
            'differ': [clean(c.get('issue'), w + '.checks') for c in r.get('checks') or [] if c.get('issue')],
            'sources': [{'title': s.get('title'), 'url': s.get('url')} for s in r.get('sources') or []
                        if s.get('title') and not BLOCKED_SOURCES.search(s.get('url') or '')],
            'verified': clean(r.get('verified'), w + '.verified'),
        })
        for s in r.get('sources') or []:
            if BLOCKED_SOURCES.search(s.get('url') or ''):
                dropped.append(f'{w}: blocked source {s.get("url")}')
        if len(rigs[-1]['parts']) - 1 != len(rigs[-1]['connections']):
            sys.exit(f'{w}: connections must be one fewer than parts')
        # Sizes people run: each Rig Book size is one source's matched set, written as changes by index. Expand
        # each into a whole rig (parts + connections) for the drawing's size drop-down; the rig as written in the
        # Rig Book comes first as "Full range".
        if r.get('sizes'):
            sets = [{'id': 'all', 'label': 'Full range (all sources)',
                     'for': 'Every source\'s range, as written in the Rig Book.',
                     'parts': rigs[-1]['parts'], 'connections': rigs[-1]['connections']}]
            for sz in r['sizes']:
                ps = [dict(x) for x in r.get('parts') or []]
                cs = [dict(x) for x in r.get('connections') or []]
                for k, o in (sz.get('parts') or {}).items():
                    i, _, j = k.partition('b')   # "4" = part 4, "4b0" = first part of part 4's branch
                    i = int(i)
                    if i >= len(ps):
                        sys.exit(f'{w} size {sz["id"]}: no part {i}')
                    if j:
                        br = json.loads(json.dumps(ps[i].get('branch') or {}))
                        if int(j) >= len(br.get('parts') or []):
                            sys.exit(f'{w} size {sz["id"]}: no branch part {k}')
                        br['parts'][int(j)].update(o)
                        ps[i]['branch'] = br
                    else:
                        ps[i].update(o)
                for k, o in (sz.get('connections') or {}).items():
                    i = int(k)
                    if i >= len(cs):
                        sys.exit(f'{w} size {sz["id"]}: no connection {i}')
                    cs[i].update(o)
                sets.append({'id': sz['id'], 'label': clean(sz['label'], w + '.sizes'), 'for': clean(sz.get('for'), w + '.sizes'),
                             'parts': [part(x, w) for x in ps], 'connections': [conn(x, w) for x in cs]})
            rigs[-1]['sizes'] = sets

    out = {
        'version': 1,
        'source': {'title': 'Rig Book', 'repo': 'https://github.com/samhawkins29/Rig-Book', 'app': RIG_BOOK_URL,
                   'commit': commit, 'owner': 'Samuel (owner-curated)'},
        'note': 'Copied from the Rig Book by tools/import_rigbook.py. Edit rigs in the Rig Book, then re-run the import.',
        'rigs': rigs,
    }
    (ROOT / 'data/rigbook.json').write_text(json.dumps(out, indent=1, ensure_ascii=False) + '\n')

    # Swivel and crimp-sleeve charts (sourced in the Rig Book) for matching hardware to line in trip prep size sets
    sizing = json.loads((src / 'data/sizing.json').read_text())
    (ROOT / 'data/rig-sizing.json').write_text(json.dumps({
        'version': 1, 'source': out['source'],
        'note': 'Copied from the Rig Book (data/sizing.json) by tools/import_rigbook.py. Pick hardware by lb rating, not size number.',
        'swivels': sizing.get('swivels', []), 'crimps': sizing.get('crimps', []), 'rules': sizing.get('rules', []),
    }, indent=1, ensure_ascii=False) + '\n')

    # Knot guides: each knot has steps (a sentence + drawing pieces in a 200 x 200 box) and source links
    kb = json.loads((src / 'data/knots.json').read_text())
    keep = ('id', 'name', 'aka', 'kind', 'use', 'match', 'note', 'sources', 'steps')
    knots = []
    for k in kb.get('knots', []):
        if not k.get('steps') or not k.get('sources'):
            sys.exit(f'knot {k.get("id")}: needs steps and sources')
        k2 = {key: k[key] for key in keep if key in k}
        for key in ('use', 'note'):
            if key in k2:
                k2[key] = clean(k2[key], 'knot ' + k['id'])
        k2['steps'] = [{'text': clean(st.get('text'), f'knot {k["id"]} step'), 'art': st.get('art') or []} for st in k['steps']]
        knots.append(k2)
    (ROOT / 'data/rig-knots.json').write_text(json.dumps({
        'version': 1, 'source': out['source'],
        'note': 'Copied from the Rig Book (data/knots.json) by tools/import_rigbook.py. Drawings: 200 x 200 box, rod end at top; '
                'colors a = main line, b = tag end or leader, w = wire.',
        'kinds': kb.get('kinds', []), 'knots': knots,
    }, indent=1, ensure_ascii=False) + '\n')
    print(f'{len(knots)} knot guides imported')

    print(f'{len(rigs)} Florida rigs imported (Rig Book {commit}), {len(skipped)} skipped')
    print('skipped:', ', '.join(skipped))
    if unmatched:
        print('unmatched targets:', '; '.join(f'{k} ({", ".join(v)})' for k, v in unmatched.items()))
    if dropped:
        print('dropped limit-like text:')
        for d in dropped:
            print('  ', d)
    cover = sorted({s for r in rigs for s in r['species']})
    print(f'{len(cover)} fish get a Rig Book rig: {", ".join(cover)}')


if __name__ == '__main__':
    main()
