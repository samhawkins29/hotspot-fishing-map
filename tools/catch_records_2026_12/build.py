#!/usr/bin/env python3
"""How often each fish was caught, month by month, in two public year-round catch records. Built 2026-12-23.

1. NOAA's logbook of US pelagic longline boats, 1992-2005 (OBIS dataset 0ca901d4, public domain): one row per fish kind per
   set, with the set's id, date and position rounded to half or whole degrees. Mahi, wahoo, tunas and swordfish.
2. FWC's net hauls in the Indian River Lagoon, 1997-2017 (Troast, Paperno and Cook 2019, OBIS dataset bf8259cd, CC BY-SA):
   one row per fish kind per haul. Inshore fish.

For both: share of sets (or hauls) with the fish = sets with it / sets with anything, by month. Longline sets are also split by the
month's sea surface temperature at that place (NOAA Coral Reef Watch monthly SST, NOAA_DHW_monthly on CoastWatch ERDDAP).
Writes catch-by-month.json next to this file. Areas only: no boat, no single position.

    mkdir raw && cd raw
    curl -O https://obis-open-data.s3.amazonaws.com/occurrence/0ca901d4-bdc3-4136-8a66-6028f4c3ba40.parquet
    curl -O https://obis-open-data.s3.amazonaws.com/occurrence/bf8259cd-0738-4d2b-9f87-8c7ba8603587.parquet
    # monthly SST as NetCDF 3, one or more files named sst_*.nc:
    # https://coastwatch.pfeg.noaa.gov/erddap/griddap/NOAA_DHW_monthly.nc3?sea_surface_temperature[(1992-01-01):(2005-12-31)][(31.2):(24.2)][(-87.7):(-79.2)]
    python3 -I tools/catch_records_2026_12/build.py raw
"""
import glob
import json
import os
import re
import sys

import numpy as np
import pandas as pd
import pyarrow.parquet as pq
from scipy.io import netcdf_file

HERE = os.path.dirname(os.path.abspath(__file__))
RULES = os.path.join(HERE, "../../data/hotspot-rules.json")
LONGLINE = "0ca901d4-bdc3-4136-8a66-6028f4c3ba40.parquet"
LAGOON = "bf8259cd-0738-4d2b-9f87-8c7ba8603587.parquet"
PELAGIC = {"Acanthocybium solandri": "wahoo", "Coryphaena hippurus": "dolphinfish", "Xiphias gladius": "swordfish",
           "Thunnus albacares": "yellowfin_tuna", "Thunnus atlanticus": "blackfin_tuna", "Thunnus obesus": "bigeye_tuna",
           "Thunnus thynnus": "bluefin_tuna", "Katsuwonus pelamis": "skipjack_tuna"}
SST_EDGES = [0, 72, 75, 78, 80, 82, 84, 99]
MIN_HAULS = 100  # lagoon fish caught on fewer hauls than this are left out


def load(path, cols):
    t = pq.ParquetFile(path).read(columns=["interpreted." + c for c in cols]).column("interpreted").combine_chunks()
    return pd.DataFrame({c: t.field(c).to_pylist() for c in cols})


def area(lat, lon):
    """The app's regions stretched offshore. None between them."""
    if lon > -81.6 and lat >= 29.5:
        return "NE"
    if lon > -81.2 and lat >= 27.2:
        return "ECF"
    if lon > -80.6 and lat >= 25.4:
        return "SE"
    if lat < 25.4 and lon > -83.3:
        return "KEYS"
    if lat >= 28.2 and lon < -84.6:
        return "PAN"
    return "SW" if lon < -82.5 else None


def monthly_sst(folder):
    """Function (lat, lon, year, month) -> mean sea surface temperature in F within a quarter degree."""
    grids, times = [], []
    for f in sorted(glob.glob(os.path.join(folder, "sst_*.nc"))):
        v = netcdf_file(f, mmap=False).variables
        g = np.array(v["sea_surface_temperature"].data, float)
        g[(g < -3) | (g > 45)] = np.nan
        lat, lon = np.array(v["latitude"].data, float), np.array(v["longitude"].data, float)
        grids.append(g)
        times += list(np.array(v["time"].data))
    grid = np.concatenate(grids)
    index = {(t.year, t.month): i for i, t in enumerate(pd.to_datetime(times, unit="s"))}
    memo = {}

    def at(*k):
        if k not in memo:
            i, a, b = index.get(k[2:]), np.abs(lat - k[0]) <= .25, np.abs(lon - k[1]) <= .25
            cell = grid[i][np.ix_(a, b)] if i is not None and a.any() and b.any() else np.array([np.nan])
            memo[k] = np.nan if np.isnan(cell).all() else np.nanmean(cell) * 9 / 5 + 32
        return memo[k]
    return at


def shares(sets, has, by):
    g = sets.assign(has=has).groupby(by, observed=False)["has"]
    return [round(100 * x, 1) if x == x else None for x in g.mean()]


def longline(raw):
    d = load(os.path.join(raw, LONGLINE), ["scientificName", "decimalLatitude", "decimalLongitude", "eventDate", "materialSampleID"])
    d = d[d.decimalLatitude.between(24, 31.2) & d.decimalLongitude.between(-88, -78.5)]
    s = d.drop_duplicates("materialSampleID").set_index("materialSampleID")
    date = pd.to_datetime(s.eventDate.str[:10])
    at = monthly_sst(raw)
    s = s.assign(area=[area(a, b) for a, b in zip(s.decimalLatitude, s.decimalLongitude)], month=pd.Categorical(date.dt.month, range(1, 13)),
                 sst=[at(a, b, t.year, t.month) for a, b, t in zip(s.decimalLatitude, s.decimalLongitude, date)])
    s["band"] = pd.cut(s.sst, SST_EDGES)
    coast = {"Atlantic": s.area.isin(["NE", "ECF", "SE", "KEYS"]), "Gulf": s.area.isin(["SW", "PAN"])}
    out = {"sets": len(s), "sets_by_month": {r: x.groupby("month", observed=False).size().tolist() for r, x in s.groupby("area")},
           "sst_edges_f": SST_EDGES, "sets_by_sst": {c: s[m].groupby("band", observed=False).size().tolist() for c, m in coast.items()}, "fish": {}}
    for name, fish in PELAGIC.items():
        has = s.index.isin(d[d.scientificName == name].materialSampleID)
        out["fish"][fish] = {"month": {r: shares(x, has[s.area == r], "month") for r, x in s.groupby("area")},
                             "sst": {c: shares(s[m], has[m], "band") for c, m in coast.items()}}
    return out


def lagoon(raw):
    names = {s["scientific_name"]: s["id"] for s in json.load(open(RULES, encoding="utf-8"))["species"]}
    d = load(os.path.join(raw, LAGOON), ["scientificName", "eventID", "month"])
    d["month"] = pd.Categorical(d.month.astype(int), range(1, 13))
    hauls = d.drop_duplicates("eventID").set_index("eventID")
    out = {"hauls": len(hauls), "hauls_by_month": hauls.groupby("month", observed=False).size().tolist(), "fish": {}}
    for name, x in d.groupby("scientificName"):
        has = hauls.index.isin(x.eventID)
        if name in names and has.sum() >= MIN_HAULS:
            out["fish"][names[name]] = shares(hauls, has, "month")
    return out


if __name__ == "__main__":
    result = {"about": "Percent of sets or hauls with the fish, January to December. Method: build.py. Lagoon part is CC BY-SA (Troast, Paperno and Cook 2019).",
              "longline_1992_2005": longline(sys.argv[1]), "indian_river_1997_2017": lagoon(sys.argv[1])}
    with open(os.path.join(HERE, "catch-by-month.json"), "w", encoding="utf-8") as f:
        text = json.dumps(result, indent=1)
        f.write(re.sub(r"\[\s+([^\[\]]*?)\s+\]", lambda m: "[" + " ".join(m.group(1).split()) + "]", text) + "\n")
    print(result["longline_1992_2005"]["sets"], "sets,", result["indian_river_1997_2017"]["hauls"], "hauls")
