#!/usr/bin/env python3
"""Patch the existing inshore tiles with the Northeast Florida and Panhandle jetties and St Marys Entrance.

For every inshore cell within 3 km of a jetty line, hard_structure distance becomes the smaller of
the stored value and the straight-line distance from the cell center to the jetty. For every cell
within 12.7 km of an added inlet point, inlet distance becomes the smaller of the stored value and
the distance to that point. Nothing else changes. Safe to run twice (min() is idempotent).

usage: python3 -I tools/inshore_patches/apply_ne_jetties.py [REPO_DIR [ne|pan]]
"""
import json
import math
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
REPO = sys.argv[1] if len(sys.argv) > 1 else os.path.dirname(os.path.dirname(HERE))
TILES = os.path.join(REPO, 'data/inshore')
JETTY_REACH_M = 3000
INLET_REACH_M = 12_700


def xy(lon, lat, lat0):
    return lon * 111_320 * math.cos(math.radians(lat0)), lat * 111_320


def seg_dist(p, a, b):
    ax, ay = a; bx, by = b; px, py = p
    dx, dy = bx - ax, by - ay
    L2 = dx * dx + dy * dy
    t = 0 if L2 == 0 else max(0, min(1, ((px - ax) * dx + (py - ay) * dy) / L2))
    return math.hypot(px - (ax + t * dx), py - (ay + t * dy))


NOTES = {
    'ne_jetties.geojson': 'tools/inshore_patches/ne_jetties.geojson: Mayport and Fernandina rock jetties added to hard_structure, St Marys Entrance added to inlet',
    'pan_jetties.geojson': 'tools/inshore_patches/pan_jetties.geojson: East Pass (Destin) and St. Andrew Pass (Panama City) rock jetties added to hard_structure',
}


def main():
    for name, note in NOTES.items():
        if len(sys.argv) < 3 or name.startswith(sys.argv[2] + '_'):
            patch(name, note)


def patch(name, note):
    with open(os.path.join(HERE, name)) as f:
        feats = json.load(f)['features']
    lat0 = 30.4
    segs, inlets = [], []
    for ft in feats:
        g = ft['geometry']
        if ft['properties']['kind'] == 'inlet':
            inlets.append(xy(*g['coordinates'], lat0))
            continue
        lines = [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']
        for l in lines:
            pts = [xy(x, y, lat0) for x, y in l]
            segs += list(zip(pts, pts[1:]))
    lons = [c[0] for ft in feats for c in (ft['geometry']['coordinates'] if ft['geometry']['type'] == 'LineString' else [ft['geometry']['coordinates']] if ft['geometry']['type'] == 'Point' else [p for l in ft['geometry']['coordinates'] for p in l])]
    lats = [c[1] for ft in feats for c in (ft['geometry']['coordinates'] if ft['geometry']['type'] == 'LineString' else [ft['geometry']['coordinates']] if ft['geometry']['type'] == 'Point' else [p for l in ft['geometry']['coordinates'] for p in l])]
    pad = 0.15
    box = (min(lons) - pad, min(lats) - pad, max(lons) + pad, max(lats) + pad)

    with open(os.path.join(TILES, 'index.json')) as f:
        index = json.load(f)
    G = index['grid']
    ch = {c: i for i, c in enumerate(index['channels'])}
    unit = index['dist_unit_m']
    changed_hard = changed_inlet = 0
    for t in index['tiles']:
        b = t['bbox']
        if b[0] > box[2] or b[2] < box[0] or b[1] > box[3] or b[3] < box[1]:
            continue
        path = os.path.join(TILES, t['f'])
        buf = bytearray(open(path, 'rb').read())
        R = int.from_bytes(buf[0:4], 'little'); N = int.from_bytes(buf[4:8], 'little')
        off = 8 + R * 6
        k = 0
        for r in range(R):
            o = 8 + r * 6
            row = int.from_bytes(buf[o:o + 2], 'little'); c0 = int.from_bytes(buf[o + 2:o + 4], 'little'); n = int.from_bytes(buf[o + 4:o + 6], 'little')
            for j in range(n):
                gx = t['tx'] * G['tile'] + c0 + j
                gy = t['ty'] * G['tile'] + row
                lon = G['west'] + (gx + 0.5) * G['step']; lat = G['north'] - (gy + 0.5) * G['step']
                if box[0] <= lon <= box[2] and box[1] <= lat <= box[3]:
                    p = xy(lon, lat, lat0)
                    if segs:
                        d = min(seg_dist(p, a, bb) for a, bb in segs)
                        if d <= JETTY_REACH_M:
                            i = off + ch['hard_structure'] * N + k
                            q = min(254, int(d // unit['hard_structure']))
                            if buf[i] == 255 or q < buf[i]:
                                buf[i] = q; changed_hard += 1
                    for ip in inlets:
                        d = math.hypot(p[0] - ip[0], p[1] - ip[1])
                        if d <= INLET_REACH_M:
                            i = off + ch['inlet'] * N + k
                            q = min(254, int(d // unit['inlet']))
                            if buf[i] == 255 or q < buf[i]:
                                buf[i] = q; changed_inlet += 1
                k += 1
        assert k == N, (t['f'], k, N)
        with open(path, 'wb') as f:
            f.write(buf)
    patches = index.setdefault('patches', [])
    if note not in patches:
        patches.append(note)
    with open(os.path.join(TILES, 'index.json'), 'w') as f:
        json.dump(index, f, separators=(',', ':'))
    print(name, 'hard_structure cells changed', changed_hard, '; inlet cells changed', changed_inlet)


if __name__ == '__main__':
    main()
