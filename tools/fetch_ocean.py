#!/usr/bin/env python3
"""Surface currents and sea surface height for today and the next two days, from NOAA's Global RTOFS ocean model.

Each day is the average of four snapshots (about 1 AM to 7 PM Eastern), so the back-and-forth of the tide and
of wind-driven swirls mostly cancels and the steady set is what's left. Writes one small JSON per day and layer:

  currents_YYYYMMDD.json   { grid, u, v }           cm/s toward east / north, row 0 = north, null = no data
  height_YYYYMMDD.json     { grid, in, features }   tenths of an inch; features = height lines and high / low centers

and adds the products "currents" and "height" to data/sat/manifest.json. The model runs once a day, so when the last
build already has the newest run for the same days, its files are reused (--cache) and nothing is downloaded.
Runs after tools/fetch_satellite.py in .github/workflows/pages.yml. How well it does: docs/CURRENTS.md.
"""
import argparse, datetime as dt, json, math, os, shutil, sys, time
from zoneinfo import ZoneInfo
import contourpy
import numpy as np
from scipy import ndimage

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rtofs  # noqa: E402
from area import DATA, EAST, NORTH, SOUTH, WEST  # noqa: E402

STEP = 0.08           # the model's own spacing (about 5 nm)
DAYS = 3
MIN_DEPTH_CUR_FT = 40    # closer in, tide and shoreline run the current and a 5 nm model can't see them
MIN_DEPTH_SSH_FT = 100
LINE_EVERY_IN = 4        # height lines (about 10 cm, the usual step on altimetry charts)
CENTER_MIN_NM2 = 500     # a high or low must have a closed height line around at least this much water
CENTER_WINDOW_DEG = 1.2
IN_PER_M = 39.3701


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def target():
    lats = np.round(np.arange(NORTH, SOUTH - STEP / 2, -STEP), 4)
    lons = np.round(np.arange(WEST, EAST + STEP / 2, STEP), 4)
    return lats, lons


def depth_on(folder, lats, lons):
    h = json.load(open(f"{folder}/depth.json"))
    g = np.fromfile(f"{folder}/depth.bin", "<u2").reshape(h["height"], h["width"])
    iy = np.rint((h["north"] - lats) / (h["north"] - h["south"]) * (h["height"] - 1)).astype(int)
    ix = np.rint((lons - h["west"]) / (h["east"] - h["west"]) * (h["width"] - 1)).astype(int)
    iy, ix = np.clip(iy, 0, h["height"] - 1), np.clip(ix, 0, h["width"] - 1)
    return g[np.ix_(iy, ix)].astype("f8")


def regrid(a, lat, lon, tlat, tlon):
    """Bilinear onto the target grid; a cell needs at least half its weight from real water."""
    fy = np.interp(tlat, lat, np.arange(len(lat)))
    fx = np.interp(tlon, lon, np.arange(len(lon)))
    Y, X = np.meshgrid(fy, fx, indexing="ij")
    ok = np.isfinite(a)
    s = ndimage.map_coordinates(np.where(ok, a, 0.0), [Y, X], order=1, mode="nearest")
    w = ndimage.map_coordinates(ok.astype("f8"), [Y, X], order=1, mode="nearest")
    return np.where(w >= 0.5, s / np.maximum(w, 1e-9), np.nan)


def ints(a, scale):
    return [None if not math.isfinite(x) else int(round(x * scale)) for x in a.ravel()]


def _area_nm2(ring):
    x = ring[:, 0] * 60 * math.cos(math.radians(float(ring[:, 1].mean()))); y = ring[:, 1] * 60
    return abs(float(np.dot(x[:-1], y[1:]) - np.dot(x[1:], y[:-1]))) / 2


def _inside(ring, x, y):
    inside = False
    for (x1, y1), (x2, y2) in zip(ring[:-1], ring[1:]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1:
            inside = not inside
    return inside


def height_features(inches, lats, lons):
    """Height lines every LINE_EVERY_IN inches plus one point per closed high and low. inches: 2-D, NaN = none."""
    ok = np.isfinite(inches)
    if not ok.any():
        return []
    # light smoothing that ignores land, so lines are clean but eddies keep their size
    num = ndimage.gaussian_filter(np.where(ok, inches, 0.0), 1.0); den = ndimage.gaussian_filter(ok.astype("f8"), 1.0)
    z = np.where(ok, num / np.maximum(den, 1e-9), np.nan)
    zm = np.ma.masked_invalid(z)
    gen = contourpy.contour_generator(lons, lats, zm, line_type=contourpy.LineType.Separate)
    lo = math.ceil(np.nanmin(z) / LINE_EVERY_IN) * LINE_EVERY_IN
    feats, loops = [], []
    for lev in range(lo, int(math.floor(np.nanmax(z))) + 1, LINE_EVERY_IN):
        for seg in gen.lines(lev):
            nm = float(np.hypot(np.diff(seg[:, 0]) * 60 * math.cos(math.radians(float(seg[:, 1].mean()))), np.diff(seg[:, 1]) * 60).sum())
            if nm < 40:  # specks
                continue
            if len(seg) > 3 and np.allclose(seg[0], seg[-1]):
                loops.append((lev, seg))
            feats.append({"type": "Feature", "properties": {"kind": "line", "in": lev},
                          "geometry": {"type": "LineString", "coordinates": [[round(float(x), 3), round(float(y), 3)] for x, y in seg]}})
    size = max(3, int(round(CENTER_WINDOW_DEG / STEP)) | 1)
    for kind, field in (("high", z), ("low", -z)):
        f = np.where(ok, field, -1e9)
        for y, x in np.argwhere(ok & (f == ndimage.maximum_filter(f, size=size))):
            top, px, py = f[y, x], float(lons[x]), float(lats[y])
            sign = 1 if kind == "high" else -1
            # a line around it at a lesser height, holding enough water, makes it a real hill (or bowl)
            if any(sign * lev < top and _area_nm2(r) >= CENTER_MIN_NM2 and _inside(r, px, py) for lev, r in loops):
                feats.append({"type": "Feature", "properties": {"kind": kind, "in": round(float(z[y, x]))},
                              "geometry": {"type": "Point", "coordinates": [round(px, 3), round(py, 3)]}})
    return feats


def build_day(run, day, lats, lons, depth):
    pad = 0.3
    box = (SOUTH - pad, NORTH + pad, WEST - pad, EAST + pad)
    U, V, H = [], [], []
    for h in rtofs.day_hours(run, day):
        d, la, lo = rtofs.window(rtofs.url_3dz(run, h), ("u", "v"), *box)
        U.append(d["u"]); V.append(d["v"])
        z, hla, hlo = rtofs.window(rtofs.url_2ds(run, h), ("ssh",), *box)
        H.append(z["ssh"])
    u, v = (regrid(np.mean(a, 0), la, lo, lats, lons) for a in (U, V))
    z = regrid(np.mean(H, 0), hla, hlo, lats, lons) * IN_PER_M
    u[depth < MIN_DEPTH_CUR_FT] = np.nan; v[depth < MIN_DEPTH_CUR_FT] = np.nan
    z[depth < MIN_DEPTH_SSH_FT] = np.nan
    kt = np.hypot(u, v) * 1.943844
    if np.isfinite(kt).sum() < 2000 or np.isfinite(z).sum() < 2000 or np.nanmax(kt) > 8 or np.nanmax(np.abs(z)) > 80:
        raise ValueError(f"{day}: model values don't look right")
    return u, v, z


def reuse(cache, out, want):
    """Copy the last build's files when they hold the same model run and days. Returns its products or None."""
    try:
        old = json.load(open(os.path.join(cache, "manifest.json")))["products"]
        got = {}
        for pid in ("currents", "height"):
            p = old[pid]
            if (p["run"], [i["date"] for i in p["items"]], p["version"]) != want:
                return None
            for i in p["items"]:
                shutil.copy(os.path.join(cache, i["file"]), os.path.join(out, i["file"]))
            got[pid] = p
        return got
    except (OSError, KeyError, ValueError):
        return None


VERSION = 1  # raise when the file format or method changes, so old files are rebuilt


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/sat")
    ap.add_argument("--cache", default="", help="folder with the last build's data/sat")
    ap.add_argument("--depth", default=DATA)
    ap.add_argument("--today", help="YYYY-MM-DD (testing)")
    a = ap.parse_args()
    mpath = os.path.join(a.out, "manifest.json")
    if not os.path.exists(mpath):
        sys.exit("no manifest.json (fetch_satellite.py failed): leaving currents and height to pull_previous_sat.py")
    today = dt.date.fromisoformat(a.today) if a.today else dt.datetime.now(ZoneInfo("America/New_York")).date()
    run = rtofs.newest_run(today, DAYS)
    if run is None:
        sys.exit("no complete RTOFS run in the last 4 days")
    dates = [today + dt.timedelta(days=d) for d in range(DAYS)]
    want = (run.isoformat(), [d.isoformat() for d in dates], VERSION)
    products = reuse(a.cache, a.out, want) if a.cache else None
    if products:
        log("same model run as the last build:", run, "- files reused")
    else:
        lats, lons = target()
        depth = depth_on(a.depth, lats, lons)
        grid = {"north": float(lats[0]), "south": float(lats[-1]), "west": float(lons[0]), "east": float(lons[-1]),
                "width": len(lons), "height": len(lats)}
        cur, hgt = [], []
        for day in dates:
            u, v, z = build_day(run, day, lats, lons, depth)
            fc, fh = f"currents_{day:%Y%m%d}.json", f"height_{day:%Y%m%d}.json"
            feats = height_features(z, lats, lons)
            with open(os.path.join(a.out, fc), "w") as f:
                json.dump({"grid": grid, "u": ints(u, 100), "v": ints(v, 100)}, f, separators=(",", ":"))
            with open(os.path.join(a.out, fh), "w") as f:
                json.dump({"grid": grid, "in": ints(z, 10), "features": feats}, f, separators=(",", ":"))
            cur.append({"date": day.isoformat(), "file": fc}); hgt.append({"date": day.isoformat(), "file": fh})
            log(day, "from run", run, f"max {np.nanmax(np.hypot(u, v)) * 1.943844:.1f} kt, height {np.nanmin(z):.0f} to {np.nanmax(z):.0f} in,",
                [f["properties"] for f in feats if f["properties"]["kind"] != "line"])
        base = {"run": run.isoformat(), "version": VERSION, "source": "NOAA Global RTOFS"}
        products = {"currents": {"label": "Ocean currents", "kind": "currents", **base, "items": cur},
                    "height": {"label": "Sea surface height", "kind": "height", **base, "items": hgt}}
    m = json.load(open(mpath))
    m.setdefault("products", {}).update(products)
    tmp = mpath + ".tmp"
    with open(tmp, "w") as f:
        json.dump(m, f, indent=1)
    os.replace(tmp, mpath)


if __name__ == "__main__":
    main()
