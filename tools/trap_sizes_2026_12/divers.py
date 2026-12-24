#!/usr/bin/env python3
"""How big and how common reef fish are by depth in south Florida, from NOAA / FWC / NPS diver counts (NCRMP, 2014-2024).

Divers estimate each fish's fork length. Summer, daytime, 0 to about 100 ft, one 15 m circle per dive.
Writes diver-size-by-depth.json beside this file; the lines in data/fish-guide.json quote it.

    python3 -I tools/trap_sizes_2026_12/divers.py FOLDER     # the same FOLDER as tools/food_web_2026_12/read_ncrmp.py; needs pandas
"""
import glob
import json
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), "food_web_2026_12"))
from read_ncrmp import FISH  # noqa: E402

CODES = {c: f for c, (f, _) in FISH.items()}
BANDS = [(0, 15), (15, 30), (30, 45), (45, 60), (60, 100)]
MIN_DIVES = 15   # dives with the fish in a band before an average is worth quoting


def read(path):
    d = pd.read_csv(path, low_memory=False)
    d.columns = [c.strip().upper() for c in d.columns]
    area = "SE" if re.search("SEFCRI", path) else "TORTUGAS" if re.search("TORT", path, re.I) else "KEYS"
    d["dive"] = [f"{y}|{area}|{p}|{s}" for y, p, s in zip(d.YEAR, d.PRIMARY_SAMPLE_UNIT, d.STATION_NR)]
    d["ft"] = pd.to_numeric(d.DEPTH, errors="coerce") * 3.28084
    dives = d.groupby("dive").ft.first().reset_index().assign(area=area)
    s = d[d.SPECIES_CD.str.strip().str.upper().isin(CODES) & (d.NUM > 0) & (d.LEN > 0)]
    s = s.assign(fish=s.SPECIES_CD.str.strip().str.upper().map(CODES), inch=s.LEN / 2.54, area=area)
    return dives, s[["dive", "ft", "area", "fish", "NUM", "inch"]]


def main():
    files = [f for f in glob.glob(os.path.join(sys.argv[1], "**", "*.csv"), recursive=True) if "nalysisReady" in f]
    with ProcessPoolExecutor() as pool:
        got = list(pool.map(read, files))
    dives = pd.concat([g[0] for g in got]).drop_duplicates("dive")
    fish = pd.concat([g[1] for g in got]).drop_duplicates()
    out = {}
    for f, s in fish.groupby("fish"):
        for area in ("SE", "KEYS", "TORTUGAS"):
            row = {}
            for lo, hi in BANDS:
                n = int(dives[(dives.area == area) & dives.ft.between(lo, hi, inclusive="left")].shape[0])
                b = s[(s.area == area) & s.ft.between(lo, hi, inclusive="left")]
                k = b.dive.nunique()
                if n >= 40:
                    row[f"{lo}-{hi} ft"] = {"dives": n, "seen": k, "pct": round(100 * k / n)}
                    if k >= MIN_DIVES:
                        big = b.groupby("dive").inch.max()
                        row[f"{lo}-{hi} ft"].update(avg_in=round(float((b.NUM * b.inch).sum() / b.NUM.sum()), 1), biggest_in=round(float(big.mean()), 1))
            if sum("avg_in" in v for v in row.values()) >= 2:
                out.setdefault(f, {})[area] = row
    with open(os.path.join(HERE, "diver-size-by-depth.json"), "w", encoding="utf-8") as h:
        h.write(json.dumps({"about": "Built by divers.py in this folder. NCRMP diver counts, 2014-2024. avg_in: average fork length, inches. biggest_in: biggest fish of each dive, averaged.", "fish": out}, indent=1) + "\n")
    print(len(files), "files", len(dives), "dives")
    for f, a in out.items():
        for r, b in a.items():
            print(f, r, " ".join(f"{k.split()[0]}:{v['pct']}%/{v['dives']}" + (f"={v['avg_in']}in({v['biggest_in']})" if "avg_in" in v else "") for k, v in b.items()))


if __name__ == "__main__":
    main()
