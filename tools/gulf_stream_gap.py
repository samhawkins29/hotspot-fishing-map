#!/usr/bin/env python3
"""Redraw the Gulf Stream from the ocean model on days the satellite currents lose it off north Florida.

usage: python tools/gulf_stream_gap.py --out data/sat [--depth data]

The satellite currents (altimetry) can come through too weak, and then the band just stops: on Dec 25 2026 it ended at
28.3 N, so the layer was on but empty off Jacksonville while NOAA's RTOFS model had 3.6 kt there. When the band does not
reach MUST_REACH_N, it is drawn again by the same method (tools/gulf_stream.py) from the RTOFS currents the Currents layer
already uses. Where both had a stream that day (25 to 27 N) their west edges were within 5 nm of each other.
Runs after tools/fetch_ocean.py in pages.yml. Changes nothing when the satellite band is complete or the model has none.
"""
import argparse
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gulf_stream import gulfstream_geojson  # noqa: E402

MUST_REACH_N = 30.5   # just past Mayport; the stream always runs by there
SOURCE = "NOAA Global RTOFS model currents, because the satellite currents had a gap, with the edge snapped to the latest satellite SST"


def reaches(fc):
    """How far north the Gulf Stream band goes, or None when there is none."""
    ys = [y for f in fc["features"] if f["properties"]["kind"] == "band" and f["properties"]["name"] == "Gulf Stream"
          for ring in f["geometry"]["coordinates"] for _, y in ring]
    return max(ys, default=None)


def vectors(grid):
    return np.linspace(grid["north"], grid["south"], grid["height"]), np.linspace(grid["west"], grid["east"], grid["width"])


def depth_on(folder, lats, lons):
    h = json.load(open(f"{folder}/depth.json"))
    g = np.fromfile(f"{folder}/depth.bin", "<u2").reshape(h["height"], h["width"])
    iy = np.rint((h["north"] - lats) / (h["north"] - h["south"]) * (h["height"] - 1)).astype(int)
    ix = np.rint((lons - h["west"]) / (h["east"] - h["west"]) * (h["width"] - 1)).astype(int)
    return g[np.ix_(np.clip(iy, 0, h["height"] - 1), np.clip(ix, 0, h["width"] - 1))].astype("f4")


def write(path, data, **kw):
    with open(path + ".tmp", "w") as f:
        json.dump(data, f, **kw)
    os.replace(path + ".tmp", path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/sat")
    ap.add_argument("--depth", default="data", help="folder with depth.json + depth.bin")
    a = ap.parse_args()
    mpath = f"{a.out}/manifest.json"
    m = json.load(open(mpath))
    p = m["products"]
    if "gulfstream" in p:
        top = reaches(json.load(open(f"{a.out}/{p['gulfstream']['items'][0]['file']}")))
        if top is not None and top >= MUST_REACH_N:
            print(f"Gulf Stream reaches {top:.1f} N: nothing to do")
            return
    if not (p.get("currents", {}).get("items") and p.get("sst_latest", {}).get("items")):
        print("no model currents or water temperature to draw it from")
        return
    day, sst = p["currents"]["items"][0], p["sst_latest"]["items"][-1]
    lats, lons = vectors(m["grids"]["sst"])
    t = np.fromfile(f"{a.out}/{sst['file']}", "<u2").reshape(len(lats), len(lons)).astype("f4") / 100
    t[t == 0] = np.nan
    cur = json.load(open(f"{a.out}/{day['file']}"))
    clat, clon = vectors(cur["grid"])
    u, v = (np.array(cur[k], dtype="f8").reshape(len(clat), len(clon)) / 100 for k in ("u", "v"))  # cm/s, null = NaN
    when = f"{day['date']}T12:00:00Z"
    fc, stats = gulfstream_geojson(t, lats, lons, u, v, clat, clon, depth_ft=depth_on(a.depth, lats, lons),
                                   sst_info=sst.get("time"), cur_time=when)
    top = reaches(fc)
    if top is None or top < MUST_REACH_N:
        print("the model does not carry it past Mayport either: kept as it was")
        return
    write(f"{a.out}/gulfstream_latest.json", fc, separators=(",", ":"))
    p["gulfstream"] = {"label": "Gulf Stream", "kind": "gulfstream", "source": SOURCE,
                       "items": [{"file": "gulfstream_latest.json", "date": day["date"], "time": when, "sst_time": sst.get("time"), "model": True, **stats}]}
    write(mpath, m, indent=1)
    print(f"redrawn from the model of {day['date']}, reaches {top:.1f} N", stats)


if __name__ == "__main__":
    main()
