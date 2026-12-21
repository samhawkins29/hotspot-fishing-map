#!/usr/bin/env python3
"""Daily Gulf Stream (and Loop Current) position, drawn as a band with edges and flow arrows.

Two free NOAA inputs, both already in the satellite job:
  1. Ocean currents from satellite sea-height (altimetry): NOAA CoastWatch
     "Sea Surface Currents (Geostrophic), Near Real-Time, Daily, 0.25 deg"
     (ERDDAP noaacwBLENDEDNRTcurrentsDaily, about 2 days behind). This finds
     the stream wherever it is, summer or winter, but is coarse (~15 nm cells).
  2. The latest sea surface temperature (GOES-19 hourly composite, gaps filled
     from single-pass and blended SST). In the cool months the stream's inshore
     edge (the "west wall" off the Atlantic coast) is a sharp warm step, so we
     snap the edge to it at 2 km detail.

Method
  - Stream band = current speed of 0.5 m/s (about 1 knot) or more, in water
    60 ft or deeper.
  - Local stream temperature = average SST where the current is 0.8 m/s or more;
    local outside temperature = average SST of nearby cooler water outside the band.
    Where the two differ by 2 F or more, a cell near the band counts as stream if
    its SST is past 55% of the way from outside to stream temperature. Elsewhere
    (summer, when the shelf is as warm as the stream) the altimetry band stands.
  - Tidy: drop specks, keep only pieces that hold a real core (1 m/s+) and cover
    5,000 km2 or more, smooth, and simplify.
  - Edges are split into "sharp" (SST changes 2 F or more within ~5 nm across
    it) and "soft" pieces, so the app can draw a sharp wall boldly.
  - Arrows every ~18 nm inside the band carry direction and speed in knots.

Used by tools/fetch_satellite.py; can be run alone for testing:
    python tools/gulf_stream.py --sst data/sat/sst_latest.bin --currents cur.nc --out gs.json
"""
import math
import numpy as np
from scipy import ndimage
import contourpy

BAND_MS = 0.6        # current speed that counts as "in the stream" (about 1.2 kt)
CORE_MS = 0.8        # speed used to measure the stream's own temperature
PIECE_CORE_MS = 1.0  # a kept piece must hold current at least this fast
MIN_PIECE_KM2 = 5000
MIN_DEPTH_FT = 60
MIN_CONTRAST_F = 2.0
WALL_FRACTION = 0.55
SHARP_F = 2.0        # SST change across the edge (within ~5 nm) to call it sharp
ARROW_STEP_DEG = 0.3
LOOP_WEST_OF = -83.0  # west of here (in the Gulf) the same current is called the Loop Current
KT_PER_MS = 1.943844
# Southeast Florida (Florida Current): the 0.25 deg altimetry is poor within ~25 km of the beach.
# Off Palm Beach the nearshore cells even show southward flow where the current runs north at
# 2+ m/s, so the band sat ~15 nm off Palm Beach and ~10 nm off Miami (Dec 21 2026 back-check).
# Inside this box, per row, cells WEST of the strongest northward cell that aren't flowing clearly
# north are replaced by that row's westernmost good cell, at most SE_FL_FILL_CELLS coarse cells
# shoreward; a slower northward edge (SE_FL_BAND_MS) counts as stream over water SHORE_FILL_FT+
# deep. Where the latest SST shows cooler shelf water, SST still decides. All values are estimates.
SE_FL_BOX = (25.0, 27.8, -80.7, -79.0)   # south, north, west, east
SE_FL_FILL_CELLS = 1    # coarse (0.2-0.25 deg) cells to carry the current shoreward
SE_FL_NORTH_MS = 0.2    # northward speed that counts as "clearly the Florida Current"
SE_FL_BAND_MS = 0.3
SHORE_FILL_FT = 100
SE_FL_SST_F = 1.5       # forced cells must be within this of the stream's own temperature


def _name(lon):
    return "Loop Current" if lon < LOOP_WEST_OF else "Gulf Stream"


def _upsample(a, alat, alon, lats, lons):
    """Bilinear resample of a coarse (lat, lon) field onto the target grid vectors."""
    a = np.asarray(a, "f8")
    alat = np.asarray(alat, "f8"); alon = np.asarray(alon, "f8")
    if alat[0] > alat[-1]:
        alat = alat[::-1]; a = a[::-1]
    nan = ~np.isfinite(a)
    fy = (lats - alat[0]) / (alat[1] - alat[0])
    fx = (lons - alon[0]) / (alon[1] - alon[0])
    Y, X = np.meshgrid(fy, fx, indexing="ij")
    out = ndimage.map_coordinates(np.where(nan, 0.0, a), [Y, X], order=1, mode="nearest")
    wt = ndimage.map_coordinates((~nan).astype("f8"), [Y, X], order=1, mode="nearest")
    # divide by the weight of the real cells, so a cell next to a gap keeps its full speed
    return np.where(wt >= 0.5, out / np.maximum(wt, 1e-9), np.nan)


def _nconv(val, w, sigma_cells):
    """Gaussian average of val over cells where w is True (normalized convolution)."""
    num = ndimage.gaussian_filter(np.where(w, np.nan_to_num(val), 0.0), sigma_cells)
    den = ndimage.gaussian_filter(w.astype("f8"), sigma_cells)
    return np.where(den > 0.02, num / np.maximum(den, 1e-9), np.nan)


def _keep_pieces(m, keep_fn):
    lab, n = ndimage.label(m, structure=np.ones((3, 3)))
    if n == 0:
        return m
    keep = np.zeros(n + 1, bool)
    keep[1:] = keep_fn(lab, n)
    return keep[lab]


def _simplify(pts, tol):
    """Douglas-Peucker on an (N, 2) array (degrees)."""
    if len(pts) < 3:
        return pts
    keep = np.zeros(len(pts), bool)
    keep[0] = keep[-1] = True
    stack = [(0, len(pts) - 1)]
    while stack:
        i, j = stack.pop()
        if j <= i + 1:
            continue
        a, b = pts[i], pts[j]
        ab = b - a
        L = math.hypot(*ab)
        seg = pts[i + 1:j] - a
        d = np.abs(ab[0] * seg[:, 1] - ab[1] * seg[:, 0]) / L if L > 0 else np.hypot(seg[:, 0], seg[:, 1])
        k = int(np.argmax(d))
        if d[k] > tol:
            keep[i + 1 + k] = True
            stack += [(i, i + 1 + k), (i + 1 + k, j)]
    return pts[keep]


def _r(v):
    return round(float(v), 4)


def gulfstream_geojson(sst_f, lats, lons, u, v, clat, clon, depth_ft=None, sst_info=None, cur_time=None):
    """sst_f: 2-D degrees F (row 0 = north, NaN = none) on lats/lons; u, v: m/s on clat/clon.

    Returns (FeatureCollection, stats).
    """
    step = abs(float(lons[1] - lons[0]))
    km = step * 111.32
    u = np.array(u, "f8"); v = np.array(v, "f8")
    clat_ = np.asarray(clat, "f8"); clon_ = np.asarray(clon, "f8")
    if depth_ft is not None:
        s_, n_, w_, e_ = SE_FL_BOX
        cols = np.flatnonzero((clon_ >= w_) & (clon_ <= e_))
        for r in np.flatnonzero((clat_ >= s_) & (clat_ <= n_)):
            row_v = v[r, cols]
            if not np.isfinite(row_v).any() or np.nanmax(row_v) <= SE_FL_NORTH_MS:
                continue
            core = int(np.nanargmax(row_v))
            good = [k for k in range(core + 1) if row_v[k] > SE_FL_NORTH_MS]
            west_good = good[0]  # westernmost clearly-northward cell at or west of the core
            for k in range(max(0, west_good - SE_FL_FILL_CELLS), west_good):
                c = cols[k]
                if not (v[r, c] > SE_FL_NORTH_MS):  # slack, southward or no data: coastal altimetry error
                    u[r, c], v[r, c] = u[r, cols[west_good]], v[r, cols[west_good]]
    U = _upsample(u, clat, clon, lats, lons)
    V = _upsample(v, clat, clon, lats, lons)
    se_box = np.zeros(U.shape, bool)
    if depth_ft is not None:
        s_, n_, w_, e_ = SE_FL_BOX
        LAT, LON = np.meshgrid(lats, lons, indexing="ij")
        se_box = (LAT >= s_) & (LAT <= n_) & (LON >= w_) & (LON <= e_)
    SP = np.hypot(U, V)
    SPz = np.nan_to_num(SP)
    water = np.ones(SP.shape, bool) if depth_ft is None else depth_ft > 0
    deep = np.ones(SP.shape, bool) if depth_ft is None else depth_ft >= MIN_DEPTH_FT

    band = (SPz >= BAND_MS) & deep
    # Florida Current off SE Florida: weaker, northward-flowing cells over the slope count too
    se_band = se_box & (SPz >= SE_FL_BAND_MS) & (np.nan_to_num(V) > 0) & (depth_ft >= SHORE_FILL_FT if depth_ft is not None else False)
    se_band = _keep_pieces(se_band | band, lambda lab, n: np.asarray(ndimage.maximum(SPz, lab, range(1, n + 1))) >= PIECE_CORE_MS) & se_band
    band |= se_band
    used_sst = 0
    m = band.copy()
    if sst_f is not None and np.isfinite(sst_f).sum() > 1000:
        ok_t = np.isfinite(sst_f)
        ts = ndimage.gaussian_filter(np.where(ok_t, sst_f, np.nanmean(sst_f)), 1.5)
        core = (SPz >= CORE_MS) & deep & ok_t
        t_core = _nconv(ts, core, 40 / km)
        dist_band = ndimage.distance_transform_edt(~band) * km
        cool = (~band) & water & ok_t & (dist_band < 80) & (ts < t_core - 1.0)
        t_out = _nconv(ts, cool, 30 / km)
        contrast = t_core - t_out
        has = np.isfinite(contrast) & (contrast >= MIN_CONTRAST_F)
        t_wall = t_out + WALL_FRACTION * contrast
        zone = (dist_band < 60) & water & ok_t & has
        m = np.where(zone, ts >= t_wall, band)
        # SE Florida: the wall is often a weak SST step, so keep the current-based edge there unless
        # the SST says the water is clearly cooler than the stream (then the current is offshore)
        warm = ~has | ~np.isfinite(t_core) | (ts >= t_core - SE_FL_SST_F)
        m |= se_band & warm
        used_sst = int(zone.sum())
    m &= deep
    # a round brush ~8 km across trims thin spurs and fills small notches, so the band reads cleanly
    disk = np.hypot(*np.mgrid[-4:5, -4:5]) <= 4
    m = ndimage.binary_opening(m, structure=disk)
    m = ndimage.binary_closing(m, structure=disk)
    m &= water
    m = _keep_pieces(m, lambda lab, n: np.asarray(ndimage.sum(m, lab, range(1, n + 1))) * km * km >= MIN_PIECE_KM2)
    m = _keep_pieces(m, lambda lab, n: np.asarray(ndimage.maximum(SPz, lab, range(1, n + 1))) >= PIECE_CORE_MS)

    feats = []
    stats = {"band_km2": round(float(m.sum() * km * km)), "sst_cells": used_sst, "edges": 0, "sharp_nm": 0.0, "arrows": 0}
    if not m.any():
        return {"type": "FeatureCollection", "features": feats}, stats

    smooth = ndimage.gaussian_filter(m.astype("f4"), 2.0)
    tol = step * 0.6
    # --- band polygons (with holes) ---
    gen = contourpy.contour_generator(lons, lats, smooth, fill_type=contourpy.FillType.OuterOffset,
                                      line_type=contourpy.LineType.Separate)
    polys, offs = gen.filled(0.5, 2.0)
    for pts, off in zip(polys, offs):
        rings = []
        for i in range(len(off) - 1):
            ring = _simplify(pts[off[i]:off[i + 1]], tol)
            if len(ring) < 4:
                continue
            c = [[_r(x), _r(y)] for x, y in ring]
            if c[0] != c[-1]:
                c.append(c[0])
            rings.append(c)
        if not rings:
            continue
        outer = np.asarray(rings[0])
        feats.append({"type": "Feature", "properties": {"kind": "band", "name": _name(float(outer[:, 0].mean()))},
                      "geometry": {"type": "Polygon", "coordinates": rings}})

    # --- edges, split into sharp and soft runs ---
    if sst_f is not None and np.isfinite(sst_f).any():
        ok_t = np.isfinite(sst_f)
        med = ndimage.median_filter(np.where(ok_t, sst_f, np.nanmean(sst_f)), size=3)
        rng = ndimage.maximum_filter(med, size=5) - ndimage.minimum_filter(med, size=5)
        rng[ndimage.binary_dilation(~ok_t, iterations=3)] = 0
    else:
        rng = np.zeros(m.shape)
    north, west = float(lats[0]), float(lons[0])
    dlat = abs(float(lats[0] - lats[1]))
    gen = contourpy.contour_generator(lons, lats, smooth, line_type=contourpy.LineType.Separate)
    for seg in gen.lines(0.5):
        seg = _simplify(seg, tol * 0.7)
        if len(seg) < 3:
            continue
        iy = np.clip(np.rint((north - seg[:, 1]) / dlat).astype(int), 0, len(lats) - 1)
        ix = np.clip(np.rint((seg[:, 0] - west) / step).astype(int), 0, len(lons) - 1)
        # look a few cells either side of the line for the temperature step
        dT = ndimage.maximum_filter(rng, size=5)[iy, ix]
        sharp = ndimage.median_filter((dT >= SHARP_F).astype("u1"), size=5).astype(bool)
        start = 0
        for k in range(1, len(seg) + 1):
            if k == len(seg) or sharp[k] != sharp[start]:
                piece = seg[max(0, start - 1):k + (1 if k < len(seg) else 0)]
                if len(piece) >= 2:
                    nm = sum(math.hypot((piece[i + 1, 0] - piece[i, 0]) * 60 * math.cos(math.radians(piece[i, 1])),
                                        (piece[i + 1, 1] - piece[i, 1]) * 60) for i in range(len(piece) - 1))
                    mid = piece[len(piece) // 2]
                    p = {"kind": "edge", "sharp": bool(sharp[start]), "name": _name(float(mid[0])),
                         "dT": round(float(np.median(dT[start:k])), 1), "nm": round(nm, 1)}
                    feats.append({"type": "Feature", "properties": p,
                                  "geometry": {"type": "LineString", "coordinates": [[_r(x), _r(y)] for x, y in piece]}})
                    stats["edges"] += 1
                    if p["sharp"]:
                        stats["sharp_nm"] += nm
                start = k
    stats["sharp_nm"] = round(stats["sharp_nm"])

    # --- flow arrows inside the band ---
    inner = ndimage.distance_transform_edt(m) * km >= 6
    every = max(1, int(round(ARROW_STEP_DEG / step)))
    for y in range(every // 2, len(lats), every):
        for x in range(every // 2, len(lons), every):
            if not inner[y, x] or not np.isfinite(SP[y, x]) or SP[y, x] < BAND_MS:
                continue
            brg = (math.degrees(math.atan2(U[y, x], V[y, x])) + 360) % 360
            feats.append({"type": "Feature", "properties": {"kind": "arrow", "brg": round(brg), "kt": round(float(SP[y, x]) * KT_PER_MS, 1),
                                                            "name": _name(float(lons[x]))},
                          "geometry": {"type": "Point", "coordinates": [_r(lons[x]), _r(lats[y])]}})
            stats["arrows"] += 1
    fc = {"type": "FeatureCollection", "features": feats}
    if sst_info or cur_time:
        fc["properties"] = {"sst": sst_info, "currents_time": cur_time}
    return fc, stats


if __name__ == "__main__":
    import argparse, json, netCDF4
    ap = argparse.ArgumentParser()
    ap.add_argument("--sst", required=True, help="sst .bin (uint16 F*100) on the 0.02 deg Florida grid")
    ap.add_argument("--currents", required=True, help="ERDDAP .nc with u_current, v_current")
    ap.add_argument("--depth", default="data", help="folder with depth.json + depth.bin")
    ap.add_argument("--out", required=True)
    a = ap.parse_args()
    lats = np.round(np.arange(31.5, 23.5 - 0.01, -0.02), 6)
    lons = np.round(np.arange(-88.5, -78.5 + 0.01, 0.02), 6)
    s = np.fromfile(a.sst, "<u2").reshape(len(lats), len(lons)).astype("f4") / 100
    s[s == 0] = np.nan
    d = netCDF4.Dataset(a.currents)
    u = np.ma.filled(d["u_current"][:].astype("f8"), np.nan).reshape(d["u_current"].shape[-2:])
    v = np.ma.filled(d["v_current"][:].astype("f8"), np.nan).reshape(d["v_current"].shape[-2:])
    hdr = json.load(open(f"{a.depth}/depth.json"))
    g = np.fromfile(f"{a.depth}/depth.bin", "<u2").reshape(hdr["height"], hdr["width"])
    iy = np.clip(np.rint((hdr["north"] - lats) / (hdr["north"] - hdr["south"]) * (hdr["height"] - 1)).astype(int), 0, hdr["height"] - 1)
    ix = np.clip(np.rint((lons - hdr["west"]) / (hdr["east"] - hdr["west"]) * (hdr["width"] - 1)).astype(int), 0, hdr["width"] - 1)
    fc, st = gulfstream_geojson(s, lats, lons, u, v, d["latitude"][:], d["longitude"][:], depth_ft=g[np.ix_(iy, ix)].astype("f4"))
    json.dump(fc, open(a.out, "w"), separators=(",", ":"))
    print(st)
