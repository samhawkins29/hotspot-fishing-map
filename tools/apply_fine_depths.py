#!/usr/bin/env python3
"""Put the finer depths on every reef and wreck. Run after tools/build_bathy.py; safe to run again.

    python3 tools/apply_fine_depths.py

- data/structures.json: depth_est_ft (bottom depth) everywhere, and depth_ft where nobody measured one.
- data/reef-fill.json: the depth of each mapped reef point.
Depths someone measured or reported (FWC, survey crews, chart soundings, buoys) are never changed.
"""
import json, statistics

from bathy import DATA, Bathy

SOURCE = 'estimated from NOAA depth surveys (~200 yd)'
OLD = ('estimated from SRTM15+', 'estimated from the app depth grid', 'estimated from NOAA depth surveys')
grid = Bathy()

path = DATA / 'structures.json'
raw = path.read_text()
fc = json.loads(raw)
moved, reported = [], []
for f in fc['features']:
    p = f['properties']
    d = grid.depth(*f['geometry']['coordinates'][:2])
    if not d:
        continue
    if p.get('depth_source') == 'FWC reported' and p.get('depth_ft'):
        reported.append((abs(d - p['depth_ft']), abs((p.get('depth_est_ft') or d) - p['depth_ft'])))
    if p.get('depth_est_ft'):
        moved.append(abs(d - p['depth_est_ft']))
    p['depth_est_ft'] = d
    if (p.get('depth_source') or '').startswith(OLD):
        p['depth_ft'], p['depth_source'] = d, SOURCE
path.write_text(json.dumps(fc, ensure_ascii=False, separators=(',', ':')) + ('\n' if raw.endswith('\n') else ''))
new, old = zip(*reported)
print(f'{len(moved)} structures; median change {statistics.median(moved)} ft')
print(f'{len(new)} reefs with a depth reported to FWC: off by {statistics.median(new)} ft (median), was {statistics.median(old)} ft; '
      f'within 10 ft {sum(v <= 10 for v in new) / len(new):.0%}, was {sum(v <= 10 for v in old) / len(old):.0%}')

path = DATA / 'reef-fill.json'
raw = path.read_text()
fill = json.loads(raw)
for q in fill['points']:
    q[3] = grid.depth(q[0], q[1]) or q[3]
path.write_text(json.dumps(fill, separators=(',', ':')) + ('\n' if raw.endswith('\n') else ''))
print(len(fill['points']), 'mapped reef points')
