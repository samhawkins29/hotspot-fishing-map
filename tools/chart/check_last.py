"""Is this chart about as full as the last good one? Exits 1 if a lot is gone or depths jumped.

usage: python3 tools/chart/check_last.py CHART_DIR --last LAST_CHART_DIR [--accept]

check_chart.py only compares the chart with the download it was made from. When NOAA's service leaves something out or
changes a field, both are wrong in the same way and it passes. NOAA's weekly changes are small, so this compares with last time:
how many of each kind of thing at each zoom, how many of them have each detail (least depth, "dries", ...), the average depth, the values the drawing goes by,
and how many dangers, marks and depth numbers each area of about 20 miles has.
--accept: a person looked at the list and NOAA really did change that much. It prints the list and passes.
"""
import argparse
import glob
import gzip
import json
import multiprocessing as mp
import os
import struct
import sys
from collections import Counter, defaultdict

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from check_chart import fields, packed, value  # noqa: E402

ZOOMS = {3, 5, 8, 10, 12, 13}  # one for each of NOAA's six charts of a place
DEPTHS = {'ft', 'd1', 'd2', 'VERCLR_ft', 'VERCSA_ft', 'VERCCL_ft'}
SKIP = {'c', 'id', 'sz', 'az', 'mz', 'xz', 'yr', 'DSNM', 'k'}
# What the drawing goes by. NOAA has codes for some (WATLEV 3) and words for others; when that changes, marks come out wrong or not at all
WORDS = {'WATLEV', 'CATWRK', 'CATOBS', 'CATLAM', 'COLOUR', 'BOYSHP', 'BCNSHP', 'QUASOU', 'CATREA', 'LITCHR'}
FEWER, MORE, DETAIL, DEEPER = 0.10, 0.50, 0.10, 0.15   # share of things gone / added, of details gone, change of the average depth


def count(path):
    """{"zoom layer.class": {'n': how many, 'has': {detail: how many}, 'sum': {depth: total}}}, {area: how many}, {value: how many}"""
    res, area, words = defaultdict(lambda: [0, Counter(), Counter()]), Counter(), Counter()
    b = open(path, 'rb').read()
    ln = struct.unpack('<I', b[:4])[0]
    for name, (start, size) in json.loads(gzip.decompress(b[4:4 + ln])).items():
        z, x, y = map(int, name.split('/'))
        if z not in ZOOMS:
            continue
        for f, lb in fields(gzip.decompress(b[4 + ln + start:4 + ln + start + size])):
            if f != 3:
                continue
            lay, keys, vals, feats = '', [], [], []
            for g, v in fields(lb):
                if g == 1:
                    lay = v.decode()
                elif g == 2:
                    feats.append(v)
                elif g == 3:
                    keys.append(v.decode())
                elif g == 4:
                    vals.append(value(v))
            for fb in feats:
                t = next((packed(v) for g, v in fields(fb) if g == 2), [])
                p = {keys[i]: vals[j] for i, j in zip(t[::2], t[1::2])}
                r = res[f'{z} {lay}.{p.get("c", "")}']
                r[0] += 1
                for k, v in p.items():
                    if k not in SKIP:
                        r[1][k] += 1
                        if k in DEPTHS:
                            r[2][k] += v
                        if k in WORDS:
                            words[f'{k} {json.dumps(v)}'] += 1
            if z == 13 and lay in ('haz', 'aid', 'snd'):
                area[f'{lay} {x >> 3}-{y >> 3}'] += len(feats)
    return {k: list(v) for k, v in res.items()}, area, words


def counts(src):
    index = json.load(open(os.path.join(src, 'index.json')))
    paths = [os.path.join(src, f'{n}.{v[0]}.bin') for n, v in index['files'].items()]
    if not paths:
        sys.exit(f'NOT RIGHT: no files in {src}')
    things, area, words = {}, Counter(), Counter()
    with mp.Pool() as pool:
        for part, ar, wo in pool.imap_unordered(count, paths, chunksize=8):
            area += ar
            words += wo
            for k, (n, has, tot) in part.items():
                t = things.setdefault(k, {'n': 0, 'has': Counter(), 'sum': Counter()})
                t['n'] += n
                t['has'] += has
                for d, s in tot.items():  # not +=: a Counter would drop totals below zero (heights that dry)
                    t['sum'][d] += s
    return {'made': index['made'], 'things': dict(sorted(things.items())), 'area': dict(sorted(area.items())), 'words': dict(sorted(words.items()))}


def compare(last, now):
    out = []
    for k, a in last['things'].items():
        b = now['things'].get(k, {'n': 0, 'has': {}, 'sum': {}})
        n, m = a['n'], b['n']
        if (n >= 50 and m < n * (1 - FEWER)) or (n >= 5 and m == 0):
            out.append(f'{k}: {n} last time, {m} now')
            continue
        if n >= 500 and m > n * (1 + MORE):
            out.append(f'{k}: {n} last time, {m} now')
        for d, h in a['has'].items():
            was, has = h / n, b['has'].get(d, 0) / m if m else 0
            if (h >= 50 and has < was * (1 - DETAIL)) or (h >= 5 and not has):
                out.append(f'{k}: {was:.0%} had {d} last time, {has:.0%} now')
            elif h >= 100 and d in DEPTHS:
                x, y = a['sum'][d] / h, b['sum'][d] / b['has'][d]
                if abs(y - x) > max(DEEPER * abs(x), 1):
                    out.append(f'{k}: {d} was {x:.1f} on average last time, {y:.1f} now')
    for k, n in last['words'].items():
        m = now['words'].get(k, 0)
        if n >= 50 and m < n / 2:
            out.append(f'{k}: {n} last time, {m} now')
    for k, n in last['area'].items():
        m = now['area'].get(k, 0)
        if n >= 40 and m < n / 2:
            lay, xy = k.split()
            out.append(f'{lay} in map tile 10-{xy}: {n} last time, {m} now')
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('chart')
    ap.add_argument('--last', required=True)
    ap.add_argument('--accept', action='store_true')
    a = ap.parse_args()
    last, now = counts(a.last), counts(a.chart)
    out = compare(last, now)
    print(f'compared with the chart of {last["made"]}: {len(last["things"])} kinds of things, {len(last["area"])} areas, {len(out)} big changes')
    print('\n'.join(out[:60]))
    if out and not a.accept:
        sys.exit('NOT RIGHT: too different from the last good chart, which stays. If NOAA really changed this much, run the '
                 '"Update the sharp chart from NOAA" workflow by hand with "accept" ticked.')


if __name__ == '__main__':
    main()
