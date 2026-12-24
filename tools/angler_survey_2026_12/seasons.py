#!/usr/bin/env python3
"""Compares the season values in data/hotspot-rules.json with the angler survey and proposes corrections.

    python3 -I tools/angler_survey_2026_12/seasons.py FOLDER            writes season-changes.json beside this file
    python3 -I tools/angler_survey_2026_12/seasons.py FOLDER --test     corrects from 2015-2019, scores on 2020-2025, writes nothing

FOLDER is the same as for build.py. How a value is worked out (docs/FISH-GUIDE.md, "Seasons from the angler survey"):
  1. For each fish, area and water: the share of trips that caught it, month by month, over the average of its three best months
     (each month smoothed with its neighbors). Counted three ways: out of trips not after a fish with a closed season (red snapper
     season would swamp the rest), out of trips for or catching the same group of fish (so a month when everyone switches to
     another kind of fishing does not look like the fish left), and the first way without the dock that saw the fish most.
  2. That is put on the app's scale: a quarter of the best months = 0.4 (slow), half = 0.6, 70% = 0.76 (hot), times the fish's own best value.
  3. A month is changed only if every way, with its error bars, and both odd and even years land on the same side of
     the app's value. The smallest correction wins, and changes the app would not show (under 0.2 and the same label) are left out.
  4. Raised: waters are weighed by how much of the catch they hold. Lowered: only if no other water shows the fish, and
     never far enough to hide it. No changed month may pass an unchanged one that has the better catches.
  5. Left alone: fish marked "Uncommon here" and fish with a closed season there in recent years (it changes who goes fishing for them).
The app's values are read from season-before.json, a copy from before the first correction, so a second run gives the same answer.
The fish and areas checked by hand are in apply_seasons.py and win over this.
"""
import json
import os
import sys
import warnings
from concurrent.futures import ProcessPoolExecutor

import numpy as np
import pandas as pd

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build as B  # noqa: E402

warnings.filterwarnings("ignore", category=RuntimeWarning)
RULES, BEFORE = os.path.join(B.DATA, "hotspot-rules.json"), os.path.join(B.HERE, "season-before.json")
GATE, UNCOMMON, HOT = 0.4, 0.6, 0.75            # js/hotspot-engine.js: SEASON_GATE, SEASON_SLOW_BELOW, SEASON_HOT
MIN_CAUGHT, MIN_MONTH, MIN_GROUP, MIN_REST = 150, 60, 25, 60
SMALL, BIG = 0.1, 0.2
SKIP = {"swordfish", "sailfish", "blue_marlin", "white_marlin"}   # set from longline and observer records
BOTH, ATL, GULF = {"NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN"}, {"NE", "ECF", "SE", "KEYS"}, {"KEYS", "SW", "BIGBEND", "PAN"}
CLOSED = {**{f: BOTH for f in ("red_snapper", "gag", "black_grouper", "red_grouper", "scamp", "yellowfin_grouper", "goliath_grouper", "greater_amberjack", "gray_triggerfish",
                              "spotted_seatrout", "southern_flounder", "gulf_flounder", "permit")},
          **{f: ATL for f in ("red_hind", "rock_hind", "graysby", "snowy_grouper", "blueline_tilefish", "golden_tilefish", "hogfish", "red_porgy")}}
# NOAA trap crews caught tomtate and vermilion there in summer as usual (dev/reef-survey-check.mjs got worse with lower months).
# Big Bend bonnethead in winter came from one county in one year, Keys red drum from one Flamingo dock.
DISPUTED = {("tomtate", "ECF"), ("vermilion_snapper", "ECF"), ("bonnethead", "BIGBEND"), ("red_drum", "KEYS")}
RAISE_ONLY = {"common_snook"}            # closed part of the year but mostly let go: a high month is real, a low one may be fewer people trying


def smooth(v):
    """Each month with half the weight and its two neighbors a quarter each, so one odd month does not make a spike."""
    out = np.zeros(12)
    weight = np.zeros(12)
    for shift, k in ((0, 0.5), (1, 0.25), (-1, 0.25)):
        r = np.roll(v, shift)
        out += np.where(np.isnan(r), 0, r) * k
        weight += np.where(np.isnan(r), 0, k)
    return np.where(np.isnan(v), np.nan, out / np.where(weight > 0, weight, np.nan))


def index(p):
    """Each month over the average of the three best months, and that average's months."""
    best = np.argsort(np.where(np.isnan(p), -1, p))[-3:]
    top = p[best].mean()
    return p / top if top > 0 else np.full(12, np.nan), top, best


def monthly(t, need):
    """Index by month with a 95% range (trips met at one dock on one day count as one group), and for odd and even years."""
    g = t.groupby(["PSU_ID", "month"]).hit.agg(["sum", "size"]).reset_index()
    n = g.groupby("month")["size"].sum().reindex(range(1, 13), fill_value=0).to_numpy(float)
    hits = g.groupby("month")["sum"].sum().reindex(range(1, 13), fill_value=0).to_numpy(float)
    share = np.where(n < need, np.nan, hits / n)
    off = (g["sum"] - share[g.month - 1] * g["size"]) ** 2
    var = off.groupby(g.month).sum().reindex(range(1, 13), fill_value=0).to_numpy() / n ** 2
    few = (hits + 1) / (n + 2)                                       # floor, so a month with no catch still has a range
    var = np.where(np.isnan(share), np.nan, np.maximum(var, few * (1 - few) / n))
    i, top, best = index(smooth(share))
    var = smooth(var)                                                # a little wide: neighbors are treated as if they moved together
    se = np.sqrt(var + i ** 2 * var[best].sum() / 9) / top if top > 0 else np.full(12, np.nan)
    halves = []
    for k in (0, 1):
        h = t[t.YEAR.astype(int) % 2 == k].groupby("month").hit.agg(["mean", "size"]).reindex(range(1, 13))
        halves.append(index(smooth(h["mean"].where(h["size"] >= 20).to_numpy(float)))[0])
    return {"i": i, "lo": i - 1.96 * se, "hi": i + 1.96 * se, "halves": halves, "share": share, "n": n, "caught": hits}


def to_app(i, peak):
    """Survey index to the app's season scale."""
    return np.clip(0.2 + 0.8 * i, 0, 1) * peak


def label(v):
    """What the app shows: not around, slow month, fair, hot month."""
    return (v >= GATE) + (v >= UNCOMMON) + (v >= HOT)


def correct(app, waters, raise_only):
    """New season values for one fish and area. waters: main one first, each a list of the ways of counting."""
    new, peak = list(app), max(app)
    if peak < UNCOMMON:                       # "Uncommon here": the value says how rare the fish is, not when it is there
        return new
    main, weight = waters[0], [w[0]["caught"].sum() for w in waters]
    rate = main[0]["i"]
    for m in range(12):
        if any(np.isnan(w["lo"][m]) for w in main):
            continue
        halves = [to_app(h[m], peak) for w in main for h in w["halves"] if not np.isnan(h[m])]
        level = [[to_app(w["i"][m], peak) for w in ways if not np.isnan(w["i"][m])] for ways in waters]
        both = [(min(v), k) for v, k in zip(level, weight) if v]
        up = min(min(level[0]), sum(v * k for v, k in both) / sum(k for _, k in both))
        if up > app[m] and all(to_app(w["lo"][m], peak) > app[m] for w in main) and all(h > app[m] for h in halves):
            v = up
        elif not raise_only and all(to_app(w["hi"][m], peak) < app[m] for ways in waters for w in ways if not np.isnan(w["hi"][m])) and all(h < app[m] for h in halves):
            v = max(max(x) for x in level if x)
            if app[m] >= GATE:
                v = max(v, GATE)
        else:
            continue
        new[m] = float(v)
    for _ in range(2):                        # keep the order of the months; twice, because dropping one change can uncover another
        kept = [k for k in range(12) if new[k] == app[k] and not np.isnan(rate[k])]
        for m in range(12):
            if new[m] < app[m]:
                new[m] = min(app[m], max([new[m], *(app[k] for k in kept if rate[k] <= rate[m])]))
            elif new[m] > app[m]:
                new[m] = max(app[m], min([new[m], *(app[k] for k in kept if rate[k] >= rate[m])]))
            v = round(round(new[m] / 0.05) * 0.05, 2)
            moved = abs(v - app[m]) + 1e-9
            new[m] = v if moved >= BIG or (moved >= SMALL and label(v) != label(app[m])) else app[m]
    return new


def survey(folder):
    trips, catch, _ = B.parties(folder)
    return trips, {k: set(g) for k, g in catch.groupby("COMMON").ID_CODE}


def compare_area(job):
    """Every fish with enough catches in one area: the app's values, the corrected ones and the survey behind them."""
    region, trips, caught, species = job
    out, name, group = [], {}, {}
    for s in species:
        name[s["id"]] = B.NAMES.get(s["id"], s["id"].replace("_", " ").upper())
        group.setdefault(s["group"], []).append(name[s["id"]])
    ingroup = {g: trips.ID_CODE.isin(set().union(*(caught.get(n, set()) for n in ns))) | trips.PRIM1_COMMON.isin(ns) for g, ns in group.items()}
    closed = [name[f] for f in CLOSED if region in CLOSED[f] and f in name]
    shut = trips.PRIM1_COMMON.isin(closed) | trips.PRIM2_COMMON.isin(closed)

    def after(fish):
        return (trips.PRIM1_COMMON == fish) | (trips.PRIM2_COMMON == fish)

    for s in species:
        app = s["season"].get(region)
        if s["id"] in SKIP or (s["id"], region) in DISPUTED or region in CLOSED.get(s["id"], ()) or not app or max(app) <= 0:
            continue
        t = trips.assign(hit=trips.ID_CODE.isin(caught.get(name[s["id"]], set())), same=ingroup[s["group"]], shut=shut & ~after(name[s["id"]]))
        waters = []
        for water, n in t.groupby("water").hit.sum().sort_values(ascending=False).items():
            w = t[t.water == water]
            if n < MIN_CAUGHT or (w.month.value_counts().reindex(range(1, 13), fill_value=0) < MIN_MONTH).sum() > 2:
                continue
            ways = [monthly(w[~w.shut], MIN_MONTH), monthly(w[w.same & ~w.shut], MIN_GROUP)]
            rest = w[~w.shut & (w.INTSITE != w[w.hit].INTSITE.mode()[0])]
            if rest.hit.sum() >= MIN_REST:
                ways.append(monthly(rest, MIN_MONTH))
            waters.append((water, ways))
        if waters:
            out.append((s["id"], region, app, correct(app, [w for _, w in waters], s["id"] in RAISE_ONLY), waters))
    return out


def compare(trips, caught, species):
    jobs = []
    for region, t in trips.groupby("region"):
        here = set(t.ID_CODE)
        jobs.append((region, t.reset_index(drop=True), {k: g & here for k, g in caught.items()}, species))
    with ProcessPoolExecutor() as pool:
        return [row for rows in pool.map(compare_area, jobs) for row in rows]


def main():
    with open(RULES, encoding="utf-8") as h:
        species = json.load(h)["species"]
    with open(BEFORE, encoding="utf-8") as h:
        before = json.load(h)
    species = [{**s, "season": before[s["id"]]} for s in species if s["id"] in before]
    trips, caught = survey(sys.argv[1])
    if "--test" in sys.argv:
        year = trips.YEAR.astype(int)
        later = {(f, r): w for f, r, _, _, w in compare(trips[year >= 2020], caught, species)}
        miss, ranks = {"raised": [], "lowered": []}, []
        for f, r, app, new, _ in compare(trips[year < 2020], caught, species):
            if new == app or (f, r) not in later:
                continue
            seen = later[f, r][0][1][0]["share"]                # plain shares: no smoothing, no app scale
            ok = [m for m in range(12) if not np.isnan(seen[m])]
            top = np.sort(seen[ok])[-3:].mean()
            for m in ok:
                if new[m] != app[m]:
                    miss["raised" if new[m] > app[m] else "lowered"].append(abs(new[m] / max(app) - seen[m] / top) < abs(app[m] / max(app) - seen[m] / top))
            ranks.append([pd.Series([v[m] for m in ok]).corr(pd.Series(seen[ok]), method="spearman") if len({v[m] for m in ok}) > 1 else 0 for v in (app, new)])
        k = pd.DataFrame(ranks, columns=["before", "after"])
        print(f"{len(k)} fish and areas corrected from 2015-2019 catches, checked on plain 2020-2025 shares. How well the months are ranked: {k.before.mean():.2f} before, {k.after.mean():.2f} after "
              f"(better in {(k.after > k.before + 0.02).sum()}, worse in {(k.after < k.before - 0.02).sum()}). Closer: " + ", ".join(f"{100 * np.mean(v):.0f}% of {len(v)} {n} months" for n, v in miss.items()))
        return
    out, rows = {}, compare(trips, caught, species)
    for f, r, app, new, waters in rows:
        water, (a, *_) = waters[0]
        if new != app:
            out.setdefault(f, {})[r] = {"was": app, "survey": new, "water": water, "caught": int(a["caught"].sum()), "pct": [None if np.isnan(x) else round(100 * x, 1) for x in a["share"]],
                                        "trips": [int(x) for x in a["n"]]}
    print(len(rows), "fish and areas compared,", sum(map(len, out.values())), "with a correction")
    with open(os.path.join(B.HERE, "season-changes.json"), "w", encoding="utf-8") as h:
        h.write("{\n" + ",\n".join(f'"{f}": {{\n' + ",\n".join(f' "{r}": ' + json.dumps(x, separators=(",", ":")) for r, x in sorted(v.items())) + "\n}" for f, v in sorted(out.items())) + "\n}\n")


if __name__ == "__main__":
    main()
