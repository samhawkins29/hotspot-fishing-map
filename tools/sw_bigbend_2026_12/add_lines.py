#!/usr/bin/env python3
"""Put Gulf captains' advice and the best months on the fish cards (data/fish-guide.json) and in the slow-bite help (data/slow-bite.json)
for Southwest Florida and the Big Bend.

Applied once on 2026-12-29, after add_tips.py and tools/grade_tips.py. It refuses to run again: edit the JSON files from now on, then
run tools/build_fish_guide.py and tools/build_slow_bite.py. A line rests on graded tips where they pass (C or better), else on the published
article itself, graded like a magazine article (C). Months lines come from best_months.py and were only used when both halves of
2015-2025 agree. Every line is held to its own area, so no other area's card changes.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SF, FS = "https://www.sportfishingmag.com/?p=", "https://www.floridasportsman.com/editorial/"
READ = "Read through a page summary Dec 29, 2026, the lines used read as quotes."
PAGES = {
    "swbb_crystal_river": ("Sport Fishing: Crystal River saltwater fishing (Capts. Clay Shidler, Zack Hoffman, Don Chancey, G.T. Cox, Dan Clymer)", SF + "45285"),
    "swbb_cedar_key": ("Sport Fishing: Cedar Key inshore fishing (Chris Woodward)", SF + "47632"),
    "swbb_st_marks": ("Sport Fishing: Florida's Forgotten Coast (Leif Lundquist, St. Marks)", SF + "61960"),
    "swbb_snappers": ("Florida Sportsman: snapper species offshore (Capts. Dylan Hubbard and Clay Shidler)", FS + "offshore-fishing-snapper-species/526885"),
    "swbb_black_drum": ("Florida Sportsman: black drum at the Tampa Bay bridges (Capt. Eli Rico, Brent Schirmer)", FS + "fishing-black-drum/470821"),
    "swbb_steps": ("Marlin: billfishing along Florida's west coast (Sam White)", "https://www.marlinmag.com/?p=41628"),
    "swbb_hubbards": ("Hubbard's Marina fishing report, April 19, 2026 (Capt. Dylan Hubbard)", "https://hubbardsmarina.com/?p=21371"),
}


def tip(*ids):
    return ["tip:" + i for i in ids]


BB, SW, M = ["BIGBEND"], ["SW"], ["mrip"]
C, H, N, B = "clay_shidler_swbb_", "dylan_hubbard_swbb_", "justin_napior_swbb_", "brian_smith_swbb_"
GULF = "of boat trips in the open Gulf"
# fish, list, regions, months, text, sources
GUIDE = [
    # Big Bend
    ("king_mackerel", "year", BB, [4, 5, 10], "Off Crystal River, best from mid April to May and in October, 30-60 miles out, in 68-69\u00b0F water, a captain says.", ["swbb_crystal_river"]),
    ("king_mackerel", "year", BB, [6, 7, 8], "Far out in summer. A Steinhatchee captain runs about 80 miles southwest to the Middle Grounds, where they stay all year.", tip(B + "kings_middle_grounds_summer")),
    ("king_mackerel", "catch", BB, None, "Anchor on a ledge or wreck, chum lightly and drift a whole herring back on light wire with no weight. Too much chum brings sharks.", tip(C + "kings_drift_herring", B + "kings_anchor_chum_freeline") + ["swbb_crystal_river"]),
    ("king_mackerel", "look", BB, None, "Ledges and wrecks. A 3 ft change in depth is enough. To find fish, troll two big plugs at 6-7 mph, one shallow and one deep.", ["swbb_crystal_river"]),
    ("spanish_mackerel", "catch", BB, [4], "Follow the bait pods. Start with 30 lb leader, and add a foot of light wire only if you get cut off.", tip(B + "macks_april_bait_pods")),
    ("tripletail", "year", BB, [5, 6, 7, 8, 9, 10], "Late spring to the middle of fall, for as long as the water stays warm.", ["swbb_cedar_key", "mrip"]),
    ("tripletail", "catch", BB, None, "Cast a shrimp under a cork just past the marker or buoy, then reel it back slowly with a small pop.", ["swbb_cedar_key"]),
    ("cobia", "catch", BB, None, "Anchor 50-75 ft up-current of a reef, chum, and let a live pinfish swim back with no weight, on 3-4 ft of 80 lb leader.", tip("don_chancey_swbb_cobia_anchor_upcurrent_chum")),
    ("gag", "catch", BB, [10, 11, 12], "Swim a 6-10 in soft swimbait over rock piles in 7-10 ft. Bigger baits keep small fish off.", tip("brandon_branch_swbb_gag_swimbaits_7_10_ft")),
    ("gag", "catch", ["BIGBEND", "SW"], [10, 11, 12, 1, 2], "Rocks in 8-30 ft from Tarpon Springs north: toss out loose pinfish to bring them up, then cast a live one on a 9/0 circle hook. Stay off the rock.", tip("ed_walker_swbb_gag_chum_pinfish")),
    ("red_grouper", "catch", BB, None, "Limestone in 50-60 ft, about 34 miles off Crystal River, with a heavy bucktail and a big soft plastic.", ["swbb_crystal_river"]),
    ("lane_snapper", "year", BB, [6, 7], f"Best in Jun-Jul: anglers caught them on 3% {GULF}, against under 1% the rest of the year.", M),
    ("lane_snapper", "catch", BB, None, "Trout tackle: a 2 oz sinker sliding down to a circle hook, on light braid.", ["swbb_snappers"]),
    ("vermilion_snapper", "when", BB, None, "The hour before daylight, a Crystal River captain says.", ["swbb_snappers"]),
    ("yellowtail_snapper", "catch", BB, [6, 7, 8], "Middle Grounds, 80-100 ft: let a shrimp sink on a light jig head. A captain skips the chum there because of sharks.", tip(C + "yellowtail_middle_grounds")),
    ("gray_snapper", "year", BB, [6, 7, 8], "Summer trips to the Middle Grounds bring mangrove snapper with yellowtail and vermilion.", tip("blake_shadley_swbb_middle_grounds_mix")),
    ("gray_triggerfish", "year", BB, [5, 6, 7], f"Best in May-Jul: anglers caught them on 2% {GULF}, against under 1% the rest of the year.", M),
    ("sheepshead", "year", BB, [11, 12, 1, 2], "Best in Nov-Feb: anglers caught them on 6% of trips in bays and rivers, against 1% the rest of the year.", M),
    ("gulf_flounder", "year", BB, [4, 5, 9, 10, 11], "Best in Apr-May and Sep-Nov: anglers caught them on 2% of trips in bays and rivers, against under 1% the rest of the year.", M),
    ("southern_flounder", "catch", BB, None, "A live bull minnow or mud minnow on the bottom at a creek mouth, on a high tide or as it turns. Bait comes out with the water.", tip("leif_lundquist_swbb_flounder_creek_mouth_minnow")),
    ("red_drum", "catch", BB, [5, 6], "Rising water: a soft plastic crab on a 1/4 oz jig, low over grass beside sandy potholes. Topwater for the biggest.", tip("ryan_accursio_swbb_reds_crab_potholes_rising")),
    ("red_drum", "year", BB, [9], "Big schools. A Crystal River captain has seen 150 to 200 together, and throws a weedless gold spoon.", ["swbb_crystal_river"]),
    ("red_drum", "look", BB, None, "Around St. Marks: where a small creek runs into deeper water, and points.", ["swbb_st_marks"]),
    ("spotted_seatrout", "bigger", BB, [2, 3, 4], "February to April, in 2-6 ft. Pop the cork, then wait 3 to 5 seconds before the next pop.", tip("don_chancey_swbb_trout_big_feb_apr") + ["swbb_crystal_river"]),
    ("tarpon", "catch", BB, [5, 6], "Cast several feet ahead of the string, let the first two swim by, and show it to the third or fourth. A 10 in soft plastic on 80 lb leader.", tip("dan_clymer_swbb_tarpon_lead_the_school")),
    # Southwest
    ("king_mackerel", "catch", SW, [10, 11, 12], "Stone crab traps go in from mid October and draw fish like chum. Troll along the lines of buoys.", tip(H + "kings_trap_lines_fall")),
    ("king_mackerel", "look", SW, None, "Water of 72-78\u00b0F, best at 73-76, a Tampa Bay captain says.", tip(H + "kings_72_78")),
    ("spanish_mackerel", "year", SW, [9, 10, 11], f"Best in Sep-Nov: anglers caught them on 19% {GULF}, against 7% the rest of the year.", M),
    ("little_tunny", "year", SW, [8, 9, 10, 11, 12], f"Best in Aug-Dec: anglers caught them on 5% {GULF}, against 2% the rest of the year.", M),
    ("tripletail", "year", SW, [10, 11, 12], f"Best in Oct-Dec: anglers caught them on 2% {GULF}, against under 1% the rest of the year.", M),
    ("tripletail", "look", SW, [10, 11, 12], "Idle along the crab trap buoys, from a quarter mile to a mile off the beach. Calm days suit small boats.", tip(N + "tripletail_beach_buoys_idle")),
    ("tripletail", "catch", SW, None, "See one? Don't stop. Go past, circle back and coast up. Then float a live shrimp past it with no weight, starting with long casts.", tip(H + "tripletail_pass_circle_back", N + "tripletail_shrimp_cast_long")),
    ("cobia", "year", SW, [9, 10, 11, 12], f"Best in Sep-Dec, but never common: anglers caught them on 1.3% {GULF}, against 0.6% the rest of the year.", M),
    ("great_barracuda", "year", SW, [5, 6, 7, 8, 9, 10], f"Best in May-Oct: anglers caught them on 3% {GULF}, against under 1% the rest of the year.", M),
    ("lane_snapper", "catch", SW, None, "From about 60 ft: a live shrimp or a small piece of threadfin. When they get picky, use a smaller bait and a lighter leader.", tip(H + "lanes_60_ft_small_bait", "dan_medina_swbb_lanes_60_65") + ["swbb_hubbards"]),
    ("lane_snapper", "bigger", SW, None, "Farther out, in 120-200 ft.", tip(H + "lanes_big_120_200")),
    ("vermilion_snapper", "catch", SW, None, "From about 100 ft: a small piece of squid or threadfin.", tip(H + "vermilion_100_ft")),
    ("vermilion_snapper", "year", SW, [2, 3, 4, 6, 7], f"Best in Feb-Apr and Jun-Jul: anglers caught them on 5% {GULF}, against 2% the rest of the year.", M),
    ("yellowtail_snapper", "look", SW, None, "A Tampa Bay captain's boats now often catch them in as little as 60 or 70 ft, as well as farther out.", tip(H + "yellowtail_60_70_ft")),
    ("gray_snapper", "catch", SW, [3, 4, 5, 6, 7, 8, 9], "At night in 95-120 ft: a chunk of threadfin on 30 lb leader, with the head, tail and belly cut off so the scent gets out.", tip(H + "mangrove_night_95_120")),
    ("gray_triggerfish", "year", SW, [12, 1, 2, 3], f"Best in Dec-Mar: anglers caught them on 4% {GULF}, against 2% the rest of the year.", M),
    ("gray_triggerfish", "catch", SW, None, "A small circle hook and a neat, chewy strip of bait they can't steal.", ["swbb_hubbards"]),
    ("hogfish", "year", SW, [11, 12, 1, 2], f"Best in Nov-Feb: anglers caught them on 8% {GULF}, against 2% the rest of the year. A captain says they stay bunched up until about late April.", M + tip(H + "hogfish_until_late_april")),
    ("hogfish", "look", SW, None, "The sand right beside a ledge, not on top of it, in 30-80 ft. The bite is a soft tap.", tip("dustin_fishncrazy_swbb_hogfish_sand_off_ledge")),
    ("greater_amberjack", "catch", SW, None, "Wrecks from about 90 ft off Fort Myers: a live blue runner or a big tomtate.", tip("dan_medina_swbb_aj_wrecks_live_runners")),
    ("red_snapper", "catch", SW, None, "Off Sarasota in 160-200 ft: a sardine hooked through the nose. On the bite, wind hard for 10 seconds to get it off the bottom.", tip("chris_seager_swbb_snapper_wind_first_ten_seconds")),
    ("sheepshead", "catch", SW, [1, 2, 3], "Let a fiddler crab sink with no weight between dock pilings that have oysters on them. Watch the line for a jump.", tip("hog_squad_fishing_swbb_sheepshead_free_fiddler")),
    ("black_drum", "year", SW, [11, 12, 1, 2], "Best in Nov-Feb: anglers caught them on 1.1% of trips in bays and rivers, against 0.6% the rest of the year.", M),
    ("black_drum", "catch", SW, None, "Tampa Bay bridges: the down-current side of the pilings, with half a live blue crab or a dark 3-4 in shad tail.", ["swbb_black_drum"]),
    ("swordfish", "look", SW, None, "The Steps, about 120 miles southwest of Tampa Bay. One captain fishes 1,200-3,000 ft there.", ["swbb_steps"]),
    ("yellowfin_tuna", "look", SW, None, "The Steps, about 120 miles southwest of Tampa Bay, where the bottom falls from 850 ft to more than 10,000 in 8 miles.", ["swbb_steps"]),
    ("blue_marlin", "year", SW, [7, 8, 9, 10], "Late July to early October is the best time at the Steps, about 120 miles southwest of Tampa Bay.", ["swbb_steps"]),
]
# fish, regions, text, sources
SLOW = [
    ("gag", BB, "On shallow rocks, 30 to 40 casts with no bite means go to the next rock. When one bites, keep casting: they quit when you stop.", ["swbb_branch"]),
    ("king_mackerel", BB, "No bites at anchor? Troll two plugs at 6-7 mph, one shallow and one deep, until you find them.", ["swbb_crystal_river"]),
    ("tripletail", SW, "Buoys near the beach get fished hard. Try the ones farther out.", tip(N + "tripletail_beach_buoys_idle")),
    ("hogfish", SW, "Move off the ledge onto the sand beside it, and reel on any soft tap.", tip("dustin_fishncrazy_swbb_hogfish_sand_off_ledge")),
]
PAGES["swbb_branch"] = ("Flats Class: shallow gag off Crystal River with Capt. Brandon Branch (video)", "https://www.youtube.com/watch?v=j86RF_EfbvY")


def main():
    gp, sp, rp = (os.path.join(ROOT, "data", n) for n in ("fish-guide.json", "slow-bite.json", "source-reviews.json"))
    g, s, r = (json.load(open(p, encoding="utf-8")) for p in (gp, sp, rp))
    if "swbb_crystal_river" in r["sources"]:
        sys.exit("Already applied. Edit the JSON files instead.")
    for sid, (title, url) in PAGES.items():
        r["sources"][sid] = {"title": title, "url": url, "kind": "magazine", "read": "yes", "area": "florida", "note": "Captions read in full Dec 29, 2026." if sid == "swbb_branch" else READ}
    for fish, key, regions, months, text, src in reversed(GUIDE):
        g["fish"][fish].setdefault(key, []).insert(0, {**({"months": months} if months else {}), "regions": regions, "text": text, "src": src})
    for fish, regions, text, src in reversed(SLOW):
        s["slow"].setdefault(fish, []).insert(0, {"regions": regions, "text": text, "src": src})
    for p, d in ((gp, g), (sp, s), (rp, r)):
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
    print(f"added {len(GUIDE)} card lines, {len(SLOW)} slow-bite lines")


if __name__ == "__main__":
    main()
