#!/usr/bin/env python3
"""What each part of Florida has in the app, next to Northeast Florida (Jacksonville). Reads data/ only and changes nothing in the app.

    python3 -I tools/area_match_2026_12/measure.py            # the counts and the gaps, as text
    python3 -I tools/area_match_2026_12/measure.py out.json   # the same, as JSON

A count alone says little (a deep-water area needs more deep fish). The gap list is the part to use: for each fish anglers in an
area go for most, or that is common there, does an angler leaving from that area get local advice, or only the statewide line?
"""
import csv
import json
import math
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
R = ["NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN"]
# One or two home ports per area: straight-line distances run from here (same points as js/inlets.js)
PORTS = {"NE": [("Mayport", 30.400, -81.375), ("St. Augustine", 29.910, -81.270)], "ECF": [("Port Canaveral", 28.408, -80.575), ("Ponce Inlet", 29.070, -80.900)],
         "SE": [("Palm Beach", 26.772, -80.025), ("Miami", 25.760, -80.115)], "KEYS": [("Key West", 24.520, -81.800), ("Islamorada", 24.929, -80.596)],
         "SW": [("Tampa Bay", 27.595, -82.790), ("Fort Myers Beach", 26.445, -81.965)], "BIGBEND": [("Crystal River", 28.900, -82.770), ("Steinhatchee", 29.656, -83.470)],
         "PAN": [("Destin", 30.380, -86.515), ("Pensacola", 30.310, -87.310)]}
CITY = {"jacksonville": "NE", "st_augustine": "NE", "daytona_ponce": "ECF", "space_coast": "ECF", "stuart_treasure_coast": "SE", "palm_beach": "SE", "fort_lauderdale_miami": "SE",
        "keys": "KEYS", "naples_fort_myers": "SW", "tampa_bay": "SW", "big_bend": "BIGBEND", "panhandle": "PAN"}


def load(name):
    with open(os.path.join(ROOT, "data", name + ".json"), encoding="utf-8") as f:
        return json.load(f)


def nm(a, b, c, d):
    k = math.pi / 180
    h = math.sin((c - a) * k / 2) ** 2 + math.cos(a * k) * math.cos(c * k) * math.sin((d - b) * k / 2) ** 2
    return 3440.065 * 2 * math.asin(math.sqrt(h))


def main():
    rules, tips, comm, grades = load("hotspot-rules"), load("expert-tips"), load("community-tips"), load("tip-grades")["tips"]
    guide, slow, ins = load("fish-guide")["fish"], load("slow-bite")["slow"], load("inshore-rules")["species"]
    odds, want, surv = load("angler-odds")["regions"], load("most-wanted")["regions"], load("inshore-survey")["areas"]
    names = {s["id"]: s["common_name"] for s in rules["species"]}
    ok = lambda t: grades.get(t["id"], {}).get("use")
    cap = [t for t in tips["tips"] if ok(t)]
    club = [t for t in comm["tips"] if ok(t)]
    row = {}

    def put(label, fn):
        row[label] = {r: fn(r) for r in R}

    put("Captains and creators based there", lambda r: sum(CITY.get(e.get("city")) == r for e in tips["experts"]))
    put("Captain tips that pass the check", lambda r: sum(r in t["regions"] for t in cap))
    put("... that hold for this area only", lambda r: sum(t["regions"] == [r] for t in cap))
    put("... that name a place", lambda r: sum(r in t["regions"] and bool(t.get("where_note")) for t in cap))
    put("Club, store and forum tips that pass", lambda r: sum(r in t["regions"] for t in club))
    put("Clubs, stores and report writers read", lambda r: sum(r in c.get("region_ids", []) for c in comm["communities"]))
    lines = {r: [(f, k, l) for f, g in guide.items() for k, v in g.items() if isinstance(v, list) for l in v if isinstance(l, dict) and r in (l.get("regions") or [])] for r in R}
    put("Fish card lines for the area", lambda r: len(lines[r]))
    put("... on how to catch it", lambda r: sum(k == "catch" for _, k, _ in lines[r]))
    put("... on what to look for", lambda r: sum(k == "look" for _, k, _ in lines[r]))
    put("... on when it is there", lambda r: sum(k == "year" for _, k, _ in lines[r]))
    put("Fish with a line on what to do when it's slow", lambda r: sum(any(r in (l.get("regions") or []) for l in v) for v in slow.values()))
    put("Trolling plans", lambda r: sum(t["region"] == r for t in load("tackle")["trolling"]))
    put("Named places explained", lambda r: sum(h.get("region") == r for h in rules["named_hotspots"]))
    put("Bay fish with a season or depth set for the area", lambda r: sum(any(r in s["regions"] and len(s["regions"]) <= 3 for s in f.get("seasonal", [])) or any(r in f.get(k, {}) for k in ("season_by_region", "sst_f_by_region")) for f in ins.values()))
    put("Bay fish with local 'why this spot' notes", lambda r: sum(r in f.get("why_by_region", {}) or any(s["regions"] == [r] and s.get("replace_why") for s in f.get("seasonal", [])) for f in ins.values()))
    put("Bay fish scored with FWC net catches", lambda r: sum(r in a for a in surv.values()))
    put("Reef fish scored with NOAA survey catches", lambda r: len(load("reef-survey")["use"].get(r, [])))
    put("Fish with odds from dock interviews", lambda r: len(odds[r]))
    board = "/mnt/project-files/accuracy-scoreboard-2026-12-28/board.csv"
    if os.path.exists(board):
        bd = list(csv.DictReader(open(board, encoding="utf-8")))
        put("Fish scores tested on real catches (Dec 28)", lambda r: sum(b["area"] == r and b["verdict"] != "Never tested" for b in bd))
        put("... that beat luck", lambda r: sum(b["area"] == r and b["verdict"] == "Finds fish" for b in bd))
    st = [(f["geometry"]["coordinates"], f["properties"]) for f in load("structures")["features"]]
    near = lambda pts, r, d: [sum(nm(la, lo, p[1], p[0]) <= d for p in pts) for _, la, lo in PORTS[r]]
    put("Reefs, wrecks and bottom spots within 60 nm", lambda r: near([c for c, _ in st], r, 60))
    put("... artificial reefs", lambda r: near([c for c, p in st if p["category"] == "artificial_reef"], r, 60))
    put("... natural bottom", lambda r: near([c for c, p in st if p["category"] not in ("artificial_reef", "wreck", "obstruction")], r, 60))
    put("Ramps within 25 nm", lambda r: near([(x["lon"], x["lat"]) for x in load("ramps")["ramps"]], r, 25))
    put("Marinas within 25 nm", lambda r: near([(x["lon"], x["lat"]) for x in load("launches")["marinas"]], r, 25))
    put("Piers within 25 nm", lambda r: near([(x["lon"], x["lat"]) for x in load("piers")["piers"]], r, 25))
    # The gap list: fish that matter in an area and what is local about their advice
    gaps = {}
    for r in R:
        wanted = want[r]
        common = rules["regional_species"]["regions"][r]["common"]
        fish = list(wanted) + [f for f in common if f not in wanted]
        out = []
        for f in fish:
            if f not in names:
                continue
            here = [(k, l) for g, k, l in lines[r] if g == f]
            out.append({"fish": f, "name": names[f], "boats": wanted.get(f, {}).get("boats", 0), "tips": sum(f in t["species"] and r in t["regions"] for t in cap + club),
                        "catch": sum(k == "catch" for k, _ in here), "look": sum(k == "look" for k, _ in here), "year": sum(k == "year" for k, _ in here),
                        "slow": any(r in (l.get("regions") or []) for l in slow.get(f, [])), "statewide_catch": any(not l.get("regions") for l in guide.get(f, {}).get("catch", []) if isinstance(l, dict)),
                        "bay_why": f in ins and (r in ins[f].get("why_by_region", {}) or any(s["regions"] == [r] for s in ins[f].get("seasonal", []))), "bay": f in ins})
        gaps[r] = out
    return row, gaps


MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()


def unsourced():
    """Months of each fish with no sourced line for the area, read from the built fish files (docs/species). {area: {fish: "May-Aug"}}"""
    out = {r: {} for r in R}
    for name in sorted(os.listdir(os.path.join(ROOT, "docs", "species"))):
        if not name[0].islower():
            continue
        with open(os.path.join(ROOT, "docs", "species", name), encoding="utf-8") as f:
            sec = f.read().split("### Where it is by month and area")[1].split("###")[0]
        for part in (re.search(r"Still missing:\*\* (.*)", sec) or re.match("()", "")).group(1).split(";"):
            m = re.match(r"\s*(NE|ECF|SE|KEYS|SW|BIGBEND|PAN) (.*?)\.?$", part)
            if m:
                out[m[1]][name[:-3]] = m[2]
        if "**Gap:**" in sec:
            for r in R:
                out[r][name[:-3]] = "all year"
    return out


if __name__ == "__main__":
    row, gaps = main()
    if len(sys.argv) > 1:
        with open(sys.argv[1], "w", encoding="utf-8") as f:
            json.dump({"counts": row, "fish": gaps, "months_without_a_source": unsourced()}, f, indent=1)
    print(f"{'':52}" + "".join(f"{r:>12}" for r in R))
    for k, v in row.items():
        print(f"{k:52}" + "".join(f"{'/'.join(map(str, v[r])) if isinstance(v[r], list) else v[r]:>12}" for r in R))
    for r in R:
        w = [g for g in gaps[r] if g["boats"]]
        none = [g for g in w if not (g["tips"] or g["catch"] or g["look"])]
        print(f"\n{r}: {len(w)} fish people go for. No local how-to or where-to at all: " + (", ".join(g["name"] for g in none) or "none"))
        print("   No local how-to line on the card: " + (", ".join(f"{g['name']} ({g['boats']})" for g in w if not g["catch"]) or "none"))
        print("   No local months on the card: " + (", ".join(g["name"] for g in w if not g["year"]) or "none"))
        print("   Common here, not in the interviews' list, nothing local: " + (", ".join(g["name"] for g in gaps[r] if not g["boats"] and not (g["tips"] or g["catch"] or g["look"])) or "none"))
