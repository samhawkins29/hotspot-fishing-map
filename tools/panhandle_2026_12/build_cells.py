#!/usr/bin/env python3
"""Longline sets with and without a yellowfin in the app's Panhandle water, for dev/panhandle-check.mjs.

Input: the public-domain OBIS copy of the NOAA pelagic longline logbooks, 1992-2005, the same file as tools/yellowfin_2026_12.
Output: catch-cells.json, one row per 0.1 degree square, period (0 = 1992-1998, 1 = 1999-2005, held back) and time of year
        (1 = December to February): [period, winter, lat x10, lon x10, sets, sets with a yellowfin]. No boat, no single position.

  python3 -I tools/panhandle_2026_12/build_cells.py <file.parquet>      needs pandas, pyarrow, numpy
"""
import importlib.util
import json
import pathlib
import sys

import pyarrow.parquet as pq

HERE = pathlib.Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("sword", HERE.parent / "swordfish_2026_12/build_catch_cells.py")
sword = importlib.util.module_from_spec(spec)
spec.loader.exec_module(sword)
BOXES = [[-87.65, 28.3, -85.25, 31.0]] + json.loads((HERE / "changes.json").read_text(encoding="utf-8"))["more_boxes"]["PAN"]


def main():
    path = sys.argv[1]
    sets = sword.read_sets(path)
    rows = pq.ParquetFile(path).read(columns=["interpreted.scientificName", "interpreted.materialSampleID"]).column("interpreted").combine_chunks()
    names, ids = rows.field("scientificName").to_pylist(), rows.field("materialSampleID").to_pylist()
    caught = {i for n, i in zip(names, ids) if n == "Thunnus albacares"}
    here = [any(w <= b <= e and s <= a <= n for w, s, e, n in BOXES) for a, b in zip(sets.lat, sets.lon)]
    sets = sets[here]
    sets = sets.assign(has=sets.index.isin(caught), period=(sets.year >= 1999).astype(int), winter=sets.month.isin([12, 1, 2]).astype(int),
                       la=(sets.lat * 10).round().astype(int), lo=(sets.lon * 10).round().astype(int))
    cells = [[int(p), int(w), int(a), int(o), len(g), int(g.has.sum())] for (p, w, a, o), g in sets.groupby(["period", "winter", "la", "lo"])]
    (HERE / "catch-cells.json").write_text(json.dumps({"about": "See build_cells.py. NOAA longline logbooks 1992-2005, public domain.", "cells": cells}, separators=(",", ":")) + "\n")
    print(len(cells), "squares,", sum(c[4] for c in cells), "sets,", sum(c[5] for c in cells), "with a yellowfin")


if __name__ == "__main__":
    main()
