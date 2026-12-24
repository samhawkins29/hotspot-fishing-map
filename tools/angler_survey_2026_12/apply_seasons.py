#!/usr/bin/env python3
"""Sets season values in data/hotspot-rules.json from the angler survey (2026-12-24, PR 113).

    python3 -I tools/angler_survey_2026_12/apply_seasons.py             apply (safe to run again)
    python3 -I tools/angler_survey_2026_12/apply_seasons.py --check     exit 1 if a run would change anything

Two sets: APPROVED, the 18 fish and areas that were clearly off, each looked at by hand and approved by Samuel, and
season-changes.json, the smaller misses worked out by seasons.py. APPROVED wins where both name a month.
Adds "mrip" to the season sources of each fish changed. Run tools/grade_sources.py afterwards.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "data")
SRC = "mrip"
APPROVED = {  # fish -> area -> month -> value
    "dolphinfish": {"SE": {9: 0.9, 10: 1.0, 11: 0.7}, "ECF": {7: 0.6, 8: 0.6, 10: 0.8, 11: 0.5}, "KEYS": {9: 0.7, 10: 0.5}},
    "spanish_mackerel": {"KEYS": {3: 0.5, 4: 0.1, 5: 0.1, 6: 0.1, 7: 0.1, 8: 0.1, 9: 0.1, 11: 0.9}, "BIGBEND": {6: 0.5, 7: 0.5, 8: 0.5, 11: 0.8, 12: 0.5}},
    "common_snook": {"BIGBEND": {1: 0.4, 2: 0.4, 3: 0.4, 4: 0.6, 11: 0.5, 12: 0.4}},
    "ladyfish": {"BIGBEND": {1: 0.6, 2: 0.6, 3: 0.6, 11: 0.6, 12: 0.6}},
    "bluefish": {"PAN": {5: 0.6, 6: 0.6, 7: 0.6, 8: 0.6, 9: 0.6}},
    "almaco_jack": {"SE": {7: 0.8, 8: 0.8, 9: 0.8, 10: 0.8}},
    "king_mackerel": {"SW": {3: 0.9, 5: 0.6}, "ECF": {12: 0.8, 1: 0.8}, "NE": {9: 0.6, 10: 0.5, 11: 0.5}},
    "cero": {"KEYS": {6: 0.4, 7: 0.4, 8: 0.4, 9: 0.4}},
    "hogfish": {"SW": {1: 1.0, 2: 1.0, 3: 0.5, 4: 0.5, 5: 0.5, 6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.5, 11: 1.0, 12: 1.0}},
    "sheepshead": {"SW": {4: 0.6}},
    "crevalle_jack": {"NE": {11: 0.3}},
    "blackfin_tuna": {"KEYS": {6: 0.6, 7: 0.6}},
    "jolthead_porgy": {"KEYS": {6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.5}},
}


def load(name):
    with open(name, encoding="utf-8") as h:
        return json.load(h)


def changes():
    """fish -> area -> {month: value}, both sets together."""
    out = {f: {r: dict(m) for r, m in v.items()} for f, v in APPROVED.items()}
    for f, areas in load(os.path.join(HERE, "season-changes.json")).items():
        for r, x in areas.items():
            mine = out.setdefault(f, {}).setdefault(r, {})
            for m, (was, now) in enumerate(zip(x["was"], x["survey"]), 1):
                if was != now:
                    mine.setdefault(m, now)
    return out


def main():
    paths = {k: os.path.join(DATA, k) for k in ("hotspot-rules.json", "value-sources.json")}
    files = {k: load(p) for k, p in paths.items()}
    before = {k: json.dumps(v) for k, v in files.items()}
    species = {s["id"]: s for s in files["hotspot-rules.json"]["species"]}
    todo = changes()
    for f, areas in todo.items():
        for r, months in areas.items():
            for m, v in months.items():
                species[f]["season"][r][m - 1] = v
        if species[f].get("season_basis") == "estimate":
            species[f]["season_basis"] = "mixed"
        backed = files["value-sources.json"]["fish"].setdefault(f, {}).setdefault("season", [])
        if SRC not in backed:
            backed.append(SRC)
    changed = [k for k, v in files.items() if json.dumps(v) != before[k]]
    print(sum(map(len, todo.values())), "fish and areas,", sum(len(m) for a in todo.values() for m in a.values()), "months. Files changed:", ", ".join(changed) or "none")
    if "--check" in sys.argv:
        sys.exit(bool(changed))
    for k in changed:
        with open(paths[k], "w", encoding="utf-8") as h:
            h.write(json.dumps(files[k], indent=1, ensure_ascii=False) + ("\n" if k == "hotspot-rules.json" else ""))


if __name__ == "__main__":
    main()
