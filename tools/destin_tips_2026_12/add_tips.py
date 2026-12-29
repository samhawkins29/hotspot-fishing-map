#!/usr/bin/env python3
"""Destin and Panhandle know-how: captain tips (data/expert-tips.json), writer and shop tips (data/community-tips.json), fish card lines
(data/fish-guide.json) and slow-bite lines (data/slow-bite.json).

    python3 -I tools/destin_tips_2026_12/add_tips.py      safe to run again: it only adds what is not there yet

tips.json holds the 164 tips. Each was read on its page once, then checked against the page again by a reader who did not write it (README.md).
Our own words, each person credited. No size, bag or season limits copied.
Then run tools/grade_sources.py, grade_tips.py, build_fish_guide.py, build_slow_bite.py and build_species_docs.py.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
DAY = "2026-12-29"
ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}
MARLIN = "https://www.marlinmag.com/tournaments/"
RODEO = "https://destinfishingrodeo.org/wp-content/uploads/2024/10/2022-Overall-From-PROGRAM.pdf"

# id: name, role, home port, known for, how we know, how sure, [wins checked in published results]
PEOPLE = {
    "blake_hunter": ("Blake Hunter", "surf guide (Reel30A)", "30A, FL", ["florida_pompano"], "Named with this business in Great Days Outdoors' weekly report, 2026.", "high", []),
    "derrick_dover": ("Derrick Dover", "private boat angler (Muscle Memories)", "Okaloosa County, FL", ["wahoo"], "Named by Sport Fishing magazine for the 101 lb fish.", "medium",
                      [("Destin Fishing Rodeo, private boat", 2022, "wahoo", RODEO, "101.0 lb, first in the private boat division on the Rodeo's own winners list. The list says Oct 7, the magazine Oct 1.")]),
    "corky_decker": ("Corky Decker", "offshore angler and writer", "Destin, FL", ["blue_marlin", "cobia"], "Writes about his own trips from Destin in Florida Sportsman, 2011 and 2013.", "high", []),
    "chase_lake": ("Capt. Chase Lake", "tournament captain (Team Supreme)", "Destin, FL", ["blue_marlin"], "Gulf Coast Captain of the Year 2024, InTheBite.", "high",
                   [("Emerald Coast Blue Marlin Classic, top release boat", 2024, "blue_marlin", MARLIN + "emerald-coast-blue-marlin-classic-results-2024/", "Team Supreme, seven blue marlin.")]),
    "gary_jarvis": ("Capt. Gary Jarvis", "charter captain (Back Down 2)", "Destin, FL", ["yellowedge_grouper"], "Salt Water Sportsman, 2010.", "high", []),
    "pat_huggins": ("Pat Huggins", "pier angler", "Panhandle piers, FL", ["king_mackerel"], "Named and pictured at Navarre in Florida Sportsman, 2011.", "medium", []),
    "brent_romiti": ("Capt. Brent Romiti", "captain (Blue Water Outriggers)", "Port St. Joe, FL", ["red_snapper"], "Florida Sportsman, 2011.", "high", []),
    "sean_kelly": ("Capt. Sean Kelly", "charter captain (Total Package)", "Pensacola, FL", ["red_snapper"], "Florida Sportsman, 2012.", "high", []),
    "scott_robson": ("Capt. Scott Robson", "charter captain (Phoenix)", "Destin, FL", ["red_snapper"], "Florida Sportsman, 2012.", "high", []),
    "bj_burkett": ("Capt. B.J. Burkett", "charter captain (Hooked Up)", "Panama City Beach, FL", ["red_snapper"], "Florida Sportsman, 2012.", "high", []),
    "pat_dineen": ("Capt. Pat Dineen", "charter captain (Flyliner Charters)", "Shalimar, FL", ["cobia"], "Game & Fish, 2010. Home port from a local charter listing.", "high", []),
    "nathan_chennaux": ("Capt. Nathan Chennaux", "inshore captain", "Panama City Beach, FL", ["sheepshead", "red_drum", "spotted_seatrout"], "Writes the monthly fishing report on Visit Panama City Beach.", "high", []),
    "rich_walker": ("Capt. Rich Walker", "bay guide", "Destin, FL", ["spotted_seatrout"], "Night Hawk Publications journal. The page has no date.", "medium", []),
    "matt_parramore": ("Capt. Matt Parramore", "charter captain", "Panama City, FL", ["king_mackerel", "dolphinfish"], "Sport Fishing magazine, 2024. The trip left from Panama City Marina.", "medium", []),
    "dylan_kiene": ("Dr. Dylan Kiene", "flounder angler and jig maker (Dr. Doormat Customs)", "Pensacola to Panama City, FL", ["southern_flounder"], "Great Days Outdoors' weekly report, 2026. Sells jigs.", "medium", []),
}
# id: name, kind, community, home area, note, sells
POSTERS = {
    "fs_dave_lear": ("Dave Lear", "writer", "florida_sportsman", "panhandle", "Byline on the article.", None),
    "fs_ed_mashburn": ("Ed Mashburn", "writer", "florida_sportsman", "panhandle", "Byline on the article.", None),
    "fs_frank_sargeant": ("Frank Sargeant", "writer", "florida_sportsman", "statewide", "Byline on the article.", None),
    "marlin_leland_stevens": ("Leland Stevens", "writer", "marlin_magazine", "unknown", "Byline on the article.", None),
    "gdo_david_thornton": ("David Thornton", "writer", "great_days", "outside_fl", "Byline on the article. Covers Alabama and Panhandle piers.", None),
    "scuba_becca_hurley": ("Becca Hurley", "writer", "scuba_diving", "unknown", "Byline on the article: a Destin lionfish trip.", None),
    "bwo_jeremiah_beasley": ("Jeremiah Beasley", "store", "bluewater_outriggers", "panhandle", "Signs the shop's weekly report.", "sells tackle"),
    "sfm_john_felsher": ("John N. Felsher", "writer", "sport_fishing", "unknown", "Byline on the article.", None),
}
R = "Opened by the page reader on Dec 29, 2026 without a refusal. Terms page not read. Facts only, in our own words."
COMMUNITIES = {
    "marlin_magazine": ("Marlin magazine", "magazine", "https://www.marlinmag.com/", "statewide"),
    "great_days": ("Great Days Outdoors", "magazine", "https://greatdaysoutdoors.com/", "panhandle"),
    "scuba_diving": ("Scuba Diving magazine", "magazine", "https://www.scubadiving.com/", "statewide"),
    "bluewater_outriggers": ("BlueWater Outriggers (Port St. Joe tackle store)", "store", "https://www.bluewateroutriggers.com/", "panhandle"),
    "sport_fishing": ("Sport Fishing magazine", "magazine", "https://www.sportfishingmag.com/", "statewide"),
}
WIN, SPR, FALL = [12, 1, 2], [3, 4, 5], [9, 10, 11]
BF, KM, MA, WA, CO, RS, VS, SC = "blackfin_tuna", "king_mackerel", "dolphinfish", "wahoo", "cobia", "red_snapper", "vermilion_snapper", "scamp"
GG, RG, AJ, GT, MG, RD, TR, SM = "gag", "red_grouper", "greater_amberjack", "gray_triggerfish", "gray_snapper", "red_drum", "spotted_seatrout", "spanish_mackerel"
PO, TA, SH, BD, SF, GF = "florida_pompano", "tarpon", "sheepshead", "black_drum", "southern_flounder", "gulf_flounder"
# fish, list, months, text, sources (ids without the pan_ in front)
GUIDE = [
    (WA, "look", [], "A Destin-area captain gets most of his in 200-450 ft: the shelf edge, the Knuckle and the Nipple, near structure that holds bait.", ["gdo_wahoo"]),
    (WA, "temp", [2, 3], "A Destin-area captain wants 70°F or warmer in February and March, just outside the 70-degree break.", ["gdo_wahoo"]),
    (WA, "catch", [], "Slow works too: 6 to 8 knots with four lines, a diving plug on one corner and skirted ballyhoo on the rest. Wire of 175-275 lb on the plug.", ["gdo_slow_wahoo"]),
    (WA, "catch", [3], "In March, check the FADs with plugs on the corners and lure-and-ballyhoo rigs. Keep the boat moving when one hits.", ["gdo_mar20"]),
    (WA, "bigger", [10], "October is Rodeo time in Destin. The 2022 winner, 101 lb, came trolling 30 miles southwest after a slow bottom bite.", ["sfm_dover", "rodeo_2022"]),
    (KM, "year", [4, 5], "First ones at the piers in April, a pier regular says. A Destin captain counts on boat kings by mid to late May.", ["fs_pier_kings", "gdo_may1"]),
    (KM, "look", [9], "Live bottom in 100-120 ft off Pensacola in mid September, before the run near the beach.", ["gdo_sep18"]),
    (KM, "catch", [], "Off the pier: a fresh cigar minnow or threadfin, 27-30 lb bare steel wire, a No. 1 or 2 hook, and 300 yards of 15-20 lb line.", ["fs_pier_kings"]),
    (KM, "bigger", [], "Live runners hung from a kite are one Panama City captain's pick for big kings.", ["sfm_pcb"]),
    (MA, "look", [6], "Big grass patches, and 500 ft or more, a Destin captain says. Work the open sides and corners.", ["gdo_jun12", "gdo_jun19"]),
    (MA, "catch", [6, 7], "Too much grass to troll? Run to the big patches and pitch live bait on every side. Give it time to draw them out.", ["gdo_jun5", "gdo_jun12"]),
    (MA, "catch", [10], "Picky fish: 6 ft of 20 lb fluorocarbon, a small circle hook and a lively sardine. Toss a few live baits to hold the school.", ["gdo_oct2"]),
    (BF, "catch", [10, 11], "A Destin captain sets two staggered flat lines and one deeper bait, on about 40 lb fluorocarbon, with a popper ready to cast.", ["gdo_oct30"]),
    ("swordfish", "catch", [], "A Destin-area captain's first bait is a fresh bonito strip, with 18-20 lb of drag while he waits.", ["gdo_sword", "gdo_jul10"]),
    ("swordfish", "when", [7], "Morning and afternoon beat midday on a Destin captain's July trips.", ["gdo_jul10"]),
    ("yellowedge_grouper", "catch", [], "Mackerel fillet on a circle hook in 500-700 ft fed one Destin boat, at rigs about two hours out.", ["sws_jarvis"]),
    ("blue_marlin", "look", [], "The thickest weed line you can find near a break around 80°F. A Destin angler finds the best water often starts about 40 miles out.", ["fs_billfish"]),
    ("blue_marlin", "catch", [], "A Destin tournament captain marks the fish, gets close, then puts out a live bonito or small blackfin.", ["itb_tales"]),
    ("white_marlin", "year", [9, 10], "White marlin season off Destin. October is the peak for numbers, two writers say.", ["marlin_destin", "fs_lear"]),
    (CO, "temp", [4], "67-69°F in late April was the peak for one Destin crew.", ["fs_cobia"]),
    (CO, "look", [3, 4], "From just off the sandbar in 8 ft to half a mile out in 50-60 ft.", ["fs_cobia"]),
    (CO, "catch", [3, 4, 5], "A live eel first, two Destin-area anglers say. Carry a live pinfish or mullet too, for fish that turn it down.", ["fs_cobia", "gf_cobia"]),
    (RS, "bigger", [], "Fish above the pack: the bigger ones ride higher, a captain says. Another got a 31-pounder on a whole mackerel fished up off the bottom.", ["fs_big_snapper", "gdo_jun5"]),
    (RS, "bigger", [], "The biggest bait you can: a hand-size hardtail or a very big pinfish, a Destin captain says.", ["fs_big_snapper"]),
    (RS, "catch", [6, 7], "Busy public spots: 40-50 lb fluorocarbon. Toss sardine chunks until they eat, then hide the hook in one and let it drift back.", ["gdo_jul3"]),
    (RS, "look", [12], "Low natural bottom in 70-100 ft as the water cools. Swim a 1 oz soft-plastic jig up about 20 ft, then let it fall.", ["gdo_dec11"]),
    (RS, "look", [], "Off Mexico Beach most spots are in 45-60 ft, 3 to 6 miles out.", ["fs_romiti"]),
    (VS, "catch", [], "Three-hook rigs with bits of mackerel or squid. For bigger ones, a single hook and a larger bait.", ["gdo_may15"]),
    (VS, "catch", [5, 6, 7, 8], "Stop the bait where you mark them, not always on the bottom. Tough bite? Drop from 40 lb leader to 25 or 30.", ["gdo_may8", "gdo_aug7"]),
    (SC, "look", [5, 6, 7], "Off Pensacola they start around 170 ft. In July, scattered limestone in 200-220 ft.", ["gdo_may8", "gdo_jul17"]),
    (SC, "look", WIN, "In winter some come in to 75-90 ft off Panama City. A small soft plastic on a 1/2-3/4 oz jig takes them.", ["gdo_jan9"]),
    (GG, "catch", [9], "A Destin captain's rig: 6-8 oz Carolina rig, 5-6 ft of 60 lb leader and a medium live pinfish, right on the bottom.", ["gdo_sep18"]),
    (RG, "catch", [], "Dead bait is fine, often better than a lively one, a Destin captain says. Keep it within 5 or 6 ft of the bottom.", ["gdo_jan23", "gdo_mar27"]),
    (RG, "look", [5], "Natural bottom in about 100 ft or less, a Pensacola captain says.", ["gdo_may8"]),
    (AJ, "catch", [9], "Fish a lively bait up high on 8-10 ft of leader. If they show halfway down, start well above them.", ["gdo_sep18", "gdo_sep4"]),
    (AJ, "bigger", [], "One large live hardtail. Small baits and jigs on the close reefs mostly bring small ones.", ["gdo_sep18"]),
    (GT, "catch", [], "Hold the bait off the bottom, where the pecking starts. One captain likes 15-20 ft up for big ones.", ["gdo_aug7", "gdo_trigger"]),
    (GT, "bigger", [], "One small hook on 4-5 ft of 25-40 lb leader with a long, slim strip of fish, instead of a two-hook rig.", ["gdo_trigger"]),
    (MG, "look", FALL, "The Destin and Mid-Bay bridges, the jetties and the deeper docks.", ["gdo_oct23", "gdo_sep18"]),
    (MG, "look", [3], "Bigger wrecks in 65-90 ft off Pensacola.", ["gdo_mar13"]),
    (MG, "catch", [], "Over wrecks in light current: chum, and let a small mackerel chunk drift back on 30-40 lb fluorocarbon. If they won't eat, go to 20 lb and a 1/0 hook.", ["fs_mangrove"]),
    (RD, "when", [8, 9, 10, 11], "Bridges and passes on an outgoing tide, three captains and guides say.", ["vpcb_aug26", "gdo_oct23", "gdo_oct30"]),
    (RD, "when", [1], "Bull reds under the Three Mile Bridge lights on a falling tide.", ["gdo_jan9"]),
    (RD, "look", [12], "At dead low they stack on small drops, where inches of water turn to 3-4 ft. They go back up shallow as the tide moves.", ["gdo_dec12_2025"]),
    (RD, "catch", [5, 6, 7, 8, 9, 10], "Thick grass: weedless paddle tail. Thinner grass: gold spoon. Mud: jig head. Spooky fish on a flat: topwater.", ["gdo_may15"]),
    (TR, "look", [3], "Deeper bayous around Destin, 5-8 ft. Free-line a tail-hooked live shrimp on 12 lb leader.", ["gdo_mar13"]),
    (TR, "look", [6, 7, 8], "Grass flats in 4-6 ft in early summer. In August 2-5 ft of grass, points and creek mouths, and about 12 ft down for some big ones.", ["gdo_jun26", "vpcb_aug26", "gdo_aug7"]),
    (TR, "catch", [], "Drift Choctawhatchee Bay grass with the motor off and let 2 in live menhaden swim free. Aim for holes and points in the grass.", ["nh_walker"]),
    (SM, "look", [4, 5], "Destin Bridge and the bay's south side, where flats fall into 5-12 ft. Troll a small Clarkspoon with a little weight.", ["gdo_apr10", "gdo_may15"]),
    (SM, "look", [9, 10], "Grass meeting sand in 4-8 ft, and edges that drop from 3 ft to 6-15 ft.", ["gdo_sep4", "gdo_oct23"]),
    (SM, "catch", [9, 10], "Toss live bait where grass meets sand and give it 10-15 minutes. One guide uses 3 ft of 40 lb fluorocarbon, not wire.", ["gdo_sep4"]),
    (TA, "year", [6, 7], "Passing Panama City Beach from about mid-June to mid-July, a captain says.", ["vpcb_jun25"]),
    (TA, "look", [6, 7, 8], "Just outside the second sandbar. Calm days, near a color change, in 20-25 ft or less.", ["fs_tarpon", "gdo_jul3"]),
    (TA, "catch", [6, 7, 8], "Get ahead and let them come to you: running at them spooks them. Live bait on a 7/0 hook and 60 lb leader.", ["fs_tarpon", "gdo_tarpon"]),
    (PO, "temp", [3, 4], "The beach bite gets steady at about 68°F. Late March fish show farther east first, a 30A guide says.", ["gdo_mar27"]),
    (PO, "look", [], "At low tide, find a beach that drops off fast past the bar. A cut with moving water is worth an hour.", ["gdo_aug7"]),
    (PO, "when", [9], "7:00 to 8:30 am, mostly outside the bar in darker blue water.", ["gdo_sep4"]),
    (PO, "when", [5], "South or southeast wind brings them close to the beach. After a front they go deeper.", ["gdo_may1"]),
    (PO, "catch", [10, 11], "In the bay and pass: hop a 3/8 oz pink and chartreuse jig about a foot off the bottom, with a small teaser fly above it.", ["gdo_oct30"]),
    (SH, "when", [12, 1, 2, 3, 4], "Around the change of tide, two captains say: the end of one tide into the start of the next.", ["gdo_dec11", "vpcb_apr26"]),
    (SH, "catch", [3, 4], "At the jetties: shrimp or fiddler crab on a No. 2 circle hook with only a split shot.", ["vpcb_apr26"]),
    (BD, "look", [1], "In the surf: deep pockets between the first and second bars, at midday once the sun has warmed the water.", ["gdo_jan23"]),
    (BD, "catch", [3, 4], "From the beach: half a crab.", ["gdo_mar27"]),
    (BD, "look", [6, 7], "Bay bridges and deeper docks in 6-12 ft.", ["gdo_jun26"]),
    ("tripletail", "look", [4, 5, 6, 7, 8, 9, 10], "Around Apalachicola Bay: buoys, bridge pilings and crab trap floats. Come in quietly from upwind.", ["sfm_forgotten"]),
]
for f in (SF, GF):
    GUIDE += [(f, "catch", [2], "Drag a 2-3 oz jig slowly with a strip of bonito. At the thump, reel tight and lift until you feel weight, then set.", ["gdo_feb6"]),
              (f, "catch", [12], "Small live herring, 1-2 oz Carolina rig, and a Kahle or J-hook. A Destin captain hooks more flounder on those than on circles.", ["gdo_dec11"])]
SLOW = [
    (WA, 30, "Got one bite and then nothing for 30 minutes? A Destin-area captain moves on.", ["gdo_wahoo"]),
    (VS, None, "Bite died on a big patch of natural bottom? Move 50 to 100 yards before you leave it.", ["gdo_jul17"]),
    (VS, 15, "Nothing in 10 to 15 minutes? Next spot. After three or four dead ones, a Destin captain runs 5 to 10 miles.", ["gdo_aug7"]),
    (GT, None, "No bites felt in the first six seconds? Your hook is probably bare. Check it.", ["gdo_trigger"]),
    (AJ, None, "Fish marked but not eating? Bring the bait up well above them.", ["gdo_sep4"]),
    (MG, None, "They see the line. Go to 20 lb fluorocarbon and a 1/0 hook.", ["fs_mangrove"]),
    (MA, None, "Following but not eating? Go to 20 lb fluorocarbon and a small circle hook with a lively bait.", ["gdo_oct2"]),
    (SM, 5, "Trolling or chumming in the bay? Give a spot about 5 minutes, then try the next.", ["gdo_sep4"]),
    (PO, 30, "Still water: move after 20 to 30 minutes. Current through a cut: stay an hour.", ["gdo_aug7"]),
    (RD, 10, "School moved off? Anchor and wait 5 to 10 minutes instead of chasing it.", ["gdo_sep4"]),
    (TR, None, "Clear, shallow water and spooky fish? Go to 12 lb leader and a 2 in shrimp lure.", ["gdo_may1"]),
    (CO, None, "Won't take the eel? Show it a live pinfish or mullet.", ["gf_cobia"]),
]
KIND = {"pan_bwo_dec26": "store"}
GEAR = ("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other")
FILES = ("expert-tips.json", "community-tips.json", "source-reviews.json", "fish-guide.json", "slow-bite.json")


def main():
    data = {n: json.load(open(os.path.join(ROOT, "data", n), encoding="utf-8")) for n in FILES}
    lib, com, reviews, guide, slow = (data[n] for n in FILES)
    new = json.load(open(os.path.join(HERE, "tips.json"), encoding="utf-8"))
    n = 0

    def add(items, fresh):
        have = {x["id"] for x in items}
        fresh = [x for x in fresh if x["id"] not in have]
        items.extend(fresh)
        return len(fresh)

    src = {i: s for i, s in new["sources"].items()}
    first = {}
    for t in new["tips"]:
        first.setdefault(t["who"], src[t["src"]]["url"])
    n += add(lib["experts"], [{"id": i, "name": name, "role": role, "home_port": port, "known_for": known, "region_ids": ["PAN"], "links": [{"label": "report", "url": first[i]}],
                               "identity_confidence": sure, "identity_note": note, "city": "panhandle", "permission": ASK, "owner_review": None,
                               **({"wins": [dict(zip(("event", "year", "species", "url", "note"), w)) for w in wins]} if wins else {})}
                              for i, (name, role, port, known, note, sure, wins) in PEOPLE.items()])
    # a page already in the library keeps its entry; new people on it are added to it
    for i, s in src.items():
        old = next((x for x in lib["sources"] if x["id"] == i), None)
        if old:
            more = [w for w in s["captains"] if w not in old["expert_ids"]]
            old["expert_ids"] += more
            n += len(more)
    read = "Read by page reader, Dec 29, 2026, and each tip checked a second time. Limits stated there were not copied."
    n += add(lib["sources"], [{"id": i, "expert_ids": s["captains"], "type": "article", "title": s["title"], "url": s["url"], "publisher": s["publisher"], "date": s["date"], "read": "full", "note": read}
                              for i, s in src.items() if s["captains"]])
    if "Hotza" in next(e["name"] for e in lib["experts"] if e["id"] == "mark_hotza"):
        e = next(e for e in lib["experts"] if e["id"] == "mark_hotza")
        e["name"], n = "Capt. Mark Hotze", n + 1
        e["known_for"] = e["known_for"] + ["tarpon"]
        e["identity_note"] += " Great Days Outdoors (2024) spells the name Hotze."
    n += add(com["communities"], [{"id": i, "name": name, "kind": kind, "url": url, "city": city, "region_ids": ["PAN"], "access": "ok", "terms_note": R, "note": "Used for Panhandle how-to, Dec 2026."}
                                  for i, (name, kind, url, city) in COMMUNITIES.items()])
    n += add(com["posters"], [{"id": i, "handle": name, "name": name, "kind": kind, "community_ids": [c], "city": city, "region_ids": ["PAN"], "links": [first[i]], "identity_confidence": "high",
                               "identity_note": note, "conflict_of_interest": sells, "expert_id": None} for i, (name, kind, c, city, note, sells) in POSTERS.items()])
    n += add(com["sources"], [{"id": "src_" + i, "poster_ids": s["writers"], "community_id": POSTERS[s["writers"][0]][2], "type": "store_report" if i in KIND else "article", "title": s["title"], "url": s["url"],
                               "publisher": s["publisher"], "date": s["date"], "read": "full", "note": read} for i, s in src.items() if s["writers"]])
    for i, s in src.items():
        reviews["sources"].setdefault(i, {"title": f"{s['publisher']}: {s['title']}", "url": s["url"], "kind": KIND.get(i, "magazine"), "read": "yes", "area": "florida"})
    reviews["sources"].setdefault("pan_rodeo_2022", {"title": "Destin Fishing Rodeo: 2022 overall winners", "url": RODEO, "kind": "report", "read": "yes", "area": "florida"})

    def tip(t, extra):
        return {"id": t["id"], **extra, "species": t["species"], "regions": t["regions"], "where_note": t["where_note"], "months": t["months"], "category": t["category"], "summary": t["summary"],
                "claim": t["claim"], "quote": None, "gear": {k: t["gear"].get(k) for k in GEAR} if t["gear"] else None, "depth_ft": {"min": t["depth_ft"][0], "max": t["depth_ft"][1], "of": "bottom"} if t["depth_ft"] else None,
                "evidence": t["evidence"], "review": {"status": t["status"], "note": t["note"], "last_checked": DAY},
                "verification": {"science_support": [], "supported_by": t["supported_by"], "contradicted_by": t["contradicted_by"]}}

    n += add(lib["tips"], [{**tip(t, {"expert_id": t["who"], "source_ids": [t["src"]]}), "timestamp": None} for t in new["tips"] if not t["community"]])
    fresh = []
    for t in new["tips"]:
        if t["community"]:
            x = tip(t, {"poster_id": t["who"], "source_ids": ["src_" + t["src"]]})
            x.update(water_temp_f=None, troll_knots=None, report_date=src[t["src"]]["date"], replies_agree=None, replies_disagree=None, note=None)
            x["verification"]["catch_log"] = None
            fresh.append(x)
    n += add(com["tips"], fresh)

    def line(where, e):
        if any(x["text"] == e["text"] for x in where):
            return 0
        where.append(e)
        return 1

    ids = lambda s: ["pan_" + x for x in s]
    for s in [x for row in GUIDE + SLOW for x in ids(row[-1])]:
        assert s in reviews["sources"], s
    for fish, key, months, text, s in GUIDE:
        n += line(guide["fish"][fish].setdefault(key, []), {**({"months": months} if months else {}), "regions": ["PAN"], "text": text, "src": ids(s)})
    for fish, mins, text, s in SLOW:
        n += line(slow["slow"].setdefault(fish, []), {"regions": ["PAN"], **({"moveMin": mins} if mins else {}), "text": text, "src": ids(s)})
    print(f"{len(PEOPLE)} people, {len(POSTERS)} writers and shops, {len(new['tips'])} tips, {len(GUIDE)} card lines, {len(SLOW)} slow-bite lines; {n} changes made this time")
    if n:
        for name, d in data.items():
            path = os.path.join(ROOT, "data", name)
            with open(path, encoding="utf-8") as f:
                end = "\n" if f.read().endswith("\n") else ""
            with open(path, "w", encoding="utf-8") as f:
                f.write(json.dumps(d, indent=1, ensure_ascii=False) + end)


if __name__ == "__main__":
    main()
