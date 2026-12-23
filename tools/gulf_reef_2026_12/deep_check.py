#!/usr/bin/env python3
"""Do the Gulf depth ranges for tilefish and yellowedge grouper fit what the longlines caught?

    python3 -I tools/gulf_reef_2026_12/deep_check.py FOLDER     (station.csv and catch.csv from NCEI Accession 0147683)

NOAA longline sets past 300 ft: golden tilefish north of 28 N, blueline tilefish south of it, yellowedge grouper in both. Shown for two periods. Both were looked at when the ranges were rounded, so this is a fit, not a blind test.
Rank: chance that a set with the fish is at a better depth than one without (0.50 = coin flip).
"""
import csv, os, sys

NAMES = {'golden_tilefish': ('LOPHOLATILUS',), 'yellowedge_grouper': ('FLAVOLIMBATUS',), 'blueline_tilefish': ('CAULOLATILUS MICROPS',)}
AREA = {'golden_tilefish': lambda lat: lat > 28, 'yellowedge_grouper': lambda lat: True, 'blueline_tilefish': lambda lat: lat < 28}
BEFORE = {'golden_tilefish': (250, 490, 950, 1500), 'yellowedge_grouper': (400, 525, 1000, 1200), 'blueline_tilefish': (98, 250, 700, 774)}
AFTER = {'golden_tilefish': (300, 680, 1250, 1600), 'yellowedge_grouper': (350, 550, 900, 1150), 'blueline_tilefish': (98, 400, 900, 1300)}


def fit(ft, band):
    lo, a, b, hi = band
    if not lo <= ft <= hi:
        return 0
    return 0.2 + 0.8 * (ft - lo) / (a - lo) if ft < a else 1 if ft <= b else 1 - 0.8 * (ft - b) / (hi - b)


def rank(rows, band):
    yes, no = [[fit(ft, band) for ft, hit in rows if hit == h] for h in (True, False)]
    return sum((y > n) + (y == n) / 2 for y in yes for n in no) / (len(yes) * len(no))


def read(name):
    return csv.DictReader(open(os.path.join(sys.argv[1], name), encoding='latin-1'))


caught = {}
for r in read('catch.csv'):
    caught.setdefault(r['STATIONKEY'], set()).add(r['TAXON'])
sets = []
for r in read('station.csv'):
    try:
        lat, lon, ft, year = float(r['STARTLAT']), float(r['STARTLON']), float(r['STARTDEPTH']) * 3.28084, int(r['START_TIME'][5:7])
    except (TypeError, ValueError):
        continue
    if lon > -87.6 and lat > 24 and ft > 300:
        sets.append((lat, ft, year if year > 50 else year + 100, caught.get(r['STATIONKEY'], set())))
for fish, words in NAMES.items():
    for label, use in (('1995-2003', lambda y: y <= 103), ('2004-2013', lambda y: y > 103)):
        rows = [(ft, any(w in t for t in taxa for w in words)) for lat, ft, y, taxa in sets if use(y) and AREA[fish](lat)]
        print(f'{fish:20} {label:20} {sum(h for _, h in rows):3} of {len(rows)} sets   {rank(rows, BEFORE[fish]):.2f} > {rank(rows, AFTER[fish]):.2f}')
