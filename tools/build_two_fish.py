#!/usr/bin/env python3
"""Refresh the source list inside data/two-fish.json (labels, links and A to F grades), as tools/build_slow_bite.py does for the
slow-bite lines. The `ways` and `trade` lines are hand-kept: one way of fishing that gives a shot at more than one fish.

Run:   python3 -I tools/build_two_fish.py            # after tools/grade_sources.py and tools/grade_tips.py
       python3 -I tools/build_two_fish.py --check    # exit 1 if the table is out of date
"""
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "data", "two-fish.json")
spec = importlib.util.spec_from_file_location("build_fish_guide", os.path.join(HERE, "build_fish_guide.py"))
bfg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bfg)


def main():
    with open(OUT, encoding="utf-8") as f:
        old = f.read()
    d = json.loads(old)
    table = bfg.build({"fish": {"all": {"ways": d["ways"], "trade": d["trade"], "count": [{"src": ["mrip"]}]}}})
    for k in table:
        if k.startswith("fs_"):
            table[k]["label"] = "Florida Sportsman"
        elif k.startswith("gdo_"):
            table[k]["label"] = "Great Days Outdoors"
    row = lambda v: json.dumps(v, ensure_ascii=False)
    text = ('{\n  "about": ' + row(d["about"]) + "".join(f',\n  "{p}": [\n' + ",\n".join("    " + row(e) for e in d[p]) + "\n  ]" for p in ("ways", "trade"))
            + ',\n  "sources": {\n' + ",\n".join(f"    {row(k)}: {row(v)}" for k, v in table.items()) + "\n  }\n}\n")
    if "--check" in sys.argv:
        print("two-fish sources are up to date" if text == old else "data/two-fish.json is out of date: run tools/build_two_fish.py")
        sys.exit(0 if text == old else 1)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"{len(d['ways'])} ways, {len(d['trade'])} trade-offs, {len(table)} sources")


if __name__ == "__main__":
    main()
