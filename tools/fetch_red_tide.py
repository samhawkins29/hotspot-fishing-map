#!/usr/bin/env python3
"""Fetch recent FWC-FWRI Karenia brevis (red tide) sample results and write
data/sat/redtide_latest.json for the hot spot map.

Source: FWC-FWRI Harmful Algal Bloom monitoring, ArcGIS REST map service
  https://gis.myfwc.com/mapping/rest/services/Open_Data/Recent_Harmful_Algal_Bloom__HAB__Events_2024_present/MapServer/7
  (fields SAMPLE_DATE, LATITUDE, LONGITUDE, COUNT_ = cells per liter, NAME, LOCATION)

FWC posts samples with a lag of several days, so the tool asks for the last
--days-back days and keeps samples within --window days of the newest sample.
Each site (rounded to ~500 m) keeps only its newest result. The app treats a
newest result of >= 100,000 cells/L (FWC "medium" or higher) as a bloom and
lowers Gulf coast reef and inshore scores within ~5 nm of it.

Output (compact, ~10-20 KB):
  {"generated": ISO time, "source": ..., "window": {"from": date, "to": date},
   "bloom_cells_per_l": 100000,
   "points": [[lon, lat, cells_per_l, "YYYY-MM-DD"], ...]}

Exits 0 without writing when the service fails, so the workflow keeps going and
tools/pull_previous_sat.py can bring back the last good file from the live site.
Standard library only.
"""
import argparse, datetime as dt, json, os, sys, urllib.parse, urllib.request

LAYER = ("https://gis.myfwc.com/mapping/rest/services/Open_Data/"
         "Recent_Harmful_Algal_Bloom__HAB__Events_2024_present/MapServer/7")
BLOOM = 100_000  # cells/L: FWC "medium" abundance and up


def query(params, timeout=90):
    url = LAYER + "/query?" + urllib.parse.urlencode(params)
    req = urllib.request.Request(url, headers={"User-Agent": "hotspot-fishing-map data job"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        d = json.loads(r.read())
    if "error" in d:
        raise RuntimeError(d["error"])
    return d


def fetch(since):
    feats, offset = [], 0
    while True:
        d = query({
            "where": f"SAMPLE_DATE >= DATE '{since.isoformat()}' AND NAME = 'Karenia brevis'",
            "outFields": "SAMPLE_DATE,LATITUDE,LONGITUDE,COUNT_",
            "returnGeometry": "false", "orderByFields": "OBJECTID",
            "resultOffset": offset, "resultRecordCount": 2000, "f": "json",
        })
        got = d.get("features", [])
        feats += [f["attributes"] for f in got]
        if not d.get("exceededTransferLimit") or not got:
            return feats
        offset += len(got)


def build(attrs, window_days, now):
    rows = []
    for a in attrs:
        lon, lat, c, t = a.get("LONGITUDE"), a.get("LATITUDE"), a.get("COUNT_"), a.get("SAMPLE_DATE")
        if None in (lon, lat, c, t) or not (-88.5 <= lon <= -78.5 and 23.5 <= lat <= 31.5):
            continue
        # SAMPLE_DATE is a date stored as epoch ms; +12 h keeps it on the right calendar day
        day = dt.datetime.fromtimestamp(t / 1000 + 43200, dt.timezone.utc).date()
        rows.append((day, round(lon, 4), round(lat, 4), max(0, int(c))))
    if not rows:
        return {"generated": now.isoformat(timespec="seconds").replace("+00:00", "Z"), "source": LAYER,
                "window": None, "bloom_cells_per_l": BLOOM, "points": []}
    newest = max(r[0] for r in rows)
    start = newest - dt.timedelta(days=window_days)
    site = {}
    for day, lon, lat, c in sorted(rows):
        if day < start:
            continue
        key = (round(lon * 200), round(lat * 200))  # ~500 m sites; newest (then highest) result wins
        site[key] = (lon, lat, c, day.isoformat())
    pts = sorted(site.values(), key=lambda p: (p[3], p[0], p[1]))
    return {
        "generated": now.isoformat(timespec="seconds").replace("+00:00", "Z"),
        "source": "FWC-FWRI Harmful Algal Bloom monitoring (Karenia brevis cells/L), " + LAYER,
        "window": {"from": start.isoformat(), "to": newest.isoformat()},
        "bloom_cells_per_l": BLOOM,
        "points": [list(p) for p in pts],
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", default="data/sat")
    ap.add_argument("--days-back", type=int, default=16, help="ask for samples this many days back")
    ap.add_argument("--window", type=int, default=8, help="keep samples this many days before the newest one")
    a = ap.parse_args()
    now = dt.datetime.now(dt.timezone.utc)
    try:
        attrs = fetch((now - dt.timedelta(days=a.days_back)).date())
    except Exception as e:  # network or service error: keep whatever we had
        print("red tide fetch failed:", e)
        return 0
    out = build(attrs, a.window, now)
    if not out["points"]:  # FWC samples somewhere every week, so an empty answer is a fault, not "no red tide"
        print("red tide: no samples at all in the answer; keeping the last good file")
        return 0
    os.makedirs(a.out, exist_ok=True)
    path = os.path.join(a.out, "redtide_latest.json")
    with open(path, "w") as f:
        json.dump(out, f, separators=(",", ":"))
    n_bloom = sum(1 for p in out["points"] if p[2] >= BLOOM)
    print(f"red tide: {len(out['points'])} sites, {n_bloom} at bloom level, window {out['window']} -> {path}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
