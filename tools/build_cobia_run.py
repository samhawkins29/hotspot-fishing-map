#!/usr/bin/env python3
"""Build data/cobia-run.png: the cobia beach-run sight-fishing band.

Each pixel of the depth grid (data/depth.json + depth.bin) gets the code of its
region (1..7, in the order of hotspot-rules.json "regions") when it lies inside
that region's sight-fishing band from data/cobia-run.json:
  - open-ocean water (connected to the open sea; bays and lagoons cut off at
    grid resolution are left out),
  - depth within depth_ft [min, max],
  - within dist_nm of the coastline,
  - plus the first ~0.75 nm off the beach whatever the grid depth says (the
    ~0.5 nm grid blurs the bars), so the band stays one continuous line.
0 = outside the band. The app colors the band by the month's status.

Run: python3 tools/build_cobia_run.py   (needs numpy, scipy, pillow)
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'data'


def main():
    hdr = json.loads((DATA / 'depth.json').read_text())
    W, H = hdr['width'], hdr['height']
    depth = np.fromfile(DATA / 'depth.bin', dtype='<u2').reshape(H, W).astype(np.float32)
    rules = json.loads((DATA / 'hotspot-rules.json').read_text())
    run = json.loads((DATA / 'cobia-run.json').read_text())

    lon = hdr['west'] + np.arange(W) * (hdr['east'] - hdr['west']) / (W - 1)
    lat = hdr['north'] - np.arange(H) * (hdr['north'] - hdr['south']) / (H - 1)
    LON, LAT = np.meshgrid(lon, lat)

    water = depth > 0
    # open ocean: a morphological opening cuts inlets narrower than ~1 nm, then
    # keep only water connected to the grid edge. Bays behind narrow passes
    # (Pensacola Bay, Indian River Lagoon) drop out; wide mouths (Tampa Bay) stay.
    k = ndimage.generate_binary_structure(2, 1)
    core = ndimage.binary_erosion(water, k, iterations=2, border_value=1)
    lab, _ = ndimage.label(core)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    edge = edge[edge > 0]
    ocean = ndimage.binary_dilation(np.isin(lab, edge), k, iterations=3) & water

    # distance to the Florida mainland/Keys coast in nautical miles, so the band
    # never follows the Bahamas or Cuba. Florida land = the land component that
    # touches the north edge, plus islands within ~25 nm of it (Keys, barrier islands).
    land = ~water
    llab, _ = ndimage.label(land, ndimage.generate_binary_structure(2, 2))
    north = np.unique(llab[0]); north = north[north > 0]
    fl = np.isin(llab, north)
    dy_nm = (hdr['north'] - hdr['south']) / (H - 1) * 60
    dx_nm = (hdr['east'] - hdr['west']) / (W - 1) * 60 * math.cos(math.radians(27.5))
    near_fl = ndimage.distance_transform_edt(~fl, sampling=(dy_nm, dx_nm)) <= 25
    fl_land = land & near_fl & (LON < -79.6)  # Bahamas banks start near -79.3
    dist = ndimage.distance_transform_edt(~fl_land, sampling=(dy_nm, dx_nm))

    # region assignment (priority order, bbox contains)
    regions = rules['regions']
    ids = [r['id'] for r in regions]
    order = rules['region_assignment']['priority_order']
    code = np.zeros((H, W), np.uint8)
    for rid in reversed(order):  # later writes win -> highest priority last
        w, s, e, n = regions[ids.index(rid)]['bbox']
        m = (LON >= w) & (LON <= e) & (LAT >= s) & (LAT <= n)
        code[m] = ids.index(rid) + 1

    out = np.zeros((H, W), np.uint8)
    stats = {}
    for rid, p in run['regions'].items():
        c = ids.index(rid) + 1
        dmin, dmax = p['depth_ft']
        inband = (depth >= dmin) & (depth <= dmax)
        # the grid is ~0.5 nm, so the first cells off the beach are often a
        # blend of bar and trough; keep them so the band reads as one line
        m = ocean & (code == c) & (dist <= p['dist_nm']) & (inband | (dist <= 0.75))
        m = ndimage.binary_closing(m, k, iterations=1) & ocean & (code == c) & (dist <= p['dist_nm'])
        out[m] = c
        stats[rid] = int(m.sum())
    Image.fromarray(out, mode='L').save(DATA / 'cobia-run.png', optimize=True)
    print('cells per region:', stats, 'png bytes:', (DATA / 'cobia-run.png').stat().st_size)


if __name__ == '__main__':
    main()
