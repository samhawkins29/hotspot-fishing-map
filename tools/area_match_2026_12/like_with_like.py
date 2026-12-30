#!/usr/bin/env python3
"""The months in decades.json once more, without smoothing and comparing like trips with like trips (shore, charter, private; bay, near, far).

    python3 -I tools/area_match_2026_12/like_with_like.py FOLDER     # FOLDER holds trips.pkl and catch.pkl, dock interviews 2005-2025; needs pandas

Each month: boats that caught one over the boats expected to, had every kind of trip caught at its own yearly rate. Index = that over the
mean of the best three months. A month holds at a quarter or more in all years together and 0.15 or more in each half (2005-2014, 2015-2025).
"""
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
NAMES = {"dolphinfish": "DOLPHIN", "golden_tilefish": "TILEFISH", "tarpon": "ATLANTIC TARPON", "horse_eye_jack": "HORSE-EYE JACK"}
t = pd.read_pickle(os.path.join(sys.argv[1], "trips.pkl"))
c = pd.read_pickle(os.path.join(sys.argv[1], "catch.pkl"))
t["kind"] = t.MODE_FX.astype(str) + t.water.astype(str)
who = {k: set(v) for k, v in c.groupby("COMMON").ID_CODE}


def index(q, hit):
    rate = hit.groupby(q.kind).mean()
    seen, want = hit.groupby(q.month).sum(), q.kind.map(rate).groupby(q.month).sum()
    r = (seen / want).reindex(range(1, 13)).fillna(0).to_numpy()
    top = np.sort(r)[-3:].mean()
    return [round(float(x / top), 2) for x in r] if top else [0.0] * 12


out = {}
for key, v in json.load(open(os.path.join(HERE, "decades.json"))).items():
    fish, area = key.split("|")
    q = t[t.region == area]
    hit = q.ID_CODE.isin(who.get(NAMES.get(fish, fish.replace("_", " ").upper()), ()))
    every, old, new = index(q, hit), index(q[q.year < 2015], hit[q.year < 2015]), index(q[q.year >= 2015], hit[q.year >= 2015])
    ok = [m for m in v["found"] if every[m - 1] >= .25 and min(old[m - 1], new[m - 1]) >= .15]
    out[key] = {"found": v["found"], "holds_smoothed": v["holds"], "holds": ok, "index": every, "index_2005_2014": old, "index_2015_2025": new, "boats": int(hit.sum())}
json.dump(out, open(os.path.join(HERE, "like-with-like.json"), "w"), indent=0)
for k, v in sorted(out.items(), key=lambda x: x[0].split("|")[1]):
    print(k, "found", v["found"], "| smoothed", v["holds_smoothed"], "| like with like", v["holds"], v["boats"])
