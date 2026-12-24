#!/usr/bin/env python3
"""Compares the season values in data/hotspot-rules.json with the angler survey and proposes corrections.

    python3 -I tools/angler_survey_2026_12/seasons.py FOLDER            writes season-changes.json beside this file
    python3 -I tools/angler_survey_2026_12/seasons.py FOLDER --test     corrects from 2015-2019, scores on 2020-2025, writes nothing

FOLDER is the same as for build.py. How a value is worked out (docs/FISH-GUIDE.md, "Seasons from the angler survey"):
  1. For each fish, area and water: the share of trips that caught it, month by month, over the average of its three best months
     (each month smoothed with its neighbors).
     Counted two ways: out of all trips, and out of trips for or catching the same group of fish (so a month when
     everyone switches to another kind of fishing does not look like the fish left).
  2. That is put on the app's scale: a quarter of the best months = 0.4 (slow), half = 0.6, 70% = 0.76 (hot), times the fish's own best value.
  3. A month is changed only if both ways, with their error bars, and both odd and even years land on the same side of
     the app's value. It moves to the nearer of the two ways, so the smaller correction wins.
     Changes that the app would not show (under 0.2 and the same label) are left out.
  4. A month is lowered only if no other water shows the fish, and never far enough to hide the fish. Fish marked "Uncommon here" are left alone,
     and so are fish with a closed season there in recent years: it changes who goes fishing for them.
The 18 fish and areas Samuel approved by hand on 2026-12-24 are in apply_seasons.py and win over this.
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
RULES = os.path.join(B.DATA, "hotspot-rules.json")
GATE, UNCOMMON, HOT = 0.4, 0.6, 0.75            # js/hotspot-engine.js: SEASON_GATE, SEASON_SLOW_BELOW, SEASON_HOT
MIN_CAUGHT, MIN_MONTH, MIN_GROUP = 150, 60, 25
SMALL, BIG = 0.1, 0.2
SKIP = {"swordfish", "sailfish", "blue_marlin", "white_marlin"}   # set from longline and observer records
BOTH, ATL, GULF = {"NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN"}, {"NE", "ECF", "SE", "KEYS"}, {"KEYS", "SW", "BIGBEND", "PAN"}
CLOSED = {**{f: BOTH for f in ("red_snapper", "gag", "black_grouper", "red_grouper", "scamp", "yellowfin_grouper", "goliath_grouper", "greater_amberjack", "gray_triggerfish",
                              "spotted_seatrout", "southern_flounder", "gulf_flounder", "permit")},
          **{f: ATL for f in ("red_hind", "rock_hind", "graysby", "snowy_grouper", "blueline_tilefish", "golden_tilefish", "hogfish", "red_porgy")}}
DISPUTED = {("tomtate", "ECF"), ("vermilion_snapper", "ECF")}   # NOAA trap crews caught them in summer as usual: with the lower months, dev/reef-survey-check.mjs got worse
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
    """New season values for one fish and area, and why each moved. waters: main one first, each (all trips, same-group trips)."""
    new, peak = list(app), max(app)
    if peak < UNCOMMON:                       # "Uncommon here": the value says how rare the fish is, not when it is there
        return new
    for m in range(12):
        ways = waters[0]
        if any(np.isnan(w["i"][m]) or np.isnan(w["lo"][m]) for w in ways):
            continue
        est = [float(to_app(w["i"][m], peak)) for w in ways]
        if all(to_app(w["lo"][m], peak) > app[m] for w in ways) and all(np.isnan(h[m]) or to_app(h[m], peak) > app[m] for w in ways for h in w["halves"]):
            v = min(est)
        elif all(to_app(w["hi"][m], peak) < app[m] for wat in waters for w in wat if not np.isnan(w["hi"][m])) and not raise_only \
                and all(np.isnan(h[m]) or to_app(h[m], peak) < app[m] for w in ways for h in w["halves"]):
            v = max([*est, *(float(to_app(w["i"][m], peak)) for wat in waters[1:] for w in wat if not np.isnan(w["i"][m]))])
            if app[m] >= GATE:
                v = max(v, GATE)
        else:
            continue
        v = round(round(v / 0.05) * 0.05, 2)
        moved = abs(v - app[m]) + 1e-9
        if moved >= BIG or (moved >= SMALL and label(v) != label(app[m])):
            new[m] = v
    return new


def survey(folder):
    trips = B.load(folder, "trip", ["ID_CODE", "PSU_ID", "YEAR", "ST", "CNTY", "MODE_FX", "AREA_X", "MONTH", "PRIM1_COMMON", "PRIM2_COMMON"])
    trips = trips.assign(month=pd.to_numeric(trips.MONTH), region=pd.to_numeric(trips.CNTY).map(B.COUNTY), water=trips.AREA_X.map(B.WATER))
    trips = trips[(trips.month <= 12) & trips.region.notna() & trips.water.notna() & (trips.ID_CODE.str[5:9] == trips.YEAR)].drop_duplicates("ID_CODE")
    trips = trips[(trips.water == "inland") | (trips.MODE_FX != "3")].reset_index(drop=True)
    catch = B.load(folder, "catch", ["ID_CODE", "ST", "COMMON", "CLAIM_UNADJ", "HARVEST_UNADJ", "RELEASE_UNADJ"])
    catch = catch[catch[["CLAIM_UNADJ", "HARVEST_UNADJ", "RELEASE_UNADJ"]].apply(pd.to_numeric, errors="coerce").sum(axis=1) > 0]
    return trips, {k: set(g) for k, g in catch.groupby("COMMON").ID_CODE}


def compare_area(job):
    """Every fish with enough catches in one area: the app's values, the corrected ones and the survey behind them."""
    region, trips, caught, species = job
    out, name, group = [], {}, {}
    for s in species:
        name[s["id"]] = B.NAMES.get(s["id"], s["id"].replace("_", " ").upper())
        group.setdefault(s["group"], []).append(name[s["id"]])
    ingroup = {g: trips.ID_CODE.isin(set().union(*(caught.get(n, set()) for n in ns))) | trips.PRIM1_COMMON.isin(ns) for g, ns in group.items()}
    for s in species:
        app = s["season"].get(region)
        if s["id"] in SKIP or (s["id"], region) in DISPUTED or region in CLOSED.get(s["id"], ()) or not app or max(app) <= 0:
            continue
        t = trips.assign(hit=trips.ID_CODE.isin(caught.get(name[s["id"]], set())), same=ingroup[s["group"]])
        waters = []
        for water, n in t.groupby("water").hit.sum().sort_values(ascending=False).items():
            w = t[t.water == water]
            if n < MIN_CAUGHT or (w.month.value_counts().reindex(range(1, 13), fill_value=0) < MIN_MONTH).sum() > 2:
                continue
            waters.append((water, (monthly(w, MIN_MONTH), monthly(w[w.same], MIN_GROUP))))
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
    trips, caught = survey(sys.argv[1])
    if "--test" in sys.argv:
        year = trips.YEAR.astype(int)
        later = {(f, r): w for f, r, _, _, w in compare(trips[year >= 2020], caught, species)}
        rows, ranks = [], []
        for f, r, app, new, _ in compare(trips[year < 2020], caught, species):
            if new == app or (f, r) not in later:
                continue
            seen, peak = later[f, r][0][1][0]["i"], max(app)
            ok = [m for m in range(12) if not np.isnan(seen[m])]
            rows += [[abs(v[m] - float(to_app(seen[m], peak))) for v in (app, new)] for m in ok if new[m] != app[m]]
            ranks.append([pd.Series([v[m] for m in ok]).corr(pd.Series(seen[ok]), method="spearman") if len({v[m] for m in ok}) > 1 else 0 for v in (app, new)])
        d, k = pd.DataFrame(rows, columns=["before", "after"]), pd.DataFrame(ranks, columns=["before", "after"])
        print(f"{len(d)} months of {len(k)} fish and areas changed from 2015-2019 catches. On 2020-2025 catches: closer in {100 * (d.after < d.before).mean():.0f}% of the months, "
              f"average miss {d.before.mean():.2f} before and {d.after.mean():.2f} after; month ranking match {k.before.mean():.2f} before and {k.after.mean():.2f} after "
              f"(better in {(k.after > k.before + 0.02).sum()}, worse in {(k.after < k.before - 0.02).sum()})")
        return
    out, rows = {}, compare(trips, caught, species)
    for f, r, app, new, waters in rows:
        water, (a, _) = waters[0]
        if new != app:
            out.setdefault(f, {})[r] = {"was": app, "survey": new, "water": water, "caught": int(a["caught"].sum()), "pct": [None if np.isnan(x) else round(100 * x, 1) for x in a["share"]],
                                        "trips": [int(x) for x in a["n"]]}
    print(len(rows), "fish and areas compared,", sum(map(len, out.values())), "with a correction")
    with open(os.path.join(B.HERE, "season-changes.json"), "w", encoding="utf-8") as h:
        h.write("{\n" + ",\n".join(f'"{f}": {{\n' + ",\n".join(f' "{r}": ' + json.dumps(x, separators=(",", ":")) for r, x in sorted(v.items())) + "\n}" for f, v in sorted(out.items())) + "\n}\n")


if __name__ == "__main__":
    main()
