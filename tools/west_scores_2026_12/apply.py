#!/usr/bin/env python3
"""Writes the "west" block of data/hotspot-rules.json: which fish get a score off Mississippi, Louisiana and Texas, and with what. See README.md.

    python3 -I tools/west_scores_2026_12/apply.py            write it (safe to run again)
    python3 -I tools/west_scores_2026_12/apply.py --check    exit 1 if a run would change anything

Months: 0.7 every month, because surveys caught the fish in every season they worked and nothing says which month is best. Florida's scores never read this block.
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


def block():
    la = "Survey crews off Louisiana caught them in winter, spring, summer and fall. Which month is best is not known."
    other = "Survey crews caught them here from summer to fall. Off Louisiana, next door, they caught them in winter and spring too. Which month is best is not known."
    snapper = "Off Louisiana and Texas they were caught most in about 100 to 300 ft."
    holds = "A rig, wreck or reef at a depth where they live: the depth is tested on real catches here, the spot is not."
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
                "MS": {"season": ALL_YEAR, "season_why": other},
                "LA": {"season": ALL_YEAR, "season_why": la, "depth_ft": proposed("red_snapper", "LA"), "depth_why": snapper},
                "TX": {"season": ALL_YEAR, "season_why": other, "depth_ft": proposed("red_snapper", "TX"), "depth_why": snapper}},
                "structure_why": holds},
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
