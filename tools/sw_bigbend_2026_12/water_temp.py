#!/usr/bin/env python3
"""How warm the water was when anglers caught each fish: NOAA dock interviews (2005-2025) next to NOAA's satellite sea temperature.

  python3 tools/sw_bigbend_2026_12/water_temp.py INTERVIEWS_DIR OUT.json      (needs pandas and h5py; about a minute and 2.4 GB of download)

INTERVIEWS_DIR holds trips.pkl and catch.pkl (project files, area-match-2026-12-29/dock-interviews-2005-2025). The interviews give the day and the county, not
the spot, so each trip gets the surface temperature of one 0.25 degree cell just off its county (OISST v2.1, noaa-cdr-sea-surface-temp-optimum-interpolation-pds
on AWS), every third day. Private and charter boats and party boats, Gulf water only unless the table says bays. Trips without the fish are counted, so the
numbers are catch rates. Each table also gives 2005-2014 and 2015-2025 on their own, and how many days and docks the catches came from.
"""
import collections
import concurrent.futures as cf
import datetime as dt
import io
import json
import sys
import urllib.request

import h5py
import numpy as np
import pandas as pd

# county code -> the sea cell just off it
CELLS = {103: (27.875, -83.125), 57: (27.625, -82.875), 81: (27.375, -82.875), 115: (27.125, -82.625), 15: (26.875, -82.375), 71: (26.375, -82.125), 21: (26.125, -81.875),
         101: (28.375, -82.875), 53: (28.375, -82.875), 17: (28.875, -82.875), 75: (29.125, -83.125), 29: (29.125, -83.375), 123: (29.625, -83.875), 129: (29.875, -84.125),
         37: (29.625, -84.625), "MG": (28.375, -84.375)}
URL = "https://noaa-cdr-sea-surface-temp-optimum-interpolation-pds.s3.amazonaws.com/data/v2.1/avhrr/{0:%Y%m}/oisst-avhrr-v02r01.{0:%Y%m%d}.nc"
BINS = [0, 58, 60, 62, 64, 66, 68, 70, 72, 74, 76, 78, 80, 82, 84, 86, 95]
COLD = [11, 12, 1, 2, 3]
FISH = ["TRIPLETAIL", "KING MACKEREL", "SPANISH MACKEREL", "COBIA", "SNOOK", "SHEEPSHEAD", "FLORIDA POMPANO", "TARPON", "PERMIT", "LITTLE TUNNY", "BLUEFISH", "HOGFISH", "WHITE GRUNT",
        "BLACK SEA BASS", "GRAY SNAPPER", "LANE SNAPPER", "GREAT BARRACUDA", "LADYFISH", "CREVALLE JACK", "BLACK DRUM", "SPOTTED SEATROUT", "RED DRUM", "GULF FLOUNDER"]


def day(d):
    for _ in range(4):
        try:
            s = h5py.File(io.BytesIO(urllib.request.urlopen(URL.format(d), timeout=30).read()), "r")["sst"][0, 0]
            v = {str(c): int(s[round((la + 89.875) * 4), round((lo + 360 - .125) * 4)]) for c, (la, lo) in CELLS.items()}
            return d, {c: round(x * .018 + 32, 1) for c, x in v.items() if x != -999}
        except OSError:
            pass
    return d, None


def main():
    folder, out = sys.argv[1:3]
    days = [dt.date(2005, 1, 1) + dt.timedelta(n) for n in range(0, 7670, 3)]
    with cf.ProcessPoolExecutor(8) as ex:
        sst = {d: v for d, v in ex.map(day, days) if v}
    known = pd.to_datetime(sorted(sst)).as_unit("us")
    trips, caught = pd.read_pickle(f"{folder}/trips.pkl"), pd.read_pickle(f"{folder}/catch.pkl")
    trips = trips[trips.region.isin(["SW", "BIGBEND"]) & (trips.MODE_FX.astype(int) >= 4)].copy()
    trips["date"] = trips.date.dt.as_unit("us")
    near = pd.merge_asof(trips[["date"]].reset_index().sort_values("date"), pd.DataFrame({"k": known}), left_on="date", right_on="k", direction="nearest", tolerance=pd.Timedelta(days=3))
    trips["k"] = near.set_index("index").k
    trips["sst"] = [sst[k.date()].get(str(int(c))) if pd.notna(k) else None for k, c in zip(trips.k, trips.CNTY)]
    trips = trips.dropna(subset=["sst"])
    trips["bin"], trips["half"] = pd.cut(trips.sst, BINS, labels=BINS[:-1]), np.where(trips.year < 2015, 0, 1)
    trips["crew"] = trips.PSU_ID.astype(str)
    res = {"about": __doc__.split("\n\n")[0], "made": str(dt.date.today()), "trips": len(trips), "days_of_temperature": len(sst), "tables": {}}
    for fish in FISH:
        ids = set(caught[caught.COMMON == fish].ID_CODE)
        for region in ("SW", "BIGBEND"):
            for water, months, tag in ((("near", "off"), None, "gulf, all months"), (("near", "off"), COLD, "gulf, Nov-Mar"), (("inland",), COLD, "bays, Nov-Mar")):
                x = trips[(trips.region == region) & trips.water.isin(water) & (trips.month.isin(months) if months else True)]
                hit = x.ID_CODE.isin(ids)
                rows = []
                for b, g in x.groupby("bin", observed=True):
                    h = hit[g.index]
                    rows.append([int(b), len(g), int(h.sum()), int(g.crew[h].nunique()), *[int(v) for q in (0, 1) for v in (h[g.half == q].sum(), (g.half == q).sum())]])
                res["tables"][f"{fish} | {region} | {tag}"] = rows
    m = collections.defaultdict(list)
    for d, v in sst.items():
        for c in ("MG", "75", "101"):
            if c in v:
                m[(c, d.month)].append(v[c])
    res["monthly_surface_f"] = {n: [round(sum(m[(c, k)]) / len(m[(c, k)]), 1) for k in range(1, 13)] for n, c in (("Middle Grounds", "MG"), ("off Cedar Key", "75"), ("off Pasco", "101"))}
    res["columns"] = ["from F", "trips", "with the fish", "dock-days with it", "with 2005-14", "trips 2005-14", "with 2015-25", "trips 2015-25"]
    with open(out, "w") as f:
        f.write(json.dumps(res).replace('"tables": {', '"tables": {\n').replace("]], ", "]],\n"))


if __name__ == "__main__":
    main()
