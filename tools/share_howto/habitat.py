#!/usr/bin/env python3
"""How much of each area's mapped bay and beach water lies within about 200 m of each habitat. Writes habitat.json for build.py.

    python3 -I tools/share_howto/habitat.py      # needs numpy; run again when data/inshore/ grows, for example to a new state
"""
import json
import os

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "data")
index = json.load(open(os.path.join(DATA, "inshore", "index.json")))
boxes = [(r["id"], [r["bbox"]] + r.get("more_boxes", [])) for r in json.load(open(os.path.join(DATA, "hotspot-rules.json")))["regions"]]
G, near, total = index["grid"], {}, {}
for t in index["tiles"]:
    raw = open(os.path.join(DATA, "inshore", t["f"]), "rb").read()
    rows, n = np.frombuffer(raw, "<u4", 2)
    runs = np.frombuffer(raw, "<u2", rows * 3, 8).reshape(-1, 3)
    gy = np.repeat(runs[:, 0], runs[:, 2]) + t["ty"] * G["tile"]
    gx = np.concatenate([np.arange(c, c + k) for _, c, k in runs.tolist()]) + t["tx"] * G["tile"]
    lon, lat = G["west"] + (gx + .5) * G["step"], G["north"] - (gy + .5) * G["step"]
    planes = np.frombuffer(raw, "u1", n * len(index["channels"]), 8 + 6 * rows).reshape(-1, n)
    free = np.ones(n, bool)
    for rid, bb in boxes:
        k = free & np.any([(lon >= w) & (lon <= e) & (lat >= s) & (lat <= nn) for w, s, e, nn in bb], axis=0)
        free &= ~k
        total[rid] = total.get(rid, 0) + int(k.sum())
        for i, c in enumerate(index["channels"]):
            if c in index["dist_unit_m"]:
                near.setdefault(rid, {}).setdefault(c, 0)
                near[rid][c] += int((planes[i][k] <= 200 // index["dist_unit_m"][c]).sum())
out = {"about": "Percent of mapped bay and beach water within about 200 m of each habitat, from data/inshore/ (FWC and NOAA maps).",
       "areas": {r: {c: round(100 * v / total[r], 1) for c, v in near[r].items()} for r in near if total[r]}}
json.dump(out, open(os.path.join(HERE, "habitat.json"), "w"), indent=1)
for r, v in out["areas"].items():
    print(r, total[r], v)
