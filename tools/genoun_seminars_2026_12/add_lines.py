#!/usr/bin/env python3
"""Put Capt. Mike Genoun's teaching on the fish cards (data/fish-guide.json) and in the slow-bite help (data/slow-bite.json).

Applied once on 2026-12-24. It refuses to run again: edit the JSON files from now on, then run tools/build_fish_guide.py and
tools/build_slow_bite.py. A line rests on his graded tips where they pass (C or better), else on the video, which is graded
like a magazine article (C). Nothing he says that the app's data disagrees with is on a card.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SE, KEYS, BOTH, FAR = ["SE"], ["KEYS"], ["SE", "KEYS"], ["KEYS", "SW"]


def tip(*slugs):
    return [f"tip:mike_genoun_yt_{s}" for s in slugs]


# fish, list, regions, months, text, sources
GUIDE = [
    ("wahoo", "catch", BOTH, [], "A captain's best way: four big deep-diving plugs at about 10 mph, 180 to 330 ft back, with the deepest one closest to the boat.", ["fsftv_wahoo"]),
    ("wahoo", "look", BOTH, [], "A captain works one line along the edge, wreck to wreck: about 130-150 ft deep off Broward, 180-190 ft off the Keys.", tip("wahoo_key_depth_by_area", "wahoo_loose_s_connect_wrecks")),
    ("wahoo", "when", KEYS, [], "Be on the edge before 7 a.m. A captain finds the best of it is over by 9 or 10.", tip("wahoo_on_edge_before_7")),
    ("mutton_snapper", "look", BOTH, [], "The sand around a wreck. A captain fishes well down-current of it, often 300 yards or more, and loses fewer fish to sharks.", tip("mutton_sand_away_from_wreck")),
    ("mutton_snapper", "catch", BOTH, [], "Drift, with 50-60 ft of 40 lb fluorocarbon and a 7/0 circle hook. A captain keeps the lead a few turns off the bottom.", tip("mutton_long_leader_removable_lead", "mutton_drift_grouper_anchor") + ["fsftv_mutton"]),
    ("mutton_snapper", "catch", KEYS, [], "Too rough outside? Anchor and chum a patch reef in about 30 ft: a half-ounce jig with live pinfish or half a ballyhoo.", tip("mutton_patch_reef_rough_day")),
    ("queen_snapper", "catch", KEYS, [], "Fish 50-80 ft above the bottom, a captain says: they sit higher than snowy grouper. A slim strip or one squid suits their small mouth.", ["fsftv_queen"]),
    ("snowy_grouper", "catch", FAR, [], "Two 9/0 circle hooks on 3-4 ft branches: one near the lead, one 10 ft higher. A captain gets most of his snowies on the high one.", ["fsftv_grouper"]),
    ("snowy_grouper", "catch", BOTH, [], "Clean squid with fresh fish: a captain uses bonito, or kingfish where sharks are bad.", tip("clean_squid_plus_fresh_meat_kingfish_ove")),
    ("yellowedge_grouper", "catch", FAR, [], "The same drops and the same two-hook rig as snowy grouper, a captain says. They come up mixed together.", ["fsftv_grouper"]),
    ("blueline_tilefish", "catch", SE, [], "A captain jigs them on the mud in 375-425 ft with a slow-pitch jig on 10 ft of 30 lb fluorocarbon.", tip("jig_gray_tile_375_425") + ["fsftv_jig"]),
    ("blackfin_tuna", "catch", SE, [], "At midday drop a slow-pitch jig to the bottom in 400-600 ft and work it up 100-200 ft. Expect bites as it falls.", tip("jig_blackfin_midday_deep", "jig_blackfin_whole_column")),
    ("blackfin_tuna", "when", SE, [], "Low light on the edge. In bright midday sun a captain finds them deep, on tiny squid near the bottom.", tip("jig_blackfin_midday_deep")),
    ("red_grouper", "catch", KEYS, [], "Around patch reefs, troll two big deep-diving plugs at 5 knots in 26-35 ft, along the edges and not over the top.", tip("grouper_troll_plugs_patches")),
    ("red_grouper", "catch", FAR, [], "Far west, near 220 ft: a 250 g leaf-shaped glow jig in the bottom 20 ft, on 30 lb braid and 50 lb leader.", tip("red_grouper_250g_leaf_jig", "red_grouper_pulley_ridge")),
    ("scamp", "catch", KEYS, [], "Mixed in with the big red grouper near 220 ft at Pulley Ridge. A captain drifts there with a 250 g glow jig.", tip("red_grouper_pulley_ridge", "red_grouper_250g_leaf_jig")),
    ("black_grouper", "catch", KEYS, [], "Troll two big deep-diving plugs at 5 knots along the edges of patch reefs in 26-35 ft. They sit under the ledges, not on top.", tip("grouper_troll_plugs_patches")),
    ("black_grouper", "catch", KEYS, [], "While you chum yellowtail, soak a live pinfish on the bottom off the bow: 6-10 oz of lead and a 9/0 circle hook.", tip("grouper_bow_rod_live_pinfish")),
    ("black_grouper", "bigger", KEYS, [], "Use a big bait: a whole fresh butterflied yellowtail (a legal one) or rainbow runner, a captain says.", tip("grouper_big_bait_black")),
    ("black_grouper", "why", KEYS, [], "It keeps to a home cave or ledge, so anchor where that is allowed. A drifting bait is past it too soon, a captain says.", tip("grouper_anchor_deep_wreck") + ["farmer_tortugas"]),
    ("gag", "catch", KEYS, [], "A live pinfish on the bottom off the bow while the crew chums yellowtail from the stern.", tip("grouper_bow_rod_live_pinfish")),
    ("common_snook", "catch", SE, [], "Inlets in summer: live bait on the bottom while the water moves, on a sliding 2-4 oz sinker and a 5/0 circle hook.", tip("snook_inlets_moving_water") + ["fsftv_snook"]),
    ("common_snook", "catch", SE, [], "Bridges at night: cast a 1-2 oz bucktail up-current and reel just faster than the water. White in clear water, chartreuse or red in dark.", tip("snook_flarehawk_with_current")),
    ("common_snook", "look", SE, [5, 6, 7, 8, 9], "Along the beach they cruise the trough a few feet from the sand. Walk and look before you cast.", tip("snook_beach_trough")),
    ("common_snook", "when", SE, [], "Bridges: about 2 to 5 a.m., when boats are few. Spillways: only while the gates are open, a captain says.", ["fsftv_snook"]),
    ("king_mackerel", "catch", SE, [6, 7, 8, 9], "Once the sun is up, go deep. Live baits on two downriggers at 2-3 knots, or ballyhoo behind two planers, one shallow and one deep.", tip("deep_summer_midday", "deep_downrigger_live", "deep_two_planers")),
    ("dolphinfish", "look", BOTH, [], "One or two frigatebirds flying low mean better fish than a flock of small birds, a captain says.", tip("dolphin_small_birds_small_fish")),
    ("dolphinfish", "catch", BOTH, [], "Four rods ready to pitch: a few chunks to hold the school, then a whole squid, one rod at a time.", tip("dolphin_pitch_rotation")),
    ("dolphinfish", "bigger", BOTH, [], "Leave the schoolies. A captain looks for a few low frigatebirds and pulls just two rods with whole big squid or ballyhoo.", tip("dolphin_big_leave_schoolies")),
]

# fish, regions, move minutes, text, sources
SLOW = [
    ("wahoo", BOTH, None, "Check for grass: one strand on a plug stops the bites. If it is everywhere, move, or slow-troll live blue runners.", ["fsftv_wahoo"]),
    ("king_mackerel", SE, None, "Sun up and the bite off in summer? Get baits deeper with a planer or a downrigger.", tip("deep_summer_midday")),
    ("mutton_snapper", BOTH, None, "Marking fish near the bottom but no bites? Give them time. A captain finds they can turn on all at once.", ["fsftv_mutton"]),
    ("blackfin_tuna", SE, None, "Gone from the edge at midday? A captain drops a jig to the bottom in 400-600 ft.", tip("jig_blackfin_midday_deep")),
    ("common_snook", SE, None, "Step the leader down from 60 lb to 50, 40, then 30. If the water stops moving, wait for the tide.", ["fsftv_snook"]),
    ("dolphinfish", BOTH, 20, "No bite trolling past good debris? Stop, throw chunks and give it 15 to 20 minutes. The fish may be deep under it.", tip("dolphin_stop_at_debris")),
    ("dolphinfish", BOTH, None, "They look but won't eat? Drop the leader from 40 lb to 30, then 20.", tip("dolphin_picky_leader_steps")),
    ("red_grouper", FAR, None, "On a busy boat, do what the others are not: a captain catches more on jigs when most people have bait down.", ["fsftv_grouper"]),
]
HOURS = [("wahoo", KEYS, "sunrise", "10:00", tip("wahoo_on_edge_before_7"))]


def main():
    gp, sp, rp = (os.path.join(ROOT, "data", n) for n in ("fish-guide.json", "slow-bite.json", "source-reviews.json"))
    g, s, r = (json.load(open(p, encoding="utf-8")) for p in (gp, sp, rp))
    if any("fsftv_wahoo" in x["src"] for x in g["fish"]["wahoo"]["catch"]):
        sys.exit("Already applied. Edit the JSON files instead.")
    r["sources"]["fsftv_queen"] = {"title": "Florida Sport Fishing TV: Queen snapper and snowy grouper seminar (Capt. Mike Genoun, video)",
                                   "url": "https://www.youtube.com/watch?v=-TtdYQ6OZpE", "kind": "magazine", "read": "yes", "area": "florida",
                                   "note": "Video: captions read in full Dec 24. The same talk as the Deep Drop Duo seminar on the CHAOS channel."}
    for fish, key, regions, months, text, src in GUIDE:
        line = {**({"months": months} if months else {}), "regions": regions, "text": text, "src": src}
        g["fish"][fish].setdefault(key, []).append(line)
    for fish, regions, mins, text, src in SLOW:
        s["slow"].setdefault(fish, []).append({"regions": regions, **({"moveMin": mins} if mins else {}), "text": text, "src": src})
    for fish, regions, a, b, src in HOURS:
        s["hours"].setdefault(fish, []).append({"regions": regions, "from": a, "to": b, "src": src})
    for p, d in ((gp, g), (sp, s), (rp, r)):
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
    print(f"added {len(GUIDE)} card lines, {len(SLOW)} slow-bite lines")


if __name__ == "__main__":
    main()
