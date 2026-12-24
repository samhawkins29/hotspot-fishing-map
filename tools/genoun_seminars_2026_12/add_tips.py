#!/usr/bin/env python3
"""Add Capt. Mike Genoun's nine seminar videos (sent by Samuel, Dec 24, 2026) to data/expert-tips.json.

Applied once on 2026-12-24. It refuses to run again: edit data/expert-tips.json from now on.
Tips are in our own words from the captions, each with its moment in the video. No size, bag or season limits.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, "data", "expert-tips.json")
DAY = "2026-12-24"
READ = "Captions read in full on YouTube, Dec 24, 2026. Tips are paraphrased; each tip's timestamp points to the moment in the video."

# short name -> (video id, title, date, extra note)
VIDEOS = {
    "wahoo": ("3CJIeIJvSdc", "Hot New Wahoo Tactics | Wahoo Tactics Trolling Tips | Novice to Expert Wahoo Trolling", "2024-01-10",
              "He is sponsored by Nomad, says so in the talk, and recommends its lures. He also says this replaces the high-speed method in his 2016 seminar."),
    "queen": ("-TtdYQ6OZpE", "Queen Snapper 2024 | Snowy Grouper Seminar", "2022-08-26",
              "The same talk as src_yt_DK0SKqZwKRo on another channel, so most of it was already here. Never count the two as separate support."),
    "slammers": ("BMwCnTWFps8", "Slammers Dolphin Fishing Seminar", "2022-07-26", ""),
    "mutton": ("XS-MXCPw2Xs", "Mutton Snapper Seminar - Florida Sport Fishing TV - Filmed Live", "2022-02-13", ""),
    "snook": ("BnYmA-E5VIA", "South Florida Snook Seminar - Florida Sport Fishing TV - Best Rigs, Baits, Locations", "2020-01-12",
              "He states size limits and seasons that are out of date. None were copied."),
    "deep": ("YIyyIRVAmGc", "Fishing Deep Seminar - Florida Sport Fishing TV - Catch More King Mackerel & Wahoo", "2018-01-30", ""),
    "jig": ("qDA-94qRBGA", "Slow Pitch Jigging Live Seminar", "2019-03-31",
            "He designs and sells the slow-pitch rods in the talk (Chaos) and uses sponsors' line."),
    "grouper": ("zvlh2xQXmPg", "Grouper Grouper Grouper - Florida Sport Fishing TV - Live IG Seminar", "2021-04-26", ""),
    "dolphin": ("o0z1bJHsqHQ", "Dolphin Fishing Seminar - Florida Sport Fishing TV - Filmed Live", "2018-03-11", ""),
}

W, M, S, K, D = ["wahoo"], ["mutton_snapper"], ["common_snook"], ["king_mackerel"], ["dolphinfish"]
SE, KEYS, BOTH, SW = ["SE"], ["KEYS"], ["SE", "KEYS"], ["SW"]
WINTER = [11, 12, 1, 2, 3]
NEW, OK, DIFF = "new_info", "agrees", "differs"


# (slug, video, time, species, regions, months, category, summary, claim, depth(min, max) or None, gear or None,
#  review status, review note, supported_by, contradicted_by, science)
T = [
    # ---- wahoo, 2024 talk
    ("plugs_best_wahoo_method", "wahoo", "20:25", W, BOTH, [], "technique", "Deep-diving plugs are now his best wahoo method",
     "Big deep-diving plugs, pulled in a spread of four, catch him more wahoo than anything else he has tried, and one person can run them. He pulls them off Broward, Palm Beach and the Keys, not in the Bahamas, where barracuda eat them.",
     None, {"lure_or_bait": "Deep-diving plugs, 165 to 220 mm"}, OK, "tackle.json lists deep-diving plugs for Keys wahoo. Bar Jacks found diving plugs rarely worked for them off SE Florida.",
     ["joel_brandenburg_wahoo_live_bonita_and_troll"], ["bar_jacks_yt_sea_witch_with_bonito_strip_is_the_top_l"]),
    ("plugs_10_mph", "wahoo", "33:57", W, BOTH, [], "technique", "Pull plugs at about 10 mph, set by the pull on the lure",
     "About 10 mph for plugs; much faster and they blow out. Go by how hard the lure pulls, not the GPS: that can read 10 to 10.5 mph going with the current and about 8.5 going into it.",
     None, None, NEW, "Slower than the 14 to 15 knots in his own 2016 high-speed talk. He says he changed his mind. Brandenburg pulls similar plugs near 6 knots.", [], []),
    ("plug_leader_220_mono", "wahoo", "24:22", W, BOTH, [], "rig", "Plug leader: 30 in of 220 lb hard mono, no wire, no snap",
     "He crimps 30 inches of 220 lb extra-hard mono between the plug and a 200 lb ball-bearing swivel, with a small loop at the lure. No wire and no snap, because the plug swims better. Feel the leader after every fish and swap it if it is nicked.",
     None, {"leader": "30 in of 220 lb extra-hard mono", "weight": None, "other": "200 lb ball-bearing barrel swivel, crimped"}, DIFF,
     "The app says wahoo cut mono and to use wire everywhere. His reason: the fish hits the plug, not the leader, on the bigger sizes. He says the smallest plug does get cut off most.", [], []),
    ("plug_reel_line_topshot", "wahoo", "38:06", W, BOTH, [], "tackle", "Size 30 two-speed, 65 lb metered braid, 25 ft of 100 lb mono",
     "A 60 to 130 lb bent-butt rod, a size 30 two-speed reel with a strong drag, and 65 lb braid that changes color every 50 feet so each lure goes back to the same distance. On top, 25 feet of 100 lb mono joined with an Alberto knot; 80 lb broke on him.",
     None, {"rod": "60-130 lb bent-butt trolling rod", "reel": "Size 30 two-speed", "main_line": "65 lb metered braid", "leader": "25-26 ft of 100 lb mono top shot"}, OK,
     "Same idea as Bar Jacks' 80 lb braid with a mono top shot.", ["bar_jacks_yt_tld50_80_lb_braid_100_ft_60_lb_mono_top"], []),
    ("plug_hooks_9_0_inline", "wahoo", "50:52", W, BOTH, [], "tackle", "Swap plug trebles for 9/0 inline single hooks",
     "He takes off the factory hooks, which lost him about half his bites, and puts on 9/0 inline single tuna hooks with two split rings each so the hook sits right, rear point up. Change the 300 lb split rings after every 3 to 5 hours of trolling.",
     None, {"hook": "9/0 inline single hooks (VMC 8700) on doubled 300 lb split rings"}, NEW, "", [], []),
    ("plug_spread_6543", "wahoo", "1:27:29", W, BOTH, [], "technique", "Four-plug spread: 330, 280, 230 and 180 ft back, deepest closest",
     "Set the farthest and shallowest first: a 180 plug 330 feet back, a 165 at 280, a 200 at 230 and a 220 at 180, so the biggest and deepest is closest to the boat. More than 8 in 10 of his bites come on that closest, deepest one.",
     None, None, NEW, "Distances match the 50 ft color changes on his line (6, 5, 4 and 3 sections plus the leader).", [], []),
    ("wahoo_key_depth_by_area", "wahoo", "5:51", W, BOTH, [], "depth", "Key wahoo zone: 100-200 ft; 130-150 off Broward, 180-190 in the Keys",
     "The best zone is 100 to 200 feet of water: about 130 to 150 off Broward and about 180 to 190 off the Keys.",
     (130, 190), None, OK, "Inside the app's best wahoo depth (130-600 ft).", ["bar_jacks_yt_troll_100_350_ft_zigzag_over_200_ft_wrec"], []),
    ("wahoo_on_edge_before_7", "wahoo", "1:02:47", W, BOTH, [], "timing", "Be on the edge before 7; best bite is over by 9 to 10",
     "Have lures in on the edge before 7 a.m. The best of it is over by 9 or 10. Nearly every wahoo he opens early has an empty stomach: they come up the edge from deep water to feed at dawn.",
     None, None, OK, "Same as his 2016 talk and two other sources in the app.", ["gotemongreg_yt_be_out_for_the_sunrise_bite", "josfc_club_wahoo_18kt_timing"], []),
    ("wahoo_grass_kills_plug", "wahoo", "1:07:31", W, BOTH, [], "technique", "Any grass on a plug means no bites: move or slow-troll live bait",
     "One strand of grass on a plug and it won't get bit. If grass is everywhere, move, or put the plugs away and slow-troll live blue runners.",
     None, None, NEW, "", ["ray_markham_slow_troll_live"], []),
    ("wahoo_skip_green_water_2024", "wahoo", "1:11:29", W, BOTH, [], "location", "Skip green water: 13 blank trips in one green September",
     "He wants clean blue water. In September 2022 the edge stayed green and he went 13 trips without a wahoo.",
     None, None, OK, "Wahoo are scored as blue-water fish in the app.", [], []),
    ("wahoo_loose_s_connect_wrecks", "wahoo", "1:13:52", W, BOTH, [], "technique", "Troll a loose S along the edge and link the wrecks",
     "Follow one depth in a loose S rather than big zigzags, and run from wreck to wreck in 170 to 200 feet. Work the same proven stretch over and over instead of looking for new water.",
     (170, 200), None, OK, "Depth is in the app's best range and wahoo are scored on wrecks and ledges.", ["josfc_club_wahoo_packs_circle_back"], []),
    ("wahoo_chop_go_into_sea", "wahoo", "1:23:31", W, BOTH, [], "boat_handling", "Plugs like calm seas; in a chop, troll into it",
     "Plugs work best in seas of 1 to 2 feet. When it is choppy, troll into the sea so the boat holds a steady speed instead of surging.",
     None, None, NEW, "", [], []),
    ("wahoo_keep_moving_5_8_s", "wahoo", "1:44:13", W, BOTH, [], "fight", "After a strike keep going 5-8 seconds, then idle, never neutral",
     "Keep the speed for 5 to 8 seconds after a strike, which often brings a second one. Then drop to idle but stay in gear, and leave the other plugs out while you fight the fish.",
     None, None, OK, "Same as his 2016 talk; the Mayport crew also stays in gear at 4 to 5 knots.", ["maire_wahoo_hookup"], []),
    ("wahoo_backup_15_mph", "wahoo", "1:52:10", W, BOTH, [], "technique", "If plugs fail: four small high-speed lures at 15 mph on cable",
     "His second plan is four bullet-shaped high-speed lures at 15 mph at the same four distances, on about 30 inches of 175 lb cable. It covers more water but doubled his fuel burn.",
     None, {"leader": "About 30 in of 175 lb cable", "lure_or_bait": "Four small high-speed lures (Nomad Mad Mac)"}, OK,
     "Bar Jacks pulls the same kind of lure at 12 to 15 knots.", ["bar_jacks_yt_high_speed_lures_for_12_15_kt_no_rigging"], []),

    # ---- mutton
    ("mutton_big_150_250", "mutton", "16:07", M, BOTH, [9, 10, 11, 12, 1, 2], "depth", "Biggest muttons: 150-250 ft, fall through winter",
     "His big ones come from 150 to 250 feet from about September through winter.",
     (150, 250), None, DIFF, "Deeper than the app's best mutton depth (30-120 ft), and Brandenburg has them moving inside 150 ft as it cools. But kept fish in NOAA's angler survey also run bigger farther out.", [], ["joel_brandenburg_mutton_cool_shallow"]),
    ("mutton_sand_away_from_wreck", "mutton", "21:40", M, BOTH, [], "location", "Fish the sand well down-current of the wreck, not the wreck",
     "Muttons roam the sand around a wreck. He drifts well away on the down-current side, often 300 to 400 yards or more, and loses far fewer fish to sharks: about 1 in 4 instead of 3 in 4.",
     None, None, OK, "Brandenburg fishes the sand beside wrecks too; GCOOS lists sand beside reef as mutton bottom.",
     ["joel_brandenburg_mutton_fish_the_sand", "td_awgustadawg_mutton_drift_hogfish"], []),
    ("mutton_marked_not_biting_wait", "mutton", "24:51", M, BOTH, [], "timing", "Marking fish but no bites? Wait, they may turn on",
     "Zoom the sounder in on the bottom 20 feet. Fish that show there may not feed until a certain time, so give them a chance before leaving.",
     None, None, NEW, "", [], []),
    ("mutton_drift_grouper_anchor", "mutton", "27:15", ["mutton_snapper", "black_grouper"], BOTH, [], "boat_handling", "Drift for muttons, anchor for grouper",
     "Drift for muttons, because they roam. Anchor for grouper, because they stay by their hole.",
     None, None, OK, "Tagged black grouper at the Dry Tortugas kept to a home area.", ["td_awgustadawg_mutton_drift_hogfish"], []),
    ("mutton_fresh_baits", "mutton", "30:25", M, BOTH, [], "bait", "Mutton baits: live pinfish in the Keys, goggle-eye up the coast, all fresh",
     "Live pinfish in the Keys; live goggle-eye, pilchard, threadfin or ballyhoo off southeast Florida. For dead bait use it fresh, never frozen: butterflied ballyhoo, a goggle-eye cut on a slant, or a kingfish strip folded skin to skin. Leave the hook point showing.",
     None, None, OK, "Brandenburg lists the same live baits and butterflied ballyhoo.", ["joel_brandenburg_mutton_cool_shallow", "joel_brandenburg_mutton_warm_deep"], []),
    ("mutton_long_leader_removable_lead", "mutton", "47:04", M, BOTH, [], "rig", "50-60 ft of 40 lb fluoro with a lead you unclip mid-fight",
     "40 lb braid with a small loop tied about a foot above the knot, then 50 to 60 feet of 40 lb fluorocarbon to a 7/0 inline circle hook. An 8 to 16 oz bank sinker on a short piece of 100 lb mono clips to the loop, so you unclip it on the way up and never hand-line the leader.",
     None, {"rod": "8 ft, 20-40 lb conventional", "main_line": "40 lb braid", "leader": "50-60 ft of 40 lb fluorocarbon", "hook": "7/0 inline circle", "weight": "8-16 oz bank sinker (usually 10-12) on 100 lb mono"}, OK,
     "Brandenburg reports the same leader lengths.", ["joel_brandenburg_mutton_long_leader", "td_awgustadawg_mutton_drift_hogfish"], []),
    ("mutton_lead_off_bottom", "mutton", "56:34", M, BOTH, [], "technique", "Crank the lead a few turns off bottom so it doesn't thump",
     "Once the lead touches, reel up several turns. A sinker thumping the bottom scares fish. Leave the rod in the holder and let the circle hook do its job.",
     None, None, NEW, "He says the same about grouper in his 2021 talk.", [], []),
    ("mutton_light_drag_first_run", "mutton", "59:00", M, BOTH, [], "fight", "Lighter drag: let a big mutton make its first run",
     "Over open sand, ease the drag and let the first run go. Trying to stop it is how big ones break off.", None, None, NEW, "", [], []),
    ("mutton_jig_while_baiting", "mutton", "1:02:59", M, BOTH, [], "technique", "Work a 250 g slow-pitch jig while the bait rod soaks",
     "While a bait rod sits in the holder he works a 250 gram slow-pitch jig in the bottom 20 feet with small slow lifts, on 30 lb braid and 15 to 20 feet of 40 lb fluorocarbon. Watch for the line going slack on the drop.",
     None, {"main_line": "30 lb braid", "leader": "15-20 ft of 40 lb fluorocarbon", "lure_or_bait": "250 g slow-pitch jig, silver with glow"}, OK,
     "Brandenburg also jigs deep muttons in the warm months.", ["joel_brandenburg_mutton_warm_deep"], []),
    ("mutton_patch_reef_rough_day", "mutton", "1:10:00", M, KEYS, [], "location", "Rough day: anchor and chum a 30 ft patch reef",
     "When it is too rough outside, anchor and chum a patch reef in about 30 feet. Use a 12 to 20 lb outfit, 30 lb fluorocarbon and a half-ounce jig head with a live pinfish or half a ballyhoo. The muttons are smaller there.",
     (25, 40), {"rod": "7 ft, 12-20 lb", "leader": "30 lb fluorocarbon", "weight": "1/2 oz jig head"}, OK, "In the app's best mutton depth. Divers also saw smaller muttons in shallow water.",
     ["boat_daddy_yt_anchor_up_current_50_ft_off_the_reef", "jamie_connell_hawk_channel_patches"], []),
    ("mutton_wrecks_by_trolling_steps", "mutton", "17:43", M, KEYS, [], "location", "Find small Keys wrecks by trolling in 25 ft depth steps",
     "Most Keys wrecks are small pieces, not ships. He finds his own by trolling along the edge in 25-foot depth steps and watching the sounder.", None, None, NEW, "", [], []),

    # ---- queens and snowies: only what the other upload of this talk did not already give us
    ("queen_heavier_when_current", "queen", "45:37", ["queen_snapper", "snowy_grouper"], KEYS, [], "tackle", "Bring a heavier rod and 5 lb of lead for hard current",
     "Along with the light outfit, carry a 50 to 100 lb rod and up to 5 pounds of lead for days when the current is strong.",
     None, {"rod": "50-100 lb", "weight": "Up to 5 lb"}, NEW, "", [], []),
    ("deep_drop_swivel_both_ends", "grouper", "54:12", ["queen_snapper", "snowy_grouper", "golden_tilefish"], [], [], "rig", "Ball-bearing snap swivel at both ends of a deep-drop rig",
     "Put a ball-bearing swivel at the top and the bottom of the rig. The lead spins all the way down and up and will ruin the leader without one.", None,
     {"other": "Ball-bearing snap swivel at top and bottom"}, NEW, "He says the same in the 2022 deep-drop talk.", [], []),

    # ---- dolphin
    ("dolphin_two_to_four_lines", "slammers", "23:18", D, BOTH, [], "technique", "Four trolling lines at most, often just two",
     "He trolls four lines at most and often two, so he can clear them fast when he sees fish.", None, None, OK, "He ran 6 to 8 lines in his 2018 talk. Other Keys crews also run two or three.",
     ["michael_sisto_yt_charter_spread_naked_ballyhoo_on_spinner"], []),
    ("dolphin_small_chugger_rig", "slammers", "27:30", D, BOTH, [], "rig", "Small 4-6 in chugger on 4-5 ft of 150 lb leader, 9/0 hook",
     "A 4 to 6 inch squid-shaped chugger or jet head at 8 to 10 mph, on 4 to 5 feet of 150 lb leader with a 50 lb ball-bearing swivel and a 9/0 long-shank hook. Where it runs behind the boat matters little.",
     None, {"leader": "4-5 ft of 150 lb", "hook": "9/0 long-shank", "lure_or_bait": "4-6 in chugger or jet head"}, OK, "George Poveromo's similar small lures run at 5 to 8 mph.", ["gp_slow_troll_dolphin"], []),
    ("dolphin_debris_with_depth", "slammers", "33:51", D, BOTH, [], "location", "Debris that hangs deep beats a flat pallet",
     "Something that hangs down in the water, like a rope covered in growth, holds more dolphin than a flat pallet, which mostly holds tripletail and small jacks.", None, None, OK, "Dolphin gathering on floating things is well known.",
     ["bud_n_marys_marina_yt_fish_any_floating_debris"], []),
    ("dolphin_small_birds_small_fish", "slammers", "36:16", D, BOTH, [], "location", "Small bird flocks mean small fish; a few low frigates mean big ones",
     "A flock of small birds is usually over small fish. One or a few frigatebirds flying low are over better ones.", None, None, OK, "Bouncer Smith also follows frigatebirds.", ["wpbfc_bouncer_smith_dolphin_birds_leader", "josh_jorgensen_dolphinfish_birds_mahi"], []),
    ("dolphin_marathon_650_ft", "slammers", "39:18", D, KEYS, [5, 6, 7, 8], "depth", "Off Marathon, start looking at the 650 ft drop, about 13-15 miles out",
     "Out of Marathon he starts looking where the flat bottom ends near 650 feet, about 13 to 15 miles out.", (650, 650), None, OK, "Inside the app's best dolphin depth and season.", [], []),
    ("dolphin_pitch_rotation", "slammers", "48:13", D, BOTH, [], "technique", "Four pitch rods ready: throw chunks, then whole squid on a 7/0",
     "After the first hookup hold speed 5 to 8 seconds, throw a few chunks while still moving, then pitch a whole squid on a 7/0 live-bait hook. Keep four spinning rods ready and use them one at a time. Don't overfeed the school.",
     None, {"rod": "Spinning, 30 lb braid", "hook": "7/0 live-bait hook", "lure_or_bait": "Whole squid"}, OK, "Bar Jacks keeps mahi at the boat with bonito chunks the same way.", ["bar_jacks_yt_free_swim_live_pilchards_chum_with_bonit"], []),
    ("dolphin_big_leave_schoolies", "slammers", "1:01:52", D, BOTH, [], "technique", "For a big one: leave the schoolies, two rods, big baits",
     "To catch big dolphin, leave the small ones and look for a few low frigatebirds. Pull just two rods with a whole big squid or a fresh unskirted ballyhoo.", None, None, OK,
     "His 2018 talk says the same: big baits, and skip the small ones.", ["wpbfc_jay_pottlitzer_may_dolphin_pitch"], []),
    ("dolphin_low_rod_slow_fight", "slammers", "1:19:27", D, BOTH, [], "fight", "Rod tip low, close the gap with the boat, expect 40-60 minutes",
     "Keep the rod tip low so it jumps less, and ease the boat toward the fish instead of cranking. A 30 to 50 lb fish on 20 lb gear takes 40 to 60 minutes.", None, None, NEW, "", [], []),
    ("dolphin_picky_leader_steps", "slammers", "1:33:02", D, BOTH, [], "technique", "Picky fish: step the leader down 40, 30, then 20 lb",
     "When they look and won't eat, drop the leader from 40 to 30 to 20 lb.", None, {"leader": "40, 30, then 20 lb fluorocarbon"}, OK, "Bouncer Smith goes to 20 lb for picky fish.", ["wpbfc_bouncer_smith_dolphin_birds_leader"], []),
    ("dolphin_stop_at_debris", "dolphin", "58:59", D, BOTH, [], "technique", "No bite trolling past debris? Stop and chunk 15-20 minutes",
     "Fish under debris can sit deep and ignore trolled baits. His diver once found about 25 under a floating log that had given no bites. Stop, throw chunks and give it 15 to 20 minutes.",
     None, None, OK, "Other crews say to work every piece of floating debris.", ["josh_jorgensen_yt_check_every_piece_of_debris", "bud_n_marys_marina_yt_fish_any_floating_debris"], []),
    ("dolphin_jig_under_debris_wahoo", "dolphin", "1:02:58", ["wahoo", "dolphinfish"], BOTH, [], "technique", "Drop a jig 300 ft under debris for wahoo",
     "Keep a diamond jig or bucktail on a little wire ready. Drop it to about 300 feet under floating debris and rip it back; wahoo often hang below the dolphin.", None,
     {"leader": "Short piece of wire", "lure_or_bait": "Diamond jig or bucktail"}, OK, "Brandenburg also looks for wahoo under big floating objects.", ["joel_brandenburg_december_blackfin_humps_floaters"], []),
    ("dolphin_deep_line_in_spread", "dolphin", "37:07", D, BOTH, [], "technique", "Run one bait deep: #8 planer or a big-lipped plug down the middle",
     "Dolphin feed below the surface too. Run one deep line down the middle: a ballyhoo on 100 feet of leader behind a #8 planer, or a big-lipped plug on braid that swims 18 to 25 feet down.",
     None, {"leader": "100 ft behind the planer", "weight": "#8 planer"}, NEW, "Tagged dolphin do dive deep.", ["bar_jacks_yt_planers_take_baits_50_ft_down"], []),
    ("dolphin_healthy_weed", "dolphin", "15:14", D, BOTH, [], "location", "Scoop the weed and shake it: no shrimp or crabs, keep moving",
     "Good weed is golden and alive. Scoop some with a bait net and shake it on the deck; shrimp, crabs and tiny fish mean it is worth fishing. Pale, dull weed full of seagrass is not.", None, None, OK,
     "Florida Sportsman also says to skip weed with no small bait under it.", [], []),
    ("dolphin_past_the_crowd", "dolphin", "13:39", D, SE, [], "location", "Most boats stop at 10 miles: go past them",
     "He thinks about 9 in 10 trolling boats here never pass 10 miles. Going past them finds dolphin that have seen fewer lures, unless good weed or birds are close in.", None, None, OK, "Jorgensen also ran farther out to find them.", ["josh_jorgensen_dolphinfish_birds_mahi"], []),
    ("dolphin_winter_closer", "dolphin", "1:15:42", D, SE, [12, 1, 2], "timing", "Winter dolphin off southeast Florida: 200-600 ft, often bigger",
     "In winter he sees fewer but often bigger dolphin close in, in about 200 to 600 feet, on kite baits.", (200, 600), None, NEW,
     "Depth fits. The app has December to February as the slow months off southeast Florida.", [], []),
    ("dolphin_early_in_summer_heat", "dolphin", "1:16:28", D, SE, [6, 7, 8], "timing", "In summer heat, go at first light",
     "On hot, still summer days he wants to be fishing early, while fish are nearer the top. Leaving the ramp at mid-morning is too late.", None, None, DIFF,
     "In another talk about Marathon he says the bite often starts around 10 a.m. The two don't agree.", [], []),
    ("dolphin_lure_on_wave_face", "dolphin", "31:34", D, BOTH, [], "technique", "Keep each lure on the front face of the wake wave",
     "Set each lure on the front face of a wake wave, where a real baitfish would swim, not on the back side. Start near 6 knots with ballyhoo and up to 10 with lures.", None, None, OK, "Poveromo trolls ballyhoo at 5 to 8 mph.", ["gp_slow_troll_dolphin"], []),
    ("dolphin_binoculars", "dolphin", "52:36", D, BOTH, [], "tackle", "Good binoculars find more dolphin than any lure",
     "Keep someone looking with binoculars the whole time, for birds, boards and weed. He has found many fish that way that he would have driven past.", None, None, NEW, "", [], []),

    # ---- snook (nothing here for piers on purpose: see the research note)
    ("snook_inlets_moving_water", "snook", "8:01", S, SE, [5, 6, 7, 8, 9], "location", "Summer snook stack in the inlets and bite only on moving water",
     "From spring to fall, most of all in summer, snook gather in the inlets. They lie on the bottom and bite when the water moves; the outgoing tide is often better.", None, None, OK, "The app has May to September as peak snook season here.",
     ["td_boodreaux_stuart_inlet_sardines", "mike_holliday_yt_snook_stack_up_in_stuart_estuary_in_summ"], []),
    ("snook_jupiter_rig_numbers", "snook", "12:05", S, SE, [], "rig", "Inlet rig: sliding 2-4 oz egg, 24-30 in leader, 5/0 circle",
     "A 2 to 4 oz egg sinker (1 to 2 in weak current) slides on 6 to 8 inches of mono between two swivels, then 24 to 30 inches of leader to a 5/0 light-wire circle hook. A 7 to 8 ft spinning rod with 20 lb braid.",
     None, {"rod": "7-8 ft spinning", "main_line": "20 lb braid or 20-30 lb mono", "leader": "24-30 in of fluorocarbon", "hook": "5/0 circle", "weight": "2-4 oz egg (1-2 oz in weak current)"}, OK, "The same Jupiter rig is in tackle.json from Florida Sportsman.", [], []),
    ("snook_leader_steps", "snook", "16:10", S, SE, [], "technique", "No bites: step the leader down from 60 to 50, 40, then 30 lb",
     "Start with 60 lb fluorocarbon, since big snook have sharp gill plates. If they won't eat, go to 50, 40 and then 30, and no lighter.", None, {"leader": "60 lb fluorocarbon, stepping down to 30"}, NEW, "", [], []),
    ("snook_beach_trough", "snook", "20:22", S, SE, [5, 6, 7, 8, 9], "location", "Beach snook swim in the trough at your feet: walk and look",
     "Along the beach they cruise the trough a few feet from the sand. Walk and look before you cast. A light 7 to 8 ft rod, 30 lb fluorocarbon, a 2/0 to 3/0 circle hook and a 3 to 4 inch live bait caught in the wash.",
     None, {"rod": "7-8 ft light spinning", "main_line": "10-15 lb braid", "leader": "30 lb fluorocarbon", "hook": "2/0-3/0 circle"}, OK, "FWC lists beaches as snook habitat, and the app's snook tackle names beach troughs.", [], []),
    ("snook_bridge_night_2_5", "snook", "37:19", S, SE, [], "timing", "Bridge snook at night, best about 2 to 5 a.m.",
     "Fish the shadow lines of lighted bridges at night. The best hours are about 2 to 5 a.m., with the least boat traffic.", None, None, NEW, "Night fishing under lights fits other captains; the 2 to 5 a.m. window is his alone.", ["badfish_tv_yt_flarehawks_at_night_for_tarpon_snook"], []),
    ("snook_flarehawk_with_current", "snook", "44:36", S, SE, [], "technique", "Cast a 1-2 oz Flarehawk up-current, reel just faster than the water",
     "Cast a 1 to 2 oz bucktail (Flarehawk) up-current, let it sink near bottom and reel just faster than the current. White in clear water, chartreuse or red in dark water.",
     None, {"rod": "8 ft, 30-60 lb", "main_line": "65 lb braid", "leader": "60-80 lb", "lure_or_bait": "1-2 oz Flarehawk"}, OK, "Tank Diaz fishes the same jig and colors at Keys bridges.",
     ["tank_diaz_yt_flarehawk_jig_white_or_chartreuse_red", "badfish_tv_yt_flarehawks_at_night_for_tarpon_snook"], []),
    ("snook_spillway_gates", "snook", "53:34", S, SE, [], "timing", "Spillway snook bite only when the gates are open",
     "At spillways they feed when the gates open, before or after heavy rain, and shut off when the water stops. Drop the bait right at your feet: live cichlid, bluegill or shiner under a small float. Obey the no-fishing signs.",
     None, {"rod": "30-60 lb class", "main_line": "80 lb braid", "leader": "80 lb"}, NEW, "", [], []),

    # ---- planers and downriggers
    ("deep_summer_midday", "deep", "0:07", ["king_mackerel", "wahoo"], SE, [6, 7, 8, 9], "technique", "Summer or midday: get baits deep once the sun is up",
     "Heat and bright sun push bait and fish down. After about 9 or 10 a.m. in summer, get baits deep with planers or downriggers.", None, None, OK, "Kings go deep in summer heat in his magazine article and in other captains' two-depth downrigger spreads.",
     ["bar_jacks_yt_planers_take_baits_50_ft_down", "reel_hazardous_yt_five_line_king_spread_with_two_downrigge"], []),
    ("deep_two_planers", "deep", "7:16", ["king_mackerel", "wahoo"], SE, [], "technique", "Two planers: a small one 200 ft back, a big one 100 ft back",
     "Pull two different sizes so they don't tangle: a #3 or #4 about 200 feet back and a #6 or #8 about 100 feet back. That puts baits near 15 to 20 and 30 to 35 feet down. As a rule, 2 feet of line gives 1 foot of depth. Then move both toward the one that gets bit.",
     None, {"weight": "#3-4 and #6-8 planers"}, OK, "Bar Jacks runs planer baits 30 to 40 ft down for the same fish.", ["bar_jacks_yt_run_sea_witches_on_a_planer_at_30_40_ft"], []),
    ("deep_planer_long_leader", "deep", "18:18", ["king_mackerel", "wahoo"], SE, [], "rig", "100 ft of 50 lb fluoro behind the planer beat 50 ft",
     "He uses 100 feet of 50 lb fluorocarbon between the planer and the bait. Fifty feet caught fewer. 100 lb braid on the reel, never mono, or the planer won't trip.",
     None, {"rod": "Heavy 8 ft", "main_line": "100 lb braid", "leader": "100 ft of 50 lb fluorocarbon"}, NEW, "", [], []),
    ("deep_planer_mono_twice_bites", "deep", "29:17", ["king_mackerel", "wahoo"], SE, [], "rig", "Ballyhoo and sea witch on mono: twice the bites of wire",
     "A ballyhoo behind a sea witch, fished on mono behind a planer, gets him about twice the bites of the same bait on wire. He accepts a few cut-offs.", None, {"lure_or_bait": "Ballyhoo with a sea witch"}, OK,
     "Bar Jacks also gets more bites behind planers on light leader with no wire.", ["bar_jacks_yt_drop_to_40_lb_leader_for_more_bites"], []),
    ("deep_downrigger_live", "deep", "44:35", K, SE, [], "technique", "Downrigger: live bait 100 ft back, two depths, 2-3 knots",
     "Clip a live goggle-eye or blue runner about 100 feet behind the ball and pull it at 2 to 3 knots at most. Run two depths and keep the cable angle under about 30 degrees. Too fast? Shut one engine off or drag a bucket.",
     None, {"weight": "8 lb downrigger ball"}, OK, "Other king captains run live baits on downriggers at two depths.",
     ["joe_palermo_kings_slow_troll", "reel_hazardous_yt_five_line_king_spread_with_two_downrigge", "just_fishing_in_florida_yt_pogie_on_downrigger_at_30_ft_plus_surfac"], []),
    ("deep_find_bite_depth", "deep", "27:41", ["king_mackerel", "wahoo"], SE, [], "depth", "Work the edge from 75 to 300 ft until you find the day's depth",
     "He pulls planers along the edge in 75 to 300 feet and, once a fish bites, stays in that depth.", (75, 300), None, OK, "Overlaps the app's king and wahoo depths.", [], []),

    # ---- slow-pitch jigging
    ("jig_blackfin_midday_deep", "jig", "1:51:03", ["blackfin_tuna"], SE, [], "depth", "Midday blackfin sit on the bottom in 400-600 ft eating tiny squid",
     "When blackfin vanish from the edge in bright sun, he finds them near bottom in 400 to 600 feet, eating squid and shrimp an inch long or less. They come back up to the edge late in the day.",
     (400, 600), None, OK, "Inside the app's best blackfin depth. Connell found Keys blackfin at 400 ft and deeper on little squid.", ["jamie_connell_blackfin_deep_squid"], []),
    ("jig_blackfin_whole_column", "jig", "1:12:26", ["blackfin_tuna"], SE, [], "technique", "Blackfin: drop to bottom, work up 100-200 ft, a bit faster",
     "Always touch bottom first, then work the jig up 100 to 200 feet and drop again. Go a little faster than for bottom fish, and expect bites while it falls: the line goes slack.", None, None, OK,
     "Tim Lewis works jigs up from the bottom for them too.", ["tim_lewis_blackfin_jigs", "johnnyjigstv_yt_slow_pitch_setup_with_30_lb_braid_300_g"], []),
    ("jig_best_10_to_3", "jig", "1:30:48", ["golden_tilefish", "blackfin_tuna"], SE, [], "timing", "Deep jigging is best from 10 a.m. to 3 p.m.",
     "His best slow-pitch bites in deep water come between 10 a.m. and 3 p.m., in bright sun, when the edge is slow.", None, None, OK, "Matches the midday golden tilefish bite in the app.", [], []),
    ("jig_bottom_fish_tight", "jig", "1:12:26", ["mutton_snapper", "red_grouper", "golden_tilefish", "snowy_grouper"], [], [], "technique", "Bottom fish: stay low and go slow, using the reel, not the rod",
     "Let the reel do it: a quarter, half or full turn bends the rod, the rod springs back and the jig flips sideways. Keep bottom-fish jigs in the bottom 10 to 50 feet and move slowly.", None, None, OK,
     "Two Gulf crews also keep jigs near bottom and get bites on the drop.", ["fisher_family_adventures_yt_flutter_jig_or_jig_head_with_squid", "capt_gordy_lucky_strike_yt_jigs_drop_fast_fish_tight_to_bottom"], []),
    ("jig_leader_10_ft", "jig", "47:41", ["golden_tilefish", "blackfin_tuna", "red_grouper", "king_mackerel"], [], [], "rig", "10 ft of fluoro: 30 lb for tilefish, 80 lb when kings are around",
     "Ten feet of fluorocarbon is enough; 25 feet caught no more. 30 lb for gray tilefish, 40 at most, and 80 lb when kingfish are around. He never uses wire on these jigs. Alberto knot to the braid, clinch knot to a 75 to 100 lb solid ring.",
     None, {"leader": "10 ft fluorocarbon: 30-40 lb, or 80 lb around kings", "other": "75-100 lb solid ring"}, NEW, "", [], []),
    ("jig_deeper_lighter_line", "jig", "39:48", ["golden_tilefish", "snowy_grouper", "blackfin_tuna"], [], [], "tackle", "Deeper water wants thinner line, not heavier",
     "Thin braid drags less in the current, so the jig stays under the boat. He goes down to 20 lb braid in 600 to 900 feet with a reel that holds plenty of it, and 30 lb shallower.", None,
     {"main_line": "20 lb braid deep, 30 lb shallower"}, OK, "The app's captains also use 30 lb braid for this.", ["johnnyjigstv_yt_slow_pitch_setup_with_30_lb_braid_300_g"], []),
    ("jig_weight_and_shape", "jig", "1:02:08", ["golden_tilefish", "blackfin_tuna", "red_grouper", "mutton_snapper"], SE, [], "tackle", "150 g up to 450 g; slim jigs in current, wide ones when it's slack",
     "150 grams is about the lightest he uses off southeast Florida, up to 400 to 450 in the deepest water. Long slim jigs for strong current, short wide leaf shapes when there is little. Pick one with some flash and some glow. A $7 to $15 jig is fine for most of it.",
     None, {"lure_or_bait": "150-450 g slow-pitch jig, flash and glow"}, OK, "JohnnyJigs also goes up to 420 g to stay on bottom in a fast drift.", ["johnnyjigstv_yt_420_g_jig_in_250_ft_for_more_bottom_time"], []),
    ("jig_reel_dont_pump", "jig", "1:22:10", ["blackfin_tuna", "golden_tilefish", "red_grouper"], [], [], "fight", "Don't pump the rod: point it at the line and wind steadily",
     "Slow-pitch rods are made to flip jigs, not lift fish. Point the rod down toward the line and wind steadily. Never raise it high.", None, None, OK, "JohnnyJigs reels heavy jigs the same way.", ["johnnyjigstv_yt_steady_reeling_no_pumping_with_heavy_jig"], []),
    ("jig_stay_off_the_wreck", "jig", "1:39:04", ["greater_amberjack", "black_grouper"], SE, [], "technique", "Four hooks snag: don't drop a jig onto a wreck",
     "With four hooks, a jig that touches a wreck is usually gone. Fish beside it, or stop the jig above it. If it hangs, ease the drag and bounce it; don't pull.", None, None, NEW, "", [], []),
    ("jig_gray_tile_375_425", "jig", "46:52", ["blueline_tilefish"], SE, [], "depth", "Gray (blueline) tilefish on jigs: 375-425 ft over mud",
     "He jigs gray tilefish on the bottom in about 375 to 425 feet, over mud with nothing to snag.", (375, 425), None, OK, "Inside the app's best blueline tilefish depth (250-700 ft).", [], []),

    # ---- grouper
    ("grouper_troll_plugs_patches", "grouper", "20:16", ["black_grouper", "red_grouper", "gag"], KEYS, [], "technique", "Troll two big plugs at 5 knots around Keys patch reefs",
     "He trolls two 220 mm deep-diving plugs at 5 knots, zigzagging around the edges of the patch reefs in 26 to 35 feet of water. They swim about 25 feet down. Grouper sit under the edges, not on top. Any more lines and barracuda keep you too busy. Pink is his pick.",
     (26, 35), {"rod": "30-60 lb stand-up", "leader": "Clear fluorocarbon top shot", "lure_or_bait": "220 mm deep-diving plug, pink"}, OK, "Two other crews troll deep plugs for gag at 5 to 6 mph.",
     ["groupermvp_yt_troll_deep_plugs_5_6_mph_in_50_60_ft", "kevin_lanier_winter_troll_diving_plugs", "randall_shaw_yt_troll_25_ft_divers_on_30_60_rod_80_lb"], []),
    ("grouper_bow_rod_live_pinfish", "grouper", "15:26", ["black_grouper", "red_grouper", "gag"], KEYS, [], "technique", "While you chum yellowtail, soak a live pinfish on the bottom off the bow",
     "While the crew chums snapper from the stern, he sets one heavier rod off the bow with a live pinfish or grunt on the bottom: 50 lb outfit, 6 to 10 oz egg sinker, 6 to 10 feet of leader and a 9/0 inline circle hook. Reel up a couple of turns so the bait can't drag it into the reef.",
     (25, 40), {"rod": "30-60 lb stand-up", "leader": "6-10 ft fluorocarbon", "hook": "9/0 inline circle", "weight": "6-10 oz egg"}, OK, "Live pinfish for grouper is common ground among Gulf captains.",
     ["william_toney_gag_shallow_september", "alex_applefield_yt_cut_threadfin_herring_with_tail_removed"], []),
    ("grouper_big_bait_black", "grouper", "34:06", ["black_grouper"], KEYS, [], "bait", "Big black grouper: a whole butterflied yellowtail or rainbow runner",
     "For big black grouper he uses a fresh butterflied yellowtail (a legal one) or rainbow runner. A 50 lb fish won't bother with a small chunk.", None, {"lure_or_bait": "Fresh butterflied yellowtail snapper or rainbow runner"}, OK, "NOAA says black grouper eat mainly fish.", [], []),
    ("grouper_anchor_deep_wreck", "grouper", "27:38", ["black_grouper", "gag"], KEYS, [], "boat_handling", "Anchor on deeper grouper spots: they don't roam like muttons",
     "Grouper keep to a cave, ledge or hole, so a drifting bait is past them before they come out. Anchor on the deeper spots where it is allowed.", None, None, OK, "Tagged black grouper at the Dry Tortugas kept to a home area.", [], []),
    ("red_grouper_florida_bay", "grouper", "29:16", ["red_grouper"], KEYS, [], "location", "Red grouper on rock piles in Florida Bay, 15-20 ft",
     "Rock piles and small wrecks on the Florida Bay side in 15 to 20 feet hold plenty of red grouper. Chum and cut bait, the same as for mangrove snapper.", (15, 20), None, DIFF,
     "Shallower than the app's red grouper range (from 20 ft, best 70-300). Young red grouper do live shallow.", [], []),
    ("red_grouper_bucktail_ballyhoo", "grouper", "31:38", ["red_grouper"], KEYS, [], "bait", "Dry Tortugas reds: a big white bucktail with a ballyhoo or squid on it",
     "Around the Dry Tortugas a big white bucktail tipped with a ballyhoo or squid, worked on the bottom, is one of his best red grouper baits.", None, {"lure_or_bait": "White bucktail with a ballyhoo or squid"}, NEW, "", ["fisher_family_adventures_yt_flutter_jig_or_jig_head_with_squid"], []),
    ("red_grouper_pulley_ridge", "grouper", "34:52", ["red_grouper", "scamp"], KEYS, [], "location", "Pulley Ridge: big red grouper with scamp near 220 ft",
     "Far west of the Keys, around 220 feet, flat plate coral holds many red grouper, some very big, with scamp mixed in. You drift; much of it is protected, with no anchoring.", (200, 250), None, OK, "NOAA dives found red grouper pits at Pulley Ridge.", [], []),
    ("red_grouper_jig_vs_bait_crowd", "grouper", "42:55", ["red_grouper"], ["KEYS", "SW"], [], "technique", "On a party boat, do what the others aren't: jig if they bait",
     "When most people on the boat are fishing bait, the few with jigs catch far more. When nearly everyone is jigging, it slows down, because there is no scent in the water.", None, None, NEW, "His own observation, he says, not a rule.", ["fisher_family_adventures_yt_small_metal_jig_outfished_live_bait"], []),
    ("red_grouper_250g_leaf_jig", "grouper", "38:57", ["red_grouper", "scamp"], ["KEYS", "SW"], [], "tackle", "250 g leaf-shaped glow jig in the bottom 20 ft, 30 lb braid, 50 lb leader",
     "One jig for far-west red grouper: a 250 gram leaf-shaped jig with glow, worked in the bottom 20 feet on 30 lb braid with 10 to 12 feet of 50 lb fluorocarbon. An 8 to 10 oz hammered gold diamond jig is his cheap favorite.", None,
     {"main_line": "30 lb braid", "leader": "10-12 ft of 50 lb fluorocarbon", "lure_or_bait": "250 g leaf-shaped glow jig, or 8-10 oz gold diamond jig"}, OK, "Fits other captains' 30 lb slow-pitch outfits.", ["johnnyjigstv_yt_slow_pitch_setup_with_30_lb_braid_300_g"], []),
    ("red_grouper_weak_link_rig", "grouper", "46:04", ["red_grouper", "scamp", "mutton_snapper"], ["KEYS", "SW"], [], "rig", "Drift rig: sliding swivel with a 20-30 lb weak link to the lead",
     "30 lb braid, 20 to 25 feet of 50 lb fluorocarbon, a sliding swivel that carries a 10 to 16 oz bank sinker on 12 to 18 inches of 20 to 30 lb mono, a 50 lb swivel, 12 feet of 50 lb fluorocarbon and a 9/0 inline circle hook. If the lead snags, only the light mono breaks. Use a squid or a slim strip that doesn't spin.",
     None, {"main_line": "30 lb braid", "leader": "20-25 ft top shot, then 12 ft, of 50 lb fluorocarbon", "hook": "9/0 inline circle", "weight": "10-16 oz bank sinker on 20-30 lb mono"}, OK,
     "He also slides a swivel on the main line in his tackle seminar; the Daytona crew runs a similar slider.", ["hardcore_fishing_of_daytona_yt_slider_rig_with_20_oz_lead_for_current_i"], []),
    ("snowy_two_hook_rig", "grouper", "53:25", ["snowy_grouper", "yellowedge_grouper"], ["KEYS", "SW"], [], "rig", "Two hooks, 10 ft apart, on long branches beat a five-hook rig",
     "For big snowies he ties just two 9/0 inline circle hooks on 3 to 4 foot branches, all in 150 lb leader: one about 12 inches above the lead and the other about 10 feet higher. Fewer hooks and no glow tubes. The top hook catches most of the grouper, the bottom one the tilefish.",
     None, {"leader": "150 lb extra-hard mono", "hook": "Two 9/0 inline circles", "weight": "2-3 lb in light current, 10-12 lb in the Gulf Stream"}, OK, "The same leader and hooks as in his 2022 deep-drop talk (three hooks there).", [], []),
    ("snowy_skip_the_light", "grouper", "58:06", ["snowy_grouper"], KEYS, [], "rig", "Skip deep-drop lights in the Keys: they bring sharks",
     "He leaves the light off deep-drop rigs in the Keys because it draws sharks. He says other areas are different.", None, None, NEW, "tackle.json's deep-drop rig lists a small light or glow bead as usual practice.", [], []),
]


def main():
    d = json.load(open(PATH, encoding="utf-8"))
    if any(s["id"] == "src_yt_qDA-94qRBGA" for s in d["sources"]):
        sys.exit("Already applied. Edit data/expert-tips.json instead.")
    reviews = json.load(open(os.path.join(ROOT, "data", "source-reviews.json"), encoding="utf-8"))["sources"]
    # agency and paper links come from the reviewed source list, never typed
    fix = {
        "jig_blackfin_midday_deep": ("agency", "iccat_blf", "Squid is more than half of what bigger blackfin eat"),
        "mutton_drift_grouper_anchor": ("paper", "farmer_tortugas", "Tagged black grouper kept to a home area"),
        "grouper_anchor_deep_wreck": ("paper", "farmer_tortugas", "Tagged black grouper kept to a home area"),
        "dolphin_debris_with_depth": ("agency", "flmnh_dolphinfish", "Dolphin live near floating objects and sargassum"),
        "snook_beach_trough": ("agency", "fwcp_snook", "Snook hold near shore by beaches and structure"),
        "grouper_big_bait_black": ("agency", "noaa_blackgrouper", "Black grouper eat mainly fish and squid"),
        "red_grouper_pulley_ridge": ("agency", "oe_pulley2014", "Dives at Pulley Ridge found red grouper living in pits"),
    }
    for vid, title, date, extra in VIDEOS.values():
        d["sources"].append({"id": f"src_yt_{vid}", "expert_ids": ["mike_genoun"], "type": "youtube", "title": title,
                             "url": f"https://www.youtube.com/watch?v={vid}", "publisher": "Florida Sport Fishing TV", "date": date,
                             "read": "full", "note": (READ + " " + extra).strip()})
    known = {t["id"] for t in d["tips"]} | {t["id"] for t in json.load(open(os.path.join(ROOT, "data", "community-tips.json"), encoding="utf-8"))["tips"]}
    blank = dict.fromkeys(("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other"))
    for slug, vid, ts, species, regions, months, cat, summary, claim, depth, gear, status, note, sup, con in T:
        for i in sup + con:
            if i not in known:
                sys.exit(f"{slug}: unknown tip {i}")
        science = []
        if slug in fix:
            kind, sid, why = fix[slug]
            science = [{"kind": kind, "url": reviews[sid]["url"], "note": why}]
        d["tips"].append({
            "id": f"mike_genoun_yt_{slug}", "expert_id": "mike_genoun", "source_ids": [f"src_yt_{VIDEOS[vid][0]}"], "species": species,
            "regions": regions, "where_note": None, "months": months, "category": cat, "summary": summary, "claim": claim, "quote": None,
            "timestamp": ts, "gear": {**blank, **gear} if gear else None,
            "depth_ft": {"min": depth[0], "max": depth[1], "of": "bottom"} if depth else None, "evidence": "first_hand",
            "review": {"status": status, "note": note, "last_checked": DAY},
            "verification": {"science_support": science, "supported_by": sup, "contradicted_by": con},
        })
    d["generated"] = DAY
    with open(PATH, "w", encoding="utf-8") as f:
        json.dump(d, f, indent=1, ensure_ascii=False)
    print(f"added {len(VIDEOS)} sources, {len(T)} tips")


if __name__ == "__main__":
    main()
