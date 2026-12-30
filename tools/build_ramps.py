#!/usr/bin/env python3
"""Build the boat ramp data for Plan > Best ramp (js/ramps.js).

What it makes:
  data/ramps.json    saltwater trailer ramps from the FWC Florida Boat Ramp Inventory, with a ramp
                     quality score, what it has (lanes, parking, docks, restrooms, lights, fee, hours),
                     washdown / fish-cleaning notes from data/ramp-extras.json, and, for each ramp,
                     how far it is BY WATER to the fishing water around it:
                       near  = 0.01-degree hot spot cells within NEAR_NM by water: base64 of byte triplets
                               (dx, dy as int8 cells from the ramp's cell, distance in tenths of nm as uint8)
                       exits = open-water blocks the ramp reaches first,   [block index, tenths of nm]
                               one or more per open-water area (through each inlet or pass that is
                               a sensible way out). The app runs a distance search across open water
                               from the fish's best spots and adds the ramp-to-exit distance.
  data/ramps-sea.bin open-water areas on the 0.02-degree block grid, run-length coded
                     (Uint16 pairs: area id, run length; area 0 = not open water).

How "by water" is measured: the water outline (data/water, NOAA ENC charts, ~50 m) is pooled to a
~100 m routing grid that keeps narrow creeks, canals and the ICW open; distances follow water only
(skimage MCP_Geometric). "Open water" = water at least ~1 km from any land, so the ocean, the Gulf
and the big bays; long lagoons and rivers are not, which is what keeps a lagoon ramp from
"cutting across" a barrier island to the ocean.

Fishing aid only. Not for navigation: these are planning distances, not routes to steer.

usage: python3 -I tools/build_ramps.py REPO_DIR [RAW_RAMPS_GEOJSON ...]
  With no raw files it downloads the FWC inventory (gis.myfwc.com, public, CORS open).
needs: numpy, pillow, scipy, scikit-image (tools/requirements.txt)
"""
import base64
import json
import math
import os
import re
import sys
import time
import urllib.request

import numpy as np
from PIL import Image
from scipy import ndimage
from skimage.graph import MCP_Geometric

NORTH, SOUTH, WEST, EAST = 31.5, 23.5, -88.5, -78.5
R = 1000                # routing grid px per degree (0.001 deg, ~100 m)
POOL = 2                # fine water px (2000/deg) per routing px: any water in the 2x2 keeps the cell open
BLK = 0.02              # block grid step (deg) shared with the app
CELL = 0.01             # hot spot grid step (js/hotspot-engine.js GRID)
BW, BH = int(round((EAST - WEST) / BLK)) + 1, int(round((NORTH - SOUTH) / BLK)) + 1   # 501 x 401
OPEN_KM = 1.0           # open water = this far from land
NEAR_NM = 8.0           # near list radius by water
EXIT_MAX_NM = 40.0      # farthest exit kept (a ramp 40+ nm by water from open water is not an offshore ramp)
MAX_EXITS = 6
SNAP_M = 800            # ramp point should be this close to charted water
SNAP_FAR_M = 3500       # ...or this close, with the gap added as an estimate (creeks the charts leave out)
WIN_LAT, WIN_LON = 0.75, 0.85   # routing window around each ramp (deg)
FWC = ('https://gis.myfwc.com/mapping/rest/services/Open_Data/FWC_Florida_Boat_Ramp_Inventory/MapServer/4/query'
       '?where=1%3D1&outFields=*&outSR=4326&orderByFields=OBJECTID&resultRecordCount=1500&f=geojson&resultOffset=')
FWC_PAGE = 'https://myfwc.com/boating/boat-ramps/'
NM_PER_DEG = 60.0


def lat_to_merc_y(lat):
    return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))


def load_water(repo):
    """Routing grid (H x W bool, row 0 = NORTH, lat-lon rows) from data/water."""
    wd = os.path.join(repo, 'data', 'water')
    idx = json.load(open(os.path.join(wd, 'index.json')))
    W, H = int((EAST - WEST) * R), int((NORTH - SOUTH) * R)
    grid = np.zeros((H, W), bool)
    # coarse (whole region, Mercator rows, soft alpha) fills tiles that have no fine file
    co = np.array(Image.open(os.path.join(wd, idx['coarse']['f'])).convert('RGBA'))[:, :, 3] > 127
    ch, cw = co.shape
    yN, yS = lat_to_merc_y(NORTH), lat_to_merc_y(SOUTH)
    lats = NORTH - (np.arange(H) + 0.5) / R
    my = np.log(np.tan(np.pi / 4 + np.radians(lats) / 2))
    crow = np.clip(((yN - my) / (yN - yS) * ch).astype(int), 0, ch - 1)
    ccol = np.clip(((np.arange(W) + 0.5) / R / (EAST - WEST) * cw).astype(int), 0, cw - 1)
    grid[:] = co[crow][:, ccol]
    for t in idx['tiles']:
        w0, s0, e0, n0 = t['bbox']
        r0 = int(round((NORTH - n0) * R)); c0 = int(round((w0 - WEST) * R))
        if 'f' not in t:   # tile that is all water or all land
            grid[r0:r0 + int(round((n0 - s0) * R)), c0:c0 + int(round((e0 - w0) * R))] = t.get('water', 0) >= 0.5
            continue
        a = np.array(Image.open(os.path.join(wd, t['f'])).convert('RGBA'))[:, :, 3] > 127
        h, w = a.shape
        a = a.reshape(h, w // POOL, POOL).any(2)                     # pool columns
        ty0, ty1 = lat_to_merc_y(n0), lat_to_merc_y(s0)
        rl = np.degrees(2 * np.arctan(np.exp(ty0 - (np.arange(h) + 0.5) / h * (ty0 - ty1))) - np.pi / 2)
        rr = np.clip(((n0 - rl) * R).astype(int), 0, int((n0 - s0) * R) - 1)   # routing row inside tile
        starts = np.r_[0, np.nonzero(np.diff(rr))[0] + 1]
        pooled = np.logical_or.reduceat(a, starts, axis=0)
        grid[r0 + rr[starts], c0:c0 + pooled.shape[1]] = pooled
    return grid


def open_areas(water):
    """Open water on the block grid: label id per block (0 = not open)."""
    rad = int(round(OPEN_KM / (111.0 / R)))
    yy, xx = np.mgrid[-rad:rad + 1, -rad:rad + 1]
    disk = xx * xx + yy * yy <= rad * rad
    land = ~water
    near_land = ndimage.binary_dilation(land, structure=disk)
    open_r = water & ~near_land
    blk = np.zeros((BH, BW), bool)
    for by in range(BH):
        r = int(round((NORTH - (NORTH - by * BLK)) * R))
        if r >= open_r.shape[0]: continue
        cols = np.clip(np.round((np.arange(BW) * BLK) * R).astype(int), 0, open_r.shape[1] - 1)
        blk[by] = open_r[min(r, open_r.shape[0] - 1), cols]
    lab, n = ndimage.label(blk, structure=[[0, 1, 0], [1, 1, 1], [0, 1, 0]])
    sizes = np.bincount(lab.ravel())
    # drop tiny open patches (ponds in marsh, lake middles): under 4 blocks
    for i in range(1, n + 1):
        if sizes[i] < 4: lab[lab == i] = 0
    return lab


def rle(lab):
    flat = lab.ravel().astype(np.uint16)
    out = []
    i = 0
    n = len(flat)
    while i < n:
        v = flat[i]; j = i
        while j < n and flat[j] == v and j - i < 65535: j += 1
        out += [int(v), j - i]; i = j
    return np.array(out, '<u2').tobytes()


def clean(s):
    return re.sub(r'\s+', ' ', str(s or '')).strip()


def cond_val(s):
    s = clean(s).lower()
    if not s or s == 'unknown': return None
    if 'excellent' in s: return 1.0
    if s.startswith('good'): return 0.85
    if s in ('average', 'ok', 'fair'): return 0.6
    if 'repair' in s: return 0.35
    if 'not recommended' in s: return 0.0
    if 'rough' in s or 'poor' in s: return 0.2
    return None


def quality(p):
    """0..100 from FWC's own inspection fields. Unknowns count as middling, not as bad."""
    parts = []
    c = cond_val(p['RampCondition'])
    lanes = p['TotalLanes'] or 0
    tr = p['Trailer']
    dock = clean(p['DockType']).lower()
    rest = clean(p['RestroomType']).lower()
    surf = clean(p['RampSurface']).lower()
    q = 0.30 * (c if c is not None else 0.6)
    q += 0.20 * (1.0 if lanes >= 3 else 0.8 if lanes == 2 else 0.5 if lanes == 1 else 0.4)
    q += 0.20 * (0.5 if tr is None else 0.15 if tr == 0 else 0.5 if tr < 10 else 0.8 if tr < 30 else 1.0)
    has_dock = dock and not dock.startswith('no') and dock not in ('none', 'unknown')
    q += 0.15 * (1.0 if has_dock else 0.6 if (not dock or dock == 'unknown') else 0.35)
    q += 0.10 * (1.0 if 'flush' in rest else 0.7 if ('portable' in rest or 'compost' in rest) else 0.5 if (not rest or rest == 'unknown') else 0.25)
    q += 0.05 * (1.0 if 'Lighting' in (p['Amenities'] or '') else 0.4)
    if surf and 'concrete' not in surf and surf != 'unknown': q *= 0.6   # sand / gravel / shoreline launches
    return round(q * 100)


def small_boats_only(p):
    t = (clean(p['RampName']) + ' ' + clean(p['RampStatusComments']) + ' ' + clean(p['OperationalComments'])).lower()
    surf = clean(p['RampSurface']).lower()
    return bool(re.search(r'small boats? only|very small|primitive|kayak|canoe|jon ?boat', t)) or (surf and 'concrete' not in surf and surf != 'unknown')


def fetch_raw():
    feats = []
    for off in (0, 1500, 3000):
        with urllib.request.urlopen(FWC + str(off), timeout=120) as r:
            fc = json.load(r)
        feats += fc.get('features', [])
        if len(fc.get('features', [])) < 1500: break
    return feats


def keep(p):
    if (p.get('StateCode') or 'FL') != 'FL': return False
    if p['WaterType'] != 'Salt or Brackish Water': return False
    if p['RampType'] not in ('Stand Alone Ramp', 'Boat Ramp Within Marina'): return False
    if 'General Public' not in (p['AccessType'] or ''): return False
    if p['Status'] in ('Permanently Closed', 'Destroyed'): return False
    if cond_val(p['RampCondition']) == 0.0: return False
    return True


def snap_to_water(water, lat, lon):
    """(row, col, gap in nm) of the water a ramp or dock sits on, or None. Nearest water that is part of real open
    water, not a pond by the parking lot: its patch must touch the edge of a ~0.1 deg box around the point or be big.
    gap = a creek or canal the charts don't draw as water, x1.4 for bends; add it to every distance."""
    snap, snap_far = (int(math.ceil(m / (111000.0 / R))) for m in (SNAP_M, SNAP_FAR_M))
    r, c = int((NORTH - lat) * R), int((lon - WEST) * R)
    if not water[max(0, r - snap):r + snap + 1, max(0, c - snap):c + snap + 1].any(): return None
    L = int(0.1 * R)
    lr0, lc0 = max(0, r - L), max(0, c - L)
    loc = water[lr0:r + L + 1, lc0:c + L + 1]
    llab, _ = ndimage.label(loc, structure=np.ones((3, 3)))
    sizes = np.bincount(llab.ravel())
    edge = set(np.unique(np.r_[llab[0], llab[-1], llab[:, 0], llab[:, -1]])) - {0}
    good = np.isin(llab, [i for i in range(1, len(sizes)) if i in edge or sizes[i] > 4000])
    for sn in (snap, snap_far):
        yy, xx = np.nonzero(good[max(0, r - lr0 - sn):r - lr0 + sn + 1, max(0, c - lc0 - sn):c - lc0 + sn + 1])
        if len(yy): break
    if not len(yy): return None
    oy, ox = max(0, r - lr0 - sn) + lr0, max(0, c - lc0 - sn) + lc0
    k = np.argmin((yy + oy - r) ** 2 + (xx + ox - c) ** 2)
    sr, sc = yy[k] + oy, xx[k] + ox
    gap = 0.0 if sn == snap else 1.4 * math.hypot((sr - r) / R * NM_PER_DEG, (sc - c) / R * NM_PER_DEG * math.cos(math.radians(lat)))
    return sr, sc, gap


def apply_barriers(water, barriers):
    """data/ramp-barriers.json: places a boat must not be routed through become land, real channels the outline leaves out become water."""
    for bline, is_water in [(b, True) for b in barriers.get('open', [])] + [(b, False) for b in barriers.get('blocked', [])]:
        for (x0, y0), (x1, y1) in zip(bline['line'], bline['line'][1:]):
            n = int(max(abs(x1 - x0), abs(y1 - y0)) * R * 2) + 2
            for t in np.linspace(0, 1, n):
                rr_, cc_ = int(round((NORTH - (y0 + (y1 - y0) * t)) * R)), int(round((x0 + (x1 - x0) * t - WEST) * R))
                water[rr_ - 1:rr_ + 2, cc_ - 1:cc_ + 2] = is_water   # 3 px thick so diagonal steps can't slip through
        print('opened:' if is_water else 'blocked:', bline['name'])


def main():
    repo = sys.argv[1]
    raw = sys.argv[2:]
    t0 = time.time()
    if raw:
        feats = []
        for f in raw: feats += json.load(open(f))['features']
    else:
        feats = fetch_raw()
    print('FWC ramps:', len(feats))
    extras = json.load(open(os.path.join(repo, 'data', 'ramp-extras.json')))
    ext_by_id = {e['fwc_id']: e for e in extras['ramps'] if e.get('fwc_id')}

    water = load_water(repo)
    H, W = water.shape
    barriers = json.load(open(os.path.join(repo, 'data', 'ramp-barriers.json')))
    apply_barriers(water, barriers)
    print('routing grid', W, H, 'water %.2f' % water.mean(), '%.0fs' % (time.time() - t0))
    lab = open_areas(water)
    # hot spot cells the engine can score (depth grid > 0, same lookup as js/hotspot-worker.js)
    dh = json.load(open(os.path.join(repo, 'data', 'depth.json')))
    dep = np.fromfile(os.path.join(repo, 'data', 'depth.bin'), '<u2').reshape(dh['height'], dh['width'])
    GW, GH = int(round((EAST - WEST) / CELL)) + 1, int(round((NORTH - SOUTH) / CELL)) + 1
    drow = np.clip(np.round((dh['north'] - (NORTH - np.arange(GH) * CELL)) * (dh['height'] - 1) / (dh['north'] - dh['south'])).astype(int), 0, dh['height'] - 1)
    dcol = np.clip(np.round(((WEST + np.arange(GW) * CELL) - dh['west']) * (dh['width'] - 1) / (dh['east'] - dh['west'])).astype(int), 0, dh['width'] - 1)
    scorable = dep[drow][:, dcol] > 0
    print('open-water areas:', len(np.unique(lab)) - 1)

    ramps, dropped = [], {'filter': 0, 'no_water': 0}
    seen_ids = set()   # FWC lists a few ramps twice (same id, two water body names, e.g. Philippe Park)
    for f in feats:
        p = f['properties']
        if not keep(p): dropped['filter'] += 1; continue
        if p.get('RampID') in seen_ids: dropped['filter'] += 1; continue
        seen_ids.add(p.get('RampID'))
        lat, lon = p['Latitude'], p['Longitude']
        if f.get('geometry') and f['geometry'].get('coordinates'):
            lon, lat = f['geometry']['coordinates'][:2]
        if not (SOUTH < lat < NORTH and WEST < lon < EAST): dropped['filter'] += 1; continue
        at = snap_to_water(water, lat, lon)
        if at is None: dropped['no_water'] += 1; continue
        sr, sc, gap = at
        # routing window
        r0, r1 = max(0, sr - int(WIN_LAT * R)), min(H, sr + int(WIN_LAT * R) + 1)
        c0, c1 = max(0, sc - int(WIN_LON * R)), min(W, sc + int(WIN_LON * R) + 1)
        win = water[r0:r1, c0:c1]
        cost = np.where(win, 1.0, np.inf)
        dy = NM_PER_DEG / R
        dx = NM_PER_DEG / R * math.cos(math.radians(lat))
        m = MCP_Geometric(cost, sampling=(dy, dx), fully_connected=True)
        cum, _ = m.find_costs([(sr - r0, sc - c0)])
        cum[~np.isfinite(cum)] = np.inf
        cum += gap
        # near list: every 0.01-degree hot spot cell within NEAR_NM by water. Distance is the
        # shortest to water within ~1 routing px of the cell centre, so a cell across a thin barrier
        # island never borrows the lagoon's distance.
        cmin = ndimage.minimum_filter(cum, size=3, mode='constant', cval=np.inf)
        near = []
        gy0, gy1 = int(math.ceil(r0 / (R * CELL))), int((r1 - 1) / (R * CELL))
        gx0, gx1 = int(math.ceil(c0 / (R * CELL))), int((c1 - 1) / (R * CELL))
        gys = np.arange(gy0, gy1 + 1); gxs = np.arange(gx0, gx1 + 1)
        rr = np.round(gys * CELL * R).astype(int) - r0
        cc = np.round(gxs * CELL * R).astype(int) - c0
        ok_r = (rr >= 0) & (rr < cum.shape[0]); ok_c = (cc >= 0) & (cc < cum.shape[1])
        gys, rr = gys[ok_r], rr[ok_r]; gxs, cc = gxs[ok_c], cc[ok_c]
        samp = cmin[rr][:, cc]
        gry, grx = int(round((NORTH - lat) / CELL)), int(round((lon - WEST) / CELL))
        yy, xx = np.nonzero((samp <= NEAR_NM) & scorable[gys][:, gxs])
        for y, x in zip(yy, xx):
            dxc, dyc = int(gxs[x]) - grx, int(gys[y]) - gry
            if abs(dxc) < 128 and abs(dyc) < 128:
                near.append([dxc, dyc, int(round(samp[y, x] * 10))])
        # exits: open-water blocks (0.02 deg). Distance is to the block CENTRE, which is open water at
        # least ~1 km from land, so a lagoon or ICW corner of the same block can't leak into it
        bmin = cmin
        bys = np.arange(int(math.ceil(r0 / (R * BLK))), int((r1 - 1) / (R * BLK)) + 1)
        bxs = np.arange(int(math.ceil(c0 / (R * BLK))), int((c1 - 1) / (R * BLK)) + 1)
        brr = np.round(bys * BLK * R).astype(int) - r0; bcc = np.round(bxs * BLK * R).astype(int) - c0
        okr = (brr >= 0) & (brr < cum.shape[0]) & (bys < BH); okc = (bcc >= 0) & (bcc < cum.shape[1]) & (bxs < BW)
        bys, brr, bxs, bcc = bys[okr], brr[okr], bxs[okc], bcc[okc]
        bs_ = bmin[brr][:, bcc]
        sub_lab = lab[bys][:, bxs]
        yy, xx = np.nonzero((sub_lab > 0) & (bs_ <= EXIT_MAX_NM))
        cand = [(float(bs_[y, x]), int(bys[y]), int(bxs[x]), int(sub_lab[y, x])) for y, x in zip(yy, xx)]
        cand.sort()
        exits = []
        for d, by, bx, a in cand:
            blat, blon = NORTH - by * BLK, WEST + bx * BLK
            dom = False
            for e in exits:
                if e[3] != a: continue
                elat, elon = NORTH - e[1] * BLK, WEST + e[2] * BLK
                s = math.hypot((blat - elat) * 60, (blon - elon) * 60 * math.cos(math.radians(blat)))
                if e[0] + s <= d * 1.0 + 1.0: dom = True; break
            if not dom:
                exits.append((d, by, bx, a))
                if len(exits) >= MAX_EXITS: break
        if not near and not exits: dropped['no_water'] += 1; continue
        e = ext_by_id.get(p['RampID'], {})
        # ramp-extras overrides for water the charts can't see (for example a dam): "no_sea_route" drops
        # every exit, "near_box" [west, south, east, north] keeps only the nearby cells inside that box
        if e.get('no_sea_route'): exits = []
        if e.get('near_box'):
            w_, s_, e_, n_ = e['near_box']
            near = [c for c in near if w_ <= WEST + (grx + c[0]) * CELL <= e_ and s_ <= NORTH - (gry + c[1]) * CELL <= n_]
        for k_, v_ in (e.get('fix') or {}).items(): p[k_] = v_
        fee = clean(p['isFeeRequired'])
        rec = {
            'id': p['RampID'], 'name': clean(p['RampName']), 'lat': round(lat, 5), 'lon': round(lon, 5),
            'city': clean(p['City']).title(), 'county': clean(p['County']).title(), 'water': clean(p['WaterBodyName']),
            'q': quality(p),
            'cond': clean(p['RampCondition']) or None, 'lanes': p['TotalLanes'] or None, 'trailers': p['Trailer'],
            'dock': clean(p['DockType']) or None, 'restroom': clean(p['RestroomType']) or None,
            'lights': 'Lighting' in (p['Amenities'] or ''), 'surface': clean(p['RampSurface']) or None,
            'fee': fee or None, 'feeAmt': p['FeeAmount'] or None, 'rate': clean(p['Rate']) or None,
            'hours': clean(p['Hours']) or None, 'marina': p['RampType'] == 'Boat Ramp Within Marina',
            'closed': p['Status'] != 'Open for Business', 'status': clean(p['Status']),
            'statusNote': clean(p['RampStatusComments'] or p['OperationalComments'])[:200] or None,
            'small': small_boats_only(p) or bool(e.get('small_boats')), 'approx': round(gap, 1) or None, 'url': clean(p['URL']) or None,
            'closedUntil': e.get('closed_until'), **({'closedFrom': e['closed_from']} if e.get('closed_from') else {}), 'note2': e.get('status_note'),
            'keysBay': clean(p['County']).upper() == 'MONROE' and bool(re.search(r'florida bay|gulf|bay ?side|buttonwood|blackwater sound|barnes sound|card sound', clean(p['WaterBodyName']).lower()))
                       and not re.search(r'hawk channel|atlantic|ocean', clean(p['WaterBodyName']).lower()),
            'washdown': e.get('washdown'), 'fishClean': e.get('fish_cleaning'), 'extraSrc': e.get('source'),
            'near': base64.b64encode(np.array(near, np.int16).astype(np.int8).tobytes() if near else b'').decode(), 'exits': [[by * BW + bx, int(round(d * 10))] for d, by, bx, a in exits],
        }
        ramps.append(rec)
    print('kept', len(ramps), 'dropped', dropped, '%.0fs' % (time.time() - t0))
    out = {
        'version': 1,
        'built': time.strftime('%Y-%m-%d'),
        'source': 'FWC Florida Boat Ramp Inventory (gis.myfwc.com Open_Data/FWC_Florida_Boat_Ramp_Inventory), '
                  'saltwater trailer ramps open to the public; distances by water over the NOAA ENC water outline',
        'source_page': FWC_PAGE,
        'blocks': {'north': NORTH, 'west': WEST, 'step': BLK, 'width': BW, 'height': BH},
        'near_nm': NEAR_NM,
        'ratings_note': 'No free public source of boat ramp ratings allows reuse. Ramp quality comes from FWC\'s own '
                        'inspection fields (condition, lanes, trailer parking, docks, restrooms, lights).',
        'washdown_note': extras.get('note', ''),
        'caution': barriers.get('caution', []), 'keys_bayside_text': barriers.get('keys_bayside_text', ''),
        'ramps': ramps,
    }
    with open(os.path.join(repo, 'data', 'ramps.json'), 'w') as fh:
        json.dump(out, fh, separators=(',', ':'))
    with open(os.path.join(repo, 'data', 'ramps-sea.bin'), 'wb') as fh:
        fh.write(rle(lab))
    print('wrote data/ramps.json', os.path.getsize(os.path.join(repo, 'data', 'ramps.json')), 'bytes;',
          'ramps-sea.bin', os.path.getsize(os.path.join(repo, 'data', 'ramps-sea.bin')))


if __name__ == '__main__':
    main()
