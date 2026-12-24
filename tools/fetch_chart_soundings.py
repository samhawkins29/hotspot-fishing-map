#!/usr/bin/env python3
"""Download NOAA ENC chart soundings for the app's Florida box.

Source: NOAA ENC Direct to GIS (gis.charttools.noaa.gov/arcgis/rest/services/encdirect),
Sounding_point layers of the General and Coastal usage bands. Z is meters below chart datum (MLLW).
Output: JSON {"source", "points": [[lon, lat, depth_ft], ...]} used by build_bathy.py --soundings.
"""
import json, sys, time, argparse, urllib.request, urllib.parse

BASE = "https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/{svc}/MapServer"
BANDS = ["enc_general", "enc_coastal"]
M_TO_FT = 3.28084

p = argparse.ArgumentParser()
p.add_argument("--bbox", default="-88.5,23.5,-78.5,31.5")
p.add_argument("--out", default="soundings.json")
p.add_argument("--bands", nargs="+", default=BANDS, help="chart scales to read, e.g. enc_approach")
a = p.parse_args()

def get(url, tries=4, data=None):
    for i in range(tries):
        try:
            body = urllib.parse.urlencode(data).encode() if data else None
            with urllib.request.urlopen(url, data=body, timeout=120) as r:
                return json.load(r)
        except Exception as e:  # network hiccup: back off and retry
            if i == tries - 1: raise
            time.sleep(2 ** i)

pts, seen = [], set()
for svc in a.bands:
    layers = get(BASE.format(svc=svc) + "/layers?f=json")["layers"]
    lid = next(l["id"] for l in layers if l["name"].endswith("Sounding_point"))
    q = BASE.format(svc=svc) + f"/{lid}/query?"
    common = {"geometry": a.bbox, "geometryType": "esriGeometryEnvelope", "inSR": "4326", "f": "json"}
    ids = get(q + urllib.parse.urlencode({**common, "where": "1=1", "returnIdsOnly": "true"}))["objectIds"] or []
    ids.sort()
    for i in range(0, len(ids), 1000):
        chunk = ids[i:i + 1000]
        # POST: a GET with 1000 ids is too long for the server
        d = get(q, data={"objectIds": ",".join(map(str, chunk)), "outFields": "Z", "outSR": "4326",
                         "returnGeometry": "true", "f": "json"})
        for f in d.get("features", []):
            g, z = f.get("geometry") or {}, f["attributes"].get("Z")
            if z is None or "x" not in g: continue
            key = (round(g["x"], 5), round(g["y"], 5))
            if key in seen: continue
            seen.add(key)
            pts.append([key[0], key[1], round(z * M_TO_FT, 1)])
        print(svc, i + len(chunk), "/", len(ids), file=sys.stderr)

json.dump({"source": f"NOAA ENC soundings ({', '.join(a.bands)}), feet below MLLW", "points": pts},
          open(a.out, "w"), separators=(",", ":"))
print(len(pts), "soundings ->", a.out)
