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

Reading age (Dec 21 fix): when the hourly GOES readings are clouded out the grid
is filled from the MUR blend, which can be 40+ hours old and is smoother than a
fresh pass. Every line now carries age_h, the median reading age (hours) along
it, so the app can say how old the water picture is and stop treating old lines
as live. On that blended data a real winter ledge break often never reaches
3 °F inside 5 nm, so where readings are more than a day old and the bottom is
100 ft or deeper we also accept 2 °F over a 9-cell (~10 nm) window, kept only on
the steepest stretch of the local gradient and at least 4 nm long (without that
the whole winter shelf lights up: 2,700 nm of lines on Dec 21). Those lines
are tagged soft=true; the app draws them thinner and dashed and calls them a
"soft break (blended satellite data)". Readings 24 h old or newer and shallow
water keep the plain 3 °F rule.

Used by tools/fetch_satellite.py; can also be run on its own for testing:
    python tools/sst_breaks.py data/sat/sst_latest.bin --age data/sat/sst_latest_age.bin --manifest data/sat/manifest.json --depth .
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
# soft breaks on old (blended) readings over deeper water
SOFT_MIN_F = 2.0      # °F change within the wider window
SOFT_WINDOW = 9       # cells (~10 nm across)
SOFT_AGE_H = 24       # readings older than this count as old
SOFT_DEPTH_FT = 100   # only offshore water (bottom this deep or deeper)
SOFT_MIN_RUN_NM = 4.0 # soft pieces must run at least this far (keeps the map from flooding)
SOFT_RIDGE = 0.85     # and sit on the steepest part of the local gradient (>= 85% of the max within the window)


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
    # soft breaks: 2 °F over ~10 nm, only where readings are old and the bottom is 100 ft+
    soft_rng = None
    agef = None
    if age is not None:
        agef = age.astype("f4")
        agef[age == 255] = np.nan
        if depth_ft is not None:
            soft_ok = (age != 255) & (agef > SOFT_AGE_H) & (depth_ft >= SOFT_DEPTH_FT)
            soft_rng = ndimage.maximum_filter(med, size=SOFT_WINDOW) - ndimage.minimum_filter(med, size=SOFT_WINDOW)
            # winter shelves have a broad, gentle cross-shelf gradient that passes 2 °F / 10 nm almost
            # everywhere; keep only the ridge (steepest stretch) so each edge gets one bundle of lines
            gy, gx = np.gradient(ndimage.gaussian_filter(med, 1.5))
            grad = np.hypot(gx, gy)
            ridge = grad >= SOFT_RIDGE * ndimage.maximum_filter(grad, size=SOFT_WINDOW)
            soft_bad = bad | ndimage.binary_dilation(~ok, iterations=SOFT_WINDOW // 2 + 1) | ~soft_ok | ~ridge
            soft_rng[soft_bad] = np.nan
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
            hard = np.nan_to_num(r) >= BREAK_MIN_F
            passes = [(hard, r, MIN_RUN_NM, False)]
            if soft_rng is not None:
                rs = soft_rng[cy, cx]
                passes.append(((np.nan_to_num(rs) >= SOFT_MIN_F) & ~hard, rs, SOFT_MIN_RUN_NM, True))
            for strong, rv, min_nm, is_soft in passes:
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
                    if length < min_nm:
                        continue
                    dT = float(np.nanmax(rv[a:b]))
                    coords = [[round(float(x), 4), round(float(y), 4)] for x, y in pts]
                    dedup = [coords[0]] + [c for p, c in zip(coords, coords[1:]) if c != p]
                    if len(dedup) < 2:
                        continue
                    props = {"t": t, "dT": round(dT, 1), "strong": (not is_soft) and round(dT, 1) >= STRONG_F,
                             "key": t == KEY_TEMP_F, "nm": round(length, 1)}
                    if is_soft:
                        props["soft"] = True
                    if agef is not None:
                        av = agef[cy[a:b], cx[a:b]]
                        av = av[np.isfinite(av)]
                        if av.size:
                            props["age_h"] = int(round(float(np.median(av))))
                    feats.append({"type": "Feature", "properties": props,
                                  "geometry": {"type": "LineString", "coordinates": dedup}})
    ages = [f["properties"]["age_h"] for f in feats if "age_h" in f["properties"]]
    stats = {"segments": len(feats), "key_segments": sum(1 for f in feats if f["properties"]["key"]),
             "soft_segments": sum(1 for f in feats if f["properties"].get("soft")),
             "max_dT": max((f["properties"]["dT"] for f in feats if not f["properties"].get("soft")), default=0)}
    if ages:
        stats["median_age_h"] = int(round(float(np.median(ages))))
    return {"type": "FeatureCollection", "features": feats}, stats


if __name__ == "__main__":
    import argparse
    ap = argparse.ArgumentParser()
    ap.add_argument("sst")
    ap.add_argument("--age")
    ap.add_argument("--manifest", required=True)
    ap.add_argument("--depth", help="repo root holding data/depth.json + depth.bin (turns on the depth rules)")
    ap.add_argument("--out", default="breaks_test.json")
    a = ap.parse_args()
    g = json.load(open(a.manifest))["grids"]["sst"]
    H, W = g["height"], g["width"]
    s = np.fromfile(a.sst, "<u2").reshape(H, W).astype("f4") / 100
    s[s == 0] = np.nan
    age = np.fromfile(a.age, "u1").reshape(H, W) if a.age else None
    lats = np.round(np.linspace(g["north"], g["south"], H), 6)
    lons = np.round(np.linspace(g["west"], g["east"], W), 6)
    dep = None
    if a.depth:
        import os
        hdr = json.load(open(os.path.join(a.depth, "data/depth.json")))
        dg = np.fromfile(os.path.join(a.depth, "data/depth.bin"), "<u2").reshape(hdr["height"], hdr["width"])
        iy = np.clip(np.rint((hdr["north"] - lats) / (hdr["north"] - hdr["south"]) * (hdr["height"] - 1)).astype(int), 0, hdr["height"] - 1)
        ix = np.clip(np.rint((lons - hdr["west"]) / (hdr["east"] - hdr["west"]) * (hdr["width"] - 1)).astype(int), 0, hdr["width"] - 1)
        dep = dg[np.ix_(iy, ix)].astype("f4")
    fc, st = breaks_geojson(s, lats, lons, age, depth_ft=dep)
    json.dump(fc, open(a.out, "w"), separators=(",", ":"))
    print(st)
