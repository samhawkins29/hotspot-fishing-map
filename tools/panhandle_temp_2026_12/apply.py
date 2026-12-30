#!/usr/bin/env python3
"""Panhandle card lines on winter water temperature, from water-temp.json. See README.md. Changes no score.

    python3 -I tools/panhandle_temp_2026_12/apply.py             apply (safe to run again: it takes its own lines out first)
    python3 -I tools/panhandle_temp_2026_12/apply.py --check     exit 1 if a run would change anything

Then: grade_sources.py, build_fish_guide.py, build_species_docs.py, check_fish_files.py.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = "oisst_mrip_pan"
REVIEW = {"title": "NOAA dockside interviews 2005-2025 next to NOAA satellite sea temperature (OISST), Panhandle, worked out for this app", "url": "https://www.ncei.noaa.gov/products/optimum-interpolation-sst",
          "kind": "survey", "read": "yes", "area": "florida", "note": "tools/panhandle_temp_2026_12/water_temp.py. County and day, not the spot. Bay trips get the Gulf's temperature, not the bay's."}
MONTHS = [11, 12, 1, 2, 3, 4]
GULF = "when the Gulf off the beach is "
LINES = {  # every number is a row of water-temp.json
    "king_mackerel": "70\u00b0F and up: anglers had kings on 9% of Gulf trips there, 2% at 66-70\u00b0F, and none on 635 trips below 66.",
    "spanish_mackerel": "66\u00b0F and up: anglers had them on 9% of Gulf trips there and 1% below. In the bays, none on 858 trips with the Gulf below 64\u00b0F.",
    "little_tunny": "The warmer the better: anglers had one on 10% of Gulf trips above 72\u00b0F, 7% at 70-72 and 3% at 64-70.",
    "blue_runner": "Want bait? Look for 72\u00b0F and up: anglers had them on 4% of Gulf trips there, 1% at 68-72\u00b0F, and just one in 1,503 trips below 68.",
    "vermilion_snapper": "Cold surface water is no reason to skip them: anglers had them on 22% of Gulf trips at 62-66\u00b0F and 26% above 70.",
    "gray_triggerfish": "Cold surface water is no reason to skip them: anglers had them on 31% of Gulf trips at 62-66\u00b0F and 31% above 70.",
    "sheepshead": f"In the bays, colder is better: on 9% of trips {GULF}below 68\u00b0F, 5% at 68-72\u00b0F and 2% above.",
    "red_drum": f"In the bays, best {GULF}72\u00b0F or warmer: on 15% of trips, against 9% when it is colder.",
    "spotted_seatrout": f"In the bays, better {GULF}66\u00b0F or warmer: on 11% of trips, against 6% when it is colder.",
    "gulf_flounder": f"In the bays, rare {GULF}below 66\u00b0F: only 9 of 2,148 trips had one. Above 70\u00b0F, anglers had one on 2% of trips.",
    "gray_snapper": f"In the bays, almost none {GULF}below 64\u00b0F: 2 trips in 858. Above 66\u00b0F, on 2% of trips.",
}


def load(name):
    with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
        return f.read()


def main():
    old = {n: load(n) for n in ("fish-guide.json", "source-reviews.json")}
    guide, reviews = (json.loads(old[n]) for n in old)
    for lists in guide["fish"].values():
        if "temp" in lists:
            lists["temp"] = [e for e in lists["temp"] if SRC not in e["src"]]
            if not lists["temp"]:
                del lists["temp"]
    for fish, text in LINES.items():
        guide["fish"][fish].setdefault("temp", []).append({"months": MONTHS, "regions": ["PAN"], "text": text, "src": [SRC]})
    reviews["sources"][SRC] = REVIEW
    changed = [n for n, v in zip(old, (guide, reviews)) if json.loads(old[n]) != v]
    if "--check" in sys.argv:
        sys.exit(f"a run would change {', '.join(changed)}" if changed else 0)
    for n, v in zip(old, (guide, reviews)):
        with open(os.path.join(ROOT, "data", n), "w", encoding="utf-8") as f:
            f.write(json.dumps(v, indent=1, ensure_ascii=False) + ("\n" if old[n].endswith("\n") else ""))
    print(f"{len(LINES)} card lines, changed: {', '.join(changed) or 'nothing'}")


if __name__ == "__main__":
    main()
