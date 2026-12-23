#!/usr/bin/env python3
"""Set the swordfish scoring from the catch records (Dec 2026). Safe to re-run: it SETS values.

  python3 -I tools/swordfish_2026_12/apply.py           apply to data/hotspot-rules.json and the region lists
  python3 -I tools/swordfish_2026_12/apply.py --check   exit 1 if a run would change anything

Where each number comes from: docs/SWORDFISH.md. Test: node dev/swordfish-catch-check.mjs
Then run tools/grade_sources.py, tools/build_fish_guide.py and tools/build_species_docs.py.
"""
import json
import pathlib
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[2]
RULES = ROOT / "data/hotspot-rules.json"
TIERS = ROOT / "tools/regional_lists_2026_12_21/regional_tiers.json"
REGIONS = ("NE", "ECF", "SE", "KEYS", "SW", "BIGBEND", "PAN")

# Bottom depth, feet: min, best from, best to, max (past max the depth part of the score stays at its lowest)
DEPTH = {
    "NE": (600, 1000, 2600, 4500), "ECF": (600, 900, 1800, 3200), "SE": (600, 900, 2100, 3500), "KEYS": (600, 900, 1900, 4000),
    "SW": (700, 1000, 1800, 3500), "BIGBEND": (700, 1000, 1800, 3500), "PAN": (700, 1000, 1800, 3000),
}
# Season = 0.4 + 0.6 x (swordfish per 1,000 hooks / 45), 1992-1998, smoothed over three months, to the nearest 0.05.
# NE uses the sets off south Georgia too. ECF is 0.05 lower: its later years were poorer. The Gulf shows no clear months.
SEASON = {
    "NE": [0.75, 0.75, 0.7, 0.6, 0.6, 0.65, 0.7, 0.85, 0.95, 1.0, 0.95, 0.85],
    "ECF": [0.75, 0.65, 0.65, 0.6, 0.65, 0.7, 0.75, 0.75, 0.75, 0.75, 0.75, 0.75],
    "SE": [0.8, 0.75, 0.75, 0.75, 0.75, 0.75, 0.8, 0.9, 1.0, 1.0, 0.95, 0.85],
    "KEYS": [0.8, 0.8, 0.75, 0.7, 0.7, 0.75, 0.75, 0.85, 0.95, 0.9, 0.9, 0.85],
    "SW": [0.8] * 12, "BIGBEND": [0.1] * 12, "PAN": [0.9] * 12,
}
WEIGHTS = {"sst": 0.0, "front": 0.1, "chl": 0.0, "depth": 0.8, "slope": 0.1, "struct": 0.0}
SW_TIER = "occasional"
SW_EVIDENCE = {"conf": "medium", "evidence": "NOAA longline sets over 900-1,800 ft at the Gulf edge caught about 30 per 1,000 hooks, 1992-2005; "
               "a Venice captain drops for them in 1,000-1,700 ft [rigby_sword_depth]. 120 nm or more from most ports."}
SOURCES = [
    {"id": "noaa_longline_log", "citation": "NOAA Fisheries pelagic longline logbooks, 1992-2005 (OBIS copy, public domain)", "url": "https://obis.org/dataset/0ca901d4-bdc3-4136-8a66-6028f4c3ba40", "type": "agency"},
    {"id": "davis2017", "citation": "Davis et al. 2017. South Florida recreational swordfish fishery. Bulletin of Marine Science 93(2):539-555", "url": "https://repository.library.noaa.gov/view/noaa/27171", "type": "peer_reviewed"},
    {"id": "taylor1992", "citation": "Taylor RG, Murphy MD. 1992. Reproductive biology of the swordfish in the Straits of Florida and adjacent waters. Fishery Bulletin 90(4)", "url": "https://spo.nmfs.noaa.gov/sites/default/files/pdf-content/1992/904/taylor.pdf", "type": "peer_reviewed"},
    {"id": "heemsoth2009", "citation": "Heemsoth 2009. Diet composition of swordfish within the Straits of Florida (131 stomachs). Nova Southeastern University", "url": "https://nsuworks.nova.edu/occ_stuetd/132", "type": "peer_reviewed"},
]


def band(v):
    return dict(zip(("min", "opt_min", "opt_max", "max"), v))


def update(rules):
    s = next(x for x in rules["species"] if x["id"] == "swordfish")
    s["depth_ft"] = {**band((600, 1000, 1900, 4000)), "gate_max": False}
    s["depth_ft_by_region"] = {r: {**band(DEPTH[r]), "gate_max": False} for r in REGIONS}
    s["depth_confidence"] = "medium"
    s["weights"] = WEIGHTS
    s["front"] = {"weight": WEIGHTS["front"], "side": "any", "floor": 0.4,
                  "notes": "Against satellite temperature on 1,867 longline sets, 2002-2005: the strongest quarter of temperature change had about "
                           "1.4x the swordfish off the Keys and made no difference from east-central Florida to Georgia."}
    s["chlorophyll"] = {**s["chlorophyll"], "weight": 0.0, "notes": "Not scored: no source shows swordfish catch following water color here."}
    s["slope"] = {**s["slope"], "weight": WEIGHTS["slope"],
                  "notes": "NOAA's young swordfish closures follow the slope: east Florida, the Charleston Bump and DeSoto Canyon. Longline catch "
                           "showed no clear gain on steep bottom (positions are too rough). Captains fish humps, holes and walls."}
    s["season"] = {r: SEASON[r] for r in REGIONS}
    s["season_confidence"], s["season_basis"] = "medium", "catch data"
    s["forage"] = [{"months": list(range(1, 13)), "items": ["squid (most of the diet)", "chub mackerel", "pomfret", "deep shrimp"]}]
    s["spawning"] = {"months": [4, 5, 6, 7], "where": "Off Florida's Atlantic side from the Keys to Cape Canaveral. Some spawn in most months; April to July is the peak.",
                     "protected_sites_note": "None."}
    s["techniques"] = [{"months": list(range(1, 13)), "regions": ["NE", "ECF", "SE", "KEYS", "SW", "PAN"], "confidence": "medium",
                        "text": "By day, one bait 50-100 ft off the bottom in about 1,200-1,800 ft. At night, drift the same water with baits spread from about "
                                "100 to 400 ft, deeper under a bright moon. Full guide: Tools > Guides > Swordfish."}]
    s["why"] = {**s["why"],
                "front": "Temperature breaks count a little: off the Keys, longline boats did better on them.",
                "chlorophyll": "Water color is not scored: nothing shows it matters for swordfish here.",
                "depth": "Longline boats caught the most over the upper slope, about 1,000-2,000 ft of water. Captains fish the same band.",
                "structure": "Wrecks and reefs are not used. Drop-offs are scored instead.",
                "season": "Here all year. On the Atlantic side August to December is best; the Gulf edge shows no clear peak.",
                "slope": "Steep bottom counts a little. Captains work the humps, holes and walls, where squid and bait stack up."}
    s["why_by_region"] = {"NE": {"depth": "Off Jacksonville the best band starts about 70 nm out from Mayport and runs from 1,000 to 2,600 ft."}}
    s["caveats"] = ("Depths and months come from commercial night longlines, 1992-2005. The logbook positions are rough, so the map shows the right band of "
                    "water, not the exact hump. Off Jacksonville and southwest Florida few anglers fish for them, so there is little to check it against. "
                    "Surface temperature and water color are not scored.")
    s["lunar_note"] = "Swordfish stay deeper at night under a bright moon, so fish deeper around the full moon. Display only."
    s["overall_confidence"] = "medium"
    s["sources"] = ["noaa_longline_log", "lerner2013", "davis2017", "dewar2011", "taylor1992", "heemsoth2009", "braun2019", "rooker2012", "ncsg_moon"]
    have = {x["id"] for x in rules["sources"]}
    rules["sources"] += [x for x in SOURCES if x["id"] not in have]


def update_tiers(t):
    t["tiers"]["SW"]["swordfish"] = SW_TIER
    t["evidence"]["SW"]["swordfish"] = SW_EVIDENCE


def main():
    changed = False
    for path, fn in ((RULES, update), (TIERS, update_tiers)):
        text = path.read_text(encoding="utf-8")
        d = json.loads(text)
        fn(d)
        new = json.dumps(d, indent=1, ensure_ascii=False) + ("\n" if text.endswith("\n") else "")
        if new != text:
            changed = True
            if "--check" not in sys.argv:
                path.write_text(new, encoding="utf-8")
    # the region lists in the rules file are written by their own tool, from the tiers set above
    subprocess.run([sys.executable, "-I", str(TIERS.parent / "apply.py"), *sys.argv[1:]], check=True, stdout=subprocess.DEVNULL)
    print("changed" if changed else "nothing to change")
    if changed and "--check" in sys.argv:
        sys.exit(1)


if __name__ == "__main__":
    main()
