#!/usr/bin/env python3
"""Charted wrecks, rocks and obstructions with the least depth over them, for the tapped card: data/charted-dangers.json. About 20 seconds.

    python3 -I tools/chart/fetch_enc.py RAW            # NOAA's chart data for Florida, 20 to 60 minutes
    python3 tools/build_dangers.py RAW

The depths in the app are of the bottom. A wreck or rock can stand far higher, and the chart gives its own least depth for it.
A mark counts only where no more detailed chart covers the spot. Fish havens count when NOAA gives a
least depth: that is a minimum for the whole area, so the card words it that way.

Each mark: [lon, lat, kind, ft] with kind 0 wreck, 1 obstruction, 2 rock, 3 fish haven. ft is the least depth at low tide in whole feet, as NOAA prints it;
0 = at the surface or dries; null = NOAA gives no depth. Marks drawn as an area carry a fifth value, the outline as [lon, lat] pairs.
"""
import json, math, os, sys

from shapely import STRtree, make_valid
from shapely.geometry import shape

from chart_caps import BANDS, M_TO_FT, layer

RAW = sys.argv[1]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data/charted-dangers.json')
KINDS = {'Wreck': 0, 'Obstruction': 1, 'Underwater_Awash_Rock': 2}
WEST, EAST, SOUTH, NORTH = -88.5, -78.5, 23.5, 31.5
AWASH = {1, 2, 4, 5}  # WATLEV: partly out, always dry, covers and uncovers, awash


def least(p):
    if p.get('VALSOU') is not None:
        return max(0, math.floor(float(p['VALSOU']) * M_TO_FT + .1))  # the chart data cuts feet to 0.1 m: 0.6 m is the 2 ft NOAA prints
    return 0 if str(p.get('WATLEV') or '').isdigit() and int(p['WATLEV']) in AWASH else None


areas = [[make_valid(shape(x['geometry'])) for x in layer(RAW, b, 'Coverage_area') if x['properties'].get('CATCOV') == 'coverage available'] for b in BANDS]
out, seen = [], set()
for i, b in enumerate(BANDS):
    finer = [g for a in areas[i + 1:] for g in a]
    tree = STRtree(finer) if finer else None
    for name, kind in KINDS.items():
        for part in ('point', 'area'):
            for x in layer(RAW, b, f'{name}_{part}'):
                p = x['properties']
                haven = 'fish haven' in str(p.get('CATOBS') or '').lower()
                if haven and p.get('VALSOU') is None:
                    continue  # an old reef or rock pile with no figure: the reef layers show it
                g = shape(x['geometry'])
                c = g if part == 'point' else make_valid(g).representative_point()
                if c.geom_type == 'MultiPoint':
                    c = c.geoms[0]
                if not (WEST <= c.x <= EAST and SOUTH <= c.y <= NORTH) or (tree and len(tree.query(c, predicate='within'))):
                    continue
                row = [round(c.x, 5), round(c.y, 5), 3 if haven else kind, least(p)]
                if tuple(row) in seen:
                    continue
                seen.add(tuple(row))
                if part == 'area':
                    big = max(getattr(g, 'geoms', [g]), key=lambda q: q.area)
                    row.append([[round(u, 5), round(v, 5)] for u, v in big.exterior.simplify(.0001).coords])
                out.append(row)
out.sort(key=lambda r: (r[1], r[0]))
with open(OUT, 'w') as f:
    json.dump({'source': 'NOAA nautical charts (ENC)', 'marks': out}, f, separators=(',', ':'))
print(f'{len(out)} marks, {sum(r[3] is not None for r in out)} with a depth, {sum(len(r) > 4 for r in out)} areas, {os.path.getsize(OUT) / 1e3:.0f} kB')
