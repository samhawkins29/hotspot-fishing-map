#!/usr/bin/env python3
"""Build the state lines, and the roads and towns of the states around Florida (Florida's own are data/land.json, tools/build_land.py).

Source: USGS The National Map, public domain, no key (https://prd-tnm.s3.amazonaws.com/index.html?prefix=StagedProducts/):
  - Tran/Shape/TRAN_<State>_State_Shape.zip           road lines with their route numbers (from the Census Bureau's TIGER roads)
  - GovtUnit/Shape/GOVTUNIT_<State>_State_Shape.zip   state outlines and cities with their 2020 count of people (Census TIGER 2025), and the
                                                      Mexican border (International Boundary and Water Commission)
  - GeographicNames/DomesticNames/DomesticNames_<ST>_Text.zip   where the middle of a town is, and small communities (USGS GNIS)

    pip install numpy pillow shapely pyshp
    python3 tools/build_land_states.py RAW_DIR      about 2 GB of downloads into RAW_DIR the first time, then about 2 minutes

Output, the same shape as data/land.json so one set of map layers draws them all:
  data/land-near.json   east of 88.5 W: Georgia, Alabama, the tip of South Carolina, and every state line (read when the app opens)
  data/west/land.json   west of 88.5 W: Mississippi, Louisiana, Texas (read once the map goes there, js/west.js)
  roads and towns: as in tools/build_land.py ("k", "r" / "n", "p", "z", "c", "w"), a town also has "st": "GA" for the search list
  state lines:     {"b": 1}   a line two states share. {"b": 2}   the border with Mexico
                   {"s": "Georgia", "a": "bottom", "z": 7}   a point on it: the name of the state on one side, which way it leans, zoom it shows from

A state line stops at the coast. Whose rules count on the water is not something this file says (js/staterules.js), so it draws nothing there.
"""
import csv
import io
import json
import math
import os
import re
import struct
import sys
import time
import urllib.request
import zipfile
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import shapefile
from PIL import Image
from shapely.geometry import LineString, Point, box, shape
from shapely.ops import linemerge
from shapely.prepared import prep

BASE = 'https://prd-tnm.s3.amazonaws.com/StagedProducts'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
STATES = {'Georgia': 'GA', 'Alabama': 'AL', 'South_Carolina': 'SC', 'Mississippi': 'MS', 'Louisiana': 'LA', 'Texas': 'TX'}
LINE = -88.5                    # js/west.js WEST_LINE
WEST, EAST, SOUTH, NORTH = -98.5, -79.0, 25.8, 33.0   # land shows on the map well north of the water we cover
STATE_ROADS_N = 31.6            # state roads and small towns only where the map has water data
SIMPLIFY = 0.0003               # ~30 m, as in build_land.py
DIGITS = 4
# Two states, and where their line leaves the land: (0 = longitude or 1 = latitude, value), read off the NOAA chart. None = no coast
BORDERS = [
    ('Florida', 'Georgia', (0, -81.435)),       # St Marys Entrance
    ('Florida', 'Alabama', (1, 30.279)),        # the beach at Perdido Key
    ('Alabama', 'Mississippi', (1, 30.37)),     # Grand Bay marsh
    ('Mississippi', 'Louisiana', (0, -89.527)),  # mouth of the Pearl River
    ('Louisiana', 'Texas', (1, 29.69)),         # Sabine Pass
    ('Georgia', 'South_Carolina', (0, -80.88)),  # mouth of the Savannah River
    ('Georgia', 'Alabama', None),
]
KM = 1 / 110.57


def fetch(raw, url):
    path = os.path.join(raw, url.rsplit('/', 1)[1])
    if not os.path.exists(path):
        print('  download', os.path.basename(path))
        with urllib.request.urlopen(url, timeout=600) as r, open(path + '.tmp', 'wb') as f:
            while b := r.read(1 << 20):
                f.write(b)
        os.replace(path + '.tmp', path)
    return path


def reader(zf, name):
    return shapefile.Reader(**{e: io.BytesIO(zf.read(f'Shape/{name}.{e}')) for e in ('shp', 'dbf')}, encoding='cp1252')


# ---- roads -------------------------------------------------------------------------------------------------------------------------
def dbf_columns(buf, want):
    """Only some columns of a very big .dbf, without reading it row by row."""
    n, head, size = struct.unpack('<IHH', buf[4:12])
    at, col, i = 1, {}, 32
    while buf[i] != 13:
        name, width = bytes(buf[i:i + 11]).split(b'\0')[0].decode(), buf[i + 16]
        col[name] = (at, width)
        at += width
        i += 32
    t = np.dtype({'names': want, 'formats': [f'S{col[w][1]}' for w in want], 'offsets': [col[w][0] for w in want], 'itemsize': size})
    rows = np.frombuffer(buf, dtype=t, offset=head, count=n)
    return {w: np.char.strip(rows[w]) for w in want}


def shp_lines(shp, shx, picks):
    off = np.frombuffer(shx, dtype='>i4', offset=100).reshape(-1, 2)[:, 0].astype(np.int64) * 2
    for i in picks:
        o = off[i] + 8
        kind, *_, parts, pts = struct.unpack_from('<i4d2i', shp, o)
        if kind == 0:
            continue
        start = [*struct.unpack_from(f'<{parts}i', shp, o + 44), pts]
        xy = np.frombuffer(shp, dtype='<f8', offset=o + 44 + 4 * parts, count=pts * 2).reshape(-1, 2)
        for a, b in zip(start, start[1:]):
            if b - a > 1:
                yield i, xy[a:b]


SIDE_ROAD = re.compile(r'\b(Frontage|Service|Svc|Access|Ramp|Hov|Feeder|Turnaround|Exit)\b', re.I)
TX_NAMED = re.compile(r'^(?:[NSEW] )?(FM|RM|Farm to Market Rd|Ranch Rd|Park Rd|State Loop|State Spur|Loop|Spur)\s*(\d+)\b')
TX_SHORT = {'Farm to Market Rd': 'FM', 'Ranch Rd': 'RM', 'State Loop': 'Loop', 'State Spur': 'Spur', 'Park Rd': 'Park Road'}
QUAL = {'Bus': 'Bus', 'Alt': 'Alt', 'Byp': 'Byp', 'Spr': 'Spur', 'Con': 'Conn'}


def first_route(v):
    """'Bus,61,84' -> '84' (the main road goes before a business route); 'Alt,98' -> '98 Alt'; '63,167' -> '63'."""
    plain, other, q = [], [], None
    for t in v.split(','):
        t = t.strip()
        if t in QUAL:
            q = QUAL[t]
        elif t:
            m = re.fullmatch(r'(?:I-\s*)?(\d+\w?)', t)
            if m:
                (other if q else plain).append(m[1] + (f' {q}' if q else ''))
            q = None
    return (plain or other or [None])[0]


def road_class(st, frc, inter, us, state, name):
    """-> (class, label) or None when the road is left off the map."""
    if frc not in ('1', '2', '3', '4') or SIDE_ROAD.search(name):
        return None
    if inter and (r := first_route(inter)):
        return ('u' if ' ' in r else 'i', f'I-{r}')
    if us and (r := first_route(us)):
        return 'u', f'US {r}'
    if st == 'TX' and re.search(r'Sam Houston|Beltway', name):
        return 't', 'Beltway 8'
    if st == 'TX' and frc == '1' and first_route(state) == '8':
        return 't', 'Beltway 8'
    if state and frc != '4' and (r := first_route(state)):
        return ('t' if frc == '1' else 's'), f'{st} {r}'
    if st == 'TX' and (m := TX_NAMED.match(name)):
        return 's', f'{TX_SHORT.get(m[1], m[1])} {m[2]}'
    if frc in '12' and name and re.search(r'\b(Expy|Tollway|Toll Rd|Tpke|Turnpike|Pkwy|Fwy|Cswy|Causeway)\b', name) and not re.search(r'Approach', name):
        n = re.sub(r'^[NSEW] ', '', name)
        n = 'Lake Pontchartrain Causeway' if 'Pontchartrain' in n else n
        return ('t' if frc == '1' else 's'), n.replace('Expy', 'Expressway').replace('Pkwy', 'Parkway').replace('Fwy', 'Freeway').replace('Cswy', 'Causeway')
    return None


def state_roads(job):
    raw, state = job
    st = STATES[state]
    zf = zipfile.ZipFile(os.path.join(raw, f'TRAN_{state}_State_Shape.zip'))
    want = ['interstate', 'us_route', 'state_rout', 'tnmfrc', 'name']
    got = {}
    for n in sorted(x[:-4] for x in zf.namelist() if re.search(r'Trans_RoadSegment(_\d+)?\.shp$', x)):
        c = dbf_columns(zf.read(n + '.dbf'), want)
        named = np.char.startswith(c['name'], b'FM ') | np.char.startswith(c['name'], b'RM ') | (np.char.find(c['name'], b'Park Rd') >= 0) | (np.char.find(c['name'], b'Loop') >= 0) | (np.char.find(c['name'], b'Spur') >= 0) | (np.char.find(c['name'], b'Farm to') >= 0)
        maybe = (c['interstate'] != b'') | (c['us_route'] != b'') | (c['state_rout'] != b'') | np.isin(c['tnmfrc'], [b'1', b'2']) | (named if st == 'TX' else False)
        kind = {}
        for i in np.flatnonzero(maybe):
            k = road_class(st, *(c[w][i].decode('utf-8', 'replace') for w in ('tnmfrc', 'interstate', 'us_route', 'state_rout', 'name')))
            if k:
                kind[i] = (*k, c['tnmfrc'][i])
        for i, xy in shp_lines(zf.read(n + '.shp'), zf.read(n + '.shx'), kind):
            k, r, frc = kind[i]
            top = STATE_ROADS_N if k in 'st' else NORTH
            if xy[:, 0].max() < WEST or xy[:, 0].min() > EAST or xy[:, 1].min() > top:
                continue
            got.setdefault((k, r), []).append((frc, xy))
    # a state road that is a freeway for some miles stays one kind of road all the way, or its pieces float around alone far out
    for r in {r for k, r in got if k == 't'} & {r for k, r in got if k == 's'}:
        size = {k: sum(np.hypot(*np.diff(xy, axis=0).T).sum() for _, xy in got[k, r]) for k in 'ts'}
        k = 't' if size['t'] > size['s'] else 's'
        got[k, r] = got.pop(('t', r)) + got.pop(('s', r))
    out = []
    for (k, r), parts in got.items():
        out += [(k, r, g) for g in one_line([LineString(xy) for _, xy in sorted(parts, key=lambda p: p[0])], k)]
    return state, out


def pieces(g):
    return [x for x in getattr(g, 'geoms', [g]) if x.geom_type == 'LineString']


def one_line(parts, k):
    """A divided highway comes as two lines side by side: keep one, so it draws and is labeled once."""
    merged = linemerge(parts)
    todo = sorted(getattr(merged, 'geoms', [merged]), key=lambda g: -g.length)
    kept, near, gap = [], None, 0.1 * KM   # 100 m
    small = 0.4 * KM
    for g in todo:
        if g.length < small / 4 and len(todo) > 1:
            continue
        g = g.simplify(SIMPLIFY)
        for p in ([g] if near is None else [x for x in pieces(g.difference(near)) if x.length > small]):
            if near is not None:   # it was cut 100 m short of the line it leaves: join it again
                c = list(p.coords)
                for end in (0, -1):
                    q = min((h.interpolate(h.project(Point(c[end]))) for h in kept), key=Point(c[end]).distance)
                    if q.distance(Point(c[end])) < gap * 1.3:
                        c.insert(0 if end == 0 else len(c), (q.x, q.y))
                p = LineString(c)
            kept.append(p)
            b = p.buffer(gap, quad_segs=2)
            near = b if near is None else near.union(b)
    return kept


# ---- state lines -------------------------------------------------------------------------------------------------------------------
def outlines(raw):
    P = {}
    for s in ['Florida', *STATES]:
        zf = zipfile.ZipFile(os.path.join(raw, f'GOVTUNIT_{s}_State_Shape.zip'))
        P[s] = shape(reader(zf, 'GU_StateOrTerritory').shape(0).__geo_interface__)
        if s == 'Texas':
            mexico = linemerge([shape(x.__geo_interface__) for x in reader(zf, 'GU_InternationalBoundaryLine').shapes()])
    return P, mexico


def shared(a, b):
    g = a.boundary.intersection(b.boundary)
    g = linemerge([x for x in getattr(g, 'geoms', [g]) if x.geom_type == 'LineString'])
    if g.geom_type != 'LineString':
        raise SystemExit('two states share more than one line: look at the source again')
    return g


def from_coast(g, cut):
    """The line running inland from the coast. cut: (0 = longitude or 1 = latitude, value) where it leaves the land."""
    c = list(g.coords)
    if cut is None:
        return LineString(c if c[0][1] < c[-1][1] else c[::-1])
    axis, v = cut
    sea = (lambda p: p[1] < v) if axis else (lambda p: p[0] > v)
    if not sea(c[0]):
        c = c[::-1]
    if not sea(c[0]) or sea(c[-1]):
        raise SystemExit(f'cut {cut} does not split the line')
    i = next(i for i, p in enumerate(c) if not sea(p))
    p, q = c[i - 1], c[i]
    t = (v - p[axis]) / (q[axis] - p[axis])
    return LineString([(p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])), *c[i:]])


ANCHORS = ['left', 'bottom-left', 'bottom', 'bottom-right', 'right', 'top-right', 'top', 'top-left']   # the part of the word that touches the line, for a name to the east, north-east, north...


def names_on(line, left, right, is_left):
    """Pairs of points: the state on each side. Closer together the closer you look; the first ones near the coast. is_left(x, y): which side is it?"""
    out, L = [], line.length
    for z, every, reach in ((5, 2.4, 99), (7, 1.2, 99), (9, 0.4, 2), (11, 0.12, 1), (13, 0.04, 0.6)):
        px = 360 / (512 * 2 ** z)
        d = every * 0.3
        while d < min(L, reach):   # the closer ones only near the sea
            for shift in (0, 0.1, -0.1, 0.2, -0.2):   # in a tight bend there is no room: try a little farther on
                at = min(L, max(0, d + shift * every))
                a, b, p = line.interpolate(max(0, at - every / 5)), line.interpolate(min(L, at + every / 5)), line.interpolate(at)
                across = math.degrees(math.atan2(b.y - a.y, (b.x - a.x) * math.cos(math.radians(p.y)))) + 90
                stretch = 1 / math.cos(math.radians(p.y))

                def ways(turn, want):
                    """Directions, best first, in which the whole word stands in its own state."""
                    good = [i for i in range(8) if all(is_left(p.x + r * px * math.cos(i * math.pi / 4) * (stretch if i % 2 else 1), p.y + r * px * math.sin(i * math.pi / 4)) == want for r in (12, 35, 70))]
                    return sorted(good, key=lambda i: abs((i * 45 - across - turn + 180) % 360 - 180))
                pick = next(((i, j) for i in ways(0, True) for j in ways(180, False) if (i - j) % 8 in (3, 4, 5)), None)
                if pick:
                    out += [({'s': n, 'a': ANCHORS[i], 'z': z}, p) for n, i in zip((left, right), pick)]
                    break
            d += every
    return out


# ---- towns -------------------------------------------------------------------------------------------------------------------------
class Mask:
    """The app's own water outline (data/water, data/west/water): is a point in the water, how far is the water?"""
    def __init__(self):
        self.parts = []
        for d in ('data/water', 'data/west/water'):
            j = json.load(open(os.path.join(ROOT, d, 'index.json')))
            w, s, e, n = j['bbox']
            im = np.array(Image.open(os.path.join(ROOT, d, j['coarse']['f'])).convert('RGBA'))[:, :, 3] > 127
            tiles = [(t['bbox'], os.path.join(ROOT, d, t['f']) if 'f' in t else t['water'] > 0.5) for t in j['tiles']]
            self.parts.append(((w, s, e, n), im, tiles))
        self.open = {}

    @staticmethod
    def _y(lat):
        return math.log(math.tan(math.pi / 4 + math.radians(lat) / 2))

    def _px(self, im, box_, x, y):
        w, s, e, n = box_
        h = im.shape[0]
        r = int((self._y(n) - self._y(y)) / (self._y(n) - self._y(s)) * h)
        c = int((x - w) / (e - w) * im.shape[1])
        return bool(im[min(max(r, 0), h - 1), min(max(c, 0), im.shape[1] - 1)])

    def at(self, x, y):
        for (w, s, e, n), im, tiles in self.parts:
            if not (w <= x < e and s <= y < n):
                continue
            for b, f in tiles:
                if b[0] <= x < b[2] and b[1] <= y < b[3]:
                    if isinstance(f, bool):
                        return f
                    if f not in self.open:
                        self.open[f] = np.array(Image.open(f).convert('RGBA'))[:, :, 3] > 127
                    return self._px(self.open[f], b, x, y)
            return self._px(im, (w, s, e, n), x, y)
        return False

    def ring(self, x, y, km, n=16):
        for i in range(n):
            a = 2 * math.pi * i / n
            yield x + km * KM * math.cos(a) / math.cos(math.radians(y)), y + km * KM * math.sin(a)

    def near(self, x, y, km):
        steps = [km] if km <= 1 else [km * f for f in (0.05, 0.1, 0.2, 0.35, 0.5, 0.75, 1)]
        return self.at(x, y) or any(self.at(*q) for s in steps for q in self.ring(x, y, s))

    def to_land(self, x, y):
        if not self.at(x, y):
            return x, y
        for km in (0.15, 0.3, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8):
            for q in self.ring(x, y, km):
                if not self.at(*q):
                    return q
        return None


CLUTTER = re.compile(r'\b(Mobile Home|Mobile Park|Trailer|RV|Campground|Camping|Camp|Resort|Phase \d+|Addition|Residential|'
                     r'Apartments?|Condominiums?|Subdivision|Unit \d+|Estates|Acres|Mobile Manor|Mobile Village|Colonia|Plantation|Heights|Terrace|Woods|Hills|Place|Park|Manor|Gardens|Village)\b', re.I)


def norm(name):
    return re.sub(r'[^a-z]', '', name.lower().replace('saint ', 'st ').replace('st. ', 'st '))


def km(a, b):
    return math.hypot((a[0] - b[0]) * math.cos(math.radians(a[1])), a[1] - b[1]) / KM


def state_towns(raw, state, mask):
    st = STATES[state]
    z = zipfile.ZipFile(os.path.join(raw, f'DomesticNames_{st}_Text.zip'))
    rows = csv.DictReader(io.TextIOWrapper(z.open(next(n for n in z.namelist() if n.endswith('.txt'))), encoding='utf-8-sig'), delimiter='|')
    gnis = {}
    for r in rows:
        if r['feature_class'] == 'Populated Place' and '(historical)' not in r['feature_name'] and float(r['prim_long_dec'] or 0):
            gnis.setdefault(norm(r['feature_name']), []).append((r['feature_name'].strip(), (float(r['prim_long_dec']), float(r['prim_lat_dec']))))
    zf = zipfile.ZipFile(os.path.join(raw, f'GOVTUNIT_{state}_State_Shape.zip'))
    out, placed = [], []

    def add(name, xy, props):
        x, y = xy
        if not (WEST <= x <= EAST and SOUTH <= y <= NORTH) or not (land := mask.to_land(x, y)):
            return
        out.append(({'n': name, **props, 'st': st}, Point(land)))
        placed.append((norm(name), land))

    for layer in ('GU_IncorporatedPlace', 'GU_UnincorporatedPlace'):
        r = reader(zf, layer)
        for rec, sh in zip(r.records(), r.shapes()):
            name, pop = re.sub(r'\s*\(balance\)|-\w+ County.*| (consolidated|unified) government.*', '', rec['PLACE_NAME']), int(rec['POPULATION'] or 0)
            area = shape(sh.__geo_interface__)
            mid = area.representative_point()
            # the middle of town, not the middle of the city limits: Corpus Christi's run far out into the bay
            hits = [q for _, q in gnis.get(norm(name), []) if area.distance(Point(q)) < 0.02]
            xy = min(hits, key=lambda q: mid.distance(Point(q))) if hits else (mid.x, mid.y)
            city = layer == 'GU_IncorporatedPlace' or pop >= 8000   # Metairie and The Woodlands are not cities on paper
            if city:
                zoom = 5 if pop >= 100000 else 6 if pop >= 25000 else 7 if pop >= 8000 else 8 if pop >= 2000 else 9
                if xy[1] > STATE_ROADS_N and zoom > 6:
                    continue
                add(name, xy, {'p': pop, 'z': zoom})
            elif xy[1] <= STATE_ROADS_N and mask.near(*xy, 60):
                add(name, xy, {'p': 0, 'z': 9, 'c': 1})
    for key, many in gnis.items():
        for name, xy in many:
            if CLUTTER.search(name) or not (SOUTH <= xy[1] <= STATE_ROADS_N and WEST <= xy[0] <= EAST) or not mask.near(*xy, 25):
                continue
            if any(km(xy, q) < (12 if key == k else 0.8) for k, q in placed if abs(q[1] - xy[1]) < 0.12):
                continue
            add(name, xy, {'p': 0, 'z': 11, 'c': 2, **({'w': 1} if mask.near(*xy, 1) else {})})
    return out


# ---- all of it ---------------------------------------------------------------------------------------------------------------------
def coords(g):
    pts = []
    for x, y in g.coords:
        p = [round(x, DIGITS), round(y, DIGITS)]
        if not pts or p != pts[-1]:
            pts.append(p)
    return pts


def main():
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    raw = sys.argv[1]
    os.makedirs(raw, exist_ok=True)
    for s in ['Florida', *STATES]:
        fetch(raw, f'{BASE}/GovtUnit/Shape/GOVTUNIT_{s}_State_Shape.zip')
        if s != 'Florida':
            fetch(raw, f'{BASE}/Tran/Shape/TRAN_{s}_State_Shape.zip')
            fetch(raw, f'{BASE}/GeographicNames/DomesticNames/DomesticNames_{STATES[s]}_Text.zip')
    lines, points = [], []   # (props, geometry)

    print('State lines...')
    P, mexico = outlines(raw)
    frame = box(WEST, SOUTH, EAST, NORTH)
    pretty = lambda s: s.replace('_', ' ')
    for a, b, cut in BORDERS:
        g = from_coast(shared(P[a], P[b]), cut)
        start = Point(g.coords[0])
        g = max(pieces(g.intersection(frame)), key=lambda x: x.length)
        if Point(g.coords[0]).distance(start) > Point(g.coords[-1]).distance(start):
            g = LineString(g.coords[::-1])
        # which state is on the left, going inland: try a little to the side of the line at several places
        left = 0
        for f in np.linspace(0.1, 0.9, 17):
            p, q = g.interpolate(f, normalized=True), g.interpolate(f + 0.002, normalized=True)
            d = math.hypot(q.x - p.x, q.y - p.y) or 1
            left += P[a].contains(Point(p.x - (q.y - p.y) / d * 0.01, p.y + (q.x - p.x) / d * 0.01)) or -1
        if abs(left) < 5:
            sys.exit(f'{a} / {b}: cannot tell the sides apart')
        sides = (a, b) if left > 0 else (b, a)
        lines.append(({'b': 1}, g.simplify(0.0002)))
        points += names_on(g, *map(pretty, sides), lambda x, y, q=prep(P[sides[0]]): q.contains(Point(x, y)))
        print(f'   {a} / {b}: {g.length / KM:.0f} km from {g.coords[0][1]:.3f} N {-g.coords[0][0]:.3f} W')
    m = mexico if mexico.geom_type == 'LineString' else max(mexico.geoms, key=lambda x: x.length)
    c = list(m.coords)
    m = LineString(c if c[0][0] > c[-1][0] else c[::-1])
    m = max(pieces(m.intersection(box(WEST, 25, -97.146, NORTH))), key=lambda x: x.length)
    if m.coords[0][0] < m.coords[-1][0]:
        m = LineString(m.coords[::-1])
    lines.append(({'b': 2}, m.simplify(0.0002)))
    points += names_on(m, 'Mexico', 'Texas', lambda x, y, q=prep(P['Texas']): not q.contains(Point(x, y)))   # going up the river, west: Mexico is on the left

    print('Roads...')
    mask = Mask()
    with ProcessPoolExecutor(3) as ex:
        for state, got in ex.map(state_roads, [(raw, s) for s in sorted(STATES, key=lambda s: s != 'Texas')]):
            n = 0
            for k, r, g in got:
                g = g.intersection(box(WEST, SOUTH, EAST, STATE_ROADS_N if k in 'st' else NORTH))
                for p in pieces(g):
                    mid = p.interpolate(0.5, normalized=True)
                    if re.match(r'(FM|RM|Loop|Spur|Park Road) ', r) and not mask.near(mid.x, mid.y, 45):
                        continue   # Texas has thousands of these: only the ones that get you to the water
                    lines.append(({'k': k, 'r': r}, p))
                    n += 1
            print(f'   {state}: {n} lines')

    print('Towns...')
    for s in STATES:
        t = state_towns(raw, s, mask)
        points += t
        print(f'   {s}: {len(t)}')

    for path, side in (('data/land-near.json', box(LINE, 20, -70, 40)), ('data/west/land.json', box(-110, 20, LINE, 40))):
        west, feats = 'west' in path, []
        for props, g in lines:
            if 'b' in props:   # every state line is in the file that is always read, so none is missing from the zoomed-out map
                if west:
                    continue
            else:
                g = g.intersection(side)
            for p in pieces(g):
                if len(q := coords(p)) > 1:
                    feats.append({'type': 'Feature', 'properties': props, 'geometry': {'type': 'LineString', 'coordinates': q}})
        for props, g in points:
            if ('s' in props and not west) or ('n' in props and (g.x < LINE) == west):
                feats.append({'type': 'Feature', 'properties': props, 'geometry': {'type': 'Point', 'coordinates': coords(g)[0]}})
        out = os.path.join(ROOT, path)
        with open(out + '.tmp', 'w') as f:
            json.dump({'type': 'FeatureCollection', 'source': 'USGS The National Map: roads and boundaries (US Census Bureau TIGER; Mexican border: IBWC), USGS GNIS place names',
                       'built': time.strftime('%Y-%m-%d'), 'features': feats}, f, separators=(',', ':'), ensure_ascii=False)
        os.replace(out + '.tmp', out)
        print(f'Wrote {path}: {len(feats)} features, {os.path.getsize(out) / 1e6:.2f} MB')


if __name__ == '__main__':
    main()
