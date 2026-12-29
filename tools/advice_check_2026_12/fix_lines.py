#!/usr/bin/env python3
"""Corrections to data/fish-guide.json from the Dec 25, 2026 source check. Applied once; kept as the record.

Every line below was read against the page it cites. The reason for each change is in README.md beside this file.
A line that no longer matches its old text is reported and nothing is written.

Run: python3 -I tools/advice_check_2026_12/fix_lines.py
Then: tools/grade_sources.py, tools/grade_tips.py, tools/build_fish_guide.py, tools/build_species_docs.py
"""
import importlib.util
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
GUIDE = os.path.join(ROOT, "data", "fish-guide.json")
GULF_HOOK = "Use a circle hook: the Gulf rule calls for one with natural bait."

# (fish, part, start of the old line, what changes). None deletes the line. "add" puts a new line in front of it.
FIXES = [
    # hooks
    ("gray_snapper", "catch", "Live shrimp on a 1/8 oz jighead", {"text": f"Live shrimp over rock piles with very little weight: a captain uses 1/8 oz. {GULF_HOOK}", "src+": ["fwc_gear"]}),
    ("gray_snapper", "catch", "Bridges: a live shrimp on a 1/4", {"text": "Bridges: a live shrimp on a 1/4 to 1 oz jighead, just heavy enough for the current. From a boat on the Gulf side, use one with a circle hook.", "src+": ["fwc_gear"]}),
    ("black_sea_bass", "catch", "Drop squid, shrimp or cut bait", {"text": "Drop squid, shrimp or cut bait to the bottom on a non-stainless, non-offset circle hook. Light to medium tackle is enough. A jig with a circle hook, tipped with squid, works too.", "src+": ["fwc_gear"]}),
    ("hogfish", "look", "A captain catches them on live shrimp", None),
    ("hogfish", "catch", "Live shrimp on the bottom in 18-25 ft", {"text": f"Live shrimp on the sand around rock, in 18-25 ft in fall. {GULF_HOOK}", "src+": ["fwc_gear"]}),
    ("hogfish", "catch", "Mostly speared on 40-50 ft reefs", {
        "text": "Most here are speared, a forum diver says, so expect few on a hook.",
        "add": {"months": [12, 1, 2, 3], "regions": ["KEYS"], "text": "Chum with shrimp over sea fans and sand in 25-35 ft, wait 15 minutes, then drop a fresh shrimp tail on a non-stainless circle hook.", "src": ["fs_hogfish", "fwc_gear"]}}),
    # advice given for another fish
    ("vermilion_snapper", "look", "A captain keeps one bait halfway up", None),
    ("vermilion_snapper", "catch", "Whole 4-6 in squid in fall", {"text": "Whole 4-6 in squid in fall, a captain says."}),
    ("scamp", "catch", "Whole 4-6 in squid in fall", {"text": "Whole 4-6 in squid in fall, a captain says."}),
    ("gag", "catch", "In fall, bonito strips and cut bait", None),
    ("gag", "catch", "In winter a captain trolls big diving", {"text": "In winter a captain trolls the shallows for grouper with big diving plugs, 100 ft back and bumping bottom."}),
    ("spanish_mackerel", "catch", "Cast small spoons with a 1/4", {"text": "Cast small spoons with a 1/4 to 1/2 oz weight ahead of them."}),
    ("florida_pompano", "catch", "Sand fleas and shrimp in the shallows", {"text": "Sand fleas and shrimp along the beaches in April."}),
    ("red_drum", "year", "A captain catches them on the beach", {"text": "Big ones cruise the beaches. Bridges and jetties hold them too, a captain says."}),
    ("black_drum", "year", "A captain catches them on the beach", {"text": "Big ones cruise the beaches. Bridges and jetties hold them too, a captain says."}),
    ("black_drum", "catch", "Oysters or sand fleas off the beach", {"text": "Oysters or sand fleas at bridges and jetties in early winter."}),
    # old days written as now, or wrong months and places
    ("white_marlin", "year", "The Gulf season, with whites best", {"months": [6, 7, 8, 9, 10], "text": "The Gulf season runs June to October.", "src": ["mather1972"]}),
    ("white_marlin", "year", "A Destin crew talks of 6 to 10", {"text": "The season off Destin: a writer reports 6 to 10 shots a day in September and October. An older article calls October the peak.", "src+": ["fs_out_panhandle"]}),
    ("white_marlin", "why", "Spring is the best season for them", {"text": "They spawn off the east coast, and their young turn up in the Straits. Atlantic spawning runs April to July, mostly April and May.", "src": ["iccatwhm2013"]}),
    ("white_marlin", "catch", "Small lures, with skirts of 7 to 9", {"text": "Lures with 7 to 9 inch skirts on the riggers, 120-140 ft back, get most of the bites. Add a plain ballyhoo at 80-100 ft."}),
    ("white_marlin", "catch", "Small ballyhoo on light leader", {"text": "Extra small ballyhoo on 60 lb fluorocarbon and a circle hook."}),
    ("sailfish", "year", "Fall run. A captain had steady", {"text": "They gather on bait closer to shore after September 1, and October has the most billfish, an older Panhandle article says."}),
    ("blue_marlin", "why", "The Gulf shelf edge drops off close", {"text": "Tagged fish were along the Gulf shelf edge from Florida to Texas in May and June, and in the northeast Gulf in September and October.", "src": ["kraus2011"]}),
    ("blue_marlin", "year", "Spawning near the Loop Current. Tagged", {"text": "Spawning near the Loop Current.", "src": ["rooker2012"]}),
    ("blue_marlin", "year", "A Jacksonville club heads farther out", {"text": "A St. Augustine club heads farther out for temperature breaks and weed lines."}),
    ("blue_marlin", "look", "Weed lines, floating debris", {"src": ["fs_destin_slam", "fs_out_panhandle"]}),
    ("blue_marlin", "look", "Cobalt blue water. One crew", {"text": "Cobalt blue water. One crew found them about 135 miles out, over 1,400 ft."}),
    ("blue_marlin", "catch", "Troll big lures at about 7 knots", {"text": "Troll 400-1,200 ft, about 25 to 50 miles out of Pensacola and Destin."}),
    ("blue_marlin", "catch", "Live skipjack or small tuna", {"text": "Live skipjack or small tuna on circle hooks. One captain wants the Spur or DeSoto Canyon from July to September for big fish."}),
    ("mutton_snapper", "catch", "A long leader between the sinker", {
        "text": "Anchor up-current, about 50 ft off the reef.", "src": ["tip:boat_daddy_yt_anchor_up_current_50_ft_off_the_reef"],
        "add": {"regions": ["KEYS"], "text": "A long leader between the sinker and the hook. Some keep it to 20 ft of 40 lb or lighter, others use 50 ft or more.", "src": ["tip:joel_brandenburg_mutton_long_leader"]}}),
    ("tripletail", "catch", "Live shrimp under a popping cork, cast to the buoys", {"text": "Shrimp, or a mud minnow when they won't take shrimp, at the buoys off Mayport and in the St. Johns River."}),
    ("spotted_seatrout", "bigger", "Channels to 10 ft held fish", {"text": "Deeper channels, to 10 ft, held fish near the top of the slot. Reel a hooked one slowly: others follow it."}),
    ("gray_triggerfish", "when", "Daytime. Tagged fish off North", {"text": "Daytime. Tagged fish off North Carolina were active by day and mostly rested at night."}),
    ("red_grouper", "temp", "Heat and cold limits are not known.", {"text": "Heat and cold limits are not known. One study puts the 2005 red tide's toll at about 44% of the eastern Gulf's red grouper, so check the red tide map first.", "src": ["sedar61_redtide"]}),
    ("sailfish", "why", "Food and moving water.", {"text": "Food. Bait gathers at the color edges just off the reef, and captains find most of them in about 90 to 200 ft.", "src": ["mm_david_sails", "sf_winter_sails"]}),
    ("sailfish", "why", "Bait on the ledge.", {"text": "Bait. A St. Augustine writer looks for cigar minnow schools on the sounder, and flyingfish. Sailfish mostly feed over 50 to 300 ft."}),
    ("sailfish", "look", "The ledge in about 170 ft", {"text": "Cigar minnow schools on the sounder, and flyingfish."}),
    ("sailfish", "catch", "Troll ballyhoo behind a dredge", {"text": "Troll small ballyhoo with no skirt where you mark bait. Most of the pros pull a dredge too."}),
    ("sailfish", "catch", "Sight-cast live ballyhoo", {"text": "On a sunny day, look for fish in less than 30 ft. A captain throws live pilchards first, then sends out one on a hook."}),
    ("sailfish", "year", "Fishing the ledge in 100-300 ft", {"text": "Now a true fall and winter fishery off St. Augustine, a 2014 article says. Some come within 25 miles in fall."}),
    ("sailfish", "year", "A captain catches them while trolling weed", {"text": "A Port Canaveral captain caught some while trolling."}),
    ("sailfish", "year", "Reports of sailfish in 90-280 ft", {"text": "Reports of sailfish off Canaveral and Sebastian, out to about 280 ft."}),
    ("sailfish", "year", "Captains fish kites along the edge now", {"text": "Cold fronts bring them, and captains fly kites."}),
    ("sailfish", "year", "Fish cruise close along the reef", {"text": "An Islamorada captain's best months, with ballyhoo on the reef. Some fish are in less than 30 ft."}),
    ("cobia", "year", "A captain starts about April 15", {"text": "The beach run. A captain says it begins when the surface hits 68-69°F. One regular likes the last two weeks of April best."}),
    ("wahoo", "year", "The heart of the winter season", {"text": "The height of the season at the Ledge. A captain's catches peak in December and February.", "src": ["tip:tim_altman_wahoo_season"]}),
    ("wahoo", "year", "In a captain's high-speed season", {"text": "In a captain's season, which runs from about November 1 to the end of March."}),
    ("queen_snapper", "year", "Captains catch them all year", {"text": "Captains fish 500-1,000 ft and deeper, and name no season."}),
    ("swordfish", "catch", "Day: one bait to the bottom", {"text": "Day: one bait to the bottom in 1,600-1,800 ft, then up 50-100 ft. Watch the rod tip for a small tap."}),
    ("swordfish", "catch", "Tough baits hold up to the bill", {"text": "Tough baits hold up to the bill: bonito belly or mahi belly. Squid is popular too."}),
    ("swordfish", "year", "Captains fish them all year and rate", {"text": "A captain fishes them all year and calls winter excellent.", "src": ["tip:mike_genoun_sword_night_depth"]}),
    ("sheepshead", "year", "Two top club anglers target", {"months": [3, 4]}),
    ("sheepshead", "bigger", "Offshore in 45-60 ft. Once", {"months": [3, 4]}),
    ("yellowtail_snapper", "catch", "Anchor up-current, chum a while", {"text": "Anchor up-current and chum a while first. Then let a bait drift back at the speed of the chum, with no more weight than the current needs."}),
    ("red_drum", "release", "Land a big one in about 8 minutes", {"text": "Land a big one in about 8 minutes, then hold it facing the current for a moment before you let go."}),
    ("black_sea_bass", "temp", "A captain finds the best bite off", {"text": "A captain goes after them off northeast Florida when the water is around 60°F."}),
    # the page doesn't name the fish, or gives another month
    ("red_drum", "year", "A captain rates April among the best months", None),
    ("spotted_seatrout", "catch", "Live shrimp under a float, drifted", None),
    ("black_drum", "year", "A captain fishes the river channel ledge", {"months": [5]}),
    ("black_drum", "catch", "Half a large blue crab on a 6/0", {"months": [5], "text": "Half a large blue crab on a 6/0 to 8/0 circle hook, with 12 oz of lead or more if the current needs it."}),
    ("king_mackerel", "catch", "Slow-troll live baits over wrecks and ledges", {"text": "Slow-troll live baits over wrecks and ledges, slow enough that they swim naturally. Pogies are the usual bait. Cigar minnows and sardines work too."}),
    ("wahoo", "look", "A Jacksonville club looks for color changes", {"text": "Stay on the Ledge, a Jacksonville club says: it beats a good temperature break just a mile farther out. Then look for color changes and weed lines."}),
]


def main():
    with open(GUIDE, encoding="utf-8") as f:
        guide = json.load(f)
    problems = []
    for fish, part, start, new in FIXES:
        lines = guide["fish"][fish].get(part, [])
        hits = [e for e in lines if e["text"].startswith(start)]
        if len(hits) != 1:
            problems.append(f"{fish} {part}: {len(hits)} lines start with {start!r}")
            continue
        at = lines.index(hits[0])
        if new is None:
            del lines[at]
            continue
        e = hits[0]
        for k in ("text", "months", "src"):
            if k in new:
                e[k] = new[k]
        e["src"] = e["src"] + [s for s in new.get("src+", []) if s not in e["src"]]
        if "add" in new:
            lines.insert(at, new["add"])
    if problems:
        sys.exit("Nothing written.\n" + "\n".join(problems))
    spec = importlib.util.spec_from_file_location("bfg", os.path.join(ROOT, "tools", "build_fish_guide.py"))
    bfg = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(bfg)
    text = bfg.dump(guide)
    with open(GUIDE, "w", encoding="utf-8") as f:
        f.write(text)
    print(f"{len(FIXES)} corrections written")


if __name__ == "__main__":
    main()
