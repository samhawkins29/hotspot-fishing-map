#!/usr/bin/env python3
"""Months the Panhandle map hid, tested on 21 years of NOAA dock interviews (2005-2025, Florida Panhandle, 43,928 trips).

  python3 -I tools/panhandle_gaps_2026_12/month_test.py <folder with trips.pkl and catch.pkl>      needs pandas

Index: catches in a month against what the same kinds of trips (shore, charter, private boat, party boat; bay, near, far) catch over the year, so a
month with few charters is not read as a month with few fish. 1 = the best three months. Nothing is smoothed: smoothing lets a strong
May spill into April. A month shows on the map from 0.4, which stands for a quarter of the best months (docs/FISH-GUIDE.md).
Rank value: how often a trip that caught the fish sat in a better month than a like trip that didn't (0.5 = luck).
"""
import json
import pathlib
import sys

import numpy as np
import pandas as pd

HERE = pathlib.Path(__file__).resolve().parent
ASKED = [("GRAY SNAPPER", 1), ("LANE SNAPPER", 12), ("LADYFISH", 4), ("BLUE RUNNER", 11), ("CREVALLE JACK", 12), ("GAFFTOPSAIL CATFISH", 12)]


def index(q):
    like = q.groupby("s").x.transform("mean")
    g = pd.DataFrame({"m": q.m, "got": q.x, "like": like}).groupby("m").sum().reindex(range(1, 13)).fillna(0)
    v = (g.got / g.like.replace(0, np.nan)).fillna(0)
    return v / v.nlargest(3).mean()


def rank(q, v):
    total = weight = 0
    for _, g in q.groupby("s"):
        hit = g.x.to_numpy()
        if not 5 <= hit.sum() < len(hit):
            continue
        d = pd.DataFrame({"v": v[g.m.to_numpy() - 1], "h": hit * 1., "o": ~hit * 1.}).groupby("v").sum()
        below = d.o.cumsum() - d.o
        total += float((d.h * (below + d.o / 2)).sum() / d.o.sum())
        weight += hit.sum()
    return total / weight


def main():
    src = pathlib.Path(sys.argv[1])
    t, c = pd.read_pickle(src / "trips.pkl"), pd.read_pickle(src / "catch.pkl")
    t = t[t.region == "PAN"].drop_duplicates("ID_CODE").copy()
    t["m"], t["y"], t["s"] = t.month.astype(int), t.year.astype(int), t.MODE_FX.astype(str) + t.water.astype(str)
    for fish, m in ASKED:
        t["x"] = t.ID_CODE.isin(set(c[c.COMMON == fish].ID_CODE))
        k = t[t.x & (t.m == m)]
        print(f"{fish} month {m}: {index(t)[m]:.2f} of its best months, {len(k)} trips on {k.PSU_ID.nunique()} days in {k.y.nunique()} of 21 years")
    t["x"] = t.ID_CODE.isin(set(c[c.COMMON == "PIGFISH"].ID_CODE))
    early, late = t[t.y <= 2014], t[t.y > 2014]
    plan = [x for x in json.loads((HERE / "changes.json").read_text())["changes"] if x["fish"] == "pigfish"][0]
    rule = np.interp(index(early).clip(0, 1), [0, .25, .5, .7, 1], [0, .4, .6, .75, 1])
    old, new = np.array(plan["old"]), np.array(plan["new"])
    rng = np.random.default_rng(1)
    days, inv = np.unique(late.PSU_ID, return_inverse=True)
    gain = []
    for _ in range(100):
        r = late.loc[late.index.repeat(np.bincount(rng.integers(0, len(days), len(days)), minlength=len(days))[inv])]
        gain.append(rank(r, rule) - rank(r, old))
    lo, hi = np.percentile(gain, [2.5, 97.5])
    print("PIGFISH index", [round(float(x), 2) for x in index(t)])
    print(f"PIGFISH on 2015-2025: old {rank(late, old):.2f}, months picked from 2005-2014 alone {rank(late, rule):.2f} (gain {lo:+.2f} to {hi:+.2f}), months in the app {rank(late, new):.2f}; {int(late.x.sum())} catches on {late[late.x].PSU_ID.nunique()} days")


if __name__ == "__main__":
    main()
