#!/usr/bin/env python3
"""What Florida anglers caught by month and area, and how long the kept fish were: NOAA's dockside interviews (MRIP).

    python3 -I tools/angler_survey_2026_12/build.py FOLDER      # needs pandas; about 20 seconds

FOLDER holds the unpacked files ps_2015_2019_csv.zip and ps_2020_csv.zip to ps_2025_csv.zip from
https://apps-st.fisheries.noaa.gov/st1/recreational/MRIP_Survey_Data/CSV/

Writes angler-survey.json beside this file. For each fish and area of the app:
  water    where most of the catch was: inland (bays, rivers), near (ocean inside 3 miles, 10 on the Gulf side), off (farther out)
  pct      share of interviewed trips (one boat party or shore group = one trip) in that water that caught the fish, kept or let go, January to December
  trips    trips behind each month
  best     months that beat the year's average beyond chance, when the pattern also holds in odd and even years apart
Plain shares of trips, not NOAA's weighted catch estimates. Rows NOAA filled in from other years are dropped.
A closed season changes who goes fishing for what, so months say less for fish with one.
"""
import glob
import json
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "data")
COUNTY = {89: "NE", 31: "NE", 109: "NE", 35: "NE", 127: "ECF", 9: "ECF", 61: "ECF", 111: "ECF", 85: "SE", 99: "SE", 11: "SE", 86: "SE", 25: "SE", 87: "KEYS",
          21: "SW", 71: "SW", 15: "SW", 115: "SW", 81: "SW", 57: "SW", 103: "SW", 101: "BIGBEND", 53: "BIGBEND", 17: "BIGBEND", 75: "BIGBEND", 29: "BIGBEND",
          123: "BIGBEND", 65: "BIGBEND", 129: "BIGBEND", 37: "BIGBEND", 45: "PAN", 5: "PAN", 131: "PAN", 91: "PAN", 113: "PAN", 33: "PAN"}
WATER = {"5": "inland", "1": "near", "3": "near", "2": "off", "4": "off"}
NAMES = {"dolphinfish": "DOLPHIN", "golden_tilefish": "TILEFISH", "tarpon": "ATLANTIC TARPON", "horse_eye_jack": "HORSE-EYE JACK"}
MIN_MONTH, MIN_CAUGHT, MIN_SIZE = 60, 60, 50


def read(job):
    path, cols = job
    d = pd.read_csv(path, dtype=str, encoding="latin-1")
    d.columns = [c.upper() for c in d.columns]
    if "ST" in d:
        d = d[pd.to_numeric(d.ST) == 12]
    return d[[c for c in cols if c in d]]


def load(folder, kind, cols):
    files = [f for f in glob.glob(os.path.join(folder, "**", "*.csv"), recursive=True) if re.match(kind + "_", os.path.basename(f), re.I)]
    with ProcessPoolExecutor() as pool:
        return pd.concat(pool.map(read, [(f, cols) for f in files]))


def shares(t):
    """Share of trips with the fish per month and its standard error; trips met at one dock on one day count as one cluster."""
    p = t.groupby(["month", "PSU_ID"]).hit.agg(["sum", "size"]).reset_index()
    out = {}
    for m, g in p.groupby("month"):
        n, r = g["size"].sum(), g["sum"].sum() / g["size"].sum()
        out[int(m)] = (r, (((g["sum"] - r * g["size"]) ** 2).sum() ** 0.5) / n, int(n))
    return out


def parties(folder):
    """Trips and catches by boat party. NOAA books a group's kept fish on one member's interview (LEADER), so counting
    interviews one by one makes kept fish look rarer than they are."""
    trips = load(folder, "trip", ["ID_CODE", "PSU_ID", "YEAR", "ST", "CNTY", "MODE_FX", "AREA_X", "MONTH", "LEADER", "INTSITE", "PRIM1_COMMON", "PRIM2_COMMON"])
    trips = trips.assign(month=pd.to_numeric(trips.MONTH), region=pd.to_numeric(trips.CNTY).map(COUNTY), water=trips.AREA_X.map(WATER))
    trips = trips[(trips.month <= 12) & trips.region.notna() & trips.water.notna() & (trips.ID_CODE.str[5:9] == trips.YEAR)].drop_duplicates("ID_CODE")
    trips = trips[(trips.water == "inland") | (trips.MODE_FX != "3")]          # ocean water: boats only
    leader = trips.set_index("ID_CODE").LEADER
    trips = trips.assign(own=trips.ID_CODE == trips.LEADER).sort_values("own", ascending=False, kind="stable").drop_duplicates("LEADER")
    trips = trips.assign(ID_CODE=trips.LEADER).drop(columns=["LEADER", "own"]).reset_index(drop=True)
    catch = load(folder, "catch", ["ID_CODE", "ST", "COMMON", "CLAIM_UNADJ", "HARVEST_UNADJ", "RELEASE_UNADJ"])
    catch = catch[catch[["CLAIM_UNADJ", "HARVEST_UNADJ", "RELEASE_UNADJ"]].apply(pd.to_numeric, errors="coerce").sum(axis=1) > 0]
    catch = catch.assign(ID_CODE=catch.ID_CODE.map(leader)).dropna(subset=["ID_CODE"])
    return trips, catch, leader


def main():
    trips, catch, leader = parties(sys.argv[1])
    size = load(sys.argv[1], "size", ["ID_CODE", "COMMON", "LNGTH", "LNGTH_IMP"])
    size = size[(pd.to_numeric(size.LNGTH_IMP) == 0) & pd.to_numeric(size.LNGTH).gt(0)]
    size = size.assign(ID_CODE=size.ID_CODE.map(leader)).merge(trips, on="ID_CODE")
    size = size.assign(inch=pd.to_numeric(size.LNGTH) / 25.4)
    with open(os.path.join(DATA, "hotspot-rules.json"), encoding="utf-8") as h:
        ids = [s["id"] for s in json.load(h)["species"]]
    out = {}
    for f in ids:
        name = NAMES.get(f, f.replace("_", " ").upper())
        ours = set(catch.ID_CODE[catch.COMMON == name])
        mine = trips.assign(hit=trips.ID_CODE.isin(ours))
        lens = size[size.COMMON == name]
        for region, t in mine.groupby("region"):
            row = {}
            by = t.groupby("water").hit.sum()
            if by.max() >= MIN_CAUGHT:
                water = by.idxmax()
                w = t[t.water == water]
                s = shares(w)
                row = {"water": water, "caught": int(by.max()), "pct": [round(100 * s[m][0], 1) if m in s and s[m][2] >= MIN_MONTH else None for m in range(1, 13)],
                       "trips": [s[m][2] if m in s else 0 for m in range(1, 13)]}
                ok = {m: v for m, v in s.items() if v[2] >= MIN_MONTH}
                if len(ok) >= 10:
                    mean = sum(v[0] for v in ok.values()) / len(ok)
                    odd, even = (shares(w[w.YEAR.astype(int) % 2 == k]) for k in (1, 0))
                    both = [m for m in ok if m in odd and m in even]
                    row["holds"] = round(float(pd.Series([odd[m][0] for m in both]).corr(pd.Series([even[m][0] for m in both]), method="spearman")), 2)
                    if row["holds"] >= 0.6:
                        row["best"] = [m for m in sorted(ok) if ok[m][0] - 1.96 * ok[m][1] > mean and ok[m][0] >= 1.25 * mean]
            z = lens[lens.region == region]
            big = {k: {"fish": len(g), "avg_in": round(float(g.inch.mean()), 1), "top10_in": round(float(g.inch.quantile(0.9)), 1),
                       "se": round(float(g.groupby("PSU_ID").inch.mean().std() / g.PSU_ID.nunique() ** 0.5), 2)} for k, g in z.groupby("water") if len(g) >= MIN_SIZE and g.PSU_ID.nunique() >= 20}
            if big:
                row["kept"] = big
            if row:
                out.setdefault(f, {})[region] = row
    with open(os.path.join(HERE, "angler-survey.json"), "w", encoding="utf-8") as h:
        h.write('{"about": "Built by build.py in this folder from NOAA MRIP dockside interviews in Florida, 2015-2025. pct: share of trips that caught the fish, January to December. kept: fork length of kept fish, inches.",\n"trips": %d,\n"fish": {\n' % len(trips))
        h.write(",\n".join(f'"{f}": ' + json.dumps(v, separators=(",", ":")) for f, v in out.items()) + "\n}}\n")
    print(len(trips), "trips,", len(out), "fish,", sum("best" in r and bool(r["best"]) for v in out.values() for r in v.values()), "fish-area pairs with best months")


if __name__ == "__main__":
    main()
