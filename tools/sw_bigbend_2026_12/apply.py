#!/usr/bin/env python3
"""Puts the settings in changes.json (Southwest Florida and the Big Bend, Dec 29, 2026) into the scoring files.

    python3 -I tools/sw_bigbend_2026_12/apply.py             apply (safe to run again)
    python3 -I tools/sw_bigbend_2026_12/apply.py --check     exit 1 if a run would change anything
    python3 -I tools/sw_bigbend_2026_12/apply.py --undo      put the old settings back (card text and sources stay)

Stops if a setting is neither the old value nor the new one: somebody changed it since, so look before overwriting.
Goes after tools/catch_tests_2026_12/apply.py. Run tools/grade_sources.py afterwards.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
RULES, VALUES = "data/hotspot-rules.json", "data/value-sources.json"
INSHORE = "data/inshore-rules.json"
TIERS = "tools/regional_lists_2026_12_21/regional_tiers.json"


def load(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as h:
        return json.load(h)


def step(node, k):
    return node[int(k)] if isinstance(node, list) else (node or {}).get(k)


def get(node, keys):
    for k in keys:
        node = step(node, k)
    return node


def put(node, keys, value):
    for k in keys[:-1]:
        if step(node, k) is None:
            node[k] = {}
        node = step(node, k)
    if isinstance(node, list):
        node[int(keys[-1])] = value
    elif value is None:
        node.pop(keys[-1], None)
    else:
        node[keys[-1]] = value


def main():
    undo = "--undo" in sys.argv
    plan = load("tools/sw_bigbend_2026_12/changes.json")
    files = {n: load(n) for n in (RULES, VALUES, TIERS, INSHORE)}
    before = {n: json.dumps(v) for n, v in files.items()}
    rules = files[RULES]
    species = {s["id"]: s for s in rules["species"]}
    regions = rules["regional_species"]["regions"]

    def pick(old, new, have, what):
        was, now = (new, old) if undo else (old, new)
        if have not in (was, now):
            sys.exit(f"{what} is {have}, expected {was} or {now}: somebody changed it since, so look first")
        return None if have == now else (was, now)

    a = plan["area"]
    sw = next(r for r in rules["regions"] if r["id"] == "SW")
    if pick(a["SW"]["old"], a["SW"]["new"], sw["bbox"], "Southwest box"):
        sw["bbox"] = a["SW"]["old" if undo else "new"]
    boxes = [b for b in rules["region_assignment"]["exclude_boxes"] if b["name"] != a["exclude"]["name"]]
    rules["region_assignment"]["exclude_boxes"] = boxes if undo else boxes + [a["exclude"]]
    for c in plan["changes"]:
        fish, keys = c["fish"], c["set"].split(".")
        if keys[0] == "tier":
            have = next((t for t in ("common", "occasional", "rare") if fish in regions[keys[1]].get(t, [])), None)
            move = pick(c["old"], c["new"], have, f"{fish} {c['set']}")
            if move:
                regions[keys[1]][move[0]].remove(fish)
                regions[keys[1]][move[1]].append(fish)
                files[TIERS]["tiers"][keys[1]][fish] = move[1]
            continue
        move = pick(c["old"], c["new"], get(species[fish], keys), f"{fish} {c['set']}")
        if move:
            put(species[fish], keys, move[1])
            if c["factor"] == "season" and species[fish].get("season_basis") == "estimate":
                species[fish]["season_basis"] = "mixed"
    for c in plan["inshore"]:
        node = files[INSHORE]["species"][c["fish"]]
        move = pick(c["old"], c["new"], get(node, ["season_by_region", c["region"]]), f"{c['fish']} inshore season {c['region']}")
        if move:
            put(node, ["season_by_region", c["region"]], move[1])
    if not undo:
        for c in plan["changes"]:
            if c["factor"]:
                backed = files[VALUES]["fish"].setdefault(c["fish"], {}).setdefault(c["factor"], [])
                backed.extend(s for s in c["sources"] if s not in backed)
        for fish, lines in plan["card_text"].items():
            for where, text in lines.items():
                region, kind = where.split(".")
                put(species[fish], ["why_by_region", region, kind], text)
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
