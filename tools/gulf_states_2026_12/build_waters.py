#!/usr/bin/env python3
"""Whose water is it, Alabama to Texas -> data/gulf-waters.json (read by js/statewaters.js)

  python3 tools/gulf_states_2026_12/build_waters.py --dir DIR

DIR holds:
  fed.json   Gulf Council "Federal Water Boundary" polygon (layer 38): federal water for every fish
  reef.json  Gulf Council "ReefFish_MSA_FMA_Fedwaters" polygon (layer 58): federal water for reef fish (9 nautical miles in every state)
  la9.json   Gulf Council "Louisiana_9nMile_Polygon" (layer 56)
  states-10m.json  npm us-atlas 3 (US Census state outlines, public domain)
Layers: https://portal.gulfcouncil.org/arcgis/rest/services/Hosted/ReefFish_Federal_State_FMA_Boundary/FeatureServer/<n>/query?where=1=1&outSR=4326&f=geojson

Each state gets two shapes: "all" (its water for every fish) and "reef" (its water for reef fish). Bays and sounds go to the state whose
land is nearest, so a line inside a bay is close, not exact: the app treats anything within a mile of a line as both sides.
At sea the states are split where 50 CFR 622.2 splits them ("Off Alabama" and so on).
"""
import argparse
import json
import os
from shapely.geometry import shape, box, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import make_valid, points
import numpy as np

W, S, E, N = -98.6, 25.8, -86.9, 31.0
STEP = 0.01                      # grid for sharing out the bays
FIPS = {'01': 'AL', '28': 'MS', '22': 'LA', '48': 'TX', '12': 'FL'}
AL_FL, MS_AL, LA_MS = -(87 + 31.1 / 60), -(88 + 23.1 / 60), -(89 + 10 / 60)   # 50 CFR 622.2


def topo(path):
    t = json.load(open(path))
    sx, sy = t['transform']['scale']; tx, ty = t['transform']['translate']
    arcs = []
    for a in t['arcs']:
        x = y = 0; out = []
        for dx, dy in a:
            x += dx; y += dy; out.append((x * sx + tx, y * sy + ty))
        arcs.append(out)
    ring = lambda ids: [p for k, i in enumerate(ids) for p in ((arcs[i] if i >= 0 else arcs[~i][::-1])[1 if k else 0:])]
    out = {}
    for g in t['objects']['states']['geometries']:
        if g['id'] in FIPS:
            polys = g['arcs'] if g['type'] == 'MultiPolygon' else [g['arcs']]
            out[FIPS[g['id']]] = make_valid(MultiPolygon([Polygon(ring(p[0]), [ring(h) for h in p[1:]]) for p in polys]))
    return out


def geo(path):
    return make_valid(unary_union([make_valid(shape(f['geometry'])) for f in json.load(open(path))['features']]))


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('--dir', required=True); ap.add_argument('--out', default='data/gulf-waters.json')
    a = ap.parse_args(); p = lambda n: os.path.join(a.dir, n)
    dom = box(W, S, E, N)
    land = {k: v.intersection(dom) for k, v in topo(p('states-10m.json')).items()}
    la9 = geo(p('la9.json'))
    fed = {'all': geo(p('fed.json')), 'reef': geo(p('reef.json'))}
    # nearest state's land for every grid cell within reach of the coast
    pieces, who = [], []
    for k, g in land.items():
        for q in getattr(g, 'geoms', [g]):
            if q.area > 0 and q.geom_type == 'Polygon':
                pieces.append(q); who.append(k)
    tree = STRtree(pieces)
    xs, ys = np.arange(W, E, STEP), np.arange(S, N, STEP)
    gx, gy = np.meshgrid(xs + STEP / 2, ys + STEP / 2)
    near = np.array(who)[tree.nearest(points(gx.ravel(), gy.ravel()))].reshape(gx.shape)
    # at sea, south of the barrier islands, the federal split lines count
    sea = gy < 30.2
    near[sea & (gx > AL_FL)] = 'FL'
    near[sea & (gx <= AL_FL) & (gx > MS_AL)] = 'AL'
    near[sea & (gx <= MS_AL) & (gx > LA_MS) & (near == 'AL')] = 'MS'
    cells = {}
    for k in FIPS.values():
        rows = []
        m = near == k
        for i in range(m.shape[0]):
            j = 0
            while j < m.shape[1]:
                if m[i, j]:
                    j0 = j
                    while j < m.shape[1] and m[i, j]: j += 1
                    rows.append(box(xs[j0], ys[i], xs[j0] + (j - j0) * STEP, ys[i] + STEP))
                else: j += 1
        cells[k] = unary_union(rows).buffer(1e-7)
    # Louisiana's own polygon beats the grid; so does each state's land
    gulf_la = la9.intersection(box(W, S, MS_AL, 30.2))
    cells = {k: (v.union(gulf_la) if k == 'LA' else v.difference(gulf_la)) for k, v in cells.items()}
    for k in cells:
        cells[k] = cells[k].intersection(land[k].buffer(0.35))                                  # not the water past 200 miles
        cells[k] = cells[k].difference(box(-97.16, 24, W + 9, 25.96))                          # Mexico
        cells[k] = cells[k].union(land[k]).difference(unary_union([g for q, g in land.items() if q != k]))
    out = {'about': 'Whose water it is, Alabama to Texas. Built by tools/gulf_states_2026_12/build_waters.py. Not a legal line: within a mile of a line the app counts both sides.',
           'sources': [{'label': 'Gulf Council state and federal reef fish boundary', 'url': 'https://portal.gulfcouncil.org/arcgis/rest/services/Hosted/ReefFish_Federal_State_FMA_Boundary/FeatureServer'},
                       {'label': '50 CFR 622.2 (where each state\'s waters are split)', 'url': 'https://www.law.cornell.edu/cfr/text/50/622.2'},
                       {'label': 'US Census state outlines (us-atlas)', 'url': 'https://github.com/topojson/us-atlas'}],
           'states': {}}
    for k in ('AL', 'MS', 'LA', 'TX'):
        out['states'][k] = {}
        for kind in ('all', 'reef'):
            g = cells[k].difference(fed[kind]).buffer(0.0015).buffer(-0.0015).simplify(0.0012)
            polys = [q for q in getattr(g, 'geoms', [g]) if q.geom_type == 'Polygon' and q.area > 2e-5]
            # rings only: a hole in a state's shape is another state's or a sliver, never federal water worth keeping under 1e-3
            out['states'][k][kind] = [[[[round(x, 4), round(y, 4)] for x, y in r.coords] for r in [q.exterior, *[h for h in q.interiors if Polygon(h).area > 1e-3]]] for q in polys]
            print(k, kind, len(polys), sum(len(r) for q in out['states'][k][kind] for r in q), [round(v, 2) for v in g.bounds])
    json.dump(out, open(a.out, 'w'), separators=(',', ':'))
    print(os.path.getsize(a.out))


if __name__ == '__main__':
    main()
