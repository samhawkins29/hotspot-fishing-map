#!/usr/bin/env python3
"""Read small windows out of NOAA's Global RTOFS ocean model files without downloading whole files.

Global RTOFS (Real-Time Ocean Forecast System) is NOAA/NCEP's daily ocean model: 1/12 degree (~5 nm), started from
satellite sea height, satellite water temperature and ship/float/buoy profiles, run once a day out to 8 days.
Public copy: S3 bucket noaa-nws-rtofs-pds, no key needed. Files are 140-270 MB, so we ask for only the pieces
(HDF5 chunks) that cover Florida: about 4 MB per snapshot.

  rtofs.YYYYMMDD/rtofs_glo_3dz_fHHH_6hrly_hvr_US_east.nc   u, v, temperature, salinity at 40 depths, every 6 h
  rtofs.YYYYMMDD/rtofs_glo_2ds_fHHH_diag.nc                sea surface height (global grid)
fHHH = hours after 00 UTC of the run day. The 3dz files for f006-f096 land around 13:15 UTC.
"""
import datetime as dt, io, re, time, urllib.request
import h5py
import numpy as np

BUCKET = "https://noaa-nws-rtofs-pds.s3.amazonaws.com"
UA = {"User-Agent": "hotspot-fishing-map data job (github actions)"}
BLOCK = 1 << 18
MISSING_OVER = 1e3  # land is 1.27e30


def _open(req, tries=3, timeout=60):
    for i in range(tries):
        try:
            return urllib.request.urlopen(req, timeout=timeout)
        except urllib.error.HTTPError as e:
            if e.code < 500 or i == tries - 1:
                raise
        except OSError:
            if i == tries - 1:
                raise
        time.sleep(3 * (i + 1))


class RangeFile(io.RawIOBase):
    """Read-only file over HTTP range requests, cached in 256 KB blocks. Close the h5py file before this one."""

    def __init__(self, url):
        super().__init__()
        self.url, self.pos, self.blocks, self.fetched = url, 0, {}, 0
        with _open(urllib.request.Request(url, method="HEAD", headers=UA)) as r:
            self.size = int(r.headers["Content-Length"])

    def readable(self):
        return True

    def seekable(self):
        return True

    def tell(self):
        return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else (self.pos if whence == 1 else self.size) + off
        return self.pos

    def readinto(self, buf):
        n = min(len(buf), self.size - self.pos)
        if n <= 0:
            return 0
        a, b = self.pos // BLOCK, (self.pos + n - 1) // BLOCK
        need = [k for k in range(a, b + 1) if k not in self.blocks]
        if need:
            lo, hi = need[0] * BLOCK, min(self.size, (need[-1] + 1) * BLOCK)
            with _open(urllib.request.Request(self.url, headers={**UA, "Range": f"bytes={lo}-{hi - 1}"})) as r:
                data = r.read()
            if len(data) != hi - lo:
                raise OSError(f"short read from {self.url}")
            self.fetched += len(data)
            for k in range(need[0], need[-1] + 1):
                self.blocks[k] = data[k * BLOCK - lo:(k + 1) * BLOCK - lo]
        out = b"".join(self.blocks[k] for k in range(a, b + 1))[self.pos - a * BLOCK:][:n]
        buf[:n] = out
        self.pos += n
        return n


def url_3dz(run, hour):
    return f"{BUCKET}/rtofs.{run:%Y%m%d}/rtofs_glo_3dz_f{hour:03d}_6hrly_hvr_US_east.nc"


def url_2ds(run, hour):
    return f"{BUCKET}/rtofs.{run:%Y%m%d}/rtofs_glo_2ds_f{hour:03d}_diag.nc"


def available(run):
    """File names of one run day (a date), or an empty set."""
    names, token = set(), ""
    prefix = f"rtofs.{run:%Y%m%d}/rtofs_glo_"
    while True:
        q = f"{BUCKET}/?list-type=2&prefix={prefix}" + (f"&continuation-token={urllib.request.quote(token, safe='')}" if token else "")
        with _open(urllib.request.Request(q, headers=UA)) as r:
            xml = r.read().decode()
        names |= {k.rsplit("/", 1)[1] for k in re.findall(r"<Key>([^<]+)</Key>", xml)}
        m = re.search(r"<NextContinuationToken>([^<]+)<", xml)
        if not m:
            return names
        token = m.group(1)


def newest_run(first_day, days, look_back=4):
    """(run date, days it covers) for the newest run holding every snapshot for `days` days from first_day."""
    for back in range(look_back):
        run = first_day - dt.timedelta(days=back)
        names = available(run)
        need = [h for d in range(days) for h in day_hours(run, first_day + dt.timedelta(days=d))]
        if all(u.rsplit("/", 1)[1] in names for h in need for u in (url_3dz(run, h), url_2ds(run, h))):
            return run
    return None


def day_hours(run, day):
    """The four snapshots averaged for a day: 06, 12, 18 and 24 UTC (about 1 AM to 7 PM Eastern)."""
    h0 = (day - run).days * 24
    return [h0 + 6, h0 + 12, h0 + 18, h0 + 24]


def window(url, names, south, north, west, east, level=0):
    """{name: 2-D array (row 0 = south, NaN = land)}, lat vector, lon vector over a box. South of 47N only."""
    raw = RangeFile(url)
    try:
        with h5py.File(raw, "r") as h:
            shape = h["Latitude"].shape
            # south of 47N the grid is plain Mercator: latitude depends on the row only, longitude on the column only
            lat = h["Latitude"][:, shape[1] // 2]
            row = int(np.argmin(np.abs(lat - (south + north) / 2)))
            lon = (h["Longitude"][row, :] + 180.0) % 360.0 - 180.0
            j = np.flatnonzero((lat >= south) & (lat <= north))
            i = np.flatnonzero((lon >= west) & (lon <= east))
            ys, xs = slice(j[0], j[-1] + 1), slice(i[0], i[-1] + 1)
            out = {}
            for n in names:
                v = h[n]
                a = v[(0, level, ys, xs) if v.ndim == 4 else (0, ys, xs)].astype("f8")
                a[np.abs(a) > MISSING_OVER] = np.nan
                out[n] = a
            return out, lat[ys].astype("f8"), lon[xs].astype("f8")
    finally:
        raw.close()
