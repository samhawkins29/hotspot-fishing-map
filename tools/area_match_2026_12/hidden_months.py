#!/usr/bin/env python3
"""Which fish does the app hide in an area in months when anglers do catch them? Same test as tools/sw_bigbend_2026_12/, for every area.

    python3 -I tools/area_match_2026_12/hidden_months.py FOLDER [NE ECF SE KEYS SW BIGBEND PAN]      # needs pandas; under a minute

FOLDER holds trips.csv.gz and catches.csv.gz, the cleaned NOAA dockside interviews 2015-2025 from tools/angler_survey_2026_12/build.py.

The engine hides a fish in any month its season value is under 0.4 (SEASON_GATE) and everywhere it is marked rare. The season tool puts
a month with a quarter of the best months' catch rate at 0.4 TIMES the fish's own best value, so for a fish whose best value is 0.5
("Uncommon here") every month under three quarters of the best was hidden. Here a hidden month should show when
  - its catch rate is a quarter or more of the best months' (each month smoothed with its neighbors), in the water it is caught in most
    or, if that is less than 70% of the catch, across all water with each kind counted by its share of the catch, and
  - it still is with the dock that saw the fish most left out, and in odd and even years apart (at least 15% there), and
  - at least 4 trips in 3 different years caught it that month.
Writes hidden-months.json: every hidden fish and month, with trips, catches, rate and the answer.
"""
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
RULES = os.path.join(HERE, "../../data/hotspot-rules.json")
NAMES = {"dolphinfish": "DOLPHIN", "golden_tilefish": "TILEFISH", "tarpon": "ATLANTIC TARPON", "horse_eye_jack": "HORSE-EYE JACK"}
GATE, QUARTER, HALF_MIN, MIN_TRIPS, MIN_YEARS, MIN_CAUGHT = 0.4, 0.25, 0.15, 4, 3, 25
M = range(1, 13)


def smooth(v):
    return 0.5 * v + 0.25 * np.roll(v, 1) + 0.25 * np.roll(v, -1)


def index(trips, hit):
    """Month's catch rate over the average of the best three months. Waters are mixed by their share of the catch."""
    out, total = np.zeros(12), hit.sum()
    shares = hit.groupby(trips.water).sum() / max(total, 1)
    use = [shares.idxmax()] if shares.max() >= 0.7 else list(shares.index)
    for w in use:
        k = trips.water == w
        n = k.groupby(trips.month).sum().reindex(M, fill_value=0).to_numpy(float)
        h = hit[k].groupby(trips.month[k]).sum().reindex(M, fill_value=0).to_numpy(float)
        p = smooth(np.divide(h, n, out=np.zeros(12), where=n > 0))
        top = np.sort(p)[-3:].mean()
        out += (p / top if top > 0 else p) * (1 if len(use) == 1 else shares[w])
    return out


def main(folder, regions):
    trips = pd.read_csv(os.path.join(folder, "trips.csv.gz"), dtype={"ID_CODE": str, "PSU_ID": str}, low_memory=False)
    catches = pd.read_csv(os.path.join(folder, "catches.csv.gz"), dtype={"ID_CODE": str})
    rules = json.load(open(RULES))
    tiers = rules["regional_species"]["regions"]
    out = {"about": __doc__.split("\n")[0], "fish": {}}
    for reg in regions:
        t = trips[trips.region == reg].reset_index(drop=True)
        for s in rules["species"]:
            i, season, rare = s["id"], s["season"][reg], s["id"] in tiers[reg]["rare"]
            hidden = [m for m in M if rare or season[m - 1] < GATE]
            if not hidden:
                continue
            who = set(catches.ID_CODE[catches.COMMON == NAMES.get(i, i.replace("_", " ").upper())])
            hit = t.ID_CODE.isin(who)
            n = hit.groupby(t.month).sum().reindex(M, fill_value=0)
            years = t[hit].groupby("month").YEAR.nunique().reindex(M, fill_value=0)
            row = {"rare": rare, "season": season, "caught": n.tolist(), "trips": t.groupby("month").size().tolist(), "years": years.tolist(), "hidden": hidden}
            if hit.sum() >= MIN_CAUGHT:
                full = index(t, hit)
                top = t[hit].INTSITE.mode()[0]
                rest = index(t[t.INTSITE != top], hit[t.INTSITE != top])
                halves = [index(t[t.YEAR % 2 == k], hit[t.YEAR % 2 == k]) for k in (0, 1)]
                row["index"] = [round(float(x), 2) for x in full]
                row["index_without_top_dock"] = [round(float(x), 2) for x in rest]
                row["show"] = [m for m in hidden if full[m - 1] >= QUARTER and rest[m - 1] >= QUARTER and min(h[m - 1] for h in halves) >= HALF_MIN
                               and n[m] >= MIN_TRIPS and years[m] >= MIN_YEARS]
            else:
                row["show"] = None      # too few catches to judge
            out["fish"][f"{i}|{reg}"] = row
    json.dump(out, open(os.path.join(HERE, "hidden-months.json"), "w"), indent=0)
    for k, v in out["fish"].items():
        if v["show"]:
            print(k, "rare" if v["rare"] else "", "hidden", v["hidden"], "show", v["show"], "index", v["index"], "caught", v["caught"])
    print("too few to judge:", ", ".join(f"{k} ({sum(v['caught'])})" for k, v in out["fish"].items() if v["show"] is None))
    print("hidden and stays hidden:", ", ".join(k for k, v in out["fish"].items() if v["show"] == []))


main(sys.argv[1], sys.argv[2:] or ["NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN"])
