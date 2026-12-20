#!/usr/bin/env python3
"""Offline check of tools/fetch_sargassum.py on synthetic AFAI data (no network).

Builds a fake ERDDAP .nc (0.015 deg, Florida box, noisy background, clouds, two
weedlines), serves it through a stubbed http_get, runs main() end to end, and checks
the encoded grid. Optionally copies a real data/sat folder first so the output can be
fed to dev/species-audit.mjs:

  python3 dev/sargassum-check.py --sat /tmp/sat --out /tmp/sat-weed
  node dev/species-audit.mjs --sat /tmp/sat-weed --month 6 --species dolphinfish
"""
import argparse, json, os, shutil, sys, tempfile
import numpy as np
import netCDF4

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(ROOT, "tools"))
import fetch_sargassum as fs  # noqa: E402

# synthetic weedlines: (lon0, lat0, lon1, lat1)
LINES = [(-79.95, 26.6, -79.85, 27.2),   # off Jupiter, in the Gulf Stream
         (-80.25, 30.0, -80.15, 30.5)]   # off Jacksonville, past the ledge


def fake_nc(path, day, seed=0, cloud=True):
    rng = np.random.default_rng(seed)
    lat = np.round(np.arange(fs.SOUTH, fs.NORTH + 1e-9, 0.015), 4)
    lon = np.round(np.arange(fs.WEST, fs.EAST + 1e-9, 0.015), 4)
    LAT, LON = np.meshgrid(lat, lon, indexing="ij")
    # background: smooth gradient (-5e-4 .. +5e-4) plus pixel noise well under the threshold
    a = (-5e-4 + 1e-3 * (LAT - fs.SOUTH) / (fs.NORTH - fs.SOUTH) + rng.normal(0, 4e-5, LAT.shape)).astype("f4")
    for x0, y0, x1, y1 in LINES:
        t = np.clip(((LON - x0) * (x1 - x0) + (LAT - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2), 0, 1)
        dist = np.hypot(LON - (x0 + t * (x1 - x0)), LAT - (y0 + t * (y1 - y0)))
        a += np.where(dist < 0.008, 2.5e-3, 0).astype("f4")   # ~14% cover along a 1-pixel line
    a[rng.random(a.shape) < 2e-4] += 3e-3                     # isolated speckle: must be dropped
    if cloud == "heavy":
        a[LAT > 24.9] = np.nan                                   # nearly all cloud: a "too cloudy" day
    elif cloud:
        a[(LAT > 28.0) & (LAT < 28.6) & (LON > -80.3)] = np.nan  # a cloud bank off the Cape
    d = netCDF4.Dataset(path, "w")
    d.createDimension("time", 1); d.createDimension("latitude", len(lat)); d.createDimension("longitude", len(lon))
    d.createVariable("time", "f8", ("time",))[:] = [0]
    d.createVariable("latitude", "f8", ("latitude",))[:] = lat
    d.createVariable("longitude", "f8", ("longitude",))[:] = lon
    v = d.createVariable("AFAI", "f4", ("time", "latitude", "longitude"), fill_value=np.float32(-999))
    v[:] = np.ma.masked_invalid(a)[None]
    d.close()


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sat", help="copy this data/sat folder first (read only)")
    ap.add_argument("--out", default=None)
    ap.add_argument("--cloudy", action="store_true", help="make the three newest days nearly all cloud (tests the walk back)")
    ap.add_argument("--fail1d", action="store_true", help="make the 1-day dataset fail (tests the 3-day fallback)")
    a = ap.parse_args()
    out = a.out or tempfile.mkdtemp(prefix="sargassum-out-")
    if a.sat:
        shutil.copytree(a.sat, out, dirs_exist_ok=True)
    work = tempfile.mkdtemp(prefix="sargassum-work-")
    src = os.path.join(work, "src.nc")
    fake_nc(src, "x")
    src_cloudy = os.path.join(work, "cloudy.nc")
    fake_nc(src_cloudy, "x", cloud="heavy")
    import datetime as dt
    today = dt.datetime.now(dt.timezone.utc).replace(hour=12, minute=0, second=0, microsecond=0)
    days = [(today - dt.timedelta(days=k)).strftime("%Y-%m-%dT%H:%M:%SZ") for k in (5, 4, 3, 2, 1)]
    cloudy_days = {d[:10] for d in days[-3:]} if a.cloudy else set()
    calls = []

    def stub(url, dest=None, tries=3, timeout=180):
        calls.append(url)
        if a.fail1d and "_1D" in url:
            raise OSError("HTTP Error 404: Not Found (stub)")
        if url.endswith(".csv0?time"):
            return ("\n".join(days) + "\n").encode()
        if "/info/" in url:
            return b"Row Type,Variable Name,Attribute Name,Data Type,Value\ndimension,latitude,,double,\"nValues=534, evenlySpaced=true, averageSpacing=0.015\"\n"
        if ".nc?" in url:
            shutil.copy(src_cloudy if any(c in url for c in cloudy_days) and "_1D" in url else src, dest)
            return dest
        raise AssertionError(url)

    fs.http_get = stub
    sys.argv = ["fetch_sargassum.py", "--out", out, "--repo", ROOT, "--work", work]
    fs.main()
    m = json.load(open(os.path.join(out, "manifest.json")))
    p = m["products"]["sargassum"]
    it = p["items"][0]
    g = m["grids"]["chl"]
    enc = np.fromfile(os.path.join(out, it["file"]), "u1").reshape(g["height"], g["width"])
    fails = 0

    def check(name, ok):
        nonlocal fails
        fails += not ok
        print(("PASS " if ok else "FAIL ") + name)

    def at(lon, lat):
        y = round((g["north"] - lat) / g["step"]); x = round((lon - g["west"]) / g["step"])
        return int(enc[max(0, y - 1):y + 2, max(0, x - 1):x + 2].max())

    print("source:", p["source"]); print("item:", it)
    check("used the 1-day dataset" if not a.fail1d else "fell back to the 3-day dataset",
          ("_3D" in p["source"]) if a.fail1d else ("_1D" in p["source"]))
    check("weedline off Jupiter detected (>= 60)", at(-79.9, 26.9) >= 60)
    check("weedline off Jacksonville detected (>= 60)", at(-80.2, 30.25) >= 60)
    check("open water away from lines reads 0", at(-79.5, 25.5) == 0 and at(-86.0, 27.0) == 0)
    check("cloud bank is no data (255)", int(enc[round((g["north"] - 28.3) / g["step"]), round((-79.8 - g["west"]) / g["step"])]) == 255)
    check("land is no data (255)", int(enc[round((g["north"] - 28.0) / g["step"]), round((-81.5 - g["west"]) / g["step"])]) == 255)
    weed = (enc > 0) & (enc != 255)
    check(f"only the two lines flagged (cells {int(weed.sum())} < 400; speckle dropped)", 0 < weed.sum() < 400)
    if a.cloudy:
        check("cloudy newest days skipped: shows the newest clear day", it["date"] == days[-2][:10])
        check("fill from an older clear day is dated (from_date)", it.get("from_date") == days[-4][:10])
        check("manifest notes the cloudy newest day", p.get("newest", {}).get("date") == days[-1][:10])
        check("shown day is clear enough", it["clear_pct"] >= fs.MIN_CLEAR_PCT)
    else:
        check("date is the newest time step", it["date"] == days[-1][:10] or a.fail1d)
        check("no 'newest' note when the newest day is clear", "newest" not in p)
    print("FAILS:", fails, "| output in", out)
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
