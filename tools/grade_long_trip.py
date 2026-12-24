#!/usr/bin/env python3
"""Grade the sources in data/long-trip.json with the same points as the fish sources (docs/SOURCE-RATINGS.md).

A source about the place itself (the park's own rules, the Bahamas' own entry page, the Florida side of the crossing) counts
as a Florida source does: `about` is "here". General boating advice is "anywhere" and gets no area points.

Run:   python3 -I tools/grade_long_trip.py            # write the grades
       python3 -I tools/grade_long_trip.py --check    # exit 1 if they are out of date
"""
import importlib.util
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
FILE = os.path.join(os.path.dirname(HERE), "data", "long-trip.json")
spec = importlib.util.spec_from_file_location("grade_sources", os.path.join(HERE, "grade_sources.py"))
grader = importlib.util.module_from_spec(spec)
spec.loader.exec_module(grader)

with open(FILE, encoding="utf-8") as f:
    before = f.read()
data = json.loads(before)
for s in data["sources"].values():
    s["grade"] = grader.grade_of(grader.points({**s, "area": {"here": "florida", "anywhere": "range"}[s["about"]]}))
after = json.dumps(data, indent=1, ensure_ascii=False) + "\n"
if "--check" in sys.argv:
    if after != before:
        sys.exit("data/long-trip.json grades are out of date: run python3 -I tools/grade_long_trip.py")
else:
    with open(FILE, "w", encoding="utf-8") as f:
        f.write(after)
print({k: s["grade"] for k, s in data["sources"].items()})
