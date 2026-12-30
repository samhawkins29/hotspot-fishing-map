#!/usr/bin/env python3
"""data/gulf-launches.json: the ramps and marinas "Leaving from" offers from Alabama to Texas, and NOAA's warning for each pass.

    python3 -I tools/gulf_ramps_2026_12/build_app.py [--check]      from passes.json and launches.json in this folder

The passes themselves are in js/inlets.js (GULF_INLETS), with the ids below (the live bait guide uses the same ones).
"""
import json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', '..', 'data', 'gulf-launches.json')
IDS = {'mobile': 'mobilebay', 'hornisland': 'pascagoula', 'dogkeys': 'biloxi', 'shipisland': 'gulfport', 'tiger': 'venice_la', 'barataria': 'grandisle', 'bellepass': 'fourchon',
       'catisland': 'cocodrie', 'matagorda': 'portoconnor', 'aransas': 'portaransas'}
SMALL = {'of', 'the', 'and', 'at', 'on', 'in', 'to'}
KEEP = {'ICW', 'CR', 'II', 'RV', 'LA', 'I-10', 'LUMCON', 'WMA', 'US', 'FM'}


def title(s):
    if not s or not s.isupper(): return s
    w = [x if x in KEEP or re.search(r'\d', x) else x.lower() if i and x.lower() in SMALL else re.sub(r"[A-Z]+", lambda m: m[0].capitalize(), x) for i, x in enumerate(s.split())]
    return re.sub(r"'S\b", "'s", ' '.join(w))


def main():
    load = lambda f: json.load(open(os.path.join(HERE, f)))
    passes = load('passes.json')['passes']
    ok = {p['id'] for p in passes if p['use']}
    out = {'ramps': [], 'marinas': []}
    n = {}
    for x in load('launches.json')['places']:
        way = [[IDS.get(i, i), nm] for i, nm in x['out'] if i in ok]
        if not way or x.get('closed'): continue
        k = f"{x['state']}-{x['kind'][0]}{n.setdefault((x['state'], x['kind']), 0) + 1:03d}"
        n[x['state'], x['kind']] += 1
        city = re.sub(r', [A-Z]{2}( \d{5})?$', '', title((x.get('city') or '').strip()))
        water = title(x.get('water') or '')
        name = title(x.get('name') or '') or f'Ramp on {water}'
        facts = []
        if x.get('ramps'): facts.append(f"{x['ramps']} lane{'s' if x['ramps'] > 1 else ''}")
        spots = x.get('trailers') if 'trailers' in x else None
        if spots: facts.append(f'{spots} trailer spots')
        elif x.get('parking'): facts.append(f"{x['parking']} parking spots")
        if x.get('fee') is True or x.get('fee_usd'): facts.append(f"fee ${x['fee_usd']}" if x.get('fee_usd') else 'fee')
        elif x.get('fee') is False: facts.append('free')
        if x.get('lights'): facts.append('lights')
        row = {'id': k, 'state': x['state'], 'name': name, 'lat': x['lat'], 'lon': x['lon'], 'city': city, 'county': x.get('county') or '', 'water': water, 'src': x['src'], 'facts': ', '.join(facts), 'out': way}
        out[x['kind'] + 's'].append({a: b for a, b in row.items() if b != ''})
    data = {'version': 1, 'built': '2026-12-29', 'about': 'Built by tools/gulf_ramps_2026_12/build_app.py. Do not edit by hand.', 'sources': {
        'adcnr': ['Alabama Department of Conservation and Natural Resources', 2023], 'tpwd': ['Texas Parks and Wildlife', 2025],
        'noaa_register': ["NOAA's register of public fishing sites", 2026], 'noaa_rec': ['an older NOAA list', None]},
        'caution': {IDS.get(p['id'], p['id']): f"NOAA's Coast Pilot: {p['note']}" for p in passes if p['use'] and p.get('note')}, **out}
    text = json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('},{"id"', '},\n{"id"') + '\n'
    if '--check' in sys.argv:
        same = open(OUT, encoding='utf-8').read() == text
        print('up to date' if same else 'data/gulf-launches.json is out of date'); sys.exit(not same)
    open(OUT, 'w', encoding='utf-8').write(text)
    print({k: len(v) for k, v in out.items()}, n, len(text))


if __name__ == '__main__':
    main()
