#!/usr/bin/env python3
"""Daily sea surface temperature (F) at six points off Florida, one year -> CACHE/oi_YEAR.csv, for run.py.

    seq 2005 2025 | xargs -P 3 -I{} python3 -I tools/captain_tests_2026_12/sst.py {} CACHE      # needs h5py; about 3 minutes in all

NOAA OISST v2.1, 1/4 degree, from NOAA's public bucket noaa-cdr-sea-surface-temp-optimum-interpolation-pds.
"""
import csv
import datetime as dt
import io
import os
import sys
import urllib.request
from concurrent.futures import ThreadPoolExecutor

import h5py

POINTS = {"NE_near": (30.375, -81.125), "NE_off": (30.125, -80.125), "ECF_near": (28.375, -80.375), "ECF_off": (28.375, -79.875),
          "SE_off": (26.625, -79.875), "PAN_near": (30.125, -86.375)}
URL = "https://noaa-cdr-sea-surface-temp-optimum-interpolation-pds.s3.amazonaws.com/data/v2.1/avhrr/%s/oisst-avhrr-v02r01.%s.nc"


def day(d):
    s = d.strftime("%Y%m%d")
    for t in range(3):
        try:
            b = urllib.request.urlopen(URL % (s[:6], s), timeout=40).read()
            break
        except OSError:
            if t == 2:
                return None
    with h5py.File(io.BytesIO(b)) as f:
        raw = [int(f["sst"][0, 0, round((la + 89.875) * 4), round((lo + 359.875) * 4)]) for la, lo in POINTS.values()]
    return [s, *("" if x < -900 else round(x * 0.018 + 32, 2) for x in raw)]


if __name__ == "__main__":
    year, cache = int(sys.argv[1]), sys.argv[2]
    days = [d for d in (dt.date(year, 1, 1) + dt.timedelta(i) for i in range(366)) if d.year == year and d < dt.date(2025, 12, 20)]
    with ThreadPoolExecutor(12) as pool:
        rows = [r for r in pool.map(day, days) if r]
    with open(os.path.join(cache, f"oi_{year}.csv"), "w", newline="") as f:
        csv.writer(f).writerows([["day", *POINTS], *rows])
    print(year, len(rows), "of", len(days), "days")
