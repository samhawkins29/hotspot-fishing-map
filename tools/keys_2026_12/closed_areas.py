#!/usr/bin/env python3
"""Waters around the Keys that nobody may enter, and the January 2027 anchoring ban, in data/closed-areas.json.

    pip install shapely
    python3 -I tools/keys_2026_12/closed_areas.py      safe to run again: areas it wrote before are replaced

Outlines: National Park Service, Everglades marine management zones (2015 plan), and NOAA, Florida Keys sanctuary zones.
Which of them are closed today: Everglades Superintendent's Compendium 2026 (Aug 31, 2026) and the regulation field in NOAA's own layer.
Zones where a boat may go slowly or on a push pole are NOT closures and are left out.
"""
import json
import os
import urllib.parse
import urllib.request

from shapely.geometry import shape
from shapely.ops import unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, "data", "closed-areas.json")
DAY = "2026-12-29"
NPS = "https://services1.arcgis.com/fBc8EJBxQRMcHlei/ArcGIS/rest/services/EVER_MAR_marinemanagementzones/FeatureServer/0"
NOAA = "https://services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/FKNMS_Zone_Boundaries_With_Attributes_04282026/FeatureServer/1"
RULES = "https://www.nps.gov/ever/learn/management/compendium.htm"
PARK = f"Everglades National Park Superintendent's Compendium 2026 (Aug 31, 2026), {RULES}; outline from the National Park Service, Everglades marine management zones (2015 plan), downloaded {DAY}, simplified to about 20 m"
NO_ENTRY = "Everglades National Park: closed to everyone, all year. Do not take a boat in, even to pass through. Signs on the water win over this outline."
PADDLE = "Everglades National Park: no motors here, not even tilted up. Paddle or pole only, and let every fish go. Shown as closed because the app plans trips for motor boats."
FROM = "from January 19, 2027"
# sanctuary zones where no anchor may go down from that day, and the ones NOAA leaves out of it (floridakeys.noaa.gov/regs/faqs.html and /zones/spas/, read 2026-12-29)
BAN = ("carysfort_reef", "the_elbow", "key_largo_dry_rocks_grecian_rocks", "molasses_reef", "conch_reef_sanctuary", "davis_reef", "alligator_reef", "coffins_patch", "sombrero_key", "looe_key_sanctuary",
       "horseshoe_reef", "pickles_reef_east")
OLD = "Use the mooring buoys; anchoring rules are tightening in 2027."
NEW = f"Use the mooring buoys. {FROM[0].upper() + FROM[1:]} you may not anchor here: if no buoy is free, go somewhere else."
KEPT = "Use the mooring buoys, and never anchor on coral."
# land above the high water mark, or part of the zone open: not a closure we can draw
SKIP = ("Woman Key", "Boca Grande Key", "Dove Key")
MONTHS = {"Pelican Shoal": [4, 5, 6, 7, 8], "Crocodile Lake": [3, 4, 5, 6, 7, 8, 9]}


def get(url, where):
    q = urllib.parse.urlencode({"where": where, "outFields": "*", "f": "geojson", "outSR": 4326})
    with urllib.request.urlopen(f"{url}/query?{q}", timeout=60) as r:
        return json.load(r)["features"]


def rings(g, tol):
    g = g.simplify(tol).buffer(0)
    for p in getattr(g, "geoms", [g]):
        yield [[round(x, 5), round(y, 5)] for x, y in p.exterior.coords], [[[round(x, 5), round(y, 5)] for x, y in h.coords] for h in p.interiors if h.length > .01]


def main():
    d = json.load(open(PATH, encoding="utf-8"))
    out = []

    def add(i, name, text, geom, cite, source, months=None, tol=.0002, tag=None):
        parts = list(rings(geom, tol))
        for n, (ring, holes) in enumerate(parts):
            out.append({"id": i + (f"_{n + 1}" if len(parts) > 1 else ""), "name": name, "rule": "paddle_only" if tag else "no_entry", "months": months, "until": None, "ring": ring,
                        **({"holes": holes} if holes else {}), **({"tag": tag} if tag else {}), "text": text, "cite": cite, "source": source})

    z = get(NPS, "1=1")
    pick = lambda name, zone=None: [shape(f["geometry"]).buffer(0) for f in z if (f["properties"]["Name"] or "").strip() == name and zone in (None, f["properties"]["Zone"])]
    add("ever_little_madeira_bay", "Little Madeira Bay", NO_ENTRY, unary_union(pick("Little Madeira Bay", "Closed to Public Entry")), PARK, NPS)
    add("ever_cuthbert_lake", "Cuthbert Lake", NO_ENTRY, unary_union(pick("Cuthbert Lake", "Closed to Public Entry")), PARK, NPS)
    # ponds and creeks a few yards apart are joined, and pieces under about 3 acres are left out
    croc = unary_union(pick("Crocodile Sanctuary")).buffer(.0008).buffer(-.0008)
    croc = unary_union([g for g in croc.geoms if g.area * 111.2 ** 2 * .905 * 247.1 > 3])
    add("ever_crocodile_sanctuary", "Crocodile Sanctuary", NO_ENTRY, croc, PARK, NPS)
    add("ever_joe_bay", "Joe Bay", PADDLE, unary_union(pick("Joe Bay", "Backcountry Zone")), PARK, NPS, tag="paddle only")
    add("ever_snag_bay", "Snag Bay", PADDLE, unary_union(pick("Snag Bay", "Backcountry Zone")), PARK, NPS, tag="paddle only")

    for f in get(NOAA, "ZoneType_1 LIKE 'Wildlife%'"):
        p = f["properties"]
        name = p["Zone_Name"].split(" Wildlife")[0].strip()
        if (p["Regulation_Simplified"] or "").strip() not in ("No Access", "Closed") or name in SKIP:
            continue
        months = MONTHS.get(name)
        when = {"Pelican Shoal": "from April 1 through August 31", "Crocodile Lake": "from March 1 to October 1"}.get(name, "all year")
        add("fknms_wma_" + name.lower().replace(" ", "_"), name + " wildlife area", f"Florida Keys National Marine Sanctuary wildlife area: no boats and no people inside, {when}, to leave birds and turtles alone.",
            shape(f["geometry"]).buffer(0), f"15 CFR 922 Subpart P; outline from NOAA, FKNMS Zone Boundaries (data edited 2026-04-28, downloaded {DAY})", f"{NOAA} (OBJECTID {p['OBJECTID']}, {p['ZoneType_1']})", months, .0001)

    d["rules"]["no_entry"] = {"label": "everyone (no entry)"}
    d["rules"]["paddle_only"] = {"label": "motor boats (paddle only, release every fish)"}
    ours = lambda a: a["id"].startswith(("ever_", "fknms_wma_"))
    d["areas"] = [a for a in d["areas"] if not ours(a)] + out
    changed = 0
    for a in d["areas"]:
        if OLD in a["text"]:
            a["text"] = a["text"].replace(OLD, NEW if any(a["id"].startswith("fknms_" + b) for b in BAN) else KEPT)
            changed += 1
    d["about"] = d["about"].replace(
        "Wildlife Management Areas (bird and turtle islands) are not included.",
        "The sanctuary's wildlife areas are included only where nobody may enter; idle-speed and no-motor ones are not. Everglades National Park waters closed to everyone (Little Madeira Bay, Cuthbert Lake, the crocodile "
        f"sanctuary) and the two paddle-only bays use the park's own outlines, read {DAY}. The sanctuary's 2025 rules count in federal water; in state water the older sanctuary rules still count.")
    end = "\n" if open(PATH, encoding="utf-8").read().endswith("\n") else ""
    raw = open(PATH, encoding="utf-8").read()
    kw = {"indent": 1} if raw[1] == "\n" else {}
    with open(PATH, "w", encoding="utf-8") as f:
        f.write(json.dumps(d, ensure_ascii=False, **kw) + end)
    print(len(out), "outlines,", changed, "anchoring lines;", sum(len(a["ring"]) for a in out), "points;", sorted({a["name"] for a in out}))


if __name__ == "__main__":
    main()
