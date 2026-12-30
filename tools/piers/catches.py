#!/usr/bin/env python3
"""What anglers on Florida piers, jetties and bridges caught, by area and time of year: tools/piers/catches.json.

    python3 -I tools/piers/catches.py FOLDER            # needs pandas; under a minute
    python3 -I tools/piers/catches.py FOLDER --gulf     # Alabama and Mississippi: catches_gulf.json (NOAA's survey left Louisiana in 2014 and never ran in Texas)
    python3 -I tools/piers/catches.py FOLDER --test     # do 2015-2019 numbers hold up in 2020-2025?

FOLDER holds the unpacked files ps_2015_2019_csv.zip and ps_2020_csv.zip to ps_2025_csv.zip of NOAA's dockside angler
interviews (MRIP) from https://apps-st.fisheries.noaa.gov/st1/recreational/MRIP_Survey_Data/CSV/ . What the codes mean is
in MRIP_Survey_Variables_CAL2026.xls one folder up: MODE_F 1 = pier or dock, 2 = jetty, 3 = bridge or causeway;
AREA_X 5 = inland water (bays, rivers, lagoons), 1 to 4 = the ocean or the Gulf.

A number is the share of interviewed anglers who caught at least one of that fish, kept or let go. Each month is pooled with
the month before and after and needs 60 anglers met on 15 different dock-days. The app looks for the closest match first
(area, water and kind of structure), then area and water, then the whole area. Plain shares of interviews, not NOAA's weighted estimates. Some
anglers were still fishing when they were asked, so the numbers run low. Rows NOAA filled in from other years are dropped.
"""
import json
import pathlib
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import pandas as pd

HERE = pathlib.Path(__file__).resolve().parent
COUNTIES = {"NE": (89, 31, 109, 35), "ECF": (127, 9, 61, 111), "SE": (85, 99, 11, 86, 25), "KEYS": (87,), "SW": (21, 71, 15, 115, 81, 57, 103),
            "BIGBEND": (101, 53, 17, 75, 29, 123, 65, 129, 37), "PAN": (45, 5, 131, 91, 113, 33)}
REGION = {c: r for r, cs in COUNTIES.items() for c in cs}
GULF = "--gulf" in sys.argv
STATES = {1: "AL", 28: "MS"} if GULF else {12: None}  # a state outside Florida is one area
TYPE = {"1": "pier", "2": "jetty", "3": "bridge"}
MIN_ANGLERS, MIN_DAYS, MIN_PCT = 60, 15, 1
TRIP = ["ID_CODE", "PSU_ID", "YEAR", "ST", "CNTY", "MODE_F", "AREA_X", "MONTH"]
CATCH = ["ID_CODE", "ST", "COMMON", "CLAIM_UNADJ", "HARVEST_UNADJ", "RELEASE_UNADJ"]


def read(job):
    path, cols = job
    d = pd.read_csv(path, dtype=str, encoding="latin-1", usecols=lambda c: c.upper() in cols)
    d.columns = [c.upper() for c in d.columns]
    return d[pd.to_numeric(d.ST).isin(list(STATES))]


def load(folder, kind, cols):
    files = sorted(f for f in folder.rglob("*.csv") if re.match(kind + "_", f.name, re.I))
    with ProcessPoolExecutor(3) as pool:
        return pd.concat(pool.map(read, [(f, cols) for f in files]))


def anglers(folder, fish):
    """One row per interview on a pier, jetty or bridge, and who caught each fish."""
    t = load(folder, "trip", TRIP).drop_duplicates("ID_CODE")
    t = t[t.MODE_F.isin(list(TYPE)) & (t.ID_CODE.str[5:9] == t.YEAR)]
    t = t.assign(month=pd.to_numeric(t.MONTH), year=pd.to_numeric(t.YEAR), region=pd.to_numeric(t.ST).map(STATES) if GULF else pd.to_numeric(t.CNTY).map(REGION),
                 water=t.AREA_X.map({"5": "bay"}).fillna("sea"), type=t.MODE_F.map(TYPE))
    t = t[(t.month <= 12) & t.region.notna()]
    c = load(folder, "catch", CATCH)
    c = c[c[["CLAIM_UNADJ", "HARVEST_UNADJ", "RELEASE_UNADJ"]].apply(pd.to_numeric, errors="coerce").sum(axis=1) > 0]
    c = c[c.ID_CODE.isin(set(t.ID_CODE))]
    named = {n for f in fish.values() for n in f["noaa"]}
    left = c[~c.COMMON.isin(named)].drop_duplicates(["ID_CODE", "COMMON"]).COMMON.value_counts()
    print("not in the fish list:", left.head(25).to_dict())
    for k, f in fish.items():
        t[k] = t.ID_CODE.isin(set(c.ID_CODE[c.COMMON.isin(f["noaa"])]))
    return t.reset_index(drop=True)


def table(t, keys, fish):
    out = {}
    for key, g in t.groupby(keys):
        months = []
        for m in range(1, 13):
            w = g[g.month.isin([(m - 2) % 12 + 1, m, m % 12 + 1])]
            if len(w) < MIN_ANGLERS or w.PSU_ID.nunique() < MIN_DAYS:
                months.append(None)
                continue
            pct = {k: round(100 * float(w[k].mean()), 1) for k in fish}
            months.append({"n": len(w), "pct": dict(sorted(((k, v) for k, v in pct.items() if v >= MIN_PCT), key=lambda x: -x[1]))})
        if any(months):
            out["|".join(key)] = months
    return out


def main():
    folder = pathlib.Path(sys.argv[1])
    fish = json.loads((HERE / "notes.json").read_text(encoding="utf-8"))["fish"]
    t = anglers(folder, fish)
    print(len(t), "anglers on", t.PSU_ID.nunique(), "dock-days")
    if "--test" in sys.argv:
        rows = []
        for key, g in t.groupby(["region", "water", pd.cut(t.month, [0, 3, 6, 9, 12], labels=["Jan-Mar", "Apr-Jun", "Jul-Sep", "Oct-Dec"])], observed=True):
            a, b = g[g.year < 2020], g[g.year >= 2020]
            if min(len(a), len(b)) < 100:
                continue
            go = [k for k, f in fish.items() if f["kind"] == "go"]
            x, y = a[go].mean(), b[go].mean()
            rows.append((x.corr(y, method="spearman"), len(set(x.nlargest(5).index) & set(y.nlargest(5).index))))
        r = pd.DataFrame(rows, columns=["rank", "top5"])
        print(f"{len(r)} area-seasons: rank correlation median {r['rank'].median():.2f} (lowest {r['rank'].min():.2f}); top 5 shared, average {r.top5.mean():.1f} of 5 (lowest {r.top5.min()})")
        return
    out = {"about": "Built by catches.py in this folder from NOAA MRIP dockside interviews in " + ("Alabama and Mississippi" if GULF else "Florida") + ", 2015-2025. Keys: area|water|kind, area|water, or area|any. January to December, each pooled with its neighbors. pct: share of anglers who caught one.",
           "anglers": len(t), "by_type": table(t, ["region", "water", "type"], fish), "by_water": table(t, ["region", "water"], fish), "by_area": table(t.assign(every="any"), ["region", "every"], fish)}
    (HERE / ("catches_gulf.json" if GULF else "catches.json")).write_text(json.dumps(out, separators=(",", ":")) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
