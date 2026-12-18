#!/usr/bin/env python3
"""Trolling breaks: steep sea surface temperature changes drawn as lines.

A "break" is where the water temperature changes by 3 °F or more within about
5 nautical miles (the classic edge pelagics feed along). We measure that as the
max - min temperature inside a 5 x 5 cell window (0.02° cells, about 5 nm
across), after a 3 x 3 median filter that removes single-pixel noise.

The lines themselves are whole-degree isotherms, kept only where they run
through a break, so a tight break shows up as several lines bunched together
and the line for every degree is labeled. The 77 °F line is flagged because
local captains key wahoo and other pelagics on it.

Used by tools/fetch_satellite.py; can also be run on its own for testing:
    python tools/sst_breaks.py data/sat/sst_latest.bin --age data/sat/sst_latest_age.bin --manifest data/sat/manifest.json
"""
import json, math
import numpy as np
from scipy import ndimage
import contourpy

BREAK_MIN_F = 3.0     # °F change within the window to count as a break
STRONG_F = 5.0        # °F for a strong break
WINDOW = 5            # cells (0.02° each, about 5 nm across)
MIN_RUN_NM = 2.0      # drop break pieces shorter than this
KEY_TEMP_F = 77       # highlighted isotherm


def seam_mask(age):
    """Cells next to a jump in reading age of more than 6 h: gap-fill edges, not real breaks."""
    if age is None:
        return None
    a = age.astype("f4")
    a[age == 255] = np.nan
    amax = ndimage.maximum_filter(np.nan_to_num(a, nan=-1), size=3)
    amin = -ndimage.maximum_filter(-np.nan_to_num(a, nan=1e4), size=3)
    return ndimage.binary_dilation((amax - amin) > 6, iterations=1)


def _nm(lon1, lat1, lon2, lat2):
    dy = (lat2 - lat1) * 60.0
    dx = (lon2 - lon1) * 60.0 * math.cos(math.radians((lat1 + lat2) / 2))
    return math.hypot(dx, dy)


def breaks_geojson(sst_f, lats, lons, age=None, depth_ft=None, min_depth_ft=20):
    """sst_f: 2-D °F array, row 0 = north (NaN = none). Returns (FeatureCollection, stats)."""
    ok = np.isfinite(sst_f)
    if ok.sum() < 100:
        return {"type": "FeatureCollection", "features": []}, {"segments": 0}
    filled = np.where(ok, sst_f, np.nanmean(sst_f))
    med = ndimage.median_filter(filled, size=3)
    wmax = ndimage.maximum_filter(med, size=WINDOW)
    wmin = ndimage.minimum_filter(med, size=WINDOW)
    rng = wmax - wmin
    bad = ndimage.binary_dilation(~ok, iterations=WINDOW // 2 + 1)
    seam = seam_mask(age)
    if seam is not None:
        bad |= ndimage.binary_dilation(seam, iterations=1)
    if depth_ft is not None:
        bad |= ~(depth_ft >= min_depth_ft)
    rng[bad] = np.nan
    # lines follow a lightly smoothed field so they are not jagged
    smooth = ndimage.gaussian_filter(med, sigma=0.8)
    smooth[~ok] = np.nan

    step_y = lats[0] - lats[1]
    step_x = lons[1] - lons[0]

    def cell(x, y):
        cy = np.clip(np.rint((lats[0] - y) / step_y).astype(int), 0, len(lats) - 1)
        cx = np.clip(np.rint((x - lons[0]) / step_x).astype(int), 0, len(lons) - 1)
        return cy, cx

    lo = int(math.ceil(np.nanmin(sst_f)))
    hi = int(math.floor(np.nanmax(sst_f)))
    gen = contourpy.contour_generator(lons, lats, smooth, line_type="Separate")
    feats = []
    for t in range(lo, hi + 1):
        for seg in gen.lines(t):
            if len(seg) < 3:
                continue
            cy, cx = cell(seg[:, 0], seg[:, 1])
            r = rng[cy, cx]
            strong = np.nan_to_num(r) >= BREAK_MIN_F
            if not strong.any():
                continue
            # split into runs of consecutive break vertices
            idx = np.flatnonzero(np.diff(np.concatenate(([0], strong.astype(int), [0]))))
            for a, b in zip(idx[::2], idx[1::2]):
                a0, b0 = max(0, a - 1), min(len(seg), b + 1)  # extend one vertex each side
                pts = seg[a0:b0]
                if len(pts) < 2:
                    continue
                length = sum(_nm(*pts[i - 1], *pts[i]) for i in range(1, len(pts)))
                if length < MIN_RUN_NM:
                    continue
                rr = r[a:b]
                dT = float(np.nanmax(rr))
                coords = [[round(float(x), 4), round(float(y), 4)] for x, y in pts]
                dedup = [coords[0]] + [c for p, c in zip(coords, coords[1:]) if c != p]
                if len(dedup) < 2:
                    continue
                feats.append({"type": "Feature", "properties": {
                    "t": t, "dT": round(dT, 1), "strong": round(dT, 1) >= STRONG_F, "key": t == KEY_TEMP_F,
                    "nm": round(length, 1)},
                    "geometry": {"type": "LineString", "coordinates": dedup}})
    stats = {"segments": len(feats), "key_segments": sum(1 for f in feats if f["properties"]["key"]),
             "max_dT": max((f["properties"]["dT"] for f in feats), default=0)}
    return {"type": "FeatureCollection", "features": feats}, stats


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("sst")
    ap.add_argument("--age")
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--out", default="breaks_test.json")
    a = ap.parse_args()
    g = json.load(open(a.manifest))["grids"]["sst"]
    H, W = g["height"], g["width"]
    s = np.fromfile(a.sst, "<u2").reshape(H, W).astype("f4") / 100
    s[s == 0] = np.nan
    age = np.fromfile(a.age, "u1").reshape(H, W) if a.age else None
    lats = np.round(np.linspace(g["north"], g["south"], H), 6)
    lons = np.round(np.linspace(g["west"], g["east"], W), 6)
    fc, st = breaks_geojson(s, lats, lons, age)
    json.dump(fc, open(a.out, "w"), separators=(",", ":"))
    print(st)
