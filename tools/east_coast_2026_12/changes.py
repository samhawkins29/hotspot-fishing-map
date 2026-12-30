#!/usr/bin/env python3
"""Works out the months changed on the Space Coast and in the Southeast from NOAA dock interviews and writes changes.json. Ran once, before apply.py.

    python3 tools/east_coast_2026_12/changes.py like-with-like.json      (project files, area-match-2026-12-29/; made by tools/area_match_2026_12)

Hidden months: only those that held in 2005-2014 AND 2015-2025, each decade on its own, comparing like trips with like trips. They go to 0.4, the lowest
value that shows, and no higher: enough to show the fish, not to say how good the month is. Lane snapper is worked out in lane_snapper.py.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
rules = json.load(open(os.path.join(HERE, "../../data/hotspot-rules.json"), encoding="utf-8"))
found = json.load(open(sys.argv[1]))
fish = {s["id"]: s for s in rules["species"]}
tiers = rules["regional_species"]["regions"]
NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
# fish and area: months. Croaker February fills one hidden month between two that show
SHOW = {"bluefish|ECF": [5, 10], "great_barracuda|ECF": [11], "weakfish|ECF": [1, 2, 3, 12], "atlantic_sharpnose_shark|ECF": [2, 12], "pigfish|ECF": [1, 2, 12],
        "skipjack_tuna|SE": [1, 2, 3, 12], "cobia|SE": [7, 8], "bluefish|SE": [4, 10, 11], "bull_shark|SE": [6, 7], "gag|SE": [5, 6, 7, 10], "rainbow_runner|SE": [1, 2, 12],
        "hardhead_catfish|SE": [1, 12], "atlantic_croaker|SE": [1, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12], "gafftopsail_catfish|SE": list(range(1, 13))}
LANE = [0.6, 0.7, 0.7, 0.6, 0.45, 0.4, 0.4, 0.4, 0.55, 0.6, 0.7, 0.6]
LANE_RATE = {"2005-2014": [15, 23, 13, 17, 12, 13, 6, 6, 7, 13, 13, 13], "2015-2025": [33, 42, 37, 33, 23, 19, 14, 16, 30, 32, 38, 33]}
out = []
for key, months in SHOW.items():
    i, reg = key.split("|")
    v = found[key]
    assert set(months) - set(v["holds"]) in (set(), {2}), key
    if i in tiers[reg]["rare"]:
        out.append({"fish": i, "set": f"tier.{reg}", "old": "rare", "new": "occasional", "factor": None, "sources": ["mrip"], "why": f"Marked rare, but {v['boats']} boats interviewed 2005-2025 caught it."})
    for m in months:
        a, b = v["index_2005_2014"][m - 1], v["index_2015_2025"][m - 1]
        old = fish[i]["season"][reg][m - 1]
        assert old < 0.4, (key, m)
        out.append({"fish": i, "set": f"season.{reg}.{m - 1}", "old": old, "new": 0.4, "factor": "season", "sources": ["mrip"],
                    "why": f"{NAMES[m - 1]}: {round(100 * a)}% of the best months' catch rate in 2005-2014 and {round(100 * b)}% in 2015-2025."})
for m, new in enumerate(LANE):
    old = fish["lane_snapper"]["season"]["ECF"][m]
    if old != new:
        out.append({"fish": "lane_snapper", "set": f"season.ECF.{m}", "old": old, "new": new, "factor": "season", "sources": ["mrip"],
                    "why": f"{NAMES[m]}: on {LANE_RATE['2005-2014'][m]}% of reef fish boats in 2005-2014 and {LANE_RATE['2015-2025'][m]}% in 2015-2025, leaving out red snapper trips."})
text = {"lane_snapper": {"ECF.season": "Here all year, best September to April. Since 2015, about 1 in 4 boats that brought in reef fish here had one, leaving out red snapper trips."}}
json.dump({"about": "Months changed on the Space Coast and in the Southeast, Dec 29, 2026: what it was, what it is and the catches behind it. Made by changes.py, put in by apply.py.",
           "changes": out, "card_text": text}, open(os.path.join(HERE, "changes.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
print(len(out), "settings,", len({c["fish"] for c in out}), "fish")
