"""Build "The drive" files: data/road-stops.json, data/drive-net.json and data/drive-net.bin. Rules, licenses, limits: docs/ROAD-STOPS.md

  pip install -r tools/road_stops/requirements.txt
  python3 -I tools/road_stops/build.py                newest Overture release, about 15 minutes, 1 GB read, nothing kept
  python3 -I tools/road_stops/build.py --if-new       does nothing when we already have the newest release
  python3 -I tools/road_stops/build.py --cache DIR    keeps the big downloads in DIR, for trying things out

Nothing is written when the result looks wrong (check() below): a known drive off by more than 4%, a town or ramp lost, a kind of stop down by
more than a fifth. The report says why, and the old files stay.
"""
import argparse
import json
import os
import pickle
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import numpy as np  # noqa: E402
import pyarrow.parquet as pq  # noqa: E402
from scipy.sparse import csr_matrix  # noqa: E402
from scipy.sparse.csgraph import dijkstra  # noqa: E402
from scipy.spatial import cKDTree  # noqa: E402

import overture  # noqa: E402
import roadnet  # noqa: E402
import stops as stoplist  # noqa: E402

DATA = os.path.join(HERE, '..', '..', 'data')
FAR_MI = 1.0         # a ramp farther than this from any road we have: no drive shown
MAX_OFF = {'truck': 12, 'big': 6, 'ice': 12, 'icestore': 8, 'wash': 15, 'trailer': 20, 'marine': 15, 'tire': 6, 'tackle': 12}  # minutes from a kept road
KNOWN = [('Jacksonville', 'Destin', 322), ('Jacksonville', 'Miami', 345), ('Jacksonville', 'Key West', 503), ('Jacksonville', 'Tampa', 201), ('Jacksonville', 'Pensacola', 358)]


def load(name):
    with open(os.path.join(DATA, name), encoding='utf8') as f:
        return json.load(f)


def cached(d, name, make):
    p = d and os.path.join(d, name)
    if p and os.path.exists(p):
        return pickle.load(open(p, 'rb'))
    v = make()
    if p:
        pickle.dump(v, open(p, 'wb'))
    return v


def places():
    """Towns people come from, and every ramp and marina: [(name, lon, lat)]"""
    towns = [(f['properties']['n'], *f['geometry']['coordinates']) for f in load('land.json')['features'] if f['geometry']['type'] == 'Point' and f['properties'].get('c') != 2]
    ends = [(x['id'], x['lon'], x['lat']) for x in load('ramps.json')['ramps'] + load('launches.json')['marinas']]
    return towns, ends


def check(new, old, miles, lost):
    """-> list of reasons not to use this build"""
    bad = []
    for a, b, want in KNOWN:
        got = miles.get((a, b))
        if (got is None or abs(got - want) > want * 0.04):
            bad.append(f'{a} to {b} is {got and round(got)} miles, should be about {want}')
    if lost > 45:
        bad.append(f'{lost} ramps and marinas have no road near them (was 33 in December 2026)')
    if old:
        for k in set(old['counts']) | set(new['counts']):
            a, b = old['counts'].get(k, 0), new['counts'].get(k, 0)
            if b < a * 0.8 - 2:
                bad.append(f'{k}: {b} stops, was {a}')
    return bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--if-new', action='store_true')
    ap.add_argument('--cache')
    ap.add_argument('--report')
    a = ap.parse_args()
    notes = json.load(open(os.path.join(HERE, 'notes.json'), encoding='utf8'))
    old = load('road-stops.json') if os.path.exists(os.path.join(DATA, 'road-stops.json')) else None
    release = overture.latest_release()
    if a.if_new and old and old['release'] == release:
        print('already have', release)
        return
    if a.cache:
        os.makedirs(a.cache, exist_ok=True)
    towns, ends = places()
    towns += [tuple(x) for x in notes['gateways']]
    print('release', release, len(towns), 'towns', len(ends), 'ramps and marinas', flush=True)
    found = cached(a.cache, 'stops.pkl', lambda: stoplist.read(release, notes))
    found = [{**s, **{k: v for k, v in notes['correct'].get(s['id'], {}).items() if k != 'why'}} for s in found if s['id'] not in notes['leave_out']]
    g = cached(a.cache, 'graph.pkl', lambda: roadnet.graph(roadnet.read_roads(release, [(x, y) for _, x, y in ends])))
    ts, _ = roadnet.snap(g, [t[1:] for t in towns])
    es, ed = roadnet.snap(g, [e[1:] for e in ends])
    print('roads', len(g['pos']), 'corners', flush=True)
    used = cached(a.cache, 'used.pkl', lambda: roadnet.prune(g, ts, es[ed <= FAR_MI]))
    print('kept road pieces', len(used), flush=True)

    # the Turnpike plazas sit between the lanes: join each to the road going by on either side
    on = np.array(sorted({x for e in used for x in e}))
    kd = cKDTree(g['pos'][on] * [roadnet.COS, 1])
    plaza = []
    for name, mp, lat, lon in notes['plazas']:
        near = [int(on[i]) for i in kd.query_ball_point([lon * roadnet.COS, lat], 0.45 / 69)]
        tpk = [n for n in near if any('Tpke' in g['roads'][g['seg'][k]][2] or 'Turnpike' in g['roads'][g['seg'][k]][2] or 'SR-91' in g['roads'][g['seg'][k]][2] or 'SR-821' in g['roads'][g['seg'][k]][2] for k in np.where(g['u'] == n)[0])]
        if not tpk:
            print('plaza not joined', name)
        plaza.append(sorted(set(tpk), key=lambda n: np.hypot(*((g['pos'][n] - [lon, lat]) * [roadnet.COS, 1])))[:6])
    edges = roadnet.contract(g, used, [*ts, *es, *(n for p in plaza for n in p)])
    head = {'version': 1, 'release': release, 'source': 'Roads: © OpenStreetMap contributors and Overture Maps Foundation, ODbL. Made smaller by tools/road_stops.'}
    tmp = os.path.join(a.cache or DATA, 'drive-net.new')
    at = roadnet.write(tmp, g, edges, head)
    print('net', len(at), 'points', len(edges), 'pieces', os.path.getsize(tmp + '.bin'), 'bytes', flush=True)

    # each stop: how far it is off the kept roads, there and back, by real roads
    sn, sd = roadnet.snap(g, [(s['lon'], s['lat']) for s in found])
    pull = set(map(int, g['ok']))
    ways = roadnet.reach(g, [n for n in at if n in pull], [int(n) for n in sn])
    kinds, chains, rows = list(MAX_OFF), sorted({s['chain'] for s in found} | {'Turnpike plaza'}), []
    r2 = lambda v: round(float(v), 2)
    for s, w, d in zip(found, ways, sd):
        i, mi, m, o, mo, mm = w
        if d > 0.7 or m + mm > 2 * MAX_OFF[s['kind']] or not (31.4 > s['lat'] > 24.4):
            continue
        d *= 1.2
        rows.append([kinds.index(s['kind']), chains.index(s['chain']), s['name'], s['lat'], s['lon'], s['addr'], s['city'], s['tel'], 1 if s['own'] else 0, [at[i], r2(mi + d), r2(m + d * 2.4), at[o], r2(mo + d), r2(mm + d * 2.4)]])
    for (name, mp, lat, lon), ns in zip(notes['plazas'], plaza):
        if ns:
            rows.append([0, chains.index('Turnpike plaza'), f'{name} service plaza', lat, lon, f"Florida's Turnpike, mile {mp}", '', '', 0, [v for n in ns if n in at for v in (at[n], 0.2, 0.6, at[n], 0.2, 0.6)]])
    rows.sort(key=lambda r: (r[0], r[3], r[4], r[2]))
    counts = {k: sum(1 for r in rows if r[0] == i) for i, k in enumerate(kinds)}
    out = {'version': 1, 'release': release, 'checked': notes['checked'],
           'source': 'Places: Overture Maps Foundation, overturemaps.org (Meta, Microsoft, AllThePlaces and others), CDLA Permissive 2.0. Foursquare Open Source Places: Copyright 2024 Foursquare Labs, Inc. All rights reserved. Apache 2.0.',
           'counts': counts, 'kinds': kinds, 'chains': chains, 'facts': notes['chains'], 'sources': notes['sources'],
           'cols': ['kind', 'chain', 'name', 'lat', 'lon', 'addr', 'city', 'tel', 'own', 'way'],
           'towns': [[n, round(y, 4), round(x, 4), at[int(k)]] for (n, x, y), k in zip(towns, ts) if int(k) in at],
           'ends': {e[0]: [at[int(k)], round(float(d), 2)] for e, k, d in zip(ends, es, ed) if d <= FAR_MI and int(k) in at}, 'stops': rows}
    # drives we know the length of
    ix = {t[0]: int(k) for t, k in zip(towns, ts)}
    n = len(at)
    M = csr_matrix(([e[3] for e in edges], ([at[e[0]] for e in edges], [at[e[1]] for e in edges])), shape=(n, n))
    MI = {(at[e[0]], at[e[1]]): e[2] for e in edges}
    miles = {}
    for x, y, _ in KNOWN:
        if x in ix and y in ix:
            _, p = dijkstra(M, indices=at[ix[x]], return_predecessors=True)
            w, tot = at[ix[y]], 0
            while p[w] >= 0:
                tot += MI[(p[w], w)]
                w = p[w]
            miles[(x, y)] = float(tot)
    print(miles, counts)
    bad = check(out, old, miles, int((ed > FAR_MI).sum()))
    if a.report:
        with open(a.report, 'w', encoding='utf8') as f:
            f.write(f'Gas, ice and washdown stops, map release {release}\n\n' + ('**Not used, the old list stays.** Reasons:\n' + ''.join(f'- {b}\n' for b in bad) if bad else 'Updated.\n') + '\n' + ''.join(f'- {k}: {v} (was {(old or {"counts": {}})["counts"].get(k, 0)})\n' for k, v in counts.items()))
    if bad:
        for f in ('.bin', '.json'):
            os.remove(tmp + f)
        raise SystemExit('not used: ' + '; '.join(bad))
    for f in ('.bin', '.json'):
        os.replace(tmp + f, os.path.join(DATA, 'drive-net' + f))
    with open(os.path.join(DATA, 'road-stops.json'), 'w', encoding='utf8') as f:
        json.dump(out, f, ensure_ascii=False, separators=(',', ':'))


if __name__ == '__main__':
    main()
