#!/usr/bin/env python3
"""Puts the months in changes.json (Space Coast and Southeast, Dec 29, 2026) into the scoring files.

    python3 -I tools/east_coast_2026_12/apply.py             apply (safe to run again)
    python3 -I tools/east_coast_2026_12/apply.py --check     exit 1 if a run would change anything
    python3 -I tools/east_coast_2026_12/apply.py --undo      put the old months back (card text and sources stay)

Stops if a setting is neither the old value nor the new one: somebody changed it since, so look before overwriting. Run tools/grade_sources.py afterwards.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
RULES, VALUES, TIERS = "data/hotspot-rules.json", "data/value-sources.json", "tools/regional_lists_2026_12_21/regional_tiers.json"


def main():
    undo = "--undo" in sys.argv
    plan = json.load(open(os.path.join(HERE, "changes.json"), encoding="utf-8"))
    files = {n: json.load(open(os.path.join(ROOT, n), encoding="utf-8")) for n in (RULES, VALUES, TIERS)}
    before = {n: json.dumps(v) for n, v in files.items()}
    species = {s["id"]: s for s in files[RULES]["species"]}
    regions = files[RULES]["regional_species"]["regions"]
    for c in plan["changes"]:
        fish, (kind, reg, *month) = c["fish"], c["set"].split(".")
        was, now = (c["new"], c["old"]) if undo else (c["old"], c["new"])
        row = species[fish]["season"][reg]
        have = next(t for t in regions[reg] if fish in regions[reg][t]) if kind == "tier" else row[int(month[0])]
        if have not in (was, now):
            sys.exit(f"{fish} {c['set']} is {have}, expected {was} or {now}: somebody changed it since, so look first")
        if have == now:
            continue
        if kind == "tier":
            regions[reg][was].remove(fish)
            regions[reg][now].append(fish)
            files[TIERS]["tiers"][reg][fish] = now
        else:
            row[int(month[0])] = now
            if species[fish].get("season_basis") == "estimate":
                species[fish]["season_basis"] = "mixed"
    if not undo:
        for c in plan["changes"]:
            if c["factor"]:
                backed = files[VALUES]["fish"].setdefault(c["fish"], {}).setdefault(c["factor"], [])
                backed.extend(s for s in c["sources"] if s not in backed)
        for fish, lines in plan["card_text"].items():
            for where, text in lines.items():
                reg, kind = where.split(".")
                species[fish].setdefault("why_by_region", {}).setdefault(reg, {})[kind] = text
    changed = [n for n, v in files.items() if json.dumps(v) != before[n]]
    print(len(plan["changes"]), "settings. Files changed:", ", ".join(changed) or "none")
    if "--check" in sys.argv:
        sys.exit(bool(changed))
    for n in changed:
        with open(os.path.join(ROOT, n), encoding="utf-8") as h:
            old = h.read()
        with open(os.path.join(ROOT, n), "w", encoding="utf-8") as h:
            h.write(json.dumps(files[n], indent=1, ensure_ascii=False) + ("\n" if old.endswith("\n") else ""))


main()
