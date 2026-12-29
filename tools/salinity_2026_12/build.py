#!/usr/bin/env python3
"""Builds data/salinity-zones.json: which Florida bays and rivers are fresh, mixed or salty, and which fish aren't there.

Sources (free NOAA data, see README.md beside this file):
  zones  NCEI Accession 0127396, estuarine salinity zones (yearly average: fresh under 0.5 ppt, mixing 0.5-25, seawater over 25)
  survey inland.json beside this file: NOAA dockside interviews about bay and river trips
  fish   NCEI Accession 0163992 (Southeast) and 0163993 (Gulf), NOAA Estuarine Living Marine Resources (ELMR)

Run: python3 -I tools/salinity_2026_12/build.py SRC     (needs numpy, pyshp, shapely)
  SRC holds south_atlantic.shp/.dbf/.shx, gulf_of_mexico.shp/.dbf/.shx, elmr_southeast.csv and elmr_gulf.csv
"""
import csv
import heapq
import json
import os
import sys

import numpy as np
import shapefile
from shapely.geometry import box, shape
from shapely.prepared import prep

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DATA = os.path.join(ROOT, "data")
HERE = os.path.dirname(os.path.abspath(__file__))
W, H, WEST, NORTH, STEP = 1001, 801, -88.5, 31.5, 0.01   # the hot spot grid (GRID in js/hotspot-engine.js)
CODE = {1: "fresh", 2: "mixing", 3: "salt"}
SPREAD = 5       # cells (about 3 nm): water beside a zone but outside NOAA's outline takes that zone
PRESENT = 2      # ELMR scale: 0 not present, 2 rare, 3 common, 4 abundant, 5 highly abundant. Only "not present" rules a fish out
# NOAA's zone map names a few estuaries differently from its fish tables; two have no table of their own
ELMR_NAME = {
    "St. Andrew/St. Simons Sounds": "ST ANDREW/ST SIMON SOUND", "St. Marys River/Cumberland Sound": "ST JOHNS RIVER",
    "South Ten Thousand Islands": "TEN THOUSAND ISLANDS", "North Ten Thousand Islands": "TEN THOUSAND ISLANDS",
    "Rookery Bay": "TEN THOUSAND ISLANDS", "Sarasota Bay": "TAMPA BAY", "East Mississippi Sound": "MISSISSIPPI SOUND",
}
# inside water NOAA didn't outline, by the app area whose interviews speak for it: west, south, east, north
CREEKS = {
    "Northeast Florida creeks": (-81.85, 29.42, -81.0, 30.75),       # St. Marys to Flagler
    "East central Florida creeks": (-81.3, 27.2, -80.1, 29.42),      # Halifax River and Tomoka, St. Lucie River
    "Southeast Florida creeks": (-80.6, 25.2, -80.0, 27.2),          # Loxahatchee, Lake Worth Lagoon, the Intracoastal to Miami
}
REGION = {   # the app area whose dock interviews speak for each bay
    "St. Andrew/St. Simons Sounds": "NE", "St. Marys River/Cumberland Sound": "NE", "St. Johns River": "NE", "Northeast Florida creeks": "NE", "East central Florida creeks": "ECF",
    "Southeast Florida creeks": "SE", "Indian River": "ECF",
    "Biscayne Bay": "SE", "South Ten Thousand Islands": "SW", "North Ten Thousand Islands": "SW", "Rookery Bay": "SW",
    "Caloosahatchee River": "SW", "Charlotte Harbor": "SW", "Sarasota Bay": "SW", "Tampa Bay": "SW", "Suwannee River": "BIGBEND",
    "Apalachee Bay": "BIGBEND", "Apalachicola Bay": "BIGBEND", "Choctawhatchee Bay": "PAN", "Pensacola Bay": "PAN", "Perdido Bay": "PAN",
    "St. Andrew Bay": "PAN",
}
# salt water here is open Gulf, which the interviews count as ocean trips, not bay trips
OPEN_GULF = {"Suwannee River", "Apalachee Bay", "South Ten Thousand Islands", "North Ten Thousand Islands", "Rookery Bay"}
# enough interviews to trust a low number; out of mixed water under 1 trip in 1,000, out of salty bays only under 1 in 3,000
MIN_TRIPS, MIN_SHARE, MIN_SALT = 5000, 1 / 1000, 1 / 3000
# the interviews can't speak for these: "shark" is often written without the kind, and lionfish are speared, not hooked
UNHEARD = ("shark", "hammerhead", "mako", "bonnethead", "lionfish")
# beach fish: Panhandle surf and pier anglers caught Gulf kingfish on 3.9% of trips, bay anglers on 0.3%, 2015-2025 (tools/panhandle_2026_12)
BEACH_ONLY = {"gulf_kingfish": {"St. Andrew Bay", "Choctawhatchee Bay", "Pensacola Bay", "Perdido Bay"}}
OLD_NAMES = {"RACHYCENTRUM CANADUM": "cobia", "ARIUS FELIS": "hardhead_catfish"}
FLORIDA = {"ST JOHNS RIVER", "INDIAN RIVER", "BISCAYNE BAY", "FLORIDA BAY", "TEN THOUSAND ISLANDS", "CHARLOTTE HARBOR",
           "CALOOSAHATCHEE RIVER", "TAMPA BAY", "SUWANNEE RIVER", "APALACHEE BAY", "APALACHICOLA BAY", "ST ANDREW BAY",
           "CHOCTAWHATCHEE BAY", "PENSACOLA BAY", "PERDIDO BAY"}


def zones(src):
    """Grid of zone ids (0 = none) and the list [estuary name, zone code]; the zone covering most of a cell wins."""
    grid, best, ids = np.zeros((H, W), np.uint8), np.zeros((H, W)), []
    for name in ("south_atlantic", "gulf_of_mexico"):
        for sr in shapefile.Reader(os.path.join(src, name)).shapeRecords():
            rec, (w, s, e, n) = sr.record.as_dict(), sr.shape.bbox
            if s > NORTH or w > WEST + W * STEP or e < WEST or n < NORTH - H * STEP:
                continue
            g = shape(sr.shape.__geo_interface__).buffer(0)
            ids.append([rec["EST_NAME"], int(rec["SZ_CODE"])])
            pg = prep(g)
            for y in range(max(0, int((NORTH - n) / STEP) - 1), min(H, int((NORTH - s) / STEP) + 2)):
                for x in range(max(0, int((w - WEST) / STEP) - 1), min(W, int((e - WEST) / STEP) + 2)):
                    c = box(WEST + (x - .5) * STEP, NORTH - (y + .5) * STEP, WEST + (x + .5) * STEP, NORTH - (y - .5) * STEP)
                    if pg.intersects(c):
                        a = g.intersection(c).area
                        if a > best[y, x]:
                            best[y, x], grid[y, x] = a, len(ids)
    return grid, ids


def inland_water():
    """Grid cells with bay, river or nearshore water (inshore tiles, depth grid within 4 nm of land), and how far each is from open sea."""
    wet = np.zeros((H, W), bool)
    idx = json.load(open(os.path.join(DATA, "inshore", "index.json")))
    G = idx["grid"]
    for t in idx["tiles"]:
        buf = open(os.path.join(DATA, "inshore", t["f"]), "rb").read()
        runs = int.from_bytes(buf[0:4], "little")
        for row, c0, n in np.frombuffer(buf, "<u2", runs * 3, 8).reshape(-1, 3):
            lat = G["north"] - (t["ty"] * G["tile"] + int(row) + .5) * G["step"]
            lon = G["west"] + (t["tx"] * G["tile"] + int(c0) + np.arange(n) + .5) * G["step"]
            y, x = round((NORTH - lat) / STEP), np.rint((lon - WEST) / STEP).astype(int)
            ok = (x >= 0) & (x < W)
            if 0 <= y < H:
                wet[y, x[ok]] = True
    h = json.load(open(os.path.join(DATA, "depth.json")))
    d = np.fromfile(os.path.join(DATA, "depth.bin"), "<u2").reshape(h["height"], h["width"])
    yy = np.rint(np.arange(H) * STEP * (h["height"] - 1) / (h["north"] - h["south"])).astype(int)
    xx = np.rint(np.arange(W) * STEP * (h["width"] - 1) / (h["east"] - h["west"])).astype(int)
    water = d[np.ix_(yy, xx)] > 0
    near = ~water   # land grown by 4 nm
    for _ in range(7):
        g = near.copy()
        g[1:] |= near[:-1]; g[:-1] |= near[1:]; g[:, 1:] |= near[:, :-1]; g[:, :-1] |= near[:, 1:]
        near = g
    wet |= water & near
    sea, q = np.full((H, W), 10 ** 6), [(int(y), int(x)) for y, x in np.argwhere(water & ~near)]
    for y, x in q:
        sea[y, x] = 0
    for y, x in q:   # steps by water from the open sea
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                v, u = y + dy, x + dx
                if 0 <= v < H and 0 <= u < W and (wet[v, u] or water[v, u]) and sea[v, u] == 10 ** 6:
                    sea[v, u] = sea[y, x] + 1
                    q.append((v, u))
    return wet, sea, water


def spread(grid, ids, wet, sea):
    """Water NOAA's outlines miss: up-river of a zone it takes that zone, never toward the sea, and everything up-river of fresh water is fresh."""
    out, q = grid.copy(), [(0, int(y), int(x)) for y, x in np.argwhere(grid > 0)]
    heapq.heapify(q)
    while q:
        d, y, x = heapq.heappop(q)
        fresh = ids[out[y, x] - 1][1] == 1
        if d >= SPREAD and not fresh:
            continue
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                v, u = y + dy, x + dx
                if 0 <= v < H and 0 <= u < W and wet[v, u] and not out[v, u] and (sea[v, u] > sea[y, x] or (fresh and sea[v, u] == sea[y, x])):
                    out[v, u] = out[y, x]
                    heapq.heappush(q, (d + 1, v, u))
    return out


def creeks(grid, ids, wet, sea, water):
    """The Atlantic side's creeks, lagoons and Intracoastal that NOAA didn't outline: salty zones of their own, so the interviews
    speak for them too. In the northeast, inside = more than a cell from water that is at least 4 cells (about 2 nm) wide all the
    way out to the open sea. Farther south the beaches are too thin for that grid, so inside() looks at the 50 m water outline."""
    from scipy import ndimage as nd
    lab, _ = nd.label(nd.binary_opening(water, np.ones((4, 4))))
    ocean = nd.binary_dilation(np.isin(lab, np.unique(lab[(sea == 0) & (lab > 0)])))
    y, x = np.mgrid[:H, :W]
    lat, lon = NORTH - y * STEP, WEST + x * STEP
    behind = (wet | water) & inside()
    for name, (w, s, e, n) in CREEKS.items():
        ids.append([name, 3])
        cells = (wet | water) & ~ocean if name.startswith("Northeast") else behind
        grid[cells & (grid == 0) & (lat > s) & (lat < n) & (lon > w) & (lon < e)] = len(ids)
    return grid


def inside(cols=(7, 8), rows=range(1, 7), half=8):
    """Grid cells whose water is mostly cut off from the open sea once every gap under about 800 m (2 x half pixels) is shut."""
    from PIL import Image
    from scipy import ndimage as nd
    index = json.load(open(os.path.join(DATA, "water", "index.json")))
    px, tiles = index["fine_px_per_deg"], {(t["tx"], t["ty"]): t for t in index["tiles"]}
    merc = lambda deg: np.log(np.tan(np.pi / 4 + np.radians(deg) / 2))
    strips, lat = [], []
    for ty in rows:
        h = next(tiles[tx, ty]["h"] for tx in cols if "h" in tiles[tx, ty])
        strips.append(np.hstack([np.array(Image.open(os.path.join(DATA, "water", tiles[tx, ty]["f"])).convert("RGBA"))[..., 3] > 0
                                 if "f" in tiles[tx, ty] else np.full((h, px), tiles[tx, ty]["water"] > .5) for tx in cols]))
        top, low = merc(NORTH - ty), merc(NORTH - ty - 1)
        lat.append(np.degrees(2 * np.arctan(np.exp(top + (np.arange(h) + .5) / h * (low - top))) - np.pi / 2))
    m, lat = np.vstack(strips), np.concatenate(lat)
    lab, _ = nd.label(nd.distance_transform_edt(m) > half)
    sea = nd.distance_transform_edt(lab != lab[lab.shape[0] // 2, -3]) <= half + 2
    y = np.rint((NORTH - lat) / STEP).astype(int)
    x = np.rint(((np.arange(m.shape[1]) + .5) / px + cols[0]) / STEP).astype(int)
    cell = y[:, None] * W + x[None, :]
    count = lambda k: np.bincount(cell[k], minlength=W * H).reshape(H, W)
    return count(m & ~sea) > count(m & sea)


def fish(src, ids, rules):
    """Species id -> zone ids where it isn't scored. Which record decides, in order: see README.md beside this file."""
    known = {s["scientific_name"].upper(): s["id"] for s in rules["species"]} | OLD_NAMES
    val, sure = {}, set()
    for f in ("elmr_southeast.csv", "elmr_gulf.csv"):
        for r in csv.DictReader(open(os.path.join(src, f), encoding="latin1")):
            sid = known.get(r["SPECIES_LATIN_NAME"].strip())
            if sid and r["LIFE_STAGE"] in ("ADULTS", "JUVENILES"):
                k = (sid, r["ESTUARY_NAME"], {"TIDAL FRESH": 1, "MIXING": 2, "SEAWATER": 3}[r["SALINITY_ZONE"]])
                val[k] = max(val.get(k, 0), int(r["MAX"]) if r["MAX"].isdigit() else 0)
                if r["DATA_RELIABILITY"] != "REASONABLE INFERENCE":
                    sure.add(k)
    survey = json.load(open(os.path.join(HERE, "inland.json"), encoding="utf-8"))
    out = {}
    for s in rules["species"]:
        sid, blocked = s["id"], []
        listed = any(k[0] == sid for k in val)
        for i, (est, z) in enumerate(ids, 1):
            name, region = ELMR_NAME.get(est, est.upper().replace(".", "")), REGION.get(est)
            asked = survey["trips"].get(region, 0) >= MIN_TRIPS and sid in survey["caught"] and not sid.endswith(UNHEARD)
            if z == 3:   # salt is no reason to rule a sea fish out, unless next to no bay or river trip in the area caught it
                if asked and est not in OPEN_GULF and survey["caught"][sid].get(region, 0) < MIN_SALT * survey["trips"][region]:
                    blocked.append(i)
                continue
            here = {c: val[sid, name, c] for c in (1, 2, 3) if (sid, name, c) in val}
            told = max(here.values(), default=0) >= PRESENT and z in here
            if told and (z == 1 or (sid, name, z) in sure):
                ok = here[z] >= PRESENT
            elif z == 2 and asked:
                ok = survey["caught"][sid].get(region, 0) >= MIN_SHARE * survey["trips"][region]
            elif told:
                ok = here[z] >= PRESENT
            elif listed:   # not in this estuary's table, or absent all over it: is it found in this water anywhere in Florida?
                ok = any(v >= PRESENT for (a, e, c), v in val.items() if a == sid and c == z and e in FLORIDA)
            else:          # no record at all: a sea fish isn't scored in fresh water, nor in mixed water unless it lives inshore
                ok = z == 2 and "inshore" in (s.get("zones") or [])
            if not ok:
                blocked.append(i)
        blocked = sorted({*blocked, *(i for i, (est, _) in enumerate(ids, 1) if est in BEACH_ONLY.get(sid, ()))})
        if blocked:
            out[sid] = {"zones": blocked}
    return out


def main(src):
    rules = json.load(open(os.path.join(DATA, "hotspot-rules.json"), encoding="utf-8"))
    grid, ids = zones(src)
    water = inland_water()
    grid = creeks(spread(grid, ids, *water[:2]), ids, *water)
    flat, rle, i = grid.ravel(), [], 0
    cuts = np.flatnonzero(np.diff(flat)) + 1
    for a, b in zip(np.r_[0, cuts], np.r_[cuts, flat.size]):
        rle += [int(flat[a]), int(b - a)]
    out = {
        "about": "Fresh, mixed and salt water in Florida's bays and rivers, and the fish not scored there. Built by tools/salinity_2026_12/build.py.",
        "sources": ["noaa_salinity_zones", "noaa_elmr", "mrip"],
        "grid": {"width": W, "height": H, "west": WEST, "north": NORTH, "step": STEP},
        "zones": [[e, CODE[z]] for e, z in ids], "species": fish(src, ids, rules), "rle": rle,
    }
    with open(os.path.join(DATA, "salinity-zones.json"), "w", encoding="utf-8") as f:
        f.write(json.dumps(out, ensure_ascii=False, separators=(",", ":")) + "\n")
    n = np.bincount([0] + [z for _, z in ids])
    print(f"{len(ids)} zones, {int((grid > 0).sum())} cells, {len(out['species'])} fish limited, {os.path.getsize(os.path.join(DATA, 'salinity-zones.json')) // 1024} KB", n)


if __name__ == "__main__":
    main(sys.argv[1])
