#!/usr/bin/env python3
"""Refresh the source list inside data/slow-bite.json (labels, links and A to F grades).

data/slow-bite.json is hand-kept: what to do when the bite is slow, the hours a fish bites best (as clock times, for the
day planner) and the order of the day. Every line names its sources, from data/source-reviews.json or the graded tips.
This tool only rebuilds the `sources` table beside them, the same way as tools/build_fish_guide.py.

Run:   python3 -I tools/build_slow_bite.py            # after tools/grade_sources.py and tools/grade_tips.py
       python3 -I tools/build_slow_bite.py --check    # exit 1 if the table is out of date
"""
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), "data", "slow-bite.json")
spec = importlib.util.spec_from_file_location("build_fish_guide", os.path.join(HERE, "build_fish_guide.py"))
bfg = importlib.util.module_from_spec(spec)
spec.loader.exec_module(bfg)

# magazines, makers and clubs show by name on the card
NAMES = {"fsf_beeliner": "Florida Sport Fishing", "fsf_wahoo_highway": "Florida Sport Fishing", "sws_fl_cobia": "Salt Water Sportsman",
         "sws_sailfish_depths": "Salt Water Sportsman", "sf_kings_12": "Sport Fishing", "sf_wahoo_techniques": "Sport Fishing",
         "sf_winter_sails": "Sport Fishing", "cam_winter_wahoo": "Coastal Angler Magazine", "yamaha_red_snapper": "Yamaha Outboards",
         "dbnj_slow_bite": "Daytona Beach News-Journal", "fb_work_back": "FishingBooker",
         "pfbc_fueling": "Pennsylvania Fish and Boat Commission, on the Coast Guard Auxiliary rule"}


def label(key, table):
    if key in NAMES:
        table[key]["label"] = NAMES[key]
    elif key.startswith("fs_"):
        table[key]["label"] = "Florida Sportsman"


def main():
    with open(OUT, encoding="utf-8") as f:
        old = f.read()
    d = json.loads(old)
    fake = {"fish": {"slow": d["slow"], "hours": d["hours"], "general": d["general"], "day": d["day"]}}
    table = bfg.build(fake)
    for k in table:
        label(k, table)
    d["sources"] = table
    row = lambda v: json.dumps(v, ensure_ascii=False)
    block = lambda part: "{\n" + ",\n".join(f"    {row(k)}: [\n" + ",\n".join("      " + row(e) for e in v) + "\n    ]" for k, v in d[part].items()) + "\n  }"
    text = ('{\n  "about": ' + row(d["about"]) + "".join(f',\n  "{p}": ' + block(p) for p in ("slow", "general", "hours", "day"))
            + ',\n  "sources": {\n' + ",\n".join(f"    {row(k)}: {row(v)}" for k, v in table.items()) + "\n  }\n}\n")
    if "--check" in sys.argv:
        print("slow bite sources are up to date" if text == old else "data/slow-bite.json is out of date: run tools/build_slow_bite.py")
        sys.exit(0 if text == old else 1)
    with open(OUT, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"{sum(len(v) for v in d['slow'].values())} slow-bite lines for {len(d['slow'])} fish, best hours for {len(d['hours'])} fish, {len(table)} sources")


if __name__ == "__main__":
    main()
