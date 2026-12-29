#!/usr/bin/env python3
"""Which fish boats go for, and how many they bring home: data/most-wanted.json.

    python3 -I tools/most_wanted_2026_12/build.py FOLDER            # needs pandas; about 30 seconds
    python3 -I tools/most_wanted_2026_12/build.py FOLDER --test     # do 2015-2019 numbers hold up in 2020-2025?

FOLDER: the same unpacked NOAA dockside angler interviews (MRIP) as tools/angler_odds_2026_12/build.py, read by the same code: boats
only (no headboats), one row per boat party, a party is "after" a fish when any of them named it as one of the two they were after.

boats: how many parties in this part of Florida were after it, 2015-2025. This is "most wanted": what people said they came for.
kept:  share of those parties that kept at least one. avg: fish kept per party, counting the parties that kept none.
Kept = seen by the interviewer (CLAIM) plus reported kept or dead (HARVEST), for the whole party.
Whole year, because single months are too thin for most fish. At least 30 parties met on 15 different dock-days.
Past years had other limits and closed seasons, so a fish that was closed a lot looks harder to bring home than it is when open.
Shares of interviews, not NOAA's weighted estimates.
"""
import importlib.util
import json
import pathlib
import sys

import pandas as pd

ROOT = pathlib.Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location("odds", ROOT / "tools/angler_odds_2026_12/build.py")
odds = importlib.util.module_from_spec(spec)
sys.modules["odds"] = odds  # the pool looks its functions up by module name
spec.loader.exec_module(odds)


def read(folder):
    """One row per boat party and fish it was after, with how many the party kept."""
    t, _ = odds.parties(folder)
    c = odds.load(folder, "catch", odds.CATCH)
    c = c.assign(kept=c[["CLAIM_UNADJ", "HARVEST_UNADJ"]].apply(pd.to_numeric, errors="coerce").fillna(0).sum(axis=1))
    kept = c.merge(t[["ID_CODE", "party"]], on="ID_CODE").groupby(["COMMON", "party"]).kept.sum()
    out = []
    for f in [s["id"] for s in json.loads((ROOT / "data/hotspot-rules.json").read_text(encoding="utf-8"))["species"]]:
        name = odds.NAMES.get(f, f.replace("_", " ").upper())
        x = t[(t.PRIM1_COMMON == name) | (t.PRIM2_COMMON == name)].drop_duplicates("party")
        k = kept[name] if name in kept.index.levels[0] else pd.Series(dtype=float)
        out.append(x.assign(fish=f, kept=x.party.map(k).fillna(0)))
    return pd.concat(out)


def table(d):
    out = {}
    for (r, f), g in d.groupby(["region", "fish"]):
        if len(g) >= odds.MIN_TRIPS and g.PSU_ID.nunique() >= odds.MIN_DAYS:
            out.setdefault(r, {})[f] = {"boats": len(g), "kept": round(100 * (g.kept > 0).mean()), "avg": round(float(g.kept.mean()), 1)}
    return out


def test(d):
    a, b = table(d[d.YEAR <= 2019]), table(d[d.YEAR >= 2020])
    both = pd.DataFrame([(r, f, *(t[r][f][k] for k in ("boats", "avg") for t in (a, b))) for r in a for f in a[r] if f in b.get(r, {})], columns=["region", "fish", "b1", "b2", "a1", "a2"])
    rho = lambda x, y: both.groupby("region").apply(lambda g: g[x].rank().corr(g[y].rank()), include_groups=False).round(2).to_dict()
    print(len(both), "fish and areas in both halves\norder by boats after it:", rho("b1", "b2"), "\norder by fish kept per boat:", rho("a1", "a2"))


def main():
    d = read(pathlib.Path(sys.argv[1]))
    if "--test" in sys.argv:
        return test(d)
    out = table(d)
    rows = ",\n".join(f'"{r}": {{\n' + ",\n".join(f'"{f}": {json.dumps(v, separators=(",", ":"))}' for f, v in sorted(x.items(), key=lambda kv: -kv[1]["boats"])) + "}" for r, x in sorted(out.items()))
    (ROOT / "data/most-wanted.json").write_text(
        '{"about": "Fish that boats said they were after, by part of Florida, most wanted first. boats: parties after it. kept: % of them that kept at least one. avg: fish kept per party, '
        'counting the ones that kept none. NOAA MRIP dockside interviews, Florida, all year, 2015-2025. Built by tools/most_wanted_2026_12/build.py.",\n'
        f'"src": "mrip",\n"years": [{d.YEAR.min()}, {d.YEAR.max()}],\n"regions": {{\n{rows}\n}}}}\n', encoding="utf-8")
    print({r: len(x) for r, x in out.items()})


if __name__ == "__main__":
    main()
