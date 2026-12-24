#!/usr/bin/env python3
"""Download the detailed sea floor surveys for tools/build_relief.py into a work folder.

    pip install rasterio numpy shapely
    python3 tools/fetch_relief.py WORKDIR

1. NOAA BlueTopo at its own detail (4, 8 and 16 m cells). BlueTopo also says, cell by cell, which survey a depth came
   from. Only cells from a sonar or lidar survey that ended in 2000 or later are kept: the rest of BlueTopo is old,
   widely spaced soundings with a smooth surface drawn between them, and shading that shows shapes that are not there.
2. NOAA NCEI multibeam mosaic (3 arc-seconds, about 90 m): ship sonar passes, mostly the shelf edge and deeper.

Writes blue_<level>_<x>_<y>.tif (web map tiles of zoom 9; depth as int16, 0.05 m steps, up is positive; band 2 =
survey year - 1980, plus 64 for 8 m cells and 128 for 16 m or larger) and multibeam.tif.
"""
import math, os, re, sys, urllib.parse
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import rasterio
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject, transform_bounds
from rasterio.windows import Window

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetch_bathy import BUCKET, EAST, NORTH, SOUTH, WEST, bluetopo_tiles, get, keys  # noqa: E402

UNIT_Z = 9            # one output file per web map tile of this zoom
NODATA = -32768
STEP_M = 0.05
SINCE = 2000          # surveys that ended before this are left out
R = 20037508.342789244
MULTIBEAM = 'https://gis.ngdc.noaa.gov/arcgis/rest/services/multibeam_mosaic/ImageServer/exportImage'


def tile_bounds(z, x, y):
    s = 2 * R / 2 ** z
    return -R + x * s, R - (y + 1) * s, -R + (x + 1) * s, R - y * s


def surveys(link):
    """{cell value: code} for the surveys worth shading."""
    s = get(link + '.aux.xml').decode()
    s = s[s.index('RasterAttributeTable'):]
    names = re.findall(r'<Name>(.*?)</Name>', s)
    out = {}
    for row in re.findall(r'<Row.*?</Row>', s, re.S):
        r = dict(zip(names, re.findall(r'<F>(.*?)</F>', row)))
        name, year = r['source_survey_id'], int(r['survey_date_end'][:4])
        # "interpolated" = filled in between passes, "Generalization" and GMRT = coarse background
        if year < SINCE or re.search('interp|Generalization|GMRT', name, re.I):
            continue
        cell = re.search(r'_(\d+)m_', name)
        out[int(r['value'])] = (year - 1980, int(cell[1]) if cell else 0)
    return out


def newest(t):
    """The tile list can lag the files."""
    b, tile, link, res = t
    try:
        return b, link, res, surveys(link)
    except Exception:
        k = sorted(k for k in keys(f'BlueTopo/{tile}/') if k.endswith('.tiff'))
        if not k:
            return None
        return b, BUCKET + k[-1], res, surveys(BUCKET + k[-1])


def unit(job):
    level, x, y, tiles, work = job
    path = os.path.join(work, f'blue_{level}_{x}_{y}.tif')
    if os.path.exists(path):
        return path
    n = 256 << (level - UNIT_Z)
    west, south, east, north = tile_bounds(UNIT_Z, x, y)
    px = (east - west) / n
    at = from_origin(west, north, px, px)
    depth, code = np.full((n, n), NODATA, 'i2'), np.zeros((n, n), 'u1')
    ground = px * math.cos(2 * math.atan(math.exp((south + north) / 2 * math.pi / R)) - math.pi / 2)
    for b, link, res, good in tiles:
        for k in range(4):
            try:
                with rasterio.open('/vsicurl/' + link) as r:
                    zone = 'EPSG:269' + r.crs.to_wkt().split('UTM zone ')[1][:2]
                    q = transform_bounds('EPSG:3857', zone, west, south, east, north)
                    w = r.window(*q).intersection(Window(0, 0, r.width, r.height)).round_offsets().round_lengths()
                    f = max(1, int(ground // res))
                    h, wd = int(w.height) // f, int(w.width) // f
                    if h < 2 or wd < 2:
                        break
                    el = r.read(1, window=w, out_shape=(h, wd), resampling=Resampling.average)
                    who = r.read(3, window=w, out_shape=(h, wd), resampling=Resampling.nearest)
                    t = r.window_transform(w)
                    t = t * t.scale(w.width / wd, w.height / h)
                break
            except rasterio.windows.WindowError:
                el = None
                h = 0
                break
            except rasterio.errors.RasterioIOError:
                if k == 3:
                    raise
        if h < 2 or wd < 2:
            continue
        ids, i = np.unique(np.nan_to_num(who, nan=-1).astype('i8'), return_inverse=True)
        def of(v):
            if v not in good:
                return 0
            year, cell = good[v]
            return year + (128 if max(res, cell) >= 16 else 64 if max(res, cell) >= 8 else 0)
        c = np.array([of(v) for v in ids], 'u1')[i].reshape(who.shape)
        if not c.any():
            continue
        # only the part of the unit this source tile covers
        sb = transform_bounds(zone, 'EPSG:3857', *rasterio.transform.array_bounds(h, wd, t))
        x0, x1 = max(0, int((sb[0] - west) / px) - 2), min(n, int((sb[2] - west) / px) + 3)
        y0, y1 = max(0, int((north - sb[3]) / px) - 2), min(n, int((north - sb[1]) / px) + 3)
        if x1 <= x0 or y1 <= y0:
            continue
        a = dict(src_transform=t, src_crs=zone, dst_transform=at * at.translation(x0, y0), dst_crs='EPSG:3857')
        o, p = np.full((y1 - y0, x1 - x0), np.nan, 'f4'), np.zeros((y1 - y0, x1 - x0), 'u1')
        reproject(np.where(c > 0, el, np.nan), o, src_nodata=np.nan, dst_nodata=np.nan, resampling=Resampling.bilinear, **a)
        reproject(c, p, resampling=Resampling.nearest, **a)
        ok = np.isfinite(o) & (p > 0) & (o > -1600)
        depth[y0:y1, x0:x1][ok] = np.round(o[ok] / STEP_M)
        code[y0:y1, x0:x1][ok] = p[ok]
    if not code.any():
        return None
    with rasterio.open(path + '.part', 'w', driver='GTiff', width=n, height=n, count=2, dtype='int16', transform=at, crs='EPSG:3857',
                       compress='zstd', predictor=2, tiled=True) as d:
        d.write(depth, 1)
        d.write(code.astype('i2'), 2)
    os.rename(path + '.part', path)
    return path


def multibeam(work):
    path = os.path.join(work, 'multibeam.tif')
    n = 1200  # 3 arc-seconds, one degree at a time
    def one(c):
        x, y = c
        q = {'bbox': f'{x},{y},{x + 1},{y + 1}', 'bboxSR': 4326, 'imageSR': 4326, 'size': f'{n},{n}', 'format': 'tiff',
             'pixelType': 'F32', 'noData': -99999, 'interpolation': 'RSP_NearestNeighbor', 'f': 'image'}
        with rasterio.MemoryFile(get(MULTIBEAM + '?' + urllib.parse.urlencode(q))) as m, m.open() as r:
            a = r.read(1)
        return x, y, np.where((a < 0) & (a > -1600), a, np.nan)
    cols, rows = round(EAST - WEST), round(NORTH - SOUTH)
    out = np.full((rows * n, cols * n), np.nan, 'f4')
    with ThreadPoolExecutor(4) as ex:
        for x, y, a in ex.map(one, [(WEST + i, SOUTH + j) for i in range(cols) for j in range(rows)]):
            r, c = round(NORTH - y - 1) * n, round(x - WEST) * n
            out[r:r + n, c:c + n] = a
    with rasterio.open(path, 'w', driver='GTiff', width=out.shape[1], height=out.shape[0], count=1, dtype='float32', nodata=np.nan,
                       transform=from_origin(WEST, NORTH, 1 / n, 1 / n), crs='EPSG:4326', compress='zstd') as d:
        d.write(out, 1)


def main():
    work = sys.argv[1]
    os.makedirs(work, exist_ok=True)
    os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
    multibeam(work)
    with ThreadPoolExecutor(24) as ex:
        tiles = [t for t in ex.map(newest, bluetopo_tiles(work)) if t and t[3]]
    print(len(tiles), 'BlueTopo tiles with a detailed survey', flush=True)
    jobs = {}
    for t in tiles:
        b, link, res, good = t
        w, s, e, n = transform_bounds('EPSG:4326', 'EPSG:3857', *b)
        size = 2 * R / 2 ** UNIT_Z
        for x in range(int((w + R) // size), int((e + R) // size) + 1):
            for y in range(int((R - n) // size), int((R - s) // size) + 1):
                jobs.setdefault((13, x, y), []).append(t)
                if res <= 8:
                    jobs.setdefault((14, x, y), []).append(t)
    todo = [(*k, sorted(v, key=lambda t: -t[2]), work) for k, v in jobs.items()]
    with ThreadPoolExecutor(6) as ex:
        made = [p for p in ex.map(unit, todo) if p]
    print(len(made), 'files')


if __name__ == '__main__':
    main()
