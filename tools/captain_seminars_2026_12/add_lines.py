#!/usr/bin/env python3
"""Put the strongest advice from the 22 seminars on the fish cards (data/fish-guide.json) and in the slow-bite help (data/slow-bite.json).

Applied once on 2026-12-25, after add_tips.py and tools/grade_tips.py. It refuses to run again: edit the JSON files from now on, then run
tools/build_fish_guide.py and tools/build_slow_bite.py. A line rests on graded tips where they pass (C or better), else on the
published talk itself, which is graded like a magazine article (C). Nothing the app's data disagrees with is on a card.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SE, ECF, NE, KEYS, SW, SEK = ["SE"], ["ECF"], ["NE"], ["KEYS"], ["SW"], ["SE", "KEYS"]
FALL, SUMMER = [9, 10, 11], [6, 7, 8]
M = "mike_genoun_yt_sem_"

SHOWS = {
    "josfc_surf": ("Jacksonville Offshore Sport Fishing Club: Surf fishing talk (Chip Brundage and Spencer Brogden, video)", "3dqhOgU1imw"),
    "obs_ross_mullet": ("Orlando Boat Show 2026: Capt. Jim Ross seminar (52 City Walks, video)", "A-ecT76kMeM"),
    "rh_grant_wahoo": ("Reel Hazardous: Wahoo seminar with Capt. Steve Grant (video)", "dR1un5tunBs"),
    "fsftv_tile": ("Florida Sport Fishing TV: Tilefish seminar (Capt. Mike Genoun, video)", "__COXZkLwuU"),
    "fsftv_snapper": ("Florida Sport Fishing TV: Snapper seminar (Capt. Mike Genoun, video)", "gXe_1fNz4ZE"),
    "fsftv_yellowtail": ("Florida Sport Fishing TV: Yellowtail seminar (Capt. Mike Genoun, video)", "VH1PdUc-qgk"),
    "fsftv_mutton2": ("Florida Sport Fishing TV: Super-size mutton snapper seminar (Capt. Mike Genoun, video)", "WORnhYZ4ej0"),
    "fsftv_sail": ("Florida Sport Fishing TV: Sailfish seminar (Capt. Mike Genoun, video)", "uXxEjsIHKSI"),
    "fsftv_shore": ("Florida Sport Fishing TV: Pier, bridge and surf seminar (Capt. Mike Genoun, video)", "0VlYi1rXeR4"),
}


def tip(*ids):
    return ["tip:" + i for i in ids]


RD, FL, KG, WA, BF = "red_drum", "southern_flounder", "king_mackerel", "wahoo", "blackfin_tuna"
GT, BT, VS, YT, MU, PO = "golden_tilefish", "blueline_tilefish", "vermilion_snapper", "yellowtail_snapper", "mutton_snapper", "florida_pompano"
# fish, list, regions, months, text, sources
GUIDE = [
    (RD, "bigger", NE, FALL, "Fall bull reds: the edge of the river channel inside Mayport in 30-50 ft, best as the tide slacks. Mark them first. Don't anchor in the channel.", tip("steve_crowder_yt_bull_reds_channel_edge_mayport", "steve_crowder_yt_bull_reds_as_tide_slacks")),
    (RD, "catch", NE, FALL, "Bull reds: three-way rig with a 7/0 circle hook on 60 lb leader, cut mullet or half a blue crab, on heavy tackle.", tip("steve_crowder_yt_bull_reds_three_way_cut_bait")),
    (FL, "when", NE, [9, 10, 11, 12], "After the first cold front of fall they leave the river for the inlet. Big ones go offshore in November and early December.", tip("steve_crowder_yt_flounder_first_cold_front")),
    (FL, "catch", NE, FALL, "St. Johns pilings: a white 4 in soft bait on a 1/4 oz jighead, worked slowly so it never leaves the bottom.", tip("steve_crowder_yt_flounder_white_gulp_pilings")),
    (PO, "look", NE, [], "Walk the beach at low tide. Find the sloughs and run-outs, then fish those when the water comes back.", ["josfc_surf"]),
    (PO, "bigger", NE, [], "Blue crab knuckle: half a small crab, legs off, hook through the hard side. A Jacksonville surf angler gets bigger ones on it than on sand fleas.", ["josfc_surf"]),
    ("southern_kingfish", "catch", NE, [], "Small sand fleas or fresh ghost shrimp in the sloughs and run-outs close to the beach.", ["josfc_surf"]),
    ("spotted_seatrout", "catch", NE, [6, 7], "From the beach on calm west-wind mornings: live shrimp under a slip float, just behind the breakers.", ["josfc_surf"]),
    (KG, "catch", NE, SUMMER, "Live pogy with one small strong treble through the nose only, so it can open and close its mouth, and a second in the back.", tip("don_dingman_yt_summer_kings_pogy_double_hook")),
    (KG, "look", SW, [3, 4, 10, 11], "Tampa Bay: find schools of Spanish mackerel and bait. No bait, no kings, and none in muddy water off the beach.", tip("randy_keys_yt_tb_kings_find_mackerel")),
    (KG, "bigger", SW, [3, 4, 10, 11], "Live ladyfish or blue runner a foot long or more, trolled with the current as slowly as the boat goes.", tip("randy_keys_yt_tb_kings_big_bait", "randy_keys_yt_tb_kings_slow_with_current")),
    (KG, "bigger", SE, [], "Big live baits in 80-180 ft of green water, best around 130. Put two of six lines on downriggers at 40 and 60 ft.", tip(M + "smoker_where_se", M + "smoker_two_downriggers")),
    (WA, "look", NE, [], "Watch the temperature gauge. A Jacksonville captain stops to fish a change of even half a degree.", tip("steve_grant_yt_wahoo_half_degree")),
    (WA, "catch", NE, [], "Zigzag across the depths where bottom structure meets a temperature or color edge, not north and south along one depth.", ["rh_grant_wahoo"]),
    ("tarpon", "when", ECF, [9, 10], "The mullet run. It starts around September 1 with the first front or storm and lasts six to eight weeks.", tip("jim_ross_yt_mullet_run_after_first_front")),
    ("common_snook", "when", ECF, [9, 10], "The mullet run. It starts around September 1 with the first front or storm and lasts six to eight weeks.", tip("jim_ross_yt_mullet_run_after_first_front")),
    ("common_snook", "catch", ECF, [9, 10], "Under the mullet schools: a bucktail jig with a finger mullet on it, on the bottom. Set up south of the birds; the schools move south.", ["obs_ross_mullet"]),
    ("common_snook", "catch", SE, [], "Bridges at night: a live mullet dropped on the side the current runs to, in the shadow line.", tip(M + "bridge_live_mullet")),
    ("lane_snapper", "catch", ECF, [], "Small 20-60 g jigs on light spinning tackle in 70-100 ft.", tip("justin_ritchey_yt_micro_jigs_70_100")),
    (BF, "when", SE, [5, 6], "May and June for the biggest ones. Before dawn, anchor in about 130 ft and throw live pilchards.", tip(M + "blackfin_may_june", M + "blackfin_predawn_chum")),
    (BF, "look", SE, [], "First and last two hours of light: the edge in 100-180 ft, best 120-160, if the water there is clean and blue.", tip(M + "blackfin_low_light_edge")),
    (BT, "look", SE, [], "Mud in 400-600 ft. They stay within about 10 ft of the bottom.", tip(M + "blueline_se_400_600")),
    (BT, "catch", SEK, [], "Squid on small circle hooks. Feed line so the rig sits still on the mud.", ["fsftv_tile"]),
    (GT, "look", SEK, [], "On the chart, look where the depth lines are far apart: that is flat mud. Off southeast Florida a captain likes 825-860 ft.", tip(M + "golden_flat_contours")),
    (GT, "bigger", SEK, [], "Squid with a strip of fresh fish, and a big bait: small ones leave it alone, a captain says.", ["fsftv_tile"]),
    (VS, "look", KEYS, [], "Low wrecks and reef in 225-275 ft off Marathon, often on the down-current side.", tip(M + "vermilion_keys_225_275")),
    (VS, "catch", SEK, [], "Thin 2/0 circle hooks and narrow strips of squid: they have small mouths. Touch bottom, then wind up about 10 ft.", tip(M + "vermilion_high_low_rig", M + "vermilion_lift_10_ft")),
    ("silk_snapper", "catch", SE, [], "Drift ledges in 300-750 ft with a two-hook rig. Most of the snapper take the upper hook, a captain says.", tip(M + "yelloweye_300_750")),
    (YT, "bigger", KEYS, [], "Flags are in 80-120 ft, where you can't see the bottom. Hide the bait in a tennis-ball lump of sand, oats and chum.", tip(M + "yellowtail_big_80_120", M + "yellowtail_sand_ball")),
    (YT, "when", KEYS, [12, 1, 2], "Winter is the best time on patch reefs in 30-40 ft.", tip(M + "patch_reefs_winter_30_40")),
    (MU, "catch", KEYS, [], "Drifting slower than 1 mph, 6-8 oz is enough. Faster than that, back into the current to slow the boat, with only two baits out.", ["fsftv_mutton2"]),
    ("sailfish", "look", SE, [12, 1, 2, 3, 4], "Clean blue water in 80-180 ft with the current running north. Free-jumping sails are a good sign. Dark green water: leave.", tip(M + "sail_80_180_blue")),
    ("swordfish", "look", SE, [], "By day off Miami: 1,600-2,000 ft, on bumps and holes just east of the steep drop. Start south and drift north.", tip(M + "sword_1600_2000")),
    ("permit", "catch", KEYS, [3, 4, 5], "On wrecks and reefs: a silver-dollar live crab on a 3/4 oz jighead and 20 lb line, dropped from up-current.", tip(M + "permit_crab_on_jig")),
    ("blacktip_shark", "look", KEYS, [], "Flats 3-5 ft deep beside a deep channel, while the water moves. Chum with fresh barracuda or jack and wait until you see one to cast.", tip(M + "flats_sharks_wait")),
    ("gray_snapper", "catch", KEYS, [], "Bridges: a live shrimp on a 1/4 to 1 oz jighead, just heavy enough for the current.", tip(M + "keys_bridge_shrimp")),
]
# fish, regions, move minutes, text, sources
SLOW = [
    (PO, NE, None, "Fresh ghost shrimp untouched for two minutes? Nobody is home. Move 30 to 50 yards and try each side of the run-out.", ["josfc_surf"]),
    ("southern_kingfish", NE, None, "Fresh ghost shrimp untouched for two minutes? Nobody is home. Move 30 to 50 yards and try each side of the run-out.", ["josfc_surf"]),
    (WA, NE, None, "Fast lures not working? Slow to about 8 knots and pull ballyhoo. Be on your best spot for the hour before slack tide.", ["rh_grant_wahoo"]),
    ("sailfish", SE, None, "One drift and no bites? Move. If you got bites, run back and do the same drift again.", ["fsftv_sail"]),
    (GT, SEK, None, "No bite in 3 to 5 minutes? Wind up 50 ft and let it back down on new mud. If the bottom has dropped away, run back up and drift it again.", ["fsftv_tile"]),
    (BT, SEK, None, "No bite in 3 to 5 minutes? Wind up 50 ft and let it back down on new mud.", ["fsftv_tile"]),
    (VS, SE, None, "They may all sit on one corner of the wreck. Drift every side, two or three times each, before you leave.", ["fsftv_snapper"]),
    (MU, KEYS, None, "Change depth, not just the spot. If 225 ft is empty, try 165.", ["fsftv_mutton2"]),
    (YT, KEYS, 45, "Nothing after 30 to 45 minutes of chum? Move. If the wind is against the current, go 2 or 3 miles along the reef.", tip(M + "patch_reefs_move_after_45") + ["fsftv_yellowtail"]),
    (BF, SE, None, "From 10 to 4, look for a fuzzy layer of squid off the bottom in 350-500 ft and jig the lowest 50 ft.", tip(M + "blackfin_midday_350_500")),
    ("swordfish", SE, None, "Move the lead every five minutes, from 50 to 200 ft off the bottom. Small change in the rod tip? Drop back 50 ft, wait, then wind.", tip(M + "sword_bite_drop_back")),
    ("common_snook", SE, None, "On a pier, stop casting out. Work the bait along the pilings in the first third, close to the sand.", ["fsftv_shore"]),
]
HOURS = []


def main():
    gp, sp, rp = (os.path.join(ROOT, "data", n) for n in ("fish-guide.json", "slow-bite.json", "source-reviews.json"))
    g, s, r = (json.load(open(p, encoding="utf-8")) for p in (gp, sp, rp))
    if "josfc_surf" in r["sources"]:
        sys.exit("Already applied. Edit the JSON files instead.")
    for sid, (title, vid) in SHOWS.items():
        r["sources"][sid] = {"title": title, "url": f"https://www.youtube.com/watch?v={vid}", "kind": "magazine", "read": "yes", "area": "florida",
                             "note": "Video: captions read in full Dec 24."}
    for fish, key, regions, months, text, src in GUIDE:
        g["fish"][fish].setdefault(key, []).append({**({"months": months} if months else {}), **({"regions": regions} if regions else {}), "text": text, "src": src})
    for fish, regions, mins, text, src in SLOW:
        s["slow"].setdefault(fish, []).append({**({"regions": regions} if regions else {}), **({"moveMin": mins} if mins else {}), "text": text, "src": src})
    for fish, regions, a, b, src in HOURS:
        s["hours"].setdefault(fish, []).append({"regions": regions, "from": a, "to": b, "src": src})
    for p, d in ((gp, g), (sp, s), (rp, r)):
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d, indent=1, ensure_ascii=False) + "\n")
    print(f"added {len(GUIDE)} card lines, {len(SLOW)} slow-bite lines")


if __name__ == "__main__":
    main()
