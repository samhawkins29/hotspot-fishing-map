#!/usr/bin/env python3
"""Bottom water temperature around Florida, from NOAA's Global RTOFS ocean model.

    python tools/fetch_bottom_temp.py --out data/sat

Writes data/sat/bottom_latest.json: one grid (1/60 degree) of the model's temperature at the sea floor, using the app's
own depth grid for where the floor is. A model estimate, not a measurement: how well it does against real thermometer
casts is in docs/BOTTOM-TEMP.md (re-run with tools/bottom_temp_2026_12/check.py).

Source: NOAA/NCEP Global RTOFS (1/12 degree, 40 depths), public bucket noaa-nws-rtofs-pds. One run a day. Each file is
about 270 MB; only the Florida part of the temperature is read, about 4 MB.
"""
import argparse, base64, io, json, os, sys, urllib.error, urllib.request
from datetime import datetime, timedelta, timezone

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from area import DATA, EAST, IS_WEST, NORTH, SOUTH, WEST  # noqa: E402

BUCKET = "https://noaa-nws-rtofs-pds.s3.amazonaws.com"
# snapshots in a day's run, by hours from 00 UTC of the run date (n024 = the model's own "now" at 00 UTC)
LEADS = {"n024": 0, "f006": 6, "f012": 12, "f018": 18, "f024": 24}
ROWS, COLS = slice(299, 420), slice(16, 148) if IS_WEST else slice(141, 273)  # our half of the map in the US_east file; checked against its lat/lon on every read
MIN_FT, MAX_FT = 40, 600  # shallower wasn't tested; deeper than reef fish, and the errors grow past the shelf edge
# Cold bottom water: where the model's surface is this much warmer than its bottom, real casts read about 3 F colder than the
# model. Measured only off northeast Florida in 40 to 200 ft (docs/BOTTOM-TEMP.md), so only flagged there.
COLD_GAP_F, COLD_MAX_FT, COLD_SOUTH, COLD_WEST = 5, 200, 27.5, -81.7
STEP = 2                  # every 2nd cell of the app's 1/120 degree depth grid
FT = 0.3048


class RangeFile(io.RawIOBase):
    """Read a file over HTTP in blocks, so h5py can pick out one variable."""
    def __init__(self, url, block=1 << 20, timeout=40):
        self.url, self.block, self.timeout, self.pos, self.blocks = url, block, timeout, 0, {}
        self.size = int(urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=timeout).headers["Content-Length"])

    def readable(self): return True
    def seekable(self): return True
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off + (0, self.pos, self.size)[whence]
        return self.pos

    def _get(self, i):
        if i not in self.blocks:
            a = i * self.block
            req = urllib.request.Request(self.url, headers={"Range": f"bytes={a}-{min(a + self.block, self.size) - 1}"})
            for attempt in range(3):
                try:
                    data = urllib.request.urlopen(req, timeout=self.timeout).read()
                    break
                except OSError:
                    if attempt == 2:
                        raise
            self.blocks[i] = data
        return self.blocks[i]

    def readinto(self, buf):
        n = min(len(buf), self.size - self.pos)
        done = 0
        while done < n:
            i, o = divmod(self.pos, self.block)
            part = self._get(i)[o:o + n - done]
            buf[done:done + len(part)] = part
            done += len(part)
            self.pos += len(part)
        return done


def file_url(day, tag):
    return f"{BUCKET}/rtofs.{day:%Y%m%d}/rtofs_glo_3dz_{tag}_6hrly_hvr_US_east.nc"


def exists(url):
    try:
        urllib.request.urlopen(urllib.request.Request(url, method="HEAD"), timeout=20).close()
        return True
    except urllib.error.HTTPError as e:
        if e.code in (403, 404):
            return False
        raise


def pick(now, days_back=4):
    """The snapshot closest to now from the newest run that has any -> (run day, tag, valid time)."""
    for back in range(days_back + 1):
        day = datetime(now.year, now.month, now.day, tzinfo=timezone.utc) - timedelta(days=back)
        for tag in sorted(LEADS, key=lambda t: abs((day + timedelta(hours=LEADS[t]) - now).total_seconds())):
            if exists(file_url(day, tag)):
                return day, tag, day + timedelta(hours=LEADS[tag])
    return None


def read_model(day, tag):
    """-> dict: T (depth, row, col) in C with NaN below the model's floor, z (m), lats, lons, time (UTC)."""
    import h5py
    with h5py.File(io.BufferedReader(RangeFile(file_url(day, tag)), 1 << 16), "r") as f:
        lat, lon = f["Latitude"][ROWS, COLS], f["Longitude"][ROWS, COLS]
        T = f["temperature"][0, :, ROWS, COLS].astype("f4")
        z = f["Depth"][:].astype("f8")
        when = datetime(1900, 12, 31, tzinfo=timezone.utc) + timedelta(days=float(f["MT"][0]))
    if np.ptp(lat, axis=1).max() > 1e-3 or np.ptp(lon, axis=0).max() > 1e-3:
        raise ValueError("model grid is not lat/lon here: rows/columns moved?")
    lat, lon = lat[:, 0].astype("f8"), lon[0].astype("f8")
    if not (lat[0] < SOUTH and lat[-1] > NORTH and lon[0] < WEST and lon[-1] > EAST):
        raise ValueError(f"unexpected model box {lat[0]}..{lat[-1]} {lon[0]}..{lon[-1]}")
    T[(T < -3) | (T > 45)] = np.nan
    return dict(T=T, z=z, lats=lat, lons=lon, time=when)


def at_depth(m, lat, lon, depth_m):
    """Model temperature (C) at a depth. Where the model's floor is shallower, its deepest water is used. Mixes the four
    model cells around each point; NaN when fewer than half the weight is water. Arrays in, array out."""
    T, z = m["T"], m["z"]
    lat, lon, dep = (np.asarray(v, "f8") for v in (lat, lon, depth_m))
    y = np.interp(lat, m["lats"], np.arange(len(m["lats"])))
    x = np.interp(lon, m["lons"], np.arange(len(m["lons"])))
    y0, x0 = np.minimum(y.astype(int), T.shape[1] - 2), np.minimum(x.astype(int), T.shape[2] - 2)
    fy, fx = y - y0, x - x0
    deepest = np.isfinite(T).sum(0) - 1  # valid levels run from the surface down; -1 = land
    num, den = np.zeros(dep.shape), np.zeros(dep.shape)
    for j, i, w in ((y0, x0, (1 - fy) * (1 - fx)), (y0, x0 + 1, (1 - fy) * fx), (y0 + 1, x0, fy * (1 - fx)), (y0 + 1, x0 + 1, fy * fx)):
        k = deepest[j, i]
        wet = k >= 0
        d = np.minimum(dep, z[np.maximum(k, 0)])
        hi = np.clip(np.searchsorted(z, d), 1, None)
        hi = np.where(k >= 1, np.minimum(hi, np.maximum(k, 1)), 0)
        lo = np.maximum(hi - 1, 0)
        t = np.where(hi > 0, (d - z[lo]) / np.where(hi > 0, z[hi] - z[lo], 1), 0)
        v = T[lo, j, i] * (1 - t) + T[hi, j, i] * t if hi.size else hi
        ok = wet & np.isfinite(v)
        num += np.where(ok, w * np.nan_to_num(v), 0)
        den += np.where(ok, w, 0)
    return np.where(den >= 0.5, num / np.maximum(den, 1e-9), np.nan)


def depth_grid(root):
    h = json.load(open(os.path.join(root, "depth.json")))
    return h, np.fromfile(os.path.join(root, "depth.bin"), "<u2").reshape(h["height"], h["width"])


def bottom_grid(m, h, dep):
    """-> grid, values (uint8, row 0 = north: 0 = none, else F = 30 + v / 4), cold bottom water flags (0 / 1)."""
    d = dep[::STEP, ::STEP].astype("f8")
    lat = np.linspace(h["north"], h["south"], h["height"])[::STEP]
    lon = np.linspace(h["west"], h["east"], h["width"])[::STEP]
    lo, la = np.meshgrid(lon, lat)
    f = at_depth(m, la, lo, d * FT) * 1.8 + 32
    top = at_depth(m, la, lo, 0 * d) * 1.8 + 32
    ok = (d >= MIN_FT) & (d <= MAX_FT) & np.isfinite(f)
    grid = dict(north=lat[0], south=lat[-1], west=lon[0], east=lon[-1], width=len(lon), height=len(lat))
    cold = ok & (d <= COLD_MAX_FT) & (la >= COLD_SOUTH) & (lo > COLD_WEST) & (np.nan_to_num(top - f) >= COLD_GAP_F)
    return grid, np.where(ok, np.clip(np.round((np.nan_to_num(f) - 30) * 4), 1, 255), 0).astype("u1"), cold.astype("u1")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/sat")
    ap.add_argument("--data", default=DATA, help="folder with depth.json and depth.bin")
    a = ap.parse_args()
    now = datetime.now(timezone.utc)
    got = pick(now)
    if not got:
        sys.exit("no RTOFS run in the last days")
    day, tag, valid = got
    m = read_model(day, tag)
    if abs((m["time"] - valid).total_seconds()) > 3600:
        sys.exit(f"{tag} of {day:%Y-%m-%d} says {m['time']}, expected {valid}")
    grid, v, cold = bottom_grid(m, *depth_grid(a.data))
    seen = v[v > 0]
    if len(seen) < 30000 or seen.min() < 20 or np.median(seen) < 60:  # under 35 F somewhere, or half under 45 F: not Florida
        sys.exit(f"values look wrong: {len(seen)} cells, {30 + seen.min() / 4 if len(seen) else '-'} F lowest")
    iso = lambda t: t.strftime("%Y-%m-%dT%H:%M:%SZ")
    out = dict(source="NOAA/NCEP Global RTOFS ocean model", time=iso(valid), run=iso(day), generated=iso(now), min_ft=MIN_FT, max_ft=MAX_FT,
               encoding="base64 uint8, row 0 = north: 0 none, else F = 30 + v / 4; cold: 1 bit a cell, high bit first", grid=grid, data=base64.b64encode(v.tobytes()).decode(),
               cold=base64.b64encode(np.packbits(cold).tobytes()).decode())
    os.makedirs(a.out, exist_ok=True)
    tmp = os.path.join(a.out, "bottom_latest.json.tmp")
    json.dump(out, open(tmp, "w"), separators=(",", ":"))
    os.replace(tmp, tmp[:-4])
    print(f"bottom temp {tag} of {day:%Y-%m-%d}, valid {iso(valid)}: {len(seen)} cells, {30 + seen.min() / 4:.1f} to {30 + seen.max() / 4:.1f} F, cold bottom water in {cold.sum()}")


if __name__ == "__main__":
    main()
