#!/usr/bin/env python3
"""Which winter water temperatures Space Coast and Southeast fish are caught in: NOAA dock interviews (2005-2025) next to NOAA's satellite sea temperature.

  python3 tools/east_coast_temp_2026_12/water_temp.py INTERVIEWS_DIR OUT.json      (needs pandas and h5py; about two minutes)

INTERVIEWS_DIR holds trips.pkl and catch.pkl (project files, area-match-2026-12-29/dock-interviews-2005-2025). Same idea as tools/panhandle_temp_2026_12/water_temp.py:
each trip gets the surface temperature of the 0.25 degree cell just off its county that day (OISST v2.1 on AWS, every second day). November to April only.
Warm and cold days are compared inside the same month, county, kind of trip and water. A split counts only when all of these hold (see "passes"):
the 95% range from redrawing whole dock-days 1,000 times leaves out 1, 2005-2014 and 2015-2025 point the same way, and so do both at the next split up or down.
"no_difference": at two splits side by side that range stays between 0.66 and 1.5.
"""
import concurrent.futures as cf
import datetime as dt
import io
import json
import sys
import urllib.request

import h5py
import numpy as np
import pandas as pd

CELLS = {127: (29.125, -80.875), 9: (28.375, -80.375), 61: (27.625, -80.125), 111: (27.375, -80.125), 85: (27.125, -80.125), 99: (26.625, -79.875), 11: (26.125, -80.125), 86: (25.875, -80.125)}
URL = "https://noaa-cdr-sea-surface-temp-optimum-interpolation-pds.s3.amazonaws.com/data/v2.1/avhrr/{0:%Y%m}/oisst-avhrr-v02r01.{0:%Y%m%d}.nc"
COLD = [11, 12, 1, 2, 3, 4]
EDGES = {"ECF": [0, 64, 68, 72, 74, 76, 78, 99], "SE": [0, 72, 74, 76, 78, 80, 99]}
FEWEST = {"trips": 150, "with the fish": 100}   # on each side of a split; for the fish as a whole
BAY = """SPOTTED SEATROUT,GRAY SNAPPER,RED DRUM,CREVALLE JACK,SHEEPSHEAD,LADYFISH,BLUEFISH,COMMON SNOOK,BLACK DRUM,SPANISH MACKEREL,GAG,FLORIDA POMPANO,MUTTON SNAPPER,LANE SNAPPER,GULF FLOUNDER,
SOUTHERN FLOUNDER,PIGFISH,ATLANTIC CROAKER,BLUE RUNNER,GREAT BARRACUDA,GAFFTOPSAIL CATFISH"""
OCEAN = """KING MACKEREL,DOLPHIN,COBIA,LITTLE TUNNY,LANE SNAPPER,RED SNAPPER,BLACK SEA BASS,VERMILION SNAPPER,GRAY TRIGGERFISH,BLUEFISH,SPANISH MACKEREL,GREATER AMBERJACK,GRAY SNAPPER,MUTTON SNAPPER,
YELLOWTAIL SNAPPER,SAILFISH,BLACKFIN TUNA,WAHOO,GREAT BARRACUDA,RED GROUPER,HOGFISH,CREVALLE JACK,BLUE RUNNER,ALMACO JACK,CERO,GAG,WHITE GRUNT,TRIPLETAIL,SKIPJACK TUNA,SHEEPSHEAD"""
FISH = {w: [f.strip() for f in s.split(",")] for w, s in (("bay", BAY), ("ocean", OCEAN))}


def day(d):
    for _ in range(4):
        try:
            s = h5py.File(io.BytesIO(urllib.request.urlopen(URL.format(d), timeout=30).read()), "r")["sst"][0, 0]
            v = {c: int(s[round((la + 89.875) * 4), round((lo + 360 - .125) * 4)]) for c, (la, lo) in CELLS.items()}
            return d, {c: round(x * .018 + 32, 1) for c, x in v.items() if x != -999}
        except OSError:
            pass
    return d, None


def ratio(warm, w, hit, group, n):
    """Catches on warm days over cold days, adding up only like-with-like groups (Mantel-Haenszel)."""
    a, b = np.bincount(group, w * warm, n), np.bincount(group, w * (1 - warm), n)
    x, y = np.bincount(group, w * warm * hit, n), np.bincount(group, w * (1 - warm) * hit, n)
    t = np.maximum(a + b, 1e-9)
    low = (y * a / t).sum()
    return float((x * b / t).sum() / low) if low else None


def table(job):
    area, water, fish, q, hit = job
    group, n = q.groupby(["m", "MODE_FX", "cnty", "water"]).ngroup().values, 0
    n = group.max() + 1
    dock = q.groupby("PSU_ID").ngroup().values
    late, sst, rng = q.late.values, q.sst.values, np.random.default_rng(1)
    draws = [rng.poisson(1, dock.max() + 1)[dock].astype(float) for _ in range(1000)]
    edges = EDGES[area]
    rows = []
    for a, b in zip(edges, edges[1:]):
        g = (sst >= a) & (sst < b)
        rows.append([a, b, int(g.sum()), int(hit[g].sum()), *(round(100 * float(hit[k].mean()), 1) if k.any() else None for k in (g, g & ~late, g & late))])
    splits = {}
    for cut in edges[1:-1]:
        warm = (sst >= cut).astype(float)
        if min(warm.sum(), len(q) - warm.sum()) < FEWEST["trips"]:
            continue
        r = [v for w in draws if (v := ratio(warm, w, hit, group, n)) is not None]
        both = [ratio(warm, np.ones(len(q)), hit, group, n), ratio(warm, 1. * ~late, hit, group, n), ratio(warm, 1. * late, hit, group, n)]
        if len(r) > 900:
            splits[cut] = [None if v is None else round(v, 2) for v in both + list(np.percentile(r, [2.5, 97.5]))]
    side = {c: (1 if all(x is not None and x > 1 for x in v[:3]) else -1 if all(x is not None and x < 1 for x in v[:3]) else 0) for c, v in splits.items()}
    cuts = list(splits)
    beside = {c: [cuts[j] for j in (i - 1, i + 1) if 0 <= j < len(cuts)] for i, c in enumerate(cuts)}
    ok = [c for c, v in splits.items() if side[c] and (v[3] > 1 or v[4] < 1) and any(side[o] == side[c] for o in beside[c])] if hit.sum() >= FEWEST["with the fish"] else []
    flat = [c for c, v in splits.items() if v[3] >= .66 and v[4] <= 1.5]
    return f"{area} | {water} | {fish}", {"rows": rows, "dock_days": int(q[hit > 0].PSU_ID.nunique()), "splits": splits, "passes": ok, "no_difference": [c for c in flat if any(o in flat for o in beside[c])] if not ok else []}


def main():
    folder, out = sys.argv[1:3]
    days = [d for n in range(0, 7670, 2) if (d := dt.date(2005, 1, 1) + dt.timedelta(n)).month in COLD + [5, 10]]
    with cf.ProcessPoolExecutor(12) as ex:
        sst = {d: v for d, v in ex.map(day, days, chunksize=8) if v}
    trips, caught = pd.read_pickle(f"{folder}/trips.pkl"), pd.read_pickle(f"{folder}/catch.pkl")
    trips["m"], trips["cnty"] = trips.month.astype(int), trips.CNTY.astype(int)
    trips = trips[trips.region.isin(EDGES) & trips.m.isin(COLD)].drop_duplicates("ID_CODE").copy()

    def near(d, county):
        return next((v[county] for o in (0, 1, -1) if county in (v := sst.get((d + pd.Timedelta(days=o)).date(), {}))), None)
    trips["sst"] = [near(d, c) for d, c in zip(trips.date, trips.cnty)]
    trips = trips.dropna(subset=["sst"])
    trips["late"] = trips.year.astype(int) >= 2015
    bay = trips.water == "inland"
    waters = {"bay": bay, "ocean": ~bay & (trips.MODE_FX.astype(int) > 3)}
    jobs = []
    for area in EDGES:
        for water, names in FISH.items():
            q = trips[(trips.region == area) & waters[water]]
            for fish in names:
                hit = q.ID_CODE.isin(set(caught[caught.COMMON == fish].ID_CODE)).values.astype(float)
                if hit.sum() >= FEWEST["with the fish"]:
                    jobs.append((area, water, fish, q, hit))
    with cf.ProcessPoolExecutor(4) as ex:
        tables = dict(ex.map(table, jobs))
    res = {"about": __doc__.split("\n\n")[0], "months": COLD, "trips": {a: int((trips.region == a).sum()) for a in EDGES}, "rows": ["from F", "up to F", "trips", "with the fish", "percent", "percent 2005-14", "percent 2015-25"],
           "splits": ["warm over cold, inside the same month", "2005-14", "2015-25", "95% range from", "to"], "tables": tables}
    with open(out, "w") as f:
        f.write(json.dumps(res).replace('"tables": {', '"tables": {\n').replace("]}, ", "]},\n") + "\n")


if __name__ == "__main__":
    main()
