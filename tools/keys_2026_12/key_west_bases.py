#!/usr/bin/env python3
"""Navy and Coast Guard waters at Key West and Boca Chica, in data/closed-areas.json.

    pip install shapely
    python3 -I tools/keys_2026_12/key_west_bases.py      safe to run again: only the areas it wrote before (ids starting navy_) are replaced

Rules read word for word on ecfr.gov, 2026-12-30: 33 CFR 334.610 (Navy) and 165.764 (Coast Guard). In every one of them stopping is banned, so
no hot spot belongs inside. Some may be passed through; the text says which way.

Outlines from NOAA's chart. NOAA draws Navy areas 3 (Trumbo Point) and 4 (Fleming Key) as one shape, but boats may pass through part of area 3 and none
of area 4, so the shape is cut in two here: the channel side is area 3 by its corner points in the rule, the Coast Guard zone, and Fleming Key Cut.
"""
import json
import os
import urllib.parse
import urllib.request

from shapely.geometry import Polygon, shape
from shapely.ops import unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, "data", "closed-areas.json")
DAY = "2026-12-30"
ENC = "https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/enc_harbour/MapServer/"
NAVY = "Navy rule: "
NO = NAVY + "no person or boat may enter or cross, day or night. "
PASS = NAVY + "no stopping, anchoring, fishing or landing. "
SHIP = "Registered boats only, minimum wake, lights on at night. "
# id, name, rule number, tag on the map, words
AREAS = [
    ("truman_south", "Truman Annex south shore, Key West", "334.610", None, NO),
    ("truman_harbor", "Truman Annex harbor, Key West", "334.610", "no stopping",
     PASS + "You may pass only between the Truman Annex mole and the ship channel. " + SHIP),
    ("fleming_key", "Fleming Key, Key West", "334.610", None, NO + "Fleming Key Cut, south of the key, is the way past."),
    ("trumbo_point", "Trumbo Point and Fleming Key Cut, Key West", "334.610 and 165.764", "no stopping",
     "Navy and Coast Guard rules: no stopping, anchoring, loitering, fishing or landing. You may pass only through Fleming Key Cut and the Key West Bight channel. " + SHIP),
    ("boca_chica", "Boca Chica Key southwest shore", "334.610", "no stopping",
     PASS + "You may pass only through the dredged Boca Chica channel. " + SHIP),
    ("boca_chica_danger", "Boca Chica airfield danger zone", "334.610", None, NO),
]
# Navy area 3, corner points in the rule. They are on the 1927 map datum, like areas 1 and 2, whose corners sit 49 ft west and 168 ft south of NOAA's outlines; moved by that much
AREA3 = [(33, 47.6, 47, 55.6), (33, 48, 48, .9), (33, 45.8, 48, .9), (33, 47, 48, 12), (34, 6.2, 48, 10), (34, 3.3, 47, 55)]
EAST, NORTH = .000148, .000462

def main():
    def chart(layer, test, south=24.5):
        q = urllib.parse.urlencode({"geometry": "-81.83,24.53,-81.66,24.63", "geometryType": "esriGeometryEnvelope", "inSR": 4326, "outSR": 4326, "outFields": "*", "f": "geojson"})
        with urllib.request.urlopen(f"{ENC}{layer}/query?{q}", timeout=60) as r:
            hit = [shape(f["geometry"]).buffer(0) for f in json.load(r)["features"] if f["geometry"] and "olygon" in f["geometry"]["type"] and shape(f["geometry"]).bounds[1] > south and test(f["properties"])]
        assert hit, f"layer {layer}: gone from NOAA's chart"
        return unary_union(hit).buffer(.00002).buffer(-.00002)

    named = lambda s: lambda p: s in (p["OBJNAM"] or "")
    ruled = lambda s: lambda p: s in (p["INFORM"] or "")
    both = chart(197, named("Naval Restricted Area #4"))
    area3 = Polygon([(-(81 + b / 60 + c / 3600) + EAST, 24 + a / 60 + s / 3600 + NORTH) for a, s, b, c in AREA3])
    guard = chart(197, ruled("165.764"))
    trumbo = unary_union([guard, both.intersection(unary_union([area3, chart(237, named("Fleming Key Cut"))]))])
    # what is left along the Trumbo Point shore, south of the Cut, is channel side too
    rest = both.difference(trumbo)
    trumbo = unary_union([trumbo, *(p for p in getattr(rest, "geoms", [rest]) if p.bounds[3] < 24.5675)]).buffer(.00002).buffer(-.00002)
    shapes = {"truman_south": chart(197, named("Naval Restricted Area #1")), "truman_harbor": chart(197, named("Naval Restricted Area #2")), "fleming_key": both.difference(trumbo),
              "trumbo_point": trumbo, "boca_chica": chart(197, named("(Area #5)")), "boca_chica_danger": chart(162, ruled("334.610"), 24.58)}
    out = []
    for i, name, sect, tag, text in AREAS:
        geom, src = shapes[i].buffer(-.00001).buffer(.00001), f"outline from NOAA chart data, downloaded {DAY}"
        geom = geom.simplify(.00008).buffer(0)
        parts = [p for p in getattr(geom, "geoms", [geom]) if p.area > 1e-8]
        line = lambda c: [[round(x, 5), round(y, 5)] for x, y in c.coords]
        for n, p in enumerate(parts):
            holes = [line(h) for h in p.interiors if h.length > .005]
            out.append({"id": f"navy_{i}" + (f"_{n + 1}" if len(parts) > 1 else ""), "name": name, "rule": "no_stopping" if tag else "no_entry", "months": None, "until": None, "ring": line(p.exterior),
                        **({"holes": holes} if holes else {}), **({"tag": tag} if tag else {}), "text": text, "cite": f"33 CFR {sect}, read on ecfr.gov {DAY}; {src}",
                        "source": ENC + ("162" if i == "boca_chica_danger" else "197")})
    raw = open(PATH, encoding="utf-8").read()
    d = json.loads(raw)
    d["rules"]["no_stopping"] = {"label": "fishing and stopping (pass through only)"}
    d["areas"] = [a for a in d["areas"] if not a["id"].startswith("navy_")] + out
    with open(PATH, "w", encoding="utf-8") as f:
        f.write(json.dumps(d, ensure_ascii=False, **({"indent": 1} if raw[1] == "\n" else {})) + ("\n" if raw.endswith("\n") else ""))
    print(len(out), "outlines written", [(a["id"], len(a["ring"])) for a in out])


if __name__ == "__main__":
    main()
