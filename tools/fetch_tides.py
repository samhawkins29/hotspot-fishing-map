#!/usr/bin/env python3
"""High and low tide predictions for Florida and Alabama tide stations, or with AREA=west Mississippi to Texas (NOAA CO-OPS), ~15 days ahead.

Runs in GitHub Actions (see .github/workflows/pages.yml). Writes data/sat/tides_latest.json:

  {"generated": "2026-12-19T14:20:00Z", "source": "NOAA CO-OPS tide predictions (MLLW)",
   "base": 29436000,                       # unix minutes (UTC) the event offsets count from
   "stations": [{"id": "8720218", "name": "Mayport (Bar Pilots Dock)", "lat": 30.398, "lon": -81.428,
                 "e": [[42, 4.6, 1], [418, -0.3, 0], ...]}, ...]}
                 #     minutes after base, height ft above MLLW, 1 = high / 0 = low

The tide-prediction station list comes from the CO-OPS metadata API, filtered to Florida and
thinned to about 80 stations spread along the whole coast (harmonic stations first, plus a
few must-have places). Predictions start a day back so the app always knows the last turn.
Only standard-library Python.

Usage: python tools/fetch_tides.py --out data/sat [--site https://.../]  (reuses a fresh copy)
       python tools/fetch_tides.py --out /tmp/x --from-dir dev/tides     (testing, local files)
"""
import argparse, datetime as dt, json, math, os, sys, time, urllib.parse, urllib.request

META = "https://api.tidesandcurrents.noaa.gov/mdapi/prod/webapi/stations.json?type=tidepredictions"
DATA = "https://api.tidesandcurrents.noaa.gov/api/prod/datagetter"
UA = {"User-Agent": "hotspot-fishing-map data job (github actions)"}
DAYS_BACK, DAYS_AHEAD = 1, 15
MAX_STATIONS = 80
REUSE_HOURS = 20   # the predictions don't change: refetch about once a day

# Places that must get a station when one is listed (matched against the station name).
MUST = ["Mayport", "Fernandina", "Dames Point", "Jacksonville", "St. Augustine", "Ponce", "Canaveral",
        "Sebastian", "Fort Pierce", "Jupiter", "Lake Worth", "Port Everglades", "Miami", "Haulover",
        "Key Largo", "Long Key", "Vaca Key", "Key West", "Naples", "Fort Myers", "Boca Grande",
        "St. Petersburg", "Clearwater", "Cedar Key", "Apalachicola", "Panama City", "Pensacola",
        "Destin", "Palatka", "Tampa", "Port Manatee", "Venice", "Marco"]


IS_WEST = os.environ.get("AREA") == "west"   # Mississippi to Texas, into a file of its own (docs/WEST.md)
MUST_WEST = ["Biloxi", "Gulfport", "Pascagoula", "Bay Waveland", "Shell Beach", "Pilots Station", "Southwest Pass", "Grand Isle",
             "Port Fourchon", "Cocodrie", "Eugene Island", "Freshwater Canal", "Calcasieu", "Sabine", "Galveston", "San Luis",
             "Freeport", "Port O'Connor", "Port Aransas", "Corpus Christi", "Port Mansfield", "Port Isabel", "South Padre"]


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def http_json(url, timeout=60, tries=3):
    last = None
    for k in range(tries):
        try:
            req = urllib.request.Request(url, headers=UA)
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:
            last = e
            time.sleep(2 * (k + 1))
    raise last


def km(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[0], a[1], b[0], b[1]))
    h = math.sin((la2 - la1) / 2) ** 2 + math.cos(la1) * math.cos(la2) * math.sin((lo2 - lo1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(min(1, h)))


def florida_stations(meta, states=("FL",)):
    out = []
    for s in meta.get("stations", []):
        if (s.get("state") or "").upper() not in states:
            continue
        try:
            lat, lon = float(s["lat"]), float(s["lng"])
        except (KeyError, TypeError, ValueError):
            continue
        out.append({"id": str(s["id"]), "name": (s.get("name") or str(s["id"])).strip(), "lat": lat, "lon": lon,
                    "harmonic": (s.get("type") or "").upper() == "R"})
    return out


def pick_stations(stations, n=MAX_STATIONS):
    """Must-have places first, then fill the coast so no two picks sit too close together."""
    chosen, ids = [], set()

    def take(s):
        if s["id"] not in ids:
            chosen.append(s)
            ids.add(s["id"])

    for key in MUST_WEST if IS_WEST else MUST:
        hits = [s for s in stations if key.lower() in s["name"].lower()]
        hits.sort(key=lambda s: (not s["harmonic"], len(s["name"])))
        if hits:
            take(hits[0])
    rest = sorted(stations, key=lambda s: (not s["harmonic"], s["id"]))
    # shrink the spacing until we reach n (or run out)
    for spacing in (40, 30, 22, 16, 12, 8, 5):
        for s in rest:
            if len(chosen) >= n:
                break
            if s["id"] in ids:
                continue
            if all(km((s["lat"], s["lon"]), (c["lat"], c["lon"])) >= spacing for c in chosen):
                take(s)
        if len(chosen) >= n:
            break
    return chosen[:n]


def parse_predictions(js, base_min):
    """CO-OPS hilo JSON -> [[minutes after base, ft, 1 high / 0 low], ...] sorted by time."""
    ev = []
    for p in js.get("predictions", []) or []:
        try:
            t = dt.datetime.strptime(p["t"], "%Y-%m-%d %H:%M").replace(tzinfo=dt.timezone.utc)
            v = float(p["v"])
        except (KeyError, TypeError, ValueError):
            continue
        typ = (p.get("type") or "").upper()
        if typ not in ("H", "L", "HH", "LL"):
            continue
        ev.append([int(t.timestamp() // 60) - base_min, round(v, 1), 1 if typ.startswith("H") else 0])
    ev.sort()
    return ev


def reuse(site, out):
    """Keep yesterday's file from the live site if it is fresh enough (predictions don't change)."""
    try:
        url = site.rstrip("/") + ("/data/sat/w/" if IS_WEST else "/data/sat/") + "tides_latest.json"
        with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
            raw = r.read()
        js = json.loads(raw)
        gen = dt.datetime.fromisoformat(js["generated"].replace("Z", "+00:00"))
        age_h = (dt.datetime.now(dt.timezone.utc) - gen).total_seconds() / 3600
        if age_h <= REUSE_HOURS and len(js.get("stations", [])) >= 10:
            os.makedirs(out, exist_ok=True)
            open(os.path.join(out, "tides_latest.json"), "wb").write(raw)
            log(f"reused the live tides file ({age_h:.1f} h old)")
            return True
        log(f"live tides file is {age_h:.1f} h old: refetching")
    except Exception as e:
        log("no live tides file to reuse:", e)
    return False


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/sat")
    ap.add_argument("--site", help="live site URL: reuse its tides file if it is less than a day old")
    ap.add_argument("--from-dir", help="testing: stations.json and ID.json files from this folder")
    ap.add_argument("--now", help="ISO time to treat as now (testing)")
    ap.add_argument("--max", type=int, default=MAX_STATIONS)
    ap.add_argument("--min-stations", type=int, default=5, help="write nothing if fewer stations worked")
    a = ap.parse_args()
    if a.site and not a.from_dir and reuse(a.site, a.out):
        return
    now = dt.datetime.fromisoformat(a.now.replace("Z", "+00:00")) if a.now else dt.datetime.now(dt.timezone.utc)
    start = (now - dt.timedelta(days=DAYS_BACK)).replace(hour=0, minute=0, second=0, microsecond=0)
    base_min = int(start.timestamp() // 60)

    if a.from_dir:
        meta = json.load(open(os.path.join(a.from_dir, "stations.json")))
    else:
        meta = http_json(META)
    fl = florida_stations(meta, ("MS", "LA", "TX") if IS_WEST else ("FL",))
    picked = pick_stations(fl, a.max)
    if not IS_WEST:  # Alabama's coast lies in Florida's half of the map
        picked += pick_stations(florida_stations(meta, ("AL",)), 6)
    log(f"{len(fl)} tide-prediction stations, using {len(picked)}")

    out = []
    for s in picked:
        try:
            if a.from_dir:
                p = os.path.join(a.from_dir, s["id"] + ".json")
                if not os.path.exists(p):
                    continue
                js = json.load(open(p))
            else:
                q = {"product": "predictions", "interval": "hilo", "datum": "MLLW", "time_zone": "gmt",
                     "units": "english", "format": "json", "application": "hotspot_fishing_map",
                     "station": s["id"], "begin_date": start.strftime("%Y%m%d"),
                     "range": str((DAYS_BACK + DAYS_AHEAD) * 24)}
                js = http_json(DATA + "?" + urllib.parse.urlencode(q))
                time.sleep(0.25)
        except Exception as e:
            log("skip", s["id"], s["name"], e)
            continue
        if js.get("error"):
            log("skip", s["id"], s["name"], js["error"])
            continue
        ev = parse_predictions(js, base_min)
        if len(ev) < 4:
            continue
        out.append({"id": s["id"], "name": s["name"], "lat": round(s["lat"], 4), "lon": round(s["lon"], 4), "e": ev})
    log(f"{len(out)} stations with predictions")
    if len(out) < a.min_stations:
        log("too few stations; keeping the previous file")
        sys.exit(1)
    os.makedirs(a.out, exist_ok=True)
    dest = os.path.join(a.out, "tides_latest.json")
    with open(dest + ".tmp", "w") as f:
        json.dump({"generated": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "source": "NOAA CO-OPS tide predictions (MLLW)",
                   "base": base_min, "stations": out}, f, separators=(",", ":"))
    os.replace(dest + ".tmp", dest)
    log("wrote", dest, os.path.getsize(dest), "bytes")


if __name__ == "__main__":
    main()
