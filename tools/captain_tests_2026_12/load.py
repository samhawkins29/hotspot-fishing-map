#!/usr/bin/env python3
"""NOAA dockside interviews (MRIP) in Florida, 2005-2025, by boat party -> CACHE/trips.pkl, catch.pkl, size.pkl, for run.py.

    python3 -I tools/captain_tests_2026_12/load.py FOLDER CACHE      # needs pandas; about a minute

FOLDER holds the unpacked ps_2005_2009_csv.zip, ps_2010_2014_csv.zip, ps_2015_2019_csv.zip and ps_2020_csv.zip to ps_2025_csv.zip from
https://apps-st.fisheries.noaa.gov/st1/recreational/MRIP_Survey_Data/CSV/ . Reads them with tools/angler_survey_2026_12/build.py.
"""
import os
import sys

import pandas as pd

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "angler_survey_2026_12"))
import build as B  # noqa: E402

if __name__ == "__main__":
    folder, cache = sys.argv[1:3]
    read = B.load
    B.load = lambda f, kind, cols: read(f, kind, cols + (["TIME", "HRSF"] if kind == "trip" else []))
    trips, catch, leader = B.parties(folder)
    trips["date"] = pd.to_datetime(trips.ID_CODE.str[5:13], format="%Y%m%d", errors="coerce")
    trips["year"] = trips.YEAR.astype(int)
    trips = trips[trips.year >= 2005]
    z = read(folder, "size", ["ID_CODE", "COMMON", "LNGTH", "LNGTH_IMP"])
    z = z[(pd.to_numeric(z.LNGTH_IMP) == 0) & pd.to_numeric(z.LNGTH).gt(0)].copy()
    z["ID_CODE"], z["inch"] = z.ID_CODE.map(leader), pd.to_numeric(z.LNGTH) / 25.4
    trips.to_pickle(os.path.join(cache, "trips.pkl"))
    catch[["ID_CODE", "COMMON"]].drop_duplicates().to_pickle(os.path.join(cache, "catch.pkl"))
    z[["ID_CODE", "COMMON", "inch"]].to_pickle(os.path.join(cache, "size.pkl"))
    print(len(trips), "boat parties")
