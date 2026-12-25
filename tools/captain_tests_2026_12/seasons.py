#!/usr/bin/env python3
"""New best months for the fish where captains beat the app (Samuel's pick, 2026-12-25). Writes season-changes.json beside this file.

    python3 -I tools/captain_tests_2026_12/seasons.py CACHE       # CACHE as for run.py; under a minute
    python3 -I tools/angler_survey_2026_12/apply_seasons.py       # puts them in data/, on top of the angler survey's own corrections

How a month gets its value:
  1. The share of boats that caught the fish, by month, 2005-2025, each month smoothed with its neighbors, over the three best months.
  2. Put on the app's scale as in tools/angler_survey_2026_12/seasons.py: a quarter of the best = 0.4, half = 0.6, 70% = 0.76, times the
     fish's own best value there, so no fish gets better or worse than before against other fish in its best months.
  3. Changed only if 2005-2014 and 2015-2025 both land on the same side of the app's value, and the change is 0.1 or more.
  4. Where enough boats said they were after the fish, they are worked out the same way, and the value nearer the app's is used:
     closed seasons and habits change how many people try.
  5. Never lowered under 0.5: slow, not gone.
  6. LEVEL: months that share one value, their average. NOAA trap crews off northeast Florida, April to September, caught sea bass as well in late
     summer as in spring, and triggerfish best in April and May, so the boats' ups and downs inside those months are not used. No traps are set in winter.
  7. BY_HAND: tripletail in March and April. In 1990-2004, years not used above, spring was the best time (3.8% and 5.1% of ocean boats), so
     March gets January's value and April stays out of the slow months. April has been poor since 2015 (0.3%), so it goes no higher.
Also prints a test: months worked out from one set of years, scored on the other.
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import run as R  # noqa: E402

WHERE = [("tripletail", "ECF", ["near+off"]), ("black_sea_bass", "NE", ["off"]), ("gray_triggerfish", "NE", ["off"]), ("blackfin_tuna", "KEYS", ["off"]),
         ("gag", "SW", ["near", "off"]), ("little_tunny", "SE", ["near+off"]), ("common_snook", "SW", ["inland"]), ("red_drum", "SW", ["inland"])]
LEVEL = {"black_sea_bass": range(4, 11), "gray_triggerfish": range(4, 9)}
BY_HAND = {"tripletail": {3: 0.7, 4: 0.6}}
ALL, EARLY, LATE = (2005, 2025), (2005, 2014), (2015, 2025)
SMALL, FLOOR, MIN_AIMED = 0.1, 0.5, 60


def shares(sp, reg, water, years, aimed=False):
    q = R.T[(R.T.region == reg) & R.T.water.isin(water.split("+")) & R.T.year.between(*years)]
    q = R.aimed(q, sp) if aimed else q
    hit = q.ID_CODE.isin(R.BY.get(R.name(sp), set()))
    g = hit.groupby(q.month.astype(int)).agg(["sum", "size"]).reindex(range(1, 13), fill_value=0)
    return g["sum"].to_numpy(float), g["size"].to_numpy(float)


def scale(h, n, peak):
    p = h / np.maximum(n, 1)
    s = p / 2 + np.roll(p, 1) / 4 + np.roll(p, -1) / 4
    return np.interp(s / np.sort(s)[-3:].mean(), [0, .25, .5, .7, 1], [.1, .4, .6, .76, 1]) * peak


def value(sp, reg, waters, years, peak):
    """Every boat, averaged over the waters, and the boats after the fish (None if too few)."""
    a = np.mean([scale(*shares(sp, reg, w, years), peak) for w in waters], axis=0)
    x = np.sum([shares(sp, reg, w, years, True) for w in waters], axis=0)
    return a, scale(*x, peak) if x[1].min() >= MIN_AIMED else None


def correct(now, sp, reg, waters, years, halves):
    peak = now.max()
    a, b = value(sp, reg, waters, years, peak)
    sides = [np.sign(np.round(v - now, 3)) for y in halves for v in value(sp, reg, waters, y, peak)[:1]] + [np.sign(np.round(v - now, 3)) for v in (a, b) if v is not None]
    new = now.copy()
    for m in range(12):
        s = {x[m] for x in sides}
        if len(s) == 1 and s != {0.0}:
            v = a[m] if b is None or abs(a[m] - now[m]) < abs(b[m] - now[m]) else b[m]
            v = round(round(max(v, min(FLOOR, now[m])) * 20) / 20, 2)
            if abs(v - now[m]) >= SMALL - 1e-9:
                new[m] = v
    at = [m - 1 for m in LEVEL.get(sp, [])]
    if at:
        new[at] = round(round(new[at].mean() * 20) / 20, 2)
    return new


def score(season, h, n):
    """Average catch share in the season's four best months. Months that tie share the last places."""
    p = h / np.maximum(n, 1)
    left, w = 4, np.zeros(12)
    for v in sorted(set(season), reverse=True):
        at = season == v
        w[at] = min(1, left / at.sum())
        left -= min(left, at.sum())
    return 100 * (w @ p) / w.sum()


def main():
    old = {}
    path = os.path.join(R.HERE, "season-changes.json")
    if os.path.exists(path):                                                 # a second run starts from the same values
        with open(path, encoding="utf-8") as f:
            old = json.load(f)
    out = {}
    for sp, reg, waters in WHERE:
        now = np.array(old.get(sp, {}).get(reg, {}).get("was") or R.SPEC[sp]["season"][reg], float)
        new = correct(now, sp, reg, waters, ALL, (EARLY, LATE))
        for m, v in BY_HAND.get(sp, {}).items():
            new[m - 1] = v
        h, n = np.sum([shares(sp, reg, w, ALL) for w in waters], axis=0)
        out.setdefault(sp, {})[reg] = {"was": now.tolist(), "now": new.tolist(), "water": "/".join(waters), "caught": int(h.sum()), "pct": [round(float(x), 1) for x in 100 * h / n]}
        print(sp, reg, "\n  was", now, "\n  now", new)
        for fit, test in ((EARLY, LATE), (LATE, EARLY)):
            c = correct(now, sp, reg, waters, fit, (fit,))
            x = np.sum([shares(sp, reg, w, test) for w in waters], axis=0)
            print(f"  months from {fit[0]}-{fit[1]}, boats that caught one in the four best months of {test[0]}-{test[1]}: app {score(now, *x):.1f}%, corrected {score(c, *x):.1f}%")
    with open(path, "w", encoding="utf-8") as f:
        f.write("{\n" + ",\n".join(f'"{k}": {json.dumps(v)}' for k, v in out.items()) + "\n}\n")


if __name__ == "__main__":
    main()
