#!/usr/bin/env python3
"""Build the app's depth data from the files tools/fetch_bathy.py downloads. About 2 minutes, 6 GB of memory.

    pip install numpy scipy contourpy shapely netCDF4
    python3 tools/fetch_bathy.py WORKDIR
    python3 -I tools/build_bathy.py WORKDIR [--holdout]

Outputs (in data/):
  depth.bin + depth.json   whole box in 30 arc-second cells (~0.5 nm), uint16 feet, row 0 = north, 0 = land.
                           Hot spot scoring, the trolling route and the satellite job read this one.
  bathy/<name>.bin + index.json   the same depths in 6 arc-second cells (~0.1 nm) out to 1,200 ft, in 1 degree tiles,
                           for tapped depths and the Bottom depth layer. Format: see pack().
  contours.json            depth lines, drawn from the 6 arc-second depths where there are any

Depths are feet below chart datum (mean lower low water), like the numbers on a NOAA chart. --holdout leaves every fifth
sounding out of the chart corrections and reports the error on those.
"""
import argparse, glob, gzip, hashlib, json, os

import contourpy
import netCDF4
import numpy as np
from scipy.ndimage import gaussian_filter
from shapely.geometry import LineString, MultiLineString

M_TO_FT = 3.28084
WEST, EAST, SOUTH, NORTH = -88.5, -78.5, 23.5, 31.5
STEP = 3 / 3600                  # source cells
FINE, COARSE = 2, 10             # source cells per fine and coarse cell
DEEP_FT = 1200                   # fine tiles stop here
DEEP = 65535                     # fine cell with no fine depth: the app uses the coarse grid
LEVELS_FT = [100, 200, 600, 1000, 1500]  # always drawn, labeled
EXTRA_FT = [30, 60, 150, 300, 400]       # thin lines, zoomed in
# BlueTopo misses reefs at the Dry Tortugas (75 ft where divers and charts have 15-30 ft) and the relief model fills in the
# channels there (5 ft where charts have 67 ft), so each spot leans on the one that fits the chart soundings nearby
TORTUGAS = (-83.15, 24.50, -82.70, 24.80)
TORTUGAS_DATUM = -4  # ft, about what step 1 finds for the lower Keys
# BlueTopo guesses between a few chart depths on the Bahamas banks and draws a sawtooth edge: SRTM15+ is better there
BAHAMAS = (-79.4, 23.5, -78.5, 27.4)
# where BlueTopo is empty: SRTM15+ over the Bahamas, Cuba and the open Gulf corner, Coastal Relief Model elsewhere
SRTM_EAST, SRTM_SOUTH = -79.7, 24.2

p = argparse.ArgumentParser()
p.add_argument('work')
p.add_argument('--out', default='data')
p.add_argument('--holdout', action='store_true', help='only report the error on soundings left out')
a = p.parse_args()
load = lambda f: np.load(os.path.join(a.work, f))
read_points = lambda f: np.asarray(json.load(open(os.path.join(a.work, f)))['points'], float)  # lon, lat, ft

# ---- one 3 arc-second grid, feet, positive down ----
blue, unc = -load('blue_el.npy') * M_TO_FT, load('blue_unc.npy')
crm = -load('crm_el.npy') * M_TO_FT
NY, NX = blue.shape
lon, lat = WEST + (np.arange(NX) + .5) * STEP, NORTH - (np.arange(NY) + .5) * STEP
w, s, e, n = BAHAMAS
box = np.ix_((lat > s) & (lat < n), (lon > w) & (lon < e))
blue[box] = unc[box] = np.nan
fine_src = np.isfinite(blue)
w, s, e, n = TORTUGAS
box = np.ix_((lat > s) & (lat < n), (lon > w) & (lon < e))
q = np.vstack([read_points('soundings.json'), read_points('soundings_approach.json')])
if a.holdout:
    q = q[np.arange(len(q)) % 5 != 0]
q = q[(q[:, 0] > w) & (q[:, 0] < e) & (q[:, 1] > s) & (q[:, 1] < n)]
qy, qx = np.searchsorted(-lat[box[0][:, 0]], -q[:, 1] - STEP / 2), np.searchsorted(lon[box[1][0]], q[:, 0] - STEP / 2)
ok = (qy < box[0].size) & (qx < box[1].size)
qy, qx, q = qy[ok], qx[ok], q[ok]
miss = []
for source in (blue[box], crm[box]):  # how far off each one is nearby, squared: soundings within about half a mile count most
    off = np.zeros(source.shape)
    np.add.at(off, (qy, qx), np.minimum(np.abs(np.nan_to_num(source[qy, qx] + TORTUGAS_DATUM, nan=99) - q[:, 2]), 40))
    miss.append((gaussian_filter(off, 10, truncate=8) + 1e-9) ** 2)
ramp = np.minimum(1, np.minimum.reduce(np.broadcast_arrays((lat[box[0]] - s), (n - lat[box[0]]), (lon[box[1]] - w), (e - lon[box[1]]))) / .02)
share = np.where(np.isfinite(crm[box]), miss[0] / (miss[0] + miss[1]) * ramp, 0)  # of the relief model, fading out at the edges
blue[box] = np.where(share > 0, blue[box] * (1 - share) + np.nan_to_num(crm[box]) * share, blue[box])
unc[box] = 0
nc = netCDF4.Dataset(os.path.join(a.work, 'srtm15.nc'))
z = -np.ma.filled(nc['z'][:].astype('f4'), np.nan) * M_TO_FT
slat, slon = np.asarray(nc['latitude'][:]), np.asarray(nc['longitude'][:])
srtm = z[np.ix_(np.abs(lat[:, None] - slat).argmin(1), np.abs(lon[:, None] - slon).argmin(1))]
crm[(lat < SRTM_SOUTH), :] = np.nan
crm[:, lon > SRTM_EAST] = np.nan
depth = np.where(np.isfinite(blue), blue, np.where(np.isfinite(crm), crm, srtm))
water = depth > 0
del blue, crm, srtm

# ---- chart soundings ----
def soundings(f):
    q = read_points(f)
    y, x = np.floor((NORTH - q[:, 1]) / STEP).astype(int), np.floor((q[:, 0] - WEST) / STEP).astype(int)
    ok = (y >= 0) & (x >= 0) & (y < NY) & (x < NX) & (q[:, 2] > 0)
    y, x, d = y[ok], x[ok], q[ok, 2]
    ok = water[y, x]
    return y[ok], x[ok], d[ok]

offshore, approach = soundings('soundings.json'), soundings('soundings_approach.json')
ys, xs, ds = (np.concatenate(v) for v in zip(offshore, approach))
keep = (np.arange(len(ds)) % 5 != 0) if a.holdout else np.ones(len(ds), bool)

def report(label):
    t = ~keep if a.holdout else keep
    err = np.abs(depth[ys, xs] - ds)[t]
    dd = ds[t]
    print(f'{label}: median / 90th percentile error, ft: ' + ', '.join(
        f'{lo}-{hi} ft {np.median(err[m]):.1f} / {np.percentile(err[m], 90):.1f}' for lo, hi in ((0, 30), (30, 100), (100, 300), (300, 1000), (1000, 9999))
        for m in [(dd >= lo) & (dd < hi)]))
report('as downloaded')

# 1. Datum: BlueTopo and the relief model are on NAVD88, charts on mean lower low water. The gap (2 ft in the Gulf to 6-7 ft off
#    Jacksonville) is the median chart minus grid difference in half-degree squares, smoothed over about 40 nm.
m = keep & (ds > 12) & (ds < 300)
sq = 0.5
sy, sx = ((NORTH - lat[ys]) / sq).astype(int), ((lon[xs] - WEST) / sq).astype(int)
shape = (round((NORTH - SOUTH) / sq), round((EAST - WEST) / sq))
val, wt = np.zeros(shape), np.zeros(shape)
for cy, cx in {(i, j) for i, j in zip(sy[m], sx[m])}:
    q = m & (sy == cy) & (sx == cx)
    if q.sum() >= 15:
        val[cy, cx], wt[cy, cx] = np.median((ds - depth[ys, xs])[q]), min(q.sum(), 200)
f = lambda v: gaussian_filter(v, 1.3, truncate=12, mode='constant')
gap = f(val * wt) / np.maximum(f(wt), 1e-12)
gy, gx = np.clip((NORTH - lat) / sq - .5, 0, shape[0] - 1), np.clip((lon - WEST) / sq - .5, 0, shape[1] - 1)
iy, ix = np.minimum(gy.astype(int), shape[0] - 2), np.minimum(gx.astype(int), shape[1] - 2)
ty, tx = (gy - iy).astype('f4')[:, None], (gx - ix).astype('f4')[None]
g = gap.astype('f4')
shift = (g[np.ix_(iy, ix)] * (1 - tx) + g[np.ix_(iy, ix + 1)] * tx) * (1 - ty) + (g[np.ix_(iy + 1, ix)] * (1 - tx) + g[np.ix_(iy + 1, ix + 1)] * tx) * ty
depth = np.where(water, np.maximum(depth + shift, 1), 0).astype('f4')
del shift
print('datum shift, ft:', ', '.join(f'{nm} {gap[int((NORTH - la) / sq), int((lo - WEST) / sq)]:.1f}' for nm, lo, la in
      (('Mayport', -81.2, 30.4), ('Canaveral', -80.3, 28.4), ('Miami', -80.1, 25.7), ('Key West', -81.8, 24.5), ('Tampa', -83, 27.6), ('Destin', -86.4, 30.2))))
report('datum')

# 2. Where NOAA itself is unsure (5 m or more, mostly past the shelf), lean on nearby soundings: about 1 nm around each
def pull(scale):
    sig = 1.0 / 60 / STEP / scale
    H, W = NY // scale, NX // scale
    rs, rc = np.zeros((H, W)), np.zeros((H, W))
    k = keep
    np.add.at(rs, (ys[k] // scale, xs[k] // scale), (ds - depth[ys, xs])[k])
    np.add.at(rc, (ys[k] // scale, xs[k] // scale), 1)
    fs, fc = gaussian_filter(rs, sig), gaussian_filter(rc, sig)
    c = fs / np.maximum(fc, 1e-12) * np.clip(fc * 4 * np.pi * sig * sig, 0, 1)
    return np.repeat(np.repeat(c.astype('f4'), scale, 0), scale, 1)
unsure = np.clip((np.where(np.isfinite(unc), unc, 99) - 5) / 10, 0, 1).astype('f4')
depth = np.where(water, np.maximum(depth + pull(5) * unsure, 1), 0).astype('f4')
report('soundings')
if a.holdout:
    raise SystemExit

# ---- coarser grids ----
def shrink(k, pad=0):
    """Mean of the water cells; land where water is under half of the cell. pad: cells are centered on the box edge."""
    d, v = (np.pad(q, pad, mode='edge') if pad else q for q in (depth, water.astype('f4')))
    H, W = d.shape[0] // k, d.shape[1] // k
    d, v = (q[:H * k, :W * k].reshape(H, k, W, k).sum((1, 3), dtype='f8') for q in (d * v, v))
    return np.where(v * 2 >= k * k, np.maximum(np.round(d / np.maximum(v, 1)), 1), 0).astype('f4')

SOURCE = 'NOAA BlueTopo and 2023 Coastal Relief Model, set to NOAA chart soundings'
coarse = shrink(COARSE, COARSE // 2)
coarse.astype('<u2').tofile(f'{a.out}/depth.bin')
json.dump({'source': SOURCE, 'units': 'feet', 'nodata': 0, 'width': coarse.shape[1], 'height': coarse.shape[0],
           'north': NORTH, 'south': SOUTH, 'west': WEST, 'east': EAST}, open(f'{a.out}/depth.json', 'w'), indent=1)

fine = shrink(FINE)
known = fine_src.reshape(NY // FINE, FINE, NX // FINE, FINE).any((1, 3))
out = np.where(fine > 0, np.where((fine <= DEEP_FT) & known, fine, DEEP), 0).astype('i4')
N = round(1 / STEP / FINE)

def pack(t):
    """(N+2) x (N+2) uint16 (one spare cell on each side), as differences left to right then top to bottom,
    low bytes then high bytes, gzipped."""
    d = np.diff(np.diff(t, axis=1, prepend=0), axis=0, prepend=0).astype('<u2')
    return gzip.compress(d.view('u1').reshape(-1, 2).T.tobytes(), 9, mtime=0)

os.makedirs(f'{a.out}/bathy', exist_ok=True)
for old in glob.glob(f'{a.out}/bathy/*.bin'):
    os.remove(old)
padded = np.pad(out, 1, mode='edge')
tiles, size = [], 0
for r in range(out.shape[0] // N):
    for c in range(out.shape[1] // N):
        t = padded[r * N:(r + 1) * N + 2, c * N:(c + 1) * N + 2]
        if not ((t > 0) & (t < DEEP)).any():
            continue
        blob = pack(t)
        name = f'b_{r}_{c}_{hashlib.sha1(blob).hexdigest()[:6]}.bin'  # new depths get a new name, so no tablet keeps an old tile
        open(f'{a.out}/bathy/{name}', 'wb').write(blob)
        tiles.append({'r': r, 'c': c, 'f': name})
        size += len(blob)
json.dump({'source': SOURCE, 'north': NORTH, 'west': WEST, 'cells': N, 'deep': DEEP, 'deep_ft': DEEP_FT, 'tiles': tiles},
          open(f'{a.out}/bathy/index.json', 'w'), separators=(',', ':'))

# ---- contours, lightly smoothed so they read as lines and not as noise ----
def lines(grid, x, y, levels, sigma, cell, clip):
    v = (grid > 0).astype('f4')
    sm = np.where(v > 0, gaussian_filter(grid * v, sigma) / np.maximum(gaussian_filter(v, sigma), 1e-6), np.nan)
    gen = contourpy.contour_generator(x, y, np.ma.masked_invalid(sm), line_type='Separate')
    for lv in levels:
        for seg in gen.lines(lv):
            if len(seg) >= 4:
                ln = LineString(seg).simplify(cell * .35)
                if ln.length >= clip:
                    yield lv, [[round(u, 4), round(q, 4)] for u, q in ln.coords]

cx, cy = WEST + np.arange(coarse.shape[1]) * STEP * COARSE, NORTH - np.arange(coarse.shape[0]) * STEP * COARSE
fx, fy = WEST + (np.arange(fine.shape[1]) + .5) * STEP * FINE, NORTH - (np.arange(fine.shape[0]) + .5) * STEP * FINE
feats = [{'type': 'Feature', 'properties': {'depth_ft': lv, **({'minor': 1} if lv in EXTRA_FT else {})}, 'geometry': {'type': 'LineString', 'coordinates': c}}
         for part in (lines(fine, fx, fy, [v for v in LEVELS_FT + EXTRA_FT if v < DEEP_FT], 2.5, STEP * FINE, .05),
                      lines(coarse, cx, cy, [v for v in LEVELS_FT if v >= DEEP_FT], 1, STEP * COARSE, .05))
         for lv, c in part]
json.dump({'type': 'FeatureCollection', 'source': SOURCE, 'features': feats}, open(f'{a.out}/contours.json', 'w'), separators=(',', ':'))
print(f'{len(tiles)} fine tiles, {size / 1e6:.1f} MB; {len(feats)} contour lines, {os.path.getsize(a.out + "/contours.json") / 1e6:.1f} MB')
