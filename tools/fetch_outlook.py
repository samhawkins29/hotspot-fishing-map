#!/usr/bin/env python3
"""Wind and seas for the days after the NWS marine forecast ends, out to 16 days, from NOAA's GFS-Wave model.

NWS forecasters write the marine zone forecast through day 5 (tools/fetch_forecast.py). Nobody at NOAA writes a
marine forecast past that; what NOAA has is its own global computer model, run 4 times a day out to 384 hours.
This job reads that model at one grid cell in each marine zone and writes data/sat/outlook_latest.json:

  {"generated": "...", "source": "NOAA GFS-Wave model (NOAA Open Data, noaa-gfs-bdp-pds)",
   "cycle": "2026-12-23T12:00:00Z",                      # when the model run started
   "zones": {"AMZ452": {"cell": [30.33, -81.17], "wind_only": false,
             "days": [{"d": "2026-12-29", "w": [6, 14], "dir": "NE", "s": [2, 3], "p": 8}, ...]}}}

Each day covers 6 am to 6 pm local time: w = lowest and highest wind (kt), dir = main direction ("Variable" when it
turns a lot), s = lowest and highest significant wave height (ft), p = peak period (s) when seas are highest.
Bays and Hawk Channel get wind only: the model's cells are about 10 miles wide and can't see that sheltered water.

Zones come from forecast_latest.json in --out (run fetch_forecast.py first). Nothing is downloaded when the last
file already has the newest model run and all the zones. Fail soft: on any failure the last good file is kept
(--out, then --cache, then pull_previous_sat.py) and the job only warns. Needs numpy and eccodes.

Usage: python tools/fetch_outlook.py --out data/sat [--cache .sat_cache]
"""
import argparse, concurrent.futures as cf, datetime as dt, json, math, os, re, sys, time, urllib.request
from zoneinfo import ZoneInfo

BUCKET = "https://noaa-gfs-bdp-pds.s3.amazonaws.com"
UA = {"User-Agent": "hotspot-fishing-map data job (github actions)"}
OUT_NAME = "outlook_latest.json"
LAST_HOUR, STEP_H = 384, 3
DAY_START, DAY_END = 6, 18  # local hours a day covers
MAX_CELL_NM = 15            # no model cell inside the zone: the nearest sea cell must be this close
MIN_STEPS = 4               # a day needs this many of its 5 three-hour steps
FIELDS = ("WIND", "WDIR", "HTSGW", "PERPW")
# sheltered water the model can't see: bays, Florida Bay and Hawk Channel inside the reef
WIND_ONLY = {"AMZ630", "GMZ031", "GMZ042", "GMZ043", "GMZ044", "GMZ634", "GMZ636", "GMZ830", "GMZ836",
             # Mobile Bay to the Laguna Madre
             "GMZ630", "GMZ631", "GMZ632", "GMZ529", "GMZ531", "GMZ532", "GMZ533", "GMZ534", "GMZ535", "GMZ536", "GMZ541", "GMZ543", "GMZ430", "GMZ432", "GMZ435", "GMZ436",
             "GMZ330", "GMZ335", "GMZ231", "GMZ232", "GMZ236", "GMZ237", "GMZ130", "GMZ132", "GMZ135"}
COMPASS = ("N", "NE", "E", "SE", "S", "SW", "W", "NW")
KT, FT = 1.943844, 3.28084


def log(*a):
    print("[outlook]", *a, file=sys.stderr, flush=True)


def get(url, rng=None):
    last = None
    for attempt in range(3):
        try:
            h = dict(UA)
            if rng:
                h["Range"] = f"bytes={rng[0]}-{rng[1]}"
            with urllib.request.urlopen(urllib.request.Request(url, headers=h), timeout=20) as r:
                return r.read()
        except Exception as e:  # noqa: BLE001
            last = e
            if getattr(e, "code", None) in (403, 404):
                break
            time.sleep(1 + attempt)
    raise last


def file_url(cycle, hour):
    return (f"{BUCKET}/gfs.{cycle:%Y%m%d}/{cycle:%H}/wave/gridded/"
            f"gfswave.t{cycle:%H}z.atlocn.0p16.f{hour:03d}.grib2")


def newest_cycle(now):
    """The newest model run that has finished (its last hour is posted)."""
    c = now.replace(hour=now.hour // 6 * 6, minute=0, second=0, microsecond=0)
    for _ in range(8):
        try:
            get(file_url(c, LAST_HOUR) + ".idx")
            return c
        except Exception:  # noqa: BLE001
            c -= dt.timedelta(hours=6)
    raise RuntimeError("no finished model run in the last 2 days")


def field_ranges(idx_text):
    """{field: (first byte, last byte)} from a .idx listing; the last byte is '' for the final message."""
    rows = [ln.split(":") for ln in idx_text.strip().splitlines()]
    out = {}
    for i, r in enumerate(rows):
        if r[3] in FIELDS and r[4] == "surface":
            out[r[3]] = (int(r[1]), int(rows[i + 1][1]) - 1 if i + 1 < len(rows) else "")
    missing = set(FIELDS) - set(out)
    if missing:
        raise ValueError(f"fields missing from the model file: {sorted(missing)}")
    return out


def download(cycle, hour):
    """GRIB bytes of the four fields for one forecast hour, in FIELDS order."""
    url = file_url(cycle, hour)
    ranges = field_ranges(get(url + ".idx").decode())
    return hour, [get(url, ranges[f]) for f in FIELDS]


def decode(blob, coords=False):
    """Values of one GRIB message as a flat array (missing = nan), with its lats and lons if asked."""
    import eccodes as ec
    import numpy as np
    h = ec.codes_new_from_message(blob)
    try:
        ec.codes_set(h, "missingValue", 1e20)
        v = np.array(ec.codes_get_array(h, "values"), float)
        v[v > 1e19] = np.nan
        if not coords:
            return v
        return v, np.array(ec.codes_get_array(h, "latitudes")), (np.array(ec.codes_get_array(h, "longitudes")) + 180) % 360 - 180
    finally:
        ec.codes_release(h)


def in_ring(x, y, ring):
    c = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            c = not c
    return c


def pick_cell(zone, lats, lons, sea):
    """Index of the sea cell nearest the middle of the zone's own sea cells, else the nearest one close by, else None."""
    import numpy as np
    rings = [] if zone.get("offshore") else zone.get("rings") or []  # offshore zones run hundreds of miles: their own point, on our side of it
    idx = np.empty(0, int)
    if rings:
        xs = [p[0] for r in rings for p in r]
        ys = [p[1] for r in rings for p in r]
        box = np.flatnonzero(sea & (lons >= min(xs)) & (lons <= max(xs)) & (lats >= min(ys)) & (lats <= max(ys)))
        idx = np.array([i for i in box if any(in_ring(lons[i], lats[i], r) for r in rings)], int)
    if len(idx):
        lat, lon = lats[idx].mean(), lons[idx].mean()
    else:
        idx, lat, lon = np.flatnonzero(sea), zone["lat"], zone["lon"]
    d = np.hypot(lats[idx] - lat, (lons[idx] - lon) * math.cos(math.radians(lat))) * 60
    k = int(d.argmin())
    inside = bool(rings) and len(idx) < sea.sum()
    return int(idx[k]) if inside or d[k] <= MAX_CELL_NM else None


def zone_tz(zone):
    """NWS Mobile and the Panhandle west of the Apalachicola River are on Central time."""
    return ZoneInfo("America/Chicago" if zone["lon"] < -88 or (zone["lon"] < -85.1 and zone["lat"] > 28.5) else "America/New_York")


def main_direction(dirs, speeds):
    """8-point compass name of the speed-weighted mean direction, or 'Variable' when the wind turns a lot."""
    x = sum(s * math.sin(math.radians(d)) for d, s in zip(dirs, speeds))
    y = sum(s * math.cos(math.radians(d)) for d, s in zip(dirs, speeds))
    if math.hypot(x, y) < 0.7 * sum(speeds):
        return "Variable"
    return COMPASS[round(math.degrees(math.atan2(x, y)) % 360 / 45) % 8]


def daily(steps, tz, wind_only):
    """steps: [(utc time, wind m/s, from-direction, seas m, period s)] -> one summary per local day."""
    days = {}
    for t, *v in steps:
        loc = t.astimezone(tz)
        if DAY_START <= loc.hour + loc.minute / 60 <= DAY_END and v[0] == v[0] and v[1] == v[1]:
            days.setdefault(loc.date().isoformat(), []).append(v)
    out = []
    for d, vs in sorted(days.items()):
        if len(vs) < MIN_STEPS:
            continue
        w = [v[0] * KT for v in vs]
        row = {"d": d, "w": [round(min(w)), round(max(w))], "dir": main_direction([v[1] for v in vs], w)}
        seas = [(v[2] * FT, v[3]) for v in vs if v[2] == v[2]]
        if not wind_only and len(seas) >= MIN_STEPS:
            row["s"] = [round(min(seas)[0]), round(max(seas)[0])]
            if max(seas)[1] == max(seas)[1]:
                row["p"] = round(max(seas)[1])
        out.append(row)
    return out


def build(zones, cycle, workers=8):
    hours = range(0, LAST_HOUR + 1, STEP_H)
    with cf.ThreadPoolExecutor(workers) as ex:
        got = dict(ex.map(lambda h: download(cycle, h), hours))
    log(f"model run {cycle:%Y-%m-%d %H}Z: {len(got)} forecast hours, {sum(len(b) for g in got.values() for b in g) / 1e6:.0f} MB")
    import numpy as np
    wind, lats, lons = decode(got[0][0], coords=True)
    sea = np.isfinite(wind) & np.isfinite(decode(got[0][2]))
    cells = {}
    for z in zones:
        i = pick_cell(z, lats, lons, sea)
        if i is None:
            log(z["id"], "has no model cell close enough")
        else:
            cells[z["id"]] = i
    ids = list(cells)
    at = np.array([cells[i] for i in ids], int)
    series = {i: [] for i in ids}
    for h in hours:
        vals = [decode(b)[at] for b in got.pop(h)]
        t = cycle + dt.timedelta(hours=h)
        for k, i in enumerate(ids):
            series[i].append((t, *(float(v[k]) for v in vals)))
    out = {}
    for z in zones:
        i = z["id"]
        if i not in cells:
            continue
        only = i in WIND_ONLY
        days = daily(series[i], zone_tz(z), only)
        if days:
            out[i] = {"cell": [round(float(lats[cells[i]]), 2), round(float(lons[cells[i]]), 2)], "wind_only": only, "days": days}
    if not out:
        raise RuntimeError("no zone got any days")
    return out


def load(path):
    try:
        with open(path, encoding="utf-8") as f:
            return json.load(f)
    except Exception:  # noqa: BLE001
        return None


def write(path, data):
    with open(path + ".tmp", "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"))
    os.replace(path + ".tmp", path)


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", required=True)
    ap.add_argument("--cache", help="folder with the previous build's data/sat")
    a = ap.parse_args()
    dest = os.path.join(a.out, OUT_NAME)
    prev = load(dest) or (load(os.path.join(a.cache, OUT_NAME)) if a.cache else None)
    try:
        zones = (load(os.path.join(a.out, "forecast_latest.json")) or {}).get("zones") or []
        zones = [z for z in zones if re.fullmatch(r"[AG]MZ\d{3}", z.get("id", "")) and z.get("lat") is not None]
        if not zones:
            raise RuntimeError("no marine zones in forecast_latest.json")
        now = dt.datetime.now(dt.timezone.utc)
        cycle = newest_cycle(now)
        stamp = f"{cycle:%Y-%m-%dT%H:%M:%SZ}"
        if prev and prev.get("cycle") == stamp and prev.get("asked") == sorted(z["id"] for z in zones):
            log("already have the newest model run", stamp)
            write(dest, prev)
            return 0
        data = {"generated": f"{now:%Y-%m-%dT%H:%M:%SZ}", "source": "NOAA GFS-Wave model (NOAA Open Data, noaa-gfs-bdp-pds)",
                "cycle": stamp, "asked": sorted(z["id"] for z in zones), "zones": build(zones, cycle)}
        write(dest, data)
        log(f"wrote {dest}: {len(data['zones'])} zones")
    except Exception as e:  # noqa: BLE001
        log("WARNING: long-range outlook not updated:", e)
        if prev:
            write(dest, prev)
            log("kept the last good copy from model run", prev.get("cycle"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
