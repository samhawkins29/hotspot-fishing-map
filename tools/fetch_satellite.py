#!/usr/bin/env python3
"""Fetch, clip, gap-fill and package satellite layers for the app.

Runs in GitHub Actions on a schedule (see .github/workflows/pages.yml), so the
browser never has to talk to NOAA directly (CoastWatch ERDDAP sends no CORS
headers). Everything is clipped to the Florida box and written as small binary
grids plus a manifest the app reads on every open. AREA=west does the same for
the Gulf west of Florida (tools/area.py, tools/west_sat.sh), as a run of its own,
so nothing Florida gets can change or fail because of it.

Products
  sst_latest   GOES-19 hourly SST composite (newest clear reading per spot over
               the last N hours), gaps filled from the newest single-pass and
               then blended SST. Comes with a per-spot age grid.
  sst_pass     NOAA ACSPO super-collated daily SST (single pass), last 7 days,
               cloud gaps filled from up to 2 earlier days.
  sst_blend    NOAA Geo-polar Blended SST (cloud-free analysis), last 7 days.
  chl          NOAA-21 VIIRS chlorophyll (750 m US sector), else NOAA-20 4 km (ERDDAP, or
               NOAA STAR THREDDS when ERDDAP is empty), last 7 days, gaps filled
               from up to 3 earlier days, then from Sentinel-3A OLCI.
  front        Temperature-front strength and side from sst_latest, for hot spots.
  chledge      Chlorophyll edge score from chl, for hot spots.
  breaks       Trolling breaks: isotherm lines where SST changes 3 F or more within
               about 5 nm, from sst_latest (see tools/sst_breaks.py).
  gulfstream   Today's Gulf Stream / Loop Current band, edges and flow arrows, from
               NOAA altimetry currents snapped to the sst_latest warm wall
               (see tools/gulf_stream.py).

Grids are row 0 = north. Encodings (little-endian):
  SST   uint16  degrees F * 100, 0 = no data
  CHL   uint16  (log10(mg/m3) + 3) * 10000, 0 = no data
  AGE   uint8   hours since the reading, 255 = no data (0 = fresh)
  FRONT int8    front strength 0..100, sign + warm side / - cold side
  EDGE  uint8   chlorophyll edge score 0..100, 255 = not computed
"""
import argparse, datetime as dt, json, math, os, re, sys, time, urllib.request, urllib.error
import numpy as np
import netCDF4
from scipy import ndimage
import contourpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from area import DATA, EAST, NORTH, SOUTH, WEST  # noqa: E402
from sst_breaks import breaks_geojson  # noqa: E402
from gulf_stream import gulfstream_geojson  # noqa: E402

# CoastWatch ERDDAP servers, tried in order for each dataset. The main NOAA CoastWatch server
# sometimes drops its whole dataset list for a day or more (Dec 20 2026: every dataset 404);
# the West Coast node mirrors some of the same dataset IDs.
ERDDAP_SERVERS = ["https://coastwatch.noaa.gov/erddap", "https://coastwatch.pfeg.noaa.gov/erddap"]
# NOAA AOML's CoastWatch Caribbean/Gulf node: home of the "miamicurrents" altimetry currents
# (coastwatch.pfeg only redirects there). Also the weedline source (tools/fetch_sargassum.py).
AOML_ERDDAP = "https://cwcgom.aoml.noaa.gov/erddap"
# dataset -> servers to try, for datasets that don't live on the CoastWatch pair
DATASET_SERVERS = {"miamicurrents": [AOML_ERDDAP]}
# A server that hangs (time-outs, 5xx) instead of answering 404 is marked down for the rest of
# the run, so one sick server can't eat the whole job (Dec 20 2026: about 6 minutes of retries per dataset check
# on coastwatch.noaa.gov ran the job into its 40-minute limit and nothing was deployed).
PROBE_TIMEOUT = 25      # seconds for "does this server have the dataset?" checks
PROBE_TRIES = 2
_down = set()
GOES_BUCKET = "https://noaa-goes19.s3.amazonaws.com"

SST_STEP = 0.02
CHL_STEP = 0.016

UA = {"User-Agent": "hotspot-fishing-map data job (github actions)"}


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def grid(step):
    lats = np.round(np.arange(NORTH, SOUTH - step / 2, -step), 6)
    lons = np.round(np.arange(WEST, EAST + step / 2, step), 6)
    return lats, lons


def http_get(url, dest=None, tries=3, timeout=180):
    last = None
    for i in range(tries):
        if _deadline_passed():
            raise TimeoutError("job time budget used up")
        left = _budget_left()
        try:
            req = urllib.request.Request(url, headers=UA)
            # never wait past the time budget (the workflow's hard stop is a few minutes later)
            with urllib.request.urlopen(req, timeout=max(5, min(timeout, left)) if left is not None else timeout) as r:
                data = r.read()
        except urllib.error.HTTPError as e:
            last = e
            if 400 <= e.code < 500:  # 404 etc.: asking again won't help
                break
            log("  retry", i + 1, url[:120], e)
            time.sleep(4 * (i + 1))
            continue
        except Exception as e:  # network error or time-out
            last = e
            log("  retry", i + 1, url[:120], e)
            time.sleep(4 * (i + 1))
            continue
        if dest:  # outside the try: a local disk error is not a server problem
            with open(dest, "wb") as f:
                f.write(data)
            return dest
        return data
    raise last


_t0 = time.time()
_budget_s = None


def _deadline_passed():
    return _budget_s is not None and time.time() - _t0 > _budget_s


def _budget_left():
    return None if _budget_s is None else _budget_s - (time.time() - _t0)


def _server_of_url(url):
    for srv in ERDDAP_SERVERS + [AOML_ERDDAP]:
        if url.startswith(srv):
            return srv
    return None


def _is_outage(e):
    """Time-out, connection failure or 5xx: the server is sick, not just missing a dataset."""
    import socket
    if isinstance(e, urllib.error.HTTPError):
        # 502/503/504 = the server or its gateway is down; a plain 500 is often one dataset's own error
        return e.code in (502, 503, 504)
    return isinstance(e, (urllib.error.URLError, TimeoutError, socket.timeout, ConnectionError))


def erddap_get(url, **kw):
    """http_get for an ERDDAP URL; marks the server down after an outage-type failure."""
    srv = _server_of_url(url)
    if srv in _down:
        raise RuntimeError(f"{srv} is down this run")
    try:
        return http_get(url, **kw)
    except Exception as e:
        if srv and _is_outage(e) and not _deadline_passed():
            log("  marking", srv, "down for this run:", e)
            _down.add(srv)
        raise


# ---------------------------------------------------------------------------
# ERDDAP helpers
# ---------------------------------------------------------------------------
_server_of = {}
_times_of = {}


def erddap_server(ds):
    """First ERDDAP server that lists ds with at least one time step (cached per run)."""
    if ds in _server_of:
        return _server_of[ds]
    last = None
    for srv in DATASET_SERVERS.get(ds, ERDDAP_SERVERS):
        if srv in _down:
            last = RuntimeError(f"{srv} is down this run")
            continue
        try:
            txt = erddap_get(f"{srv}/griddap/{ds}.csv0?time", tries=PROBE_TRIES, timeout=PROBE_TIMEOUT).decode()
            times = [t.strip() for t in txt.split("\n") if t.strip()]
            if times:
                _server_of[ds], _times_of[ds] = srv, times
                if srv != ERDDAP_SERVERS[0]:
                    log("  using", srv, "for", ds)
                return srv
            last = RuntimeError(f"{ds}: no time steps on {srv}")
        except Exception as e:  # noqa: BLE001
            last = e
    raise last or RuntimeError(f"{ds}: no ERDDAP server has it")


def erddap_url(ds):
    return f"{erddap_server(ds)}/griddap/{ds}"


def erddap_times(ds):
    erddap_server(ds)
    return _times_of[ds]


def erddap_lat_desc(ds):
    info = erddap_get(f"{erddap_server(ds)}/info/{ds}/index.csv", tries=2, timeout=60).decode()
    for line in info.split("\n"):
        if line.startswith("dimension,latitude,"):
            return "averageSpacing=-" in line
    return False


def erddap_grid(ds, var, t, stride, workdir, has_alt=False, lat_desc=False, extra_vars=()):
    """Fetch one time step of var(s) over the Florida box. Returns dict of arrays + lat/lon."""
    la = f"[({NORTH}):{stride}:({SOUTH})]" if lat_desc else f"[({SOUTH}):{stride}:({NORTH})]"
    lo = f"[({WEST}):{stride}:({EAST})]"
    alt = "[(0.0)]" if has_alt else ""
    sel = f"[({t})]{alt}{la}{lo}"
    q = ",".join(v + sel for v in (var,) + tuple(extra_vars))
    url = f"{erddap_url(ds)}.nc?{urllib.parse.quote(q, safe='[]():,')}"
    path = os.path.join(workdir, f"{ds}_{t[:10]}.nc")
    erddap_get(url, dest=path, tries=2, timeout=240)
    d = netCDF4.Dataset(path)
    out = {}
    for v in (var,) + tuple(extra_vars):
        a = d[v][:]
        a = np.ma.filled(a.astype("f4"), np.nan)
        a = a.reshape(a.shape[-2], a.shape[-1])
        units = getattr(d[v], "units", "")
        out[v] = (a, units)
    lat = np.asarray(d["latitude"][:], "f8")
    lon = np.asarray(d["longitude"][:], "f8")
    d.close()
    os.remove(path)
    return out, lat, lon


# NOAA STAR THREDDS (same NOAA-20 VIIRS chlorophyll as CoastWatch ERDDAP, read over OPeNDAP)
THREDDS_CHL = "https://coastwatch.noaa.gov/thredds/dodsC/CoastWatch/VIIRS/n20/chloci/DailyGlobal/WW00"
THREDDS_CHL_VAR = "chl_oci"
THREDDS_CHL_LABEL = "NOAA-20 VIIRS chlorophyll 4 km (NOAA STAR THREDDS, newer than CoastWatch ERDDAP)"


THREDDS_HOST = "https://coastwatch.noaa.gov/erddap"  # same machine as the main ERDDAP: share its "down" flag


def _with_timeout(fn, secs, *args):
    """Run fn in a daemon thread; give up after secs (OPeNDAP reads in netCDF4 have no timeout of their own)."""
    import threading
    left = _budget_left()
    if left is not None:
        secs = max(5, min(secs, left))
    box = {}

    def run():
        try:
            box["v"] = fn(*args)
        except Exception as e:  # noqa: BLE001
            box["e"] = e
    th = threading.Thread(target=run, daemon=True)
    th.start()
    th.join(secs)
    if th.is_alive():
        _down.add(THREDDS_HOST)
        raise TimeoutError(f"THREDDS did not answer in {secs:.0f} s")
    if "e" in box:
        raise box["e"]
    return box["v"]


def thredds_chl_open():
    """Open the aggregated daily N20 chlorophyll over OPeNDAP -> dict with times (ISO) and the Florida window."""
    if _deadline_passed():
        raise TimeoutError("job time budget used up")
    if THREDDS_HOST in _down:
        raise RuntimeError("coastwatch.noaa.gov is down this run")
    return _with_timeout(_thredds_chl_open, 90)


def _thredds_chl_open():
    d = netCDF4.Dataset(THREDDS_CHL)
    t = np.asarray(d["time_baseline"][:], "f8")  # seconds since 1970
    lat = np.asarray(d["rows"][:], "f8")
    lon = np.asarray(d["cols"][:], "f8")
    pad = 0.06
    iy = np.flatnonzero((lat <= NORTH + pad) & (lat >= SOUTH - pad))
    ix = np.flatnonzero((lon >= WEST - pad) & (lon <= EAST + pad))
    if not iy.size or not ix.size or not t.size:
        raise RuntimeError("THREDDS chlorophyll has no Florida window")
    times = [dt.datetime.fromtimestamp(x, dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ") for x in t[-12:]]
    return {"ds": d, "t": t[-12:], "n": len(t), "times": times,
            "iy": (int(iy[0]), int(iy[-1]) + 1), "ix": (int(ix[0]), int(ix[-1]) + 1),
            "lat": lat[iy[0]:iy[-1] + 1], "lon": lon[ix[0]:ix[-1] + 1]}


def thredds_chl_day(th, t_iso):
    """One day of THREDDS chlorophyll over the Florida box -> (array, lat, lon)."""
    if _deadline_passed():
        raise TimeoutError("job time budget used up")
    k = th["n"] - len(th["t"]) + th["times"].index(t_iso)
    (y0, y1), (x0, x1) = th["iy"], th["ix"]
    a = _with_timeout(lambda: th["ds"][THREDDS_CHL_VAR][k, 0, y0:y1, x0:x1], 120)
    return np.ma.filled(np.ma.asarray(a, "f4"), np.nan), th["lat"], th["lon"]


def regrid_nearest(a, lat, lon, tlat, tlon):
    """Nearest-neighbour regrid of a (lat, lon) array onto target lat/lon vectors."""
    if lat[0] > lat[-1]:
        lat = lat[::-1]; a = a[::-1]
    iy = np.clip(np.searchsorted(lat, tlat), 1, len(lat) - 1)
    iy -= (tlat - lat[iy - 1]) < (lat[iy] - tlat)
    ix = np.clip(np.searchsorted(lon, tlon), 1, len(lon) - 1)
    ix -= (tlon - lon[ix - 1]) < (lon[ix] - tlon)
    out = a[np.ix_(iy, ix)]
    # mask targets outside the source grid
    step_y = abs(lat[1] - lat[0]); step_x = abs(lon[1] - lon[0])
    oky = (tlat >= lat[0] - step_y) & (tlat <= lat[-1] + step_y)
    okx = (tlon >= lon[0] - step_x) & (tlon <= lon[-1] + step_x)
    out = out.copy()
    out[~oky, :] = np.nan
    out[:, ~okx] = np.nan
    return out


def to_f(a, units):
    u = units.lower()
    if u in ("k", "kelvin", "degree_k", "degrees_k"):
        return (a - 273.15) * 9 / 5 + 32
    return a * 9 / 5 + 32  # degree_C


def time_key(t):
    return dt.datetime.fromisoformat(t.replace("Z", "+00:00"))


# ---------------------------------------------------------------------------
# GOES-19 hourly SST
# ---------------------------------------------------------------------------
def goes_xy(lat_deg, lon_deg, H, a, b, lon0):
    """Geodetic lat/lon -> ABI fixed-grid scan angles (x, y) in radians (GOES-R PUG)."""
    lat = np.radians(lat_deg); lon = np.radians(lon_deg); l0 = np.radians(lon0)
    e2 = 1 - (b * b) / (a * a)
    phi_c = np.arctan((b * b) / (a * a) * np.tan(lat))
    rc = b / np.sqrt(1 - e2 * np.cos(phi_c) ** 2)
    sx = H - rc * np.cos(phi_c) * np.cos(lon - l0)
    sy = -rc * np.cos(phi_c) * np.sin(lon - l0)
    sz = rc * np.sin(phi_c)
    visible = H * (H - sx) >= sy * sy + (a * a) / (b * b) * sz * sz
    y = np.arctan(sz / sx)
    x = np.arcsin(-sy / np.sqrt(sx * sx + sy * sy + sz * sz))
    return x, y, visible


def goes_list(hours, now):
    keys = []
    for h in range(hours + 2):
        t = now - dt.timedelta(hours=h)
        prefix = f"ABI-L2-SSTF/{t.year}/{t.timetuple().tm_yday:03d}/{t.hour:02d}/"
        try:
            xml = http_get(f"{GOES_BUCKET}/?list-type=2&prefix={prefix}").decode()
        except Exception as e:
            log("  goes list failed", prefix, e)
            continue
        for k in re.findall(r"<Key>([^<]+)</Key>", xml):
            m = re.search(r"_s(\d{4})(\d{3})(\d{2})(\d{2})", k)
            if not m:
                continue
            ts = dt.datetime(int(m.group(1)), 1, 1, tzinfo=dt.timezone.utc) + dt.timedelta(
                days=int(m.group(2)) - 1, hours=int(m.group(3)), minutes=int(m.group(4)))
            m2 = re.search(r"_e(\d{4})(\d{3})(\d{2})(\d{2})", k)
            span = (int(m2.group(3)) * 60 + int(m2.group(4))) - (int(m.group(3)) * 60 + int(m.group(4))) if m2 else 0
            keys.append((ts, span % 1440, k))
    # one file per start hour: some hours also carry a 10-minute file (Dec 21 2026); keep the
    # full-hour one, so 12 files really cover 12 hours
    best = {}
    for ts, span, k in keys:
        hr = ts.replace(minute=0)
        if hr not in best or span > best[hr][1]:
            best[hr] = (ts, span, k)
    out = sorted(((ts, k) for ts, span, k in best.values()), reverse=True)
    return out[:hours]


def goes_composite(hours, workdir, now):
    lats, lons = grid(SST_STEP)
    LAT, LON = np.meshgrid(lats, lons, indexing="ij")
    best = np.full(LAT.shape, np.nan, "f4")
    best_t = np.full(LAT.shape, np.nan, "f8")
    files = goes_list(hours, now)
    log(f"GOES: {len(files)} hourly files")
    idx = None
    newest = None
    for ts, key in files:  # newest first
        path = os.path.join(workdir, "goes.nc")
        try:
            http_get(f"{GOES_BUCKET}/{key}", path, timeout=300)
            d = netCDF4.Dataset(path)
            if idx is None:
                p = d["goes_imager_projection"]
                x, y, vis = goes_xy(LAT, LON, p.perspective_point_height + p.semi_major_axis,
                                    p.semi_major_axis, p.semi_minor_axis, p.longitude_of_projection_origin)
                xs = d["x"]; ys = d["y"]
                x0, dx = float(xs.add_offset), float(xs.scale_factor)
                y0, dy = float(ys.add_offset), float(ys.scale_factor)
                ix = np.rint((x - x0) / dx).astype(int)
                iy = np.rint((y - y0) / dy).astype(int)
                n = d["SST"].shape[0]
                ok = vis & (ix >= 0) & (ix < n) & (iy >= 0) & (iy < n)
                r0, r1 = iy[ok].min(), iy[ok].max() + 1
                c0, c1 = ix[ok].min(), ix[ok].max() + 1
                idx = (ok, iy - r0, ix - c0, r0, r1, c0, c1)
            ok, ry, rx, r0, r1, c0, c1 = idx
            d.set_auto_maskandscale(True)
            sst = np.ma.filled(d["SST"][r0:r1, c0:c1].astype("f4"), np.nan)
            dqf = np.ma.filled(d["DQF"][r0:r1, c0:c1], 255)
            d.close()
            vals = np.full(LAT.shape, np.nan, "f4")
            q = np.full(LAT.shape, 255, "u1")
            vals[ok] = sst[ry[ok], rx[ok]]
            q[ok] = dqf[ry[ok], rx[ok]]
            vals[q != 0] = np.nan  # good quality only
            vals = (vals - 273.15) * 9 / 5 + 32
            take = np.isnan(best) & np.isfinite(vals) & (vals > 40) & (vals < 100)
            best[take] = vals[take]
            best_t[take] = ts.timestamp()
            newest = newest or ts
            log(f"  {ts:%Y-%m-%d %H:%M} new cells {int(take.sum())}, filled {int(np.isfinite(best).sum())}")
        except Exception as e:
            log("  GOES file failed", key, e)
        finally:
            if os.path.exists(path):
                os.remove(path)
    return best, best_t, newest


# ---------------------------------------------------------------------------
# Gap fill, outlines, fronts
# ---------------------------------------------------------------------------
def fill_from(values, times, ref_time, layers):
    """Fill NaNs in values from (array, epoch_seconds) layers; return values, age_hours.

    Each gap gets the NEWEST reading any layer has for that spot (ties go to the earlier layer).
    Before Dec 21 2026 layers were applied in list order, so a cloud-free analysis from two days
    ago (which covers every cell) hid fresher clear readings kept from the last build."""
    v = values.copy()
    t = times.copy()
    base_ok = np.isfinite(v)  # this pass's own readings are never replaced
    for arr, ts in layers:
        if arr is None:
            continue
        lt = np.full(v.shape, ts, "f8") if np.isscalar(ts) else ts
        # a reading stamped after ref_time (e.g. next day's OLCI for a chlorophyll day) only fills
        # cells nothing else has; it never wins over a real same-day or older reading
        later = lt > ref_time
        newer = np.isfinite(arr) & np.isfinite(lt) & ~base_ok & (
            np.isnan(v) | (~later & (lt > np.nan_to_num(t, nan=-np.inf))))
        v[newer] = arr[newer]
        t[newer] = lt[newer]
    age = np.where(np.isfinite(v), np.clip((ref_time - t) / 3600.0, 0, 254), 255)
    return v, age


def fill_stats(age, fresh_hours=3):
    """Share of the map that is older gap fill, and its median age (hours), for honest labels."""
    ok = age != 255
    n = int(ok.sum())
    if not n:
        return {}
    old = ok & (age > fresh_hours)
    st = {"fresh_pct": round(100.0 * (n - int(old.sum())) / n, 1)}
    if old.any():
        st["fill_median_age_h"] = int(np.median(age[old]))
    return st


def outline_geojson(age, lats, lons, fresh_hours):
    """Outline areas whose value came from an older reading than fresh_hours."""
    filled = (age != 255) & (age > fresh_hours)
    feats = []
    if filled.any():
        m = ndimage.binary_opening(filled, iterations=1).astype("f4")
        m = ndimage.uniform_filter(m, 3)
        gen = contourpy.contour_generator(lons, lats, m, line_type="Separate")
        for seg in gen.lines(0.5):
            if len(seg) < 6:
                continue
            # median age of filled cells near this outline
            cy = np.clip(np.rint((NORTH - seg[:, 1]) / (lats[0] - lats[1])).astype(int), 0, len(lats) - 1)
            cx = np.clip(np.rint((seg[:, 0] - WEST) / (lons[1] - lons[0])).astype(int), 0, len(lons) - 1)
            ages = age[cy, cx]
            ages = ages[(ages != 255) & (ages > fresh_hours)]
            a = float(np.median(ages)) if ages.size else float(np.median(age[filled]))
            coords = [[round(float(x), 4), round(float(y), 4)] for x, y in seg[::2]]
            if coords[-1] != [round(float(seg[-1][0]), 4), round(float(seg[-1][1]), 4)]:
                coords.append([round(float(seg[-1][0]), 4), round(float(seg[-1][1]), 4)])
            feats.append({"type": "Feature", "properties": {"age_h": round(a)},
                          "geometry": {"type": "LineString", "coordinates": coords}})
    return {"type": "FeatureCollection", "features": feats}


def thresholds(table, km):
    for row in table:
        if km <= row["grid_km_max"]:
            return row["G50"], row["Gsat"]
    return table[-1]["G50"], table[-1]["Gsat"]


def gradient_strength(field, lats, step_deg, g50, gsat, seam=None, min_front_cells=12, soft=None):
    """Sobel gradient per km on a lat/lon grid, Belkin-O'Reilly style (median first).

    seam: optional bool mask of cells next to a change of data source (e.g. a
    gap-fill edge), where gradients are artefacts and are ignored.
    soft: optional bool mask of coarse/old cells that get heavier smoothing.
    Front fragments smaller than min_front_cells are dropped as noise.
    """
    nanmask = ~np.isfinite(field)
    f = np.where(nanmask, np.nanmean(field) if np.isfinite(field).any() else 0, field)
    f = ndimage.median_filter(f, size=3)
    f1 = ndimage.gaussian_filter(f, sigma=1.0)
    f = np.where(soft, ndimage.gaussian_filter(f, sigma=2.5), f1) if soft is not None else f1
    gx = ndimage.sobel(f, axis=1) / 8.0
    gy = ndimage.sobel(f, axis=0) / 8.0
    dx_km = step_deg * 111.32 * np.cos(np.radians(lats))[:, None]
    dy_km = step_deg * 111.32
    G = np.sqrt((gx / dx_km) ** 2 + (gy / dy_km) ** 2)
    bad = ndimage.binary_dilation(nanmask, iterations=2)
    if seam is not None:
        bad |= seam
    G[bad] = np.nan
    # Scene-adaptive threshold (rules: G50 = 90th percentile, clamped to 0.5x..2x the table value)
    if np.isfinite(G).sum() > 1000:
        p90 = float(np.nanpercentile(G, 90))
        ratio = gsat / g50
        g50 = min(max(p90, 0.5 * g50), 2 * g50)
        gsat = g50 * ratio
    F_cell = np.clip((G - 0.5 * g50) / (gsat - 0.5 * g50), 0, 1)
    front = np.nan_to_num(G) >= g50
    if front.any() and min_front_cells > 1:
        lab, n = ndimage.label(front, structure=np.ones((3, 3)))
        sizes = ndimage.sum(front, lab, index=np.arange(1, n + 1))
        keep = np.zeros(n + 1, bool)
        keep[1:] = sizes >= min_front_cells
        front = keep[lab]
        F_cell = np.where(front | (np.nan_to_num(G) < g50), F_cell, np.minimum(F_cell, 0.3))
    if front.any():
        d_cells = ndimage.distance_transform_edt(~front)
        d_km = d_cells * step_deg * 111.32 * np.cos(np.radians(lats))[:, None] ** 0.5
        F_prox = np.exp(-d_km / 10.0)
    else:
        F_prox = np.zeros_like(G)
    F = np.fmax(np.nan_to_num(F_cell), F_prox)
    F[nanmask] = np.nan
    return F, g50, gsat


# ---------------------------------------------------------------------------
# Writers
# ---------------------------------------------------------------------------
def enc_sst(a):
    return np.where(np.isfinite(a), np.clip(np.rint(a * 100), 1, 65535), 0).astype("<u2")


def enc_chl(a):
    ok = np.isfinite(a) & (a > 0.001)
    v = np.where(ok, (np.log10(np.where(ok, a, 1)) + 3) * 10000, 0)
    return np.where(ok, np.clip(np.rint(v), 1, 65535), 0).astype("<u2")


def previous_latest(base, shape, max_age_h=168):
    """Last build's filled "latest" SST from the live site -> (values F, epoch seconds per cell).

    Used as the last gap-fill layer, so a run that can't reach ACSPO or the cloud-free products
    still shows the newest older clear readings (with their real age) instead of holes.
    Cells older than max_age_h are dropped."""
    m = json.loads(http_get(base + "manifest.json", tries=2))
    if m.get("grids", {}).get("sst", {}).get("width") != shape[1] or m["grids"]["sst"].get("height") != shape[0]:
        raise RuntimeError("previous build has a different SST grid")
    it = m["products"]["sst_latest"]["items"][0]
    v = np.frombuffer(http_get(base + it["file"], tries=2), "<u2").reshape(shape).astype("f4")
    age = np.frombuffer(http_get(base + it["age"], tries=2), "u1").reshape(shape).astype("f8")
    ok = (v > 0) & (age < 255) & (age <= max_age_h)
    t0 = time_key(it["time"]).timestamp()
    return np.where(ok, v / 100.0, np.nan), np.where(ok, t0 - age * 3600, np.nan), it["time"]


def write(path, arr):
    arr.tofile(path)
    return os.path.basename(path)


def load_depth(repo):
    hdr = json.load(open(os.path.join(repo, DATA, "depth.json")))
    g = np.fromfile(os.path.join(repo, DATA, "depth.bin"), "<u2").reshape(hdr["height"], hdr["width"])
    return hdr, g


def depth_on(hdr, g, lats, lons):
    iy = np.clip(np.rint((hdr["north"] - lats) / (hdr["north"] - hdr["south"]) * (hdr["height"] - 1)).astype(int), 0, hdr["height"] - 1)
    ix = np.clip(np.rint((lons - hdr["west"]) / (hdr["east"] - hdr["west"]) * (hdr["width"] - 1)).astype(int), 0, hdr["width"] - 1)
    return g[np.ix_(iy, ix)].astype("f4")


# ---------------------------------------------------------------------------
def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/sat")
    ap.add_argument("--repo", default=".")
    ap.add_argument("--days", type=int, default=7)
    ap.add_argument("--goes-hours", type=int, default=12)
    ap.add_argument("--work", default="/tmp/satwork")
    ap.add_argument("--prev", default="https://samhawkins29.github.io/hotspot-fishing-map/data/sat/",
                    help="live data/sat URL: last build's latest SST is the final gap-fill layer ('' = off)")
    ap.add_argument("--skip", default="", help="comma list: goes,pass,blend,chl,gulfstream")
    ap.add_argument("--budget-min", type=float, default=0,
                    help="stop starting new downloads after this many minutes and write what we have (0 = no limit)")
    a = ap.parse_args()
    global _budget_s
    _budget_s = a.budget_min * 60 if a.budget_min > 0 else None
    skip = set(filter(None, a.skip.split(",")))
    os.makedirs(a.out, exist_ok=True)
    os.makedirs(a.work, exist_ok=True)
    rules = json.load(open(os.path.join(a.repo, "data/hotspot-rules.json")))
    fd = rules["scoring"]["front_detection"]
    now = dt.datetime.now(dt.timezone.utc)
    slat, slon = grid(SST_STEP)
    clat, clon = grid(CHL_STEP)
    manifest = {
        "generated": now.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "grids": {
            "sst": {"north": float(slat[0]), "south": float(slat[-1]), "west": float(slon[0]), "east": float(slon[-1]),
                    "width": len(slon), "height": len(slat), "step": SST_STEP},
            "chl": {"north": float(clat[0]), "south": float(clat[-1]), "west": float(clon[0]), "east": float(clon[-1]),
                    "width": len(clon), "height": len(clat), "step": CHL_STEP},
        },
        "encoding": {"sst": "uint16 F*100, 0 none", "chl": "uint16 (log10+3)*10000, 0 none",
                     "age": "uint8 hours, 255 none", "front": "int8 0..100 signed by side", "edge": "uint8 0..100, 255 none"},
        "products": {},
        "errors": [],
    }

    def err(where, e):
        log("ERROR", where, e)
        manifest["errors"].append(f"{where}: {e}")

    # ---- daily single-pass SST (ACSPO) ----
    pass_days = []
    if "pass" not in skip:
        try:
            ds = "noaacwLEOACSPOSSTL3SnrtCDaily"
            times = erddap_times(ds)[-(a.days + 2):]
            desc = erddap_lat_desc(ds)
            for t in times:
                got, lat, lon = erddap_grid(ds, "sea_surface_temperature", t, 1, a.work, lat_desc=desc,
                                            extra_vars=("quality_level",))
                sst, units = got["sea_surface_temperature"]
                ql, _ = got["quality_level"]
                sst = np.where(ql >= 4, sst, np.nan)
                pass_days.append((t, regrid_nearest(to_f(sst, units), lat, lon, slat, slon)))
                log("ACSPO", t, int(np.isfinite(pass_days[-1][1]).sum()), "cells")
        except Exception as e:
            err("sst_pass", e)

    # ---- daily cloud-free SST: Geo-polar Blended, or MUR when that can't be reached ----
    # (dataset, variable, stride onto the 0.02 deg grid, source label)
    blend_sources = [
        ("noaacwBLENDEDsstDNDaily", "analysed_sst", 1,
         "NOAA Geo-polar Blended SST, 5 km (CoastWatch ERDDAP noaacwBLENDEDsstDNDaily)"),
        ("jplMURSST41", "analysed_sst", 2,
         "NASA JPL MUR SST, 1 km cloud-free analysis (CoastWatch ERDDAP jplMURSST41), "
         "used because the Geo-polar Blended SST could not be reached"),
    ]
    blend_days = []
    blend_label = blend_sources[0][3]
    if "blend" not in skip:
        for ds, var, stride, label in blend_sources:
            try:
                times = erddap_times(ds)[-a.days:]
                desc = erddap_lat_desc(ds)
                got_days = []
                for t in times:
                    got, lat, lon = erddap_grid(ds, var, t, stride, a.work, lat_desc=desc)
                    sst, units = got[var]
                    got_days.append((t, regrid_nearest(to_f(sst, units), lat, lon, slat, slon)))
                    log("Cloud-free", ds, t, int(np.isfinite(got_days[-1][1]).sum()), "cells")
                if got_days:
                    blend_days, blend_label = got_days, label
                    break
            except Exception as e:
                err(f"sst_blend {ds}", e)

    # Write sst_pass with gap fill from up to 2 earlier days
    if pass_days:
        items = []
        for i in range(len(pass_days) - a.days if len(pass_days) > a.days else 0, len(pass_days)):
            t, v = pass_days[i]
            tt = time_key(t).timestamp()
            layers = [(pass_days[j][1], time_key(pass_days[j][0]).timestamp()) for j in range(i - 1, max(-1, i - 3), -1)]
            vf, age = fill_from(v, np.where(np.isfinite(v), tt, np.nan), tt, layers)
            tag = t[:10].replace("-", "")
            items.append({"date": t[:10], "time": t, "file": write(f"{a.out}/sst_pass_{tag}.bin", enc_sst(vf)),
                          "age": write(f"{a.out}/sst_pass_{tag}_age.bin", age.astype("u1")),
                          "outline": f"sst_pass_{tag}_fill.json"})
            json.dump(outline_geojson(age, slat, slon, 12), open(f"{a.out}/sst_pass_{tag}_fill.json", "w"), separators=(",", ":"))
        manifest["products"]["sst_pass"] = {"label": "Single pass (daily)", "kind": "sst", "items": items,
                                            "source": "NOAA ACSPO super-collated SST, 2 km (CoastWatch ERDDAP noaacwLEOACSPOSSTL3SnrtCDaily)"}
    if blend_days:
        items = []
        for t, v in blend_days:
            tag = t[:10].replace("-", "")
            items.append({"date": t[:10], "time": t, "file": write(f"{a.out}/sst_blend_{tag}.bin", enc_sst(v))})
        manifest["products"]["sst_blend"] = {"label": "Cloud-free blend (daily)", "kind": "sst", "items": items,
                                             "source": blend_label}

    # ---- GOES hourly latest ----
    latest = None
    latest_age = None
    if "goes" not in skip:
        try:
            g, gt, newest = goes_composite(a.goes_hours, a.work, now)
            if newest is not None:
                ref = newest.timestamp()
                layers = []
                if pass_days:
                    layers.append((pass_days[-1][1], time_key(pass_days[-1][0]).timestamp()))
                    if len(pass_days) > 1:
                        layers.append((pass_days[-2][1], time_key(pass_days[-2][0]).timestamp()))
                if blend_days:
                    layers.append((blend_days[-1][1], time_key(blend_days[-1][0]).timestamp()))
                prev_used = False
                if a.prev:
                    try:
                        pv, pt, ptime = previous_latest(a.prev, g.shape)
                        layers.append((pv, pt))
                        prev_used = bool(np.isfinite(pv).any())
                        log("previous latest", ptime, int(np.isfinite(pv).sum()), "cells")
                    except Exception as e:  # noqa: BLE001
                        log("previous latest not available", e)
                vf, age = fill_from(g, gt, ref, layers)
                fills = (["ACSPO"] if pass_days else []) + (
                    [("MUR" if "MUR" in blend_label else "Blended SST")] if blend_days else [])
                if prev_used:
                    v0, age0 = fill_from(g, gt, ref, layers[:-1])
                    if (np.isnan(v0) & np.isfinite(vf)).any() or ((age < age0) & (age0 != 255)).any():
                        fills.append("earlier clear readings (up to 7 days)")
                goes_label = "NOAA GOES-19 ABI hourly SST (NOAA Open Data on AWS), " + (
                    "gaps filled from " + " and ".join(fills) if fills else "no gap fill this run")
                latest = vf
                latest_age = age
                manifest["products"]["sst_latest"] = {
                    "label": "Latest (hourly)", "kind": "sst",
                    "source": goes_label,
                    "items": [{"date": newest.strftime("%Y-%m-%d"), "time": newest.strftime("%Y-%m-%dT%H:%M:%SZ"),
                               "file": write(f"{a.out}/sst_latest.bin", enc_sst(vf)),
                               "age": write(f"{a.out}/sst_latest_age.bin", age.astype("u1")),
                               "outline": "sst_latest_fill.json",
                               **fill_stats(age)}]}
                json.dump(outline_geojson(age, slat, slon, 3), open(f"{a.out}/sst_latest_fill.json", "w"), separators=(",", ":"))
        except Exception as e:
            err("sst_latest", e)
    if latest is None and pass_days:
        latest = pass_days[-1][1]
    if latest is None and blend_days:
        latest = blend_days[-1][1]

    dhdr, dgrid = load_depth(a.repo)

    # ---- fronts from the latest SST ----
    if latest is not None:
        try:
            km = SST_STEP * 111.32
            g50, gsat = thresholds(fd["thresholds_sst_c_per_km"], km)
            tc = (latest - 32) * 5 / 9
            seam = None
            soft = None
            if latest_age is not None:
                # cells where neighbouring readings are more than 6 h apart: a gap-fill seam, not a real front
                a_ = latest_age.astype("f4")
                a_[latest_age == 255] = np.nan
                amax = ndimage.maximum_filter(np.nan_to_num(a_, nan=-1), size=3)
                amin = -ndimage.maximum_filter(-np.nan_to_num(a_, nan=1e4), size=3)
                seam = ndimage.binary_dilation((amax - amin) > 6, iterations=1)
                # readings older than a day (often the coarse 5 km blend) are blocky: smooth them harder
                soft = (latest_age != 255) & (latest_age > 24)
            F, g50, gsat = gradient_strength(tc, slat, SST_STEP, g50, gsat, seam=seam, soft=soft)
            local = ndimage.uniform_filter(np.nan_to_num(tc, nan=np.nanmean(tc)), 5)
            side = np.where(tc >= local, 1, -1)
            fr = np.where(np.isfinite(F), np.rint(F * 100) * side, 0).astype("i1")
            write(f"{a.out}/front_latest.bin", fr)
            manifest["products"]["front"] = {"label": "Temperature fronts", "kind": "front", "grid": "sst",
                                             "items": [{"file": "front_latest.bin", "g50": g50, "gsat": gsat}]}
        except Exception as e:
            err("front", e)

        # ---- trolling breaks (steep SST changes) from the same latest SST ----
        try:
            depth_s = depth_on(dhdr, dgrid, slat, slon)
            fc, st = breaks_geojson(latest, slat, slon, age=latest_age, depth_ft=depth_s)
            json.dump(fc, open(f"{a.out}/breaks_latest.json", "w"), separators=(",", ":"))
            src = manifest["products"].get("sst_latest") or manifest["products"].get("sst_pass") or {}
            items = src.get("items") or [{}]
            manifest["products"]["breaks"] = {
                "label": "Trolling breaks", "kind": "breaks", "grid": "sst",
                "rule": "SST change of 3 F or more within about 5 nm; strong at 5 F; 77 F line flagged",
                "items": [{"file": "breaks_latest.json", "date": items[-1].get("date"), "time": items[-1].get("time"), **st}]}
            log("breaks", st)
        except Exception as e:
            err("breaks", e)

    # ---- Gulf Stream: altimetry currents, edge snapped to the latest SST ----
    if "gulfstream" not in skip:
        try:
            # Main CoastWatch first; when it's empty or down, the same NOAA AOML altimetry currents
            # from AOML's own ERDDAP (Dec 21 2026: coastwatch.noaa.gov listed no datasets at all).
            CUR_SOURCES = [("noaacwBLENDEDNRTcurrentsDaily",
                            "NOAA CoastWatch altimetry currents (noaacwBLENDEDNRTcurrentsDaily, 0.25 deg)"),
                           ("miamicurrents",
                            "NOAA AOML near-real-time altimetry currents (miamicurrents, 0.2 deg), used because "
                            "CoastWatch's copy could not be reached")]
            ds = ct = cur_label = None
            for cand, clabel in CUR_SOURCES:
                try:
                    ct = erddap_times(cand)
                    if ct:
                        ds, cur_label = cand, clabel
                        break
                except Exception as e:  # noqa: BLE001
                    err(f"gulfstream {cand}", e)
            if ds is None:
                raise RuntimeError("no currents dataset reachable")
            got = None
            for t in reversed(ct[-3:]):  # newest day that downloads cleanly
                try:
                    pad = 0.5  # a little outside the box so the edges interpolate
                    la = f"[({SOUTH - pad}):1:({NORTH + pad})]"
                    lo = f"[({WEST - pad}):1:({EAST + pad})]"
                    q = ",".join(f"{v}[({t})]{la}{lo}" for v in ("u_current", "v_current"))
                    path = os.path.join(a.work, "currents.nc")
                    erddap_get(f"{erddap_url(ds)}.nc?{urllib.parse.quote(q, safe='[]():,')}", dest=path, tries=2, timeout=120)
                    d = netCDF4.Dataset(path)
                    u = np.ma.filled(d["u_current"][:].astype("f8"), np.nan).reshape(d["u_current"].shape[-2:])
                    v = np.ma.filled(d["v_current"][:].astype("f8"), np.nan).reshape(d["v_current"].shape[-2:])
                    got = (t, u, v, np.asarray(d["latitude"][:], "f8"), np.asarray(d["longitude"][:], "f8"))
                    d.close(); os.remove(path)
                    if np.isfinite(u).sum() > 50:
                        break
                    got = None
                except Exception as e:
                    err(f"gulfstream_{t[:10]}", e)
            if got is None:
                raise RuntimeError("no currents day available")
            t, u, v, cla, clo = got
            src = manifest["products"].get("sst_latest") or manifest["products"].get("sst_pass") or {}
            sit = (src.get("items") or [{}])[-1]
            fc, st = gulfstream_geojson(latest, slat, slon, u, v, cla, clo, depth_ft=depth_on(dhdr, dgrid, slat, slon),
                                        sst_info=sit.get("time"), cur_time=t)
            json.dump(fc, open(f"{a.out}/gulfstream_latest.json", "w"), separators=(",", ":"))
            manifest["products"]["gulfstream"] = {
                "label": "Gulf Stream", "kind": "gulfstream",
                "source": f"{cur_label} with the edge snapped to the latest satellite SST",
                "items": [{"file": "gulfstream_latest.json", "date": t[:10], "time": t, "sst_time": sit.get("time"), **st}]}
            log("gulfstream", t, st)
        except Exception as e:
            err("gulfstream", e)

    # ---- chlorophyll ----
    if "chl" not in skip:
        try:
            # NOAA-21 750 m sector first; CoastWatch has dropped datasets without notice
            # (Dec 2026: the N21 sector returned 404), so fall back to NOAA-20 4 km global.
            CHL_PRIMARY = [("noaacwN21VIIRSchlaNSWUSDaily", 2, "NOAA-21 VIIRS chlorophyll 750 m"),
                           ("noaacwN20VIIRSchlaDaily", 1, "NOAA-20 VIIRS chlorophyll 4 km")]
            # Use the freshest one (the 750 m sector has lagged days behind), keeping
            # the sharper 750 m product unless the 4 km one is more than a day newer.
            ds = stride = label = times = None
            for cand, cstride, clabel in CHL_PRIMARY:
                try:
                    ct = erddap_times(cand)
                    if not ct:
                        continue
                    if times is None or time_key(ct[-1]).timestamp() > time_key(times[-1]).timestamp() + 86400:
                        ds, stride, label, times = cand, cstride, clabel, ct
                except Exception as e:
                    err(f"chl_{cand}", e)
            # The same NOAA-20 chlorophyll from NOAA STAR's THREDDS server, which kept running while
            # the CoastWatch ERDDAP listed no datasets (Dec 18-21 2026). Used when ERDDAP has nothing
            # or is more than a day behind it. (NASA Aqua MODIS on coastwatch.pfeg was tried and
            # had almost no Florida coverage in Dec 2026, so it is not used.)
            th = None
            erddap_behind = times is None or (now - time_key(times[-1])).total_seconds() > 36 * 3600
            if erddap_behind:  # only touch THREDDS when ERDDAP has nothing recent
                try:
                    th = thredds_chl_open()
                    # newest wins: THREDDS serves the same NOAA-20 product, so any newer day is better
                    if times is None or th["times"][-1][:10] > times[-1][:10]:  # compare days, not stamps
                        ds, label, times = "thredds", THREDDS_CHL_LABEL, th["times"]
                except Exception as e:  # noqa: BLE001
                    err("chl_thredds", e)
            if ds is None:
                raise RuntimeError("no chlorophyll dataset reachable")
            desc = erddap_lat_desc(ds) if ds != "thredds" else None
            log("chl source", ds, "newest", times[-1])
            # one entry per calendar day (newest pass of the day)
            byday = {}
            for t in times:
                byday[t[:10]] = t
            days = sorted(byday)[-(a.days + 3):]
            chl_days = []
            for day in days:
                t = byday[day]
                if ds == "thredds":
                    c, lat, lon = thredds_chl_day(th, t)
                else:
                    got, lat, lon = erddap_grid(ds, "chlor_a", t, stride, a.work, has_alt=True, lat_desc=desc)
                    c, _ = got["chlor_a"]
                c = np.where((c > 0.001) & (c < 100), c, np.nan)
                chl_days.append((t, regrid_nearest(c, lat, lon, clat, clon)))
                log("Chl", ds, t, int(np.isfinite(chl_days[-1][1]).sum()))
            if th:
                try:
                    th["ds"].close()
                except Exception:  # noqa: BLE001
                    pass
            olci = None
            for ds2 in ("noaacwS3AOLCIchlaDaily", "noaacwS3BOLCIchlaDaily"):
                try:
                    t2 = erddap_times(ds2)[-1]
                    got, lat, lon = erddap_grid(ds2, "chlor_a", t2, 1, a.work, has_alt=True, lat_desc=erddap_lat_desc(ds2))
                    c, _ = got["chlor_a"]
                    olci = (t2, regrid_nearest(np.where((c > 0.001) & (c < 100), c, np.nan), lat, lon, clat, clon))
                    break
                except Exception as e:
                    err(f"chl_olci_{ds2}", e)
            items = []
            start = max(0, len(chl_days) - a.days)
            for i in range(start, len(chl_days)):
                t, v = chl_days[i]
                tt = time_key(t).timestamp()
                layers = [(chl_days[j][1], time_key(chl_days[j][0]).timestamp()) for j in range(i - 1, max(-1, i - 4), -1)]
                if olci and time_key(olci[0]).timestamp() <= tt + 86400:
                    layers.append((olci[1], time_key(olci[0]).timestamp()))
                vf, age = fill_from(v, np.where(np.isfinite(v), tt, np.nan), tt, layers)
                tag = t[:10].replace("-", "")
                items.append({"date": t[:10], "time": t, "file": write(f"{a.out}/chl_{tag}.bin", enc_chl(vf)),
                              "age": write(f"{a.out}/chl_{tag}_age.bin", age.astype("u1")),
                              "outline": f"chl_{tag}_fill.json"})
                json.dump(outline_geojson(age, clat, clon, 12), open(f"{a.out}/chl_{tag}_fill.json", "w"), separators=(",", ":"))
                last_chl = vf
            manifest["products"]["chl"] = {"label": "Chlorophyll", "kind": "chl", "items": items,
                                           "source": f"{label}{'' if ds == 'thredds' else f' ({ds})'}, gaps from earlier passes"
                                                     + (" and Sentinel-3 OLCI" if olci else "")}
            # chlorophyll edges for hot spots
            km = CHL_STEP * 111.32
            g50c, gsatc = thresholds(fd["thresholds_chl_decades_per_km"], km)
            F, g50c, gsatc = gradient_strength(np.log10(last_chl), clat, CHL_STEP, g50c, gsatc)
            depth = depth_on(dhdr, dgrid, clat, clon)
            mask_ft = rules["scoring"].get("coastal_chl_mask", {}).get("inside_depth_ft", 66)
            edge = np.where(np.isfinite(F) & (depth >= mask_ft), np.rint((0.3 + 0.7 * F) * 100), 255).astype("u1")
            write(f"{a.out}/chledge_latest.bin", edge)
            manifest["products"]["chledge"] = {"label": "Chlorophyll edges", "kind": "edge", "grid": "chl",
                                               "items": [{"file": "chledge_latest.bin", "date": items[-1]["date"]}]}
        except Exception as e:
            err("chl", e)

    json.dump(manifest, open(f"{a.out}/manifest.json", "w"), indent=1)
    log("done;", len(manifest["errors"]), "errors")


if __name__ == "__main__":
    import urllib.parse  # noqa: F401  (used in erddap_grid)
    main()
