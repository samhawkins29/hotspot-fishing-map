#!/usr/bin/env python3
"""Build data/piers.json for Plan > Fishing piers and the pier dots on the map (js/piers.js).

Puts together:
  FWC's pier finder         every public fishing pier, jetty and bridge in Florida: place, water, what is there
  tools/piers/notes.json    hand-kept: which ones are really open, prices, hours, how to fish a pier, each line with its source
  tools/piers/catches.json  what anglers caught on piers, jetties and bridges by area and month (catches.py)

FWC's own "Open" status says Open for every pier, storm-wrecked ones too, so the app never repeats it as a fact.
Salt or fresh is not in FWC's list: a pier counts as salt when it sits on NOAA charted water and FWC files the nearest boat
ramp as salt or brackish. The few that test gets wrong are set by hand in notes.json.

usage: python3 -I tools/piers/build.py [PIERS_GEOJSON RAMPS_GEOJSON]     with no files it downloads both from FWC
       python3 -I tools/piers/build.py --check                            the grades and notes match data/piers.json
needs: numpy, pillow, scipy, scikit-image (tools/requirements.txt)
"""
import importlib.util
import json
import math
import pathlib
import re
import sys
import time
import urllib.request

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[1]
OUT = REPO / "data" / "piers.json"
FWC = ("https://services2.arcgis.com/z6TmTIyYXEYhuNM0/arcgis/rest/services/Fishing_Piers_Jetties_and_Bridges_Public/FeatureServer/0/query"
       "?where=1%3D1&outFields=*&outSR=4326&f=geojson&resultRecordCount=2000")
REGIONS = {"NE": "Nassau Duval St. Johns Flagler", "ECF": "Volusia Brevard Indian_River St. Lucie", "SE": "Martin Palm_Beach Broward Miami-Dade",
           "KEYS": "Monroe", "SW": "Collier Lee Charlotte Sarasota Manatee Hillsborough Pinellas", "BIGBEND": "Pasco Hernando Citrus Levy Dixie Taylor Jefferson Wakulla Franklin",
           "PAN": "Gulf Bay Walton Okaloosa Santa_Rosa Escambia"}
COUNTY_REGION = {c.replace("_", " "): r for r, cs in REGIONS.items() for c in re.findall(r"St\. \w+|\S+", cs)}
SPELLING = {"Pridge": "Bridge", "Ocholockonee": "Ochlockonee", "Hollingsowrth": "Hollingsworth", "Hollingswoth": "Hollingsworth", "Lorda": "Lorida", "Carabelle": "Carrabelle",
            "Halkifax": "Halifax", "Pelicer": "Pellicer", "Plilippee": "Phillippi", "Dryman bay": "Dryman Bay", "Palatlakaha": "Palatlakaha", "Matin": "Martin",
            "Palm beach": "Palm Beach", "St Johns": "St. Johns", "Lake Jessup": "Lake Jesup", "Monrow": "Monroe", "Bellair ": "Belleair ", "Casperin": "Caspersen",
            "Sinrise": "Sunrise", "Sunride": "Sunrise", "Suntise": "Sunrise", "Sundown": "sunset", "8A ": "8 AM ", "Recreationa ": "Recreation "}
KIND = {"Fishing Jetty": "jetty", "Fishing Bridge": "bridge"}
AMENITIES = [("Restrooms", "restrooms"), ("Lights", "lights"), ("Bait_and_T", "bait"), ("Fish_Table", "cleaning table"), ("Fresh_Wate", "fresh water"),
             ("Handicap_A", "wheelchair access"), ("Picnic_Are", "picnic area"), ("Showers", "showers")]
CLOSED = re.compile(r"\bclosed\b(?! on)|destroyed|pier was removed|portions of pier removed|under construction", re.I)
ON_CHART_M, WIN = 250, 25


def module(name):
    spec = importlib.util.spec_from_file_location(name, REPO / "tools" / f"{name}.py")
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def clean(v):
    s = re.sub(r"\s+", " ", str(v or "")).strip()
    for a, b in SPELLING.items():
        s = s.replace(a, b)
    return "" if s in ("None", "U", "Unknown") else s


def hours(v):
    s = clean(v)
    if not s or re.search(r"see comments|check online|closed|to sunrise$|- *sunrise$", s, re.I):
        return ""
    if re.fullmatch(r"24(/7| ?hours?| ?hrs)?", s, re.I):
        return "24 hours"
    s = re.sub(r"(\d) ?(am|pm)", lambda m: f"{m[1]} {m[2].upper()}", s, flags=re.I)
    s = re.sub(r"\s*-\s*", " to ", s)
    s = re.sub(r"\b12 AM\b", "midnight", s)
    s = re.sub(r"\b(Sunset|Dusk|Midnight)\b", lambda m: m[1].lower(), s)
    return s[0].upper() + s[1:]


def salt_test(piers, ramps):
    """{fid: is it on salt or brackish water}"""
    import numpy as np
    b = module("build_ramps")
    water = b.load_water(str(REPO))
    at = [(f["geometry"]["coordinates"], f["properties"]["WaterType"]) for f in ramps if f.get("geometry")]
    xy = np.array([c[:2] for c, _ in at])
    out = {}
    for f in piers:
        lon, lat = f["geometry"]["coordinates"][:2]
        squash = math.cos(math.radians(lat))
        r, c = int((b.NORTH - lat) * b.R), int((lon - b.WEST) * b.R)
        yy, xx = np.nonzero(water[r - WIN:r + WIN + 1, c - WIN:c + WIN + 1])
        near = len(yy) and np.hypot((yy - WIN) * 111, (xx - WIN) * 111 * squash).min() < ON_CHART_M
        i = int(np.hypot(xy[:, 1] - lat, (xy[:, 0] - lon) * squash).argmin())
        out[f["properties"]["FID"]] = bool(near) and "Salt" in str(at[i][1])
    return out


def graded(notes):
    g = module("grade_sources")
    return {i: {"title": s["title"], "url": s["url"], "grade": g.grade_of(g.points({**s, "area": "florida"}))} for i, s in notes["sources"].items()}


def pier(f, salt, notes):
    p, note = f["properties"], notes["piers"].get(str(f["properties"]["FID"]), {})
    fix = note.get("fix", {})
    name = clean(p["Name"])
    if note.get("name") and note["name"].lower() not in name.lower():
        sys.exit(f"notes.json: pier {p['FID']} is {name!r}, not {note['name']!r}: FWC renumbered its list, check every id")
    county = fix.get("county") or clean(p["County"])
    water = fix.get("water") or clean(p["Water_Body"])
    region = COUNTY_REGION.get(county)
    is_salt = fix.get("salt", salt[p["FID"]]) and bool(region or county in ("Clay", "Putnam", "DeSoto"))
    out = {"id": f"f{p['FID']}", "name": fix.get("name") or name, "city": clean(p["City"]), "county": county, "region": region,
           "lon": round(f["geometry"]["coordinates"][0], 5), "lat": round(f["geometry"]["coordinates"][1], 5), "kind": KIND.get(p["Pier_Jetty"], "pier"),
           "on": water.replace("Gulf of Mexico", "the Gulf"), "salt": is_salt}
    if is_salt and region:
        out["water"] = "sea" if region == "KEYS" or re.search(r"Atlantic|Gulf", water) else "bay"
    yes = [label for k, label in AMENITIES if clean(p[k]) == "Yes"]
    no = [label for k, label in AMENITIES[:4] if clean(p[k]) == "No"]
    hrs = note.get("hours") or hours(p["Hours"])
    out.update({k: v for k, v in {"has": yes, "lacks": no, "hours": hrs, "license": note.get("license") or (["yes", "fwc_piers"] if p["License_Pr"] == "Yes" else None),
                                  "pay": [w for w, k in (("park", "Park_Entra"), ("pier", "Pier_Entra")) if clean(p[k]) == "Yes"],
                                  "facts": note.get("facts"), "seen": time.gmtime(p["Date_Visit"] / 1000).tm_year if p["Date_Visit"] else None}.items() if v})
    if hrs and note.get("hours"):
        out["hours_src"] = (note.get("facts") or [{"src": note["src"]}])[0]["src"][0] if not note.get("src") else note["src"][0]
    if note.get("status"):
        out["status"] = {"is": note["status"], "text": note["text"], "src": note["src"]}
    elif CLOSED.search(clean(p["Comments"])):
        out["status"] = {"is": "call", "text": f"FWC's notes say: \"{clean(p['Comments']).rstrip('.')}.\" That may be years old, so call first.", "src": ["fwc_piers"]}
    return out


def read(arg, get):
    return json.loads(pathlib.Path(arg).read_text(encoding="utf-8")) if arg else get()


def main():
    notes = json.loads((HERE / "notes.json").read_text(encoding="utf-8"))
    catches = json.loads((HERE / "catches.json").read_text(encoding="utf-8"))
    shared = {"checked": notes["checked"], "sources": graded(notes), "fish": {k: {x: v for x, v in f.items() if x != "noaa"} for k, f in notes["fish"].items()},
              "sections": notes["sections"], "rules": notes["rules"], "anglers": catches["anglers"], "catch": {**catches["by_type"], **catches["by_water"], **catches["by_area"]}}
    if "--check" in sys.argv:
        old = json.loads(OUT.read_text(encoding="utf-8"))
        by = {p["id"]: p for p in old["piers"]}
        stale = [k for k, v in shared.items() if old[k] != v] + [i for i, n in notes["piers"].items() if n.get("status") and by[f"f{i}"].get("status", {}).get("text") != n["text"]]
        sys.exit(f"data/piers.json is out of date ({', '.join(stale[:5])}): run python3 -I tools/piers/build.py" if stale else 0)
    args = sys.argv[1:] + [None, None]
    fwc = read(args[0], lambda: json.load(urllib.request.urlopen(FWC, timeout=120)))["features"]
    ramps = read(args[1], lambda: module("build_ramps").fetch_raw())
    salt = salt_test(fwc, ramps)
    piers = sorted((pier(f, salt, notes) for f in fwc), key=lambda p: (p["name"], p["id"]))
    unknown = set(notes["piers"]) - {p["id"][1:] for p in piers}
    if unknown:
        sys.exit(f"notes.json names piers FWC no longer lists: {unknown}")
    out = {"about": "Built by tools/piers/build.py. Do not edit by hand. See docs/PIERS.md.", **shared}
    text = json.dumps(out, separators=(",", ":"), ensure_ascii=False)[:-1] + ',"piers":[\n' + ",\n".join(json.dumps(p, separators=(",", ":"), ensure_ascii=False) for p in piers) + "\n]}\n"
    OUT.write_text(text, encoding="utf-8")
    print(len(piers), "piers,", sum(p["salt"] for p in piers), "on salt water,", sum("status" in p for p in piers), "with a checked status")


if __name__ == "__main__":
    main()
