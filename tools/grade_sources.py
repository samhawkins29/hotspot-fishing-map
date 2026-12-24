#!/usr/bin/env python3
"""Rate every source behind a fish value, with the same A to F grades the tips use.

Reads  data/source-reviews.json   (hand-kept: what kind of source, was it read, where was the study done)
       data/hotspot-rules.json    (fish and factor weights)
       data/value-sources.json    (hand-kept: which sources back each value of each fish)
       data/source-match.json     (hand-kept: how the water in a study from elsewhere compares with ours)
       data/florida-waters.json   (built by tools/florida_waters.py: our water temperatures)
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

KIND = {"survey": 55, "paper": 50, "report": 45, "agency": 35, "university": 30, "maker": 25, "magazine": 10, "charter": 10, "store": 5, "forum": 5}
READ = {"yes": 20, "part": 10, "no": -15, "unread": -40}
# "range" is a review of the fish everywhere it lives, our waters included. A study from one other place ("atlantic",
# "elsewhere") gets no area points of its own: it earns up to MATCH_MAX from how well its water matches ours.
AREA = {"florida": 20, "southeast": 15, "range": 0, "atlantic": 0, "elsewhere": 0}
AWAY = ("atlantic", "elsewhere")
MATCH_MAX = 15
LINK = 5
GRADES = [(80, "A"), (60, "B"), (40, "C"), (20, "D"), (0, "F")]  # the same cut-offs as tools/grade_tips.py
USE_AT = 40       # a source under this backs nothing, as with tips
SECOND = 5        # each further usable source for the same value
CONDITIONS = ("surface_temp_f", "bottom_temp_f", "depth_ft", "bottom", "season", "currents", "water_color")
FIT = {"yes": 1, "part": 0.5, "no": 0}
# the condition a value is about: it has to be compared, and it can't be a "no". Any one of them will do.
ABOUT = {"sst": ("surface_temp_f", "bottom_temp_f"), "depth": ("depth_ft",), "structure": ("bottom",),
         "front": ("surface_temp_f", "currents"), "slope": ("depth_ft", "bottom"), "chlorophyll": ("water_color",)}
MIN_COMPARED = 2
FACTORS = {"sst": "sst", "depth": "depth", "structure": "struct", "front": "front", "chlorophyll": "chl", "slope": "slope"}


def load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


def points(s):
    return max(0, min(100, KIND[s["kind"]] + READ[s["read"]] + AREA[s["area"]] + (LINK if s.get("url") else 0)))


def grade_of(p):
    return next(g for cut, g in GRADES if p >= cut)


def overlap(there, here):
    """yes, part or no: how much of the study's range we have too."""
    lo, hi = max(there[0], here[0]), min(there[1], here[1])
    if hi < lo:
        return "no"
    share = (hi - lo) / (there[1] - there[0]) if there[1] > there[0] else 1
    return "yes" if share >= 0.75 else "part" if share >= 0.25 else "no"


def our_surface(waters, regions, months):
    rows = [waters["surface_temp_f"]["regions"][r][m - 1] for r in regions for m in months or range(1, 13)]
    return [min(x[0] for x in rows), max(x[1] for x in rows)]


def compare(m, waters):
    """One study and fish against our water: {condition: yes, part or no}. Stops on a record that contradicts itself."""
    out, name = {}, f"{m['source']} / {m['fish']}"
    for k, c in m["conditions"].items():
        if k not in CONDITIONS:
            sys.exit(f"{name}: unknown condition {k}")
        here = c.get("here")
        if k == "surface_temp_f" and here is None:
            here = our_surface(waters, m["florida"], c.get("months"))
        if here is not None and "here" in c and not c.get("here_src"):
            sys.exit(f"{name}: {k} says what ours is like with no here_src")
        numbers = isinstance(c["there"], list) and isinstance(here, list)
        if not numbers and not (c.get("match") and c.get("how") and here):
            sys.exit(f"{name}: {k} needs here, match and how")
        out[k] = overlap(c["there"], here) if numbers else c["match"]
        if numbers and c.get("match", out[k]) != out[k]:
            sys.exit(f"{name}: {k} says {c['match']}, the numbers say {out[k]}")
    return out


def match_points(fit, value):
    """Points for a value from a study elsewhere, or None when it hasn't been shown to apply here."""
    if len(fit) < MIN_COMPARED or not any(fit.get(k, "no") != "no" for k in ABOUT[value]):
        return None
    return round(MATCH_MAX * sum(FIT[v] for v in fit.values()) / len(fit))


def trust_of(ids, pts):
    """0 to 1: the best usable source, a little more for each further one. No usable source: 0."""
    use = sorted((pts[i] for i in ids if pts[i] >= USE_AT), reverse=True)
    return min(100, use[0] + SECOND * (len(use) - 1)) / 100 if use else 0


def build():
    reviews, rules, values = load("source-reviews.json")["sources"], load("hotspot-rules.json"), load("value-sources.json")["fish"]
    pts = {i: points(s) for i, s in reviews.items()}
    waters = load("florida-waters.json")
    fits = {(m["source"], m["fish"]): compare(m, waters) for m in load("source-match.json")["matches"]}
    for (i, sid) in fits:
        if reviews[i]["area"] not in AWAY or sid not in values:
            sys.exit(f"{i} / {sid}: only a study from elsewhere, for a fish in the app, needs a match")

    def value_points(sid, value, i):
        if reviews[i]["area"] not in AWAY:
            return pts[i]
        more = match_points(fits.get((i, sid), {}), value)
        return 0 if more is None else min(100, pts[i] + more)

    fish = {}
    for sp in rules["species"]:
        v = values[sp["id"]]
        fish[sp["id"]] = {k: round(trust_of(v.get(k, []), {i: value_points(sp["id"], k, i) for i in v.get(k, [])}), 2) for k in FACTORS}
    return {
        "about": "Built by tools/grade_sources.py from source-reviews.json and value-sources.json. Do not edit by hand.",
        "sources": {i: {"grade": grade_of(p), "score": p} for i, p in pts.items()},
        "matches": {f"{i} / {sid}": fit for (i, sid), fit in sorted(fits.items())},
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
