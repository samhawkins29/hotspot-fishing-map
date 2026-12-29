#!/usr/bin/env python3
"""Build the water outline (land/water mask) that clips the map's color layers to real water.

Why: the satellite water temperature (2 km cells), chlorophyll, hot spot and depth colors are
coarse grids. Without a mask their squares spill over land along the St Johns, the ICW and the
lagoons. js/watermask.js uses these tiles to cut every color layer to water at screen resolution.

Input: NOAA ENC Direct polygons (gis.charttools.noaa.gov/arcgis/rest/services/encdirect/),
downloaded into RAW_DIR with tools/water_fetch.sh (uses tools/inshore_fetch/enc_fetch.py):
  {general,coastal,approach,harbour}_{cov,depare,drgare,lndare,river,lake,canal}.geojson

Method: start with water everywhere (outside US chart coverage), then for each chart scale from coarse to fine
(general, coastal, approach, harbour) paint its coverage area as land, then depth areas and
dredged areas and unsurveyed areas (the spoil banks beside a ship channel) as water, then land areas as land, then rivers, lakes and canals as water.
A finer chart overrides a coarser one only inside its own coverage, so creeks that the
harbour charts show stay open even where the coastal chart draws them as land.
Drying (intertidal) depth areas count as water.

Output (data/water/):
  index.json           tile list and grid definition
  z_<tx>_<ty>.png      fine tiles, 1 degree, 2000 px per degree of longitude (~50 m), rows
                       evenly spaced in Web Mercator so they overlay the map exactly.
                       2-color PNG: white = water, transparent = land. Only tiles with both.
  coarse.png           whole region at 250 px per degree, soft edges (alpha), for zoomed-out views

usage: python3 -I tools/build_water_mask.py RAW_DIR REPO_DIR
       AREA=west python3 -I tools/build_water_mask.py CHART_RAW .     (Gulf west of Florida, into data/west/water/)
RAW_DIR can also be the folder tools/chart/fetch_enc.py fills: it holds the same layers under NOAA's own names.
"""
import json
import math
import os
import sys

import numpy as np
from PIL import Image, ImageDraw

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # python3 -I leaves this folder out
from area import DATA, EAST, IS_WEST, NORTH, SOUTH, WEST  # noqa: E402

FINE = 2000      # px per degree of longitude in fine tiles
COARSE = 250     # px per degree of longitude in coarse.png
COARSE_SS = 4    # supersampling for coarse soft edges
# land north of the charted coast (Georgia/Alabama inland) that no chart covers
LAND_BOXES = [(-88.5, 31.15, -81.62, 31.5), (-83.2, 30.55, -81.85, 31.5)]
SCALES = ['general', 'coastal', 'approach', 'harbour']
if IS_WEST:  # the overview chart has inland Texas and the Mexican coast, which the others leave out
    LAND_BOXES, SCALES = [(-98.5, 23.5, -97.75, 31.5)], ['overview', *SCALES]
RAW, REPO = sys.argv[1], sys.argv[2]
OUT = os.path.join(REPO, DATA, 'water')
ENC = {'cov': 'Coverage_area', 'depare': 'Depth_Area', 'drgare': 'Dredged_Area', 'lndare': 'Land_Area', 'river': 'River_area', 'lake': 'Lake_area', 'canal': 'Canal_area', 'unsare': 'Unsurveyed_Area'}
RAD = math.pi / 180


def mercY(lat):
    return math.log(math.tan(math.pi / 4 + lat * RAD / 2))


def load(name):
    p = os.path.join(RAW, name + '.geojson')
    if not os.path.exists(p):
        scale, what = name.split('_')
        p = os.path.join(RAW, f'{scale}__{ENC[what]}.geojson')
    if not os.path.exists(p):
        print('missing', name)
        return []
    out = []
    for f in json.load(open(p))['features']:
        g = f.get('geometry')
        if not g or (name.endswith('_cov') and f['properties'].get('CATCOV', 'coverage available') != 'coverage available'):
            continue
        polys = [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates'] if g['type'] == 'MultiPolygon' else []
        for rings in polys:
            if not rings or len(rings[0]) < 3:
                continue
            a = np.asarray(rings[0], dtype='f8')
            out.append((a[:, 0].min(), a[:, 1].min(), a[:, 0].max(), a[:, 1].max(),
                        [np.asarray(r, dtype='f8') for r in rings]))
    print(f'{name}: {len(out)} polygons')
    return out


# (polygons, value) in paint order; value 1 = water, 0 = land
STEPS = []
for s in SCALES:
    STEPS.append((load(f'{s}_cov'), 0))
    STEPS.append((load(f'{s}_depare') + load(f'{s}_drgare') + load(f'{s}_unsare'), 1))
    STEPS.append((load(f'{s}_lndare'), 0))
    STEPS.append((load(f'{s}_river') + load(f'{s}_lake') + load(f'{s}_canal'), 1))


def paint(w, s, e, n, pxdeg, oversample=1):
    """Rasterize the mask for bbox (w,s,e,n): columns linear in lon, rows linear in Mercator Y."""
    W = round((e - w) * pxdeg) * oversample
    yN, yS = mercY(n), mercY(s)
    H = round((e - w) * pxdeg * (yN - yS) / ((e - w) * RAD)) * oversample
    img = Image.new('L', (W, H), 255)  # water outside every chart's coverage (Bahamas, open Gulf)
    d = ImageDraw.Draw(img)
    kx = W / (e - w)
    ky = H / (yN - yS)

    def pts(r):
        x = (r[:, 0] - w) * kx
        lat = np.clip(r[:, 1], -85, 85)
        y = (yN - np.log(np.tan(np.pi / 4 + lat * RAD / 2))) * ky
        return list(zip(x.tolist(), y.tolist()))

    for bw, bs, be, bn in LAND_BOXES:  # inland Georgia/Alabama, outside chart coverage
        if be > w and bw < e and bn > s and bs < n:
            r = np.array([[bw, bs], [be, bs], [be, bn], [bw, bn]], dtype='f8')
            d.polygon(pts(r), fill=0)
    for polys, val in STEPS:
        # Holes are not painted: holes in depth areas are islands (land areas, painted next) or
        # other depth areas and obstructions (still water), and painting them as land left
        # false specks offshore.
        fill = 255 if val else 0
        for x0, y0, x1, y1, rings in polys:
            if x1 < w or x0 > e or y1 < s or y0 > n:
                continue
            d.polygon(pts(rings[0]), fill=fill)
    return img


def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT):
        os.remove(os.path.join(OUT, f))
    tiles = []
    total = 0
    for ty in range(int(NORTH - SOUTH)):
        n = NORTH - ty
        for tx in range(int(EAST - WEST)):
            w = WEST + tx
            img = paint(w, n - 1, w + 1, n, FINE)
            a = np.asarray(img)
            frac = float((a > 127).mean())
            entry = {'tx': tx, 'ty': ty, 'bbox': [w, n - 1, w + 1, n], 'water': round(frac, 4)}
            if 0.0005 < frac < 0.9995:
                name = f'z_{tx}_{ty}.png'
                p = Image.frombytes('P', img.size, (a > 127).astype('u1').tobytes())
                p.putpalette([0, 0, 0, 255, 255, 255])
                p.save(os.path.join(OUT, name), optimize=True, bits=1, transparency=0)
                entry['f'] = name
                entry['w'], entry['h'] = img.size
                entry['bytes'] = os.path.getsize(os.path.join(OUT, name))
                total += entry['bytes']
            tiles.append(entry)
            print(tx, ty, f'water {frac:.3f}', entry.get('bytes', ''), flush=True)
    c = paint(WEST, SOUTH, EAST, NORTH, COARSE, COARSE_SS)
    c = c.resize((c.width // COARSE_SS, c.height // COARSE_SS), Image.BOX)
    rgba = Image.merge('LA', (Image.new('L', c.size, 255), c))
    rgba.save(os.path.join(OUT, 'coarse.png'), optimize=True)
    idx = {
        'version': 1,
        'source': 'NOAA ENC Direct land, depth, dredged, river, lake and canal areas (general, coastal, approach, harbour)',
        'bbox': [WEST, SOUTH, EAST, NORTH],
        'rows': 'Web Mercator',
        'fine_px_per_deg': FINE,
        'coarse': {'f': 'coarse.png', 'w': c.width, 'h': c.height, 'bytes': os.path.getsize(os.path.join(OUT, 'coarse.png'))},
        'tiles': tiles,
    }
    json.dump(idx, open(os.path.join(OUT, 'index.json'), 'w'), separators=(',', ':'))
    print(f'fine tiles: {sum(1 for t in tiles if "f" in t)}, {total / 1e6:.2f} MB; coarse {idx["coarse"]["bytes"] / 1e3:.0f} KB')


if __name__ == '__main__':
    main()
