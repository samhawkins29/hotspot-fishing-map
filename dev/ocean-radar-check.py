#!/usr/bin/env python3
"""How close are the Currents layer's numbers to measured current? Model day average vs NOAA/IOOS shore radar.

    python3 dev/ocean-radar-check.py --day 2026-12-22 [--run 2026-12-21]

--run is the model run to score (default: the day before, so it is a real forecast). Radar: HF radar surface currents,
US East and Gulf, 6 km hourly (ERDDAP ucsdHfrE6), averaged over the same hours as the layer. Results: docs/CURRENTS.md.
"""
import argparse, datetime as dt, os, sys, tempfile, urllib.request
import netCDF4
import numpy as np
from scipy.interpolate import RegularGridInterpolator

sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tools"))
import rtofs  # noqa: E402

AREAS = {"Off Cape Canaveral": (27.8, 31.5, -81.5, -78.5), "Keys to Miami": (24.0, 26.5, -82.5, -79.3), "West Florida shelf": (25.5, 29.0, -85.0, -82.0)}
KT = 1.943844
ap = argparse.ArgumentParser()
ap.add_argument("--day", required=True)
ap.add_argument("--run")
a = ap.parse_args()
day = dt.date.fromisoformat(a.day)
run = dt.date.fromisoformat(a.run) if a.run else day - dt.timedelta(days=1)

snaps = [rtofs.window(rtofs.url_3dz(run, h), ("u", "v"), 23.2, 31.8, -88.8, -78.2) for h in rtofs.day_hours(run, day)]
lat, lon = snaps[0][1:]
mu, mv = (np.mean([s[0][k] for s in snaps], 0) for k in ("u", "v"))

t0 = dt.datetime.combine(day, dt.time(3)); t1 = t0 + dt.timedelta(hours=24)
box = f"%5B({t0:%Y-%m-%dT%H:%M:%SZ}):1:({t1:%Y-%m-%dT%H:%M:%SZ})%5D%5B(23.5):1:(31.5)%5D%5B(-88.5):1:(-78.5)%5D"
url = f"https://coastwatch.pfeg.noaa.gov/erddap/griddap/ucsdHfrE6.nc?water_u{box},water_v{box}"
with tempfile.NamedTemporaryFile(suffix=".nc") as f:
    f.write(urllib.request.urlopen(url, timeout=120).read()); f.flush()
    d = netCDF4.Dataset(f.name)
    ru, rv = (np.ma.filled(d[k][:].astype("f8"), np.nan) for k in ("water_u", "water_v"))
    rlat, rlon = np.asarray(d["latitude"][:]), np.asarray(d["longitude"][:])
    d.close()
enough = np.isfinite(ru).sum(0) >= 12
ru, rv = (np.where(enough, np.nansum(x, 0) / np.maximum(np.isfinite(x).sum(0), 1), np.nan) for x in (ru, rv))
LA, LO = np.meshgrid(rlat, rlon, indexing="ij")
gu, gv = (RegularGridInterpolator((lat, lon), x, bounds_error=False)(np.stack([LA, LO], -1)) for x in (mu, mv))

print(f"{day}, model run {run}")
for name, (s, n, w, e) in AREAS.items():
    k = np.isfinite(ru + rv + gu + gv) & (LA > s) & (LA < n) & (LO > w) & (LO < e)
    if k.sum() < 20:
        print(f"  {name}: too few radar points ({k.sum()})")
        continue
    rs, ms = np.hypot(ru, rv)[k] * KT, np.hypot(gu, gv)[k] * KT
    turn = np.abs(np.degrees(np.angle((gu + 1j * gv)[k] / (ru + 1j * rv)[k])))
    fast = rs > 0.5
    print(f"  {name}: {k.sum()} points, radar {rs.mean():.2f} kt, model {ms.mean():.2f} kt, typical speed miss {np.abs(rs - ms).mean():.2f} kt, "
          f"pattern r {np.corrcoef(rs, ms)[0, 1]:.2f}" + (f", direction miss {np.median(turn[fast]):.0f} deg" if fast.sum() > 10 else ", too slow to judge direction"))
