#!/usr/bin/env python3
"""Fetch the surface temperature and current on the day of each observed longline set. Used by build.py; skips files it already has.

Temperature: NOAA OISST v2.1, one file a day (AWS open data). Current: AVISO surface current from sea height, 1/4 degree
(erdTAgeo1day on CoastWatch ERDDAP, starts 14 Oct 1992, so earlier sets have none)."""
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build import sets

OISST = "https://noaa-cdr-sea-surface-temp-optimum-interpolation-pds.s3.amazonaws.com/data/v2.1/avhrr/{0:%Y%m}/oisst-avhrr-v02r01.{0:%Y%m%d}.nc"
ERDDAP = "https://coastwatch.pfeg.noaa.gov/erddap/griddap/erdTAgeo1day.csvp?u_current{0},v_current{0}"


def get(job):
    path, url = job
    if not (os.path.exists(path) and os.path.getsize(path) > 50):
        subprocess.run(["curl", "-sgf", "-m", "60", "--retry", "2", "-o", path, url], check=False)


def main(raw):
    for d in ("oisst", "current"):
        os.makedirs(os.path.join(raw, d), exist_ok=True)
    s = sets(raw)
    temp = {(os.path.join(raw, "oisst", f"{d:%Y%m%d}.nc"), OISST.format(d)) for d in s.day}
    current = []
    for r in s.itertuples():
        if f"{r.day:%Y-%m-%d}" > "1992-10-14":
            lat, lon = r.decimalLatitude, r.decimalLongitude + 360
            box = f"[({r.day:%Y-%m-%d}T12:00:00Z)][(0)][({lat - .3:.3f}):({lat + .3:.3f})][({lon - .3:.3f}):({lon + .3:.3f})]"
            current.append((os.path.join(raw, "current", f"{r.i}.csv"), ERDDAP.format(box)))
    with ThreadPoolExecutor(8) as ex:
        list(ex.map(get, temp))
    with ThreadPoolExecutor(4) as ex:
        list(ex.map(get, current))


if __name__ == "__main__":
    main(sys.argv[1])
