#!/usr/bin/env python3
"""Puts the Destin science facts (facts.json) and the Panhandle settings that held up (changes.json) in the app. See README.md.

    python3 -I tools/destin_science_2026_12/apply.py             apply (safe to run again: it only adds what is missing)
    python3 -I tools/destin_science_2026_12/apply.py --check     exit 1 if a run would change anything
    python3 -I tools/destin_science_2026_12/apply.py --undo      put the old settings back (card lines and sources stay)

Stops if a setting is neither the old value nor the new one: somebody changed it since, so look before overwriting.
No new source is put behind a depth or temperature value, because that would move scores outside the Panhandle.
Then: grade_sources.py, grade_tips.py, build_fish_guide.py, build_slow_bite.py, build_species_docs.py --cards, check_fish_files.py.
"""
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
spec = importlib.util.spec_from_file_location("base", os.path.join(HERE, "..", "catch_tests_2026_12", "apply.py"))
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
GUIDE = "data/fish-guide.json"


def main():
    undo = "--undo" in sys.argv
    plan, book = (base.load("tools/destin_science_2026_12/" + n) for n in ("changes.json", "facts.json"))
    files = {n: base.load(n) for n in (base.RULES, base.VALUES, base.REVIEWS, GUIDE)}
    before = {n: json.dumps(v) for n, v in files.items()}
    species = {s["id"]: s for s in files[base.RULES]["species"]}
    values, guide = files[base.VALUES]["fish"], files[GUIDE]["fish"]

    def back(fish, factor, ids):
        have = values.setdefault(fish, {}).setdefault(factor, [])
        have.extend(s for s in ids if s not in have)

    for c in plan["changes"]:
        was, now = (c["new"], c["old"]) if undo else (c["old"], c["new"])
        keys = c["set"].split(".")
        have = base.get(species[c["fish"]], keys)
        if have not in (was, now):
            sys.exit(f"{c['fish']} {c['set']} is {have}, expected {was} or {now}: somebody changed it since, so look first")
        base.put(species[c["fish"]], keys, now)
        if keys[0] == "season" and not undo:
            back(c["fish"], "season", c["sources"])
    if undo:
        for fish, text in plan["card_text"].items():
            if base.get(species[fish], ["why_by_region", "PAN", "season"]) == text:
                base.put(species[fish], ["why_by_region", "PAN", "season"], None)
    else:
        for sid, s in book["sources"].items():
            files[base.REVIEWS]["sources"].setdefault(sid, s)
        for fish, text in plan["card_text"].items():
            base.put(species[fish], ["why_by_region", "PAN", "season"], text)
        for r in book["rewrite"]:
            for e in guide[r["fish"]][r["part"]]:
                if e["text"] == r["old"]:
                    e.update({k: r[k] for k in ("text", "src", "months") if k in r})
        for f in book["facts"]:
            lines = guide[f["fish"]].setdefault(f["part"], [])
            if all(e["text"] != f["text"] for e in lines):
                lines.append({**({"months": f["months"]} if f.get("months") else {}), "regions": f["regions"], "text": f["text"], "src": [f["src"]]})
        for s in book["spawning"]:
            sp = species[s["fish"]]["spawning"]
            if s["add"] not in sp["where"]:
                sp["where"] = sp["where"].replace(s["replace"], s["add"]) if s.get("replace") in (sp["where"],) else f"{sp['where']} {s['add']}"
            if s.get("months"):
                sp["months"] = s["months"]
            back(s["fish"], "spawning", s["src"])
    changed = [n for n, v in files.items() if json.dumps(v) != before[n]]
    print(len(plan["changes"]), "settings,", len(book["facts"]), "card lines. Files changed:", ", ".join(changed) or "none")
    if "--check" in sys.argv:
        sys.exit(bool(changed))
    for n in changed:
        path = os.path.join(base.ROOT, n)
        with open(path, encoding="utf-8") as h:
            end = "\n" if h.read().endswith("\n") else ""
        with open(path, "w", encoding="utf-8") as h:
            h.write(json.dumps(files[n], ensure_ascii=False, indent=1) + end)


if __name__ == "__main__":
    main()
