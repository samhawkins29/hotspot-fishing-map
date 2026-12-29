#!/usr/bin/env python3
"""Bait months from NOAA angler interviews -> bait-months.json.

Run: python3 -I tools/bait_2026_12/months.py FOLDER   (project files bait-2026-12-28/data/: landings/mrip_bait_by_month.csv,
     landings/mrip_bait_month_agreement.csv, inshore/bait_by_month.csv)

Rule, set before looking at the result. A bait's months in an area count as measured only when
  - at least 100 boat parties or shore anglers caught it there, and every month has at least 300 interviews,
  - its months in 2004-2012 and 2013-2025 rank alike (rank match 0.6 or more),
  - its best month is at least 3 times its worst.
Level = share of interviews against the best month: 3 from 75%, 2 from 35%, else 1. Never 0: anglers often don't report bait,
so a low share is not proof it is gone (build.py keeps a 0 the food web already had). Only the distance band with the most
catches is judged. Bays don't count for baits that live in the ocean (OCEAN below).
Interviews show when people catch a bait, nets show when it is there. So after a second reader compared the two:
  - mullet are never under 2 in a month when FWC's 183 m seine finds striped or white mullet in 35% of sets or more,
  - Big Bend mullet (the nets show no season) go flat, and Panhandle menhaden (bay trawls run the other way) are left as they were.
A pattern with too few catches in either half to compare has no rank match and is not used. Pinfish is left alone: bays and deeper water run opposite ways, and one row can't say both.
"""
import csv
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = {"mullet": "mullet_any", "menhaden": "menhaden_any", "scaled_sardine": "scaled_sardine", "spanish_sardine": "spanish_sardine",
         "thread_herring": "atlantic_thread_herring", "round_scad": "round_scad", "blue_runner": "blue_runner", "ballyhoo": "halfbeak_any", "flyingfish": "flyingfish_any"}
OCEAN = ("spanish_sardine", "thread_herring", "round_scad", "blue_runner", "ballyhoo", "flyingfish")


def rows(name):
    with open(os.path.join(sys.argv[1], *name.split("/")), encoding="utf-8") as f:
        return list(csv.DictReader(f))


agree = {(r["region"], r["water"], r["species"]): r["spearman"] for r in rows("landings/mrip_bait_month_agreement.csv")}
data = {}
for r in rows("landings/mrip_bait_by_month.csv"):
    data.setdefault((r["region"], r["water"], r["species"]), {})[int(r["month"])] = (int(r["trips"]), int(r["trips_with"]))
seine = {}
for r in rows("inshore/bait_by_month.csv"):
    if r["water_body"] == "(all in region)" and r["gear"] == "183 m haul seine" and r["species"] in ("striped mullet", "white mullet") and r["share"]:
        k = (r["region"], int(r["month"]))
        seine[k] = max(seine.get(k, 0), float(r["share"]))
AGAINST_NETS = [("menhaden", "PAN")]
use, tried = {}, []
for prey, name in NAMES.items():
    bands = {}
    for (reg, water, sp), m in data.items():
        if sp == name and water != "surf" and not (water == "inland" and prey in OCEAN) and len(m) == 12:
            bands.setdefault(reg, []).append((sum(v[1] for v in m.values()), water, m))
    best = {}
    for reg, found in sorted(bands.items()):
        n, water, m = max(found, key=lambda x: x[0])
        least, share = min(v[0] for v in m.values()), [m[i][1] / m[i][0] for i in range(1, 13)]
        rho, top = agree.get((reg, water, name)) or "", max(share)
        ok = (prey, reg) not in AGAINST_NETS and n >= 100 and least >= 300 and rho and float(rho) >= 0.6 and top >= 3 * min(share)
        tried.append([prey, reg, water, n, least, rho, "used" if ok else "not used"])
        if ok:
            best[reg] = {"water": water, "caught": n, "rank_match": float(rho), "levels": "".join("3" if round(s / top, 2) >= 0.75 else "2" if round(s / top, 2) >= 0.35 else "1" for s in share),
                         "share_pct": [round(100 * s, 2) for s in share]}
    if prey == "mullet":
        for reg, m in best.items():
            m["seine_share_pct"] = [round(100 * seine[reg, i]) if (reg, i) in seine else None for i in range(1, 13)]
            m["levels"] = "2" * 12 if reg == "BIGBEND" else "".join("2" if x == "1" and (pct or 0) >= 35 else x for x, pct in zip(m["levels"], m["seine_share_pct"]))
    if best:
        use[prey] = best
with open(os.path.join(HERE, "bait-months.json"), "w", encoding="utf-8") as f:
    f.write(json.dumps({"use": use, "tried": tried}, indent=1) + "\n")
for p, b in use.items():
    for r, v in b.items():
        print(p, r, v["water"], v["caught"], v["rank_match"], v["levels"])
