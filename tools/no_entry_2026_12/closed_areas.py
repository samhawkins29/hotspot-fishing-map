#!/usr/bin/env python3
"""State waters boats may not enter, outside the Keys, in data/closed-areas.json.

    pip install shapely
    python3 -I tools/no_entry_2026_12/closed_areas.py      safe to run again: only the areas it wrote before (ids starting fwc_ and fed_) are replaced

Outlines and dates: Florida Fish and Wildlife (FWC), State Manatee Protection Zones and Critical Wildlife Areas; bases, ports and power plants from NOAA's chart data (restricted areas), closed by the
Code of Federal Regulations. See README.md for what is left out and why.
"""
import json
import os
import re
import urllib.parse
import urllib.request

from shapely.geometry import shape
from shapely.ops import unary_union

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, "data", "closed-areas.json")
DAY = "2026-12-30"
FWC = "https://gis.myfwc.com/hosting/rest/services/Open_Data/"
MANATEE = FWC + "State_Manatee_Protection_Zones_in_Florida/MapServer/9"
BIRDS = FWC + "Critical_Wildlife_Areas_in_Florida/MapServer/7"
ENC = "https://gis.charttools.noaa.gov/arcgis/rest/services/encdirect/"
CHARTS = [("enc_harbour", 197), ("enc_approach", 202)]  # restricted areas; the harbor chart wins where both have one
MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"]
FULL = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
# the rule paragraph that closes each zone -> (id, a name an angler knows)
ZONES = {
    "68C-22.006(2)(b)2.": ("c54_canal", "C-54 Canal by the spillway"),
    "68C-22.006(2)(b)1. & (2)(d)5.": ("delespine_no_motor", "Delespine power plant shoreline"),
    "68C-22.006(2)(a)1. & (2)(d)5.": ("delespine", "Delespine power plant canal"),
    "68C-22.006(2)(a)2. & (2)(d)5.": ("frontenac", "Cape Canaveral power plant"),
    "68C-22.029": ("frontenac_refuge", "Cape Canaveral power plant warm water"),
    "68C-22.010(2)(a)1.": ("port_everglades", "Port Everglades power plant canal"),
    "68C-22.010(2)(a)2.": ("lauderdale_plant", "Lauderdale power plant canals"),
    "68C-22.007(1)(e) (1)(a)8.": ("vero_plant", "Vero Beach power plant"),
    "68C-22.025(1)(f)1. & (1)(a)16.": ("biscayne_canal", "Biscayne Canal"),
    "68C-22.025(1)(f)2. & (1)(c)3.": ("little_river", "Little River, Miami"),
    "68C-22.025(1)(f)3. & (1)(c)5.": ("coral_gables_canal", "Coral Gables Canal"),
    "68C-22.025(1)(e)1.": ("virginia_key", "Virginia Key west side"),
    "68C-22.025(1)(e)2.": ("black_creek", "Black Creek Canal"),
    "68C-22.025(1)(d)": ("fisher_island", "Fisher Island southeast shore"),
    "68C-22.009(1)(e) & (1)(a)1.": ("riviera_plant", "Riviera Beach power plant"),
    "68C-22.008(2)(a)": ("harbor_branch", "Harbor Branch canal"),
    "68C-22.008(2)(b)": ("moores_creek", "Moore's Creek, Fort Pierce"),
    "68C-22.012(2)(d) & (2)(c)": ("blue_spring", "Blue Spring Run"),
    "68C-22.013(2)(a)": ("big_bend_plant", "Big Bend power plant canal, Tampa Bay"),
    "68C-22.026(2)(c)": ("pansy_bayou", "Pansy Bayou, Sarasota"),
    "68C-22.026(3)(b)": ("warm_mineral_springs", "Salt Creek and Warm Mineral Springs"),
    "68C-22.005(2)(a) & (2)(b)": ("fort_myers_plant_discharge", "Fort Myers power plant discharge canal"),
    "68C-22.005(2)(a) & (2)(e)": ("fort_myers_plant_intake", "Fort Myers power plant intake canal"),
    "68C-22.023(2)(a)1.": ("enchanting_shores", "Enchanting Shores basin, Naples"),
    "68C-22.023(2)(a)2.": ("port_of_the_islands", "Port of the Islands manatee basins"),
    "68C-22.011(1)(l)1.": ("homosassa_blue_waters_1", "Homosassa Blue Waters"),
    "68C-22.011(1)(l)2.": ("homosassa_blue_waters_2", "Homosassa Blue Waters"),
}
# bird closures whose outline covers water a boat could enter; the README lists the ones left out
CWA = ["Alafia Banks", "BC49", "Big Carlos Pass", "Big Marco Pass", "Bill Sadowski", "Bird Island", "Broken Islands", "Coconut Point", "Dot Dash Dit", "Flag Island",
       "Fort George Inlet", "Hemp Key", "Lanark Reef", "Matanzas Pass Island", "Myakka River", "Nassau Sound Islands", "Port Orange", "Roberts Bay", "Rookery Islands"]
# closed for certain by FWC's own words; for the rest FWC says the water "may be posted closed"
SURE = {"Bill Sadowski", "Bird Island", "Fort George Inlet"}
# Federal rules that close water at all times, each read on ecfr.gov (title 33, current to 2026-12-28). Rules that close it only when a flag flies, a launch is on or a zone is
# switched on are NOT here (README). One entry: rule -> [(id, name, box west south east north or None)]
FED = {
    "334.500": [("mayport", "Naval Station Mayport", None)],
    "334.505": [("coast_guard_mayport", "Coast Guard Station Mayport", None)],
    "334.746": [("coast_guard_destin", "Coast Guard Station Destin", None)],
    "334.510": [("navy_fuel_depot", "Navy Fuel Depot, Jacksonville", None)],
    "334.515": [("blount_island", "Blount Island Marine base", None)],
    "165.722": [("nas_jacksonville", "Naval Air Station Jacksonville", None)],
    "165.705": [("port_canaveral", "Port Canaveral security zone", None)],
    "334.560": [("patrick", "Patrick Space Force Base", None)],
    "334.605": [("coast_guard_miami_beach", "Coast Guard Base Miami Beach", None)],
    "334.635": [("macdill", "MacDill Air Force Base", None)],
    "165.703": [("old_port_tampa", "Old Port Tampa", (-82.57, 27.855, -82.53, 27.87)),
                ("big_bend_power", "Big Bend power plant", (-82.43, 27.78, -82.39, 27.81)), ("st_petersburg_harbor", "St. Petersburg Harbor security zone", (-82.65, 27.74, -82.60, 27.775)),
                ("port_tampa", "Port of Tampa docks", (-82.45, 27.90, -82.40, 27.96)), ("port_manatee", "Port Manatee and Manbirtee Key", (-82.60, 27.61, -82.54, 27.66)), ("crystal_river_plant", "Crystal River power plant", (-82.80, 28.93, -82.68, 28.98))],
    "334.760": [("nsa_panama_city", "Navy base, Panama City", None)],
    "334.778": [("nas_pensacola", "Naval Air Station Pensacola", None)],
    "334.780": [("pensacola_seaplane", "Pensacola Navy boat training area", None)],
}


def get(url):
    out = []
    while True:
        q = urllib.parse.urlencode({"where": "1=1", "outFields": "*", "f": "geojson", "outSR": 4326, "resultOffset": len(out), "resultRecordCount": 500, **({"geometry": "-87.8,24.3,-79.8,31", "geometryType": "esriGeometryEnvelope", "inSR": 4326, "spatialRel": "esriSpatialRelIntersects", "where": "INFORM LIKE '%33 CFR%'"} if ENC in url else {})})
        with urllib.request.urlopen(f"{url}/query?{q}", timeout=60) as r:
            page = json.load(r)
        if "features" not in page:
            raise SystemExit(f"{url}: {page}")
        page = page["features"]
        out += page
        if len(page) < 500:
            return out


def span(text):
    """'NOV 15 - MAR 31' -> (months it touches, 'November 15 to March 31'); None for all year."""
    m = re.findall(r"([A-Za-z]{3})[a-z]*\s*(\d+)", text)
    if not m:
        return None, "all year"
    (a, d1), (b, d2) = m[0], m[1]
    i, j = MON.index(a.upper()), MON.index(b.upper())
    months = sorted({(i + k) % 12 + 1 for k in range((j - i) % 12 + 1)})
    if (a.upper(), d1, b.upper(), d2) == ("JAN", "1", "DEC", "31"):
        return None, "all year"
    return months, f"{FULL[i]} {d1} to {FULL[j]} {d2}"


def main():
    raw = open(PATH, encoding="utf-8").read()
    d = json.loads(raw)
    out, seen = [], set()

    def add(i, name, rule, months, text, geom, cite, source, prefix="fwc_"):
        geom = geom.simplify(.00008).buffer(0)
        parts = [p for p in getattr(geom, "geoms", [geom]) if p.area > 0]
        r = lambda line: [[round(x, 5), round(y, 5)] for x, y in line.coords]
        for n, p in enumerate(parts):
            holes = [r(h) for h in p.interiors if h.length > .005]
            out.append({"id": f"{prefix}{i}" + (f"_{n + 1}" if len(parts) > 1 else ""), "name": name, "rule": rule, "months": months, "until": None, "ring": r(p.exterior), **({"holes": holes} if holes else {}),
                        **({"tag": "no motors"} if rule == "no_motorboats" else {"tag": "no entry except Navy Channel"} if i == "nas_pensacola" else {}), "text": text, "cite": cite, "source": source})

    for f in get(MANATEE):
        p = f["properties"]
        if p["MASTER_CL"].strip() not in ("NE", "MP"):
            continue
        sect = p["SECT_68C"].strip()
        i, name = ZONES[sect]  # a new zone stops the script here: name it above
        seen.add(sect)
        months, when = span(p["DATE1_68C"])
        ne = p["MASTER_CL"].strip() == "NE"
        text = (f"State manatee zone: nobody may enter without a state permit, {when}. " if ne else f"State manatee zone: no motorboats, {when}. Shown as closed because the app plans trips for motor boats. ") + "Signs on the water win over this outline."
        add(i, name, "no_entry" if ne else "no_motorboats", months, text, shape(f["geometry"]).buffer(0), f"Florida Administrative Code {sect}; outline from FWC, State Manatee Protection Zones, downloaded {DAY}", f"{MANATEE} (OBJECTID {p['OBJECTID']})")
    assert seen == set(ZONES), f"gone from FWC's layer: {set(ZONES) - seen}"

    birds = {}
    for f in get(BIRDS):
        p = f["properties"]
        if p["Class"] == "Closure" and p["Name"] in CWA:
            birds.setdefault(p["Name"], []).append(f)
    assert set(birds) == set(CWA), f"gone from FWC's layer: {set(CWA) - set(birds)}"
    for name, fs in birds.items():
        p = max(fs, key=lambda f: f["properties"]["Shape_Area"])["properties"]
        dates = {f["properties"]["CloseDates"] for f in fs}
        months, when = (None, "all year") if len(dates) > 1 or dates == {"Year-round"} else span(p["CloseDates"].replace("–", "-"))
        text = (f"State wildlife area: closed to everyone, {when}, to leave birds alone. Stay outside the signs." if name in SURE else
                f"State wildlife area: Florida Fish and Wildlife may post this water closed to everyone, {when}, to leave birds alone. Treated as closed. Obey the signs.")
        if name == "Big Marco Pass":
            text = "State wildlife area: the mudflats below the tide line are closed to everyone all year, and the beach from February 15 to August 31, to leave birds alone. Stay outside the signs."
        add("cwa_" + re.sub(r"\W+", "_", name.lower()), name + " bird area", "no_entry", months, text, unary_union([shape(f["geometry"]).buffer(0) for f in fs]),
            f"FWC critical wildlife area {p['CWA_NO']}; outline from FWC, Critical Wildlife Areas in Florida, downloaded {DAY}", f"{BIRDS} (OBJECTID {', '.join(str(f['properties']['OBJECTID']) for f in fs)})")

    charts = [get(f"{ENC}{c}/MapServer/{n}") for c, n in CHARTS]
    for sect, places in FED.items():
        for i, name, bx in places:
            for (chart, n), fs in zip(CHARTS, charts):
                hit = [f for f in fs if f["geometry"] and not (f["properties"]["INFORM"] or "").startswith("Danger area") and re.search(re.escape(sect) + r"(?!\d)", f["properties"]["INFORM"] or "")]
                parts = [shape(f["geometry"]).buffer(0) for f in hit]
                if bx:
                    parts = [p for p in parts if bx[0] < p.representative_point().x < bx[2] and bx[1] < p.representative_point().y < bx[3]]
                if parts:
                    break
            else:
                raise SystemExit(f"33 CFR {sect} {name}: not on NOAA's charts any more")
            geom = unary_union(parts).buffer(.00002).buffer(-.00002)
            text = "Federal rule: no person or boat may enter, day or night, without permission from the base or the Coast Guard. Stay outside the signs."
            if i == "nas_pensacola":  # 334.778(b)(2)
                text += " One way through: the Navy Channel along the north side of Magazine Point, in and out of Bayou Grande and Bayou Davenport, is normally open to all boats."
                pensacola = geom
            if i == "pensacola_seaplane":
                geom = geom.difference(pensacola)  # the base's own rule decides at the mouth of Bayou Grande
            add(i, name, "no_entry", None, text, geom, f"33 CFR {sect}, read on ecfr.gov {DAY}; outline from NOAA chart data, downloaded {DAY}", f"{ENC}{chart}/MapServer/{n}", "fed_")
    d["rules"].setdefault("no_entry", {"label": "everyone (no entry)"})
    d["rules"]["no_motorboats"] = {"label": "motorboats"}
    d["areas"] = [a for a in d["areas"] if not a["id"].startswith(("fwc_", "fed_"))] + out
    note = " State manatee zones where nobody, or no motorboat, may go and state bird closures that cover water come from FWC's own layers, read 2026-12-30; a zone that starts or ends mid-month counts as closed for that whole month. Bases, ports and power plants closed at all times by 33 CFR 334 and 165 use NOAA's chart outlines."
    if note not in d["about"]:
        d["about"] += note
    with open(PATH, "w", encoding="utf-8") as f:
        f.write(json.dumps(d, ensure_ascii=False, **({"indent": 1} if raw[1] == "\n" else {})) + ("\n" if raw.endswith("\n") else ""))
    print(len(out), "outlines written")


if __name__ == "__main__":
    main()
