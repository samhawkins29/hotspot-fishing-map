#!/usr/bin/env python3
"""Northeast Florida's own gaps, Dec 29, 2026: 19 season values, seven captain tips, and the card lines that rest on them.

    python3 -I tools/northeast_2026_12/changes.py             apply (safe to run again)
    python3 -I tools/northeast_2026_12/changes.py --check     exit 1 if a run would change anything
    python3 -I tools/northeast_2026_12/changes.py --undo      put the old season values back (tips, lines and sources stay)

Season values are in months.json. Stops if a value is neither the old one nor the new one: somebody changed it since, so look first.
Afterwards: tools/grade_sources.py, grade_tips.py, build_fish_guide.py, share_howto/build.py, build_species_docs.py. README.md has the method and limits.
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.join(HERE, "..", "..")
RULES, VALUES, GUIDE, TIPS, REVIEWS = (f"data/{n}.json" for n in ("hotspot-rules", "value-sources", "fish-guide", "expert-tips", "source-reviews"))
MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
NE = ["NE"]

# The spot card's own words on the season, where the general line is untrue here
SEASON_TEXT = {
    "weakfish": "Here all year. December to March is the best stretch in NOAA's dock interviews, in the river and just off the beach.",
    "gulf_kingfish": "Caught in every month here, winter too.",
}
SOURCES = [
    {"id": "src_jbc_sipler_20190419", "expert_ids": ["dave_sipler"], "type": "article", "title": "April 19 Weekend Fishing Report",
     "url": "https://jax-media-ditm.squarespace.com/weekend-fishing-report/april-19-weekend-fishing-report", "publisher": "Jacksonville Boat Club (Weekend Fishing Report)",
     "date": "2019-04-19", "read": "full", "note": "Read through a page reader twice, Dec 29, 2026, the lines used as quotes."},
    {"id": "src_flagler_ottlein_20070822", "expert_ids": ["rob_ottlein"], "type": "article", "title": "Snook season reopens (Flagler Fishing Charters blog)",
     "url": "https://flaglerfishing.blogspot.com/2007/08/snook-season-reopens-next-saturday-sept.html", "publisher": "Flagler Fishing Charters",
     "date": "2007-08-22", "read": "full", "note": "Read through a page reader twice, Dec 29, 2026. Old: 2007. Season dates there were not copied."},
]
EXPERT = {
    "id": "rob_ottlein", "name": "Capt. Rob Ottlein", "role": "inshore charter captain", "home_port": "Flagler Beach, FL", "known_for": ["common_snook"],
    "region_ids": NE, "links": [{"label": "blog", "url": "https://flaglerfishing.blogspot.com/2007"}], "identity_confidence": "high",
    "identity_note": "His own charter blog, 2007.", "city": "st_augustine",
    "permission": {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."},
    "owner_review": None,
}
S19, FC, OT = "src_jbc_sipler_20190419", "src_fs_ne_forecast_2026", "src_flagler_ottlein_20070822"
# id, who, source, fish, months, category, summary, claim, gear, status, note, supported by, place bound
T = [
    ("sipler_spanish_planer_spoon", "dave_sipler", S19, "spanish_mackerel", [4], "technique", "Spanish mackerel: a No. 1 planer and a small Clark spoon",
     "At the Mayport jetties he trolls a small Clark spoon behind a No. 1 planer, which digs deep. Don't troll the jetties with a spoon 100 ft back.",
     {"lure_or_bait": "Small Clark spoon", "other": "No. 1 planer"}, "agrees", "Another captain trolls small spoons for them too.", ["bump_spanish_clark_spoon"], False),
    ("bump_spanish_clark_spoon", "roger_bump", FC, "spanish_mackerel", [5], "technique", "May Spanish mackerel: Clark spoons just outside the inlets",
     "In mid May they school just outside the inlet mouths and take Clark spoons, cast or trolled.",
     {"lure_or_bait": "Clark spoon"}, "agrees", "Another captain trolls the same spoon at the jetties.", ["sipler_spanish_planer_spoon"], False),
    ("bump_croaker_deep_edges_shrimp", "roger_bump", FC, "atlantic_croaker", [8, 9], "location", "Croaker: shrimp on the bottom at the river's deep edges",
     "In August and September croaker are on the deeper drop-offs in the main river. Shrimp on the bottom is the main bait.",
     {"lure_or_bait": "Shrimp, dead or alive"}, "new_info", "One captain, in several weekly reports in 2026.", [], False),
    ("ottlein_snook_topwater_then_deep", "rob_ottlein", OT, "common_snook", [8, 9], "timing", "Flagler snook: topwater at daybreak, deeper plugs from about 9",
     "Around Flagler he starts at daybreak with topwater plugs, while snook feed near the surface, and changes to deeper plugs around 9 a.m.",
     {"lure_or_bait": "Topwater plug, then a deeper plug"}, "agrees", "A Homosassa captain also fishes topwater at first light.", ["william_toney_snook_creek_mouths"], False),
    ("ottlein_snook_live_shrimp_leader", "rob_ottlein", OT, "common_snook", [8, 9], "bait", "Flagler snook by day: a large live shrimp",
     "In daylight nothing beats a large live shrimp. He uses 30 lb leader by day and 40 to 50 lb at night by docks and bridges, fluorocarbon if possible.",
     {"leader": "30 lb by day, 40-50 lb at night", "lure_or_bait": "Large live shrimp"}, "agrees", "A Miami captain also uses live shrimp for snook.", ["abie_raymond_atl_snook_haulover_moving_tide"], False),
    ("ottlein_snook_palm_coast_docks", "rob_ottlein", OT, "common_snook", [8, 9], "location", "Flagler snook: Palm Coast canals, and lit docks at night",
     "Look under docks, along sea walls and near spillways in the Palm Coast canals. At night, lit docks and bridges, best where the light is closest to the water.",
     None, "agrees", "Captains elsewhere fish snook under dock lights at night.", ["ray_markham_night_snook_lights", "alan_sherman_atl_snook_tarpon_docklights"], True),
    ("bump_grouper_live_bait", "roger_bump", FC, "gag", [7], "bait", "July grouper: live pogies, croakers or mullet",
     "Live bait is best for grouper: pogies, croakers or mullet. He says grouper, not which kind.",
     {"lure_or_bait": "Live pogy, croaker or mullet"}, "agrees", "A Destin captain also uses live bait for gag.", ["kevin_lanier_gag_long_heavy_leader"], False),
]
ARTICLE = {"title": "Florida Sportsman: Northeast Florida Fishing Forecast (Capt. Roger Bump)", "url": "https://www.floridasportsman.com/editorial/forecasts-northeast/402043",
           "kind": "magazine", "read": "yes", "area": "florida", "note": "Read through a page reader twice, Dec 29, 2026, the sentences used as quotes. Weekly reports; the page changes. Reports used: Aug 21-23, Aug 27-30 and Sept 24-28, 2026."}
WATER = {"title": "NOAA dockside interviews 2005-2025 next to NOAA satellite sea temperature (OISST), worked out for this app",
         "url": "https://www.ncei.noaa.gov/products/optimum-interpolation-sst", "kind": "survey", "read": "yes", "area": "florida",
         "note": "tools/sw_bigbend_2026_12/water_temp.py. County and day, not the spot."}
# fish, list, months, text, sources
LINES = [
    ("weakfish", "year", [12, 1, 2, 3], "Best in Dec-Mar: anglers caught them on about 2% of trips in bays and rivers, against under 1% the rest of the year.", ["mrip"]),
    ("spanish_mackerel", "catch", [4], "At the Mayport jetties, troll a small Clark spoon behind a No. 1 planer. Keep it closer than 100 ft back.", ["tip:sipler_spanish_planer_spoon"]),
    ("spanish_mackerel", "catch", [5], "Schools just outside the inlets take Clark spoons, cast or trolled.", ["tip:bump_spanish_clark_spoon"]),
    ("atlantic_croaker", "catch", [8, 9], "Shrimp on the bottom at the deep edges of the main river.", ["ne_fs_2026"]),
    ("common_snook", "catch", [8, 9], "Around Flagler: topwater at daybreak, deeper plugs from about 9 a.m., or a large live shrimp in daylight.", ["tip:ottlein_snook_topwater_then_deep", "tip:ottlein_snook_live_shrimp_leader"]),
    ("common_snook", "look", [8, 9], "Palm Coast canals: under docks, along sea walls and by spillways. At night, docks with the light close to the water.", ["tip:ottlein_snook_palm_coast_docks"]),
    ("bluefish", "temp", [12, 1, 2], "December to February: anglers had them on 9% of bay and river trips with the ocean at 64-68\u00b0F, and 3% below 60.", ["oisst_mrip"]),
    ("gray_snapper", "temp", [12, 1, 2], "December to February: anglers had them on 5% of bay and river trips with the ocean at 68\u00b0F or more, and under 1% below 60.", ["oisst_mrip"]),
    ("atlantic_croaker", "temp", [12, 1, 2], "December to February: anglers had them on 4% of bay and river trips with the ocean at 64\u00b0F or more, and 1% below 60.", ["oisst_mrip"]),
    ("gag", "catch", [7], "Live pogies, croakers or mullet are best for grouper in July, a captain says. He doesn't name the kind.", ["tip:bump_grouper_live_bait"]),
]
DROP = {"weakfish": "Offshore and south for the cold months."}  # FWC's general line; NOAA's interviews here say the opposite


def load(name):
    with open(os.path.join(ROOT, name), encoding="utf-8") as h:
        return json.load(h)


def main():
    undo = "--undo" in sys.argv
    files = {n: load(n) for n in (RULES, VALUES, GUIDE, TIPS, REVIEWS)}
    before = {n: json.dumps(v) for n, v in files.items()}
    fish = {s["id"]: s for s in files[RULES]["species"]}
    for c in load("tools/northeast_2026_12/months.json"):
        s, m = fish[c["fish"]], MONTHS.index(c["month"])
        was, now = (c["new"], c["old"]) if undo else (c["old"], c["new"])
        have = s["season"]["NE"][m]
        if have not in (was, now):
            sys.exit(f"{c['fish']} {c['month']} is {have}, expected {was} or {now}: somebody changed it since, so look first")
        s["season"]["NE"][m] = now
        backed = files[VALUES]["fish"].setdefault(c["fish"], {}).setdefault("season", [])
        if not undo and "mrip" not in backed:
            backed.append("mrip")
    for f, text in SEASON_TEXT.items():
        ne = fish[f].setdefault("why_by_region", {}).setdefault("NE", {})
        if undo:
            ne.pop("season", None)
        else:
            ne["season"] = text
    if not undo:
        files[REVIEWS]["sources"].setdefault("ne_fs_2026", ARTICLE)
        files[REVIEWS]["sources"].setdefault("oisst_mrip", WATER)
        lib = files[TIPS]
        if not any(e["id"] == EXPERT["id"] for e in lib["experts"]):
            lib["experts"].append(EXPERT)
        have = {s["id"] for s in lib["sources"]}
        lib["sources"] += [s for s in SOURCES if s["id"] not in have]
        ids = {t["id"] for t in lib["tips"]} | {t[0] for t in T}
        have = {t["id"] for t in lib["tips"]}
        blank = dict.fromkeys(("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other"))
        for i, who, src, f, months, cat, summary, claim, gear, status, note, sup, bound in T:
            missing = [x for x in sup if x not in ids]
            if missing:
                sys.exit(f"{i}: unknown supporting tip {missing}")
            if i in have:
                continue
            tip = {"id": i, "expert_id": who, "source_ids": [src], "species": [f], "regions": NE, "where_note": None, "months": months, "category": cat,
                   "summary": summary, "claim": claim, "quote": None, "timestamp": None, "gear": {**blank, **gear} if gear else None, "depth_ft": None,
                   "evidence": "first_hand", "review": {"status": status, "note": note, "last_checked": "2026-12-29"},
                   "verification": {"science_support": [], "supported_by": sup, "contradicted_by": []}}
            if bound:
                tip["place_bound"] = True
            lib["tips"].append(tip)
        guide = files[GUIDE]["fish"]
        for f, text in DROP.items():
            guide[f]["year"] = [e for e in guide[f]["year"] if e["text"] != text]
        for f, part, months, text, src in LINES:
            rows = guide[f].setdefault(part, [])
            old = next((e for e in rows if e["text"] == text), None)
            if old:
                old["src"] = src
            else:
                rows.append({"months": months, "regions": NE, "text": text, "src": src})
    changed = [n for n, v in files.items() if json.dumps(v) != before[n]]
    print("Files changed:", ", ".join(changed) or "none")
    if "--check" in sys.argv:
        sys.exit(bool(changed))
    for n in changed:
        with open(os.path.join(ROOT, n), encoding="utf-8") as h:
            old = h.read()
        with open(os.path.join(ROOT, n), "w", encoding="utf-8") as h:
            h.write(json.dumps(files[n], indent=1, ensure_ascii=False) + ("\n" if old.endswith("\n") else ""))


main()
