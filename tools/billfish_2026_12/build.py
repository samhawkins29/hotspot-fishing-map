#!/usr/bin/env python3
"""How often sailfish, blue marlin and white marlin were caught off Florida, by month, bottom depth, water temperature and current.

NOAA's Pelagic Observer Program: trained observers on US longline boats, 1992-2005 (OBIS dataset 7aee17f1). One row per fish kind
per set, so every set with anything on it is known, and a set without a billfish counts as a miss. Writes observer.json next to
this file: areas only, no boat and no single position. Method, results and limits: README.md in this folder.

    pip install pyarrow pandas numpy scipy h5py
    mkdir raw
    curl -o raw/observer.parquet https://obis-open-data.s3.amazonaws.com/occurrence/7aee17f1-d6e8-4204-a4b2-eafdf89563cf.parquet
    python3 -I tools/billfish_2026_12/fetch_water.py raw      # about 20 minutes, water temperature and current on each day
    python3 -I tools/billfish_2026_12/build.py raw
"""
import json
import os
import re
import sys

import h5py
import numpy as np
import pandas as pd
import pyarrow.parquet as pq
from scipy.stats import rankdata

HERE = os.path.dirname(os.path.abspath(__file__))
FISH = {"sailfish": "Istiophorus", "blue_marlin": "Makaira", "white_marlin": "Kajikia"}
ATLANTIC = ["NE", "ECF", "SE", "KEYS"]
SEASONS = {"Dec-Feb": [12, 1, 2], "Mar-May": [3, 4, 5], "Jun-Aug": [6, 7, 8], "Sep-Nov": [9, 10, 11]}
FT_EDGES = [0, 300, 600, 1000, 1500, 2500, 4000, 20000]
SST_EDGES = [0, 72, 75, 77, 79, 81, 83, 85, 99]
BOOT = 200


def area(lat, lon):
    """The app's regions stretched offshore, as in tools/catch_records_2026_12/build.py. None between them."""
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


def sets(raw):
    """One row per longline set off Florida, with a yes or no per billfish."""
    cols = ["scientificName", "eventDate", "decimalLatitude", "decimalLongitude", "bathymetry", "occurrenceRemarks"]
    t = pq.ParquetFile(os.path.join(raw, "observer.parquet")).read(columns=["interpreted." + c for c in cols]).column("interpreted").combine_chunks()
    d = pd.DataFrame({c: t.field(c).to_pylist() for c in cols})
    d = d[d.decimalLatitude.between(24, 31.2) & d.decimalLongitude.between(-88, -78.5)]
    # "Haul: 5; Trip: L12" repeats between years, so the day and place are part of the key
    d["key"] = d.occurrenceRemarks + d.eventDate.str[:10] + d.decimalLatitude.round(2).astype(str) + d.decimalLongitude.round(2).astype(str)
    s = d.drop_duplicates("key").set_index("key")
    for fish, name in FISH.items():
        s[fish] = s.index.isin(d[d.scientificName.fillna("").str.startswith(name)].key)
    s["day"] = pd.to_datetime(s.eventDate.str[:10])
    s["month"] = s.day.dt.month
    s["trip"] = s.occurrenceRemarks.str.extract(r"Trip: (\S+)")[0] + s.day.dt.year.astype(str)
    s["area"] = [area(a, b) for a, b in zip(s.decimalLatitude, s.decimalLongitude)]
    s["ft"] = s.bathymetry * 3.2808
    s["i"] = range(len(s))
    return s.reset_index(drop=True)


def add_water(s, raw):
    """Surface temperature (NOAA OISST, that day, 1/4 degree), its spread over 3 x 3 cells, and current speed (AVISO sea height)."""
    temp, spread, knots = [], [], []
    for r in s.itertuples():
        with h5py.File(os.path.join(raw, "oisst", f"{r.day:%Y%m%d}.nc")) as f:
            y, x = round((r.decimalLatitude + 89.875) * 4), round((r.decimalLongitude + 359.875) * 4)
            w = f["sst"][0, 0, y - 1:y + 2, x - 1:x + 2].astype(float)
        w[w < -900] = np.nan
        w = w * 0.018 + 32
        temp.append(np.nan if np.isnan(w).all() else np.nanmean(w) if np.isnan(w[1, 1]) else w[1, 1])
        spread.append(np.nan if np.isnan(w).all() else np.nanmax(w) - np.nanmin(w))
        path = os.path.join(raw, "current", f"{r.i}.csv")
        c = pd.read_csv(path) if os.path.exists(path) and os.path.getsize(path) > 50 else None
        v = np.hypot(c.iloc[:, 4], c.iloc[:, 5]) * 1.944 if c is not None else np.array([np.nan])
        knots.append(np.nan if np.isnan(v).all() else np.nanmax(v))
    return s.assign(temp_f=temp, temp_spread_f=spread, current_kt=knots)


def rank_score(d, fish, column):
    """Chance that a set with the fish has a higher value than one without, compared only within an area and season. 0.5 = no link."""
    n = u = 0
    for _, g in d.dropna(subset=[column]).groupby(["area", (d.month % 12) // 3]):
        p = g[fish].values
        a, b = p.sum(), len(p) - p.sum()
        if a and b:
            n += a * b
            u += rankdata(g[column])[p].sum() - a * (a + 1) / 2
    return u / n


def spread_of(d, fn):
    """90% range when whole trips are drawn again at random: sets on one trip are not independent."""
    rng = np.random.default_rng(1)
    trips = [g for _, g in d.groupby("trip")]
    x = [fn(pd.concat([trips[i] for i in rng.integers(0, len(trips), len(trips))], ignore_index=True)) for _ in range(BOOT)]
    return [float(v) for v in np.nanpercentile(x, [5, 95])]


def pct(x):
    return None if x != x else round(100 * float(x))


def main(raw):
    s = add_water(sets(raw), raw)
    s = s[s.area.notna()]
    coast = {"Atlantic": s[s.area.isin(ATLANTIC)], "Gulf": s[~s.area.isin(ATLANTIC)]}
    out = {"about": "Percent of observed longline sets with the fish. Built by build.py; read README.md for the limits.",
           "years": [int(s.day.dt.year.min()), int(s.day.dt.year.max())], "sets": len(s), "trips": int(s.trip.nunique()),
           "sets_by_month": {a: g.groupby(pd.Categorical(g.month, range(1, 13)), observed=False).size().tolist() for a, g in s.groupby("area")},
           "sets_by_season": {a: {q: int(g.month.isin(m).sum()) for q, m in SEASONS.items()} for a, g in s.groupby("area")},
           "ft_edges": FT_EDGES, "temp_edges_f": SST_EDGES,
           "sets_by_ft": {c: pd.cut(d.ft, FT_EDGES).value_counts(sort=False).tolist() for c, d in coast.items()},
           "sets_by_temp": {c: pd.cut(d.temp_f, SST_EDGES).value_counts(sort=False).tolist() for c, d in coast.items()}, "fish": {}}
    for fish in FISH:
        by = lambda g, k: [pct(v) for v in g.groupby(k, observed=False)[fish].mean()]
        season = {}
        for a, g in s.groupby("area"):
            season[a] = {}
            for q, m in SEASONS.items():
                x = g[g.month.isin(m)]
                if x.trip.nunique() >= 5:
                    season[a][q] = {"percent": pct(x[fish].mean()), "range90": [pct(v) for v in spread_of(x, lambda d: d[fish].mean())]}
        out["fish"][fish] = {
            "sets_with_it": int(s[fish].sum()),
            "month": {a: by(g, pd.Categorical(g.month, range(1, 13))) for a, g in s.groupby("area")},
            "season": season,
            "bottom_ft": {c: by(d, pd.cut(d.ft, FT_EDGES)) for c, d in coast.items()},
            "temp_f": {c: by(d, pd.cut(d.temp_f, SST_EDGES)) for c, d in coast.items()},
            "rank": {c: {k: {"score": round(rank_score(d, fish, k), 2), "range90": [round(v, 2) for v in spread_of(d, lambda x: rank_score(x, fish, k))]}
                         for k in ("ft", "temp_f", "temp_spread_f", "current_kt")} for c, d in coast.items()}}
    text = json.dumps(out, indent=1)
    with open(os.path.join(HERE, "observer.json"), "w", encoding="utf-8") as f:
        f.write(re.sub(r"\[\s+([^\[\]{}]*?)\s+\]", lambda m: "[" + " ".join(m.group(1).split()) + "]", text) + "\n")
    print(out["sets"], "sets,", out["trips"], "trips,", {k: v["sets_with_it"] for k, v in out["fish"].items()})


if __name__ == "__main__":
    main(sys.argv[1])
