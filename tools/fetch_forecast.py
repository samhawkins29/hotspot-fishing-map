#!/usr/bin/env python3
"""NWS marine forecasts and active marine alerts for every Florida coastal and offshore zone.

Runs in GitHub Actions (see .github/workflows/pages.yml) after the buoy and tide steps. Writes
data/sat/forecast_latest.json, which the app's Today card reads (offline from the service worker cache):

  {"generated": "2026-12-21T14:05:00Z", "source": "NOAA National Weather Service (api.weather.gov)",
   "zones": [{"id": "AMZ452", "name": "Coastal waters from Fernandina Beach to St. Augustine FL out 20 NM",
              "lat": 30.30, "lon": -81.15,            # a point inside the zone (for "nearest zone")
              "rings": [[[lon, lat], ...]],           # simplified outline(s), may be missing
              "updated": "2026-12-21T09:41:00+00:00",
              "periods": [{"name": "Today", "text": "NE winds 15 to 20 kt. Seas 4 to 6 ft. ..."}, ...]}],
   "alerts": [{"event": "Small Craft Advisory", "headline": "...", "zones": ["AMZ452", "AMZ472"],
               "onset": "...", "ends": "...", "severity": "Minor"}]}

The forecast text is kept as NWS writes it; the app reads wind, gusts, seas and period out of it
(js/forecast.js) so the parsing is tested in one place (dev/onwater-check.mjs).

Zones: a seed list of Florida zone ids below, plus any coastal zone in the AM/GM marine areas whose
NWS name says FL or Florida (found with /zones?type=coastal&area=AM|GM). Outlines are fetched once and
reused from the previous file. Fail soft: if NWS can't be reached the last good file is kept (from
--out, then --cache, then the live --site) and the job only warns. Standard-library Python only.
User-Agent is generic on purpose (no personal contact details).

Usage: python tools/fetch_forecast.py --out data/sat [--cache .sat_cache] [--site https://.../]
       python tools/fetch_forecast.py --out /tmp/x --from-dir dev/samples/forecast   (local API responses)
"""
import argparse, datetime as dt, json, math, os, re, sys, time, urllib.error, urllib.request

API = "https://api.weather.gov"
UA = {"User-Agent": "hotspot-fishing-map data job (github actions)", "Accept": "application/geo+json"}
OUT_NAME = "forecast_latest.json"
MAX_PERIODS = 14  # NWS writes through day 5 (about 10 periods); keep every one
MAX_RING_PTS = 60
TIME_BUDGET_S = 210  # the workflow step stops at 5 min; past this, zones keep their last forecast
# Florida waters box: zones whose point falls outside are dropped (Georgia, Alabama, Bahamas side)
FL_BOX = (-88.2, 23.3, -79.0, 31.2)  # west, south, east, north

# Seed zones (id, short name, a point inside the zone). The points are rough; a fetched outline wins.
SEED = [
    # Jacksonville (JAX)
    ("AMZ450", "Altamaha Sound to Fernandina Beach, out 20 nm", 31.00, -81.10),
    ("AMZ452", "Fernandina Beach to St. Augustine, out 20 nm", 30.30, -81.20),
    ("AMZ454", "St. Augustine to Flagler Beach, out 20 nm", 29.70, -81.05),
    ("AMZ470", "Altamaha Sound to Fernandina Beach, 20 to 60 nm", 31.00, -80.45),
    ("AMZ472", "Fernandina Beach to St. Augustine, 20 to 60 nm", 30.30, -80.60),
    ("AMZ474", "St. Augustine to Flagler Beach, 20 to 60 nm", 29.70, -80.45),
    # Melbourne (MLB)
    ("AMZ550", "Flagler Beach to Volusia-Brevard line, out 20 nm", 29.15, -80.80),
    ("AMZ552", "Volusia-Brevard line to Sebastian Inlet, out 20 nm", 28.35, -80.40),
    ("AMZ555", "Sebastian Inlet to Jupiter Inlet, out 20 nm", 27.40, -80.05),
    ("AMZ570", "Flagler Beach to Volusia-Brevard line, 20 to 60 nm", 29.15, -80.20),
    ("AMZ572", "Volusia-Brevard line to Sebastian Inlet, 20 to 60 nm", 28.35, -79.85),
    ("AMZ575", "Sebastian Inlet to Jupiter Inlet, 20 to 60 nm", 27.40, -79.65),
    # Miami (MFL)
    ("AMZ630", "Biscayne Bay", 25.55, -80.25),
    ("AMZ650", "Jupiter Inlet to Deerfield Beach, out 20 nm", 26.60, -79.95),
    ("AMZ651", "Deerfield Beach to Ocean Reef, out 20 nm", 25.80, -80.02),
    ("AMZ670", "Jupiter Inlet to Deerfield Beach, 20 to 60 nm", 26.60, -79.60),
    ("AMZ671", "Deerfield Beach to Ocean Reef, 20 to 60 nm", 25.80, -79.65),
    ("GMZ656", "Chokoloskee to Bonita Beach, out 20 nm", 26.00, -81.95),
    ("GMZ657", "East Cape Sable to Chokoloskee, out 20 nm", 25.45, -81.40),
    ("GMZ676", "Chokoloskee to Bonita Beach, 20 to 60 nm", 25.90, -82.50),
    # Key West (KEY)
    ("GMZ031", "Florida Bay", 25.00, -80.75),
    ("GMZ042", "Hawk Channel, Ocean Reef to Craig Key", 25.00, -80.45),
    ("GMZ043", "Hawk Channel, Craig Key to Seven Mile Bridge", 24.70, -80.95),
    ("GMZ044", "Hawk Channel, Seven Mile Bridge to Halfmoon Shoal", 24.50, -81.60),
    ("GMZ052", "Straits, Ocean Reef to Craig Key, out 20 nm", 24.85, -80.30),
    ("GMZ053", "Straits, Craig Key to Seven Mile Bridge, out 20 nm", 24.50, -80.85),
    ("GMZ054", "Straits, Seven Mile Bridge to Halfmoon Shoal, out 20 nm", 24.30, -81.60),
    ("GMZ055", "Halfmoon Shoal to Dry Tortugas", 24.50, -82.50),
    ("GMZ072", "Straits, Ocean Reef to Craig Key, 20 to 60 nm", 24.30, -80.10),
    ("GMZ073", "Straits, Craig Key to Seven Mile Bridge, 20 to 60 nm", 24.00, -80.80),
    ("GMZ074", "Straits, Seven Mile Bridge to Halfmoon Shoal, 20 to 60 nm", 23.90, -81.60),
    ("GMZ075", "Straits, Halfmoon Shoal to Dry Tortugas, 20 to 60 nm", 24.00, -82.60),
    # Tampa Bay (TBW)
    ("GMZ830", "Tampa Bay", 27.70, -82.55),
    ("GMZ836", "Charlotte Harbor and Pine Island Sound", 26.80, -82.15),
    ("GMZ850", "Tarpon Springs to Englewood, out 20 nm", 27.50, -82.95),
    ("GMZ853", "Englewood to Bonita Beach, out 20 nm", 26.60, -82.35),
    ("GMZ856", "Suwannee River to Tarpon Springs, out 20 nm", 28.60, -82.95),
    ("GMZ870", "Tarpon Springs to Englewood, 20 to 60 nm", 27.50, -83.60),
    ("GMZ873", "Englewood to Bonita Beach, 20 to 60 nm", 26.50, -83.00),
    ("GMZ876", "Suwannee River to Tarpon Springs, 20 to 60 nm", 28.60, -83.60),
    # Tallahassee (TAE)
    ("GMZ730", "Apalachee Bay, Keaton Beach to Ochlockonee River", 29.85, -84.10),
    ("GMZ752", "Ochlockonee River to Apalachicola, out 20 nm", 29.60, -84.75),
    ("GMZ755", "Apalachicola to Mexico Beach, out 20 nm", 29.70, -85.25),
    ("GMZ765", "Mexico Beach to Okaloosa-Walton line, out 20 nm", 30.00, -85.90),
    ("GMZ770", "Suwannee River to Keaton Beach, 20 to 60 nm", 29.20, -84.00),
    ("GMZ772", "Ochlockonee River to Apalachicola, 20 to 60 nm", 29.20, -84.90),
    ("GMZ775", "Apalachicola to Mexico Beach, 20 to 60 nm", 29.30, -85.40),
    # Mobile (MOB), the Florida panhandle west of Destin
    ("GMZ634", "Pensacola Bay", 30.40, -87.15),
    ("GMZ636", "Choctawhatchee Bay", 30.43, -86.30),
    ("GMZ650", "Pensacola to Pascagoula, out 20 nm", 30.10, -87.55),
    ("GMZ655", "Destin to Pensacola, out 20 nm", 30.20, -86.85),
    ("GMZ670", "Pensacola to Pascagoula, 20 to 60 nm", 29.70, -87.55),
    ("GMZ675", "Destin to Pensacola, 20 to 60 nm", 29.75, -86.85),
]


def log(*a):
    print("[forecast]", *a, file=sys.stderr, flush=True)


def now_iso():
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


class Source:
    """api.weather.gov over HTTPS, or a folder of saved responses (file names from the path)."""

    def __init__(self, from_dir=None):
        self.dir = from_dir

    def get(self, path):
        if self.dir:
            if path.startswith("/alerts/active"):
                name = "alerts_active.json"  # one saved alerts reply, whatever zones are asked for
            else:
                name = re.sub(r"[^A-Za-z0-9]+", "_", path.strip("/")).strip("_") + ".json"
            p = os.path.join(self.dir, name)
            if not os.path.exists(p):
                raise FileNotFoundError(p)
            with open(p, encoding="utf-8") as f:
                return json.load(f)
        last = None
        for attempt in range(3):
            try:
                req = urllib.request.Request(API + path, headers=UA)
                with urllib.request.urlopen(req, timeout=15) as r:
                    return json.loads(r.read().decode("utf-8"))
            except urllib.error.HTTPError as e:
                if e.code == 404:
                    raise
                last = e
            except Exception as e:  # noqa: BLE001
                last = e
            time.sleep(1.5 * (attempt + 1))
        raise last


def in_box(lat, lon):
    w, s, e, n = FL_BOX
    return w <= lon <= e and s <= lat <= n


def simplify(ring, max_pts=MAX_RING_PTS):
    """Keep every k-th point (always closing the ring), rounded to ~100 m."""
    if len(ring) <= max_pts:
        pts = ring
    else:
        k = math.ceil(len(ring) / max_pts)
        pts = ring[::k]
        if pts[-1] != ring[-1]:
            pts.append(ring[-1])
    return [[round(x, 3), round(y, 3)] for x, y in pts]


def rings_of(geom):
    """Outer rings of a Polygon / MultiPolygon / GeometryCollection, biggest first, at most 4."""
    out = []
    if not geom:
        return out
    t = geom.get("type")
    if t == "Polygon":
        out.append(geom["coordinates"][0])
    elif t == "MultiPolygon":
        out.extend(p[0] for p in geom["coordinates"])
    elif t == "GeometryCollection":
        for g in geom.get("geometries", []):
            out.extend(rings_of(g))
    out.sort(key=len, reverse=True)
    return [simplify(r) for r in out[:4] if len(r) >= 4]


def inside_point(rings):
    """A point inside the biggest ring: its vertex average, or the middle of a horizontal cut if that falls outside."""
    r = rings[0]
    x = sum(p[0] for p in r) / len(r)
    y = sum(p[1] for p in r) / len(r)
    if point_in_ring(x, y, r):
        return round(y, 3), round(x, 3)
    xs = []
    for (x1, y1), (x2, y2) in zip(r, r[1:]):
        if (y1 > y) != (y2 > y):
            xs.append(x1 + (y - y1) * (x2 - x1) / (y2 - y1))
    xs.sort()
    if len(xs) >= 2:
        return round(y, 3), round((xs[0] + xs[1]) / 2, 3)
    return round(y, 3), round(x, 3)


def point_in_ring(x, y, ring):
    c = False
    for (x1, y1), (x2, y2) in zip(ring, ring[1:] + ring[:1]):
        if (y1 > y) != (y2 > y) and x < x1 + (y - y1) * (x2 - x1) / (y2 - y1):
            c = not c
    return c


def zone_id(url_or_id):
    return str(url_or_id).rstrip("/").split("/")[-1].upper()


def discover(src):
    """Coastal zones in the Atlantic (AM) and Gulf (GM) areas whose NWS name says Florida."""
    found = {}
    for area in ("AM", "GM"):
        try:
            fc = src.get(f"/zones?type=coastal&area={area}")
        except Exception as e:  # noqa: BLE001
            log("zone list", area, "skipped:", e)
            continue
        for f in fc.get("features", []):
            p = f.get("properties") or {}
            zid = zone_id(p.get("id") or f.get("id") or "")
            name = p.get("name") or ""
            if re.search(r"\bFL\b|Florida", name) and re.match(r"^(AM|GM)Z\d{3}$", zid):
                found[zid] = name
    return found


def load_previous(paths):
    for p in paths:
        try:
            with open(p, encoding="utf-8") as f:
                d = json.load(f)
            if d.get("zones"):
                return d
        except Exception:  # noqa: BLE001
            continue
    return None


def fetch_site_copy(site):
    try:
        url = site.rstrip("/") + "/data/sat/" + OUT_NAME
        req = urllib.request.Request(url, headers={"User-Agent": UA["User-Agent"]})
        with urllib.request.urlopen(req, timeout=30) as r:
            return json.loads(r.read().decode("utf-8"))
    except Exception as e:  # noqa: BLE001
        log("no copy from the live site:", e)
        return None


def issue_time(iso, now=None):
    """When NWS issued the text. It has sent 12:20 am as 12:20 (noon), an issue time hours in the future
    (Jacksonville, Dec 24 2026): a time still ahead of the clock is taken as 12 hours earlier."""
    try:
        t = dt.datetime.fromisoformat(str(iso).replace("Z", "+00:00"))
        now = now or dt.datetime.now(dt.timezone.utc)
        if t.tzinfo and t > now + dt.timedelta(minutes=15) and t.hour == 12:
            return (t - dt.timedelta(hours=12)).isoformat()
    except ValueError:
        pass
    return iso


def zone_forecast(src, zid):
    last = None
    for kind in ("forecast", "coastal"):
        try:
            d = src.get(f"/zones/{kind}/{zid}/forecast")
            p = d.get("properties") or {}
            periods = [{"name": x.get("name") or "", "text": re.sub(r"\s+", " ", x.get("detailedForecast") or "").strip()}
                       for x in p.get("periods") or []]
            periods = [x for x in periods if x["text"]][:MAX_PERIODS]
            if periods:
                return issue_time(p.get("updated") or p.get("generatedAt")), periods
        except Exception as e:  # noqa: BLE001
            last = e
    raise last or ValueError("no periods")


def zone_outline(src, zid):
    for kind in ("coastal", "marine", "forecast"):
        try:
            d = src.get(f"/zones/{kind}/{zid}")
            rings = rings_of(d.get("geometry"))
            if rings:
                return (d.get("properties") or {}).get("name"), rings
        except Exception:  # noqa: BLE001
            continue
    return None, None


MARINE_EVENTS = re.compile(r"marine|craft|gale|storm|hurricane|tropical|seas|waterspout|freezing spray|fog|surf|rip", re.I)


def alerts_for(src, ids):
    out = []
    for i in range(0, len(ids), 25):  # keep the query string short
        chunk = ids[i:i + 25]
        d = src.get("/alerts/active?zone=" + ",".join(chunk))
        for f in d.get("features", []):
            p = f.get("properties") or {}
            zones = sorted({zone_id(z) for z in (p.get("geocode") or {}).get("UGC", [])} |
                           {zone_id(z) for z in p.get("affectedZones") or []})
            zones = [z for z in zones if z in ids]
            if not zones or not MARINE_EVENTS.search(p.get("event") or ""):
                continue
            out.append({"id": p.get("id") or f.get("id"), "event": p.get("event"), "headline": p.get("headline") or "",
                        "zones": zones, "onset": p.get("onset") or p.get("effective"),
                        "ends": p.get("ends") or p.get("expires"), "severity": p.get("severity") or ""})
    # one entry per alert id (chunks can repeat one)
    seen, uniq = set(), []
    for a in out:
        if a["id"] in seen:
            continue
        seen.add(a["id"])
        uniq.append(a)
    return uniq


def build(src, previous):
    prev_zones = {z["id"]: z for z in (previous or {}).get("zones", [])}
    zones = {zid: {"id": zid, "name": name, "lat": lat, "lon": lon} for zid, name, lat, lon in SEED}
    for zid, name in discover(src).items():
        zones.setdefault(zid, {"id": zid, "name": name, "lat": None, "lon": None})
    got, failed, kept = [], [], []
    deadline = time.monotonic() + TIME_BUDGET_S
    for zid, z in zones.items():
        late = time.monotonic() > deadline
        old = prev_zones.get(zid) or {}
        if old.get("rings"):
            z["rings"] = old["rings"]
            z["lat"], z["lon"] = old.get("lat", z["lat"]), old.get("lon", z["lon"])
            z["name"] = old.get("name") or z["name"]
        elif not late:
            name, rings = zone_outline(src, zid)
            if rings:
                z["rings"] = rings
                z["lat"], z["lon"] = inside_point(rings)
                if name:
                    z["name"] = name
        if z["lat"] is None or not in_box(z["lat"], z["lon"]):
            continue
        try:
            if late:
                raise TimeoutError("out of time")
            z["updated"], z["periods"] = zone_forecast(src, zid)
            got.append(z)
        except Exception as e:  # noqa: BLE001
            if old.get("periods"):
                # keep the last forecast for this zone; its "updated" time shows how old it is
                z["updated"], z["periods"] = old.get("updated"), old["periods"]
                z["stale"] = True
                got.append(z)
                kept.append(zid)
            else:
                failed.append(zid)
                log(zid, "forecast skipped:", e)
    if not got or len(kept) == len(got):
        raise RuntimeError("no new zone forecasts at all")
    if kept:
        log(f"{len(kept)} zones kept their last forecast:", " ".join(kept))
    if failed:
        log(f"{len(failed)} zones without a forecast:", " ".join(failed))
    ids = [z["id"] for z in got]
    try:
        alerts = alerts_for(src, ids)
    except Exception as e:  # noqa: BLE001
        # without alerts the Today card can't say "advisory in effect", so say so in the file
        log("alerts skipped:", e)
        alerts = None
    return {"generated": now_iso(), "source": "NOAA National Weather Service (api.weather.gov)",
            "zones": got, "alerts": alerts}


def main():
    ap = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    ap.add_argument("--out", required=True)
    ap.add_argument("--cache", help="folder with the previous build's data/sat (reuse outlines, last good copy)")
    ap.add_argument("--site", help="live site URL: last good copy if nothing else has one")
    ap.add_argument("--from-dir", help="read saved API responses from this folder instead of the network")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    dest = os.path.join(a.out, OUT_NAME)
    prev_paths = [dest] + ([os.path.join(a.cache, OUT_NAME)] if a.cache else [])
    previous = load_previous(prev_paths)
    try:
        data = build(Source(a.from_dir), previous)
    except Exception as e:  # noqa: BLE001
        log("WARNING: NWS forecast not updated:", e)
        if os.path.exists(dest):
            log("keeping the last file in", a.out)
            return 0
        keep = previous or (fetch_site_copy(a.site) if a.site else None)
        if keep:
            with open(dest, "w", encoding="utf-8") as f:
                json.dump(keep, f, separators=(",", ":"))
            log("kept the last good copy from", "the build cache" if previous else "the live site")
        return 0
    tmp = dest + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(data, f, separators=(",", ":"))
    os.replace(tmp, dest)
    n_al = "unknown" if data["alerts"] is None else len(data["alerts"])
    log(f"wrote {dest}: {len(data['zones'])} zones, {n_al} marine alerts")
    return 0


if __name__ == "__main__":
    sys.exit(main())
