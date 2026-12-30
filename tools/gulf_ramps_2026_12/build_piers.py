#!/usr/bin/env python3
"""data/gulf-piers.json: public piers, jetties and fishing bridges from Alabama to Texas for Plan > Fishing piers (js/piers.js).

    python3 -I tools/gulf_ramps_2026_12/build_piers.py [--check]

From shore.json (NOAA's register), texas_piers.json and pier_notes.json (both hand-kept) in this folder, and what anglers
caught in Alabama and Mississippi, tools/piers/catches_gulf.json. Florida's piers stay in data/piers.json and never mix with these.
"""
import importlib.util
import json
import pathlib
import sys

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parents[1]
OUT = REPO / "data" / "gulf-piers.json"
KINDS = ("pier", "jetty", "bridge")
HAS = [("lights", "lights"), ("bait", "bait"), ("cleaning", "cleaning table")]
FIX = {"F0RT": "FORT", "Municpal": "Municipal", "ABANDONED HWY 1 BRIDGE (WEST)": "Old Highway 1 Bridge (west)", "ABANDONED HWY 1 BRIDGE (EAST)": "Old Highway 1 Bridge (east)", "FOUNTAINBLEAU": "Fontainebleau", "Hwy": "Highway"}
# texas_piers.json gives links; the notes give each link its name and grade
STATUS = {"open": "open", "listed": "listed", "call": "call"}


def module(path):
    spec = importlib.util.spec_from_file_location(path.stem, path)
    m = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(m)
    return m


def load(p):
    return json.loads(p.read_text(encoding="utf-8"))


def main():
    title, g = module(HERE / "build_app.py").title, module(REPO / "tools" / "grade_sources.py")
    notes, catches = load(HERE / "pier_notes.json"), load(REPO / "tools" / "piers" / "catches_gulf.json")
    left, places, piers = dict(notes["piers"]), dict(notes["places"]), []

    def clean(s):
        for a, b in FIX.items():
            s = s.replace(a, b)
        return title(s)

    def put(p, n):
        """Add what a page says about the pier, and its exact place when we have one."""
        at = places.pop(p["id"], None)
        if at:
            p.update(lat=at["lat"], lon=at["lon"], rough=None)
        if n.get("is"):
            p["status"] = {"is": n["is"], "text": n["text"], "src": n["src"]}
        if n.get("facts"):
            p["facts"] = [{"text": t, "src": s} for t, s in n["facts"]]
        if n.get("license"):
            p["own_license"] = {"text": n["license"][0], "src": n["license"][1]}
        piers.append({k: v for k, v in p.items() if v not in (None, [], "")})

    for x in load(HERE / "shore.json")["places"]:
        n = left.pop(x["id"], {})
        kind = n.get("kind", x["kind"])
        if kind not in KINDS:
            continue
        put({"id": x["id"], "state": x["state"], "region": x["state"], "name": n.get("name") or clean(x["name"]), "city": clean(x["city"]), "county": x["county"],
             "lat": x["lat"], "lon": x["lon"], "rough": x.get("rough") or None, "kind": kind, "salt": True, "on": "", "water": "bay" if x["on"] == "inland" else "sea",
             "has": n.get("has", [w for k, w in HAS if x.get(k)]), "pay": ["place"] if x.get("fee") and n.get("fee") is not False and not n.get("facts") else []}, n)

    tx = load(HERE / "texas_piers.json")
    by_url = {s["url"]: i for i, s in notes["sources"].items()}
    for x in tx["piers"]:
        n = left.pop(x["id"], None)
        if n is None:
            src = [by_url[u] for u in x["src"]]
            lic = x.get("license")
            page = [s for s in src if s != "tx_parks"]
            listed = x["status"] == "listed"  # what its page says goes below the status, which says what we don't know
            facts = ([[x["text"], page]] if listed else []) + ([[x["fee_words"], page[-1:]]] if x.get("fee_words") else [])
            n = {"is": STATUS[x["status"]], "text": "It has a page, but the page does not say if it is open today." if listed else x["text"], "src": page, "facts": facts or None,
                 "license": [lic, ["tx_parks"] if "tx_parks" in src else page[:1]] if lic else None}
        put({"id": x["id"], "state": "TX", "region": "TX", "name": x["name"], "city": x["city"], "lat": x["lat"], "lon": x["lon"], "rough": x["pos"] == "rough" or None,
             "kind": "pier", "salt": True, "on": "", "water": "sea" if x["id"] in ("TX-bobhall", "TX-caldwell", "TX-61st", "TX-galveston90") else "bay", "checked": tx["checked"] if x["id"] != "TX-sylvan" else None}, n)
    for x in notes["more"]:
        put({"id": x["id"], "state": x["state"], "region": x["state"], "name": x["name"], "city": x["city"], "county": x["county"], "lat": x["lat"], "lon": x["lon"], "rough": x.get("rough"),
             "kind": "pier", "salt": True, "on": "", "water": "bay"}, x)
    left.update(places)
    if left:
        sys.exit(f"pier_notes.json names piers that are not in the lists: {', '.join(left)}")
    piers.sort(key=lambda p: (p["state"], p["name"]))
    sources = {i: {"title": s["title"], "url": s["url"], "grade": g.grade_of(g.points(s))} for i, s in notes["sources"].items()}
    out = {"about": "Built by tools/gulf_ramps_2026_12/build_piers.py. Do not edit by hand. See docs/PIERS.md.", "checked": notes["checked"], "sources": sources, "anglers": catches["anglers"],
           "catch": {**catches["by_type"], **catches["by_water"], **catches["by_area"]}, "piers": piers}
    text = json.dumps(out, separators=(",", ":"), ensure_ascii=False) + "\n"
    if "--check" in sys.argv:
        sys.exit(0 if OUT.read_text(encoding="utf-8") == text else "data/gulf-piers.json is out of date: run python3 -I tools/gulf_ramps_2026_12/build_piers.py")
    OUT.write_text(text, encoding="utf-8")
    print(len(piers), "piers,", len(text) // 1024, "KB,", {s: sum(p["state"] == s for p in piers) for s in ("AL", "MS", "LA", "TX")})


if __name__ == "__main__":
    main()
