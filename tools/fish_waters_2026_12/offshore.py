#!/usr/bin/env python3
"""Counts how often boats that fished past state waters caught each fish: offshore.json beside this file.

Two records: NOAA's angler interviews (MRIP, 2015-2025, cleaned by tools/angler_survey_2026_12/build.py) and NOAA's bottom
trawl surveys (DisMAP). Run: python3 -I tools/fish_waters_2026_12/offshore.py FOLDER
FOLDER holds trips.csv.gz, catches.csv.gz (interviews) and state_waters.json (see README.md).
"""
import collections
import concurrent.futures
import csv
import gzip
import json
import os
import sys
import urllib.parse
import urllib.request

import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from build import RULES, NORTH, STEP, WEST, far_water, regions  # noqa: E402

NAMES = {"dolphinfish": "DOLPHIN", "golden_tilefish": "TILEFISH", "tarpon": "ATLANTIC TARPON", "horse_eye_jack": "HORSE-EYE JACK"}
# What the interviewer wrote when nobody could name the kind. These count as the fish, so a vague name never rules one out.
VAGUE = {
    "flounder": ["LEFTEYE FLOUNDER GENUS", "LEFTEYE FLOUNDER FAMILY", "UNIDENTIFIED FLOUNDER OR SOLE"],
    "drum": ["DRUM FAMILY"], "kingfish": ["KINGFISH GENUS", "DRUM FAMILY"], "seatrout": ["SEATROUT GENUS", "DRUM FAMILY"],
    "weakfish": ["SEATROUT GENUS", "DRUM FAMILY"], "croaker": ["DRUM FAMILY"], "silver_perch": ["DRUM FAMILY"],
    "catfish": ["SEA CATFISH FAMILY", "UNIDENTIFIED CATFISHES"], "snook": ["SNOOK GENUS"],
    "jack": ["JACK FAMILY", "JACK GENUS"], "blue_runner": ["JACK FAMILY", "JACK GENUS"], "pompano": ["JACK FAMILY"], "permit": ["JACK FAMILY"],
    "porgy": ["PORGY FAMILY", "PORGY GENUS CALAMUS", "PORGY GENUS PAGRUS"], "pinfish": ["PORGY FAMILY"],
    "grunt": ["GRUNT FAMILY", "GRUNT GENUS"], "margate": ["GRUNT FAMILY", "GRUNT GENUS"], "tomtate": ["GRUNT FAMILY", "GRUNT GENUS"],
    "snapper": ["SNAPPER FAMILY", "SNAPPER GENUS"], "schoolmaster": ["SNAPPER FAMILY", "SNAPPER GENUS"],
    "grouper": ["GROUPER GENUS EPINEPHELUS", "GROUPER GENUS MYCTEROPERCA", "SEA BASS FAMILY"],
    "sand_perch": ["SEA BASS FAMILY", "SAND PERCH GENUS"], "sea_bass": ["SEA BASS FAMILY", "SEA BASS GENUS"],
    "mackerel": ["MACKEREL FAMILY", "MACKEREL GENUS"], "barracuda": ["BARRACUDA GENUS"],
    "amberjack": ["AMBERJACK GENUS"], "almaco": ["AMBERJACK GENUS"], "rudderfish": ["AMBERJACK GENUS"], "tilefish": ["TILEFISH FAMILY"],
}
EXTRA = {"spot": ["DRUM FAMILY"]}  # the name is too short to match on
SPLIT = 2020                       # trips up to this year, then later ones, are counted apart: both must agree
TRAWL = "https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/"
SURVEYS = ["GMEX", "SEUS_FAL", "SEUS_SPR", "SEUS_SUM"]


def rows(path):
    with gzip.open(path, "rt", encoding="utf-8") as f:
        yield from csv.DictReader(f)


def survey_names(fish):
    vague = EXTRA.get(fish) or [n for k, names in VAGUE.items() if k in fish for n in names]
    return NAMES.get(fish, fish.replace("_", " ").upper()), set(vague)


def interviews(folder, fish):
    """trips past state waters per region [early, late], and per fish the trips that caught it, with and without vague names."""
    trips, every = {}, collections.Counter()
    for r in rows(os.path.join(folder, "trips.csv.gz")):
        trips[r["ID_CODE"]] = (r["region"], r["water"], int(int(r["YEAR"]) > SPLIT), int(r["month"]))
        every[r["region"], r["water"]] += 1
    by_name = collections.defaultdict(set)
    for r in rows(os.path.join(folder, "catches.csv.gz")):
        if r["ID_CODE"] in trips:
            by_name[r["COMMON"]].add(r["ID_CODE"])
    off = collections.Counter((g, late) for g, w, late, _ in trips.values() if w == "off")
    monthly = collections.Counter((g, m) for g, w, _, m in trips.values() if w == "off")
    where = sorted({g for g, _ in off})

    def peak(ids, g):
        """Catches per 1,000 trips in the best three months in a row that have 300 trips or more."""
        got = collections.Counter(trips[i][3] for i in ids if trips[i][:2] == (g, "off"))
        runs = [[(m + k) % 12 + 1 for k in range(3)] for m in range(12)]
        return round(max((1000 * sum(got[m] for m in r) / n for r in runs if (n := sum(monthly[g, m] for m in r)) >= 300), default=0), 1)

    caught = {}
    for f in fish:
        name, vague = survey_names(f)
        if name not in by_name:
            print("no such name in the survey:", f)
            continue
        named, maybe = by_name[name], set().union(by_name[name], *(by_name[v] for v in vague))
        n, m, home = collections.Counter(), collections.Counter(), collections.Counter()
        for i in named:
            home[trips[i][:2]] += 1
        for ids, c in ((named, n), (maybe, m)):
            for i in ids:
                g, w, late, _ = trips[i]
                if w == "off":
                    c[g, late] += 1
        best = max((1000 * c / every[k] for k, c in home.items() if every[k] >= 1000), default=0)
        caught[f] = {"total": len(named), "best_per_1000": round(best, 1), "peak": {g: peak(maybe, g) for g in where}, "off": {g: [n[g, 0], n[g, 1], m[g, 0], m[g, 1]] for g in where}}
    return {g: [off[g, 0], off[g, 1]] for g in where}, caught


def ask(path, **q):
    data = urllib.parse.urlencode({**q, "f": "json"}).encode()
    for tries in range(4):
        try:
            with urllib.request.urlopen(urllib.request.Request(TRAWL + path, data=data), timeout=90) as r:
                return json.load(r)
        except OSError:
            if tries == 3:
                raise


def table(path, where, fields, **more):
    count = ask(path, where=where, returnCountOnly="true")["count"]
    page = lambda o: [f["attributes"] for f in ask(path, where=where, outFields=fields, returnGeometry="false", resultOffset=o, resultRecordCount=2000, orderByFields="OBJECTID", **more)["features"]]
    with concurrent.futures.ThreadPoolExecutor(8) as ex:
        return [a for part in ex.map(page, range(0, count, 2000)) for a in part]


def nets(far, reg, names, species):
    """Bottom trawl hauls past state waters per region, and how many caught each fish."""
    hauls, caught = {}, collections.defaultdict(set)
    latin = {s["scientific_name"]: s["id"] for s in species}
    listed = ",".join("'" + s.replace("'", "''") + "'" for s in latin)
    for s in SURVEYS:
        path = f"{s}_Sample_Locations_CURRENT/FeatureServer/"
        path += f"{ask(path)['layers'][0]['id']}/query"
        box = "Longitude>-88 AND Latitude<31.3"
        o = 0
        while True:
            got = ask(path, where=box, outFields="SampleID,Latitude,Longitude", returnDistinctValues="true", returnGeometry="false", orderByFields="SampleID", resultOffset=o, resultRecordCount=2000)["features"]
            for a in (g["attributes"] for g in got):
                y, x = round((NORTH - a["Latitude"]) / STEP), round((a["Longitude"] - WEST) / STEP)
                if 0 <= y < far.shape[0] and 0 <= x < far.shape[1] and far[y, x] and reg[y, x] >= 0:
                    hauls[a["SampleID"]] = names[reg[y, x]]
            o += len(got)
            if not got:
                break
        for a in table(path, f"{box} AND WTCPUE>0 AND Species IN ({listed})", "SampleID,Species"):
            if a["SampleID"] in hauls:
                caught[latin[a["Species"]]].add(a["SampleID"])
    return dict(sorted(collections.Counter(hauls.values()).items())), {f: dict(sorted(collections.Counter(hauls[i] for i in ids).items())) for f, ids in sorted(caught.items())}


def main(folder):
    with open(RULES, encoding="utf-8") as f:
        rules = json.load(f)
    fish = [s["id"] for s in rules["species"]]
    trips, caught = interviews(folder, fish)
    far = far_water(os.path.join(folder, "state_waters.json"))
    reg, names = regions(rules)
    hauls, netted = nets(far, reg, names, rules["species"])
    out = {"about": "Boats interviewed at the dock that fished past state waters, and how many caught each fish. off: [2015-2020, 2021-2025, the same two with fish nobody could name exactly counted in]. best_per_1000: its best rate in any Florida area and water. peak: the same per 1,000 for its best three months in a row there, vague names counted in. nets: NOAA bottom trawl hauls past state waters that caught it. Built by offshore.py.",
           "trips": trips, "caught": caught, "hauls": hauls, "netted": netted}
    with open(os.path.join(HERE, "offshore.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(out, separators=(",", ":")).replace('"},"', '"},\n"').replace('}},"', '}},\n"') + "\n")
    print(trips, hauls)


if __name__ == "__main__":
    main(sys.argv[1])
