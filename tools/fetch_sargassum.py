#!/usr/bin/env python3
"""Weedlines: floating Sargassum from the USF / NOAA AOML Alternative Floating Algae Index.

Runs in GitHub Actions after tools/fetch_satellite.py and adds a `sargassum` product to
data/sat/manifest.json (see .github/workflows/pages.yml). If anything fails, the step is
allowed to fail and tools/pull_previous_sat.py restores the last good file from the live
site (unless it is older than the product's max_age_days).

Source: NOAA AOML Atlantic OceanWatch ERDDAP (https://cwcgom.aoml.noaa.gov/erddap/),
USF AFAI fields at 0.015 deg (~1 mile). The 1-day field is used, with cloud gaps filled
from up to 2 earlier days. If the newest day is still too cloudy (under MIN_CLEAR_PCT of
the box readable), it walks back day by day (up to MAX_AGE_DAYS) to the newest clear one
and notes the cloudy newest day in the manifest ("newest"), so the app can say
"old image, too cloudy". The 3- and 7-day composites are fallbacks if the 1-day fails.

Detection (Wang & Hu 2016, Remote Sensing of Environment 183: 350-367, "Mapping and
quantifying Sargassum distribution and coverage in the Central West Atlantic using MODIS
observations"; also Hu 2009 RSE 113: 2118 for the FAI/AFAI idea):
  * background = a moving median of AFAI (here ~25 km blocks, interpolated), subtracted so
    that only local positive anomalies count (Wang & Hu used a 51 x 51 km median);
  * a pixel holds floating algae when the AFAI anomaly is above 1.79e-4, the Wang & Hu
    2016 threshold, which corresponds to about 1% Sargassum cover of the pixel (their
    linear unmixing end-member for 100% cover is AFAI = 0.0179);
  * pixels next to clouds are dropped (cloud edges give false positives), and so is water
    shallower than 66 ft (bottom and turbid coastal water also raise AFAI);
  * single isolated pixels are dropped as noise.
Density index (0..1) = (anomaly - 1.79e-4) / (1.79e-3 - 1.79e-4), clipped: about 1% cover
is a trace, about 10% cover or more counts as a full weedline. Detected pixels get at
least 0.2 so even a thin line shows.

Output on the chlorophyll grid (0.016 deg, row 0 = north), uint8:
  0..100 = density index * 100 (0 = clear water, no weed seen), 255 = no data (cloud, land,
  shallow water, outside the swath). The hot spot worker adds the "nearby" halo itself.
"""
import argparse, datetime as dt, json, os, sys, time, urllib.parse
import numpy as np
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from fetch_satellite import (  # noqa: E402
    SOUTH, NORTH, WEST, EAST, SST_STEP, CHL_STEP, grid, http_get, log, regrid_nearest, load_depth, depth_on, write)

AOML = "https://cwcgom.aoml.noaa.gov/erddap"
# 1-day first: the 3- and 7-day products are cumulative (they keep the highest reading), which
# piles up sensor noise into fake "weed" (Dec 19 2026: a third of clear water flagged).
DATASETS = [("noaa_aoml_atlantic_oceanwatch_AFAI_1D", "1-day"),
            ("noaa_aoml_atlantic_oceanwatch_AFAI_3D", "3-day composite"),
            ("noaa_aoml_atlantic_oceanwatch_AFAI_7D", "7-day composite")]
VAR = "AFAI"

AFAI_THRESHOLD = 1.79e-4   # Wang & Hu 2016: ~1% Sargassum cover
AFAI_FULL = 1.79e-3        # ~10% cover = density index 1
MIN_INDEX = 0.2            # floor for any detected pixel so thin lines still show
SHALLOW_FT = 66            # same as the coastal chlorophyll mask: AFAI not trusted inside
BG_BLOCK = 17              # background median block, pixels (~25 km at 0.015 deg)
MAX_DETECT_FRAC = 0.05     # more than this share of clear water "detected" = noisy or bad scene: skip it
NOISE_K = 4.0              # anomaly must also beat NOISE_K x the scene's robust noise level (MAD)
MIN_BLOB = 4               # smallest weed patch kept, native pixels (drops speckle)
MAX_AGE_DAYS = 10          # older than this and the app (and the restore step) ignore it
FILL_DAYS = 2              # 1-day dataset: fill cloud gaps from up to this many earlier days
MIN_CLEAR_PCT = 25         # a day with less of the box readable than this is "too cloudy" (same as js/satellite.js)


# ---------------------------------------------------------------------------
# ERDDAP access (AOML server; same request style as tools/fetch_satellite.py)
# ---------------------------------------------------------------------------
def aoml_times(ds):
    txt = http_get(f"{AOML}/griddap/{ds}.csv0?time", tries=2, timeout=120).decode()
    return [t.strip() for t in txt.split("\n") if t.strip()]


def aoml_lat_desc(ds):
    try:
        info = http_get(f"{AOML}/info/{ds}/index.csv", tries=2, timeout=120).decode()
    except Exception:
        return None
    for line in info.split("\n"):
        if line.startswith("dimension,latitude,"):
            return "averageSpacing=-" in line
    return None


def aoml_grid(ds, t, workdir, lat_desc):
    """One time step of AFAI over the Florida box -> (array, lat, lon). NaN = no data."""
    import netCDF4
    orders = [lat_desc] if lat_desc is not None else [False, True]
    last = None
    for desc in orders:
        la = f"[({NORTH}):1:({SOUTH})]" if desc else f"[({SOUTH}):1:({NORTH})]"
        q = f"{VAR}[({t})]{la}[({WEST}):1:({EAST})]"
        url = f"{AOML}/griddap/{ds}.nc?{urllib.parse.quote(q, safe='[]():,')}"
        path = os.path.join(workdir, f"{ds}_{t[:10]}.nc")
        try:
            http_get(url, path, tries=2, timeout=300)
        except Exception as e:
            last = e
            continue
        d = netCDF4.Dataset(path)
        a = np.ma.filled(d[VAR][:].astype("f4"), np.nan)
        a = a.reshape(a.shape[-2], a.shape[-1])
        lat = np.asarray(d["latitude"][:], "f8")
        lon = np.asarray(d["longitude"][:], "f8")
        d.close()
        os.remove(path)
        return a, lat, lon
    raise last


# ---------------------------------------------------------------------------
# Processing (pure numpy; checked on synthetic data by dev/sargassum-check.py)
# ---------------------------------------------------------------------------
def background(afai, block=BG_BLOCK):
    """Smooth AFAI background: block nanmedian, then bilinear back to full size."""
    h, w = afai.shape
    by, bx = -(-h // block), -(-w // block)
    pad = np.full((by * block, bx * block), np.nan, "f4")
    pad[:h, :w] = afai
    blocks = pad.reshape(by, block, bx, block).transpose(0, 2, 1, 3).reshape(by, bx, -1)
    with np.errstate(all="ignore"):
        import warnings
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", RuntimeWarning)
            med = np.nanmedian(blocks, axis=2)
    # fill blocks that were all cloud from their neighbours (or the scene median)
    if np.isnan(med).all():
        return np.zeros_like(afai)
    if np.isnan(med).any():
        idx = ndimage.distance_transform_edt(np.isnan(med), return_distances=False, return_indices=True)
        med = med[tuple(idx)]
    # block centres -> pixel coordinates
    yy = (np.arange(h) + 0.5) / block - 0.5
    xx = (np.arange(w) + 0.5) / block - 0.5
    Y, X = np.meshgrid(yy, xx, indexing="ij")
    return ndimage.map_coordinates(med, [Y, X], order=1, mode="nearest").astype("f4")


def density_index(afai, shallow=None):
    """AFAI (native grid) -> density 0..1, NaN = no data. shallow: bool mask to drop."""
    valid = np.isfinite(afai)
    if shallow is not None:
        valid &= ~shallow
    a = np.where(valid, afai, np.nan)
    anom = a - background(a)
    near_cloud = ndimage.binary_dilation(~np.isfinite(afai), iterations=2)
    ok = valid & ~near_cloud & np.isfinite(anom)
    # noise floor: robust spread of the anomaly over clear water (weed is rare, so this is the noise)
    sigma = 1.4826 * float(np.nanmedian(np.abs(anom[ok] - np.nanmedian(anom[ok])))) if ok.sum() > 100 else 0.0
    thr = max(AFAI_THRESHOLD, NOISE_K * sigma)
    det = ok & (np.nan_to_num(anom, nan=-1) > thr)
    # drop isolated single pixels (noise); keep thin lines (8-connected)
    if det.any():
        lab, n = ndimage.label(det, structure=np.ones((3, 3)))
        sizes = ndimage.sum(det, lab, index=np.arange(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= MIN_BLOB
        det = keep[lab]
    clear = int((valid & ~near_cloud).sum())
    if clear > 1000 and det.sum() > MAX_DETECT_FRAC * clear:
        raise ValueError(f"{int(det.sum())} of {clear} clear pixels flagged (threshold {thr:.2e}): scene too noisy, skipped")
    d = np.clip((np.nan_to_num(anom) - thr) / max(AFAI_FULL - thr, 1e-4), 0, 1)
    d = np.where(det, np.maximum(d, MIN_INDEX), 0.0).astype("f4")
    # widen lines by one pixel (~1 mile) so a weedline 1 pixel wide still registers after regrid
    d = ndimage.grey_dilation(d, size=(3, 3))
    # cells next to clouds were not checked: no data unless a line reaches them
    return np.where((valid & ~near_cloud) | (d > 0), d, np.nan).astype("f4")


def fill_older(newest, older):
    """Fill NaN (cloud) cells of newest from older density arrays, in order."""
    v = newest.copy()
    for o in older:
        m = np.isnan(v) & np.isfinite(o)
        v[m] = o[m]
    return v


def enc_sarg(d):
    return np.where(np.isfinite(d), np.clip(np.rint(d * 100), 0, 100), 255).astype("u1")


def to_app_grid(d, lat, lon):
    clat, clon = grid(CHL_STEP)
    return regrid_nearest(d, lat, lon, clat, clon)


def shallow_mask(dhdr, dgrid, lat, lon):
    dep = depth_on(dhdr, dgrid, lat, lon)
    return ~(dep >= SHALLOW_FT)  # land (0) and shallow water


def base_manifest(now):
    slat, slon = grid(SST_STEP)
    clat, clon = grid(CHL_STEP)
    return {
        "generated": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "grids": {
            "sst": {"north": float(slat[0]), "south": float(slat[-1]), "west": float(slon[0]), "east": float(slon[-1]),
                    "width": len(slon), "height": len(slat), "step": SST_STEP},
            "chl": {"north": float(clat[0]), "south": float(clat[-1]), "west": float(clon[0]), "east": float(clon[-1]),
                    "width": len(clon), "height": len(clat), "step": CHL_STEP},
        },
        "encoding": {}, "products": {}, "errors": [],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/sat")
    ap.add_argument("--repo", default=".")
    ap.add_argument("--work", default="/tmp/satwork")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    os.makedirs(a.work, exist_ok=True)
    now = dt.datetime.now(dt.timezone.utc)
    mpath = os.path.join(a.out, "manifest.json")
    manifest = json.load(open(mpath)) if os.path.exists(mpath) else base_manifest(now)
    manifest.setdefault("encoding", {})["sargassum"] = "uint8 density 0..100, 255 none"
    dhdr, dgrid = load_depth(a.repo)
    errors = []
    done = False
    for ds, label in DATASETS:
        try:
            times = aoml_times(ds)
            if not times:
                raise RuntimeError("no time steps")
            newest = dt.datetime.fromisoformat(times[-1].replace("Z", "+00:00"))
            age = (now - newest).total_seconds() / 86400
            log("AFAI", ds, "newest", times[-1], f"{age:.1f} days old")
            if age > MAX_AGE_DAYS:
                raise RuntimeError(f"newest {times[-1][:10]} is older than {MAX_AGE_DAYS} days")
            desc = aoml_lat_desc(ds)
            if ds.endswith("_1D"):
                # newest first; walk back to the newest day that is clear enough to see weed, so a
                # cloudy day shows the last clear image (with its date) instead of nothing
                cand = [t for t in times[-(MAX_AGE_DAYS + 1):]
                        if (now - dt.datetime.fromisoformat(t.replace("Z", "+00:00"))).total_seconds() / 86400 <= MAX_AGE_DAYS]
                cand = cand[::-1]
                pool = times[-(MAX_AGE_DAYS + FILL_DAYS + 1):]
            else:
                cand, pool = times[-1:], times[-1:]
            cache = {}
            shape = [None]

            def dens_of(t):
                """Density array for one time step (cached); None if it could not be read."""
                if t not in cache:
                    try:
                        afai, lat_, lon_ = aoml_grid(ds, t, a.work, desc)
                    except Exception as e:  # noqa: BLE001
                        log("  skip", t, e)
                        cache[t] = None
                        return None
                    if shape[0] is None:
                        shape[0] = (afai.shape, lat_, lon_)
                    elif afai.shape != shape[0][0]:
                        cache[t] = None
                        return None
                    ok = np.isfinite(afai)
                    if ok.any():
                        log(f"  {t[:10]} AFAI p50 {np.nanpercentile(afai, 50):.2e} p99 {np.nanpercentile(afai, 99):.2e}, "
                            f"{100 * ok.mean():.0f}% clear")
                    try:
                        cache[t] = density_index(afai, shallow_mask(dhdr, dgrid, lat_, lon_))
                    except ValueError as e:
                        # one noisy day (e.g. haze) is skipped; before Dec 21 2026 it ended the whole
                        # 1-day attempt and the app fell back to the noisier 3-day composite
                        log("  skip", t[:10], e)
                        cache[t] = None
                return cache[t]

            # share of open water (not land or shallows) that could be seen: what the app's
            # "only X% of the water could be seen" means (before Dec 21 2026 land counted as cloud)
            cl_lat, cl_lon = grid(CHL_STEP)
            water = depth_on(dhdr, dgrid, cl_lat, cl_lon) >= SHALLOW_FT

            def clear_pct(enc):
                return round(100 * float(((enc != 255) & water).sum()) / max(1, int(water.sum())), 1)

            first = None
            newest_seen = None   # (date, clear_pct) of the newest day we could read
            pick = None          # (time, enc)
            for t in cand:
                d0 = dens_of(t)
                if d0 is None:
                    continue
                i = pool.index(t)
                older = [(tt, x) for tt, x in ((tt, dens_of(tt)) for tt in reversed(pool[max(0, i - FILL_DAYS):i])) if x is not None]
                _, lat, lon = shape[0]
                enc = enc_sarg(to_app_grid(fill_older(d0, [x for _, x in older]), lat, lon))
                # oldest day that actually filled a cloud gap, so the app can say "Dec 16-18"
                gap, oldest = np.isnan(d0), t
                for tt, x in older:
                    if (gap & np.isfinite(x)).any():
                        oldest = tt
                    gap &= ~np.isfinite(x)
                clear = clear_pct(enc)
                if newest_seen is None:
                    newest_seen = (t, clear)
                    first = (t, enc, oldest)
                if clear >= MIN_CLEAR_PCT or not ds.endswith("_1D"):
                    pick = (t, enc, oldest)
                    break
                log(f"  {t[:10]} too cloudy ({clear}% clear), trying the day before")
            if newest_seen is None:
                raise RuntimeError("no time step could be read")
            if pick is None:
                pick = first  # every recent day too cloudy: keep the newest, the app says "too cloudy"
            t_use, enc, t_oldest = pick
            tag = t_use[:10].replace("-", "")
            fname = write(os.path.join(a.out, f"sargassum_{tag}.bin"), enc)
            seen = int(((enc > 0) & (enc != 255)).sum())
            manifest["products"]["sargassum"] = {
                "label": "Weedlines (Sargassum)", "kind": "sargassum", "grid": "chl", "max_age_days": MAX_AGE_DAYS, "version": 2,
                "min_clear_pct": MIN_CLEAR_PCT,
                "source": f"USF Alternative Floating Algae Index, {label} (NOAA AOML ERDDAP {ds}); "
                          f"weed = AFAI anomaly > {AFAI_THRESHOLD:g} (Wang & Hu 2016)",
                "items": [{"date": t_use[:10], "time": t_use, "file": fname, "cells": seen,
                           "clear_pct": clear_pct(enc)}]}
            if t_oldest != t_use:
                manifest["products"]["sargassum"]["items"][0]["from_date"] = t_oldest[:10]  # cloud gaps filled from here on
            if newest_seen[0] != t_use:
                # newer day(s) NOAA had but too cloudy: the app says "old image, too cloudy"
                manifest["products"]["sargassum"]["newest"] = {"date": newest_seen[0][:10], "clear_pct": newest_seen[1]}
            log("sargassum", ds, t_use[:10], seen, "weed cells", f"(newest {newest_seen[0][:10]})")
            done = True
            break
        except Exception as e:
            log("AFAI", ds, "failed:", e)
            errors.append(f"sargassum_{ds}: {e}")
    if not done:
        manifest.setdefault("errors", []).extend(errors)
    json.dump(manifest, open(mpath, "w"), indent=1)
    if not done:
        sys.exit(1)  # the workflow step is continue-on-error; the restore step brings back the last good file


if __name__ == "__main__":
    main()
