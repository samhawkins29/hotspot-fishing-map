"""The road map for "The drive" (js/drive.js): Overture road lines -> the roads that the quickest drives between Florida's towns and
its ramps and marinas use, small enough to keep on a tablet.

  graph()    every road from tertiary up, plus small streets near a ramp or marina, as a directed graph (one-way roads kept)
  prune()    keeps the roads on the quickest way from each town to each ramp and marina, and back
  write()    data/drive-net.json + data/drive-net.bin (format: at write() below, read by js/drive-engine.js)

Minutes use the posted limit where the map has one, never over 65 mph, a bit less on roads with lights: no traffic, no stops.
needs: numpy, scipy, pyarrow. Called by tools/road_stops/build.py.
"""
import json
import math
import struct
from multiprocessing import Pool

import numpy as np
import pyarrow as pa
import pyarrow.compute as pc
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from scipy.spatial import cKDTree

import overture

BIG = ['motorway', 'trunk', 'primary', 'secondary', 'tertiary']
SMALL = ['residential', 'unclassified', 'service', 'living_street']
MPH = {'motorway': 65, 'trunk': 52, 'primary': 45, 'secondary': 40, 'tertiary': 33, 'unclassified': 30, 'residential': 25, 'living_street': 15, 'service': 12}
TOP_MPH = 65         # our choice for a towed boat
LIGHTS = 0.87        # share of the posted limit kept on roads with lights and side streets (our choice)
CELL = 0.02          # degrees: small streets are kept in this cell around a ramp or marina, and the eight beside it
R_MI = 3958.8
KEEP_MI = 1.0        # a road without a junction still gets a point this often, so a stop on it is not tied to a far corner
COS = math.cos(math.radians(28.5))
COLS = ['geometry', 'class', 'subclass', 'connectors', 'access_restrictions', 'speed_limits', 'routes', 'names']


def read_roads(release, near):
    cells = set()
    for lon, lat in near:
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                cells.add((math.floor(lon / CELL) + a) * 100000 + math.floor(lat / CELL) + b)
    cells = np.array(sorted(cells))
    big, small = pa.array(BIG), pa.array(SMALL)

    def keep(t):
        b = t['bbox'].combine_chunks()
        k = np.floor(np.array(b.field('xmin')) / CELL).astype(int) * 100000 + np.floor(np.array(b.field('ymin')) / CELL).astype(int)
        return t.filter(pc.or_(pc.is_in(t['class'], value_set=big), pc.and_(pc.is_in(t['class'], value_set=small), pa.array(np.isin(k, cells)))))

    return overture.read(release, 'transportation/type=segment', COLS, keep)


def road_name(r):
    """I-10, US-98, SR-528; else the street's own name."""
    best = None
    for x in r['routes'] or []:
        net, ref = x.get('network') or '', x.get('ref')
        if not ref or not net.startswith('US'):
            continue
        rank, name = (0, f'I-{ref}') if net == 'US:I' else (1, f'US-{ref}') if net == 'US:US' else (2, f'SR-{ref}') if net == 'US:FL' else (9, None)
        if name and (best is None or rank < best[0]):
            best = (rank, name)
    return best[1] if best else (r['names'] or {}).get('primary') or ''


def _denied(r):
    """Directions a car can't drive: {'forward', 'backward'}."""
    out = set()
    for a in r['access_restrictions'] or []:
        w = a.get('when') or {}
        if a['access_type'] != 'denied' or (a.get('between') and a['between'][1] - a['between'][0] < 0.5):
            continue
        if (w.get('mode') and not {'motor_vehicle', 'car'} & set(w['mode'])) or w.get('during') or w.get('vehicle'):
            continue
        if w.get('heading'):
            out.add(w['heading'])
        elif not w.get('using'):
            out |= {'forward', 'backward'}
    return out


def _parse(batch):
    out = []
    for r in batch.to_pylist():
        no = _denied(r)
        if len(no) == 2:
            continue
        g = r['geometry']
        n = struct.unpack_from('<I', g, 5)[0]
        xy = np.frombuffer(g, '<f8', n * 2, 9).reshape(-1, 2)
        rad = np.radians(xy)
        d = np.diff(rad, axis=0)
        cum = np.r_[0, np.cumsum(R_MI * np.hypot(d[:, 0] * np.cos((rad[1:, 1] + rad[:-1, 1]) / 2), d[:, 1]))]
        if cum[-1] == 0:
            continue
        mph = MPH[r['class']]
        lim = [s['max_speed']['value'] * (1 if s['max_speed']['unit'] == 'mph' else 0.6214) for s in r['speed_limits'] or [] if s.get('max_speed')]
        if lim:
            mph = min(TOP_MPH, max(lim)) * (1 if r['class'] == 'motorway' else LIGHTS)
        if r['subclass'] == 'link':
            mph = min(mph, 35)
        at = [(c['connector_id'], c['at'] * cum[-1]) for c in sorted(r['connectors'] or [], key=lambda c: c['at'])]
        out.append((at, xy.astype('f8'), cum, mph, no, r['class'] == 'motorway' or (r['subclass'] == 'link'), road_name(r)))
    return out


def graph(table):
    """-> dict: pos (n,2), u, v, mi, mins, seg, a, b (miles along the line), roads [(xy, cum, name)], pull (nodes where you can leave the highway)"""
    ids, pos, rows, roads, pull = {}, [], [], [], set()
    with Pool(4) as p:
        for part in p.imap(_parse, table.to_batches(8000)):
            for at, xy, cum, mph, no, fast, name in part:
                s = len(roads)
                roads.append((xy, cum, name))
                N = []
                for k, m in at:
                    i = ids.get(k)
                    if i is None:
                        i = ids[k] = len(pos)
                        pos.append((np.interp(m, cum, xy[:, 0]), np.interp(m, cum, xy[:, 1])))
                    N.append(i)
                    if not fast:
                        pull.add(i)
                for j in range(len(at) - 1):
                    i, k, a, b = N[j], N[j + 1], at[j][1], at[j + 1][1]
                    if i == k:
                        continue
                    if 'forward' not in no:
                        rows.append((i, k, b - a, (b - a) / mph * 60, s, a, b))
                    if 'backward' not in no:
                        rows.append((k, i, b - a, (b - a) / mph * 60, s, b, a))
    E = np.array(rows)
    E = E[np.lexsort((E[:, 3], E[:, 1], E[:, 0]))]
    E = E[np.r_[True, (np.diff(E[:, 0]) != 0) | (np.diff(E[:, 1]) != 0)]]  # two roads between the same corners: the quicker one
    pos = np.array(pos)
    g = {'pos': pos, 'u': E[:, 0].astype(int), 'v': E[:, 1].astype(int), 'mi': E[:, 2], 'mins': E[:, 3], 'seg': E[:, 4].astype(int), 'a': E[:, 5], 'b': E[:, 6], 'roads': roads}
    n = len(pos)
    g['M'] = csr_matrix((g['mins'], (g['u'], g['v'])), shape=(n, n))
    g['MI'] = csr_matrix((g['mi'], (g['u'], g['v'])), shape=(n, n))
    _, lab = connected_components(g['M'], directed=True, connection='strong')
    main = lab == np.bincount(lab).argmax()
    ok = np.zeros(n, bool)
    ok[list(pull)] = True
    g['ok'] = np.where(ok & main)[0]  # corners you can start or stop at, joined to the rest both ways
    g['kd'] = cKDTree(pos[g['ok']] * [COS, 1])
    return g


def snap(g, pts):
    """Nearest corner for each (lon, lat) and the straight line to it in miles."""
    d, i = g['kd'].query(np.array(pts) * [COS, 1])
    return g['ok'][i], d * 69.05


_g = _ends = None


def _init(g, ends):
    global _g, _ends
    _g, _ends = (g['M'], g['M'].T.tocsr()), ends


def _trees(starts):
    out = set()
    for back, m in enumerate(_g):
        _, pred = dijkstra(m, indices=starts, return_predecessors=True)
        for k, s in enumerate(starts):
            p, seen = pred[k], {s}
            for w in _ends:
                while w not in seen and p[w] >= 0:
                    seen.add(w)
                    q = p[w]
                    out.add((w, q) if back else (q, w))
                    w = q
    return out


def prune(g, towns, ends, workers=4):
    """(from, to) of every road piece on the quickest way from a town to a ramp or marina, or back."""
    towns = sorted(set(map(int, towns)))
    used = set()
    with Pool(workers, _init, ({'M': g['M']}, sorted(set(map(int, ends))))) as p:
        for o in p.imap_unordered(_trees, [towns[i:i + 8] for i in range(0, len(towns), 8)]):
            used |= o
    return used


def reach(g, nodes, stops):
    """How each stop joins the kept roads: [(node in, miles, minutes, node out, miles, minutes)], following real roads."""
    nodes = np.array(sorted(nodes))
    res = []
    for m in (g['M'], g['M'].T.tocsr()):
        dist, pred, src = dijkstra(m, indices=nodes, min_only=True, return_predecessors=True)
        MI = g['MI'] if not res else g['MI'].T.tocsr()
        part = []
        for s in stops:
            mi, w = 0.0, s
            while pred[w] >= 0:
                mi += MI[pred[w], w]
                w = pred[w]
            part.append((int(src[s]), mi, float(dist[s])))
        res.append(part)
    return [(*a, *b) for a, b in zip(*res)]


def contract(g, used, keep):
    """Join road pieces end to end between the points we need. -> edges [(from, to, miles, minutes, name, [[lon, lat]...])]"""
    idx = {}
    for k, (a, b) in enumerate(zip(g['u'], g['v'])):
        idx[(int(a), int(b))] = k
    nxt, prv, nb = {}, {}, {}
    for a, b in used:
        a, b = int(a), int(b)
        nxt.setdefault(a, set()).add(b)
        prv.setdefault(b, set()).add(a)
        nb.setdefault(a, set()).add(b)
        nb.setdefault(b, set()).add(a)
    pull = set(map(int, g['ok']))
    keep = set(map(int, keep)) & nb.keys()
    # a point stays when roads meet or split there: any more than one way in and one way out, or two two-way ends
    for x, n in nb.items():
        i, o = prv.get(x, set()), nxt.get(x, set())
        if not ((len(n) == 2 and i == o == n) or (len(n) == 2 and len(i) == 1 and len(o) == 1 and i != o)):
            keep.add(x)
    def walk(a, b, stop):
        path, mi = [a, b], g['mi'][idx[(a, b)]]
        while path[-1] not in stop:
            c = [q for q in nxt.get(path[-1], ()) if q != path[-2]]
            if len(c) != 1:
                break
            path.append(c[0])
            mi += g['mi'][idx[(path[-2], c[0])]]
        return path, mi
    # long roads get a point every mile or so where you can turn off
    for a in list(keep):
        for b in nxt.get(a, ()):
            path, _ = walk(a, b, keep)
            since = 0
            for p, q in zip(path, path[1:]):
                since += g['mi'][idx[(p, q)]]
                if q in keep:
                    since = 0
                elif since >= KEEP_MI and q in pull:
                    keep.add(q)
                    since = 0
    edges = []
    for a in keep:
        for b in nxt.get(a, ()):
            path, mi = walk(a, b, keep)
            mins, names, line = 0, {}, []
            for p, q in zip(path, path[1:]):
                k = idx[(p, q)]
                mins += g['mins'][k]
                xy, cum, name = g['roads'][g['seg'][k]]
                names[name] = names.get(name, 0) + g['mi'][k]
                lo, hi = sorted((g['a'][k], g['b'][k]))
                mid = xy[(cum > lo + 1e-9) & (cum < hi - 1e-9)]
                line += [g['pos'][p], *(mid if g['b'][k] > g['a'][k] else mid[::-1])]
            line.append(g['pos'][path[-1]])
            edges.append((a, path[-1], mi, mins, max(names, key=names.get), np.array(line)))
    return edges


def thin(line, tol):
    """Douglas-Peucker, tol in degrees of latitude."""
    if len(line) < 3:
        return line
    p = line * [COS, 1]
    keep, todo = {0, len(p) - 1}, [(0, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        if b - a < 2:
            continue
        d = p[b] - p[a]
        q = p[a + 1:b] - p[a]
        L2 = d @ d
        t = np.clip(q @ d / L2, 0, 1) if L2 else np.zeros(len(q))
        far = np.hypot(*(q - t[:, None] * d).T)
        i = int(far.argmax())
        if far[i] > tol:
            i += a + 1
            keep.add(i)
            todo += [(a, i), (i, b)]
    return line[sorted(keep)]


def write(path, g, edges, head, tol=0.0012):
    """head: extra fields for the .json. Bin, little endian: lon, lat of each point (int32, 1e-5 degrees); then for each road piece from, to (uint32),
    miles, minutes (uint16, hundredths), name (uint16), 1 when it also runs the other way (uint16), bends (uint32 start of its bends);
    then the bends as steps from the point before (int16 pairs, 1e-4 degrees). -> {raw node: index}"""
    nodes = sorted({e[0] for e in edges} | {e[1] for e in edges})
    at = {n: i for i, n in enumerate(nodes)}
    seen, out = {}, []
    for a, b, mi, mins, name, line in edges:
        key = (b, a, round(mi, 2))
        if key in seen:
            out[seen[key]][5] = 1
            continue
        seen[(a, b, round(mi, 2))] = len(out)
        out.append([a, b, mi, mins, name, 0, line])
    names = sorted({e[4] for e in out})
    ni = {n: i for i, n in enumerate(names)}
    cols, bends = [[] for _ in range(7)], []
    for a, b, mi, mins, name, both, line in out:
        for c, v in zip(cols, (at[a], at[b], round(mi * 100), round(mins * 100), ni[name], both, len(bends) // 2)):
            c.append(v)
        x, y = np.round(g['pos'][a] * 1e4).astype(int)
        for px, py in np.round(thin(line, tol)[1:-1] * 1e4).astype(int):
            bends += [int(px - x), int(py - y)]
            x, y = px, py
    P = np.round(g['pos'][nodes] * 1e5).astype('<i4')
    blob = P.tobytes() + b''.join(np.array(c, t).tobytes() for c, t in zip(cols, ('<u4', '<u4', '<u2', '<u2', '<u2', '<u2', '<u4'))) + np.array(bends, '<i2').tobytes()
    with open(path + '.bin', 'wb') as f:
        f.write(blob)
    with open(path + '.json', 'w', encoding='utf8') as f:
        json.dump({**head, 'points': len(nodes), 'pieces': len(out), 'bends': len(bends) // 2, 'names': names}, f, ensure_ascii=False, separators=(',', ':'))
    return at
