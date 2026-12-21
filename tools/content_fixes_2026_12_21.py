#!/usr/bin/env python3
"""Small content fixes from the Dec 21 2026 back-check (content-data.md), applied as SETs.

Safe to re-run, and meant to be re-run on top of other people's edits to the same
one-line JSON files instead of hand-merging a conflict:

    python3 -I tools/content_fixes_2026_12_21.py           # apply
    python3 -I tools/content_fixes_2026_12_21.py --check   # exit 1 if anything is not applied yet

What it does:
- data/structures.json: hides two Gulf "obstructions" charted at 90 ft (reported, not confirmed) in about
  1,400 ft of water 53 nm off Pensacola (likely old rig or buoy debris), and two Palm Beach inlet points
  charted at 0 ft that were still drawn. Confidence goes to low with a note saying why.
- data/ramps.json: Philippe Park is listed once (FWC lists it twice under two water body names).
"""
import json
import os
import sys

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

STRUCT_FIXES = {
    'FLS-03860': 'Charted at 90 ft (reported, not confirmed) in about 1,400 ft of water; probably old debris. Hidden.',
    'FLS-03862': 'Charted at 90 ft (reported, not confirmed) in about 1,400 ft of water; probably old debris. Hidden.',
    'FLS-07680': 'Charted at 0 ft at the Boynton/Palm Beach shore (1971 chart); not a fishing spot. Hidden.',
    'FLS-07681': 'Charted at 0 ft (dangerous wreck awash, 1971 chart) 0.2 nm from shore; not a fishing spot. Hidden.',
}


def load(path):
    with open(path, encoding='utf-8') as fh:
        return json.load(fh)


def save(path, data):
    # Same style as the files on main: compact separators, UTF-8 as is, one line.
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(json.dumps(data, separators=(',', ':'), ensure_ascii=False))


def fix_structures(check):
    path = os.path.join(REPO, 'data', 'structures.json')
    d = load(path)
    todo = 0
    for f in d['features']:
        p = f['properties']
        note = STRUCT_FIXES.get(p.get('id'))
        if not note:
            continue
        want = {'hide': 1, 'confidence': 'low', 'review_note': note}
        if any(p.get(k) != v for k, v in want.items()):
            todo += 1
            p.update(want)
    if todo and not check:
        save(path, d)
    return todo


def fix_ramps(check):
    # The file mixes escaped and raw characters, so cut the duplicate record out of the text instead of
    # re-dumping the whole file (keeps the diff to the one record).
    path = os.path.join(REPO, 'data', 'ramps.json')
    with open(path, encoding='utf-8') as fh:
        text = fh.read()
    d = json.loads(text)
    seen, dups = set(), []
    for r in d['ramps']:
        if r['id'] in seen:
            dups.append(r)
        seen.add(r['id'])
    if not dups or check:
        return len(dups)
    dec = json.JSONDecoder()
    start = text.index('"ramps":[') + len('"ramps":[')
    i, count = start, {}
    spans = []
    while text[i] != ']':
        obj, end = dec.raw_decode(text, i)
        count[obj['id']] = count.get(obj['id'], 0) + 1
        if count[obj['id']] > 1:
            spans.append((i - 1 if text[i - 1] == ',' else i, end + (1 if text[i - 1] != ',' and text[end] == ',' else 0)))
        i = end + (1 if text[end] == ',' else 0)
    for a, b in reversed(spans):
        text = text[:a] + text[b:]
    json.loads(text)
    with open(path, 'w', encoding='utf-8') as fh:
        fh.write(text)
    return len(dups)


def main():
    check = '--check' in sys.argv
    n = fix_structures(check) + fix_ramps(check)
    if check:
        print('up to date' if not n else f'{n} fix(es) not applied')
        sys.exit(1 if n else 0)
    print(f'applied {n} fix(es)' if n else 'nothing to do')


if __name__ == '__main__':
    main()
