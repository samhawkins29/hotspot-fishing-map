#!/usr/bin/env python3
"""Pack NOAA's SEFIS trap sets and trap cameras off Florida into dev/reef-survey/sefis.json.gz.

    curl -O https://www.ncei.noaa.gov/archive/archive-management-system/OAS/bin/prd/jquery/download/277676.2.2.tar.gz
    mkdir sefis && tar xzf 277676.2.2.tar.gz -C sefis
    python3 -I tools/catch_tests_2026_12/build_sefis.py sefis      # needs pandas and openpyxl, about a minute

Source: NCEI accession 0277676 v2.2 (NOAA Southeast Fishery-Independent Survey, public): chevron traps 2010-2023 and the
camera on each trap 2011-2023, at exact positions. One row is one trap set. A fish counts when the trap caught it or
the camera saw it, at any size. Sets the crew marked bad are left out, and so is water north of 31 N.
Row: [year, month, lat, lon, depth_ft, [fish index, ...], camera 0/1, [fish index caught by the trap, ...]].
"""
import glob
import gzip
import json
import os
import sys

import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
OLD_NAMES = {"Epinephelus niveatus": "snowy_grouper", "Haemulon plumieri": "white_grunt", "Pterois sp_": "lionfish", "Pterois volitans/miles": "lionfish"}
FT = 3.28084


def read(folder, name):
    d = pd.read_excel(glob.glob(os.path.join(folder, "**", name), recursive=True)[0])
    return d.drop_duplicates("PCG").set_index("PCG")


def main():
    with open(os.path.join(ROOT, "data", "hotspot-rules.json"), encoding="utf-8") as h:
        names = {s["scientific_name"]: s["id"] for s in json.load(h)["species"] if s["group"] != "inshore"} | OLD_NAMES
    trap = read(sys.argv[1], "qry_AllSpecies_TrapAbund_SEFIS_Crosstab_2023.xlsx")
    video = read(sys.argv[1], "qry_Video_AllSpeciesMF_SEFIS_Crosstab_2023.xlsx")
    trap = trap[(trap["Trap_Valid_Boat"] == "Yes") & trap["Start_Latitude"].between(24, 31) & trap["Start_Depth"].notna()]
    video = video[video["A Video Readable"] == "Yes"]

    def seen(d):
        """fish id -> set of trap ids where it was counted"""
        out = {}
        for c in d.columns:
            if c in names:
                out.setdefault(names[c], set()).update(d.index[pd.to_numeric(d[c], errors="coerce").fillna(0) > 0])
        return out

    caught, filmed = seen(trap), seen(video)
    fish = sorted(f for f in caught.keys() | filmed.keys() if any(trap.index.isin(caught.get(f, set()) | filmed.get(f, set()))))
    rows = []
    for k, r in trap.iterrows():
        in_trap = [i for i, f in enumerate(fish) if k in caught.get(f, ())]
        both = [i for i, f in enumerate(fish) if i in in_trap or k in filmed.get(f, ())]
        rows.append([int(r["Year"]), pd.Timestamp(r["Date"]).month, round(r["Start_Latitude"], 3), round(r["Start_Longitude"], 3),
                     round(r["Start_Depth"] * FT), both, int(k in video.index), in_trap])
    rows.sort(key=lambda r: r[:5])
    blob = json.dumps({"fish": fish, "rows": rows}, separators=(",", ":")).encode()
    with open(os.path.join(ROOT, "dev", "reef-survey", "sefis.json.gz"), "wb") as h:
        h.write(gzip.compress(blob, 9, mtime=0))
    print(len(rows), "sets,", sum(r[6] for r in rows), "with a camera,", len(fish), "fish")


if __name__ == "__main__":
    main()
