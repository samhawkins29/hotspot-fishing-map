#!/usr/bin/env python3
"""Do the new Panhandle months fit angler trips the choice never saw?

  python3 -I tools/panhandle_2026_12/season_test.py <trips.pkl> <catches.pkl>      needs pandas

Trips and catches: NOAA's public angler interviews (MRIP) 2015-2025, Florida Panhandle counties (12033, 12091, 12113, 12005,
12045, 12131) plus Alabama, imputed trips left out. "Rule" = the months worked out from 2015-2020 alone with the mapping in
docs/FISH-GUIDE.md (a quarter of the best months' rate = 0.4, half = 0.6, 70% = 0.75). The score is the rank value: how often a
trip that caught the fish sat in a better month than a trip that didn't (0.5 = luck). Counted on 2021-2025 trips.
The range is from redrawing whole interview days.
"""
import json
import pathlib
import sys

import numpy as np
import pandas as pd

HERE = pathlib.Path(__file__).resolve().parent
NAMES = {"blackfin_tuna": "BLACKFIN TUNA", "gulf_kingfish": "GULF KINGFISH", "florida_pompano": "FLORIDA POMPANO", "spanish_mackerel": "SPANISH MACKEREL",
         "great_barracuda": "GREAT BARRACUDA", "gray_snapper": "GRAY SNAPPER", "lane_snapper": "LANE SNAPPER", "wahoo": "WAHOO"}
WATER = {"5": "in", "1": "near", "3": "near", "2": "off", "4": "off"}


def auc(v, hit, w):
    """Weighted rank value of month values v for trips that hit."""
    d = pd.DataFrame({"v": v, "h": w * hit, "m": w * ~hit}).groupby("v")[["h", "m"]].sum()
    below = d.m.cumsum() - d.m
    return float((d.h * (below + d.m / 2)).sum() / (d.h.sum() * d.m.sum()))


def main():
    t, c = pd.read_pickle(sys.argv[1]), pd.read_pickle(sys.argv[2])
    t = t[t.m <= 12].drop_duplicates("ID_CODE").copy()
    t["w"], t["late"] = t.AREA_X.map(WATER), t.YEAR.astype(int) > 2020
    plan = {x["fish"]: x for x in json.loads((HERE / "changes.json").read_text())["changes"] if x["set"] == "season.PAN"}
    rng = np.random.default_rng(1)
    for fish, name in NAMES.items():
        if fish not in plan:
            continue
        t["x"] = t.ID_CODE.isin(set(c[c.COMMON == name].ID_CODE))
        share = t[t.x].w.value_counts(normalize=True)
        q = t[t.w.isin(share[share >= .3].index)]
        early, late = q[~q.late], q[q.late]
        r = early.groupby("m").x.mean().reindex(range(1, 13)).fillna(0)
        r = (r / r.nlargest(3).mean()).clip(0, 1)
        rule = np.interp(r, [0, .25, .5, .7, 1], [0, .4, .6, .75, 1])
        old, new = np.array(plan[fish]["old"]), np.array(plan[fish]["new"])
        m, hit = late.m.to_numpy() - 1, late.x.to_numpy()
        one = np.ones(len(late))
        days, inv = np.unique(late.PSU_ID.to_numpy(), return_inverse=True)
        gains = []
        for _ in range(200):
            w = np.bincount(rng.integers(0, len(days), len(days)), minlength=len(days))[inv].astype(float)
            gains.append(auc(new[m], hit, w) - auc(old[m], hit, w))
        lo, hi = np.percentile(gains, [2.5, 97.5])
        hid = lambda s: 100 * float((s[m][hit] < .4).mean())
        print(f"{fish}: old {auc(old[m], hit, one):.2f}, new {auc(new[m], hit, one):.2f}, 2015-2020 rule {auc(rule[m], hit, one):.2f}; gain {auc(new[m], hit, one) - auc(old[m], hit, one):+.2f} "
              f"({lo:+.2f} to {hi:+.2f}); catches in a hidden month {hid(old):.0f}% -> {hid(new):.0f}%; {int(hit.sum())} catches on {late[late.x].PSU_ID.nunique()} days of {len(late)} trips")


if __name__ == "__main__":
    main()
