#!/usr/bin/env python3
"""Which winter water temperatures Panhandle fish are caught in: NOAA dock interviews (2005-2025) next to NOAA's satellite sea temperature.

  python3 tools/panhandle_temp_2026_12/water_temp.py INTERVIEWS_DIR OUT.json      (needs pandas and h5py; about two minutes)

INTERVIEWS_DIR holds trips.pkl and catch.pkl (project files, area-match-2026-12-29/dock-interviews-2005-2025). Same idea as tools/sw_bigbend_2026_12/water_temp.py:
an interview gives the day and the county, not the spot, so each trip gets the surface temperature of one 0.25 degree cell in the Gulf just off its county
(OISST v2.1 on AWS, every second day). A bay trip also gets the Gulf's temperature, not the bay's. November to April only: in summer, season and temperature
can't be told apart. "same_month" compares warm and cold days inside the same month, kind of trip and water, so it isn't just spring against January.
"""
import concurrent.futures as cf
import datetime as dt
import io
import json
import sys
import urllib.request

import h5py
import pandas as pd

CELLS = {33: (30.125, -87.375), 113: (30.125, -86.875), 91: (30.125, -86.625), 131: (30.125, -86.125), 5: (29.875, -85.875), 45: (29.625, -85.625)}
URL = "https://noaa-cdr-sea-surface-temp-optimum-interpolation-pds.s3.amazonaws.com/data/v2.1/avhrr/{0:%Y%m}/oisst-avhrr-v02r01.{0:%Y%m%d}.nc"
COLD = [11, 12, 1, 2, 3, 4]
# fish, water, temperature bands (from, up to), the cut for the same-month test
ASK = [("KING MACKEREL", "gulf", [(0, 66), (66, 70), (70, 95)], 70), ("SPANISH MACKEREL", "gulf", [(0, 66), (66, 95)], 66), ("SPANISH MACKEREL", "bay", [(0, 64), (64, 66), (66, 68), (68, 95)], 68),
       ("LITTLE TUNNY", "gulf", [(0, 64), (64, 70), (70, 72), (72, 95)], 70), ("BLUE RUNNER", "gulf", [(0, 68), (68, 72), (72, 95)], 70), ("COBIA", "gulf", [(0, 66), (66, 68), (68, 95)], 68),
       ("VERMILION SNAPPER", "gulf", [(0, 62), (62, 66), (66, 70), (70, 95)], 66), ("GRAY TRIGGERFISH", "gulf", [(0, 62), (62, 66), (66, 70), (70, 95)], 66),
       ("SHEEPSHEAD", "bay", [(0, 68), (68, 72), (72, 95)], 68), ("RED DRUM", "bay", [(0, 72), (72, 95)], 70), ("SPOTTED SEATROUT", "bay", [(0, 66), (66, 95)], 66),
       ("GULF FLOUNDER", "bay", [(0, 66), (66, 70), (70, 95)], 66), ("GRAY SNAPPER", "bay", [(0, 64), (64, 66), (66, 95)], 66), ("BLUEFISH", "bay", [(0, 66), (66, 95)], 66),
       ("FLORIDA POMPANO", "bay", [(0, 66), (66, 70), (70, 95)], 68), ("LADYFISH", "bay", [(0, 68), (68, 95)], 68)]


def day(d):
    for _ in range(4):
        try:
            s = h5py.File(io.BytesIO(urllib.request.urlopen(URL.format(d), timeout=30).read()), "r")["sst"][0, 0]
            v = {c: int(s[round((la + 89.875) * 4), round((lo + 360 - .125) * 4)]) for c, (la, lo) in CELLS.items()}
            return d, {c: round(x * .018 + 32, 1) for c, x in v.items() if x != -999}
        except OSError:
            pass
    return d, None


def same_month(q, cut):
    up = down = 0
    for _, g in q.groupby(["m", "MODE_FX", "water"]):
        a, b = g[g.sst >= cut], g[g.sst < cut]
        if len(a) and len(b):
            up, down = up + a.hit.sum() * len(b) / len(g), down + b.hit.sum() * len(a) / len(g)
    return round(float(up / down), 2) if down else None


def main():
    folder, out = sys.argv[1:3]
    days = [d for n in range(0, 7670, 2) if (d := dt.date(2005, 1, 1) + dt.timedelta(n)).month in COLD + [5, 10]]
    with cf.ProcessPoolExecutor(8) as ex:
        sst = {d: v for d, v in ex.map(day, days) if v}
    trips, caught = pd.read_pickle(f"{folder}/trips.pkl"), pd.read_pickle(f"{folder}/catch.pkl")
    trips["m"] = trips.month.astype(int)
    trips = trips[(trips.region == "PAN") & trips.m.isin(COLD)].drop_duplicates("ID_CODE").copy()

    def near(d, county):
        for o in (0, 1, -1):
            v = sst.get((d + pd.Timedelta(days=o)).date(), {})
            if county in v:
                return v[county]
    trips["sst"] = [near(d, int(c)) for d, c in zip(trips.date, trips.CNTY)]
    trips = trips.dropna(subset=["sst"])
    late, bay, boat = trips.year.astype(int) >= 2015, trips.water == "inland", trips.MODE_FX.astype(int) > 3
    res = {"about": __doc__.split("\n\n")[0], "months": COLD, "trips": len(trips), "columns": ["from F", "up to F", "trips", "with the fish", "percent", "dock-days with it", "percent 2005-14", "percent 2015-25"], "tables": {}}
    for fish, water, bands, cut in ASK:
        q = trips[bay if water == "bay" else ~bay & boat].copy()
        q["hit"] = q.ID_CODE.isin(set(caught[caught.COMMON == fish].ID_CODE))
        rows = []
        for a, b in bands:
            g = q[(q.sst >= a) & (q.sst < b)]
            pc = [round(100 * float(x.hit.mean()), 1) if len(x) else None for x in (g, g[~late[g.index]], g[late[g.index]])]
            rows.append([a, b, len(g), int(g.hit.sum()), pc[0], int(g[g.hit].PSU_ID.nunique()), pc[1], pc[2]])
        w = late[q.index]
        res["tables"][f"{fish} | {water}"] = {"rows": rows, "same_month": {"cut_f": cut, "warm_over_cold": same_month(q, cut), "2005-14": same_month(q[~w], cut), "2015-25": same_month(q[w], cut)}}
    with open(out, "w") as f:
        f.write(json.dumps(res).replace('"tables": {', '"tables": {\n').replace("}}, ", "}},\n") + "\n")


if __name__ == "__main__":
    main()
