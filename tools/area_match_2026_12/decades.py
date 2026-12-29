#!/usr/bin/env python3
"""Do the hidden months hold up in ten other years? Takes the months hidden_months.py found in 2015-2025 and looks at 2005-2014, which it never saw.

    python3 tools/area_match_2026_12/decades.py CACHE [NE ECF SE KEYS SW BIGBEND PAN]      # needs pandas; under a minute

CACHE holds trips.pkl and catch.pkl from tools/captain_tests_2026_12/load.py. A month holds up when in 2005-2014 its catch rate, smoothed with
the months beside it, was also a quarter or more of the best three months' rate, in the same water, with at least 3 trips that caught one.
Writes decades.json: the index in both sets of years and the answer.
"""
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.argv, keep = [sys.argv[0]], sys.argv
src = open(os.path.join(HERE, "hidden_months.py"), encoding="utf-8").read().rsplit("\nmain(", 1)[0]
exec(compile(src, "hidden_months.py", "exec"))       # its index() and NAMES, so both sides are counted the same way
cache, regions = keep[1], keep[2:] or ["NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN"]
found = json.load(open(os.path.join(HERE, "hidden-months.json")))["fish"]
trips, catch = pd.read_pickle(os.path.join(cache, "trips.pkl")), pd.read_pickle(os.path.join(cache, "catch.pkl"))
trips = trips[trips.year < 2015]
who = {n: set(g) for n, g in catch.groupby("COMMON").ID_CODE}
MO = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
out = {}
for key, v in found.items():
    i, reg = key.split("|")
    if reg not in regions or not v["show"]:
        continue
    t = trips[trips.region == reg].reset_index(drop=True)
    hit = t.ID_CODE.isin(who.get(NAMES.get(i, i.replace("_", " ").upper()), set()))
    n = hit.groupby(t.month.astype(int)).sum().reindex(range(1, 13), fill_value=0)
    x = index(t, hit) if hit.sum() else np.zeros(12)
    good = [m for m in v["show"] if x[m - 1] >= QUARTER and n[m] >= 3]
    out[key] = {"found": v["show"], "holds": good, "index_2005_2014": [round(float(a), 2) for a in x], "index_2015_2025": v["index"], "caught_2005_2014": n.tolist(),
                "caught_2015_2025": v["caught"], "season": v["season"], "rare": v["rare"]}
    print(f"{key:32}{'rare ' if v['rare'] else ''}holds {[MO[m - 1] for m in good]}  fails {[MO[m - 1] for m in v['show'] if m not in good]}  caught 2005-14: {int(hit.sum())}")
json.dump(out, open(os.path.join(HERE, "decades.json"), "w"), indent=0)
