#!/usr/bin/env python3
"""What else boats caught on trips for a fish, by area and time of year: data/also-caught.json.

    python3 -I tools/also_caught_2026_12/build.py FOLDER            # needs pandas; about 30 seconds
    python3 -I tools/also_caught_2026_12/build.py FOLDER --test     # do 2015-2019 numbers hold up in 2020-2025?

FOLDER: the same unpacked NOAA angler interviews (MRIP) as tools/angler_odds_2026_12/build.py, read by the same code: boats only,
one row per boat party, a party is "after" a fish when any of them named it as one of the two they were after, and "caught" counts
fish kept and let go. So a boat that caught both fish on one trip counts, whoever on it caught them.

Each month pools the month before and after, and needs 30 parties met on 15 different dock-days, as in angler-odds.json. Where that
is too thin the whole year is used and the app says so; where a year is too thin too, there is no number.
Fish worth naming (`worth`): at least 100 parties in Florida said they were after it, and at least one for every 20 that caught it.
That leaves out bait, catfish, bonito and jacks, which turn up everywhere and few people go for. The cut-offs are our choice.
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
MIN_AFTER, PER_CAUGHT = 100, 20
FEW = 3  # a fish caught by fewer parties than this is not listed: one or two boats say nothing


def read(folder):
    t, caught = odds.parties(folder)
    ids = [s["id"] for s in json.loads((ROOT / "data/hotspot-rules.json").read_text(encoding="utf-8"))["species"]]
    name = {f: odds.NAMES.get(f, f.replace("_", " ").upper()) for f in ids}
    after = {f: t[(t.PRIM1_COMMON == n) | (t.PRIM2_COMMON == n)].drop_duplicates("party") for f, n in name.items()}
    got = {f: caught.get(n, set()) for f, n in name.items()}
    worth = [f for f in ids if len(after[f]) >= MIN_AFTER and len(after[f]) * PER_CAUGHT >= len(got[f])]
    return after, got, worth


def count(x, got, worth):
    """[parties, {fish: parties that caught one}] or None when there are too few."""
    if len(x) < odds.MIN_TRIPS or x.PSU_ID.nunique() < odds.MIN_DAYS:
        return None
    n = {f: int(x.party.isin(got[f]).sum()) for f in worth}
    return [len(x), {f: v for f, v in n.items() if v >= FEW}]


def table(after, got, worth):
    out = {}
    for f in worth:
        for region, x in after[f].groupby("region"):
            year = count(x, got, worth)
            if year:
                out.setdefault(region, {})[f] = {"year": year, "months": [count(x[((x.month - m + 1) % 12) <= 2], got, worth) for m in range(1, 13)]}
    return out


def test(after, got, worth):
    a, b = (table({f: x[keep(x.YEAR)] for f, x in after.items()}, got, worth) for keep in (lambda y: y <= 2019, lambda y: y >= 2020))
    rows = [(r, f, g, a[r][f]["year"][1].get(g, 0) / a[r][f]["year"][0], b[r][f]["year"][1].get(g, 0) / b[r][f]["year"][0])
            for r in a for f in a[r] if f in b.get(r, {}) for g in worth if g != f]
    d = pd.DataFrame(rows, columns=["region", "fish", "also", "before", "after"])
    d = d[(d.before > 0) | (d.after > 0)]
    said = d[d.before >= 0.05]
    rho = [g.before.rank().corr(g.after.rank()) for _, g in d.groupby(["region", "fish"]) if len(g) >= 4]
    print(f"{len(d)} pairs of fish in an area; order of the extra fish, 2015-2019 against 2020-2025: rank match {pd.Series(rho).median():.2f} (median of {len(rho)})")
    print(f"named from the first years (5% or more): {len(said)}; still 5% or more later {100 * (said.after >= 0.05).mean():.0f}%, "
          f"typical change {100 * (said.before - said.after).abs().median():.0f} points")


def main():
    after, got, worth = read(pathlib.Path(sys.argv[1]))
    if "--test" in sys.argv:
        return test(after, got, worth)
    out = table(after, got, worth)
    rows = ",\n".join(f'"{r}": {{\n' + ",\n".join(f'"{f}": {json.dumps(v, separators=(",", ":"))}' for f, v in sorted(x.items())) + "}" for r, x in sorted(out.items()))
    (ROOT / "data/also-caught.json").write_text(
        '{"about": "Boat parties after each fish, by area: [parties, {fish: parties that caught one}] for the year and for January to December, each month pooled with the months beside it '
        '(null = too few). A fish that is not listed was caught by fewer than 3. worth: the fish we count. NOAA MRIP dockside interviews, Florida, 2015-2025. Built by tools/also_caught_2026_12/build.py.",\n'
        f'"src": "mrip",\n"worth": {json.dumps(worth)},\n"regions": {{\n{rows}\n}}}}\n', encoding="utf-8")
    print(len(worth), "fish counted;", {r: len(x) for r, x in out.items()})


if __name__ == "__main__":
    main()
