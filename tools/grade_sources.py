#!/usr/bin/env python3
"""Rate every source behind a fish value, with the same A to F grades the tips use.

Reads  data/source-reviews.json   (hand-kept: what kind of source, was it read, where was the study done)
       data/hotspot-rules.json    (fish and factor weights)
       data/value-sources.json    (hand-kept: which sources back each value of each fish)
Writes data/source-grades.json    (a grade per source, and how far each value of each fish can be trusted)

Run:   python3 -I tools/grade_sources.py            # write grades, print a summary
       python3 -I tools/grade_sources.py --check    # exit 1 if data/source-grades.json is out of date
       python3 -I tools/grade_sources.py --gaps     # list every scored value with no source

Every source starts at 0. Points and reasons: docs/SOURCE-RATINGS.md. Keep the two in step.
The score uses `trust` (js/hotspot-engine.js): a factor with no source counts half as much as one with a perfect source.
"""
import json
import os
import sys
from collections import Counter

DATA = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data")
OUT = os.path.join(DATA, "source-grades.json")

KIND = {"survey": 55, "paper": 50, "report": 45, "agency": 35, "university": 30, "magazine": 10, "charter": 10, "forum": 5}
READ = {"yes": 20, "part": 10, "no": -15, "unread": -40}
AREA = {"florida": 20, "southeast": 15, "atlantic": 5, "elsewhere": 0}
LINK = 5
GRADES = [(80, "A"), (60, "B"), (40, "C"), (20, "D"), (0, "F")]  # the same cut-offs as tools/grade_tips.py
USE_AT = 40       # a source under this backs nothing, as with tips
SECOND = 5        # each further usable source for the same value
FACTORS = {"sst": "sst", "depth": "depth", "structure": "struct", "front": "front", "chlorophyll": "chl", "slope": "slope"}


def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def points(s):
    return max(0, min(100, KIND[s["kind"]] + READ[s["read"]] + AREA[s["area"]] + (LINK if s.get("url") else 0)))


def grade_of(p):
    return next(g for cut, g in GRADES if p >= cut)


def trust_of(ids, pts):
    """0 to 1: the best usable source, a little more for each further one. No usable source: 0."""
    use = sorted((pts[i] for i in ids if pts[i] >= USE_AT), reverse=True)
    return min(100, use[0] + SECOND * (len(use) - 1)) / 100 if use else 0


def build():
    reviews, rules, values = load("source-reviews.json")["sources"], load("hotspot-rules.json"), load("value-sources.json")["fish"]
    pts = {i: points(s) for i, s in reviews.items()}
    fish = {}
    for sp in rules["species"]:
        v = values[sp["id"]]
        fish[sp["id"]] = {k: round(trust_of(v.get(k, []), pts), 2) for k in FACTORS}
    return {
        "about": "Built by tools/grade_sources.py from source-reviews.json and value-sources.json. Do not edit by hand.",
        "sources": {i: {"grade": grade_of(p), "score": p} for i, p in pts.items()},
        "trust": fish,
    }


def scored(sp, defaults):
    """Factors that really count for this fish."""
    w = {**defaults.get(sp["group"], {}), **(sp.get("weights") or {})}
    if sp.get("uses_sst_for_scoring") is False or (sp.get("sst_c") or {}).get("min") is None:
        w["sst"] = 0
    if not (sp.get("chlorophyll") or {}).get("preferred_mg_m3"):
        w["chl"] = 0
    if not (sp.get("slope") or {}).get("target"):
        w["slope"] = 0
    return [k for k, short in FACTORS.items() if w.get(short, 0) > 0]


def main():
    out = build()
    text = json.dumps(out, indent=1, ensure_ascii=False) + "\n"
    if "--check" in sys.argv:
        with open(OUT, encoding="utf-8") as f:
            if f.read() != text:
                sys.exit("data/source-grades.json is out of date: run python3 -I tools/grade_sources.py")
        print("source grades are up to date")
        return
    if "--gaps" not in sys.argv:
        with open(OUT, "w", encoding="utf-8") as f:
            f.write(text)
    rules = load("hotspot-rules.json")
    print("sources:", dict(sorted(Counter(s["grade"] for s in out["sources"].values()).items())))
    have, total = Counter(), Counter()
    for sp in rules["species"]:
        gaps = []
        for k in scored(sp, rules["scoring"]["group_default_weights"]):
            total[k] += 1
            if out["trust"][sp["id"]][k]:
                have[k] += 1
            else:
                gaps.append(k)
        if "--gaps" in sys.argv and gaps:
            print(f"  {sp['id']:<26} {', '.join(gaps)}")
    print("scored values with a usable source:", ", ".join(f"{k} {have[k]} of {total[k]}" for k in total))


if __name__ == "__main__":
    main()
