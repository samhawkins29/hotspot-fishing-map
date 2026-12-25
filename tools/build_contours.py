#!/usr/bin/env python3
"""Draw the app's depth lines (data/contours.json) so they never claim more water than NOAA's chart. About a minute, 6 GB of memory.

    pip install numpy scipy contourpy shapely rasterio
    python3 -I tools/chart/fetch_enc.py RAW            # NOAA's chart data for Florida, 20 to 60 minutes
    python3 tools/build_contours.py RAW                # after tools/build_bathy.py, when that ran too

Out to 600 ft the lines start from the app's fine depths (data/bathy, squares about 200 yards wide), redrawn at half that size.
Averaging over a square rounds off channel edges and shoals, so on its own a 30 ft line can run through 22 ft water. Two caps put
that right, always toward the shallow side:
  1. the deep end of NOAA's own depth area at that spot, from the most detailed chart there
  2. every depth number on that chart, for the squares around it
The chart is never used to make water deeper than the survey says. The 1000 and 1500 ft lines come from the half-mile grid, uncapped.

dev/contours-soundings.json gets chart depths near the inlets that were left out of step 2, for dev/contours-check.mjs.
"""
import json, os, re, sys

import contourpy
import numpy as np
from rasterio.features import rasterize
from rasterio.transform import from_origin
from scipy.ndimage import gaussian_filter, zoom
from shapely import make_valid
from shapely.geometry import LineString, shape

from bathy import Bathy

RAW = sys.argv[1]
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
M_TO_FT = 3.28084
WEST, NORTH = -88.5, 31.5
LEVELS_FT = [100, 200, 600]                    # always drawn, labeled
EXTRA_FT = [30, 60, 150, 300, 400]             # thin lines, zoomed in
FAR_FT = [1000, 1500]                          # from the half-mile grid
BANDS = ['general', 'coastal', 'approach', 'harbour']  # the more detailed chart wins
UNDER = 0.5                                    # ft: a spot at the deep end of its depth area stays on the shallow side of that line
ROUND = 1.5                                    # squares: how much the corners the caps leave are rounded off
SPLIT = 2                                      # 6 arc-second squares cut into 3 arc-second ones
MIN_DEG, MIN_DEG_EXTRA = .05, .02              # shortest line kept: about 3 miles, thin ones about 1.2


def layer(band, name):
    try:
        with open(os.path.join(RAW, f'{band}__{name}.geojson')) as f:
            return [x for x in json.load(f)['features'] if x['geometry']]
    except FileNotFoundError:
        return []  # NOAA has no such layer at this scale


def smooth(grid, sigma):
    v = (grid > 0).astype('f4')
    return np.where(v > 0, gaussian_filter(grid * v, sigma) / np.maximum(gaussian_filter(v, sigma), 1e-6), 0).astype('f4')


def lines(grid, x, y, levels, tolerance, shortest):
    gen = contourpy.contour_generator(x, y, np.ma.masked_where(grid <= 0, grid), line_type='Separate')
    for lv in levels:
        for seg in gen.lines(lv):  # shallower water is always on the left of the line: dev/contours-check.mjs counts on it
            ln = LineString(seg)
            if len(seg) >= 4 and ln.length >= shortest(lv):
                yield {'type': 'Feature', 'properties': {'depth_ft': lv, **({'minor': 1} if lv in EXTRA_FT else {})},
                       'geometry': {'type': 'LineString', 'coordinates': [[round(u, 4), round(q, 4)] for u, q in ln.simplify(tolerance).coords]}}


# ---- the app's depths, half-mile grid where there are no fine ones ----
app = Bathy()
n = app.i['cells']
depth = np.full((8 * n, 10 * n), app.i['deep'], 'f4')
for r, c in app.files:
    depth[r * n:(r + 1) * n, c * n:(c + 1) * n] = app.tile(r, c)[1:-1, 1:-1]
h = app.h
lat, lon = NORTH - (np.arange(8 * n) + .5) / n, WEST + (np.arange(10 * n) + .5) / n
row = np.round((h['north'] - lat) / (h['north'] - h['south']) * (h['height'] - 1)).astype(int)
col = np.round((lon - h['west']) / (h['east'] - h['west']) * (h['width'] - 1)).astype(int)
depth = np.where(depth == app.i['deep'], app.coarse[np.ix_(row, col)], depth).astype('f4')
water = (depth > 0).astype('f4')
bigger = lambda g: zoom(g, SPLIT, order=1, grid_mode=True, mode='nearest')
share = bigger(water)
depth = np.where(share >= .5, bigger(smooth(depth, 1) * water) / np.maximum(share, 1e-6), 0).astype('f4')
del share, water
n *= SPLIT

# ---- cap 1: the deep end of NOAA's depth areas, most detailed chart last ----
where = dict(out_shape=depth.shape, transform=from_origin(WEST, NORTH, 1 / n, 1 / n))
band = np.zeros(depth.shape, 'u1')
points = []
for s, name in enumerate(BANDS, 1):
    covered = rasterize([(shape(x['geometry']), 1) for x in layer(name, 'Coverage_area') if x['properties'].get('CATCOV') == 'coverage available'],
                        dtype='uint8', **where).astype(bool)
    ends = []
    for x in layer(name, 'Depth_Area') + layer(name, 'Dredged_Area'):
        p = x['properties']
        if p.get('DRVAL1') is not None:
            ends.append((make_valid(shape(x['geometry'])), float(p['DRVAL1'] if p.get('DRVAL2') is None else p['DRVAL2']) * M_TO_FT))
    deep_end = rasterize(sorted(ends, key=lambda t: -t[1]), fill=np.inf, dtype='float32', **where)
    # a more detailed chart takes the place of the one under it: start again from the app's depth there
    if s == 1:
        cap = np.full(depth.shape, np.inf, 'f4')
    cap[covered] = deep_end[covered]
    band[covered] = s
    points += [(*x['geometry']['coordinates'][:2], float(x['properties']['Z']) * M_TO_FT, s) for x in layer(name, 'Sounding_point')]
depth = np.where(depth > 0, np.minimum(depth, np.maximum(cap - UNDER, .1)), 0).astype('f4')
del cap

# ---- cap 2: the chart's depth numbers, each for its square and the eight around it ----
q = np.array(points)
y, x = np.floor((NORTH - q[:, 1]) * n).astype(int), np.floor((q[:, 0] - WEST) * n).astype(int)
ok = (y > 0) & (x > 0) & (y < depth.shape[0] - 1) & (x < depth.shape[1] - 1) & (q[:, 2] > 0)
q, y, x = q[ok], y[ok], x[ok]
ok = band[y, x] == q[:, 3]
q, y, x = q[ok], y[ok], x[ok]
inlets = [(float(b), float(a)) for a, b in re.findall(r"lat: ([\d.]+), lon: (-[\d.]+)", open(os.path.join(ROOT, 'js/inlets.js')).read().split('];')[0])]
near = np.zeros(len(q), bool)
for a, b in inlets:
    near |= np.hypot((q[:, 0] - a) * np.cos(np.radians(b)), q[:, 1] - b) * 60 < 6
held = near & (np.arange(len(q)) % 10 == 0) & (q[:, 2] > 5) & (q[:, 2] < 90)  # one in ten near the inlets, for the check
for dy in (-1, 0, 1):
    for dx in (-1, 0, 1):
        np.minimum.at(depth, (y[~held] + dy, x[~held] + dx), q[~held, 2].astype('f4'))
depth = np.minimum(depth, smooth(depth, ROUND))  # round off the square corners, again only toward the shallow side

# ---- draw ----
xs, ys = WEST + (np.arange(depth.shape[1]) + .5) / n, NORTH - (np.arange(depth.shape[0]) + .5) / n
feats = list(lines(depth, xs, ys, LEVELS_FT + EXTRA_FT, .7 / n, lambda lv: MIN_DEG_EXTRA if lv in EXTRA_FT else MIN_DEG))
cx, cy = np.linspace(h['west'], h['east'], h['width']), np.linspace(h['north'], h['south'], h['height'])
feats += lines(smooth(app.coarse.astype('f4'), 1), cx, cy, FAR_FT, .35 * (cx[1] - cx[0]), lambda lv: MIN_DEG)
out = os.path.join(ROOT, 'data/contours.json')
json.dump({'type': 'FeatureCollection', 'source': 'NOAA BlueTopo and 2023 Coastal Relief Model, never deeper than NOAA\'s chart out to 600 ft', 'features': feats},
          open(out, 'w'), separators=(',', ':'))
json.dump({'what': 'NOAA chart depths near the inlets, left out of data/contours.json: lon, lat, ft below low tide',
           'points': [[round(a, 5), round(b, 5), round(d, 1)] for a, b, d, _ in q[held]]},
          open(os.path.join(ROOT, 'dev/contours-soundings.json'), 'w'), separators=(',', ':'))
print(f'{len(feats)} depth lines, {os.path.getsize(out) / 1e6:.1f} MB; {held.sum()} soundings kept for the check')
