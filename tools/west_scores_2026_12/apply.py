#!/usr/bin/env python3
"""Writes the "west" block of data/hotspot-rules.json: which fish get a score off Mississippi, Louisiana and Texas, and with what. See README.md.

    python3 -I tools/west_scores_2026_12/apply.py            write it (safe to run again)
    python3 -I tools/west_scores_2026_12/apply.py --check    exit 1 if a run would change anything

Months: data tested in tools/gulf_universities_2026_12/state-values.json, or 0.7 every month where surveys caught the fish in every season
they worked and nothing says which month is best. Florida's scores never read this block.
"""
import json
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
RULES = ROOT / "data/hotspot-rules.json"
SV = json.loads((ROOT / "tools/gulf_universities_2026_12/state-values.json").read_text(encoding="utf-8"))
ALL_YEAR = [0.7] * 12
RIGS = ["oil_platform", "reefed_rig"]


def band(v):
    return dict(zip(("min", "opt_min", "opt_max", "max"), v))


def proposed(fish, st):
    return next(band(p["depth_ft"]) for p in SV["depth_proposals"] if p["fish"] == fish and st in p["regions"])


def tested_months(fish, st):
    m = SV["months"][fish][st]
    assert m["months"], f"{fish} {st}: no tested months"
    return m["months"]


def block():
    all_year = "Survey crews caught them here in every season they worked. Which month is best is not known."
    snapper = "Off Louisiana and Texas they were caught most in about 100 to 300 ft."
    holds = "Sticks close to rigs, wrecks and artificial reefs. We could not test how much each kind of reef helps here."
    return {
        "about": "Scores off Mississippi, Louisiana and Texas, on a grid of their own (js/hotspots-west.js). Only fish whose depths rank real catches there and whose months are known. Written by tools/west_scores_2026_12/apply.py.",
        "regions": [
            {"id": "MS", "name": "Mississippi", "bbox": [-89.6, 29.9, -88.4, 30.6]},
            {"id": "LA", "name": "Louisiana", "bbox": [-93.84, 25.95, -88.4, 30.6]},
            {"id": "TX", "name": "Texas", "bbox": [-98.5, 25.95, -93.84, 30.6]},
        ],
        "type_quality": {"oil_platform": 0.9, "reefed_rig": 0.9},
        "type_quality_why": "Texas survey hook lines caught the same number of red snapper at standing rigs, sunken rigs and natural banks (streich2017size), so a rig counts like a steel reef.",
        "species": {
            "red_snapper": {"rigs": RIGS, "sources": ["streich2017size", "everett2020"], "areas": {
                "MS": {"season": ALL_YEAR, "season_why": all_year},
                "LA": {"season": ALL_YEAR, "season_why": all_year, "depth_ft": proposed("red_snapper", "LA"), "depth_why": snapper},
                "TX": {"season": ALL_YEAR, "season_why": all_year, "depth_ft": proposed("red_snapper", "TX"), "depth_why": snapper}},
                "structure_why": holds},
            "gray_triggerfish": {"rigs": RIGS, "sources": ["ajemian2015", "stanley2000"], "areas": {
                "LA": {"season": ALL_YEAR, "season_why": all_year}}, "structure_why": holds},
            "vermilion_snapper": {"rigs": RIGS, "sources": ["ajemian2015"], "areas": {
                "LA": {"season": tested_months("vermilion_snapper", "LA"), "season_why": "Louisiana's docks saw them most from January to March (103 boats, a small number)."}}, "structure_why": holds},
        },
    }


def main():
    text = RULES.read_text(encoding="utf-8")
    rules = json.loads(text)
    rules["west"] = block()
    indent = 1
    new = json.dumps(rules, ensure_ascii=False, indent=indent) + ("\n" if text.endswith("\n") else "")
    if "--check" in sys.argv:
        sys.exit(json.loads(text).get("west") != rules["west"])
    RULES.write_text(new, encoding="utf-8")
    print("west:", ", ".join(f"{k} ({' '.join(v['areas'])})" for k, v in rules["west"]["species"].items()))


main()
