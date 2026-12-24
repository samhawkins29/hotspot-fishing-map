#!/usr/bin/env python3
"""How often boats that went for a fish caught one, by area and time of year: data/angler-odds.json.

    python3 -I tools/angler_odds_2026_12/build.py FOLDER            # needs pandas; a few seconds
    python3 -I tools/angler_odds_2026_12/build.py FOLDER --test     # do 2015-2019 numbers hold up in 2020-2025?

FOLDER holds trips.csv.gz and catches.csv.gz: NOAA's dockside angler interviews (MRIP) for Florida, 2015-2025, cleaned by
tools/angler_survey_2026_12/build.py (project files angler-survey-2026-12-24/).

A trip counts for a fish when the angler named that fish as one of the two they were after. It is a hit when the trip caught
one, kept or let go. Boats only, no headboats. Each month's number pools it with the month before and after, and needs 30 trips
met on 15 different dock-days. Fish people name loosely ("flounder", "tuna") are only counted when they named the species.
Shares of interviews, not NOAA's weighted estimates.
"""
import json
import pathlib
import sys

import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[2]
NAMES = {"dolphinfish": "DOLPHIN", "golden_tilefish": "TILEFISH", "tarpon": "ATLANTIC TARPON", "horse_eye_jack": "HORSE-EYE JACK"}
MIN_TRIPS, MIN_DAYS, SHORE = 30, 15, 3


def targeted(folder):
    """One row per boat trip and fish it was after, with hit = caught one."""
    t = pd.read_csv(folder / "trips.csv.gz", low_memory=False)
    c = pd.read_csv(folder / "catches.csv.gz", low_memory=False)
    t, caught = t[t.MODE_FX != SHORE], c.groupby("COMMON").ID_CODE.apply(set).to_dict()
    ids = [s["id"] for s in json.loads((ROOT / "data/hotspot-rules.json").read_text(encoding="utf-8"))["species"]]
    out = []
    for f in ids:
        name = NAMES.get(f, f.replace("_", " ").upper())
        x = t[(t.PRIM1_COMMON == name) | (t.PRIM2_COMMON == name)]
        out.append(x.assign(fish=f, hit=x.ID_CODE.isin(caught.get(name, set()))))
    return pd.concat(out)


def rates(d):
    """{(region, fish): {month: (share, trips)}}"""
    out = {}
    for m in range(1, 13):
        w = d[((d.month - m + 1) % 12) <= 2]
        g = w.groupby(["region", "fish"]).agg(p=("hit", "mean"), n=("hit", "size"), days=("PSU_ID", "nunique"))
        for key, r in g[(g.n >= MIN_TRIPS) & (g.days >= MIN_DAYS)].iterrows():
            out.setdefault(key, {})[m] = (r.p, int(r.n))
    return out


def test(d):
    a, b = rates(d[d.YEAR <= 2019]), rates(d[d.YEAR >= 2020])
    both = pd.DataFrame([(r, f, m, a[r, f][m][0], b[r, f][m][0]) for r, f in a if (r, f) in b for m in a[r, f] if m in b[r, f]],
                        columns=["region", "fish", "month", "before", "after"])
    rho = [g.before.corr(g.after, method="spearman") for _, g in both.groupby(["region", "month"]) if len(g) >= 4]
    print(f"{len(both)} fish, area and month numbers in both halves, {both.fish.nunique()} fish")
    print(f"order of the fish, 2015-2019 against 2020-2025: rank match {pd.Series(rho).median():.2f} (median of {len(rho)} area-months)")
    print(f"typical change: {100 * (both.before - both.after).abs().median():.0f} points")


def main():
    d = targeted(pathlib.Path(sys.argv[1]))
    if "--test" in sys.argv:
        return test(d)
    regions = {}
    for (r, f), by in sorted(rates(d).items()):
        regions.setdefault(r, {})[f] = {"pct": [round(100 * by[m][0]) if m in by else None for m in range(1, 13)], "trips": [by[m][1] if m in by else 0 for m in range(1, 13)]}
    rows = ",\n".join(f'"{r}": {{\n' + ",\n".join(f'"{f}": {json.dumps(v, separators=(",", ":"))}' for f, v in x.items()) + "}" for r, x in regions.items())
    (ROOT / "data/angler-odds.json").write_text('{"about": "Share of boat trips after each fish that caught one, January to December, each pooled with the months beside it. NOAA MRIP dockside interviews, Florida, 2015-2025. Built by tools/angler_odds_2026_12/build.py.",\n'
                                                f'"years": [{d.YEAR.min()}, {d.YEAR.max()}],\n"regions": {{\n{rows}\n}}}}\n', encoding="utf-8")
    print(len(d), "trips,", {r: len(x) for r, x in regions.items()})


if __name__ == "__main__":
    main()
