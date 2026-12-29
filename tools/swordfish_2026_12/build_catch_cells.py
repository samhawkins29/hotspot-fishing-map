#!/usr/bin/env python3
"""Swordfish catch per 1,000 hooks around Florida, from NOAA's longline logbooks, for dev/swordfish-catch-check.mjs.

Input: the public-domain OBIS copy of the NOAA pelagic longline logbooks, 1992-2005 (dataset
0ca901d4-bdc3-4136-8a66-6028f4c3ba40, parquet), as downloaded for tools/catch_records_2026_12.
Output: tools/swordfish_2026_12/longline-cells.json
  cells   one row per 0.1 degree square and period (0 = 1992-1998, used to set the rules; 1 = 1999-2005, held back):
          [period, lat x10, lon x10, sets, hooks, swordfish, the same three for sets that caught no tuna]
  months  per region and period, 12 x [sets, hooks, swordfish]. Gulf regions: only sets over 900-1,800 ft.
          NE adds the sets off south Georgia (to 31.45 N): the same bottom and current, and NE alone has few.

Hooks aren't in the file. They come from the catch count and the catch per hook in each record's remarks.
Dropped: sets with no hook count, and positions on a whole or half degree in both directions (rounded).

  python3 -I tools/swordfish_2026_12/build_catch_cells.py <file.parquet>      needs pandas, pyarrow, numpy
"""
import json
import pathlib
import sys

import numpy as np
import pandas as pd
import pyarrow.parquet as pq

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parent.parent
FIELDS = ["scientificName", "decimalLatitude", "decimalLongitude", "eventDate", "materialSampleID", "occurrenceRemarks", "individualCount"]
GULF = ("SW", "BIGBEND", "PAN")


def read_sets(path):
    """One row per longline set in the app's area."""
    rows = pq.ParquetFile(path).read(columns=["interpreted." + f for f in FIELDS]).column("interpreted").combine_chunks()
    d = pd.DataFrame({f: rows.field(f).to_pylist() for f in FIELDS})
    d["total"] = d.occurrenceRemarks.str.extract(r"caught (\d+)").astype(float)
    d["per_hook"] = d.occurrenceRemarks.str.extract(r"hook\) ([\d.eE-]+)").astype(float)
    d["n"] = pd.to_numeric(d.individualCount, errors="coerce")
    s = d.groupby("materialSampleID").agg(lat=("decimalLatitude", "first"), lon=("decimalLongitude", "first"),
                                          date=("eventDate", "first"), total=("total", "max"), per_hook=("per_hook", "max"))
    s["hooks"] = s.total / s.per_hook
    s["sword"] = d[d.scientificName == "Xiphias gladius"].groupby("materialSampleID").n.sum()
    s["tuna"] = d[d.scientificName.str.startswith("Thunnus", na=False)].groupby("materialSampleID").n.sum()
    s["wahoo"] = d[d.scientificName == "Acanthocybium solandri"].groupby("materialSampleID").n.sum()
    s = s.fillna({"sword": 0, "tuna": 0, "wahoo": 0})
    when = pd.to_datetime(s.date.str[:10], errors="coerce")
    s["month"], s["year"] = when.dt.month, when.dt.year
    rounded = (s.lat * 2 % 1 == 0) & (s.lon * 2 % 1 == 0)
    return s[s.lat.between(23.5, 31.45) & s.lon.between(-88.45, -78.55) & s.hooks.gt(0) & np.isfinite(s.hooks) & s.year.notna() & ~rounded].copy()


def region_of(rules, lat, lon):
    """The app's own region rule (regionOf in js/hotspot-engine.js), without the edge fallback."""
    a = rules["region_assignment"]
    inside = lambda b: b[0] <= lon <= b[2] and b[1] <= lat <= b[3]
    if any(inside(x["bbox"]) for x in a["exclude_boxes"]):
        return None
    box = {r["id"]: r["bbox"] for r in rules["regions"]}
    return next((r for r in a["priority_order"] if inside(box[r])), None)


def main():
    s = read_sets(sys.argv[1])
    rules = json.loads((ROOT / "data/hotspot-rules.json").read_text(encoding="utf-8"))
    hdr = json.loads((ROOT / "data/depth.json").read_text())
    depth = np.fromfile(ROOT / "data/depth.bin", "<u2").reshape(hdr["height"], hdr["width"])
    step = (hdr["north"] - hdr["south"]) / (hdr["height"] - 1)
    r = ((hdr["north"] - s.lat) / step).round().astype(int).clip(0, hdr["height"] - 1)
    c = ((s.lon - hdr["west"]) / step).round().astype(int).clip(0, hdr["width"] - 1)
    s["depth"] = depth[r, c]
    s["period"] = (s.year >= 1999).astype(int)
    s["region"] = [region_of(rules, a, b) for a, b in zip(s.lat, s.lon)]
    s["la"], s["lo"] = (s.lat * 10).round().astype(int), (s.lon * 10).round().astype(int)
    s["no_tuna"] = s.tuna == 0
    cells = []
    for (p, la, lo), g in s.groupby(["period", "la", "lo"]):
        n = g[g.no_tuna]
        cells.append([int(x) for x in (p, la, lo, len(g), round(g.hooks.sum()), g.sword.sum(), len(n), round(n.hooks.sum()), n.sword.sum())])
    months = {}
    for reg in rules["regions"]:
        here = s.region == reg["id"]
        if reg["id"] == "NE":
            here |= s.lat.gt(30.75) & s.lon.gt(-81.85)
        g = s[here & (~s.region.isin(GULF) | s.depth.between(900, 1800))]
        months[reg["id"]] = [[[int((x := g[(g.period == p) & (g.month == m)]).shape[0]), round(x.hooks.sum()), int(x.sword.sum())]
                              for m in range(1, 13)] for p in (0, 1)]
    out = {"about": "Built by build_catch_cells.py from the NOAA longline logbooks. Format is in that file.", "cells": cells, "months": months}
    text = json.dumps(out).replace("], [", "],\n[")
    (HERE / "longline-cells.json").write_text(text + "\n")
    print(len(s), "sets,", len(cells), "rows")
    for k, v in months.items():
        print(k, [round(1000 * sum(v[p][m][2] for p in (0, 1)) / max(1, sum(v[p][m][1] for p in (0, 1)))) for m in range(12)], sum(v[p][m][0] for p in (0, 1) for m in range(12)))


if __name__ == "__main__":
    main()
