#!/usr/bin/env python3
"""Works out the new season values for Southwest Florida and the Big Bend and writes changes.json (what was, what is, why).

    python3 -I tools/sw_bigbend_2026_12/build_changes.py      # run once, before apply.py; reads hidden-months.json

Season value = 0.2 + 0.8 x the month's catch rate over the best three months, times the fish's own best value here (the scale of
tools/angler_survey_2026_12/seasons.py), to the nearest 0.05. Never under 0.4 (the lowest value the app shows), never over the fish's
best, and never over the months beside it that already show. Fish with fewer than 150 interviewed catches here only go up to 0.4: enough to show it, not enough to say how good the month is.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
rules = json.load(open(os.path.join(HERE, "../../data/hotspot-rules.json"), encoding="utf-8"))
found = json.load(open(os.path.join(HERE, "hidden-months.json")))["fish"]
fish = {s["id"]: s for s in rules["species"]}
tiers = rules["regional_species"]["regions"]
NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
# passes the rule, left hidden on purpose (reasons in README.md)
LEAVE = {"common_snook|BIGBEND", "permit|BIGBEND", "bonnethead|BIGBEND"}
# one hidden month left between two that show, or (graysby) months that only miss on the number of trips
FILL = {"tripletail|SW": [3], "graysby|SW": [1, 10], "little_tunny|BIGBEND": [8]}
RARE_BEST = {"yellowtail_snapper|SW": 0.5, "graysby|SW": 0.4}       # best value for fish that were marked rare
DOCK, LINES = ["mrip"], ["noaa_longline_log"]
out = []


def add(i, key, new, why, sources, factor="season"):
    node = fish[i]
    for k in key.split("."):
        node = node[int(k)] if isinstance(node, list) else (node or {}).get(k)
    if node != new:
        out.append({"fish": i, "set": key, "old": node, "new": new, "factor": factor, "sources": sources, "why": why})


def tier(i, reg, why, sources):
    out.append({"fish": i, "set": f"tier.{reg}", "old": next(t for t in tiers[reg] if i in tiers[reg][t]), "new": "occasional", "factor": None, "sources": sources, "why": why})


for key, v in found.items():
    if not v["show"] or key in LEAVE:
        continue
    i, reg = key.split("|")
    n, best = sum(v["caught"]), RARE_BEST.get(key) or max(v["season"])
    if v["rare"]:
        tier(i, reg, f"Marked rare, but {n} interviewed trips caught it, 2015-2025.", DOCK)
    for m in sorted(set(v["show"]) | set(FILL.get(key, []))):
        x = round(20 * (0.2 + 0.8 * v["index"][m - 1]) * best) / 20
        x = 0.4 if n < 150 or m in FILL.get(key, []) else min(max(x, 0.4), best)
        shown = [v["season"][k % 12] for k in (m - 2, m) if v["season"][k % 12] >= 0.4]      # last and next month
        x = min([x] + ([max(shown)] if shown else []))
        add(i, f"season.{reg}.{m - 1}", x, f"{NAMES[m - 1]}: {v['caught'][m - 1]} of {v['trips'][m - 1]:,} interviewed trips in {v['years'][m - 1]} years; "
            f"{round(100 * v['index'][m - 1])}% of the best months' rate." + (" Fills the gap between months that show." if m in FILL.get(key, []) else ""), DOCK)

# far offshore fish: the docks hardly see them, so NOAA's longline logs decide (5,209 sets west of southwest Florida, 1992-2005)
YFT = [44, 38, 24, 39, 45, 53, 43, 73, 78, 78, 82, 65]              # % of sets with one, by month
tier("yellowfin_tuna", "SW", "Marked rare, but on more than half the longline sets past 2,500 ft here. None in the dock interviews: it is a very long run.", LINES)
for m, pct in enumerate(YFT):
    add("yellowfin_tuna", f"season.SW.{m}", 0.5 if m >= 7 else 0.4, f"{NAMES[m]}: on {pct}% of longline sets.", LINES)
add("yellowfin_tuna", "depth_ft_by_region.SW", {"min": 1500, "opt_min": 2500, "opt_max": 11000, "max": 25000},
    "On 11-29% of sets inside 1,500 ft, 22% in 1,500-2,500, 54% in 2,500-4,000, 50% in 4,000-8,000 and 78% past 8,000 ft.", LINES, "depth")
for m, x, pct in ((4, .4, 15), (5, .5, 29), (6, .5, 33), (7, .5, 33), (8, .4, 23)):
    add("wahoo", f"season.SW.{m}", x, f"{NAMES[m]}: on {pct}% of longline sets, against 7-14% December to April.", LINES)
for m, pct in ((3, 19), (8, 25)):
    add("dolphinfish", f"season.SW.{m}", 0.4, f"{NAMES[m]}: on {pct}% of longline sets; 74-76% in June and July.", LINES + DOCK)

area = {"SW": {"old": [-85.0, 25.8, -80.8, 28.18], "new": [-86.6, 25.0, -80.8, 28.18]},
        "exclude": {"name": "Far southeast Gulf, near the Cuba and Mexico lines (never scored; the lines were not checked)", "bbox": [-88.5, 23.5, -85.0, 25.7]},
        "why": "The Southwest box stopped at 85.0 W and 25.8 N, so 4,162 of the 5,209 longline sets west of southwest Florida were in water with no score."}

WHY = {
    "yellowtail_snapper": {"SW.season": "All year off southwest Florida, though not on most trips. About 1 in 25 offshore trips NOAA interviewed had one, and nearly 1 in 5 of those back in Collier County."},
    "tripletail": {"SW.season": "Here all year. October to December is the best stretch in NOAA's dock interviews, and winter fish are caught too."},
    "bluefish": {"SW.season": "Caught all year here, most in November and December."},
    "great_barracuda": {"SW.season": "April to December, best in summer and early fall."},
    "nurse_shark": {"SW.season": "May to November here, best in summer."},
    "graysby": {"SW.season": "A small grouper boats catch now and then here, all year."},
    "gray_snapper": {"BIGBEND.season": "All year. Slowest February to April, when boats still catch them on offshore reefs and in the rivers."},
    "florida_pompano": {"BIGBEND.season": "Now and then all year; spring and fall are best."},
    "wahoo": {"SW.season": "Far offshore. Longline boats had the most here June to August, and some every month."},
    "yellowfin_tuna": {"SW.season": "Longline boats had them all year here, most August to December.",
                       "SW.depth": "A very long run: from 1992 to 2005, longline boats had them on about half their sets or more past 2,500 ft, and far fewer closer in."},
}
json.dump({"about": "Every score setting changed for Southwest Florida and the Big Bend, Dec 29, 2026: what it was, what it is and the catches behind it. Made by build_changes.py, put in by apply.py.",
           "area": area, "card_text": WHY, "changes": out}, open(os.path.join(HERE, "changes.json"), "w", encoding="utf-8"), indent=1, ensure_ascii=False)
for c in out:
    print(c["fish"], c["set"], c["old"], "->", c["new"], "|", c["why"])
print(len(out), "settings")
