#!/usr/bin/env python3
"""Do the seasons and depths in the app rank observed sets that had the fish above sets that didn't? Old rules against new.

    git show <commit>:data/hotspot-rules.json > old.json
    python3 -I tools/billfish_2026_12/rank_test.py raw old.json data/hotspot-rules.json

0.5 is a coin flip, 1 is perfect. Only the season and depth parts of the score are tested. The new values were picked with these
same sets in view, so this shows they fit, not that they predict: README.md.
"""
import importlib.util
import json
import pathlib
import sys

import numpy as np
from scipy.stats import rankdata

spec = importlib.util.spec_from_file_location("build", pathlib.Path(__file__).with_name("build.py"))
build = importlib.util.module_from_spec(spec)
spec.loader.exec_module(build)


def fit(sp, area, month, ft):
    d = sp["depth_ft"]
    depth = float(np.interp(ft, [d["min"], d["opt_min"], d["opt_max"], d["max"]], [0, 1, 1, 0]))
    w = sp["weights"]
    share = (w["depth"]) / sum(w.values())
    return sp["season"][area][month - 1] * (0.05 + 0.95 * depth) ** share


def rank(score, hit):
    a, b = hit.sum(), (~hit).sum()
    return (rankdata(score)[hit].sum() - a * (a + 1) / 2) / (a * b)


def main(raw, *files):
    s = build.sets(raw)
    s = s[s.area.notna() & s.ft.notna()]
    rules = [{x["id"]: x for x in json.load(open(f, encoding="utf-8"))["species"]} for f in files]
    parts = {"all years": s, "1992-98": s[s.day.dt.year <= 1998], "1999-2005": s[s.day.dt.year > 1998]}
    print("fish, years".ljust(28), *("old", "new"))
    for fish in build.FISH:
        for name, d in parts.items():
            hit = d[fish].to_numpy(bool)
            r = [rank(np.array([fit(x[fish], a, m, ft) for a, m, ft in zip(d.area, d.month, d.ft)]), hit) for x in rules]
            print(f"{fish}, {name}".ljust(28), *(f"{v:.2f}" for v in r), f"({hit.sum()} of {len(hit)} sets)")


if __name__ == "__main__":
    main(*sys.argv[1:])
