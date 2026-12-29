#!/usr/bin/env python3
"""Puts the Panhandle settings and the deep rigs in the app (December 2026).

    python3 -I tools/panhandle_2026_12/apply.py             apply (safe to run again)
    python3 -I tools/panhandle_2026_12/apply.py --check     exit 1 if a run would change anything
    python3 -I tools/panhandle_2026_12/apply.py --undo      put the old settings back, take the rigs off (texts and sources stay)

Stops if a setting is neither the old value nor the new one: somebody changed it since, so look before overwriting.
It sits on top of tools/catch_tests_2026_12/apply.py. Run tools/grade_sources.py afterwards.
"""
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("base", os.path.join(HERE, "..", "catch_tests_2026_12", "apply.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
MAP = "data/structures.json"


def main():
    undo = "--undo" in sys.argv
    plan, own, rigs = (base.load("tools/panhandle_2026_12/" + n) for n in ("changes.json", "sources.json", "platforms.json"))
    files = {n: base.load(n) for n in (base.RULES, base.VALUES, base.REVIEWS, base.TIERS, MAP)}
    before = {n: json.dumps(v) for n, v in files.items()}
    rules = files[base.RULES]
    species = {s["id"]: s for s in rules["species"]}
    regions = rules["regional_species"]["regions"]
    for c in plan["changes"]:
        fish, keys = c["fish"], c["set"].split(".")
        was, now = (c["new"], c["old"]) if undo else (c["old"], c["new"])
        have = base.tier_now(regions, keys[1], fish) if keys[0] == "tier" else base.get(species[fish], keys)
        if have not in (was, now):
            sys.exit(f"{fish} {c['set']} is {have}, expected {was} or {now}: somebody changed it since, so look first")
        if have == now:
            continue
        if keys[0] == "tier":
            regions[keys[1]][was].remove(fish)
            regions[keys[1]][now].append(fish)
            files[base.TIERS]["tiers"][keys[1]][fish] = now
        else:
            base.put(species[fish], keys, now)
            if c["factor"] == "season" and species[fish].get("season_basis") == "estimate":
                species[fish]["season_basis"] = "mixed"
    for r in rules["regions"]:
        if r["id"] in plan["more_boxes"]:
            r.pop("more_boxes", None)
            if not undo:
                r["more_boxes"] = plan["more_boxes"][r["id"]]
    ids = {f["properties"]["id"] for f in rigs["features"]}
    kept = [f for f in files[MAP]["features"] if f["properties"]["id"] not in ids]
    files[MAP]["features"] = kept + ([] if undo else rigs["features"])
    files[MAP]["metadata"]["count"] = len(files[MAP]["features"])
    if not undo:
        files[base.REVIEWS]["sources"].update(own)
        for c in plan["changes"]:
            if c["factor"]:
                backed = files[base.VALUES]["fish"].setdefault(c["fish"], {}).setdefault(c["factor"], [])
                backed.extend(s for s in c["sources"] if s not in backed)
        for fish, lines in plan["card_text"].items():
            for where, text in lines.items():
                region, _, kind = where.rpartition(".")
                base.put(species[fish], ["why_by_region", region, kind], text)
    changed = [n for n, v in files.items() if json.dumps(v) != before[n]]
    print(len(plan["changes"]), "settings,", len(ids), "rigs. Files changed:", ", ".join(changed) or "none")
    if "--check" in sys.argv:
        sys.exit(bool(changed))
    for n in changed:
        path = os.path.join(base.ROOT, n)
        with open(path, encoding="utf-8") as h:
            end = "\n" if h.read().endswith("\n") else ""
        look = {"separators": (",", ":")} if n == MAP else {"indent": 1}
        with open(path, "w", encoding="utf-8") as h:
            h.write(json.dumps(files[n], ensure_ascii=False, **look) + end)


if __name__ == "__main__":
    main()
