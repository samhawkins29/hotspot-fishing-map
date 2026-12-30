#!/usr/bin/env python3
"""Where a boat may not run its gas motor in Florida Bay and the Keys, in data/motor-zones.json.

    pip install shapely
    python3 -I tools/keys_2026_12/motor_zones.py      safe to run again: the file is written whole

These are NOT closures: you may fish there. Waters nobody may enter, and Joe and Snag Bays, are in data/closed-areas.json (closed_areas.py).
Outlines: National Park Service, Everglades marine management zones (2015 plan), with its marked channels cut out, and NOAA, Florida Keys sanctuary zones.
Rules: Everglades Superintendent's Compendium 2026 (Aug 31, 2026) for the bay, the park's boater rules page for the lakes, 15 CFR 922.162 and Appendix III for the sanctuary.
"""
import json
import os

from shapely.geometry import Polygon, box, shape
from shapely.ops import unary_union

import importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
_s = importlib.util.spec_from_file_location("closed_areas", os.path.join(HERE, "closed_areas.py"))
CA = importlib.util.module_from_spec(_s)
_s.loader.exec_module(CA)

CHANNELS = CA.NPS.replace("marinemanagementzones", "marinemanagementcorridors")
PATH = os.path.join(CA.ROOT, "data", "motor-zones.json")
DAY = "2026-12-30"
PARK_MAP = f"outline from the National Park Service, Everglades marine management zones (2015 plan), downloaded {DAY}"
BOATING = "https://www.nps.gov/ever/planyourvisit/boatingrulesregs.htm"
DOVE = "The water around Dove Key's two small islands is closed: stay out."  # Appendix III; no outline of that part is published
KINDS = {
    "pole": {"label": "Pole or electric motor only",
             "text": "Everglades National Park pole/troll zone: push pole, paddle or electric trolling motor, gas motor off. Marked channels through it are open at the posted speed. You may fish here.",
             "cite": f"Everglades National Park Superintendent's Compendium 2026 (Aug 31, 2026), Florida Bay pole/troll zones, {CA.RULES}; {PARK_MAP}"},
    "pole_idle": {"label": "Pole, electric motor or idle speed",
                  "text": "Everglades National Park pole/troll/idle zone: a gas motor only at idle speed, and only where it is deep enough not to touch or stir up the bottom (generally over 2 feet). You may fish here.",
                  "cite": f"Everglades National Park Superintendent's Compendium 2026 (Aug 31, 2026), Florida Bay pole/troll/idle zones, {CA.RULES}; the 2 feet and the {PARK_MAP}"},
    "no_motor": {"label": "No gas motor",
                 "text": "Florida Keys sanctuary no-motor zone: push pole, paddle, sail or electric motor, gas motor off. You may fish here.",
                 "cite": f"15 CFR 922.162 and Appendix III to Subpart P; outline from NOAA, FKNMS Zone Boundaries (data edited 2026-04-28, downloaded {DAY})"},
    "idle": {"label": "Idle speed only",
             "text": "No faster than idle here, and no wake. You may fish here.",
             "cite": f"15 CFR 922.162 and Appendix III to Subpart P (outlines from NOAA, FKNMS Zone Boundaries, downloaded {DAY}); in the park, Everglades Superintendent's Compendium 2026 (Aug 31, 2026), {CA.RULES}; {PARK_MAP}"},
    "island": {"label": "No landing",
               "text": "Everglades National Park closes this key or shore to protect nesting birds. Don't land, don't enter its creeks or inside ponds, and don't wade within 100 feet of shore. Signs may close the water around it too, as at Duck, Sandy, Porjoe and Tern Keys.",
               "cite": f"Everglades National Park Superintendent's Compendium 2026 (Aug 31, 2026), Florida Bay keys, {CA.RULES}; {PARK_MAP}"},
    "motor_off": {"label": "Motors must come off",
                  "text": "Everglades National Park lake: take gas and electric motors off the boat before you go in. Paddle or pole only.",
                  "cite": f"Everglades National Park boater rules, motor-prohibited areas, {BOATING}; {PARK_MAP}"},
}


def main():
    z = CA.get(CA.NPS, "1=1")
    P = lambda f: f["properties"]
    geoms = lambda test: [shape(f["geometry"]).buffer(0) for f in z if test(P(f))]
    # what is closed or stricter wins where two outlines touch; the app's own closed waters come first, then the closed keys
    dark = unary_union([Polygon(a["ring"], a.get("holes")).buffer(0) for a in json.load(open(CA.PATH, encoding="utf-8"))["areas"] if a["rule"] in ("no_entry", "paddle_only")])
    keys = unary_union(geoms(lambda p: p["Zone"] == "Special Protection Zone")).intersection(box(-81.2, 24.8, -80.35, 25.25)).difference(dark.buffer(.0002))
    shut = unary_union([dark, keys] + geoms(lambda p: p["Zone"] == "Closed to Public Entry"))
    noaa = CA.get(CA.NOAA, "ZoneType_1 LIKE 'Wildlife%'")
    rule = lambda f: (P(f)["Regulation_Simplified"] or "").strip()
    IDLE_PARK = ("Jimmys Lake", "North Nest Key 300 ft buffer", "Flalmingo Housing 300 ft buffer", "Flamingo Campground", "Whitewater Bay Marina")
    zones = {
        "island": keys,  # first in the file, so it wins where simplified edges overlap
        "pole": unary_union(geoms(lambda p: p["Zone"] == "Pole/Troll Zone")),
        "pole_idle": unary_union(geoms(lambda p: p["Zone"] == "Pole/Troll/Idle Zone")),
        # the lakes in the mangroves; Nine Mile and Paurotis Ponds are fresh water and are left out
        "motor_off": unary_union(geoms(lambda p: p["Zone"] == "Backcountry Zone" and "must be removed" in (p["Management"] or "") and "Joe Bay" not in p["Management"])),
        "no_motor": unary_union([shape(f["geometry"]).buffer(0) for f in noaa if rule(f).startswith("No Motor")]),
        # only what the compendium or Appendix III names: the Marquesas turtle zone, Long Sound, Trout Cove, East Cape and Alligator Bay are on the maps but not in those rules
        "idle": unary_union(geoms(lambda p: p["Zone"].startswith("Idle") and p["Name"] in IDLE_PARK) + [shape(f["geometry"]).buffer(0) for f in noaa if rule(f) == "Idle Speed" and "Turtle" not in P(f)["Zone_Name"]]),
    }
    # the park's zones already leave its marked channels out, but a few channel lines graze a zone and Terrapin Bay West runs through one:
    # the channel wins. The line has no width in the park's data; 15 m each side is ours, just enough to show the gap.
    lanes = unary_union([shape(f["geometry"]) for f in CA.get(CHANNELS, "Zone IN ('On Plane','Idle Speed/No Wake','Slow Speed/Minimum Wake')")]).buffer(.00015)
    dove = unary_union([shape(f["geometry"]).buffer(0) for f in noaa if "Dove Key" in P(f)["Zone_Name"]])
    out, acres = [], {}
    for kind, g in zones.items():
        if kind not in ("motor_off", "island"):
            g = g.difference(shut)
        g = g.simplify(.0001).buffer(0)  # about 10 m
        if kind not in ("motor_off", "island"):
            g = g.difference(lanes).simplify(.00003).buffer(0)
        ac = lambda q: q.area * 111.2 ** 2 * .906 * 247.1
        acres[kind] = round(ac(g))
        for p in getattr(g, "geoms", [g]):
            if ac(p) < (.3 if kind == "island" else 2):
                continue
            ring = lambda r: [[round(x, 5), round(y, 5)] for x, y in r.coords]
            holes = [ring(h) for h in p.interiors if ac(shape({"type": "Polygon", "coordinates": [list(h.coords)]})) > .3]
            out.append({"kind": kind, "ring": ring(p.exterior), **({"holes": holes} if holes else {}), **({"extra": DOVE} if kind == "no_motor" and p.intersects(dove) else {})})
    d = {"about": f"Florida Bay and the Keys: water where a boat may not run its gas motor, or only at idle speed, and closed keys. Fishing is allowed except where the text says otherwise. Signs on the water win over these outlines. Built by tools/keys_2026_12/motor_zones.py, {DAY}.",
         "kinds": KINDS, "areas": out}
    with open(PATH, "w", encoding="utf-8") as f:
        json.dump(d, f, ensure_ascii=False, separators=(",", ":"))
    print(len(out), "outlines", acres, "acres;", sum(len(a["ring"]) + sum(map(len, a.get("holes", []))) for a in out), "points;", os.path.getsize(PATH) // 1024, "KB")


if __name__ == "__main__":
    main()
