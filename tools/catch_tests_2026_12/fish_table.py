#!/usr/bin/env python3
"""Writes FISH.md: per fish, what catch data tested, what changed and what is still untested.

    python3 -I tools/catch_tests_2026_12/fish_table.py          reads tests.json and changes.json in this folder
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
AREAS = ["NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN"]
WIDE = {"Gulf": ["SW", "BIGBEND", "PAN"], "Gulf+Keys": ["KEYS", "SW", "BIGBEND", "PAN"], "Atlantic": ["NE", "ECF", "SE"]}
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
SAY = {"holds": "yes", "coin flip": "coin flip", "wrong": "wrong way"}


def load(path):
    with open(path, encoding="utf-8") as h:
        return json.load(h)


def change_text(c):
    kind, _, where = c["set"].partition(".")
    old, new = c["old"], c["new"]
    if kind == "season":
        diff = [f"{MONTHS[m]} {a:g} to {b:g}" for m, (a, b) in enumerate(zip(old, new)) if a != b]
        return f"{where} months: {', '.join(diff)}"
    if kind == "tier":
        return f"{where}: shown now, was hidden as rare"
    if c["set"] == "seasonal_depth.0.regions":
        return "summer depth no longer applies in BIGBEND"
    if kind.startswith("sst"):
        return f"upper water temperature {old:g} to {new:g} F"
    if new.get("near_shallow_ok"):
        return f"{where}: steep reef edge no longer hidden"
    area = f"{where} " if where else ""
    return f"{area}best depth now {new['opt_min']}-{new['opt_max']} ft, limits {new['min']}-{new['max']} ft"


def main():
    rules = load(os.path.join(ROOT, "data", "hotspot-rules.json"))
    tests, changes = load(os.path.join(HERE, "tests.json")), load(os.path.join(HERE, "changes.json"))["changes"]
    rare = {a: set(v.get("rare", [])) for a, v in rules["regional_species"]["regions"].items()}
    out = ["# What the catches say, fish by fish", "",
           "Built by `fish_table.py` from `tests.json` and `changes.json`. Tests are of the settings **before** this change, so a miss here is often what a change fixes.",
           "Rank = how often a place that caught the fish outscored one that didn't, same area. 0.50 is a coin flip, 1.00 is perfect. Verdicts allow for chance.",
           "\"Months\" compares our months with NOAA dock interviews (boats that caught one, 2015-2025).",
           "Longline boats set deep hooks far offshore and drift for miles, so they don't settle where to troll. Those areas stay listed as untested.", ""]
    for s in sorted((s for s in rules["species"] if s["group"] != "inshore"), key=lambda s: s["common_name"]):
        spot = [t for t in tests["spots"] if t["fish"] == s["id"]]
        month = {t["region"]: t["verdict"] for t in tests["months"] if t["fish"] == s["id"]}
        shown = [a for a in AREAS if s["id"] not in rare[a]]
        judged = {a for t in spot if t["verdict"] in SAY and "longline boat" not in t["data"] and "observers" not in t["data"] for a in WIDE.get(t["region"], [t["region"]])}
        out += [f"## {s['common_name']}", ""]
        for t in spot:
            if t["verdict"] in SAY:
                out.append(f"- Spots, {t['region']}: {SAY[t['verdict']]}, rank {t['value']:.2f} on {t['n']} catches ({t['data']})")
        few = sorted({t["data"] for t in spot if t["verdict"] not in SAY})
        if few:
            out.append(f"- Too few catches to judge spots: {'; '.join(few)}")
        if month:
            word = {v: [a for a in AREAS if month.get(a) == k] for k, v in (("holds", "fit"), ("wrong", "don't fit"), ("coin flip", "no pattern"), ("can't tell", "can't tell"))}
            out.append("- Months: " + "; ".join(f"{k} in {', '.join(v)}" for k, v in word.items() if v))
        mine = [change_text(c) for c in changes if c["fish"] == s["id"]] + [f"{a}: survey catches now count in the score" for a in tests["survey_added"].get(s["id"], [])]
        mine += [f"{a}: survey catches no longer count, the score does as well without" for a in tests["survey_dropped"].get(s["id"], [])]
        out.append("- **Changed:** " + ("; ".join(mine) if mine else "nothing"))
        left = [a for a in shown if a not in judged]
        out.append("- **Still untested by spot:** " + (", ".join(left) if left else "none of its areas") + ("" if month else ". Months not testable from interviews: too few catches"))
        out.append("")
    with open(os.path.join(HERE, "FISH.md"), "w", encoding="utf-8") as h:
        h.write("\n".join(out).rstrip() + "\n")


if __name__ == "__main__":
    main()
