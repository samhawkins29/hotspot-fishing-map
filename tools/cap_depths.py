#!/usr/bin/env python3
"""Hold tapped depths to NOAA's chart: writes data/bathy/s_*.bin and the "safe" list in index.json. About 40 seconds, 4 GB of memory.

    pip install numpy rasterio shapely
    python3 -I tools/chart/fetch_enc.py RAW            # NOAA's chart data for Florida, 20 to 60 minutes
    python3 tools/cap_depths.py RAW [--holdout]        # after tools/build_bathy.py, which starts index.json over

The app's fine depths are averages over squares about 200 yards wide, so beside a channel or on a reef edge they can say more water
than the chart. The average stays (it is the better guess for fishing). This adds how much to take off so that a tap never says more than
  1. the deep end of NOAA's own depth area, the shallowest one touching the square
  2. any depth number on NOAA's most detailed chart there (the four squares a tap beside it is blended from)
Where the app has no fine depth but the chart does, the half-mile grid is cut the same way. Uncharted water is left alone.

Each s_ tile has the cells of the b_ tile with the same number and the same packing: average minus safe depth in feet (whole numbers
that wrap at 65,536, so "no fine depth" minus the cut works too). --holdout leaves one chart number in five out, reports the error on those
and writes nothing.
"""
import glob, hashlib, json, os, sys

import numpy as np
from scipy.ndimage import maximum_filter

from bathy import Bathy, pack
from chart_caps import NORTH, WEST, read

RAW, HOLDOUT = sys.argv[1], '--holdout' in sys.argv
app = Bathy()
n, DEEP, DEEP_FT = app.i['cells'], app.i['deep'], app.i['deep_ft']
SIZE = (8 * n, 10 * n)

avg = np.full(SIZE, DEEP, 'i4')
for r, c in app.files:
    avg[r * n:(r + 1) * n, c * n:(c + 1) * n] = app.tile(r, c)[1:-1, 1:-1]
h = app.h
row = np.round((h['north'] - (NORTH - (np.arange(SIZE[0]) + .5) / n)) / (h['north'] - h['south']) * (h['height'] - 1)).astype(int)
col = np.round((WEST + (np.arange(SIZE[1]) + .5) / n - h['west']) / (h['east'] - h['west']) * (h['width'] - 1)).astype(int)
base = np.where(avg == DEEP, app.coarse[np.ix_(row, col)], avg)
# a square the half-mile grid calls land can still read its deep neighbor on a tap (a river bank): cut those by the deepest one around
bank = (avg == DEEP) & (base == 0)
base[bank] = maximum_filter(app.coarse, 3)[np.ix_(row, col)][bank]

cap, q, y, x = read(RAW, 2 * n, (2 * SIZE[0], 2 * SIZE[1]))
cap = cap.reshape(SIZE[0], 2, SIZE[1], 2).min((1, 3))
lon, lat, ft = q[:, 0], q[:, 1], q[:, 2]
held = np.arange(len(q)) % 5 == 0 if HOLDOUT else np.zeros(len(q), bool)
whole = lambda v: np.maximum(np.floor(v), 1)  # whole feet, never rounded up
x0, y0 = np.floor((lon - WEST) * n - .5).astype(int), np.floor((NORTH - lat) * n - .5).astype(int)
for dy in (0, 1):
    for dx in (0, 1):
        np.minimum.at(cap, (y0[~held] + dy, x0[~held] + dx), ft[~held].astype('f4'))
safe = np.where(np.isfinite(cap) & (base > 0), np.minimum(base, whole(cap)), avg).astype('i4')
safe[(avg == DEEP) & ((safe > DEEP_FT) | (safe == 0))] = DEEP
del bank


def tapped(grid):
    """What the app reads at the chart's depth numbers (sample() in js/bathy.js): 0 on land, nan where there is no fine depth."""
    tx, ty = (lon - WEST) * n - .5 - x0, (NORTH - lat) * n - .5 - y0
    g = np.stack([grid[y0, x0], grid[y0, x0 + 1], grid[y0 + 1, x0], grid[y0 + 1, x0 + 1]])
    k = np.stack([(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty]) * ((g > 0) & (g != DEEP))
    v = np.maximum(np.round((g * k).sum(0) / np.maximum(k.sum(0), 1e-9)), 1)
    v[g[(ty >= .5) * 2 + (tx >= .5), np.arange(len(tx))] == 0] = 0
    v[(g == DEEP).all(0) if grid is safe else (g == DEEP).any(0)] = np.nan
    return v


def half_mile():
    """What the app reads there from the half-mile grid (depthAt() in js/depth.js): 0 on land."""
    fx = (lon - h['west']) / (h['east'] - h['west']) * (h['width'] - 1)
    fy = (h['north'] - lat) / (h['north'] - h['south']) * (h['height'] - 1)
    a, b = np.floor(fx).astype(int), np.floor(fy).astype(int)
    a1, b1, tx, ty = np.minimum(a + 1, h['width'] - 1), np.minimum(b + 1, h['height'] - 1), fx - a, fy - b
    g = np.stack([app.coarse[b, a], app.coarse[b, a1], app.coarse[b1, a], app.coarse[b1, a1]]).astype('f8')
    v = (g * np.stack([(1 - tx) * (1 - ty), tx * (1 - ty), (1 - tx) * ty, tx * ty])).sum(0)
    return np.where((g == 0).any(0), app.coarse[np.floor(fy + .5).astype(int), np.floor(fx + .5).astype(int)], v)


for name, grid in (('average', avg), ('safe', safe)):
    v = tapped(grid)
    for lo, hi in ((0, 30), (30, 100), (100, 600)):
        m = (v > 0) & (ft >= lo) & (ft < hi) & (held if HOLDOUT else True)
        over = v[m] - ft[m]
        print(f'{name}, {lo}-{hi} ft: {m.sum()} chart depths, says more water at {100 * np.mean(over >= 1):.1f}%, '
              f'by over 3 ft at {100 * np.mean(over > 3):.1f}%, over 10 ft at {100 * np.mean(over > 10):.1f}%')
        if name == 'safe' and not HOLDOUT and (over >= 1).any():
            sys.exit('NOT RIGHT: a tap would say more water than the chart')
if HOLDOUT:
    raise SystemExit
m = np.isnan(tapped(safe)) & (ft < 600)  # no fine depth and no cut: the half-mile grid answers, and nothing holds it to the chart
over = half_mile()[m] - ft[m]
print(f'half-mile grid alone, under 600 ft: {m.sum()} chart depths, over by more than 3 ft at {(over > 3).sum()}')
if (over > 3).sum() > .001 * len(ft):
    sys.exit('NOT RIGHT: the half-mile grid says more water than the chart where no cut holds it')

for old in glob.glob(str(app.dir / 'bathy/s_*.bin')):
    os.remove(old)
cut = np.pad((avg - safe) & 0xffff, 1, mode='edge').astype('<u2')
files, size = [], 0
for r in range(8):
    for c in range(10):
        t = cut[r * n:(r + 1) * n + 2, c * n:(c + 1) * n + 2]
        if t.any():
            blob = pack(t)
            name = f's_{r}_{c}_{hashlib.sha1(blob).hexdigest()[:6]}.bin'  # new depths get a new name, so no tablet keeps an old tile
            (app.dir / 'bathy' / name).write_bytes(blob)
            files.append({'r': r, 'c': c, 'f': name})
            size += len(blob)
app.i['safe'] = files
(app.dir / 'bathy/index.json').write_text(json.dumps(app.i, separators=(',', ':')))
print(f'{len(files)} tiles, {size / 1e6:.1f} MB')
