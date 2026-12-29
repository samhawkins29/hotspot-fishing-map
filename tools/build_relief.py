#!/usr/bin/env python3
"""Build data/relief/ (the Shaded relief layer) from the files tools/fetch_relief.py downloads. About 5 minutes.

    pip install rasterio numpy scipy pillow
    python3 -I tools/build_relief.py WORKDIR [--out data/relief]

Output: gray WebP pictures of 1024 x 1024 pixels on the web map grid, at map tile levels 9, 11, 13 and 14 (14 only where
the survey has 8 m cells or finer), plus index.json and survey.bin.
  gray 128 = flat, darker = slope away from the light (north-west) or a low spot, lighter = slope facing it or a high spot
  see-through = no detailed survey, so nothing is drawn there
  survey.bin (gzip, bytes, row 0 = north): 0 = none, 1 = ship sonar passes in ~90 m cells, else survey year - 1980 in the
  low six bits, plus 64 for 8 m cells and 128 for 16 m or larger
"""
import argparse, glob, gzip, hashlib, io, json, math, os, sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import rasterio
from PIL import Image
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject
from scipy.ndimage import binary_closing, gaussian_filter, label

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python3 -I leaves this folder out
from area import DATA, EAST, NORTH, SOUTH, WEST  # noqa: E402

R = 20037508.342789244
UNIT_Z, BLOCK = 9, 1024
NODATA, STEP_M = -32768, 0.05
MARGIN = 96
QUALITY = 60
SHORE_M = -0.3
SURVEY_STEP = 1 / 250   # degrees
GAIN = {14: 16, 13: 16, 11: 30, 9: 70}   # bigger cells average the slopes away, so they need more
HILL = {14: .4, 13: .4, 11: .3, 9: .2}   # share of "higher or lower than the bottom around it"

p = argparse.ArgumentParser()
p.add_argument('work')
p.add_argument('--out', default=f'{DATA}/relief')
p.add_argument('--coarse', action='store_true', help='keep levels 13 and 14, draw only 9, 11 and survey.bin again')
a = p.parse_args()


def ground(level, y_px):
    """Meters per pixel at a pixel row of the world picture of this level."""
    n = 256 * 2 ** level
    return 2 * R / n / math.cosh(math.pi * (1 - 2 * y_px / n))


def smooth(d, m, s):
    return gaussian_filter(np.where(m, d, 0), s) / np.maximum(gaussian_filter(m.astype('f4'), s), 1e-4)


def shade(d, cell, level, gain=1.0):
    """Gray picture and mask from heights in meters (nan = no survey)."""
    m = np.isfinite(d)
    solid = binary_closing(np.pad(m, 3), iterations=2)[3:-3, 3:-3] | m      # hairline gaps where NOAA's tiles meet
    parts, k = label(solid)
    if k:
        solid &= np.bincount(parts.ravel())[parts] >= 60       # specks
    f = np.where(m, d, 0).astype('f4')
    f = np.where(m, f, smooth(f, m, 3)).astype('f4')
    gy, gx = np.gradient(f, cell)
    slope = np.tanh(GAIN[level] * gain * (gx - gy) * .707)
    high = np.tanh(.7 * (f - smooth(f, m, max(2, 150 / cell))))
    v = (1 - HILL[level]) * slope + HILL[level] * high
    v *= np.minimum(1, (60 / np.maximum(-f, 1)) ** .4)         # deep slopes are far steeper
    return np.clip(np.round(128 + 127 * v), 0, 255).astype('u1'), solid


def save(level, bx, by, gray, mask):
    if not mask.any():
        return None
    gray = np.where(mask, gray, 128).astype('u1')
    im = Image.fromarray(np.dstack([gray, gray, gray, mask.astype('u1') * 255]), 'RGBA')
    b = io.BytesIO()
    im.save(b, 'WEBP', quality=QUALITY, method=4)
    name = f'{level}_{bx}_{by}_{hashlib.sha1(b.getvalue()).hexdigest()[:6]}.webp'
    with open(os.path.join(a.out, name), 'wb') as f:
        f.write(b.getvalue())
    return name, len(b.getvalue())


def path(level, x, y):
    return os.path.join(a.work, f'blue_{level}_{x}_{y}.tif')


def unit(job):
    level, ux, uy = job
    n = 256 << (level - UNIT_Z)
    size = n + 2 * MARGIN
    d, code = np.full((size, size), NODATA, 'i2'), None
    for dy in (-1, 0, 1):
        for dx in (-1, 0, 1):
            f = path(level, ux + dx, uy + dy)
            if not os.path.exists(f):
                continue
            span = lambda k: (0, n) if k == 0 else (n - MARGIN, n) if k < 0 else (0, MARGIN)
            (r0, r1), (c0, c1) = span(dy), span(dx)
            with rasterio.open(f) as r:
                t = r.read(1, window=((r0, r1), (c0, c1)))
                if not dx and not dy:
                    code = r.read(2).astype('u1')
            y0, x0 = MARGIN + dy * n + r0, MARGIN + dx * n + c0
            d[y0:y0 + r1 - r0, x0:x0 + c1 - c0] = t
    h = np.where((d != NODATA) & (d * STEP_M < SHORE_M), d * STEP_M, np.nan).astype('f4')
    files = []
    for j in range(n // BLOCK):
        for i in range(n // BLOCK):
            q = h[j * BLOCK:(j + 1) * BLOCK + 2 * MARGIN, i * BLOCK:(i + 1) * BLOCK + 2 * MARGIN]
            inner = np.s_[MARGIN:-MARGIN, MARGIN:-MARGIN]
            if not np.isfinite(q[inner]).any():
                continue
            gray, mask = shade(q, ground(level, uy * n + (j + .5) * BLOCK), level)
            s = save(level, ux * n // BLOCK + i, uy * n // BLOCK + j, gray[inner], mask[inner])
            if s:
                files.append(s)
    return level, files


def shrink(d, k, least):
    """Mean of the surveyed cells in k x k squares; nan where fewer than `least` of them were surveyed."""
    q = d.reshape(d.shape[0] // k, k, d.shape[1] // k, k)
    n = np.isfinite(q).sum((1, 3))
    return np.where(n >= max(1, k * k * least), np.nansum(q, (1, 3)) / np.maximum(n, 1), np.nan).astype('f4')


def coarse(job):
    """Level 11 heights and survey codes of one unit, from its level 13 file."""
    with rasterio.open(path(*job)) as r:
        d, code = r.read(1), r.read(2).astype('u1')
    h = np.where((d != NODATA) & (d * STEP_M < SHORE_M), d * STEP_M, np.nan).astype('f4')
    return job, shrink(h, 4, .3), np.where(np.isfinite(h), code, 0)[2::4, 2::4]


def main():
    os.makedirs(a.out, exist_ok=True)
    for f in glob.glob(os.path.join(a.out, '*')):
        if not a.coarse or not os.path.basename(f).startswith(('13_', '14_')):
            os.remove(f)
    jobs = sorted(tuple(int(v) for v in os.path.basename(f)[5:-4].split('_')) for f in glob.glob(os.path.join(a.work, 'blue_*_*_*.tif')))
    n9 = 1024                                                  # level 11 pixels per unit
    x0, y0 = min(j[1] for j in jobs) - 1, min(j[2] for j in jobs) - 1
    lon = lambda v: v / 180 * R
    y_of = lambda la: math.log(math.tan(math.pi / 4 + math.radians(la) / 2)) * R / math.pi
    side = 2 * R / 2 ** UNIT_Z
    x0, y0 = min(x0, int((lon(WEST) + R) // side)), min(y0, int((R - y_of(NORTH)) // side))
    x1, y1 = int((lon(EAST) + R) // side) + 1, int((R - y_of(SOUTH)) // side) + 1
    x0, y0, x1, y1 = (v // 4 * 4 if i < 2 else -(-v // 4) * 4 for i, v in enumerate((x0, y0, x1, y1)))   # whole level 9 blocks
    W, H = (x1 - x0) * n9, (y1 - y0) * n9
    fine, code = np.full((H, W), np.nan, 'f4'), np.zeros((H, W), 'u1')
    files, size = [], {}
    if a.coarse:
        files = [os.path.basename(f) for f in glob.glob(os.path.join(a.out, '1[34]_*.webp'))]
    with ProcessPoolExecutor(4) as ex:
        for level, made in ex.map(unit, [] if a.coarse else jobs):
            files += [name for name, _ in made]
            size[level] = size.get(level, 0) + sum(b for _, b in made)
        for (_, ux, uy), small, c in ex.map(coarse, [j for j in jobs if j[0] == 13]):
            q = np.s_[(uy - y0) * n9:(uy - y0 + 1) * n9, (ux - x0) * n9:(ux - x0 + 1) * n9]
            fine[q], code[q] = small, c
    px = side / n9
    ship = np.full((H, W), np.nan, 'f4')
    at = from_origin(-R + x0 * side, R - y0 * side, px, px)
    with rasterio.open(os.path.join(a.work, 'multibeam.tif')) as r:
        reproject(r.read(1), ship, src_transform=r.transform, src_crs=r.crs, src_nodata=np.nan, dst_nodata=np.nan,
                  dst_transform=at, dst_crs='EPSG:3857', resampling=Resampling.bilinear)
    for level in (11, 9):
        if level == 9:
            fine, ship = shrink(fine, 4, .3), shrink(ship, 4, .3)
        k = 1 if level == 11 else 4
        h, w = fine.shape
        pad = [np.pad(d, MARGIN, constant_values=np.nan) for d in (fine, ship)]
        for j in range(h // BLOCK):
            for i in range(w // BLOCK):
                q = np.s_[j * BLOCK:(j + 1) * BLOCK + 2 * MARGIN, i * BLOCK:(i + 1) * BLOCK + 2 * MARGIN]
                inner = np.s_[MARGIN:-MARGIN, MARGIN:-MARGIN]
                if not any(np.isfinite(d[q]).any() for d in pad):
                    continue
                # the two sets are shaded apart: they sit a few feet from each other, and the step between them is not a ledge
                cell = ground(level, y0 * n9 / k + (j + .5) * BLOCK)
                (g1, m1), (g2, m2) = ((g[inner], m[inner]) for g, m in (shade(d[q], cell, level) for d in pad))
                if level == 11:
                    c = code[j * BLOCK:(j + 1) * BLOCK, i * BLOCK:(i + 1) * BLOCK]
                    c[(c == 0) & m2 & ~m1] = 1
                s = save(level, x0 * n9 // k // BLOCK + i, y0 * n9 // k // BLOCK + j, np.where(m1, g1, g2), m1 | m2)
                if s:
                    files.append(s[0])
                    size[level] = size.get(level, 0) + s[1]
    # which survey is where, for the tapped card
    la = NORTH - (np.arange(round((NORTH - SOUTH) / SURVEY_STEP)) + .5) * SURVEY_STEP
    lo = WEST + (np.arange(round((EAST - WEST) / SURVEY_STEP)) + .5) * SURVEY_STEP
    row = ((R - np.array([y_of(v) for v in la]) - y0 * side) / px).astype(int)
    col = ((lon(lo) + R - x0 * side) / px).astype(int)
    grid = code[np.ix_(row, col)].astype('u1')
    raw = gzip.compress(grid.tobytes(), 9, mtime=0)
    survey = f'survey_{hashlib.sha1(raw).hexdigest()[:6]}.bin'
    with open(os.path.join(a.out, survey), 'wb') as f:
        f.write(raw)
    json.dump({'source': 'NOAA BlueTopo surveys since 2000, NOAA NCEI multibeam mosaic', 'block': BLOCK, 'levels': [9, 11, 13, 14],
               'survey': {'file': survey, 'west': WEST, 'north': NORTH, 'step': SURVEY_STEP, 'width': len(lo), 'height': len(la)},
               'files': sorted(files)}, open(os.path.join(a.out, 'index.json'), 'w'), separators=(',', ':'))
    print(len(files), 'pictures;', ', '.join(f'level {k}: {v / 1e6:.1f} MB' for k, v in sorted(size.items())), f'; survey {len(raw) / 1e3:.0f} KB')


if __name__ == '__main__':
    main()
