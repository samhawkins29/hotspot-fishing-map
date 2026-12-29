"""Is everything NOAA charted in the finished chart, in the right place, with a safe depth? Exits 1 if not.

usage: python3 tools/chart/check_chart.py RAW_DIR CHART_DIR [--samples 4000]

Reads the finished files the way the app does and compares them with NOAA's raw data. It shares no code with
build_chart.py except the list of layers, so a mistake there shows up here.
1. Every danger, buoy, beacon, light and depth number of the most detailed chart of its place is there at zoom 13,
   within 3 m, and its depth is never deeper than NOAA's.
2. Zooming in from chart to chart (zoom 8 to 16), no danger or mark goes away and comes back.
3. No point falls between two tiles: the app only draws a point in the tile it lies in, not in the margin around it.
4. At random spots, the depth area, land and zones are the ones NOAA has there.
"""
import argparse
import gzip
import json
import math
import multiprocessing as mp
import os
import random
import re
import struct
import sys
from collections import Counter, defaultdict

import numpy as np
from scipy.spatial import cKDTree
from shapely import STRtree, make_valid
from shapely.geometry import LineString, Point, Polygon, shape

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from enc_layers import DRAWN  # noqa: E402

BANDS = {'overview': 1, 'general': 2, 'coastal': 3, 'approach': 4, 'harbour': 5, 'berthing': 6}
Z = 13


# ---- a small reader for vector tiles (https://github.com/mapbox/vector-tile-spec)
def fields(b):
    i, n = 0, len(b)

    def varint():
        nonlocal i
        v = s = 0
        while True:
            c = b[i]
            i += 1
            v |= (c & 127) << s
            if c < 128:
                return v
            s += 7
    while i < n:
        key = varint()
        t = key & 7
        if t == 0:
            yield key >> 3, varint()
        elif t == 2:
            ln = varint()
            yield key >> 3, b[i:i + ln]
            i += ln
        elif t == 1:
            yield key >> 3, struct.unpack('<d', b[i:i + 8])[0]
            i += 8
        elif t == 5:
            yield key >> 3, struct.unpack('<f', b[i:i + 4])[0]
            i += 4


def packed(b):
    out, v, s = [], 0, 0
    for c in b:
        v |= (c & 127) << s
        if c < 128:
            out.append(v)
            v = s = 0
        else:
            s += 7
    return out


zig = lambda v: (v >> 1) ^ -(v & 1)  # noqa: E731


def value(b):
    for f, v in fields(b):
        return v.decode() if f == 1 else zig(v) if f == 6 else bool(v) if f == 7 else v


def layers(tile, only=None):
    """{layer: [(type, [part, ...], props)]}, coordinates 0..1 in the tile. only = just these layers."""
    out = {}
    for f, lb in fields(tile):
        if f != 3:
            continue
        name, keys, vals, feats, ext = '', [], [], [], 4096
        for g, v in fields(lb):
            if g == 1:
                name = v.decode()
            elif g == 2:
                feats.append(v)
            elif g == 3:
                keys.append(v.decode())
            elif g == 4:
                vals.append(value(v))
            elif g == 5:
                ext = v
        if only and name not in only:
            continue
        res = []
        for fb in feats:
            tags, typ, geo = [], 0, []
            for g, v in fields(fb):
                if g == 2:
                    tags = packed(v)
                elif g == 3:
                    typ = v
                elif g == 4:
                    geo = packed(v)
            x = y = i = 0
            parts = []
            while i < len(geo):
                cmd, cnt = geo[i] & 7, geo[i] >> 3
                i += 1
                for _ in range(cnt):
                    if cmd == 7:
                        break
                    x += zig(geo[i])
                    y += zig(geo[i + 1])
                    i += 2
                    if cmd == 1:
                        parts.append([])
                    parts[-1].append((x / ext, y / ext))
            res.append((typ, parts, {keys[a]: vals[b] for a, b in zip(tags[::2], tags[1::2])}))
        out[name] = res
    return out


class Chart:
    def __init__(self, folder):
        self.dir, self.files, self.cache = folder, json.load(open(os.path.join(folder, 'index.json')))['files'], {}

    def tile(self, z, x, y):
        w = f'8-{x >> (z - 8)}-{y >> (z - 8)}'
        if w not in self.files:
            return {}
        n = w if z < 11 or len(self.files[w]) > 2 else f'11-{x >> (z - 11)}-{y >> (z - 11)}'
        if n not in self.files:
            return {}
        if n not in self.cache:
            b = open(os.path.join(self.dir, f'{n}.{self.files[n][0]}.bin'), 'rb').read()
            ln = struct.unpack('<I', b[:4])[0]
            self.cache[n] = (json.loads(gzip.decompress(b[4:4 + ln])), b, 4 + ln)
        head, b, at = self.cache[n]
        t = head.get(f'{z}/{x}/{y}')
        return layers(gzip.decompress(b[at + t[0]:at + t[0] + t[1]])) if t else {}


def drawn(pt):
    """The app draws a point only in the tile it lies in. In the margin around a tile it is a copy that is never drawn."""
    return 0 <= pt[0] < 1 and 0 <= pt[1] < 1


POINTS = ('haz', 'aid', 'snd', 'mark', 'bot', 'name', 'zpt')


def edge_points(path):
    """Points of one file within a few steps of a tile's edge: (zoom, layer, properties, x, y in steps, drawn)."""
    b, res = open(path, 'rb').read(), []
    ln = struct.unpack('<I', b[:4])[0]
    for k, (start, size) in json.loads(gzip.decompress(b[4:4 + ln])).items():
        z, x, y = map(int, k.split('/'))
        for lay, feats in layers(gzip.decompress(b[4 + ln + start:4 + ln + start + size]), POINTS).items():
            for typ, parts, p in feats:
                for (u, v), in parts if typ == 1 else []:
                    if min(u, v) >= -3 / 4096 and max(u, v) <= 1 + 3 / 4096 and not (8 / 4096 < min(u, v) and max(u, v) < 1 - 8 / 4096):
                        res.append((z, lay, json.dumps(p, sort_keys=True), round((x + u) * 4096), round((y + v) * 4096), drawn((u, v))))
    return res


def between_tiles(folder):
    """Copies in the margin of a tile whose original is not drawn in the tile next to it."""
    index = json.load(open(os.path.join(folder, 'index.json')))['files']
    with mp.Pool() as pool:
        pts = [p for r in pool.imap_unordered(edge_points, [os.path.join(folder, f'{n}.{v[0]}.bin') for n, v in index.items()], 16) for p in r]
    there = defaultdict(list)
    for z, lay, p, x, y, ok in pts:
        if ok:
            there[(z, lay, p)].append((x, y))
    lost = {(z, lay, p, x // 4, y // 4) for z, lay, p, x, y, ok in pts
            if not ok and not any(abs(a - x) <= 2 and abs(b - y) <= 2 for a, b in there[(z, lay, p)])}
    print(f'{len(pts)} points at tile edges, {len(lost)} never drawn', dict(Counter((i[1], i[0]) for i in lost).most_common(12)))
    return len(lost)


def merc(lon, lat):
    return (lon + 180) / 360, (1 - math.log(math.tan(math.radians(lat)) + 1 / math.cos(math.radians(lat))) / math.pi) / 2


DANGERS = ('haz', 'haza', 'hazl')
# A thing is there from the zoom that draws it on its own spot. After that something must stay within 500 m: the detailed chart
# often has the same thing a little to the side.
SPOT_M, NEAR_M = 30, 500
ROUND_M = 40  # a tile's steps move a point by up to this at zoom 8, so something 499 m away can read 502 m one zoom on. Gone = nothing this much further out


def shown_near(job):
    """For one tile zoom: which map zooms (as bits) show a danger / a mark within SPOT_M, within NEAR_M and within NEAR_M + ROUND_M of each spot."""
    folder, z, spots = job
    chart, n = Chart(folder), 2 ** z
    from shapely import points
    res = {}
    for kind, pts in spots.items():
        P = points(pts)
        r_spot, r_near, r = (m / 40075016 / np.cos(np.radians(27.5)) for m in (SPOT_M, NEAR_M, NEAR_M + ROUND_M))
        tiles = {(int(x * n) + i, int(y * n) + j) for x, y in pts for i in (-1, 0, 1) for j in (-1, 0, 1)
                 if (int((x + i * r) * n), int((y + j * r) * n)) == (int(x * n) + i, int(y * n) + j)}
        geoms, bits = [], []
        for x, y in tiles:
            for lay, feats in chart.tile(z, x, y).items():
                if lay not in (DANGERS if kind == 'danger' else ('aid',)):
                    continue
                for typ, parts, p in feats:
                    lo, hi = p.get('mz', 0), p.get('xz', 30)
                    b = sum(1 << k for k in ([z] if z < Z else range(Z, 17)) if lo <= k <= hi)
                    for part in parts:
                        if typ == 1 and not drawn(part[0]):
                            continue
                        ring = [((x + u) / n, (y + v) / n) for u, v in part]
                        geoms.append(Polygon(ring) if typ == 3 and len(ring) > 2 else LineString(ring) if len(ring) > 1 else Point(ring[0]))
                        bits.append(b)
        out = np.zeros((3, len(pts)), int)
        if geoms:
            tree = STRtree(geoms)
            for row, dist in zip(out, (r_spot, r_near, r)):
                i, j = tree.query(P, 'dwithin', dist)
                np.bitwise_or.at(row, i, np.array(bits)[j])
        res[kind] = out
    return res


def blinks(folder, raw, best):
    """Zooming in moves from chart to chart. A danger or mark that shows on the wider chart may not go away and come back."""
    spots, what = {'danger': [], 'mark': []}, {'danger': [], 'mark': []}
    for (out, cls), v in raw.items():
        kind = 'danger' if out in DANGERS else 'mark' if out == 'aid' else None
        for band, g, p in v if kind else []:
            s = shape(g)
            c = s if s.geom_type == 'Point' else s.interpolate(0.5, normalized=True) if 'Line' in s.geom_type else make_valid(s).representative_point()
            if best(c.x, c.y)[0] > band:
                spots[kind].append(merc(c.x, c.y))
                what[kind].append((cls, band, round(c.x, 4), round(c.y, 4)))
    # 'spawn': workers that start empty. A plain Pool copies all of NOAA's data into each one, 14 GB from Florida to Texas
    with mp.get_context('spawn').Pool(min(3, mp.cpu_count()), maxtasksperchild=1) as pool:
        seen = pool.map(shown_near, [(folder, z, spots) for z in range(Z, 7, -1)], chunksize=1)
    bad = 0
    for kind, names in what.items():
        total = np.bitwise_or.reduce([s[kind] for s in seen]) if names else ([], [], [])
        # a gap: a zoom with nothing near, after the thing was there and before something is there again
        gone = [(w, [k for k in range(8, 17) if spot & ((1 << k) - 1) and not wide >> k & 1 and near >> k]) for w, spot, near, wide in zip(names, *total)]
        gone = [g for g in gone if g[1]]
        print(f'{kind}s of the wider charts: {len(names)}, {len(gone)} go away and come back while zooming', gone[:4])
        bad += len(gone)
    return bad


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('raw')
    ap.add_argument('chart')
    ap.add_argument('--samples', type=int, default=4000)
    a = ap.parse_args()
    chart, bad = Chart(a.chart), Counter()

    raw, cover = defaultdict(list), defaultdict(list)
    for fn in filter(lambda f: f.endswith('.geojson'), os.listdir(a.raw)):
        service, name = fn[:-8].split('__')
        want = DRAWN.get(name, ('', ''))
        if name != 'Coverage_area' and want[0] not in ('haz', 'aid', 'snd', 'water', 'land', 'zone', 'haza', 'hazl'):
            continue
        for f in json.load(open(os.path.join(a.raw, fn)))['features']:
            if not f['geometry']:
                continue
            p = f['properties']
            if str(p.get('INFORM', '')).startswith('Most features'):
                continue  # not a zone: a remark about one chart
            m = re.match(r'US(\d)', str(p.get('DSNM', '')))
            band = int(m[1]) if m else BANDS[service]
            if name == 'Coverage_area':
                if 'no coverage' not in str(p.get('CATCOV', '')):
                    cover[band].append(shape(f['geometry']))
            else:
                raw[want].append((band, f['geometry'], p))
    trees = {b: STRtree(v) for b, v in cover.items()}

    def best(lon, lat):
        """The most detailed chart that covers this spot, and whether the spot is well inside it (not on its edge)."""
        pt = Point(lon, lat)
        for b in sorted(trees, reverse=True):
            if len(trees[b].query(pt, 'intersects')):
                edge = any(len(trees[c].query(pt.buffer(0.0003), 'intersects')) and not any(cover[c][i].contains(pt.buffer(0.0003)) for i in trees[c].query(pt)) for c in trees if c >= b)
                return b, not edge
        return 0, False

    # 1. points
    expect = defaultdict(list)
    everything = [(out, cls, band, *g['coordinates'][:2], p) for (out, cls), v in raw.items() if out in ('haz', 'aid', 'snd') for band, g, p in v if g['type'] == 'Point']
    arr = np.array([(e[3], e[4]) for e in everything])
    top = np.zeros(len(arr), int)
    from shapely import points
    P = points(arr)
    for b in sorted(trees):
        top[np.unique(trees[b].query(P, 'intersects')[0])] = b
    for e, t in zip(everything, top):
        if e[2] == t:
            expect[e[0]].append(e)
    tiles = defaultdict(set)
    for v in expect.values():
        for e in v:
            x, y = merc(e[3], e[4])
            r = 3 / 40075016 / math.cos(math.radians(e[4]))  # beside a tile's edge it may be drawn from the next tile
            for i, j in ((-r, -r), (-r, r), (r, -r), (r, r)):
                tiles[(int((x + i) * 2 ** Z), int((y + j) * 2 ** Z))].add(e[0])
    got = defaultdict(list)
    for (x, y) in tiles:
        for lay, feats in chart.tile(Z, x, y).items():
            if lay in ('haz', 'aid', 'snd'):
                for _, parts, p in feats:
                    for part in filter(lambda q: drawn(q[0]), parts):
                        got[lay].append(((x + part[0][0]) / 2 ** Z, (y + part[0][1]) / 2 ** Z, p))
    for lay, want in sorted(expect.items()):
        tree = cKDTree([(g[0], g[1]) for g in got[lay]])
        miss, deep = Counter(), Counter()
        for _, cls, band, lon, lat, p in want:
            mx, my = merc(lon, lat)
            r = 3 / 40075016 / math.cos(math.radians(lat))
            near = [got[lay][i][2] for i in tree.query_ball_point((mx, my), r)]
            same = [q for q in near if lay == 'aid' or q['c'] == cls]
            if not same:
                miss[f'{cls} {p.get("DSNM", "")}'] += 1
                continue
            m = p.get('Z') if lay == 'snd' else p.get('VALSOU')
            if lay in ('snd', 'haz') and m is not None and not any('ft' in q and q['ft'] <= m / 0.3048 + 0.11 and q['ft'] > m / 0.3048 - 1.01 for q in same):
                deep[cls] += 1
        print(f'{lay}: {len(want)} on NOAA\'s best chart, {sum(miss.values())} missing, {sum(deep.values())} with a wrong depth', dict(miss.most_common(5)), dict(deep))
        bad[lay] = sum(miss.values()) + sum(deep.values())

    bad['between tiles'] = between_tiles(a.chart)

    # areas at random spots, where there is a detailed chart
    rnd = random.Random(7)
    areas = {}
    for out in ('water', 'land', 'zone', 'haza'):
        its = [(b, cls, make_valid(shape(g)), p) for (o, cls), v in raw.items() if o == out for b, g, p in v if 'Polygon' in g['type'] and cls != 'buaare']
        areas[out] = (its, STRtree([i[2] for i in its]))
    boxes = [g for b in cover if b >= 3 for g in cover[b]]
    done = Counter()
    while done['spots'] < a.samples:
        w, s, e, n = rnd.choice(boxes).bounds
        lon, lat = rnd.uniform(w, e), rnd.uniform(s, n)
        b, inside = best(lon, lat)
        if b < 3 or not inside:
            continue
        done['spots'] += 1
        mx, my = merc(lon, lat)
        fx, fy = mx * 2 ** Z, my * 2 ** Z
        t, pt, tp = chart.tile(Z, int(fx), int(fy)), Point(lon, lat), Point(fx % 1, fy % 1)

        def at(lay):
            res = []
            for typ, parts, p in t.get(lay, []):
                inside = False
                for ring in parts:
                    if len(ring) > 2 and Polygon(ring).buffer(0).contains(tp):
                        inside = not inside
                if inside:
                    res.append(p)
            return res

        def noaa(lay, any_band=False):
            its, tree = areas[lay]
            hit = [its[i] for i in tree.query(pt.buffer(0.00003))]
            if any(i[2].boundary.distance(pt) < 0.00003 for i in hit):
                return None  # on an edge: 3 m either way
            return [i for i in hit if (any_band or i[0] == b) and i[2].contains(pt)]
        water = noaa('water')
        if water:
            done['depth'] += 1
            d = {min((i[3]['DRVAL1'] for i in water if i[3].get('DRVAL1') is not None), default=None)}
            mine = [p['d1'] for p in at('water') if p.get('d1') is not None]
            m = d.pop()
            if m is not None and (not mine or min(mine) > m / 0.3048 + 0.11 or min(mine) < m / 0.3048 - 1.01):
                bad['depth'] += 1
                print('depth', b, round(lon, 5), round(lat, 5), 'NOAA', m / 0.3048, 'ours', mine)
        land = noaa('land')
        if land is not None:
            done['land'] += bool(land)
            if bool(land) != any(p['c'] == 'lndare' for p in at('land')):
                bad['land'] += 1
        zones = noaa('zone')
        if zones is not None:
            want, have = {i[1] for i in zones}, {p['c'] for p in at('zone')}
            done['zones'] += len(want)
            if want - have:
                bad['zone'] += 1
                print('zone', b, round(lon, 5), round(lat, 5), 'missing', want - have)
        dangers = noaa('haza')
        if dangers and {i[1] for i in dangers} - {p['c'] for p in at('haza')}:
            bad['danger area'] += 1
    bad['blinks'] = blinks(a.chart, raw, best)
    print('checked', dict(done))
    if done['depth'] + done['land'] < 0.9 * a.samples:
        sys.exit('NOT RIGHT: NOAA data has neither depth nor land at many spots, so the download is not complete')
    if sum(bad.values()):
        sys.exit(f'NOT RIGHT: {dict(bad)}')
    print('ok   everything NOAA charted is there')


if __name__ == '__main__':
    main()
