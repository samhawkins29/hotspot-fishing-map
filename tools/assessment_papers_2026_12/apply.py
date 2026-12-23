#!/usr/bin/env python3
"""Spawning months for seven reef fish from the papers filed with the red snapper stock assessments. Safe to re-run.

    python3 -I tools/assessment_papers_2026_12/apply.py [--check]

What the papers say and what was left alone: docs/ASSESSMENT-PAPERS.md. Spawning months are reference
text (fish files); they do not change the hot spot score.
"""
import json, sys
from pathlib import Path

HOT = Path(__file__).resolve().parents[2] / "data/hotspot-rules.json"
SRC = {"id": "sedberry2006", "citation": "Sedberry et al. 2006, Spawning locations for Atlantic reef fishes off the southeastern U.S., Proc. Gulf and Caribbean Fisheries Institute 57:463-514 (SEDAR24-RD37)",
       "url": "https://sedarweb.org/documents/s24rd37-spawning-locations-for-atlantic-reef-fishes-off-the-southeastern-u-s/", "type": "peer-reviewed"}
# months, text. Share of females ready to spawn, by month, from its Table 4; depths from Table 3.
SPAWN = {
    "red_porgy": ([11, 12, 1, 2, 3], "Outer-shelf live bottom (rocky outcrops, ledges) at 85-190 ft; pairs spawn rather than forming aggregations. Peak November to February: 88% of females were ready in January, 3% by April (Sedberry 2006)."),
    "knobbed_porgy": ([3, 4, 5, 6, 7], "Peak April and May, when over half the females were ready, at 150-195 ft off the Carolinas and Georgia (Sedberry 2006). Ripe fish seen February-April off the Keys (burton2019)."),
    "bank_sea_bass": ([10, 11, 1, 2, 3, 4], "Peak February to April at 90-185 ft off South Carolina, some from October (Sedberry 2006). Florida timing not studied."),
    "tomtate": ([4, 5, 6, 7], "Middle and outer shelf reefs at 50-175 ft. Sources differ on the start: mainly April-May off the Carolinas to Cape Canaveral (manooch1982), or May to July with none ready in April (Sedberry 2006). Gulf timing not studied here."),
    "sand_perch": ([3, 4, 5, 6, 7, 8, 9], "Over 60% of females were ready in every month from May to September, at 55-155 ft (Sedberry 2006). Spring start from flmnh_sandperch. Each fish is both male and female at once."),
    "snowy_grouper": ([4, 5, 6, 7, 8, 9], "Upper slope at about 615-990 ft off the Carolinas (Sedberry 2006); 575-730 ft in the council's summary. Mostly May to August, when up to 31% of females were ready."),
    "rock_hind": ([3, 5, 6], "Only 5 spawning females have been checked off the Southeast, in March, May and June at 120-175 ft (Sedberry 2006). Thin evidence; no Florida study."),
}


def main():
    raw = HOT.read_text(encoding="utf-8")
    rules = json.loads(raw)
    by = {s["id"]: s for s in rules["species"]}
    for fish, (months, where) in SPAWN.items():
        sp = by[fish]["spawning"]
        if sp["months"] != months: print(f"{fish}: {sp['months']} -> {months}")
        sp["months"], sp["where"] = months, where
        ids = by[fish].setdefault("sources", [])
        if SRC["id"] not in ids: ids.append(SRC["id"])
    if not any(s["id"] == SRC["id"] for s in rules["sources"]): rules["sources"].append(SRC)
    new = json.dumps(rules, indent=1, ensure_ascii=False) + ("\n" if raw.endswith("\n") else "")
    if "--check" in sys.argv: sys.exit(new != raw)
    HOT.write_text(new, encoding="utf-8")


main()
