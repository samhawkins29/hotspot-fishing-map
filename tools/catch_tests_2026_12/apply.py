#!/usr/bin/env python3
"""Puts the settings in changes.json into the scoring files (December 2026 catch tests).

    python3 -I tools/catch_tests_2026_12/apply.py             apply (safe to run again)
    python3 -I tools/catch_tests_2026_12/apply.py --check     exit 1 if a run would change anything
    python3 -I tools/catch_tests_2026_12/apply.py --undo      put the old settings back (card text and sources stay)

Stops if a setting is neither the old value nor the new one: somebody changed it since, so look before overwriting.
This one goes last: it sits on top of tools/angler_survey_2026_12/apply_seasons.py. Run tools/grade_sources.py afterwards.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
RULES, VALUES, REVIEWS = "data/hotspot-rules.json", "data/value-sources.json", "data/source-reviews.json"
TIERS = "tools/regional_lists_2026_12_21/regional_tiers.json"
TIER_NAMES = ("common", "occasional", "rare")


def load(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as h:
        return json.load(h)


def get(node, keys):
    for k in keys:
        node = node[int(k)] if isinstance(node, list) else (node or {}).get(k)
        if node is None:
            return None
    return node


def put(node, keys, value):
    for k in keys[:-1]:
        if isinstance(node, list):
            node = node[int(k)]
        else:
            if node.get(k) is None:
                node[k] = {}
            node = node[k]
    if value is None:
        node.pop(keys[-1], None)
    else:
        node[keys[-1]] = value


def tier_now(regions, region, fish):
    return next((t for t in TIER_NAMES if fish in regions[region].get(t, [])), None)


def main():
    undo = "--undo" in sys.argv
    plan, own = load("tools/catch_tests_2026_12/changes.json"), load("tools/catch_tests_2026_12/sources.json")
    files = {n: load(n) for n in (RULES, VALUES, REVIEWS, TIERS)}
    before = {n: json.dumps(v) for n, v in files.items()}
    species = {s["id"]: s for s in files[RULES]["species"]}
    regions = files[RULES]["regional_species"]["regions"]
    for c in plan["changes"]:
        fish, keys = c["fish"], c["set"].split(".")
        was, now = (c["new"], c["old"]) if undo else (c["old"], c["new"])
        have = tier_now(regions, keys[1], fish) if keys[0] == "tier" else get(species[fish], keys)
        if have not in (was, now):
            sys.exit(f"{fish} {c['set']} is {have}, expected {was} or {now}: somebody changed it since, so look first")
        if have == now:
            continue
        if keys[0] == "tier":
            regions[keys[1]][was].remove(fish)
            regions[keys[1]][now].append(fish)
            files[TIERS]["tiers"][keys[1]][fish] = now
        else:
            put(species[fish], keys, now)
            if c["factor"] == "season" and species[fish].get("season_basis") == "estimate":
                species[fish]["season_basis"] = "mixed"
    if not undo:
        files[REVIEWS]["sources"].update(own)
        for c in plan["changes"]:
            if not c["factor"]:
                continue
            backed = files[VALUES]["fish"].setdefault(c["fish"], {}).setdefault(c["factor"], [])
            backed.extend(s for s in c["sources"] if s not in backed)
        for fish, lines in plan["card_text"].items():
            for where, text in lines.items():
                region, _, kind = where.rpartition(".")
                put(species[fish], ["why_by_region", region, kind] if region else ["why", kind], text)
    changed = [n for n, v in files.items() if json.dumps(v) != before[n]]
    print(len(plan["changes"]), "settings. Files changed:", ", ".join(changed) or "none")
    if "--check" in sys.argv:
        sys.exit(bool(changed))
    for n in changed:
        with open(os.path.join(ROOT, n), encoding="utf-8") as h:
            old = h.read()
        with open(os.path.join(ROOT, n), "w", encoding="utf-8") as h:
            h.write(json.dumps(files[n], indent=1, ensure_ascii=False) + ("\n" if old.endswith("\n") else ""))


if __name__ == "__main__":
    main()
