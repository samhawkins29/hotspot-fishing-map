#!/usr/bin/env python3
"""Put the angler survey's best months and size differences on the fish cards (data/fish-guide.json). Safe to run again.

    python3 -I tools/angler_survey_2026_12/apply.py    # after build.py; then grade_sources.py, build_fish_guide.py, build_species_docs.py

Months: only pairs with `best` months (see build.py) caught on at least 1% of trips then. Sizes: only when one water's kept fish
average at least 1 in and 8% longer than another's, by more than 3 standard errors.
CLOSED fish get no months: their closed seasons decide when people fish for them, or let interviewers see the fish.
"""
import importlib.util
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
SRC = "mrip"
CLOSED = {"gag", "red_grouper", "black_grouper", "scamp", "red_snapper", "gray_triggerfish", "greater_amberjack", "hogfish", "common_snook", "southern_flounder", "gulf_flounder"}
GULF = {"KEYS", "SW", "BIGBEND", "PAN"}   # NOAA draws the line at 10 miles there, 3 on the Atlantic side
MON = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def span(months):
    """[1, 2, 9, 12] -> 'Dec-Feb and Sep'"""
    runs = []
    for m in months:
        if runs and runs[-1][-1] == m - 1:
            runs[-1].append(m)
        else:
            runs.append([m])
    if len(runs) > 1 and runs[0][0] == 1 and runs[-1][-1] == 12:
        runs[0] = runs.pop() + runs[0]
    return " and ".join(MON[r[0] - 1] + ("-" + MON[r[-1] - 1] if len(r) > 1 else "") for r in runs)


def pct(x):
    return "under 1%" if x < 0.95 else f"{x:.0f}%"


def place(water, region):
    miles = 10 if region in GULF else 3
    return {"inland": "in bays and rivers", "near": f"inside {miles} miles", "off": f"past {miles} miles"}[water]


def main():
    spec = importlib.util.spec_from_file_location("guide", os.path.join(TOOLS, "build_fish_guide.py"))
    guide = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(guide)
    g = guide.load("fish-guide.json")
    with open(os.path.join(HERE, "angler-survey.json"), encoding="utf-8") as h:
        survey = json.load(h)["fish"]
    n = {"year": 0, "bigger": 0}
    for f, entry in g["fish"].items():
        for part in n:
            if part in entry:
                entry[part] = [e for e in entry[part] if e["src"] != [SRC]]
        for region, x in survey.get(f, {}).items():
            best = x.get("best")
            if best and f not in CLOSED:
                hi = [x["pct"][m - 1] for m in best]
                rest = [p for m, p in enumerate(x["pct"], 1) if p is not None and m not in best]
                a, b = sum(hi) / len(hi), sum(rest) / len(rest)
                if a >= 1:
                    text = f"Best in {span(best)}: anglers caught them on {pct(a)} of {'trips' if x['water'] == 'inland' else 'boat trips'} {place(x['water'], region)}, against {pct(b)} the rest of the year."
                    entry.setdefault("year", []).append({"months": best, "regions": [region], "text": text, "src": [SRC]})
                    n["year"] += 1
            kept = sorted(x.get("kept", {}).items(), key=lambda q: q[1]["avg_in"])
            if len(kept) > 1:
                (lw, lo), (hw, hi) = kept[0], kept[-1]
                d = hi["avg_in"] - lo["avg_in"]
                if d >= max(1, 0.08 * lo["avg_in"]) and d > 3 * (hi["se"] ** 2 + lo["se"] ** 2) ** 0.5:
                    text = f"Fish {place(hw, region)}: kept ones averaged {hi['avg_in']:g} inches to the fork there, against {lo['avg_in']:g} inches {place(lw, region)}."
                    entry.setdefault("bigger", []).append({"regions": [region], "text": text, "src": [SRC]})
                    n["bigger"] += 1
        for part in n:
            if part in entry and not entry[part]:
                del entry[part]
    with open(os.path.join(TOOLS, "..", "data", "fish-guide.json"), "w", encoding="utf-8") as h:
        h.write(guide.dump(g))
    print(n)


if __name__ == "__main__":
    main()
