#!/usr/bin/env python3
"""Builds data/fish-waters.json: bay and beach fish that aren't scored past state waters, area by area, and why.

Reads offshore.json beside this file (interviews and trawl hauls, made by offshore.py) and NOAA's map of state waters.
Run: python3 -I tools/fish_waters_2026_12/build.py state_waters.json     (needs numpy, scipy, pillow)
"""
import json
import os
import sys

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

HERE = os.path.dirname(os.path.abspath(__file__))
DATA = os.path.join(HERE, "..", "..", "data")
RULES = os.path.join(DATA, "hotspot-rules.json")
W, H, WEST, NORTH, STEP = 1001, 801, -88.5, 31.5, 0.01   # the hot spot grid (GRID in js/hotspot-engine.js)
KEYS_LINE = 9    # nm: Keys interviews ask "past 10 miles?" on both sides, but state waters end at 3 nm on the ocean side

# A fish is out of an area's far water when all of these hold. The cut-offs are ours, not NOAA's.
MIN_TRIPS = 2500          # boats interviewed there, 2015 to 2025
MAX_RATE = 1              # catches per 1,000 trips, vaguely named fish counted in, in 2015-2020 and again in 2021-2025
MAX_PEAK = 2              # catches per 1,000 trips in its best three months in a row there, so a short run counts
MAX_SHARE = 0.05          # of its best rate anywhere in Florida
MIN_TOTAL = 100           # interviews that caught it anywhere, so the survey knows the fish
MIN_HAULS, MAX_NET = 100, 0.01   # with this many trawl hauls there, a fish in 1 in 100 of them stays
# the interviews can't speak for these: "shark" is often written without the kind, and lionfish are speared, not hooked
UNHEARD = ("shark", "hammerhead", "mako", "bonnethead", "lionfish")
# too few catches to pass, but left alone on purpose
KEEP = {
    "tarpon": "Boats that go for tarpon far out catch them about as often as boats close in, and FWC says adults spawn offshore. Almost nobody tries, so a low count proves nothing.",
    "goliath_grouper": "They live on offshore wrecks too, must be let go, and are often written down only as grouper.",
    "striped_mullet": "They hardly take a hook, so what anglers catch can't say where they are.",
}
# out by a published range plus the interviews: unnamed flounder are too common to count this one by the rule above
BY_RANGE = {
    "southern_flounder": {"SW": {"source": "gsmfc_flounder_83", "why": "GSMFC's flounder profile (No. 83) says it is absent south of Tampa Bay except the Caloosahatchee River estuary"}},
}


def far_water(path):
    """True on the grid where the water is past state waters: 9 nm on the Gulf side, 3 nm on the Atlantic, 9 nm around the Keys."""
    s = 4
    img = Image.new("1", (W * s, H * s))
    draw = ImageDraw.Draw(img)
    with open(path, encoding="utf-8") as f:
        shapes = [x["geometry"] for x in json.load(f)["features"]]
    for g in shapes:
        for poly in g["coordinates"] if g["type"] == "MultiPolygon" else [g["coordinates"]]:
            # only the outer edge: the holes are land
            draw.polygon([(((x - WEST) / STEP + .5) * s, ((NORTH - y) / STEP + .5) * s) for x, y, *_ in poly[0]], fill=1, outline=1)
    state = np.array(img)[s // 2::s, s // 2::s]
    with open(os.path.join(DATA, "depth.json"), encoding="utf-8") as f:
        h = json.load(f)
    d = np.fromfile(os.path.join(DATA, "depth.bin"), "<u2").reshape(h["height"], h["width"])
    lat, lon = NORTH - np.arange(H) * STEP, WEST + np.arange(W) * STEP
    row = np.clip(np.rint((h["north"] - lat) / (h["north"] - h["south"]) * (h["height"] - 1)).astype(int), 0, h["height"] - 1)
    col = np.clip(np.rint((lon - h["west"]) / (h["east"] - h["west"]) * (h["width"] - 1)).astype(int), 0, h["width"] - 1)
    near = ndimage.binary_closing(np.pad(state | (d[np.ix_(row, col)] == 0), 3, mode="edge"), iterations=2)[3:-3, 3:-3]
    # around the Keys, carry the 3 nm ocean side out to the interview line
    more = ndimage.distance_transform_edt(~state, sampling=(60 * STEP, 60 * STEP * np.cos(np.radians(24.7))))
    south = (lat[:, None] < 25.85) & (lon[None, :] > -83.3) & (lon[None, :] < -80.0)
    near |= south & (more <= KEYS_LINE - 3)
    water, n = ndimage.label(~near)
    return water == np.argmax(np.bincount(water.ravel())[1:]) + 1   # the open sea, not a lake or a gap


def regions(rules):
    """regionOf() in js/hotspot-engine.js, for every grid square: region number (-1 = not scored) and the names."""
    ra = rules["region_assignment"]
    boxes = {r["id"]: r["bbox"] for r in rules["regions"]}
    names = list(boxes)
    lon, lat = np.meshgrid(WEST + np.arange(W) * STEP, NORTH - np.arange(H) * STEP)
    inside = lambda b: (lon >= b[0]) & (lon <= b[2]) & (lat >= b[1]) & (lat <= b[3])
    away = np.stack([np.hypot(np.clip(np.maximum(b[0] - lon, lon - b[2]), 0, None), np.clip(np.maximum(b[1] - lat, lat - b[3]), 0, None)) for b in boxes.values()])
    out = np.where(away.min(0) <= ra.get("fallback_max_deg", np.inf), away.argmin(0), -1)
    order = ra["priority_order"]
    for r in reversed(order):
        out[inside(boxes[r])] = names.index(r)
    for b in ra.get("exclude_boxes", []):
        out[inside(b["bbox"])] = -1
    return out, names


def judge(rec, zones):
    """{fish: {area: why}} for fish the rules call bay and beach fish; also those left alone that would have gone."""
    out, kept = {}, {}
    for f, c in rec["caught"].items():
        if "offshore" in zones[f] or any(u in f for u in UNHEARD) or c["total"] < MIN_TOTAL:
            continue
        for g, (early, late, m_early, m_late) in c["off"].items():
            t = rec["trips"][g]
            hauls, net = rec["hauls"].get(g, 0), rec["netted"].get(f, {}).get(g, 0)
            if sum(t) < MIN_TRIPS or 1000 * m_early >= MAX_RATE * t[0] or 1000 * m_late >= MAX_RATE * t[1]:
                continue
            if c["peak"][g] >= MAX_PEAK or 1000 * (m_early + m_late) >= MAX_SHARE * c["best_per_1000"] * sum(t) or (hauls >= MIN_HAULS and net >= MAX_NET * hauls):
                continue
            why = {"caught": early + late, "trips": sum(t)}
            if hauls >= MIN_HAULS:
                why.update(netted=net, hauls=hauls)
            (kept if f in KEEP else out).setdefault(f, {})[g] = why
    for f, areas in BY_RANGE.items():
        for g, why in areas.items():
            c = rec["caught"][f]["off"][g]
            out.setdefault(f, {})[g] = {"caught": c[0] + c[1], "trips": sum(rec["trips"][g]), **why}
    return dict(sorted(out.items())), kept


def main(path):
    with open(RULES, encoding="utf-8") as f:
        rules = json.load(f)
    with open(os.path.join(HERE, "offshore.json"), encoding="utf-8") as f:
        rec = json.load(f)
    fish, kept = judge(rec, {s["id"]: s.get("zones") or [] for s in rules["species"]})
    flat = far_water(path).ravel()
    edges = np.flatnonzero(np.diff(flat)) + 1
    runs = np.diff(np.concatenate([[0], edges, [flat.size]]))
    rle = [int(n) for n in (runs if not flat[0] else np.concatenate([[0], runs]))]   # lengths, starting with "not far"
    out = {"about": "Bay and beach fish that aren't scored past state waters (9 nm on the Gulf side and around the Keys, 3 nm on the Atlantic), by area, with the boats interviewed there and how many caught one. Built by tools/fish_waters_2026_12/build.py.",
           "sources": ["mrip", "noaa_dismap", "noaa_state_waters", "gsmfc_flounder_83"],
           "grid": {"width": W, "height": H, "west": WEST, "north": NORTH, "step": STEP}, "far": rle, "species": fish,
           "left_alone": {f: {"why": KEEP[f], "areas": sorted(a)} for f, a in kept.items()}}
    with open(os.path.join(DATA, "fish-waters.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(out, separators=(",", ":")) + "\n")
    for f, a in fish.items():
        print(f, a)
    print("left alone:", {f: sorted(a) for f, a in kept.items()}, "| pairs", sum(map(len, fish.values())), "| far squares", int(flat.sum()))


if __name__ == "__main__":
    main(sys.argv[1])
