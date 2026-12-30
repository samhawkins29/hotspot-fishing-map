#!/usr/bin/env python3
"""Latest wind and wave reading from NOAA NDBC buoys and C-MAN stations around Florida.

Runs in GitHub Actions (see .github/workflows/pages.yml). Writes data/sat/wind_latest.json:

  {"generated": "2026-12-19T14:20:00Z", "source": "NOAA NDBC realtime2",
   "stations": [{"id": "41008", "name": "Grays Reef", "lat": 31.40, "lon": -80.87,
                 "t": "2026-12-19T13:50:00Z", "wdir": 40, "wspd_kt": 14.6, "gst_kt": 18.5,
                 "t_wave": "2026-12-19T13:40:00Z", "wvht_ft": 3.9}, ...]}

Wind fields are left out when a station has no recent wind (wave-only CDIP buoys), and
wave fields when it has no recent waves (C-MAN land stations). Only standard-library Python.

Florida's stations are listed below. Alabama's, and with AREA=west those from Mississippi to Texas, are every station NDBC
lists there as reporting weather (docs/WEST.md): a buoy that is pulled out or added needs no change here.

Usage: python tools/fetch_wind.py --out data/sat
       python tools/fetch_wind.py --out /tmp/x --from-dir dev/ndbc   (parse local STATION.txt files)
"""
import argparse, datetime as dt, json, os, re, sys, time, urllib.request

REALTIME = "https://www.ndbc.noaa.gov/data/realtime2/{}.txt"
ACTIVE = "https://www.ndbc.noaa.gov/activestations.xml"
UA = {"User-Agent": "hotspot-fishing-map data job (github actions)"}
MS_TO_KT = 1.943844
M_TO_FT = 3.280840
MAX_AGE_H = 12   # rows older than this are not kept at all (the app hides > 6 h anyway)

# Short names and positions (activestations.xml updates the position when it loads).
# Stations marked "?" may be out of service; a missing file is just skipped.
# Dropped Dec 21 2026 after 404 on every run: FWYF1, MLRF1, PLSF1, 42097, NPSF1, 42003, SHPF1.
STATIONS = [
    # Atlantic, north to south
    ("41008", "Grays Reef", 31.400, -80.868),
    ("41112", "Offshore Fernandina Beach", 30.709, -81.292),   # CDIP, waves only
    ("FRDF1", "Fernandina Beach", 30.671, -81.465),            # NOS, wind only
    ("MYPF1", "Mayport", 30.396, -81.430),                     # ? NOS wind
    ("41117", "St. Augustine", 29.999, -81.079),               # CDIP, waves only
    ("SAUF1", "St. Augustine Beach", 29.857, -81.265),          # C-MAN, wind only
    ("41009", "Canaveral 20 NM East", 28.508, -80.185),
    ("41113", "Cape Canaveral Nearshore", 28.400, -80.534),    # CDIP, waves only
    ("TRDF1", "Trident Pier, Port Canaveral", 28.416, -80.593), # NOS, wind only
    ("41010", "Canaveral East", 28.878, -78.485),
    ("41114", "Fort Pierce", 27.552, -80.216),                 # CDIP, waves only
    ("LKWF1", "Lake Worth", 26.612, -80.034),                  # C-MAN, wind only
    ("41122", "Hollywood Beach", 26.001, -80.096),             # CDIP, waves + water temp
    ("VAKF1", "Virginia Key", 25.731, -80.162),                # NOS, wind only
    # Keys
    ("LONF1", "Long Key", 24.843, -80.862),                    # ? C-MAN
    ("SMKF1", "Sombrero Key", 24.628, -81.111),                # ? C-MAN, damaged in Irma (2017)
    ("KYWF1", "Key West", 24.556, -81.808),                    # NOS, wind only
    ("SANF1", "Sand Key", 24.456, -81.877),                    # ? C-MAN
    ("42095", "Satan Shoal", 24.407, -81.967),                 # CDIP, waves only
    # Gulf, south to north
    ("42023", "C13 West Florida South", 26.010, -83.086),      # USF COMPS
    ("42013", "C10 West Florida Central", 27.173, -82.924),    # USF COMPS
    ("42022", "C12 West Florida Central", 27.505, -83.741),    # USF COMPS
    ("42099", "Offshore St. Petersburg", 27.349, -84.275),     # CDIP, waves only
    ("42098", "Egmont Channel Entrance", 27.590, -82.931),     # CDIP, waves + water temp
    ("VENF1", "Venice", 27.072, -82.453),                      # C-MAN, wind only
    ("CWBF1", "Clearwater Beach", 27.978, -82.832),            # NOS, wind only
    ("42036", "West Tampa", 28.501, -84.508),
    ("CDRF1", "Cedar Key", 29.136, -83.029),                   # NOS, wind only
    ("KTNF1", "Keaton Beach", 29.819, -83.594),                # ? C-MAN
    ("APCF1", "Apalachicola", 29.724, -84.981),                # NOS, wind only
    ("42039", "Pensacola", 28.788, -86.008),
    ("PACF1", "Panama City Beach", 30.152, -85.667),           # NOS, wind only
    ("PCLF1", "Pensacola", 30.404, -87.211),                   # NOS, wind only
    ("42012", "Orange Beach", 30.065, -87.555),
]


IS_WEST = os.environ.get("AREA") == "west"
BOX = (-98.5, 25.5, -88.5, 31.0) if IS_WEST else (-88.5, 28.5, -87.6, 31.0)  # west, south, east, north: Mississippi to Texas, or Alabama
MAX_FOUND = 90                                                                 # about 1 minute


def log(*a):
    print(time.strftime("%H:%M:%S"), *a, flush=True)


def http_get(url, timeout=60):
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def num(v):
    if v in (None, "", "MM") or re.fullmatch(r"9{2,}(\.0+)?", v or ""):
        return None
    try:
        return float(v)
    except ValueError:
        return None


def iso(t):
    return t.strftime("%Y-%m-%dT%H:%M:%SZ")


def parse_realtime(text, now=None, max_age_h=MAX_AGE_H):
    """Parse an NDBC realtime2 standard meteorological file (newest row first).

    Returns {"t", "wdir", "wspd_kt", "gst_kt", "t_wave", "wvht_ft", "t_wtmp", "wtmp_f"} with the
    newest valid wind row, wave row and water temperature row (any part may be missing), or None.
    """
    now = now or dt.datetime.now(dt.timezone.utc)
    lines = [ln for ln in text.splitlines() if ln.strip()]
    head = next((ln for ln in lines if ln.startswith("#")), None)
    if not head:
        return None
    cols = head.lstrip("#").split()
    idx = {c: i for i, c in enumerate(cols)}
    if not all(k in idx for k in ("YY", "MM", "DD", "hh")):
        return None
    out = {}
    for ln in lines:
        if ln.startswith("#"):
            continue
        f = ln.split()
        if len(f) < len(cols):
            continue
        try:
            t = dt.datetime(int(f[idx["YY"]]), int(f[idx["MM"]]), int(f[idx["DD"]]), int(f[idx["hh"]]),
                            int(f[idx["mm"]]) if "mm" in idx else 0, tzinfo=dt.timezone.utc)
        except ValueError:
            continue
        age_h = (now - t).total_seconds() / 3600
        if age_h > max_age_h:
            break  # rows run newest to oldest
        if age_h < -1:
            continue  # clock error
        g = lambda k: num(f[idx[k]]) if k in idx else None
        if "t" not in out:
            wspd, wdir = g("WSPD"), g("WDIR")
            if wspd is not None and 0 <= wspd < 80:
                out["t"] = iso(t)
                out["wspd_kt"] = round(wspd * MS_TO_KT, 1)
                if wdir is not None and 0 <= wdir <= 360:
                    out["wdir"] = int(round(wdir)) % 360
                gst = g("GST")
                if gst is not None and 0 <= gst < 100:
                    out["gst_kt"] = round(gst * MS_TO_KT, 1)
        if "t_wave" not in out:
            wvht = g("WVHT")
            if wvht is not None and 0 <= wvht < 30:
                out["t_wave"] = iso(t)
                out["wvht_ft"] = round(wvht * M_TO_FT, 1)
        if "t_wtmp" not in out:
            wt = g("WTMP")
            if wt is not None and -2 < wt < 40:
                out["t_wtmp"] = iso(t)
                out["wtmp_f"] = round(wt * 9 / 5 + 32, 1)
        if "t" in out and "t_wave" in out and "t_wtmp" in out:
            break
    return out or None


def active_positions():
    """{id: (name, lat, lon)} from NDBC activestations.xml, or {} if it can't be read."""
    try:
        xml = http_get(ACTIVE).decode("utf-8", "replace")
    except Exception as e:
        log("activestations.xml unavailable:", e)
        return {}
    out = {}
    for m in re.finditer(r"<station\s([^>]*)/?>", xml):
        a = dict(re.findall(r'(\w+)="([^"]*)"', m.group(1)))
        try:
            out[a["id"].upper()] = (a.get("name", ""), float(a["lat"]), float(a["lon"]), a.get("met") == "y")
        except (KeyError, ValueError):
            pass
    return out


def found(pos, listed=()):
    """Stations in BOX that report weather, in the shape of STATIONS. 'Grand Isle, LA - 8761724' -> 'Grand Isle, LA'."""
    w, s, e, n = BOX
    out = []
    for sid, (name, lat, lon, met) in sorted(pos.items()):
        if met and sid not in listed and w <= lon < e and s <= lat < n:
            short = re.split(r"\s+-\s+|\s*\(", name)[0].strip()
            if re.sub(r", [A-Z]{2}$", "", short).isupper():
                short = re.sub(r"^[^,]+", lambda m: m[0].title(), short)
            out.append((sid, short or sid, lat, lon))
    if len(out) > MAX_FOUND:
        log(f"{len(out)} stations in the box: only the first {MAX_FOUND} are read")
    return out[:MAX_FOUND]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/sat")
    ap.add_argument("--from-dir", help="read STATION.txt files from this folder instead of NDBC (testing)")
    ap.add_argument("--now", help="ISO time to treat as now (testing)")
    a = ap.parse_args()
    now = dt.datetime.fromisoformat(a.now.replace("Z", "+00:00")) if a.now else dt.datetime.now(dt.timezone.utc)
    pos = {} if a.from_dir else active_positions()
    wanted = ([] if IS_WEST else STATIONS) + found(pos, {x[0] for x in STATIONS})
    stations = []
    for sid, name, lat, lon in wanted:
        try:
            if a.from_dir:
                p = os.path.join(a.from_dir, sid + ".txt")
                if not os.path.exists(p):
                    continue
                text = open(p, encoding="utf-8", errors="replace").read()
            else:
                text = http_get(REALTIME.format(sid)).decode("utf-8", "replace")
        except Exception as e:
            log("skip", sid, e)
            continue
        r = parse_realtime(text, now)
        if not r:
            log("no recent data", sid)
            continue
        if sid in pos and abs(pos[sid][1] - lat) < 0.5 and abs(pos[sid][2] - lon) < 0.5:
            lat, lon = pos[sid][1], pos[sid][2]  # current position (buoys get moved a little); keep our short name
        stations.append({"id": sid, "name": name, "lat": round(lat, 3), "lon": round(lon, 3), **r})
        if not a.from_dir:
            time.sleep(0.3)
    log(f"{len(stations)} of {len(wanted)} stations have a recent reading")
    if not stations:
        log("nothing to write; keeping the previous file")
        sys.exit(1)
    os.makedirs(a.out, exist_ok=True)
    dest = os.path.join(a.out, "wind_latest.json")
    tmp = dest + ".tmp"
    with open(tmp, "w") as f:
        json.dump({"generated": iso(now), "source": "NOAA NDBC realtime2", "stations": stations}, f, separators=(",", ":"))
    os.replace(tmp, dest)
    log("wrote", dest)


if __name__ == "__main__":
    main()
