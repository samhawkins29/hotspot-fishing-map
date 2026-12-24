#!/usr/bin/env python3
"""What the water is like off each part of Florida, so a study from somewhere else can be compared with it.

Writes data/florida-waters.json: surface temperature by month (NASA MUR satellite monthly means, 2015-2024, read from
NOAA CoastWatch) and bottom temperature by depth off east Florida (thermometers on SERFS survey traps, spring to fall).
Used by tools/grade_sources.py with data/source-match.json. The app does not load it. About 3 minutes; needs pandas.

    python3 -I tools/florida_waters.py
"""
import csv
import io
import json
import os
import sys
import urllib.parse
import urllib.request
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, "food_web_2026_12"))
from bottom_temp import YEARS, year_sets  # noqa: E402

OUT = os.path.join(os.path.dirname(HERE), "data", "florida-waters.json")
ERDDAP = "https://coastwatch.pfeg.noaa.gov/erddap/griddap/jplMURSST41mday.csv"
# one point near shore and one near the shelf edge for each region of the app
POINTS = {
    "NE": [(30.2, -81.2), (30.2, -80.2)],
    "ECF": [(28.4, -80.4), (28.4, -79.9)],
    "SE": [(26.4, -80.0), (26.4, -79.8)],
    "KEYS": [(24.7, -80.9), (24.4, -81.6)],
    "SW": [(26.6, -82.5), (26.6, -83.8)],
    "BIGBEND": [(29.0, -83.4), (28.6, -84.6)],
    "PAN": [(30.2, -86.5), (29.7, -86.4)],
}
BANDS = [(60, 100), (100, 150), (150, 200)]


def f(c):
    return round(c * 9 / 5 + 32, 1)


def monthly(point):
    lat, lon = point
    q = f"sst[(2015-01-16):1:(2024-12-16)][({lat}):1:({lat})][({lon}):1:({lon})]"
    for attempt in range(4):
        try:
            text = urllib.request.urlopen(ERDDAP + "?" + urllib.parse.quote(q, safe="():"), timeout=110).read().decode()
            break
        except OSError:
            if attempt == 3:
                raise
    by = defaultdict(list)
    for r in list(csv.reader(io.StringIO(text)))[2:]:
        if r[3] != "NaN":
            by[int(r[0][5:7])].append(float(r[3]))
    if len(by) != 12:
        sys.exit(f"no satellite water at {point}: move the point off land")
    return [sum(by[m]) / len(by[m]) for m in range(1, 13)]


def main():
    with ThreadPoolExecutor(4) as pool:
        flat = [(r, p) for r, ps in POINTS.items() for p in ps]
        got = list(pool.map(lambda x: monthly(x[1]), flat))
        sets = list(pool.map(year_sets, YEARS))
    surface = {}
    for r in POINTS:
        rows = [g for (name, _), g in zip(flat, got) if name == r]
        surface[r] = [[f(min(x[m] for x in rows)), f(max(x[m] for x in rows))] for m in range(12)]
    bottom = {}
    for lo, hi in BANDS:
        t = sorted(v for s in sets for v, d, la in zip(s.TEMPBOTTOM, s.DEPTHSTART * 3.28084, s.LATITUDESTART)
                   if v == v and lo <= d < hi and la < 31)
        # middle 9 in 10, so one bad thermometer can't stretch the range
        bottom[f"{lo}-{hi} ft"] = {"range": [f(t[int(len(t) * .05)]), f(t[int(len(t) * .95)])], "sets": len(t)}
    out = {
        "about": "Built by tools/florida_waters.py. Our waters, to compare studies from elsewhere with. Degrees F.",
        "surface_temp_f": {"source": "NASA JPL MUR monthly mean, 2015-2024, NOAA CoastWatch jplMURSST41mday. Low and high of a near-shore and a shelf-edge point, January to December.",
                           "url": "https://coastwatch.pfeg.noaa.gov/erddap/info/jplMURSST41mday/index.html", "regions": surface},
        "bottom_temp_f": {"source": "SERFS survey traps, east Florida south of 31 N, %s, spring to fall only. Middle 9 in 10 of the readings." % ", ".join(map(str, YEARS)),
                          "url": "https://gis.myfwc.com/hosting/rest/services/SEAMAP", "regions": ["NE", "ECF"], "depths": bottom},
    }
    with open(OUT, "w", encoding="utf-8") as fh:
        fh.write(json.dumps(out, indent=1) + "\n")
    print(json.dumps(bottom), {r: (min(x[0] for x in v), max(x[1] for x in v)) for r, v in surface.items()})


if __name__ == "__main__":
    main()
