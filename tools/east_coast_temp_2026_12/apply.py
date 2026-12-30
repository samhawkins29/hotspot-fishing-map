#!/usr/bin/env python3
"""Space Coast and Southeast card lines on winter water temperature, from water-temp.json. See README.md. Changes no score.

    python3 -I tools/east_coast_temp_2026_12/apply.py             apply (safe to run again: it takes its own lines out first)
    python3 -I tools/east_coast_temp_2026_12/apply.py --check     exit 1 if a run would change anything

Then: grade_sources.py, build_fish_guide.py, build_species_docs.py, check_fish_files.py.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SRC = "oisst_mrip_east"
REVIEW = {"title": "NOAA dockside interviews 2005-2025 next to NOAA satellite sea temperature (OISST), Volusia to Miami-Dade, worked out for this app", "url": "https://www.ncei.noaa.gov/products/optimum-interpolation-sst",
          "kind": "survey", "read": "yes", "area": "florida", "note": "tools/east_coast_temp_2026_12/water_temp.py. County and day, not the spot. Trips inside the inlets get the ocean's temperature, not the river's."}
MONTHS = [11, 12, 1, 2, 3, 4]
OFF = "with the ocean off the beach "
LINES = {  # every number is a row, or rows added up, of water-temp.json; each fish is in its "passes" list, the last three in "no_difference"
    "ECF": {
        "spotted_seatrout": f"In the rivers and lagoon, best {OFF}68\u00b0F or warmer: on 18% of trips, 15% at 64-68\u00b0F and 9% below 64.",
        "gray_snapper": f"In the rivers and lagoon, better {OFF}72\u00b0F or warmer: on 12% of trips, 8% at 64-72\u00b0F and 5% below 64.",
        "crevalle_jack": f"In the rivers and lagoon, the warmer the better: on 16% of trips {OFF}above 74\u00b0F, 7% at 68-72\u00b0F and 3% below 68.",
        "ladyfish": f"In the rivers and lagoon, better {OFF}72\u00b0F or warmer: on 10% of trips, against 4% when it is colder.",
        "common_snook": f"In the rivers and lagoon, better {OFF}74\u00b0F or warmer: on 7% of trips at 74-78\u00b0F and 13% above, against 3% when it is colder.",
        "gafftopsail_catfish": f"In the rivers and lagoon, better {OFF}72\u00b0F or warmer: on 4% of trips, 2% at 68-72\u00b0F and 1% below 68.",
        "bluefish": f"In the rivers and lagoon, colder is better: on 6% of trips {OFF}below 72\u00b0F, 4% above.",
        "king_mackerel": f"68\u00b0F and up: anglers had kings on 7% of ocean trips {OFF}that warm, and 2% when it is colder.",
        "red_drum": "Go by the month, not the water: inside the same month, anglers had reds about as often on warm days as on cold ones.",
    },
    "SE": {
        "yellowtail_snapper": f"The warmer the better: on 10% of ocean trips {OFF}above 80\u00b0F, 7% at 76-80, 4% at 74-76 and 1% below 74.",
        "gray_snapper": f"Inside the inlets, better {OFF}76\u00b0F or warmer: on 13% of trips, 10% at 72-76\u00b0F and 5% below 72.",
        "great_barracuda": f"Inside the inlets, better {OFF}76\u00b0F or warmer: on 4% of trips, against 1% when it is colder.",
        "cero": f"Better {OFF}78\u00b0F or warmer: on 1.3% of ocean trips, against 0.6% when it is colder.",
        "blue_runner": f"Want bait? Easiest {OFF}above 80\u00b0F: on 11% of ocean trips, against 7% when it is colder.",
        "bluefish": f"Inside the inlets, go on the coldest water: on 20% of trips {OFF}below 72\u00b0F, 7% at 72-74\u00b0F and 2% above 74.",
        "florida_pompano": f"Inside the inlets, colder is better: on 13% of trips {OFF}below 72\u00b0F, 5% at 72-74\u00b0F and 1% above 76.",
        "sheepshead": f"Inside the inlets, colder is better: on 7% of trips {OFF}below 74\u00b0F, 2% above.",
        "king_mackerel": f"No need to wait for a certain temperature: on 8% to 9% of ocean trips {OFF}anywhere from 74\u00b0F to above 80.",
        "sailfish": f"No need to wait for a certain temperature: on 4% to 5% of ocean trips {OFF}anywhere from 72\u00b0F to above 80.",
    },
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
    for area, lines in LINES.items():
        for fish, text in lines.items():
            guide["fish"][fish].setdefault("temp", []).append({"months": MONTHS, "regions": [area], "text": text, "src": [SRC]})
    reviews["sources"][SRC] = REVIEW
    changed = [n for n, v in zip(old, (guide, reviews)) if json.loads(old[n]) != v]
    if "--check" in sys.argv:
        sys.exit(f"a run would change {', '.join(changed)}" if changed else 0)
    for n, v in zip(old, (guide, reviews)):
        with open(os.path.join(ROOT, "data", n), "w", encoding="utf-8") as f:
            f.write(json.dumps(v, indent=1, ensure_ascii=False) + ("\n" if old[n].endswith("\n") else ""))
    print(f"{sum(map(len, LINES.values()))} card lines, changed: {', '.join(changed) or 'nothing'}")


if __name__ == "__main__":
    main()
