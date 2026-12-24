#!/usr/bin/env python3
"""How often boats that went for a fish caught one, by area and time of year: data/angler-odds.json.

    python3 -I tools/angler_odds_2026_12/build.py FOLDER            # needs pandas; about 20 seconds
    python3 -I tools/angler_odds_2026_12/build.py FOLDER --test     # do 2015-2019 numbers hold up in 2020-2025?

FOLDER holds the unpacked files ps_2015_2019_csv.zip and ps_2020_csv.zip to ps_2025_csv.zip of NOAA's dockside angler
interviews (MRIP) from https://apps-st.fisheries.noaa.gov/st1/recreational/MRIP_Survey_Data/CSV/

One row per boat party, not per angler: NOAA books the fish a group keeps on one member's interview (LEADER ties the group
together), so counting anglers makes the others look like they caught nothing. A party counts for a fish when any of them
named it as one of the two they were after. It is a hit when any of them caught one, kept or let go. Boats only, no headboats.
Each month's number pools it with the month before and after, and needs 30 parties met on 15 different dock-days. Fish people
name loosely ("flounder", "tuna") are only counted when they named the species. Shares of interviews, not NOAA's weighted
estimates. Rows NOAA filled in from other years are dropped.
"""
import json
import pathlib
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[2]
NAMES = {"dolphinfish": "DOLPHIN", "golden_tilefish": "TILEFISH", "tarpon": "ATLANTIC TARPON", "horse_eye_jack": "HORSE-EYE JACK"}
COUNTIES = {"NE": (89, 31, 109, 35), "ECF": (127, 9, 61, 111), "SE": (85, 99, 11, 86, 25), "KEYS": (87,), "SW": (21, 71, 15, 115, 81, 57, 103),
            "BIGBEND": (101, 53, 17, 75, 29, 123, 65, 129, 37), "PAN": (45, 5, 131, 91, 113, 33)}
REGION = {c: r for r, cs in COUNTIES.items() for c in cs}
MIN_TRIPS, MIN_DAYS, SHORE = 30, 15, 3
TRIP = ["ID_CODE", "LEADER", "PSU_ID", "YEAR", "ST", "CNTY", "MODE_FX", "MONTH", "PRIM1_COMMON", "PRIM2_COMMON"]
CATCH = ["ID_CODE", "ST", "COMMON", "CLAIM_UNADJ", "HARVEST_UNADJ", "RELEASE_UNADJ"]


def read(job):
    path, cols = job
    d = pd.read_csv(path, dtype=str, encoding="latin-1", usecols=lambda c: c.upper() in cols)
    d.columns = [c.upper() for c in d.columns]
    return d[pd.to_numeric(d.ST) == 12]


def load(folder, kind, cols):
    files = sorted(f for f in folder.rglob("*.csv") if re.match(kind + "_", f.name, re.I))
    with ProcessPoolExecutor(3) as pool:
        return pd.concat(pool.map(read, [(f, cols) for f in files]))


def parties(folder):
    """Boat interviews, with the party each belongs to, and the fish each party caught."""
    t = load(folder, "trip", TRIP).drop_duplicates("ID_CODE")
    t = t.assign(month=pd.to_numeric(t.MONTH), YEAR=pd.to_numeric(t.YEAR), region=pd.to_numeric(t.CNTY).map(REGION), party=t.LEADER.fillna(t.ID_CODE))
    t = t[(t.month <= 12) & t.region.notna() & (pd.to_numeric(t.MODE_FX) != SHORE) & (t.ID_CODE.str[5:9] == t.YEAR.astype(str))]
    c = load(folder, "catch", CATCH)
    c = c[c[["CLAIM_UNADJ", "HARVEST_UNADJ", "RELEASE_UNADJ"]].apply(pd.to_numeric, errors="coerce").sum(axis=1) > 0]
    return t, c.merge(t[["ID_CODE", "party"]], on="ID_CODE").groupby("COMMON").party.apply(set).to_dict()


def targeted(folder):
    """One row per boat party and fish it was after, with hit = caught one."""
    t, caught = parties(folder)
    ids = [s["id"] for s in json.loads((ROOT / "data/hotspot-rules.json").read_text(encoding="utf-8"))["species"]]
    out = []
    for f in ids:
        name = NAMES.get(f, f.replace("_", " ").upper())
        x = t[(t.PRIM1_COMMON == name) | (t.PRIM2_COMMON == name)].drop_duplicates("party")
        out.append(x.assign(fish=f, hit=x.party.isin(caught.get(name, set()))))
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
    rho = [g.before.rank().corr(g.after.rank()) for _, g in both.groupby(["region", "month"]) if len(g) >= 4]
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
    (ROOT / "data/angler-odds.json").write_text('{"about": "Share of boat parties after each fish that caught one, January to December, each pooled with the months beside it. NOAA MRIP dockside interviews, Florida, 2015-2025. Built by tools/angler_odds_2026_12/build.py.",\n'
                                                f'"years": [{d.YEAR.min()}, {d.YEAR.max()}],\n"regions": {{\n{rows}\n}}}}\n', encoding="utf-8")
    print(len(d), "trips,", {r: len(x) for r, x in regions.items()})


if __name__ == "__main__":
    main()
