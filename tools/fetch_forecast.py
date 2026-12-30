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
NWS name says FL or Florida or that a Florida office writes (found with /zones?type=coastal&area=AM|GM), plus the
five offshore zones past 60 nm ("offshore": true), read from the National Hurricane Center's text. Outlines are fetched once and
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
MAX_RING_PTS = 120
SHAPE = 2  # raise it when outlines are made differently, so saved ones are fetched again
TIME_BUDGET_S = 210  # the workflow step stops at 5 min; past this, zones keep their last forecast
# Florida waters box: zones whose point falls outside are dropped (Georgia, Alabama, Bahamas side)
FL_BOX = (-88.2, 23.3, -79.0, 31.2)  # west, south, east, north
IS_WEST = os.environ.get("AREA") == "west"  # Mississippi to Texas, into a file of its own (tools/area.py)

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
    ("GMZ032", "Bayside and Gulfside, Craig Key to Seven Mile Bridge", 24.76, -81.02),
    ("GMZ033", "East Cape Sable to Chokoloskee, 20 to 60 nm", 25.04, -81.99),
    ("GMZ034", "Dry Tortugas and Rebecca Shoal Channel", 24.72, -82.90),
    ("GMZ035", "Gulf side, Seven Mile Bridge to Halfmoon Shoal", 24.66, -81.60),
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
    ("GMZ850", "Tarpon Springs to Suwannee River, out 20 nm", 28.82, -82.78),
    ("GMZ853", "Englewood to Tarpon Springs, out 20 nm", 27.46, -82.85),
    ("GMZ856", "Bonita Beach to Englewood, out 20 nm", 26.67, -82.41),
    ("GMZ870", "Tarpon Springs to Suwannee River, 20 to 60 nm", 28.68, -83.25),
    ("GMZ873", "Englewood to Tarpon Springs, 20 to 60 nm", 27.45, -83.36),
    ("GMZ876", "Bonita Beach to Englewood, 20 to 60 nm", 26.51, -82.58),
    # Tallahassee (TAE)
    ("GMZ730", "Apalachee Bay, Keaton Beach to Ochlockonee River", 29.85, -84.10),
    ("GMZ752", "Mexico Beach to Apalachicola, out 20 nm", 29.70, -85.37),
    ("GMZ755", "Ochlockonee River to Apalachicola, out 20 nm", 29.76, -84.77),
    ("GMZ765", "Suwannee River to Keaton Beach, out 20 nm", 29.52, -83.51),
    ("GMZ770", "Okaloosa-Walton line to Mexico Beach, 20 to 60 nm", 29.56, -86.00),
    ("GMZ772", "Mexico Beach to Apalachicola, 20 to 60 nm", 29.02, -85.37),
    ("GMZ775", "Suwannee River to Apalachicola, 20 to 60 nm", 29.27, -84.26),
    ("GMZ735", "St. Andrew Bay", 30.17, -85.70),
    ("GMZ751", "Okaloosa-Walton line to Mexico Beach, out 20 nm", 30.12, -86.05),
    # Mobile (MOB), the Florida panhandle from the Okaloosa-Walton line west
    ("GMZ633", "Perdido Bay", 30.36, -87.62),
    ("GMZ635", "Western Choctawhatchee Bay", 30.45, -86.50),
    ("GMZ634", "Pensacola Bay and Santa Rosa Sound", 30.49, -87.14),
    ("GMZ636", "Eastern Choctawhatchee Bay", 30.42, -86.17),
    ("GMZ650", "Pensacola to Pascagoula, out 20 nm", 30.10, -87.55),
    ("GMZ655", "Destin to Pensacola, out 20 nm", 30.20, -86.85),
    ("GMZ670", "Pensacola to Pascagoula, 20 to 60 nm", 29.70, -87.55),
    ("GMZ675", "Destin to Pensacola, 20 to 60 nm", 29.75, -86.85),
    # Alabama's water lies in Florida's half of the map (docs/WEST.md)
    ("GMZ630", "North Mobile Bay", 30.55, -88.00),
    ("GMZ631", "South Mobile Bay", 30.35, -88.00),
    ("GMZ632", "Mississippi Sound, Alabama side", 30.33, -88.25),
    # New Orleans (LIX): the Ram Powell and Na Kika rigs and the water around them, run to from Pensacola and Destin
    ("GMZ577", "Pascagoula to Stake Island, 20 to 60 nm", 29.27, -88.28),
    ("GMZ575", "Stake Island to Southwest Pass, 20 to 60 nm", 28.70, -88.50),
    ("GMZ557", "Pascagoula to Stake Island, out 20 nm", 29.80, -88.60),
]
SEED_IDS = {s[0] for s in SEED}
KEEP_ANYWAY = {"GMZ577", "GMZ575", "GMZ557", "GMZ632"}  # their middles are west of the Florida box

# Past 60 nm there is no coastal zone. The National Hurricane Center writes those forecasts as one text for the
# whole Gulf or Atlantic (product OFF), and api.weather.gov only gives the outlines, so the words are read from that text.
# The point is on Florida's side of the zone: these run hundreds of miles, and the long-range outlook reads one point.
OFFSHORE = {
    "GMZ056": (29.00, -87.70), "GMZ057": (28.60, -86.40), "GMZ047": (25.20, -84.00),
    "AMZ063": (30.00, -79.00), "AMZ069": (28.20, -78.90),
    "AMZ075": (25.75, -78.95), "AMZ080": (23.90, -80.00),  # northern Bahamas and Cay Sal: often rougher than the Florida zone next door
}
if IS_WEST:
    OFFSHORE = {"GMZ040": (27.80, -95.00), "GMZ041": (27.80, -92.50), "GMZ045": (25.00, -92.50), "GMZ046": (25.00, -89.50),
                "GMZ058": (25.00, -95.50)}
OFFSHORE_PRODUCTS = ("NT4", "NT5", "NT3")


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
    """The ring with the fewest points that stays within about 0.3 nm of it (looser only if that is over max_pts), rounded
    to ~100 m. Every k-th point, as before Dec 29 2026, cut corners: open water 10 to 30 nm wide fell in no zone."""
    pts = ring[:-1] if len(ring) > 1 and ring[0] == ring[-1] else list(ring)
    far = max(range(len(pts)), key=lambda i: math.dist(pts[i], pts[0]))
    tol = 0.005
    while True:
        out = _thin(pts[:far + 1], tol)[:-1] + _thin(pts[far:] + pts[:1], tol)
        if len(out) <= max_pts or tol > 0.2:
            return [[round(x, 3), round(y, 3)] for x, y in out]
        tol *= 1.5


def _thin(pts, tol):
    """Douglas-Peucker on an open line, without recursion."""
    keep, todo = {0, len(pts) - 1}, [(0, len(pts) - 1)]
    while todo:
        i, j = todo.pop()
        (x1, y1), (x2, y2) = pts[i], pts[j]
        dx, dy = x2 - x1, y2 - y1
        size = dx * dx + dy * dy
        worst, at = tol, None
        for k in range(i + 1, j):
            px, py = pts[k]
            t = max(0, min(1, ((px - x1) * dx + (py - y1) * dy) / size)) if size else 0
            d = math.hypot(px - x1 - t * dx, py - y1 - t * dy)
            if d > worst:
                worst, at = d, k
        if at is not None:
            keep.add(at)
            todo += [(i, at), (at, j)]
    return [pts[k] for k in sorted(keep)]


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


FL_OFFICES = {"JAX", "MLB", "MFL", "KEY", "TBW", "TAE"}


WEST_OFFICES = {"LIX", "LCH", "HGX", "CRP", "BRO"}  # every coastal zone they write, less those in Florida's file


def discover(src):
    """Coastal zones in the Atlantic (AM) and Gulf (GM) areas whose NWS name says Florida, or that a Florida office writes.
    The name alone left out Walton County, both ends of the Panhandle bays and four Keys zones (found Dec 29 2026)."""
    found = {}
    for area in ("GM",) if IS_WEST else ("AM", "GM"):
        try:
            fc = src.get(f"/zones?type=coastal&area={area}")
        except Exception as e:  # noqa: BLE001
            log("zone list", area, "skipped:", e)
            continue
        for f in fc.get("features", []):
            p = f.get("properties") or {}
            zid = zone_id(p.get("id") or f.get("id") or "")
            name = p.get("name") or ""
            ours = WEST_OFFICES & set(p.get("cwa") or []) if IS_WEST else re.search(r"\bFL\b|Florida", name) or FL_OFFICES & set(p.get("cwa") or [])
            if ours and re.match(r"^(AM|GM)Z\d{3}$", zid):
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
        url = site.rstrip("/") + ("/data/sat/w/" if IS_WEST else "/data/sat/") + OUT_NAME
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
    for kind in ("coastal", "marine", "offshore", "forecast"):
        try:
            d = src.get(f"/zones/{kind}/{zid}")
            rings = rings_of(d.get("geometry"))
            if rings:
                return (d.get("properties") or {}).get("name"), rings
        except Exception:  # noqa: BLE001
            continue
    return None, None


DAY_NAMES = {"SUN": "Sunday", "MON": "Monday", "TUE": "Tuesday", "WED": "Wednesday", "THU": "Thursday", "FRI": "Friday", "SAT": "Saturday"}
US_ZONES = {"EST": -5, "EDT": -4, "CST": -6, "CDT": -5}


def warned(head, name, i):
    """Does this warning line cover the period called name (the i-th)? "TONIGHT AND WED" is the first two and
    Wednesday; "WED THROUGH FRI" is every day between; no day named is the first two."""
    up, order = head.upper(), list(DAY_NAMES)
    days = {d for d in order if re.search(rf"\b{d}\w*\b", up)}
    for a, b in re.findall(r"\b(\w{3})\w*(?: NIGHT)? (?:THROUGH|THRU|TO|INTO) (\w{3})\w*\b", up):
        if a in DAY_NAMES and b in DAY_NAMES:
            n = order.index(a)
            days |= {order[(n + k) % 7] for k in range((order.index(b) - n) % 7 + 1)}
    soon = not days or re.search(r"\b(TODAY|TONIGHT|THIS (MORNING|AFTERNOON|EVENING)|NOW|THROUGH|THRU)\b", up)
    return name.strip().upper()[:3] in days or bool(soon and i < 2)


def offshore_text(text):
    """The Hurricane Center's offshore text -> {zone: (issued, periods)}, in the same shape as the coastal zones.
    Warnings stand on their own line above the days ("...GALE WARNING FRI NIGHT..."): they go in the days they name,
    or in the first two when they name none."""
    out = {}
    for part in re.split(r"\n\$\$", text or ""):
        m = re.search(r"^((?:AM|GM)Z\d{3})-\d{6}-$", part, re.M)
        if not m:
            continue
        when = re.search(r"^(\d{1,2})(\d\d) (AM|PM) (E[SD]T|C[SD]T) \w{3} (\w{3}) (\d{1,2}) (\d{4})$", part, re.M)
        if not when:
            continue
        h, mi, ap, tz, mon, day, year = when.groups()
        month = "JanFebMarAprMayJunJulAugSepOctNovDec".index(mon) // 3 + 1
        issued = dt.datetime(int(year), month, int(day), int(h) % 12 + (12 if ap == "PM" else 0), int(mi),
                             tzinfo=dt.timezone(dt.timedelta(hours=US_ZONES[tz]))).isoformat()
        body = part[when.end():]
        chunks = re.split(r"^\.(?=[A-Z][A-Z ]*\.\.\.)", body, flags=re.M)
        heads = [re.sub(r"\s+", " ", x).strip() for x in re.findall(r"^\.\.\.(.+?)\.\.\.\s*$", chunks[0], re.M | re.S)]
        periods = []
        for c in chunks[1:]:
            name, words = c.split("...", 1)
            words = re.sub(r"\s+", " ", words).strip()
            for h_ in heads:
                if warned(h_, name, len(periods)):
                    words = f"{h_}. {words}"
            nice = " ".join(DAY_NAMES.get(w, w.capitalize()) for w in name.split())
            if words:
                periods.append({"name": nice, "text": words})
        if periods:
            out[m.group(1)] = (issued, periods[:MAX_PERIODS])
    return out


def offshore_forecasts(src):
    """Newest offshore text for every zone in OFFSHORE. {} when NWS can't be reached."""
    found = {}
    for loc in OFFSHORE_PRODUCTS:
        if set(OFFSHORE) <= set(found):
            break
        try:
            newest = src.get(f"/products/types/OFF/locations/{loc}")["@graph"][0]["id"]
            for zid, got in offshore_text(src.get(f"/products/{newest}")["productText"]).items():
                if zid in OFFSHORE:
                    found.setdefault(zid, got)
        except Exception as e:  # noqa: BLE001
            log("offshore text", loc, "skipped:", e)
    return found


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
    # the offshore zones go first: their text is already here, so a slow day can't push them out
    zones = {zid: {"id": zid, "name": zid, "lat": lat, "lon": lon, "offshore": True} for zid, (lat, lon) in OFFSHORE.items()}
    if not IS_WEST:
        zones.update({zid: {"id": zid, "name": name, "lat": lat, "lon": lon} for zid, name, lat, lon in SEED})
    for zid, name in discover(src).items():
        if not (IS_WEST and zid in SEED_IDS):
            zones.setdefault(zid, {"id": zid, "name": name, "lat": None, "lon": None})
    far = offshore_forecasts(src)
    got, failed, kept = [], [], []
    deadline = time.monotonic() + TIME_BUDGET_S
    for zid, z in zones.items():
        late = time.monotonic() > deadline
        old = prev_zones.get(zid) or {}
        if old.get("rings") and (old.get("shape") == SHAPE or late):
            z["shape"] = old.get("shape")
            z["rings"] = old["rings"]
            z["lat"], z["lon"] = old.get("lat", z["lat"]), old.get("lon", z["lon"])
            z["name"] = old.get("name") or z["name"]
        elif not late:
            name, rings = zone_outline(src, zid)
            if not rings and old.get("rings"):  # NWS didn't answer: the old outline beats none
                rings, name = old["rings"], old.get("name")
            elif rings:
                z["shape"] = SHAPE
            if rings:
                z["rings"] = rings
                if not z.get("offshore"):
                    z["lat"], z["lon"] = inside_point(rings)
                if name:
                    z["name"] = name
        if z["lat"] is None or not (IS_WEST or in_box(z["lat"], z["lon"]) or zid in KEEP_ANYWAY or zid in OFFSHORE):
            if zid in SEED_IDS:
                log("WARNING:", zid, "is on our list but outside the Florida box: left out")
            continue
        try:
            if late:
                raise TimeoutError("out of time")
            z["updated"], z["periods"] = far[zid] if z.get("offshore") else zone_forecast(src, zid)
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
