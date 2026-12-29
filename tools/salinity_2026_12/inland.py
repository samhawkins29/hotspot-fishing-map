#!/usr/bin/env python3
"""Counts how often anglers met at the dock caught each fish in bays and rivers: inland.json beside this file.

Source: NOAA's angler survey (MRIP), 2015-2025, cleaned by tools/angler_survey_2026_12/build.py.
Run: python3 -I tools/salinity_2026_12/inland.py FOLDER     (FOLDER holds trips.csv.gz and catches.csv.gz)
"""
import collections
import csv
import gzip
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
RULES = os.path.join(HERE, "..", "..", "data", "hotspot-rules.json")
NAMES = {"dolphinfish": "DOLPHIN", "golden_tilefish": "TILEFISH", "tarpon": "ATLANTIC TARPON", "horse_eye_jack": "HORSE-EYE JACK"}


def rows(path):
    with gzip.open(path, "rt", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def main(folder):
    trips = {r["ID_CODE"]: r["region"] for r in rows(os.path.join(folder, "trips.csv.gz")) if r["water"] == "inland"}
    seen, caught = set(), collections.defaultdict(set)
    for r in rows(os.path.join(folder, "catches.csv.gz")):
        seen.add(r["COMMON"])
        if r["ID_CODE"] in trips:
            caught[r["COMMON"]].add(r["ID_CODE"])
    fish = {}
    for s in json.load(open(RULES, encoding="utf-8"))["species"]:
        name = NAMES.get(s["id"], s["id"].replace("_", " ").upper())
        if name in seen:
            fish[s["id"]] = dict(sorted(collections.Counter(trips[i] for i in caught[name]).items()))
        else:
            print("no such name in the survey:", s["id"])
    out = {"about": "Dockside interviews about bay and river trips, and how many of them caught each fish. NOAA MRIP, 2015-2025. Built by inland.py.",
           "trips": dict(sorted(collections.Counter(trips.values()).items())), "caught": fish}
    with open(os.path.join(HERE, "inland.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(out, indent=1) + "\n")


if __name__ == "__main__":
    main(sys.argv[1])
