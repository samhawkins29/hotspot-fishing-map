#!/usr/bin/env python3
"""Longline sets with and without a yellowfin off east-central Florida (app area ECF), for dev/yellowfin-catch-check.mjs.

Input: the public-domain OBIS copy of the NOAA pelagic longline logbooks, 1992-2005, the same file as tools/swordfish_2026_12.
Output: catch-cells.json, one row per 0.1 degree square and period (0 = 1992-1998, 1 = 1999-2005, held back):
        [period, lat x10, lon x10, sets, sets with a yellowfin]. Squares only: no boat, no single position.

  python3 -I tools/yellowfin_2026_12/build.py <file.parquet>      needs pandas, pyarrow, numpy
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


def main():
    path = sys.argv[1]
    sets = sword.read_sets(path)
    rows = pq.ParquetFile(path).read(columns=["interpreted.scientificName", "interpreted.materialSampleID"]).column("interpreted").combine_chunks()
    names, ids = rows.field("scientificName").to_pylist(), rows.field("materialSampleID").to_pylist()
    caught = {i for n, i in zip(names, ids) if n == "Thunnus albacares"}
    rules = json.loads((sword.ROOT / "data/hotspot-rules.json").read_text(encoding="utf-8"))
    sets = sets[[sword.region_of(rules, a, b) == "ECF" for a, b in zip(sets.lat, sets.lon)]]
    sets = sets.assign(has=sets.index.isin(caught), period=(sets.year >= 1999).astype(int),
                       la=(sets.lat * 10).round().astype(int), lo=(sets.lon * 10).round().astype(int))
    cells = [[int(p), int(a), int(o), len(g), int(g.has.sum())] for (p, a, o), g in sets.groupby(["period", "la", "lo"])]
    (HERE / "catch-cells.json").write_text(json.dumps({"about": "See build.py. NOAA longline logbooks 1992-2005, public domain.", "cells": cells}, separators=(",", ":")) + "\n")
    print(len(cells), "squares,", sum(c[3] for c in cells), "sets,", sum(c[4] for c in cells), "with a yellowfin")


if __name__ == "__main__":
    main()
