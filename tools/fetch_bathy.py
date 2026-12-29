#!/usr/bin/env python3
"""Download the depth sources for tools/build_bathy.py into a work folder (about 10 minutes, 1.5 GB on disk).

    pip install rasterio shapely
    python3 tools/fetch_bathy.py WORKDIR                       # AREA=west in front of it for Alabama to Texas (tools/area.py)

1. NOAA BlueTopo (Office of Coast Survey, public domain CC0): the best sonar, lidar and chart survey depths NOAA has,
   in 4 to 16 m cells. Read from the overviews in the public S3 bucket (about 32 m) and averaged to 3 arc-seconds.
2. NCEI Coastal Relief Model 2023 volumes 3 and 4 (west: 4 and 5) (1 arc-second), through the DEM_all image server. Fills what
   BlueTopo leaves empty and stands in for it at the Dry Tortugas, where BlueTopo misses a whole reef.
3. NOAA chart soundings (tools/fetch_chart_soundings.py), general, coastal and approach charts.
4. SRTM15+, only for the far southwest corner that neither of the first two covers. Not used in the west: south of 24 N stays blank there.

Writes blue_el.npy, blue_unc.npy, crm_el.npy (meters, up is positive, row 0 = north, 3 arc-second cells),
soundings.json, soundings_approach.json and srtm15.nc.
"""
import json, os, re, sqlite3, subprocess, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

import numpy as np
import rasterio
import shapely.wkb
from rasterio.io import MemoryFile
from rasterio.transform import from_origin
from rasterio.warp import Resampling, reproject

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python3 -I leaves this folder out
from area import EAST, IS_WEST, NORTH, SOUTH, WEST  # noqa: E402

STEP = 3 / 3600
NX, NY = round((EAST - WEST) / STEP), round((NORTH - SOUTH) / STEP)
BUCKET = 'https://noaa-ocs-nationalbathymetry-pds.s3.amazonaws.com/'
SCHEME = 'BlueTopo/_BlueTopo_Tile_Scheme/'
DEM = 'https://gis.ngdc.noaa.gov/arcgis/rest/services/DEM_mosaics/DEM_all/ImageServer/exportImage'
SRTM = f'https://coastwatch.pfeg.noaa.gov/erddap/griddap/srtm15plus.nc?z[({SOUTH}):1:({NORTH})][({WEST}):1:({EAST})]'
READ_M = 32  # cell size to read BlueTopo at, meters


def get(url, tries=4):
    for k in range(tries):
        try:
            with urllib.request.urlopen(url, timeout=300) as r:
                return r.read()
        except Exception:
            if k == tries - 1:
                raise
            time.sleep(2 ** k)


def keys(prefix):
    return re.findall(r'<Key>([^<]*)</Key>', get(f'{BUCKET}?list-type=2&prefix={prefix}').decode())


def bluetopo_tiles(work):
    path = os.path.join(work, 'bluetopo_tiles.gpkg')
    with open(path, 'wb') as f:
        f.write(get(BUCKET + sorted(k for k in keys(SCHEME) if k.endswith('.gpkg'))[-1]))
    db = sqlite3.connect(path)
    table = db.execute('select table_name from gpkg_contents').fetchone()[0]
    out = []
    for geom, tile, link, res in db.execute(f'select geom, tile, GeoTIFF_Link, Resolution from "{table}" where GeoTIFF_Link is not null'):
        head = 8 + {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(geom[3] >> 1) & 7]
        b = shapely.wkb.loads(geom[head:]).bounds
        if b[2] > WEST and b[0] < EAST and b[3] > SOUTH and b[1] < NORTH:
            out.append((b, tile, link, int(res.rstrip('m'))))
    return out


def read_blue(t):
    b, tile, link, res = t
    err = None
    for k in range(4):
        try:
            with rasterio.open('/vsicurl/' + link) as r:
                f = max(1, round(READ_M / res))
                h, w = max(1, r.height // f), max(1, r.width // f)
                a = r.read([1, 2], out_shape=(2, h, w), resampling=Resampling.average)
                src = r.transform * r.transform.scale(r.width / w, r.height / h)
                zone = r.crs.to_wkt().split('UTM zone ')[1][:2]
            x0, x1 = max(0, int((b[0] - WEST) / STEP) - 3), min(NX, int((b[2] - WEST) / STEP) + 4)
            y0, y1 = max(0, int((NORTH - b[3]) / STEP) - 3), min(NY, int((NORTH - b[1]) / STEP) + 4)
            o = np.full((2, y1 - y0, x1 - x0), np.nan, 'f4')
            reproject(a, o, src_transform=src, src_crs=f'EPSG:269{zone}', src_nodata=np.nan, dst_nodata=np.nan,
                      dst_transform=from_origin(WEST + x0 * STEP, NORTH - y0 * STEP, STEP, STEP), dst_crs='EPSG:4326',
                      resampling=Resampling.average)
            return y0, y1, x0, x1, o
        except Exception as e:
            err = e
            newer = sorted(k for k in keys(f'BlueTopo/{tile}/') if k.endswith('.tiff'))  # the tile list can lag the files
            if newer:
                link = BUCKET + newer[-1]
            time.sleep(2 ** k)
    raise RuntimeError(f'BlueTopo {tile}: {err}')


def read_crm(corner):
    x, y = corner  # NOAA has a 1 degree square as a whole or not at all
    n = round(1 / STEP)
    rule = {'mosaicMethod': 'esriMosaicAttribute', 'sortField': 'CellsizeArcseconds', 'sortValue': '0', 'ascending': True,
            'where': "Name LIKE 'crm_vol%_2023'", 'mosaicOperation': 'MT_FIRST'}
    q = {'bbox': f'{x},{y},{x + 1},{y + 1}', 'bboxSR': 4326, 'imageSR': 4326, 'size': f'{n},{n}', 'format': 'tiff', 'pixelType': 'F32',
         'noData': -99999, 'interpolation': 'RSP_BilinearInterpolation', 'f': 'image', 'mosaicRule': json.dumps(rule)}
    with MemoryFile(get(DEM + '?' + urllib.parse.urlencode(q))) as m, m.open() as r:
        a = r.read(1)
    a[a < -90000] = np.nan
    r0, c0 = round((NORTH - y - 1) / STEP), round((x - WEST) / STEP)
    return r0, r0 + n, c0, c0 + n, a


def main():
    work = sys.argv[1]
    os.makedirs(work, exist_ok=True)
    os.environ.setdefault('GDAL_DISABLE_READDIR_ON_OPEN', 'EMPTY_DIR')
    here = os.path.dirname(os.path.abspath(__file__))
    for bands, name in ((None, 'soundings.json'), ('enc_approach', 'soundings_approach.json')):
        subprocess.run([sys.executable, '-I', os.path.join(here, 'fetch_chart_soundings.py'), '--out', os.path.join(work, name)]
                       + (['--bands', bands] if bands else []) + [f'--bbox={WEST},{SOUTH},{EAST},{NORTH}'], check=True)
    if not IS_WEST:
        with open(os.path.join(work, 'srtm15.nc'), 'wb') as f:
            f.write(get(SRTM.replace('[', '%5B').replace(']', '%5D')))
    crm = np.full((NY, NX), np.nan, 'f4')
    with ThreadPoolExecutor(4) as ex:
        for y0, y1, x0, x1, a in ex.map(read_crm, [(WEST + i, SOUTH + j) for i in range(10) for j in range(8)]):
            crm[y0:y1, x0:x1] = a
    np.save(os.path.join(work, 'crm_el.npy'), crm)
    tiles = bluetopo_tiles(work)
    el, un = np.full((NY, NX), np.nan, 'f4'), np.full((NY, NX), np.nan, 'f4')
    with ThreadPoolExecutor(12) as ex:
        for i, (y0, y1, x0, x1, o) in enumerate(ex.map(read_blue, tiles)):
            ok = np.isfinite(o[0])
            el[y0:y1, x0:x1][ok] = o[0][ok]
            un[y0:y1, x0:x1][ok] = o[1][ok]
            if i % 100 == 0:
                print('BlueTopo', i, '/', len(tiles), flush=True)
    np.save(os.path.join(work, 'blue_el.npy'), el)
    np.save(os.path.join(work, 'blue_unc.npy'), un)
    print(f'{len(tiles)} BlueTopo tiles, {np.isfinite(el).mean():.0%} of the box')


if __name__ == '__main__':
    main()
