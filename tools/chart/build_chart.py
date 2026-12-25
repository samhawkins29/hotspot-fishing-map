"""Turn NOAA's chart data (tools/chart/fetch_enc.py) into the app's own chart: data/chart/.

usage: python3 tools/chart/build_chart.py RAW_DIR OUT_DIR [--tippecanoe PATH] [--work DIR]
needs: shapely, numpy, and tippecanoe (https://github.com/felt/tippecanoe)

1. NOAA draws every place several times, from ocean charts (band 1) to harbor charts (band 5, 6). Zooming in moves to the
   next, more detailed one: TAKEOVER says from which zoom. The coarser chart is cut away there, so nothing is drawn twice.
   Cutting never moves a vertex.
2. Adds what the drawing needs: feet, depth step, short names, and the zoom each thing appears at. That zoom is NOAA's own
   (SCAMIN, the chart scale a thing is meant to show from). A danger or buoy on the coarser chart stays until the same one
   on the detailed chart shows, so none blinks out in between.
3. tippecanoe cuts it into vector tiles up to zoom 13 (about 1 m steps); closer in, the same lines are drawn larger, and
   stay sharp because they are lines, not a picture.
4. Packs neighbouring tiles into one file (pack() below): one download brings the zooms you are likely to need next, and
   the saved file works offline.

Depths are rounded to the shallower foot. Every layer NOAA has must be listed in enc_layers.py or this stops.
"""
import argparse
import datetime
import glob
import gzip
import hashlib
import json
import math
import multiprocessing as mp
import os
import re
import shutil
import sqlite3
import struct
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict

import numpy as np
from shapely import STRtree, force_2d, make_valid
from shapely.geometry import box, mapping, shape
from shapely.ops import unary_union

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from enc_layers import DRAWN, NOT_DRAWN  # noqa: E402

SERVICES = {'overview': 1, 'general': 2, 'coastal': 3, 'approach': 4, 'harbour': 5, 'berthing': 6}
TAKEOVER = {1: 0, 2: 4, 3: 7, 4: 9, 5: 11, 6: 13}   # band -> map zoom it takes over at
MAXZOOM = 13
TODAY = datetime.date.today().strftime('%Y%m%d')
M2FT = 1 / 0.3048
SAME_THING_M = {'snd': 2500, 'haz': 500, 'aid': 500}  # how far apart the same thing may be on two charts
DEPTH_STEPS = (0, 6, 12, 18, 30, 60, 120, 300, 600)   # feet; dz = how many of these the shallow end reaches
CHARTED_FT = (3, 6, 10, 12, 18, 24, 30, 36, 60, 90, 120, 150, 180, 240, 300, 360, 600, 900, 1200, 1500, 1800, 2400, 3000)


def ft_safe(m):
    """Meters to whole feet, always toward shallower. The 0.1 undoes NOAA's own cut (3 ft is stored as 0.9 m = 2.95 ft)."""
    return None if m is None else math.floor(float(m) * M2FT + 0.1)


def ft_line(m):
    """A contour's value. NOAA stores the 12 ft line as 3.6 m (11.8 ft): give it its real name back."""
    f = float(m) * M2FT
    near = min(CHARTED_FT, key=lambda c: abs(c - f))
    return near if abs(near - f) < 0.35 else ft_safe(m)


def depth_step(d1, d2):
    """How many DEPTH_STEPS the shallow end of an area reaches: 0 = dries. None (depth unknown) stays unknown.
    The ocean charts have one area for everything from 0 to 60 ft: that gets the 12 to 18 ft blue, not the 0 to 6 ft one."""
    if d1 is None:
        return None
    if 0 <= d1 < 12 and d2 is not None and d2 - d1 >= 50:
        return 3
    return sum(d1 >= s for s in DEPTH_STEPS)


def scale_zoom(scamin, lat, early):
    """The map zoom where a chart scale of 1:scamin is reached (96 dpi screen), a little early."""
    if not scamin:
        return 0
    return max(0, min(16, math.floor(math.log2(295829355 * math.cos(math.radians(lat)) / float(scamin)) - early)))


def size_zoom(g, px):
    """The zoom where a shape is px pixels across."""
    w, s, e, n = g.bounds
    deg = max(e - w, (n - s) / math.cos(math.radians((n + s) / 2)), 1e-7)
    return math.log2(px * 360 / (512 * deg))


LITCHR = {1: 'F', 2: 'Fl', 3: 'LFl', 4: 'Q', 5: 'VQ', 6: 'UQ', 7: 'Iso', 8: 'Oc', 9: 'IQ', 12: 'Mo', 13: 'FFl', 19: 'Al.Fl', 28: 'Al.FFl'}
COL = {'1': 'W', '3': 'R', '4': 'G', '6': 'Y', '11': 'Or', '5': 'Bu'}
SBD = {'sand': 'S', 'mud': 'M', 'clay': 'Cy', 'silt': 'Si', 'stone': 'St', 'gravel': 'G', 'pebbles': 'P', 'cobbles': 'Cb', 'rock': 'Rk',
       'coral': 'Co', 'shells': 'Sh', 'boulder': 'Bo', 'lava': 'Lv'}
QUA = {'hard': 'hrd', 'soft': 'sft', 'fine': 'fne', 'medium': 'med', 'coarse': 'crs', 'broken': 'brk', 'sticky': 'sy', 'rocky': 'rky'}


def light_label(p):
    c = str(p.get('LITCHR', ''))
    grp = p.get('SIGGRP') or ''
    col = ''.join(COL.get(x.strip(), '') for x in str(p.get('COLOUR', '')).split(','))
    per = '%gs' % round(float(p['SIGPER']), 1) if p.get('SIGPER') else ''
    return ' '.join(x for x in ((LITCHR.get(int(c), '') if c.isdigit() else '') + ('' if grp in ('()', '(1)') else grp), col, per) if x)


def seabed_label(p):
    q = [QUA.get(x.strip(), '') for x in str(p.get('NATQUA', '')).split(',')]
    s = [SBD.get(x.strip(), x.strip()[:2]) for x in str(p.get('NATSUR', '')).split(',') if x.strip()]
    return ' '.join([x for x in q if x][:1] + s[:3])


def short_name(name):
    """'Saint Johns River Lighted Buoy 7' -> '7', 'STJ' style letters too: what is painted on the mark."""
    m = re.search(r'\b(?:Buoy|Light|Daybeacon|Beacon|Float|Marker)\s+(\d{1,3}[A-Z]{0,2}|[A-Z]{1,3})$', name or '')
    return m.group(1) if m else ''


KEEP = {'OBJNAM', 'INFORM', 'WATLEV', 'QUASOU', 'CONDTN', 'NATSUR', 'NATQUA', 'CATSLC', 'CATBRG', 'CATWRK', 'CATOBS', 'CATREA', 'CATCBL', 'CATDPG',
        'CATACH', 'CATLAM', 'BOYSHP', 'BCNSHP', 'COLOUR', 'CATSPM', 'LITCHR', 'SIGGRP', 'SIGPER', 'VALNMR', 'CATLMK', 'TRAFIC', 'RADIUS', 'CATMPA',
        'CATOFP', 'CATMFA', 'CATFIF', 'CATPLE', 'CATSCF', 'CATMOR', 'CATFOG', 'CATPIP', 'CATSIL', 'STATUS', 'PRODCT', 'RESTRN', 'PERSTA', 'PEREND',
        'DATSTA', 'DATEND', 'DSNM', 'CATCOA', 'CATSEA', 'CATVEG', 'ORIENT', 'CATLND', 'CATNAV', 'CATTRK', 'VALLMA', 'NINFOM'}


def enrich(out, cls, p):
    """The properties a thing keeps in the tiles: short ones for drawing, NOAA's own words for the tap card."""
    q = {k: v for k, v in p.items() if k in KEEP}
    if p.get('SORDAT') and str(p['SORDAT'])[:8] <= TODAY:  # NOAA has a few with a date still to come
        q['yr'] = str(p['SORDAT'])[:4]
    for k in ('VERCLR', 'VERCSA', 'VERCCL', 'VERCOP', 'HORCLR'):      # clearances: rounded to the lower / narrower foot
        if p.get(k) is not None:
            q[k + '_ft'] = ft_safe(p[k])
    if p.get('HEIGHT') is not None:
        q['HEIGHT_ft'] = round(float(p['HEIGHT']) * M2FT)
    if out == 'water':
        q = {}
        if cls in ('depare', 'drgare'):
            q = {'d1': ft_safe(p.get('DRVAL1')), 'd2': ft_safe(p.get('DRVAL2'))}
            q['dz'] = depth_step(q['d1'], q['d2'])
            q = {k: v for k, v in q.items() if v is not None}
    elif out == 'line':
        q = {'ft': ft_line(p['VALDCO'])} if p.get('VALDCO') is not None else {}
    elif out == 'snd':
        q = {'ft': ft_safe(p['Z'])}
    elif out in ('land', 'sparse'):
        q = {}
    elif out == 'shore':
        for k in ('DSNM', 'yr', 'OBJNAM') if cls != 'bridge_l' else ('DSNM', 'yr'):
            q.pop(k, None)
    elif out in ('haz', 'haza', 'hazl') and p.get('VALSOU') is not None:
        q['ft'] = ft_safe(p['VALSOU'])
    if out == 'bot':
        q = {k: v for k, v in q.items() if k in ('NATSUR', 'NATQUA', 'OBJNAM')}
        q['lab'] = seabed_label(p) if cls == 'sbdare_p' else {'weddkl_p': 'Grass', 'spring': 'Spring'}[cls]
    if out == 'name':
        q = {k: v for k, v in q.items() if k in ('OBJNAM', 'CATSEA')}
    q['c'] = cls
    return q


# ---------------------------------------------------------------------------------------------------------------- reading
def load(raw, only=None):
    """-> {(out, cls): [[band, geom, props], ...]}, {band: chart coverage}. only = a box to cut everything to."""
    data, cover, unknown, seen = defaultdict(list), defaultdict(list), Counter(), set()
    for path in sorted(glob.glob(os.path.join(raw, '*.geojson'))):
        service, name = os.path.basename(path)[:-8].split('__', 1)
        feats = json.load(open(path))['features']
        if name not in DRAWN and name not in NOT_DRAWN:
            unknown[name] += len(feats)
        if name not in DRAWN and name != 'Coverage_area':
            continue
        for f in feats:
            if not f['geometry']:
                continue
            p, g = f['properties'], force_2d(shape(f['geometry']))
            # the service mixes in a few things from other charts: the chart's own name says which band it is (US5FL51M = 5)
            m = re.match(r'US(\d)', str(p.get('DSNM', '')))
            band = int(m.group(1)) if m else SERVICES[service]
            if not g.is_valid:
                kinds = {'Polygon', 'MultiPolygon'} if 'Polygon' in g.geom_type else {g.geom_type, 'Multi' + g.geom_type}
                g = make_valid(g)
                g = unary_union([x for x in getattr(g, 'geoms', [g]) if x.geom_type in kinds])
            if only is not None and not g.is_empty:
                g = g.intersection(only)
            if g.is_empty:
                continue
            if name == 'Coverage_area':
                if not m or not re.search(r'coverage|^[12]$', str(p.get('CATCOV'))):
                    sys.exit(f'NOAA changed how it says what a chart covers: {p}')
                if 'no coverage' not in str(p.get('CATCOV', '')) and str(p.get('CATCOV', '1')) != '2':
                    cover[band].append(g)
                continue
            key = (name, band, g.wkb, str(p.get('DRVAL1')), str(p.get('OBJNAM')), str(p.get('LITCHR')), str(p.get('COLOUR')))
            if key in seen:
                continue
            seen.add(key)
            # "Most features, including bathymetry, are omitted in this area": said of one chart, not of the water. It goes
            # where a more detailed chart takes over, so it is shaped like depth areas and not joined up like a zone.
            sparse = name == 'Caution_Area' and str(p.get('INFORM', '')).startswith('Most features')
            data[('sparse', 'sparse') if sparse else DRAWN[name]].append([band, g, p])
    if any(unknown.values()):
        sys.exit(f'NOAA has layers this chart has no rule for. Add them to tools/chart/enc_layers.py: {dict(unknown)}')
    return data, {b: unary_union(v).buffer(0) for b, v in cover.items()}


# ---------------------------------------------------------------------------------------------------------------- shaping
def one_mark(items):
    """A buoy, its light, its horn and its racon are separate things in NOAA's data, at the same spot: one symbol here."""
    spots = defaultdict(list)
    for cls, (band, g, p) in items:
        spots[(band, round(g.x, 6), round(g.y, 6))].append((cls, g, p))
    first = ['boylat', 'boysaw', 'boycar', 'boyisd', 'boyspp', 'litflt', 'bcnlat', 'bcnsaw', 'bcncar', 'bcnisd', 'bcnspp', 'morfac_p', 'lights', 'daymar',
             'sistat', 'rtpbcn', 'fogsig']
    out = []
    for (band, _, _), things in spots.items():
        things.sort(key=lambda t: first.index(t[0]))
        cls, g, p = things[0]
        q = enrich('aid', cls, p)
        lights = [t[2] for t in things if t[0] == 'lights']
        if lights:
            q['lab'] = ' / '.join(dict.fromkeys(filter(None, map(light_label, lights))))
            q['lit'] = COL.get(str(lights[0].get('COLOUR', '1')).split(',')[0], 'W')
            if cls != 'lights' or len(lights) > 1:
                q['lights'] = json.dumps([{k: v for k, v in enrich('aid', 'lights', x).items() if k in ('LITCHR', 'SIGGRP', 'SIGPER', 'COLOUR', 'VALNMR', 'HEIGHT_ft')} for x in lights])
        extra = [t[0] for t in things[1:] if t[0] in ('fogsig', 'rtpbcn')]
        if extra:
            q['has'] = ','.join(sorted(set(extra)))
        q['no'] = short_name(q.get('OBJNAM') or next((t[2]['OBJNAM'] for t in things if t[2].get('OBJNAM')), ''))
        if not q['no']:
            del q['no']
        # shown from the earliest zoom any of its parts asks for
        scamins = [t[2].get('SCAMIN') for t in things]
        out.append((band, g, q, None if None in scamins else max(scamins)))
    return out


def clip_job(args):
    (out, cls), items, cover, starts = args
    return (out, cls), [r for it in items for r in pieces(out, cls, *it, cover, starts)]


KIND = {'Polygon': 'Polygon', 'MultiPolygon': 'Polygon', 'LineString': 'LineString', 'MultiLineString': 'LineString', 'Point': 'Point', 'MultiPoint': 'Point'}


def start_zoom(out, band, g, p):
    """The zoom a danger, line or area on one chart appears at."""
    return max(TAKEOVER[band], scale_zoom(p.get('SCAMIN'), (g.bounds[1] + g.bounds[3]) / 2, 1 if out in ('haz', 'haza', 'hazl') else 0))


def danger_starts(data):
    """What the detailed charts have for dangers and from which zoom: {band: (areas and lines, points)}, each (tree, zooms)."""
    found = defaultdict(lambda: ([], []))
    for (out, _), items in data.items():
        if out in ('haz', 'haza', 'hazl'):
            for band, g, p in items:
                found[band][out == 'haz'].append((g, start_zoom(out, band, g, p)))
    return {b: [(STRtree([g for g, _ in v]), np.array([z for _, z in v])) for v in both if v] for b, both in found.items()}


def hold_until(g, band, starts):
    """A danger area or line stays until the detailed chart shows its own one there, as point_zooms() does for points."""
    near = SAME_THING_M['haz'] / 111320
    for tree, zooms in starts.get(band, []):
        hit = tree.query(g, 'dwithin', near)
        if len(hit):
            return int(zooms[hit].max())
    return 0


def pieces(out, cls, band, g, p, cover, starts):
    """[(geom, minzoom, maxzoom or None, props)]: cut where a more detailed chart takes over."""
    start, res, rest = TAKEOVER[band], [], g
    if out in ('line', 'hazl', 'zline', 'botl', 'haza', 'bota', 'built', 'name', 'mark', 'bot', 'zpt'):
        start = start_zoom(out, band, g, p)
    for b in sorted(c for c in cover if c > band):
        if not rest.intersects(cover[b]):
            continue
        inside = rest.intersection(cover[b])
        last = TAKEOVER[b] - 1
        if out in ('haza', 'hazl') and not inside.is_empty:
            last = max(last, next((z for z in (hold_until(inside, c, starts) for c in sorted(cover) if c >= b) if z), 0) - 1)
        if last >= start:
            res.append((inside, start, last, p))
        rest = rest.difference(cover[b])
        if rest.is_empty:
            break
    if not rest.is_empty:
        res.append((rest, start, None, p))
    want, ok = KIND[g.geom_type], []
    for geom, a, z, q in res:
        parts = [x for x in getattr(geom, 'geoms', [geom]) if KIND.get(x.geom_type) == want and not x.is_empty]
        if parts:
            ok.append((unary_union(parts) if len(parts) > 1 else parts[0], a, z, q))
    return ok


def point_zooms(items, cover, within_m, starts=None):
    """Points: [(band, geom, props, own zoom)] -> [(geom, minzoom, maxzoom, props)].
    Where a detailed chart takes over, the coarser chart's point stays until the detailed chart's nearest one shows."""
    by_band = defaultdict(list)
    for it in items:
        by_band[it[0]].append(it)
    trees = {b: (STRtree([i[1] for i in v]), v) for b, v in by_band.items()}
    out, orphans = [], 0
    for band, g, p, mz in items:
        mz, last = max(TAKEOVER[band], mz), None
        # the first detailed chart that has it takes over; if none does, the first one that covers the spot is believed
        for b in sorted(c for c in cover if c > band):
            if not cover[b].covers(g):
                continue
            shows = 0
            if b in trees:
                tree, v = trees[b]
                o = v[int(tree.nearest(g))]
                if math.hypot((o[1].x - g.x) * math.cos(math.radians(g.y)), o[1].y - g.y) * 111320 <= within_m:
                    shows = max(TAKEOVER[b], o[3])
            if starts and not shows:  # the detailed chart may call the same danger something else
                shows = hold_until(g, b, starts)
            if last is None:
                last = TAKEOVER[b] - 1
                orphans += not shows
            if shows:
                last = max(last, shows - 1)
                break
        if last is None or last >= mz:
            out.append((g, mz, last, p))
    return out, orphans


def zone_kind(p):
    """Zones that matter less to a small boat are drawn fainter."""
    t = f"{p.get('OBJNAM', '')} {p.get('INFORM', '')}"
    return ('whale' if re.search(r'[Ww]hale|Ship Reporting|Southeast SMA', t) else 'colregs' if 'COLREGS' in t else
            'ships' if same_zone(p) in ('big ships keep out', 'sensitive sea', 'no sewage') else '')


# The same zone, worded differently from chart to chart. Joined by what the note says, or its pieces show as a grid of lines.
SAME_ZONE = (('big ships keep out', r'avoided by tank vessels'), ('sensitive sea', r'^(The |A )?particularly sensitive sea area'),
             ('no sewage', r'^40 CFR 140'), ('keys sanctuary', r'^Protected area[,;] 15 CFR 922:'))


def same_zone(p):
    if p.get('CATREA') not in (None, 'ecological reserve') or p.get('OBJNAM') not in (
            None, 'Florida Keys National Marine Sanctuary', 'Particularly Sensitive Sea Area', 'Santuary Preservation Areas', 'Florida keys PSSA-Area to be avoided'):
        return ''
    k = next((k for k, words in SAME_ZONE if re.search(words, str(p.get('INFORM', '')), re.I)), '')
    return '' if k == 'keys sanctuary' and not p.get('OBJNAM') else k


ZONE_KEYS = ('OBJNAM', 'CATREA', 'CATACH', 'CATDPG', 'CATMPA', 'CATCBL', 'CATPIP', 'ORIENT', 'TRAFIC', 'RESTRN')


def join_zones(cls, items, cover):
    """NOAA cuts zones at chart edges and repeats them on every chart: put each one back together, from its best chart."""
    groups = defaultdict(list)
    for band, g, p in items:
        # charts word the note differently: it only tells zones without a name apart
        same = same_zone(p) if cls == 'resare' else ''
        groups[(same,) if same else tuple(str(p.get(k, '')) for k in ZONE_KEYS) + (() if p.get('OBJNAM') else (str(p.get('INFORM', ''))[:60],))].append((band, g, p))
    res = []
    for its in groups.values():
        top = max(b for b, _, _ in its)
        polys = []
        for band, g, _ in its:
            finer = [cover[b] for b in cover if band < b <= top]
            for c in finer:
                g = g.difference(c)
            if not g.is_empty:
                polys.append(g.buffer(0.00002, join_style='mitre'))
        u = unary_union(polys).buffer(-0.00002, join_style='mitre')
        best = max(its, key=lambda it: (it[0], len(it[2])))[2]  # the one that says most, if the best chart has several
        for part in getattr(u, 'geoms', [u]):
            if not part.is_empty and part.geom_type == 'Polygon':
                res.append((part, min(TAKEOVER[b] for b, _, _ in its), best))
    return cls, res


# ---------------------------------------------------------------------------------------------------------------- writing
UNITS = 2 ** (MAXZOOM + 12)  # a zoom 13 tile is 4096 steps wide, a step is about 1 m


def off_seam(v):
    """v = place across the world in steps. tippecanoe rounds half a step away from zero, so at a wider zoom a point half a
    step before a tile's edge became 4096 in that tile and -1 in the next one: outside both, and never drawn. Move it to the nearest step where that can't happen."""
    def lost(n):
        return any((n + 2 ** (MAXZOOM - z - 1)) % 2 ** (MAXZOOM - z + 12) == 0 for z in range(MAXZOOM))
    n = math.floor(v)
    if not lost(n) and not lost(n + 1):
        return v
    return min((k + 0.25 for k in range(n - 4, n + 6) if not lost(k)), key=lambda k: abs(k - v))


def no_seam(g):
    """The point, moved a meter or two if it would fall between two tiles at some zoom."""
    x, r = (g.x + 180) / 360 * UNITS, math.radians(g.y)
    y = (1 - math.asinh(math.tan(r)) / math.pi) / 2 * UNITS
    a, b = off_seam(x), off_seam(y)
    if (a, b) == (x, y):
        return g
    return type(g)(a / UNITS * 360 - 180, math.degrees(math.atan(math.sinh(math.pi * (1 - 2 * b / UNITS)))))


def write(files, work, layer, geom, a, z, props):
    """One feature for tippecanoe. mz = zoom to show from, for the few things that wait until after MAXZOOM."""
    if geom.geom_type == 'Point':
        geom = no_seam(geom)
    if a > MAXZOOM:
        props = props | {'mz': a}
    tc = {'minzoom': min(a, MAXZOOM)}
    if z is not None:
        tc['maxzoom'] = z
        if z >= MAXZOOM:
            del tc['maxzoom']
            if z < 16:
                props = props | {'xz': z}  # last zoom, when that is past MAXZOOM
    if layer not in files:
        files[layer] = open(os.path.join(work, layer + '.geojsonl'), 'w')
    files[layer].write(json.dumps({'type': 'Feature', 'tippecanoe': tc, 'properties': props, 'geometry': mapping(geom)}, separators=(',', ':')) + '\n')


WIDE, SPLIT = 8, 11      # zooms 0 to 4 are one file, 5 to 7 one per zoom 5 tile, from 8 on one per zoom 8 tile, close-ups (11 to 13) apart
APART = 5
TOGETHER = 300_000       # unless all of it is small, as at sea: then the zoom 8 file holds everything


def pack(mbtiles, out):
    """Tiles -> files named <z>-<x>-<y>.<hash>.bin: 4 bytes header length, gzipped JSON {"z/x/y": [start, length]}, gzipped tiles.
    Returns {name: [hash, bytes, 1 if it holds the close-ups too]}."""
    db = sqlite3.connect(mbtiles)
    areas = defaultdict(list)
    for z, x, tms, blob in db.execute('select zoom_level, tile_column, tile_row, tile_data from tiles'):
        y = 2 ** z - 1 - tms
        d = z - WIDE
        areas[(WIDE, x >> d, y >> d) if d >= 0 else (APART, x >> z - APART, y >> z - APART) if z >= APART else (0, 0, 0)].append((z, x, y, gzip.decompress(blob) if blob[:2] == b'\x1f\x8b' else blob))
    os.makedirs(out, exist_ok=True)
    files = {}

    def save(name, tiles, flag=0):
        head, body, seen = {}, [], {}
        at = 0
        for z, x, y, raw in sorted(tiles):
            if raw not in seen:
                gz = gzip.compress(raw, 9, mtime=0)
                seen[raw] = [at, len(gz)]
                at += len(gz)
                body.append(gz)
            head[f'{z}/{x}/{y}'] = seen[raw]
        h = gzip.compress(json.dumps(head, separators=(',', ':')).encode(), 9, mtime=0)
        blob = struct.pack('<I', len(h)) + h + b''.join(body)
        digest = hashlib.sha1(blob).hexdigest()[:8]
        with open(os.path.join(out, f'{name}.{digest}.bin'), 'wb') as fh:
            fh.write(blob)
        files[name] = [digest, len(blob)] + ([1] if flag else [])

    for (z0, x0, y0), tiles in sorted(areas.items()):
        if z0 < WIDE or sum(map(len, {t[3] for t in tiles})) / 2 < TOGETHER:  # gzip about halves them
            save(f'{z0}-{x0}-{y0}', tiles, z0 == WIDE)
            continue
        save(f'{z0}-{x0}-{y0}', [t for t in tiles if t[0] < SPLIT])
        close = defaultdict(list)
        for t in tiles:
            if t[0] >= SPLIT:
                d = t[0] - SPLIT
                close[(t[1] >> d, t[2] >> d)].append(t)
        for (x, y), ts in close.items():
            save(f'{SPLIT}-{x}-{y}', ts)
    return files


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('raw')
    ap.add_argument('out')
    ap.add_argument('--tippecanoe', default='tippecanoe')
    ap.add_argument('--box', help='west,south,east,north: cut everything to this (the small chart in dev/sharp-chart/)')
    ap.add_argument('--work', help='keep the in-between files here')
    a = ap.parse_args()
    work = a.work or tempfile.mkdtemp()
    os.makedirs(work, exist_ok=True)
    data, cover = load(a.raw, box(*map(float, a.box.split(','))) if a.box else None)
    print('charts', {b: round(c.area, 2) for b, c in cover.items()}, 'square degrees', flush=True)
    files, report, details = {}, {}, {}

    # dangers, marks and depth numbers: every one kept, see point_zooms()
    pts = defaultdict(list)
    for (out, cls), items in data.items():
        if out in ('haz', 'snd'):
            for band, g, p in items:
                pts[(out, cls)].append((band, g, enrich(out, cls, p), scale_zoom(p.get('SCAMIN'), g.centroid.y, 1 if out == 'haz' else 0)))
        elif out == 'haza':  # small danger areas also get a point, so they don't shrink to nothing when you zoom out
            for band, g, p in items:
                q = enrich(out, cls, p) | {'az': round(size_zoom(g, 18), 1)}
                pts[('haz', cls)].append((band, g.representative_point(), q, scale_zoom(p.get('SCAMIN'), g.centroid.y, 1)))
    marks = one_mark([(cls, it) for (out, cls), items in data.items() if out == 'aid' for it in items])
    pts[('aid', 'aid')] = [(band, g, q, scale_zoom(sc, g.y, 1)) for band, g, q, sc in marks]
    starts = danger_starts(data)
    for (out, cls), items in pts.items():
        done, orphans = point_zooms(items, cover, SAME_THING_M[out], starts if out == 'haz' else None)
        for geom, lo, hi, p in done:
            write(files, work, out, geom, lo, hi, p)
        report[f'{out}.{cls}'] = {'noaa': dict(Counter(i[0] for i in items)), 'only on the coarser chart': orphans}

    with mp.Pool() as pool:
        zones = [(cls, items, cover) for (out, cls), items in data.items() if out == 'zone']
        for cls, parts in pool.starmap(join_zones, zones, chunksize=1):
            for g, lo, p in parts:
                q = enrich('zone', cls, p)
                # Numbered by what it says, not in order: a new zone must not renumber the others. Phones mix saved pieces from before
                # an update with the new zone list (a tap would name the wrong zone), and every file would change its name.
                zid = int(hashlib.sha1(json.dumps([cls, q], sort_keys=True).encode()).hexdigest()[:12], 16)
                assert details.get(zid, q) == q
                details[zid] = q
                lo = max(lo, min(MAXZOOM, math.floor(size_zoom(g, 8))))  # smaller than a fingertip: wait
                t = {'c': cls, 'id': zid, 'sz': round(size_zoom(g, 90), 1)}
                if zone_kind(p):
                    t['k'] = zone_kind(p)
                t |= {k: q[k] for k in ('CATREA', 'CATDPG') if k in q}
                write(files, work, 'zone', g, lo, None, t)
            report[f'zone.{cls}'] = {'joined into': len(parts)}
        jobs = []
        for (out, cls), items in data.items():
            if out in ('aid', 'haz', 'snd', 'zone'):
                continue
            for i in range(0, len(items), 1500):
                jobs.append(((out, cls), items[i:i + 1500], cover, starts if out in ('haza', 'hazl') else {}))
            report[f'{out}.{cls}'] = {'noaa': dict(Counter(i[0] for i in items))}
        for (out, cls), res in pool.imap(clip_job, jobs):  # in order: the same data must give the same files
            for geom, lo, hi, p in res:
                q = enrich(out, cls, p)
                if out == 'name':  # only the word is drawn: one spot inside is enough, the outline would be a tenth of the download
                    geom = geom.representative_point()
                if out == 'haza':
                    q['az'] = round(size_zoom(geom, 18), 1)
                write(files, work, out, geom, lo, hi, q)
    for f in files.values():
        f.close()
    print('shaped', {k: os.path.getsize(f.name) // 1000 for k, f in files.items()}, 'KB', flush=True)

    mb = os.path.join(work, 'chart.mbtiles')
    layers = [x for name, f in sorted(files.items()) for x in ('-L', f'{name}:{f.name}')]
    # -r1 and the --no-... switches: tippecanoe thins out points and drops small things by itself unless told not to
    subprocess.run([a.tippecanoe, '-o', mb, '--force', '--quiet', '-Z0', f'-z{MAXZOOM}', '-r1', '--simplify-only-low-zooms',
                    '--no-tiny-polygon-reduction', '--detect-shared-borders', '--no-feature-limit', '--no-tile-size-limit', '--buffer=16'] + layers, check=True)
    shutil.rmtree(a.out, ignore_errors=True)
    packs = pack(mb, a.out)
    zj = json.dumps(details, separators=(',', ':'))
    zname = f'zones.{hashlib.sha1(zj.encode()).hexdigest()[:8]}.json'
    with open(os.path.join(a.out, zname), 'w') as fh:
        fh.write(zj)
    newest = max((p.get('SORDAT', '') for items in data.values() for _, _, p in items if re.match(r'20\d{6}$', str(p.get('SORDAT', ''))) and p['SORDAT'] <= TODAY), default='')
    index = {'made': datetime.date.today().isoformat(), 'newest': newest, 'zones': [zname, len(zj)], 'files': packs}
    with open(os.path.join(a.out, 'index.json'), 'w') as fh:
        json.dump(index, fh, separators=(',', ':'))
    with open(os.path.join(work, 'report.json'), 'w') as fh:
        json.dump(report, fh, indent=1, sort_keys=True)
    sizes = np.array([v[1] for v in packs.values()])
    print(f'{len(packs)} files, {sizes.sum() / 1e6:.1f} MB, middle {np.median(sizes) / 1e3:.0f} KB, largest {sizes.max() / 1e3:.0f} KB')


if __name__ == '__main__':
    main()
