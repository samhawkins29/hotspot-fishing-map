#!/usr/bin/env python3
"""How big and how common each reef fish is by depth, from SERFS survey traps off east Florida.

Average weight per trap set (total weight of a fish in the trap divided by how many), so "where are the bigger ones" has a
number behind it. Spring to fall, daytime sets, 2016-2022. Traps miss very small and very large fish.
Writes size-by-depth.json beside this file; the lines in data/fish-guide.json quote it.

    python3 -I tools/trap_sizes_2026_12/build.py      # about 2 minutes, needs pandas
"""
import json
import os
import sys
from concurrent.futures import ThreadPoolExecutor

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
sys.path.insert(0, os.path.join(ROOT, "tools", "food_web_2026_12"))
from bottom_temp import BASE, YEARS, get, table  # noqa: E402

BANDS = [(60, 80), (80, 100), (100, 120), (120, 200), (200, 400)]
NORTH, SPLIT, SOUTH = 31.0, 29.42, 27.0   # Georgia line, the app's NE / ECF line, south end of the survey
MIN_CAUGHT = 30                           # sets with the fish, both areas together, before it is worth listing
LB = 2.2046


def year(y):
    info = get(BASE % y + "?f=json")
    layers = info["layers"] + info.get("tables", [])
    pick = lambda part: next(l["id"] for l in layers if "Reef" in l["name"] and part in l["name"])  # noqa: E731
    return table(y, pick("Station")).drop_duplicates("COLLECTIONNUMBER"), table(y, pick("Abundance"))


def summary(sets, fish):
    d = sets.join(fish, how="left")
    got = d[d.n > 0]
    sized = got[got.kg > 0]
    lb = sized.kg / sized.n * LB
    out = {"sets": len(d), "caught": len(got), "pct": round(100 * len(got) / len(d))}
    if len(sized) >= 10:   # an average from fewer sets says little
        out.update(weighed=len(sized), avg_lb=round(float(sized.kg.sum() / sized.n.sum() * LB), 2), p90_lb=round(float(lb.quantile(.9)), 2))
    return out


def main():
    with ThreadPoolExecutor(5) as pool:
        got = list(pool.map(year, YEARS))
    sets, catch = pd.concat([g[0] for g in got]), pd.concat([g[1] for g in got])
    sets = sets.set_index("COLLECTIONNUMBER")
    sets["ft"] = pd.to_numeric(sets.DEPTHSTART, errors="coerce") * 3.28084
    lat = pd.to_numeric(sets.LATITUDESTART, errors="coerce")
    sets = sets[(lat < NORTH) & (lat > SOUTH)].assign(area=lat.map(lambda v: "NE" if v > SPLIT else "ECF"))[["ft", "area"]]
    catch["sci"] = catch.SPECIESSCIENTIFICNAME.fillna("").str.strip().str.lower()
    catch["n"] = pd.to_numeric(catch.NUMBERTOTAL, errors="coerce")
    catch["kg"] = pd.to_numeric(catch.SPECIESTOTALWEIGHT, errors="coerce")
    # 2017 was entered in grams and the other years in kilograms, whatever the unit column says
    catch.loc[catch.COLLECTIONNUMBER.astype(str).str.startswith("17"), "kg"] /= 1000
    with open(os.path.join(ROOT, "data", "hotspot-rules.json"), encoding="utf-8") as f:
        species = json.load(f)["species"]
    out = {}
    for sp in species:
        c = catch[(catch.sci == sp["scientific_name"].lower()) & (catch.n > 0)].groupby("COLLECTIONNUMBER")[["n", "kg"]].sum()
        if len(sets.index.intersection(c.index)) < MIN_CAUGHT:
            continue
        out[sp["id"]] = {a: {f"{lo}-{hi} ft": summary(sets[(sets.area == a) & sets.ft.between(lo, hi, inclusive="left")], c) for lo, hi in BANDS
                             if ((sets.area == a) & sets.ft.between(lo, hi, inclusive="left")).sum() >= 20} for a in ("NE", "ECF")}
    with open(os.path.join(HERE, "size-by-depth.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps({"about": "Built by build.py in this folder. SERFS chevron traps, east Florida, %s." % ", ".join(map(str, YEARS)), "fish": out}, indent=1) + "\n")
    for i, a in out.items():
        for r, b in a.items():
            print(i, r, " ".join(f"{k.split()[0]}:{v['pct']}%/{v['sets']}" + (f"={v['avg_lb']}lb(p90 {v['p90_lb']})" if "avg_lb" in v else "") for k, v in b.items()))


if __name__ == "__main__":
    main()
