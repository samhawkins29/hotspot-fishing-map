#!/usr/bin/env python3
"""Sets season values in data/hotspot-rules.json from the angler survey (2026-12-24, PR 113).

    python3 -I tools/angler_survey_2026_12/apply_seasons.py             apply (safe to run again)
    python3 -I tools/angler_survey_2026_12/apply_seasons.py --check     exit 1 if a run would change anything

Three sets: BY_HAND, the 18 fish and areas that were clearly off (Samuel asked for these) plus cobia, each looked at one by one, and
season-changes.json, the smaller misses worked out by seasons.py. BY_HAND wins where both name a month.
Last, on top of both: tools/captain_tests_2026_12/season-changes.json, the fish where captains beat the app (Samuel's pick, 2026-12-25).
Adds "mrip" to the season sources of each fish changed. Run tools/grade_sources.py afterwards.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "data")
CAPTAINS = os.path.join(HERE, "..", "captain_tests_2026_12", "season-changes.json")
SRC = "mrip"
BY_HAND = {  # fish -> area -> month -> value
    "dolphinfish": {"SE": {9: 0.9, 10: 1.0, 11: 0.7}, "ECF": {7: 0.6, 8: 0.6, 10: 0.8, 11: 0.5}, "KEYS": {9: 0.7, 10: 0.5}},
    "spanish_mackerel": {"KEYS": {3: 0.5, 4: 0.1, 5: 0.1, 6: 0.1, 7: 0.1, 8: 0.1, 9: 0.1, 11: 0.9}, "BIGBEND": {6: 0.5, 7: 0.5, 8: 0.5, 11: 0.8, 12: 0.5}},
    "common_snook": {"BIGBEND": {1: 0.4, 2: 0.4, 3: 0.4, 4: 0.6, 11: 0.5, 12: 0.4}},
    "ladyfish": {"BIGBEND": {1: 0.6, 2: 0.6, 3: 0.6, 11: 0.6, 12: 0.6}},
    "bluefish": {"PAN": {5: 0.6, 6: 0.6, 7: 0.6, 8: 0.6, 9: 0.6, 10: 0.5}},
    "almaco_jack": {"SE": {7: 0.8, 8: 0.8, 9: 0.8, 10: 0.8}},
    "king_mackerel": {"SW": {3: 0.9, 5: 0.6}, "ECF": {12: 0.8, 1: 0.8}, "NE": {9: 0.6, 10: 0.5, 11: 0.5}},
    "cero": {"KEYS": {6: 0.4, 7: 0.4, 8: 0.4, 9: 0.4}},
    "hogfish": {"SW": {1: 1.0, 2: 1.0, 3: 0.5, 4: 0.5, 5: 0.5, 6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.5, 11: 1.0, 12: 1.0}},
    "sheepshead": {"SW": {4: 0.6}},
    "crevalle_jack": {"NE": {11: 0.3}},
    "blackfin_tuna": {"KEYS": {6: 0.6, 7: 0.6}},
    "jolthead_porgy": {"KEYS": {6: 0.5, 7: 0.5, 8: 0.5, 9: 0.5, 10: 0.5}},
    # Compared between areas too: ocean trips that caught one, November to January, 4-5% in NE and ECF, 2% in KEYS and SW, under 1% in SE all year
    "cobia": {"NE": {1: 0.4, 11: 0.5, 12: 0.5}, "ECF": {7: 0.7, 9: 0.6, 10: 0.5, 11: 0.8}, "SE": {1: 0.5, 2: 0.5, 3: 0.5, 4: 0.5, 5: 0.5, 9: 0.4, 10: 0.4, 12: 0.5},
              "KEYS": {1: 0.6, 2: 0.5, 3: 0.5, 4: 0.4, 5: 0.4, 9: 0.4, 10: 0.5, 11: 0.6, 12: 0.6}, "SW": {3: 0.4, 11: 0.7, 12: 0.6}, "PAN": {10: 0.5}},
}
TEXT = {  # the season line on the card, where the old one no longer fits
    "king_mackerel": "All year off southeast Florida and winter in the Keys; spring and fall runs on the west coast; summer up north.",
    "dolphinfish": "Run north through Florida in spring and early summer, peaking Apr-Jun off east-central and northeast Florida; good into October off southeast Florida; summer offshore in the Panhandle.",
    "cero": "A tropical reef mackerel found year-round in the Keys, slow June to September, and less often in SE Florida.",
    "cobia": "Winter off Cape Canaveral and in the Keys, a small spring peak off St. Lucie to Jupiter as fish run south and on into the Keys and up the Gulf coast, then summer on wrecks and reefs. Anglers catch few off southeast Florida at any time.",
}

CAPTAIN_TEXT = {
    "tripletail": "Mainly spring through fall; off Cape Canaveral best November to January in the ocean, good again in March and slow May to September. Some stay through winter in the Keys and south Florida.",
    "black_sea_bass": "Year-round; most common off NE Florida, where November to March is best.",
    "gray_triggerfish": "On offshore hard bottom year-round; off NE Florida anglers do best September and October.",
    "blackfin_tuna": "Year-round off SE Florida and the Keys: best August to October in the Keys, with bigger fish in May off SE Florida. Year-round at the Gulf Stream edge farther north, best spring to fall.",
    "gag": "Present year-round, with females moving to the shelf edge to spawn in Feb-Mar and back to nearer reefs later. Off southwest Florida anglers find the most November to March, so check that the season is open before you keep one.",
    "little_tunny": "Year-round in south Florida, best June to August off SE Florida; fall and early winter off the Panhandle; fall through spring on the west coast.",
    "common_snook": "Year-round in south Florida; summer is the time for passes and inlets, winter for deep canals and creeks. Southwest Florida is best April to June and in September and October. Range is creeping north.",
}


def load(name):
    with open(name, encoding="utf-8") as h:
        return json.load(h)


def changes():
    """fish -> area -> {month: value}, both sets together."""
    out = {f: {r: dict(m) for r, m in v.items()} for f, v in BY_HAND.items()}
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
    for f, areas in load(os.path.join(HERE, "season-before.json")).items():      # start clean, so a correction that was dropped goes back
        if f in todo:
            species[f]["season"] = areas
    for f, areas in todo.items():
        for r, months in areas.items():
            for m, v in months.items():
                species[f]["season"][r][m - 1] = v
        if f in TEXT:
            species[f]["why"]["season"] = TEXT[f]
        if species[f].get("season_basis") == "estimate":
            species[f]["season_basis"] = "mixed"
        backed = files["value-sources.json"]["fish"].setdefault(f, {}).setdefault("season", [])
        if SRC not in backed:
            backed.append(SRC)
    for f, areas in load(CAPTAINS).items():
        for r, x in areas.items():
            if x["now"] == x["was"]:
                continue
            species[f]["season"][r] = x["now"]
            species[f]["why"]["season"] = CAPTAIN_TEXT[f]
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
