#!/usr/bin/env python3
"""Captains from Alabama, Mississippi, Louisiana and Texas: tips (data/expert-tips.json), fish card lines (data/fish-guide.json),
slow-bite lines (data/slow-bite.json) and reasons a bay spot holds fish (data/inshore-rules.json).

    python3 -I tools/gulf_states_2026_12/add_tips.py      safe to run again: it only adds what is not there yet

tips.json holds the people, the pages and the tips. Every page was read twice (README.md). Our own words, each person credited.
No size, bag or season limits and no positions copied. Everything carries a state id (AL, MS, LA, TX), so the app shows none of it
until the map has that area. Then run tools/grade_sources.py, grade_tips.py, build_fish_guide.py, build_slow_bite.py and build_species_docs.py.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
DAY = "2026-12-29"
CITIES = ["alabama", "mississippi", "louisiana", "texas"]
ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}
WIN = [12, 1, 2]
WA, YF, BF, SW, RS, AJ, CO, KM, TT = "wahoo", "yellowfin_tuna", "blackfin_tuna", "swordfish", "red_snapper", "greater_amberjack", "cobia", "king_mackerel", "tripletail"
TR, RD, SH, PO, MG, GT, VS, BM, YE = "spotted_seatrout", "red_drum", "sheepshead", "florida_pompano", "gray_snapper", "gray_triggerfish", "vermilion_snapper", "blue_marlin", "yellowedge_grouper"
# state, fish, list, months, text, sources (ids without the gulf_ in front)
CARDS = [
    ("LA", WA, "look", WIN, "Platforms in 175-500 ft, a Venice captain says. Another wants water over 60°F and bait on the sounder.", ["ls_cold", "sfm_wahoo"]),
    ("LA", WA, "catch", WIN, "Diving plugs around the rigs at 7 to 9 knots. High speed hasn't paid off here for one Venice captain.", ["ls_cold", "sfm_wahoo"]),
    ("LA", WA, "catch", [2, 3], "Keep the boat moving when one hits. If another is coming, it's usually within 10 to 15 seconds.", ["ls_wahoo13"]),
    ("LA", YF, "look", [1], "15 to 30 miles south of South Pass in 200-400 ft, sometimes out to 1,000 ft. Look for bait balls.", ["ls_cold"]),
    ("LA", YF, "look", [5, 6], "A strong rip with a hard color change and no sargassum. One captain found big fish on one in 210 ft.", ["sws_marvel"]),
    ("LA", YF, "look", [], "Up-current of a floating rig, from 100 yards to a mile off.", ["sws_rigs"]),
    ("LA", YF, "catch", [5, 6], "On the rips: 10-14 inch hardtails hooked through the lips, bumped along in and out of gear.", ["sws_marvel"]),
    ("LA", BF, "look", WIN, "Around shrimp boats off Grand Isle, 10 to 20 lb fish. A bigger yellowfin shows up now and then.", ["ls_grandisle"]),
    ("LA", SW, "look", [6, 7, 8], "Ledge drops in 1,100-1,600 ft, with the bait about 200 ft off the bottom.", ["ms_summer"]),
    ("LA", SW, "catch", [], "Dead squid or eel, with the weight 100-150 ft above it. After the bite, wind hard instead of lifting the rod.", ["ls_fourchon", "ls_sword"]),
    ("LA", RS, "bigger", [5, 6], "A Fourchon captain gets his bigger ones in 80-90 ft or in 350-450 ft.", ["ls_snapper"]),
    ("LA", RS, "catch", [5, 6], "Chum with sardines or pogies and let the bait go with the current, no tension, until you see the fish eat.", ["ls_snapper"]),
    ("LA", MG, "catch", WIN, "A lot of chum to bring them up. In clear water, 6 ft of fluorocarbon no heavier than 20-30 lb.", ["ls_grandisle"]),
    ("LA", AJ, "catch", [], "20-24 oz of lead, a 12/0 or 13/0 circle hook and a live hardtail. Pull the fish away with the motors.", ["ls_aj"]),
    ("LA", CO, "catch", [5, 6], "Have one rod ready before you reach the rig. Some eat on the bottom, some come up to the boat.", ["ls_wdelta", "ls_fourchon"]),
    ("LA", TR, "when", WIN, "They won't bite much until the water moves. The bite may last a steady hour, then stop.", ["ls_grandisle"]),
    ("LA", TR, "catch", WIN, "A shrimp left on the bottom, moved about an inch every 5 to 10 seconds.", ["ls_grandisle"]),
    ("LA", SH, "when", [2], "They start to spawn at the Grand Isle rocks. Fiddler crabs, small crabs or shrimp.", ["ls_grandisle"]),
    ("AL", YF, "look", [12], "The 80-100 lb fish were 250-300 ft down under smaller ones, over 1,200-1,300 ft of water.", ["gdo_dec11"]),
    ("AL", YF, "catch", [], "Four or five live hardtails at different depths. If they feed but ignore heavy leader, drop to 40 or 50 lb or fly a kite.", ["gdo_jul17", "gdo_kite"]),
    ("AL", SW, "catch", [12], "Ignore the first taps. Wait until the line goes slack, with 18-22 lb of drag.", ["gdo_dec11"]),
    ("AL", YE, "look", [12], "One captain's steadiest deep drops are in 570-620 ft. No bite in about 45 seconds and he often moves.", ["gdo_dec11"]),
    ("AL", RS, "bigger", [6, 7], "A bigger bait on good structure: live ruby lips (grunts) or large hardtails.", ["gdo_jul17"]),
    ("AL", GT, "look", [3, 11], "In March 90-120 ft on bits of squid. In November good numbers in 120-140 ft.", ["gdo_mar20", "gdo_nov6"]),
    ("AL", VS, "catch", [12], "At night: few lights, squid on a two-hook rig, 20 to 30 minutes on a good spot.", ["gdo_dec11"]),
    ("AL", "red_grouper", "look", [8], "South and southeast of Orange Beach in about 70-165 ft.", ["gdo_aug7"]),
    ("AL", CO, "look", [4], "200-250 yards off the beach, running east from Perdido Pass. Get up high on a bright day and look for dark fish on white sand.", ["gdo_cobia"]),
    ("AL", CO, "catch", [10, 11], "Live croaker first, then cigar minnows or scaled sardines. Many eat near the bottom. Keep a lure rod ready.", ["gdo_oct23"]),
    ("AL", AJ, "catch", [], "Live ruby lips (grunts), big pinfish or hardtails. Or work a diamond jig up from the wreck.", ["gdo_aj"]),
    ("AL", TR, "look", [12], "6-15 ft around the Causeway and up in the Delta. Use a 3/8 oz jighead on the deeper ledges.", ["gdo_dec11"]),
    ("AL", TR, "catch", [7], "Light current: free-line a live croaker. Stronger current: a live shrimp under a slip cork.", ["gdo_jul17"]),
    ("AL", RD, "look", [11], "Bull reds at Dixie Bar, around Sand Island and on the beach from Fort Morgan to Gulf Shores. Look for birds.", ["gdo_nov20"]),
    ("AL", PO, "look", [12], "Current seams in Perdido Pass on an incoming tide, when clean Gulf water comes in.", ["gdo_dec4"]),
    ("AL", SH, "catch", [12], "Perdido Pass bridge: 1/2-1 1/2 oz Carolina rig, small hook, live shrimp or a fiddler crab.", ["gdo_dec4"]),
    ("AL", TT, "look", [7, 10], "Tide lines with logs, sticks and grass, on calm water. Run with the sun behind you.", ["gdo_jul3", "gdo_oct23"]),
    ("MS", TT, "year", [4, 5, 6, 7, 8, 9, 10], "Inshore from April, once the water is 70°F, until the first strong cold front. One captain likes July best.", ["sws_tripletail", "ms_hot"]),
    ("MS", TT, "look", [5, 6, 7, 8, 9, 10], "Buoys, channel markers and floating debris. In hard current, behind the piling.", ["ms_hot", "sws_tripletail"]),
    ("MS", TT, "catch", [], "Stop 20 to 25 yards down-current and flip a big shrimp under a cork past the fish.", ["ms_hot"]),
    ("MS", CO, "look", [6], "Medium fish at the rigs. One Biloxi captain anchors and chums on the bars for 60-80 lb ones.", ["ms_big"]),
    ("MS", CO, "catch", [9], "Live golden croakers or pinfish. Without live bait, don't expect one, a Biloxi captain says.", ["ms_sept"]),
    ("MS", YF, "look", [10], "Behind shrimp boats in 200-400 ft. Bonito come up first, then blackfin, then yellowfin.", ["ms_oct"]),
    ("MS", AJ, "look", [], "At least 50 miles south of Biloxi, in 200 ft or more, where the rigs start.", ["ls_aj"]),
    ("MS", MG, "catch", [6, 7, 8], "20 lb line and a 3/0 circle hook with a live pogie or croaker. Dead pogie? Hide the hook inside.", ["ms_summer"]),
    ("MS", TR, "look", [9], "Gulf side of Cat Island in 5-6 ft, just off the beach.", ["ms_sept"]),
    ("MS", TR, "catch", [6], "Ship Island rock piles and wrecks: a live croaker on a Carolina rig with 3 ft of leader.", ["ms_snapper"]),
    ("MS", PO, "look", [10], "The surf on the Gulf side of Horn and Ship islands.", ["ms_oct"]),
    ("TX", WA, "when", [1, 2], "The first two hours after sunrise, a Freeport captain says.", ["tsf_smack"]),
    ("TX", WA, "year", [1, 2], "Water of 68-70°F off Port Aransas as the bite builds through February.", ["sws_txwahoo"]),
    ("TX", WA, "look", [1, 2], "A big mark of bait on the up-current side of the rig. Troll three divers and a ballyhoo at 7 to 8 knots.", ["sws_txwahoo"]),
    ("TX", YF, "when", [11, 12, 1, 2], "At the deep rigs: dark to 10 pm, then better from 4 am to first light, under the platform's lights.", ["tsf_tuna"]),
    ("TX", YF, "catch", [11, 12, 1, 2], "Flyingfish scooped at the boat's lights with a long dip net are the best bait. Bring blue runners too.", ["tsf_tuna"]),
    ("TX", YE, "look", [11, 12, 1, 2], "Rocks in 600-750 ft off Freeport.", ["tsf_tuna"]),
    ("TX", RS, "bigger", WIN, "Heavier fish move onto the close rigs, wrecks and reefs in winter, two captains say.", ["sws_txsnapper"]),
    ("TX", KM, "catch", [6, 7, 8], "Drift sardines or ribbonfish. Not eating? Change speed or add weight first. Deep plugs come last.", ["tsf_kings"]),
    ("TX", KM, "look", [6, 7, 8], "Try both sides of the rig. It can be up-current today and down-current tomorrow.", ["tsf_kings"]),
    ("TX", CO, "catch", [6, 7, 8], "Just enough chum to hold them by the boat, then a live croaker or menhaden the size of the chum.", ["sws_livebait"]),
    ("TX", BM, "catch", [6, 7, 8], "Live blackfin caught at a deep rig at night, bump-trolled by day: one short, one long.", ["sws_livebait"]),
    ("TX", TR, "when", [1], "Midday on. The afternoon sun warms the shallows, a Port O'Connor guide says.", ["tsf_jan26"]),
    ("TX", TR, "look", [1], "Upper Laguna Madre below 55°F: channel edges over mud. Lower Laguna Madre: grass with sandy potholes.", ["tsf_jan26"]),
    ("TX", RD, "look", [1], "After a front drains the marsh, the drains and deeper guts around Matagorda.", ["tsf_jan26"]),
]
SLOW = [
    ("AL", YE, None, "No bite in about 45 seconds on a deep drop? One captain picks up and moves.", ["gdo_dec11"]),
    ("AL", VS, 20, "Give a good-looking spot 20 to 30 minutes at night, then go.", ["gdo_dec11"]),
    ("AL", TR, None, "Good spot slowed down? Rest it 15 minutes or more, then go back.", ["gdo_dec4"]),
    ("AL", YF, None, "Feeding behind the boat but not eating? Go to 40 or 50 lb leader or fly a kite. They may turn on later in the day.", ["gdo_jul17"]),
    ("AL", TT, None, "Won't commit? Slide the cork so the bait swims a little deeper.", ["gdo_aug7"]),
    ("LA", WA, None, "Jacks on the lines? Leave that rig.", ["sfm_wahoo"]),
    ("LA", WA, None, "Nobody home? Try more rigs. One Venice captain checks a bunch before he finds them.", ["ls_wahoo20"]),
    ("TX", TR, None, "No fish on this reef? Hop to the next shell with mullet on it.", ["tsf_five"]),
    ("TX", KM, None, "Not eating? Slow down, speed up or add weight. Deep plugs and fast lures come last.", ["tsf_kings"]),
]
# why a bay spot holds fish: fish, state, kind of place, text, sources
WHY = [
    (TR, "LA", "inlet", "The biggest trout sit at the end of the Grand Isle rocks, where the tide rolls around them and the water is deeper (Cole McCarty, Grand Isle, May).", ["ls_jetties"]),
    (TR, "LA", "hard_structure", "Jetties: inside on a falling tide, outside on a rising one, in the cleanest water (Captain Kirk Stansel, Hackberry).", ["ls_jetties"]),
    (TR, "LA", "channel_edge", "When a north wind drains the marsh, trout and reds gather in the deeper water (Captain Nick Rando, Delacroix, December).", ["ls_delacroix"]),
    (RD, "LA", "hard_structure", "High river water pushes reds down to the Venice jetties, where the deeper water is saltier (Captain Mike Frenette, Venice).", ["ls_jetties"]),
    (RD, "LA", "oyster", "A rising tide brings reds onto the oyster reefs and into the ponds. Work the reef edges (Captain Vince Theriot, Calcasieu Lake).", ["ls_calcasieu"]),
    (SH, "LA", "hard_structure", "Sheepshead start to spawn at the Grand Isle rocks in February (Captain Trampus Wagoner).", ["ls_grandisle"]),
    (SH, "AL", "docks", "In February, seawalls and wooden structure in 5 to 6 ft beat anything shallower (Captain Tanner Deas, Dauphin Island).", ["gdo_feb20"]),
    (RD, "AL", "docks", "Moving water around docks, points and piers carries the smell of a shrimp to reds. In August they bunch up on the edge of the shade (Captains Jay Rogers and Shane Traylor).", ["gdo_dec4", "gdo_aug7"]),
    ("southern_flounder", "AL", "docks", "When the water falls to a foot or two, flounder slide into pockets 4 to 8 ft deep by docks, rocks and seawalls (Captain Tanner Deas, October).", ["gdo_oct23"]),
    (PO, "AL", "inlet", "An incoming tide brings clean Gulf water into Perdido Pass. Pompano feed along the current seams (Captain Ben Knight, December).", ["gdo_dec4"]),
    (TT, "MS", "docks", "In hard current tripletail sit on the back side of a piling (Craig Brumfield, Mississippi Sound).", ["sws_tripletail"]),
    (TR, "TX", "hard_structure", "Clear Gulf water is saltier and brings trout to the Galveston jetties. Find the clearest water along the rocks (Captain Sharky Marquez).", ["sfm_texas"]),
    (TR, "TX", "seagrass", "Grass with bright sandy potholes holds most of the winter trout in the Lower Laguna Madre (Aaron Cisneros, Port Isabel).", ["tsf_jan26"]),
    (TR, "TX", "oyster", "Mullet gather on the shell reefs in winter. Hop from reef to reef until you find solid fish (Captain Lynn Smith, Port O'Connor).", ["tsf_five"]),
    (RD, "TX", "marsh_edge", "When a front drains the marsh, reds stack up in the drains and the deeper guts (Captain Glenn Ging, Matagorda, January).", ["tsf_jan26"]),
    (RD, "TX", "hard_structure", "Clear, saltier Gulf water brings reds to the Galveston jetties (Captain Sharky Marquez).", ["sfm_texas"]),
    (SH, "TX", "hard_structure", "Clear, saltier Gulf water brings sheepshead to the Galveston jetties (Captain Sharky Marquez).", ["sfm_texas"]),
]
FILES = ("expert-tips.json", "community-tips.json", "source-reviews.json", "fish-guide.json", "slow-bite.json", "inshore-rules.json")


def band(v, **more):
    return {"min": v[0], "max": v[1], **more} if v else None


def main():
    data = {n: json.load(open(os.path.join(ROOT, "data", n), encoding="utf-8")) for n in FILES}
    lib, com, reviews, guide, slow, bay = (data[n] for n in FILES)
    new = json.load(open(os.path.join(HERE, "tips.json"), encoding="utf-8"))
    n = 0

    def add(items, fresh):
        have = {x["id"] for x in items}
        fresh = [x for x in fresh if x["id"] not in have]
        items.extend(fresh)
        return len(fresh)

    for c in CITIES:
        if c not in lib["enums"]["city"]:
            lib["enums"]["city"].insert(lib["enums"]["city"].index("outside_fl"), c)
            n += 1
    first = {}
    for t in new["tips"]:
        first.setdefault(t["who"], new["sources"][t["src"]]["url"])
    n += add(lib["experts"], [{"id": i, "name": p["name"], "role": p["role"], "home_port": p["home_port"], "known_for": p["known_for"], "region_ids": p["region_ids"], "links": [{"label": "report", "url": first[i]}],
                               "identity_confidence": "high", "identity_note": p["note"], "city": p["city"], "permission": ASK, "owner_review": None} for i, p in new["people"].items()])
    # two people already in the library also fish Alabama
    for i in ("king_marchand", "dylan_kiene"):
        e = next(e for e in lib["experts"] if e["id"] == i)
        if "AL" not in e["region_ids"]:
            e["region_ids"].append("AL")
            n += 1
    # the pier writer already on file is the same person, so the two never count as two voices
    p = next(p for p in com["posters"] if p["id"] == "gdo_david_thornton")
    if p["expert_id"] is None:
        p["expert_id"], n = "david_thornton", n + 1
    read = "Read by page reader, Dec 29, 2026, and each tip checked against the page a second time. Limits stated there were not copied."
    n += add(lib["sources"], [{"id": i, "expert_ids": s["captains"], "type": "article", "title": s["title"], "url": s["url"], "publisher": s["publisher"], "date": s["date"], "read": "full", "note": read} for i, s in new["sources"].items()])
    for i, s in new["sources"].items():
        if i not in reviews["sources"]:
            reviews["sources"][i], n = {"title": f"{s['publisher']}: {s['title']}", "url": s["url"], "kind": "magazine", "read": "yes", "area": "southeast"}, n + 1
    n += add(lib["tips"], [{"id": t["id"], "expert_id": t["who"], "source_ids": [t["src"]], "species": t["species"], "regions": t["regions"], "where_note": t["where_note"], "months": t["months"], "category": t["category"],
                            "summary": t["summary"], "claim": t["claim"], "quote": None, "gear": None, "depth_ft": band(t["depth_ft"], of="bottom"),
                            **({"water_temp_f": band(t["water_temp_f"])} if t["water_temp_f"] else {}), **({"troll_knots": band(t["troll_knots"])} if t["troll_knots"] else {}),
                            **({"depends_on": t["depends_on"]} if t.get("depends_on") else {}), **({"place_bound": True} if t.get("place_bound") else {}),
                            "evidence": t["evidence"], "review": {"status": t["status"], "note": t["note"], "last_checked": DAY},
                            "verification": {"science_support": [], "supported_by": t["supported_by"], "contradicted_by": t["contradicted_by"]}, "timestamp": None} for t in new["tips"]])

    def line(where, e):
        if any(x["text"] == e["text"] for x in where):
            return 0
        where.append(e)
        return 1

    ids = lambda s: ["gulf_" + x for x in s]
    for s in [x for row in CARDS + SLOW + WHY for x in ids(row[-1])]:
        assert s in reviews["sources"], s
    for state, fish, key, months, text, s in CARDS:
        n += line(guide["fish"][fish].setdefault(key, []), {**({"months": months} if months else {}), "regions": [state], "text": text, "src": ids(s)})
    for state, fish, mins, text, s in SLOW:
        n += line(slow["slow"].setdefault(fish, []), {"regions": [state], **({"moveMin": mins} if mins else {}), "text": text, "src": ids(s)})
    for fish, state, kind, text, s in WHY:
        r = bay["species"][fish]
        assert kind in r["affinity"], (fish, kind)
        here = r.setdefault("why_by_region", {}).setdefault(state, {})
        if here.get(kind) != text:
            here[kind], n = text, n + 1
        for x in ids(s):
            if x not in r["sources"]:
                r["sources"].append(x)
    print(f"{len(new['people'])} people, {len(new['sources'])} pages, {len(new['tips'])} tips, {len(CARDS)} card lines, {len(SLOW)} slow-bite lines, {len(WHY)} bay reasons; {n} changes made this time")
    if n:
        for name, d in data.items():
            path = os.path.join(ROOT, "data", name)
            with open(path, encoding="utf-8") as f:
                end = "\n" if f.read().endswith("\n") else ""
            with open(path, "w", encoding="utf-8") as f:
                f.write(json.dumps(d, indent=1, ensure_ascii=False) + end)


if __name__ == "__main__":
    main()
