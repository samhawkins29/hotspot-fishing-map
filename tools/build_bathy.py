#!/usr/bin/env python3
"""Build depth contours and the tap-to-read depth grid for the app.

Input: a netCDF grid with latitude, longitude and elevation in meters
(negative = below sea level), e.g. SRTM15+ from CoastWatch ERDDAP:
  https://coastwatch.pfeg.noaa.gov/erddap/griddap/srtm15plus.nc?z[(23.5):1:(31.5)][(-88.5):1:(-78.5)]
or an NCEI Coastal Relief Model grid.

Outputs (in data/):
  contours.json  GeoJSON lines with depth_ft for 100/200/600/1000/1500 ft
  depth.bin      uint16 little-endian depth in feet, row 0 = north, 0 = land/unknown
  depth.json     grid header (bbox, size, source)
"""
import json, sys, argparse
import numpy as np
import netCDF4
import contourpy
from shapely.geometry import LineString

M_TO_FT = 3.28084
LEVELS_FT = [100, 200, 600, 1000, 1500]

p = argparse.ArgumentParser()
p.add_argument("grid")
p.add_argument("--out", default="data")
p.add_argument("--var", default="z")
p.add_argument("--source", default="SRTM15+ v1 (NOAA CoastWatch ERDDAP srtm15plus)")
p.add_argument("--grid-step", type=int, default=2, help="decimation for depth.bin")
p.add_argument("--soundings", help="chart soundings JSON from fetch_chart_soundings.py; pulls the grid to charted depths")
p.add_argument("--sigma-nm", type=float, default=1.0, help="smoothing radius of the chart correction")
a = p.parse_args()

ds = netCDF4.Dataset(a.grid)
lat = np.asarray(ds["latitude"][:], dtype="f8")
lon = np.asarray(ds["longitude"][:], dtype="f8")
z = np.ma.filled(ds[a.var][:].astype("f4"), np.nan)
if lat[0] > lat[-1]:
    lat = lat[::-1]; z = z[::-1]
depth_ft = -z * M_TO_FT  # positive below sea level

# Known SRTM15+ artifact: a fake 100-500 ft "hole" in Florida Bay (real depth 1-9 ft).
# Clamp it so it doesn't draw contours or light up offshore fish there.
ARTIFACTS = [(-81.02, 24.97, -80.74, 25.18, 9.0)]  # west, south, east, north, max ft
for w, s_, e, n, mx in ARTIFACTS:
    yy = (lat >= s_) & (lat <= n); xx = (lon >= w) & (lon <= e)
    blk = depth_ft[np.ix_(yy, xx)]
    depth_ft[np.ix_(yy, xx)] = np.where(blk > mx, mx, blk)

# Pull the grid toward NOAA chart soundings: residual (chart - grid) at each sounding,
# spread with a Gaussian of ~1 nm and faded out where there are no soundings nearby.
if a.soundings:
    from scipy.ndimage import gaussian_filter
    P = np.asarray(json.load(open(a.soundings))["points"], dtype="f8")
    dlon, dlat = abs(lon[1] - lon[0]), abs(lat[1] - lat[0])
    xi = np.round((P[:, 0] - lon[0]) / dlon).astype(int)
    yi = np.round((P[:, 1] - lat[0]) / dlat).astype(int)
    ok = (xi >= 0) & (yi >= 0) & (xi < len(lon)) & (yi < len(lat))
    xi, yi, ch = xi[ok], yi[ok], P[ok, 2]
    grid_here = depth_ft[yi, xi]
    use = np.isfinite(grid_here) & (grid_here > 0) & (ch > 0)
    xi, yi, res = xi[use], yi[use], ch[use] - grid_here[use]
    before = np.abs(res)
    rsum = np.zeros_like(depth_ft, dtype="f8"); rcnt = np.zeros_like(depth_ft, dtype="f8")
    np.add.at(rsum, (yi, xi), res); np.add.at(rcnt, (yi, xi), 1)
    sig = a.sigma_nm / 60.0 / dlat
    fs, fc = gaussian_filter(rsum, sig), gaussian_filter(rcnt, sig)
    peak = 1.0 / (2 * np.pi * sig * sig)  # filtered weight of one sounding at its own cell
    corr = np.where(fc > 1e-9, fs / np.maximum(fc, 1e-9), 0) * np.clip(fc / (0.5 * peak), 0, 1)
    water = np.isfinite(depth_ft) & (depth_ft > 0)
    depth_ft = np.where(water, np.maximum(depth_ft + corr, 1), depth_ft)
    after = np.abs(ch[use] - depth_ft[yi, xi])
    print(f"chart correction: {use.sum()} soundings, median |grid-chart| {np.median(before):.1f} -> {np.median(after):.1f} ft, "
          f"p90 {np.percentile(before, 90):.1f} -> {np.percentile(after, 90):.1f} ft")
    a.source += " + NOAA ENC chart soundings"

# light 3x3 smoothing so contours don't zig-zag on grid cells
def smooth(arr):
    pad = np.pad(arr, 1, mode="edge")
    acc = np.zeros_like(arr)
    for dy in range(3):
        for dx in range(3):
            acc += pad[dy:dy + arr.shape[0], dx:dx + arr.shape[1]]
    return acc / 9.0
dsm = smooth(np.nan_to_num(depth_ft, nan=-1.0))

gen = contourpy.contour_generator(lon, lat, dsm, line_type="Separate")
feats = []
cell = abs(lon[1] - lon[0])
for lv in LEVELS_FT:
    for seg in gen.lines(lv):
        if len(seg) < 4:
            continue
        ls = LineString(seg).simplify(cell * 0.4)
        if ls.length < cell * 6:
            continue
        coords = [[round(x, 5), round(y, 5)] for x, y in ls.coords]
        feats.append({"type": "Feature", "properties": {"depth_ft": lv},
                      "geometry": {"type": "LineString", "coordinates": coords}})
with open(f"{a.out}/contours.json", "w") as f:
    json.dump({"type": "FeatureCollection", "source": a.source, "features": feats}, f, separators=(",", ":"))

s = a.grid_step
g = depth_ft[::s, ::s][::-1]  # north first
glat = lat[::s][::-1]; glon = lon[::s]
out = np.where(np.isfinite(g) & (g > 0), np.clip(np.round(g), 1, 65535), 0).astype("<u2")
out.tofile(f"{a.out}/depth.bin")
hdr = {"source": a.source, "units": "feet", "nodata": 0, "width": int(out.shape[1]), "height": int(out.shape[0]),
       "north": float(glat[0]), "south": float(glat[-1]), "west": float(glon[0]), "east": float(glon[-1])}
json.dump(hdr, open(f"{a.out}/depth.json", "w"), indent=1)
print(len(feats), "contour lines;", hdr)
