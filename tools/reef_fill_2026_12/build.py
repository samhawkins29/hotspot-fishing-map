#!/usr/bin/env python3
"""Spread the mapped reef and hard bottom areas (data/hardbottom.json) into points the hot spot score can use.

    python3 -I tools/reef_fill_2026_12/build.py        # needs numpy and shapely

The score works on points. Big mapped reefs only had about one point per 2 km, so most of the reef tract
off southeast Florida scored as open sand. This puts one point in every half-mile square that holds mapped
reef or hard bottom, always inside the mapped area. Left out: "probable" bottom, seagrass mixes and the
coarse Gulf sediment map, which are not reef maps. Dry Tortugas National Park stays in: its no-take
area is closed by its outline in data/closed-areas.json, so points there never score. Output: data/reef-fill.json.
"""
import json, math
from pathlib import Path
import numpy as np
from shapely.geometry import box, shape

DATA = Path(__file__).resolve().parents[2] / "data"
TYPES = ["mapped_coral_reef", "mapped_hardbottom"]
HABITAT = {"Coral Reef": 0, "Hardbottom": 1, "Live bottom (pavement)": 1}
STEP = 0.5 / 60          # square size, degrees (half a nautical mile of latitude)
MIN_KM2 = 0.01           # ignore slivers
WEST, SOUTH, NORTH = -88.5, 23.5, 31.5


def main():
    h = json.loads((DATA / "depth.json").read_text())
    depth = np.fromfile(DATA / "depth.bin", "<u2").reshape(h["height"], h["width"])
    cells = {}
    for f in json.loads((DATA / "hardbottom.json").read_text())["features"]:
        p = f["properties"]
        if p.get("dataset") == "sediment_gulfofmexico" or p.get("habitat") not in HABITAT:
            continue
        t, g = HABITAT[p["habitat"]], shape(f["geometry"])
        if not g.is_valid: g = g.buffer(0)
        if g.is_empty: continue
        x0, y0, x1, y1 = g.bounds
        for i in range(math.floor((x0 - WEST) / STEP), math.floor((x1 - WEST) / STEP) + 1):
            for j in range(math.floor((y0 - SOUTH) / STEP), math.floor((y1 - SOUTH) / STEP) + 1):
                c = g.intersection(box(WEST + i * STEP, SOUTH + j * STEP, WEST + (i + 1) * STEP, SOUTH + (j + 1) * STEP))
                if not c.area: continue
                a = c.area * 111.3 ** 2 * math.cos(math.radians(y0))
                o = cells.setdefault((j, i, t), [0, 0, None])
                o[0] += a
                if a > o[1]: o[1], o[2] = a, c.representative_point().coords[0]
    pts = []
    for (j, i, t), (area, _, (x, y)) in sorted(cells.items()):
        if area < MIN_KM2: continue
        d = int(depth[min(h["height"] - 1, round((NORTH - y) * 120)), min(h["width"] - 1, round((x - WEST) * 120))])
        pts.append([round(x, 4), round(y, 4), t, d])
    out = {"note": "Built by tools/reef_fill_2026_12/build.py from data/hardbottom.json. [lon, lat, type index, depth ft (0 = unknown)]",
           "types": TYPES, "points": pts}
    dst = DATA / "reef-fill.json"
    dst.write_text(json.dumps(out, separators=(",", ":")) + "\n")
    print(len(pts), "points,", dst.stat().st_size // 1024, "KB")


main()
