#!/usr/bin/env python3
"""Months the app hid in the Keys although anglers catch the fish then: bluefish, knobbed porgy and gag.

    python3 -I tools/keys_2026_12/seasons.py            apply (safe to run again)
    python3 -I tools/keys_2026_12/seasons.py --undo     put the old values back

The engine hides a fish in a month whose season value is under 0.4, and everywhere it is marked rare. Each month here was caught at a
quarter or more of the best months' rate overall, and at 15% or more in 2005-2014 and in 2015-2025 apart, comparing like trips (same kind of trip and water), in NOAA dockside
interviews (tools/angler_survey_2026_12). They are opened to 0.4, the least that shows, so they never outrank a fish in its prime.
Stops if a value is neither the old nor the new one: somebody changed it since, so look first.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
RULES, VALUES, TIERS = "data/hotspot-rules.json", "data/value-sources.json", "tools/regional_lists_2026_12_21/regional_tiers.json"
# fish: (tier before, tier now, value before by month, months opened)
FISH = {
    "bluefish": ("rare", "occasional", {11: 0.02, 12: 0.1, 1: 0.1, 2: 0.1, 3: 0.02}),
    "knobbed_porgy": ("rare", "occasional", {11: 0.2, 12: 0.2, 1: 0.2, 2: 0.2, 3: 0.2, 7: 0.2}),
    "gag": ("occasional", "occasional", {5: 0.35}),
}
undo = "--undo" in sys.argv
read = lambda n: open(os.path.join(ROOT, n), encoding="utf-8").read()
text = {n: read(n) for n in (RULES, VALUES, TIERS)}
data = {n: json.loads(t) for n, t in text.items()}
species = {s["id"]: s for s in data[RULES]["species"]}
tiers = data[RULES]["regional_species"]["regions"]["KEYS"]
for fish, (was, now, months) in FISH.items():
    if undo:
        was, now = now, was
    have = next(t for t in ("common", "occasional", "rare") if fish in tiers[t])
    if have not in (was, now):
        sys.exit(f"{fish} is {have}")
    if have != now:
        tiers[have].remove(fish)
        tiers[now].append(fish)
        data[TIERS]["tiers"]["KEYS"][fish] = now
    season = species[fish]["season"]["KEYS"]
    for m, old in months.items():
        if season[m - 1] not in (old, 0.4):
            sys.exit(f"{fish} month {m} is {season[m - 1]}")
        season[m - 1] = old if undo else 0.4
    src = data[VALUES]["fish"].setdefault(fish, {}).setdefault("season", [])
    if not undo and "mrip" not in src:
        src.append("mrip")
for n, d in data.items():
    if json.dumps(d) != json.dumps(json.loads(text[n])):
        step = len(text[n].split("\n")[1]) - len(text[n].split("\n")[1].lstrip())
        with open(os.path.join(ROOT, n), "w", encoding="utf-8") as f:
            f.write(json.dumps(d, indent=step, ensure_ascii=False) + ("\n" if text[n].endswith("\n") else ""))
        print("wrote", n)
