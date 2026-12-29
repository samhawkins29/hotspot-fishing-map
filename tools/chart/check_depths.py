"""Are these depths about the same as the last good ones? Exits 1 if a lot is gone or water got deeper.

usage: python3 tools/chart/check_depths.py DEPTHS_DIR --last LAST_DEPTHS_DIR [--accept]      (folders made by depths.py)

The builders hold our depths to the download they are given. When that lacks something, or has feet for meters, they come out too deep
without any sign of it. NOAA's weekly changes are small, so this compares with last time:
1. the cuts that hold a tapped depth to the chart: how many squares now read deeper or shallower, in all and in blocks of 10 miles
2. the depth lines: how many miles of each, in all and in each degree tile
3. charted wrecks, rocks, obstructions and fish havens: how many, how many with a depth, the average depth, in all and in quarter degrees
--accept: a person looked at the list and NOAA really did change that much. It prints the list and passes.
"""
import argparse
import gzip
import json
import math
import sys
from collections import Counter
from pathlib import Path

import numpy as np

STEP_FT = 3                          # a smaller change of a square is not counted
BLOCK, CUTS = 100, 100               # squares along a block of about 10 miles; a block with fewer cuts of STEP_FT than this is not judged
DEEPER, SHALLOWER = .01, .03         # share of the cut squares that may read deeper / shallower by that much
LOCAL = .5                           # the same in one block, of the cuts of STEP_FT or more
FEWER, MORE, DEPTH = .10, .50, .15   # as in check_last.py: share gone / added, change of an average depth
GONE = .03                           # share of the dangers of one kind that may be gone: NOAA takes off a few a week
KINDS = ('wrecks', 'obstructions', 'rocks', 'fish havens')


def cuts(folder):
    """{tile: feet taken off each square}. Numbers near 65,536 stand for squares with no fine depth (tools/cap_depths.py)."""
    out = {}
    for t in json.loads((folder / 'depths.json').read_text())['safe']:
        b = np.frombuffer(gzip.decompress((folder / t['f']).read_bytes()), 'u1').reshape(2, -1)
        n = math.isqrt(b.shape[1])
        d = (b[0].astype('u2') | b[1].astype('u2') << 8).reshape(n, n)
        out[t['r'], t['c']] = np.cumsum(np.cumsum(d, 0, dtype='u2'), 1, dtype='u2')[1:-1, 1:-1].astype('i4')
    return out


def miles(folder):
    out = Counter()
    for f in json.loads((folder / 'contours.json').read_text())['features']:
        c, ft = f['geometry']['coordinates'], f['properties']['depth_ft']
        for (a, b), (x, y) in zip(c, c[1:]):
            out[ft, math.floor(b), math.floor(a)] += 60 * math.hypot((x - a) * math.cos(math.radians(b)), y - b)
    return out


def marks(folder):
    return json.loads((folder / 'charted-dangers.json').read_text())['marks']


def compare(last, now):
    out = []
    a, b = cuts(last), cuts(now)
    deep = shallow = was = 0
    for k in sorted(set(a) | set(b)):
        x = a.get(k, np.zeros((600, 600), 'i4'))
        d = b.get(k, np.zeros_like(x)) - x
        size = max(int((x > 0).sum()), 1)
        up, down = int((d <= -STEP_FT).sum()), int((d >= STEP_FT).sum())
        was, deep, shallow = was + size, deep + up, shallow + down
        for i in range(0, len(x), BLOCK):
            for j in range(0, len(x), BLOCK):
                p, q = x[i:i + BLOCK, j:j + BLOCK], d[i:i + BLOCK, j:j + BLOCK]
                big = p >= STEP_FT
                n, lost = int(big.sum()), int((q[big] <= -STEP_FT).sum())
                if n >= CUTS and lost > LOCAL * n:
                    out.append(f'tapped depths in tile {k[0]}_{k[1]}, block {i // BLOCK} down {j // BLOCK} across: {lost} of {n} squares deeper')
    if deep > DEEPER * was or shallow > SHALLOWER * was:
        out.append(f'tapped depths: {deep} squares deeper, {shallow} shallower, of {was} held to the chart last time')
    print(f'tapped depths: {was} squares held to the chart last time, {deep} now deeper by {STEP_FT} ft or more, {shallow} shallower')

    a, b = miles(last), miles(now)
    for ft in sorted({k[0] for k in a}):
        x, y = (sum(v for k, v in q.items() if k[0] == ft) for q in (a, b))
        print(f'{ft} ft line: {x:.0f} miles last time, {y:.0f} now')
        if y < x * (1 - FEWER) or y > x * (1 + MORE):
            out.append(f'{ft} ft line: {x:.0f} miles last time, {y:.0f} now')
    for k, x in a.items():
        if x >= 30 and b[k] < x / 2:
            out.append(f'{k[0]} ft line at {k[1]} N {-k[2]} W: {x:.0f} miles last time, {b[k]:.0f} now')

    a, b = marks(last), marks(now)
    for i, name in enumerate(KINDS):
        x, y = ([m for m in q if m[2] == i] for q in (a, b))
        dx, dy = ([m[3] for m in q if m[3] is not None] for q in (x, y))
        print(f'{name}: {len(x)} last time, {len(y)} now; with a depth {len(dx)}, {len(dy)}')
        for what, p, q in ((name, len(x), len(y)), (f'{name} with a depth', len(dx), len(dy))):
            if q < p * (1 - GONE) - 3 or q > p * (1 + MORE) + 50:
                out.append(f'{what}: {p} last time, {q} now')
        if dx and dy and abs(np.mean(dy) - np.mean(dx)) > max(DEPTH * np.mean(dx), 1):
            out.append(f'{name}: {np.mean(dx):.1f} ft over them on average last time, {np.mean(dy):.1f} now')
    x, y = (Counter((math.floor(m[1] * 4) / 4, math.floor(m[0] * 4) / 4) for m in q) for q in (a, b))
    out += [f'charted dangers at {k[0]} N {-k[1]} W: {n} last time, {y[k]} now' for k, n in x.items() if n >= 12 and y[k] < n / 2]
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('depths', type=Path)
    ap.add_argument('--last', type=Path, required=True)
    ap.add_argument('--accept', action='store_true')
    a = ap.parse_args()
    out = compare(a.last, a.depths)
    print(f'{len(out)} big changes')
    print('\n'.join(out[:60]))
    if out and not a.accept:
        sys.exit('NOT RIGHT: too different from the last good depths, which stay. If NOAA really changed this much, run the '
                 '"Update the sharp chart from NOAA" workflow by hand with "accept" ticked.')


if __name__ == '__main__':
    main()
