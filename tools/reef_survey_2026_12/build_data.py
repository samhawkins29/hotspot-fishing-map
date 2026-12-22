#!/usr/bin/env python3
"""Pack survey sites into dev/reef-survey/*.json.gz for dev/reef-survey-check.mjs.

    python3 -I tools/reef_survey_2026_12/build_data.py SERFS.json RVC.json

Input: JSON lists of {y, m, lat, lon, d (feet), sp: {fish id: count}} made from
- SERFS chevron traps: FWC server SEAMAP/SEAMAP_SA_{2016,2017,2019,2021,2022} station and abundance layers,
  GEARNAME = CHEVRON TRAP, south of 31 N.
- Reef Visual Census (Keys and Dry Tortugas): OBIS open data parquet files, 1994-2018, counting only
  good-sized fish (fork length cm: yellowtail 25, gray snapper 28, mutton 40, lane 20, hogfish 35, red grouper 50, black grouper 60, gray triggerfish 28).
Output rows: [year, month, lat, lon, depth_ft, [fish index, ...]].
"""
import gzip, json, os, sys

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'dev', 'reef-survey')
for name, path in zip(('serfs', 'rvc'), sys.argv[1:3]):
    sites = json.load(open(path))
    fish = sorted({k for s in sites for k in s['sp']})
    rows = [[s['y'], s['m'], round(s['lat'], 3), round(s['lon'], 3), s['d'], [fish.index(k) for k in sorted(s['sp'])]] for s in sites]
    blob = json.dumps({'fish': fish, 'rows': rows}, separators=(',', ':')).encode()
    with open(os.path.join(OUT, name + '.json.gz'), 'wb') as f:
        f.write(gzip.compress(blob, 9, mtime=0))
    print(name, len(rows), 'sites')
