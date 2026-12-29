#!/usr/bin/env python3
"""Build the statewide inshore habitat grid used by js/inshore*.js.

Inputs (downloaded once, see README "Inshore habitat data"):
  RAW/fwc/  seagrass.geojson oyster.geojson mangroves.geojson salt_marsh.geojson inlets.geojson
  RAW/enc/  {harbour,approach,coastal}_{depare,drgare,lndare,river,canal,slcons_line,slcons_point,slcons_area,
            bridge_line,bridge_area,pilpnt,morfac_point}.geojson, harbour_pylons_point.geojson
  data/structures.json (this repo) for nearshore artificial reefs

Output: data/inshore/index.json and data/inshore/t_<tx>_<ty>.bin (1 degree tiles).

Grid: 0.002 degree cells (about 200 m), north 31.5, west -88.5 (5000 x 4000).
Only "inshore" water is kept: charted water no deeper than 30 ft within 20 km of land,
or no deeper than 45 ft within 1.5 km of land, plus mapped seagrass and oyster beds and
charted river and canal areas near that water (depth unknown where the chart has no depth area).

Each tile file (little endian):
  uint32 R (number of runs), uint32 N (number of cells)
  R x (uint16 row, uint16 col0, uint16 len)   rows/cols are local to the tile (0..499)
  then one uint8 plane of N values per channel, in index.json "channels" order.

usage: python3 -I tools/build_inshore.py RAW_DIR REPO_DIR
       AREA=west python3 -I tools/build_inshore.py RAW_DIR REPO_DIR     (Alabama to Texas, docs/GULF-BAYS.md)

AREA=west works on 98.5 W to 86.5 W at once, so a reef on one side of 88.5 W counts for the water on the other. It writes
data/west/inshore/ (west of 88.5 W, read only when somebody looks there) and adds what Alabama has to the tiles of
data/inshore/ that are already there. No cell in Florida changes.
Its inputs come from tools/gulf_bays_2026_12/fetch.sh.
"""
import json
import math
import os
import struct
import sys
import time

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

IS_WEST = os.environ.get('AREA') == 'west'
NORTH, WEST, STEP = 31.5, (-98.5 if IS_WEST else -88.5), 0.002
W, H = (6000, 3000) if IS_WEST else (5000, 4000)
TILE = 500  # cells per tile side = 1 degree
LAT_M = STEP * 111_320
LON_M = STEP * 111_320 * math.cos(math.radians(29.3 if IS_WEST else 27.5))

RAW, REPO = sys.argv[1], sys.argv[2]
T0 = time.time()


def log(*a):
    print(f'[{time.time() - T0:6.1f}s]', *a, flush=True)


def load(path):
    p = os.path.join(RAW, path)
    if not os.path.exists(p):
        log('missing', path)
        return []
    with open(p) as f:
        return json.load(f).get('features', [])


def px(ring):
    return [((x - WEST) / STEP, (NORTH - y) / STEP) for x, y in ring]


def ring_area(r):
    a = 0.0
    for i in range(len(r) - 1):
        a += r[i][0] * r[i + 1][1] - r[i + 1][0] * r[i][1]
    return abs(a) / 2


def polys(geom):
    if not geom:
        return []
    t = geom['type']
    if t == 'Polygon':
        return [geom['coordinates']]
    if t == 'MultiPolygon':
        return geom['coordinates']
    return []


def lines(geom):
    if not geom:
        return []
    t = geom['type']
    if t == 'LineString':
        return [geom['coordinates']]
    if t == 'MultiLineString':
        return geom['coordinates']
    if t == 'Polygon':
        return geom['coordinates']
    if t == 'MultiPolygon':
        return [r for p in geom['coordinates'] for r in p]
    return []


def points(geom):
    if not geom:
        return []
    t = geom['type']
    if t == 'Point':
        return [geom['coordinates']]
    if t == 'MultiPoint':
        return geom['coordinates']
    return []


def new_mask():
    return Image.new('L', (W, H), 0)


def draw_polys(img, feats, value=255, holes=True):
    d = ImageDraw.Draw(img)
    for f in feats:
        for p in polys(f.get('geometry')):
            if len(p[0]) >= 3:
                d.polygon(px(p[0]), fill=value)
            if holes:
                for h in p[1:]:
                    if len(h) >= 3:
                        d.polygon(px(h), fill=0)


def draw_any(img, feats, value=255):
    """Polygons filled, lines drawn, points set (for small structures)."""
    d = ImageDraw.Draw(img)
    for f in feats:
        g = f.get('geometry')
        for p in polys(g):
            if len(p[0]) >= 3:
                d.polygon(px(p[0]), fill=value, outline=value)
        if g and g['type'] in ('LineString', 'MultiLineString'):
            for ln in lines(g):
                if len(ln) >= 2:
                    d.line(px(ln), fill=value, width=1)
        for pt in points(g):
            x, y = px([pt])[0]
            d.point((x, y), fill=value)


def arr(img):
    return np.asarray(img) > 0


def depth_ft(p):
    d1, d2 = p.get('DRVAL1'), p.get('DRVAL2')
    if d1 is None and d2 is None:
        return None
    if d1 is not None and d1 < 0:
        return 0.5  # dries at low tide
    if d2 is None or d2 > 1000:
        v = (d1 or 0) * 1.25 + 0.3
    elif d1 is None:
        v = d2 * 0.6
    else:
        v = (d1 + d2) / 2
    return max(0.5, min(60.0, v * 3.28084))


# ---------------------------------------------------------------------------
# Depth: coastal, then approach, then harbour (best detail wins). Land clears.
# ---------------------------------------------------------------------------
depth_img = Image.new('I', (W, H), 0)  # depth in tenths of a foot + 1; 0 = unknown; -1 = land
dd = ImageDraw.Draw(depth_img)
dredged = new_mask()
chart_img = Image.new('I', (W, H), 0)  # which chart each depth came from (AREA=west: no drop-off where two charts meet)
cd, chart_no = ImageDraw.Draw(chart_img), {}
for band in ('coastal', 'approach', 'harbour'):
    dep = load(f'enc/{band}_depare.geojson')
    items = []
    for f in dep:
        v = depth_ft(f.get('properties') or {})
        for p in polys(f.get('geometry')):
            if v is None or len(p[0]) < 3:
                continue
            pr = px(p[0])
            items.append((ring_area(pr), pr, [px(h) for h in p[1:] if len(h) >= 3], v,
                          chart_no.setdefault((f.get('properties') or {}).get('DSNM'), len(chart_no) + 1)))
    items.sort(key=lambda t: -t[0])
    for _, ext, holes, v, no in items:
        dd.polygon(ext, fill=int(round(v * 10)) + 1)
        cd.polygon(ext, fill=no)
        for h in holes:
            dd.polygon(h, fill=0)
    for f in load(f'enc/{band}_drgare.geojson'):
        d1 = (f.get('properties') or {}).get('DRVAL1')
        if d1 is None or d1 <= 0:
            continue
        v = max(0.5, min(60.0, d1 * 3.28084))
        for p in polys(f.get('geometry')):
            if len(p[0]) >= 3:
                dd.polygon(px(p[0]), fill=int(round(v * 10)) + 1)
                ImageDraw.Draw(dredged).polygon(px(p[0]), fill=255)
    for f in load(f'enc/{band}_lndare.geojson'):
        for p in polys(f.get('geometry')):
            if len(p[0]) >= 3:
                dd.polygon(px(p[0]), fill=-1)
                for h in p[1:]:
                    if len(h) >= 3:
                        dd.polygon(px(h), fill=0)
    log('depth band', band, len(items))

D = np.asarray(depth_img).astype(np.int32)
land = D == -1
water = D > 0
depth = np.where(water, (D - 1) / 10.0, np.nan).astype(np.float32)
log('water cells', int(water.sum()), 'land cells', int(land.sum()))

samp = (LAT_M, LON_M)
dist_land = ndimage.distance_transform_edt(~land, sampling=samp).astype(np.float32)
log('land distance done')
domain = water & (((depth <= 30) & (dist_land <= 20_000)) | ((depth <= 45) & (dist_land <= 1_500)))
log('inshore cells', int(domain.sum()))

# Waterways the depth fill above misses, kept where they are within 8 km of other inshore
# water so far-inland fresh water doesn't light up for saltwater fish:
# 1. charted river and canal areas with no depth area (depth unknown);
# 2. channels narrower than a 200 m cell (e.g. the ICW land cut from Pablo Creek to Palm
#    Valley, about 100 m wide): a polygon fill only marks cells whose center is inside, so these
#    left no cells at all. Cells their outline touches count, with the chart depth, where no
#    other water cell is within 300 m (so shorelines of bigger water don't grow).
UNKNOWN = 1_000_000
thin_img = Image.new('I', (W, H), 0)
td = ImageDraw.Draw(thin_img)
rv = new_mask()
for band in ('coastal', 'approach', 'harbour'):
    rivers = load(f'enc/{band}_river.geojson') + load(f'enc/{band}_canal.geojson')
    draw_polys(rv, rivers, holes=False)
    if band == 'coastal':
        continue
    for f in rivers:
        for p in polys(f.get('geometry')):
            if len(p[0]) >= 3:
                td.polygon(px(p[0]), fill=UNKNOWN, outline=UNKNOWN)
    for f in load(f'enc/{band}_depare.geojson'):
        v = depth_ft(f.get('properties') or {})
        if v is None:
            continue
        for p in polys(f.get('geometry')):
            if len(p[0]) >= 3:
                c = int(round(v * 10)) + 1
                td.polygon(px(p[0]), fill=c, outline=c)
    for f in load(f'enc/{band}_drgare.geojson'):
        d1 = (f.get('properties') or {}).get('DRVAL1')
        if d1 is None or d1 <= 0:
            continue
        c = int(round(max(0.5, min(60.0, d1 * 3.28084)) * 10)) + 1
        for p in polys(f.get('geometry')):
            if len(p[0]) >= 3:
                td.polygon(px(p[0]), fill=c, outline=c)
T = np.asarray(thin_img).astype(np.int64)
del thin_img, td
near_domain = ndimage.distance_transform_edt(~domain, sampling=samp) <= 8_000
far_from_water = ndimage.distance_transform_edt(~water, sampling=samp) > 300
river_add = arr(rv) & ~water & near_domain
thin_add = (T > 0) & ~water & ~river_add & far_from_water & near_domain
del rv, near_domain, far_from_water
depth = np.where(thin_add & (T < UNKNOWN), (T - 1) / 10.0, depth).astype(np.float32)
domain = domain | river_add | thin_add
log('river and canal cells added without chart depth', int(river_add.sum()))
log('narrow channel cells added', int(thin_add.sum()))
del T

# ---------------------------------------------------------------------------
# Habitat masks
# ---------------------------------------------------------------------------
if IS_WEST:
    sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gulf_bays_2026_12'))
    import habitat  # noqa: E402  (the four states' own maps)
    grass_dense, grass_patchy, oyster, marsh = habitat.masks(RAW, sys.modules[__name__])
else:
    sg = load('fwc/seagrass.geojson')
    grass_dense, grass_patchy = new_mask(), new_mask()
    draw_polys(grass_patchy, [f for f in sg if (f['properties'].get('SEAGRASS') or '').startswith('Dis')])
    draw_polys(grass_dense, [f for f in sg if (f['properties'].get('SEAGRASS') or '').startswith('Con')])
    grass_dense, grass_patchy = arr(grass_dense), arr(grass_patchy)
    del sg
    log('seagrass', int(grass_dense.sum()), int(grass_patchy.sum()))

    oy = new_mask()
    draw_any(oy, load('fwc/oyster.geojson'))
    oyster = arr(oy)
    log('oyster', int(oyster.sum()))

    mm = new_mask()
    draw_any(mm, load('fwc/mangroves.geojson'))
    draw_any(mm, load('fwc/salt_marsh.geojson'))
    marsh = arr(mm)
    log('marsh', int(marsh.sum()))

DOCK = {'pier', 'promenade pier', 'wharf', 'fender', 'solid face wharf', 'open face wharf', 'pier (jetty)'}
HARD = {'breakwater', 'groin', 'groyne', 'mole', 'training wall', 'rip rap', 'revetment', 'sea wall', 'seawall'}
docks_i, hard_i, bridge_i = new_mask(), new_mask(), new_mask()
for band in ('harbour', 'approach', 'coastal'):
    for kind in ('slcons_line', 'slcons_point', 'slcons_area'):
        feats = load(f'enc/{band}_{kind}.geojson')
        cat = lambda f: (f.get('properties') or {}).get('CATSLC') or ''
        draw_any(docks_i, [f for f in feats if cat(f).lower() in DOCK])
        draw_any(hard_i, [f for f in feats if cat(f).lower() in HARD
                          or ((f.get('properties') or {}).get('CONDTN') in (2, '2', 'ruined') and cat(f).lower() not in DOCK)])
    draw_any(docks_i, load(f'enc/{band}_pilpnt.geojson'))
    draw_any(docks_i, [f for f in load(f'enc/{band}_morfac_point.geojson')
                       if (f.get('properties') or {}).get('CATMOR') in ('dolphin', 'bollard', 'post or pile', 'pile')])
    draw_any(bridge_i, load(f'enc/{band}_bridge_line.geojson'))
    draw_any(bridge_i, load(f'enc/{band}_bridge_area.geojson'))
draw_any(bridge_i, [f for f in load('enc/harbour_pylons_point.geojson')
                    if 'bridge' in str((f.get('properties') or {}).get('CATPYL') or '').lower()])
# nearshore artificial reefs and wrecks from the structure database (charted, public)
try:
    with open(os.path.join(REPO, 'data/structures.json')) as f:
        st = json.load(f)['features']
    near = [f for f in st if (f['properties'].get('depth_ft') or f['properties'].get('depth_est_ft') or 999) <= 40]
    draw_any(hard_i, near)
    log('nearshore structures', len(near))
except Exception as e:  # noqa: BLE001
    log('structures skipped', e)
# NOAA codes the rock jetties at Mayport, Fernandina, Destin and Panama City as CATSLC "pier"; count them as rock too
# (tools/inshore_patches/*_jetties.geojson, from fetch_ne_jetties.py)
_patch = [os.path.join(REPO, 'tools/inshore_patches', f) for f in ('ne_jetties.geojson', 'pan_jetties.geojson')]
_patch_feats = [f for p in _patch if os.path.exists(p) for f in json.load(open(p))['features']]
draw_any(hard_i, [f for f in _patch_feats if f['properties'].get('kind') == 'jetty'])
if IS_WEST:
    rock = habitat.jetties([f for band in ('harbour', 'approach') for f in load(f'enc/{band}_slcons_line.geojson')])
    draw_any(hard_i, rock)
    log('jetties the charts code as piers', len(rock))
docks, hard, bridges = arr(docks_i), arr(hard_i), arr(bridge_i)
log('docks', int(docks.sum()), 'hard', int(hard.sum()), 'bridges', int(bridges.sum()))

inl = new_mask()
draw_any(inl, load('fwc/inlets.geojson') if not IS_WEST else [
    {'geometry': {'type': 'Point', 'coordinates': [x, y]}} for _, x, y, _j in habitat.passes()])
draw_any(inl, [f for f in _patch_feats if f['properties'].get('kind') == 'inlet'])  # St Marys Entrance
inlets = arr(inl)

# channel edges: a fast depth change next to the cell (3 x 3 window), or a dredged channel border
dfill = np.where(water, depth, np.nan)
# Chart depths are band midpoints (3-6 ft band ~4.4 ft, 6-12 ft ~8.9 ft, 12-18 ft ~14.8 ft), so one
# band step is not a drop-off. Count a cell when a direct neighbour (about 200 m away) is at least
# 6 ft deeper or shallower: a flat next to 12+ ft, a drying bar next to 6-12 ft, or a deep channel wall.
cross = np.array([[0, 1, 0], [1, 1, 1], [0, 1, 0]], bool)
if IS_WEST:
    habitat.same_chart(sys.modules[__name__])
dmax = ndimage.maximum_filter(np.nan_to_num(dfill, nan=-1), footprint=cross)
dmin = ndimage.minimum_filter(np.nan_to_num(dfill, nan=999), footprint=cross)
dr = arr(dredged)
dr_edge = dr & ~ndimage.binary_erosion(dr)
if IS_WEST:
    dmax, dmin = NEAR_MAX, NEAR_MIN
edge = water & ((((dmax - depth) >= 6) | ((depth - dmin) >= 6)) & (dmax >= 6) | dr_edge)
log('channel edge cells', int(edge.sum()))


def dist(mask):
    if not mask.any():
        return np.full((H, W), np.inf, np.float32)
    return ndimage.distance_transform_edt(~mask, sampling=samp).astype(np.float32)


def q(d, unit):
    v = np.floor(d / unit)
    return np.where(np.isfinite(v), np.minimum(v, 254), 255).astype(np.uint8)


grass_any = grass_dense | grass_patchy
# mapped seagrass and oyster beds are water even where the chart has no depth area
# (newer surveys than the chart, or a shallow cove charted as marsh); depth stays unknown
extra = (grass_any | oyster) & ~domain & (dist_land <= 20_000)
if IS_WEST:
    extra |= habitat.marsh_water(sys.modules[__name__], domain | extra)
log('habitat cells added without chart depth', int(extra.sum()))
depth = np.where(extra, np.nan, depth)
domain = domain | extra
if IS_WEST:
    fresh = habitat.fresh(sys.modules[__name__])
    domain &= ~fresh
channels = {}
channels['depth'] = np.where(domain & np.isfinite(depth), np.minimum(np.round(np.nan_to_num(depth) * 4), 254), 255).astype(np.uint8)
channels['grass'] = (grass_dense * 2 + (grass_patchy & ~grass_dense) * 1).astype(np.uint8)
for name, mask, unit in (('seagrass', grass_any, 20), ('oyster', oyster, 20), ('marsh_edge', marsh, 20),
                         ('docks', docks, 20), ('bridges', bridges, 20), ('hard_structure', hard, 20),
                         ('channel_edge', edge, 20), ('inlet', inlets, 50)):
    channels[name] = q(dist(mask), unit)
    log('distance', name)

if IS_WEST:
    import tiles  # noqa: E402
    tiles.write(REPO, sys.modules[__name__])
    raise SystemExit

# ---------------------------------------------------------------------------
# Write tiles
# ---------------------------------------------------------------------------
out = os.path.join(REPO, 'data/inshore')
os.makedirs(out, exist_ok=True)
for f in os.listdir(out):
    if f.endswith('.bin'):
        os.remove(os.path.join(out, f))
order = ['depth', 'grass', 'seagrass', 'oyster', 'marsh_edge', 'docks', 'bridges', 'hard_structure', 'channel_edge', 'inlet']
tiles = []
total = 0
for ty in range(H // TILE):
    for tx in range(W // TILE):
        sl = (slice(ty * TILE, (ty + 1) * TILE), slice(tx * TILE, (tx + 1) * TILE))
        dm = domain[sl]
        n = int(dm.sum())
        if n == 0:
            continue
        runs = []
        for r in range(TILE):
            row = dm[r]
            if not row.any():
                continue
            padded = np.concatenate([[False], row, [False]])
            ch = np.flatnonzero(padded[1:] != padded[:-1])
            for a, b in zip(ch[0::2], ch[1::2]):
                runs.append((r, a, b - a))
        buf = bytearray(struct.pack('<II', len(runs), n))
        buf += np.array(runs, dtype='<u2').tobytes()
        for c in order:
            buf += channels[c][sl][dm].tobytes()
        name = f't_{tx}_{ty}.bin'
        with open(os.path.join(out, name), 'wb') as f:
            f.write(buf)
        w = WEST + tx * TILE * STEP
        nth = NORTH - ty * TILE * STEP
        tiles.append({'f': name, 'tx': tx, 'ty': ty, 'bbox': [round(w, 3), round(nth - 1, 3), round(w + 1, 3), round(nth, 3)], 'n': n, 'bytes': len(buf)})
        total += n
index = {
    'version': 1,
    'built': time.strftime('%Y-%m-%d'),
    'grid': {'north': NORTH, 'west': WEST, 'step': STEP, 'width': W, 'height': H, 'tile': TILE},
    'channels': order,
    'units': {'depth': 'feet x 4 (255 = unknown)', 'grass': '0 none, 1 patchy, 2 dense (inside a mapped bed)',
              'distance': 'meters / 20, 254 = 5 km or more, 255 = none (inlet: meters / 50)'},
    'dist_unit_m': {k: (50 if k == 'inlet' else 20) for k in order[2:]},
    'cells': total,
    'tiles': tiles,
    'sources': [
        'FWC-FWRI Seagrass Habitat in Florida (statewide compilation, Aug 2026)',
        'FWC-FWRI Oyster Beds in Florida (Feb 2026)',
        'FWC Mangrove and Salt Marsh compilations (water management district land cover)',
        'FWC-FWRI Inlets and Passes in Florida',
        'NOAA ENC Direct (harbour, approach, coastal): depth areas, dredged areas, land, river and canal areas, shoreline construction, bridges, pilings',
    ],
    'note': 'Fishing aid only. Not for navigation. Habitat data courtesy of FWC-FWRI and NOAA.',
}
with open(os.path.join(out, 'index.json'), 'w') as f:
    json.dump(index, f, separators=(',', ':'))
log('tiles', len(tiles), 'cells', total, 'MB', round(sum(t['bytes'] for t in tiles) / 1e6, 1))
