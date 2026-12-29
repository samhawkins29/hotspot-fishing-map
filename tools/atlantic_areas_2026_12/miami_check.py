#!/usr/bin/env python3
"""Does Miami-Dade fish like the app's Southeast area or its Keys area, month by month? (Dec 29, 2026)

The map puts Biscayne Bay and Miami in KEYS (the first box that fits wins). This compares the share of NOAA angler interviews with each fish,
by month, in Miami-Dade with Broward to Martin (SE) and with Monroe (KEYS). Needs trips.csv.gz and catches.csv.gz from the angler survey work.
Run:  python3 -I tools/atlantic_areas_2026_12/miami_check.py /mnt/project-files/angler-survey-2026-12-24/
"""
import collections
import csv
import gzip
import os
import statistics
import sys

AREA = {86: "MIAMI", 87: "KEYS", 11: "SE", 85: "SE", 99: "SE"}
FISH = """DOLPHIN,WAHOO,SAILFISH,BLACKFIN TUNA,SKIPJACK TUNA,KING MACKEREL,SPANISH MACKEREL,CERO,CREVALLE JACK,GREAT BARRACUDA,LITTLE TUNNY,GRAY SNAPPER,MUTTON SNAPPER,
YELLOWTAIL SNAPPER,LANE SNAPPER,ALMACO JACK,HOGFISH,SPOTTED SEATROUT,ATLANTIC TARPON,BONEFISH,LADYFISH,WHITE GRUNT,BAR JACK,JOLTHEAD PORGY,SCHOOLMASTER""".replace("\n", "").split(",")


def main(folder):
    trip, n, c, seen = {}, collections.Counter(), collections.Counter(), set()
    for r in csv.DictReader(gzip.open(os.path.join(folder, "trips.csv.gz"), "rt")):
        a = AREA.get(int(float(r["CNTY"])))
        if a:
            trip[r["ID_CODE"]] = (a, int(r["month"]))
            n[trip[r["ID_CODE"]]] += 1
    for r in csv.DictReader(gzip.open(os.path.join(folder, "catches.csv.gz"), "rt")):
        key = (r["ID_CODE"], r["COMMON"])
        if r["ID_CODE"] in trip and key not in seen:
            seen.add(key)
            c[(r["COMMON"],) + trip[r["ID_CODE"]]] += 1
    wins = collections.Counter()
    share = lambda f, a: [c[(f, a, m)] / n[(a, m)] for m in range(1, 13)]
    print(f"{'fish':20} catches  match SE  match KEYS")
    for f in FISH:
        miami = share(f, "MIAMI")
        se, keys = (statistics.correlation(miami, share(f, a)) for a in ("SE", "KEYS"))
        wins["SE" if se > keys else "KEYS"] += 1
        print(f"{f:20} {sum(c[(f, 'MIAMI', m)] for m in range(1, 13)):7} {se:9.2f} {keys:10.2f}")
    print("closer to:", dict(wins), "| interviews:", {a: sum(v for (b, _), v in n.items() if b == a) for a in ("MIAMI", "SE", "KEYS")})


if __name__ == "__main__":
    main(sys.argv[1])
