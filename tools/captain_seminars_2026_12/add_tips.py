#!/usr/bin/env python3
"""Add tips from 22 recorded seminars and captain talks to data/expert-tips.json (Samuel, Dec 24, 2026: Capt. Mike Genoun's
other seminars, then Jacksonville, Tampa and boat show seminars, fishing only, stored with the area they apply to).

Applied once on 2026-12-25. It refuses to run again: edit data/expert-tips.json from now on.
Tips are in our own words from the captions, each with its moment in the video and the person who said it. No size, bag or season limits,
no private spots.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, "data", "expert-tips.json")
DAY = "2026-12-25"
READ = "Captions read in full on YouTube, Dec 24, 2026. Tips are paraphrased; each tip's timestamp points to the moment in the video."
FSF, JOSFC = "Florida Sport Fishing TV", "Jacksonville Offshore Sport Fishing Club"
SPON = "He names his sponsors' tackle."
RECHECK = "He calls December to February prime. The app rates tripletail low off Canaveral in winter, from what anglers there reported to NOAA's dockside survey."

# short name -> (video id, title, publisher, date, who speaks, extra note)
VIDEOS = {
    "surf": ("3dqhOgU1imw", "Surf Fishing Tips To Catch More Fish", JOSFC, "2026-05-08", ["chip_brundage", "spencer_brogden"], "Brundage sells sinkers, floats and surf rigs."),
    "slow": ("HamiqfZ1RCc", "Slow Pitch Jig Fishing 101: The Tips, Tricks, and Gear You Need For Success", JOSFC, "2026-01-09", ["justin_ritchey"], "He fishes out of Port Canaveral, not Jacksonville."),
    "mullet": ("A-ecT76kMeM", "Catch More Fish! Captain Jim Ross Seminar | Orlando Boat Show 2026", "52 City Walks", "2026-08-30", ["jim_ross"], ""),
    "wahoo": ("dR1un5tunBs", "Wahoo Seminar with Capt. Steve Grant", "Reel Hazardous", "2018-03-09", ["steve_grant"], "He sells wahoo lures."),
    "nekings": ("I3p4Axgwesk", "Kingfishing in Jacksonville: Hook The Future Summertime Kings", "CaptDonDingman", "2025-07-14", ["don_dingman"], "Sponsored show."),
    "stjohns": ("-oG5CjbrFzo", "Reel Time Florida Sportsman - Jacksonville Redfish & Flounder", "Florida Sportsman", "2014-01-24", ["steve_crowder", "george_gozdz"], "Sponsored show. Filmed in fall."),
    "tbkings": ("aWVyUbPWDNc", "OG King Mackerel Fishing Seminar - Madeira Beach, Fl - October 19, 2023", "Old Salt Fishing", "2023-10-20", ["randy_keys", "jimmy_hasson"], ""),
    "blackfin": ("QIi8yTqk_Yo", "Blackfin Tuna Fishing Seminar 2024 | Blackfin Brawl | Live seminar", FSF, "2022-05-13", ["mike_genoun"], SPON),
    "tile": ("__COXZkLwuU", "Tilefish Time - Live Seminar May 2023", FSF, "2023-08-15", ["mike_genoun"], SPON + " States seasons. None were copied."),
    "deep": ("n7sT5UiS19k", "Deep Drop Seminar - Florida Sport Fishing TV - Tilefish Feeding Frenzy", FSF, "2018-01-15", ["mike_genoun"], SPON),
    "snapper": ("gXe_1fNz4ZE", "Snapper Seminar - Florida Sport Fishing TV - Vermillion, Mutton, yellowtail Snapper Secrets", FSF, "2019-03-10", ["mike_genoun"], SPON),
    "beeliner": ("mBxaKjYw_yc", "Vermilion Snapper Seminar - Florida Sport Fishing TV - Tips For Florida's Most Underrated Snapper", FSF, "2021-08-23", ["mike_genoun"], SPON),
    "patch": ("QWG7PzH52Tc", "Patch Reef Fishing FL Keys | Grouper Guaranteed FL Keys Tips", FSF, "2024-01-10", ["mike_genoun"], SPON),
    "ytail": ("VH1PdUc-qgk", "Yellowtail Snapper | Live Seminar Series | Florida Keys Fishing Videos | Tackle & Techniques", FSF, "2024-11-30", ["mike_genoun"], SPON),
    "mutton": ("WORnhYZ4ej0", "Super-Size Snapper...Here's What You're Missing | New Seminar | Capt.Mike's Rigging Station", FSF, "2025-02-26", ["mike_genoun"], SPON),
    "king": ("R85vxlWIm80", "King Mackerel Seminar - Florida Sport Fishing TV - Tackle, Baits, Rigs, Kite Fishing, Trolling", FSF, "2018-07-15", ["mike_genoun"], SPON),
    "sail": ("uXxEjsIHKSI", "Sailfish Seminar - Florida Sport Fishing TV - Kite Fishing, Tackle Selection, Baits", FSF, "2018-05-13", ["mike_genoun"], SPON),
    "sword": ("vVF9JHhtCR4", "Daytime Swordfish Seminar - Florida Sport Fishing TV - A-Z on Daytime Swording", FSF, "2017-11-14", ["mike_genoun"], SPON),
    "barrel": ("rfKWug-38LE", "Barrelfish Exposed | New Seminar | Capt. Mike's Rigging Station", FSF, "2025-08-31", ["mike_genoun"], SPON + " Captions stop at 15:04; only that part was read."),
    "permit": ("Qz0ErasEuqQ", "Pursuing Permit | New Seminar | Capt.Mike's Rigging Station | Florida Keys Fishing Videos", FSF, "2025-04-15", ["mike_genoun"], SPON + " States a closed season. Not copied."),
    "shark": ("FummKqprg1w", "Shark Fishing Seminar | Florida Keys | Florida Sport Fishing TV", FSF, "2024-04-10", ["mike_genoun"], SPON),
    "pier": ("0VlYi1rXeR4", "Pier/Bridge/Surf Seminar - Florida Sport Fishing TV - Tackle Tips, Rigging Techniques, Best Baits", FSF, "2018-06-24", ["mike_genoun"], SPON),
}

ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}


def person(eid, name, role, port, known, region, vid, note, city, sure="medium"):
    return {"id": eid, "name": name, "role": role, "home_port": port, "known_for": known, "region_ids": [region],
            "links": [{"label": "video", "url": f"https://www.youtube.com/watch?v={vid}"}],
            "identity_confidence": sure, "identity_note": note, "city": city, "permission": ASK, "owner_review": None}


EXPERTS = [
    person("chip_brundage", "Chip Brundage (The Sinker Guy)", "surf angler; makes and sells sinkers, floats and surf rigs", "Jacksonville Beach, FL", ["florida_pompano", "southern_kingfish"], "NE",
           "3dqhOgU1imw", "Introduced by name at the Jacksonville Offshore Sport Fishing Club surf talk, May 2026. Sells tackle.", "jacksonville"),
    person("spencer_brogden", "Spencer Brogden (BrokenReel23)", "surf angler", "Jacksonville area, FL", ["florida_pompano", "spotted_seatrout"], "NE",
           "3dqhOgU1imw", "Introduced by name at the Jacksonville Offshore Sport Fishing Club surf talk, May 2026.", "jacksonville"),
    person("justin_ritchey", "Justin Ritchey", "slow pitch jigging angler", "Orlando, FL (fishes out of Port Canaveral)", ["gray_snapper"], "ECF",
           "HamiqfZ1RCc", "Named in the club's own description of its slow pitch seminar, January 2026.", "space_coast"),
    person("steve_crowder", "Steve Crowder", "Jacksonville angler, Morocco_madness on the Florida Sportsman forum", "Jacksonville, FL", ["red_drum", "southern_flounder"], "NE",
           "-oG5CjbrFzo", "Named as the local guide in Florida Sportsman's own description of the show.", "jacksonville"),
    person("george_gozdz", "Capt. George Gozdz", "host of Reel Time Florida Sportsman", "Florida", [], "NE",
           "-oG5CjbrFzo", "Named as host in Florida Sportsman's description. Only his Jacksonville show is used here.", "statewide", "high"),
    person("randy_keys", "Capt. Randy Keys", "king mackerel tournament angler, past president of the Old Salt Fishing Foundation", "Tampa Bay area, FL", ["king_mackerel"], "SW",
           "aWVyUbPWDNc", "Old Salt's description says both speakers have won its King of the Beach kingfish tournament.", "tampa_bay", "high"),
    person("jimmy_hasson", "Jimmy Hasson", "king mackerel tournament angler, past president of the Old Salt Fishing Foundation", "Tampa Bay area, FL", ["king_mackerel"], "SW",
           "aWVyUbPWDNc", "Old Salt's description says both speakers have won its King of the Beach kingfish tournament.", "tampa_bay", "high"),
]

SE, ECF, NE, KEYS, SW, SEK = ["SE"], ["ECF"], ["NE"], ["KEYS"], ["SW"], ["SE", "KEYS"]
WA, KG, BF, SA, SW_F = ["wahoo"], ["king_mackerel"], ["blackfin_tuna"], ["sailfish"], ["swordfish"]
BT, GT, VS, YE, MU, YT = ["blueline_tilefish"], ["golden_tilefish"], ["vermilion_snapper"], ["silk_snapper"], ["mutton_snapper"], ["yellowtail_snapper"]
RD, FL, TR, PO, PE, MG, SN = ["red_drum"], ["southern_flounder"], ["spotted_seatrout"], ["florida_pompano"], ["permit"], ["gray_snapper"], ["common_snook"]
SURF = ["florida_pompano", "southern_kingfish"]
RUN = ["tarpon", "common_snook", "red_drum"]
SHARK = ["blacktip_shark", "bull_shark", "lemon_shark"]
NEW, OK, DIFF = "new_info", "agrees", "differs"
CHIP, SPENCER, JUSTIN, ROSS, GRANT, DON, CROWDER, GEORGE, MIKE = ("chip_brundage", "spencer_brogden", "justin_ritchey", "jim_ross", "steve_grant",
                                                                 "don_dingman", "steve_crowder", "george_gozdz", "mike_genoun")
KINGS2 = "randy_keys"  # the captions do not say which of the two past presidents is talking, so these are listed under the first
BOTH = "Randy Keys and Jimmy Hasson spoke together; the captions do not say which one."
N1 = "Technique the scoring does not cover."

# (who, slug, video, time, species, regions, months, category, summary, claim, depth or None, gear or None, status, note, supported_by, contradicted_by, science)
T = [
    # Jacksonville: surf
    (SPENCER, "surf_scout_at_low_tide", "surf", "6:04", SURF, NE, [], "location", "Walk the beach at low tide and pick your spot before you fish",
     "At low tide look for sloughs, cuts and run-outs, where the outgoing water leaves a fan of cloudy sand. Come back and fish those, not a random stretch.", None, None, NEW, N1, [], [], None),
    (SPENCER, "surf_two_minute_ghost_shrimp", "surf", "22:00", SURF, NE, [], "technique", "Fresh ghost shrimp and no bite in two minutes: nobody is home",
     "Fresh ghost shrimp gets eaten fast. If it sits two minutes untouched, there are no fish there and it is time to cast somewhere else.", None, {"lure_or_bait": "fresh ghost shrimp"}, NEW, N1, [], [], None),
    (CHIP, "surf_move_30_to_50_yards", "surf", "14:01", SURF, NE, [], "technique", "No bites? Move 30 to 50 yards and try each side of the run-out",
     "The fish may be a short walk away. Move 30 to 50 yards at a time and try both sides of a run-out before you give up on the beach.", None, None, NEW, N1, [], [], None),
    (CHIP, "surf_crab_knuckle_bigger_fish", "surf", "10:02", ["florida_pompano", "red_drum", "black_drum"], NE, [], "bait", "Bigger pompano, reds and drum: a blue crab knuckle",
     "Halve a blue crab, take the legs off and run the hook through the hard side. He gets bigger pompano, redfish and black drum on it than on sand fleas. He finds fish with ghost shrimp first, then throws crab.",
     None, {"lure_or_bait": "blue crab knuckle"}, NEW, "Barnes and Cockerham use crab for drum too. The bigger-pompano part rests on him alone.", ["cockerham_black_drum_rig"], [], None),
    (SPENCER, "surf_sand_flea_hooking", "surf", "4:06", SURF, NE, [], "bait", "Sand fleas: point just showing, and small ones for small mouths",
     "Press the egg flap down and bring the hook out so just the point shows. Pick smaller fleas for whiting and pompano, which have small mouths.", None, {"lure_or_bait": "sand flea"}, NEW, N1, [], [], None),
    (SPENCER, "surf_circle_hook_let_it_bend", "surf", "16:01", SURF, NE, [], "technique", "Circle hook and a sputnik sinker: leave the rod alone",
     "Do not swing. The fish hooks itself against the sinker; wait until the rod stays bent, then wind.", None, {"hook": "circle", "weight": "sputnik sinker"}, OK, "Dave Ferrell teaches the same for the surf.", ["dave_ferrell_yt_surf_tight_line_sputnik"], [], None),
    (SPENCER, "surf_cast_up_current", "surf", "12:05", SURF, NE, [], "technique", "Strong current along the beach: cast up-current",
     "Casting up-current leaves less line for the water to push. 4 to 5 oz holds on most days, 6 near the river mouth.", None, {"weight": "4-5 oz, 6 oz near the river"}, NEW, N1, [], [], None),
    (SPENCER, "surf_dropper_18_inches", "surf", "14:01", SURF, NE, [], "rig", "Too many catfish and rays? Raise the bottom hook to 18 inches",
     "With the lowest dropper about 18 inches above the sinker, he gets fewer catfish and rays.", None, None, NEW, N1, [], [], None),
    (SPENCER, "surf_trout_west_wind_mornings", "surf", "24:04", TR, NE, [6, 7], "timing", "June and July: trout from the beach on west-wind mornings",
     "A west wind leaves the surf calm and clean. He puts a live shrimp under a slip float, 2 1/2 to 3 ft down on 12 lb leader, just behind the breakers. At dawn he throws a topwater near the rocks at Fernandina.",
     None, {"leader": "12 lb, 2.5-3 ft", "lure_or_bait": "live shrimp under a slip float"}, NEW, "Eggers fishes topwater at dawn too, but in the river. Nobody else here describes the beach.", [], [], None),
    (SPENCER, "pompano_jetty_rocks_inlet", "surf", "36:05", PO, NE, [3, 4, 5], "location", "Spring pompano pass the inlets along the jetty rocks",
     "They travel close to the rocks on both sides, not down the middle of the channel. From a boat use a pompano jig, or a float over the bars at high tide.", None, {"lure_or_bait": "pompano jig"}, NEW, N1, [], [], None),
    # Jacksonville: river, kings, wahoo
    (CROWDER, "bull_reds_channel_edge_mayport", "stjohns", "3:05", RD, NE, [9, 10, 11], "location", "Fall bull reds: the edge of the river channel inside Mayport, 30-50 ft",
     "The big fish work along the ledge of the ship channel in the lower St. Johns in 30 to 50 feet, best around 40. Find them on the sounder first.", (30, 50), None, OK,
     "Dingman and Starling put them on the same channel slopes. Deeper than the app's usual redfish depth, which is set for the smaller inshore fish.", ["dingman_bull_red_where", "starling_bull_reds_river"], [], None),
    (CROWDER, "bull_reds_three_way_cut_bait", "stjohns", "3:05", RD, NE, [9, 10, 11], "rig", "Bull reds: three-way rig, cut mullet or half a blue crab",
     "80 lb braid, 60 lb fluorocarbon, a 7/0 circle hook and enough lead to hold bottom. Mix cut mullet steaks and halved blue crab in the spread, with the crab hooked through a leg joint.", None,
     {"main_line": "80 lb braid", "leader": "60 lb fluorocarbon", "hook": "7/0 circle", "lure_or_bait": "cut mullet, half blue crab"}, OK, "Same rig and bait as Dingman and Starling.", ["dingman_bull_red_rig", "starling_bull_reds_river"], [], None),
    (CROWDER, "bull_reds_as_tide_slacks", "stjohns", "9:02", RD, NE, [9, 10, 11], "timing", "Bull reds turn on as the tide slacks",
     "The bite picks up when the hard current eases. Stay on the edge: you can't anchor in the ship channel.", None, None, OK, "Dingman says many inlet spots fire as the current slows.", ["dingman_slack_current"], [], None),
    (CROWDER, "flounder_first_cold_front", "stjohns", "12:01", FL, NE, [9, 10, 11, 12], "timing", "River flounder head for the inlet after the first fall cold front",
     "They start up the St. Johns and move toward the inlet once it cools. The big ones leave for deep water in November and early December.", None, None, OK,
     "Ross and Cockerham describe the same fall move. Satellite tags show adults offshore in January.", ["jim_ross_yt_flounder_move_shallow_in_fall_then_into", "cockerham_fall_flounder"], [], "ncdmf_flounder_tags2024"),
    (CROWDER, "flounder_white_gulp_pilings", "stjohns", "15:00", FL, NE, [9, 10, 11], "technique", "River flounder: a white 4 in soft bait bounced between pilings",
     "A 1/4 oz jighead worked slowly so it never leaves the bottom. If you can't feel bottom, you are not fishing for flounder.", None, {"weight": "1/4 oz jighead", "lure_or_bait": "white 4 in soft bait"}, OK,
     "Bump uses the same jig weight on Jacksonville docks.", ["roger_bump_yt_flounder_quarter_ounce_jighead"], [], None),
    (GEORGE, "flounder_jig_weight_by_depth", "stjohns", "18:00", FL, NE, [], "tackle", "Flounder jigs: 1/8 oz in 1-2 ft, up to 3/8 oz in 4-10 ft",
     "Pick the weight by depth and current. The bait has to drag along the bottom.", None, {"weight": "1/8 to 3/8 oz"}, NEW, N1, [], [], None),
    (DON, "summer_kings_pogy_double_hook", "nekings", "0:01", KG, NE, [6, 7, 8], "rig", "Jacksonville summer kings: pogy with one hook in the nose, one in the back",
     "Net pogies off the beach. The front hook goes through the nose only, so the bait can still open and close its mouth; the second goes in the back. Both are strong number 4 trebles.", None,
     {"hook": "two #4 4x trebles", "lure_or_bait": "live pogy"}, OK, "Kosiba hooks them the same way, and Eggers and Starling fish pogies here in summer.", ["kyle_kosiba_kings_two_treble", "eggers_kings_beach_pogy"], [], None),
    (DON, "kings_spoon_behind_planer", "nekings", "12:01", KG, NE, [6, 7, 8], "technique", "No live bait? Pull a number 4 drone spoon behind a planer",
     "A planer takes the spoon down where the summer kings are.", None, {"lure_or_bait": "No. 4 drone spoon"}, NEW, "Rodriguez also likes drone spoons for kings.", ["carlos_rodriguez_kings_spoons"], [], None),
    (DON, "kings_ribbonfish_rigging", "nekings", "15:01", KG, NE, [6, 7, 8], "bait", "Ribbonfish: head down on a heavier jig, mouth shut",
     "Pin the mouth closed on the jig so it doesn't spin, and space the hooks to the length of the bait.", None, {"lure_or_bait": "ribbonfish"}, NEW, "Tampa Bay tournament anglers rate ribbonfish poor there; it is a different coast.", [], [], None),
    (GRANT, "wahoo_half_degree", "wahoo", "3:04", WA, NE, [], "location", "Wahoo: stop and fish a change of even half a degree",
     "He fishes water from 68 to 85 degrees and treats half a degree as enough to work. In winter cold water inshore stacks them on the warm side.", None, None, OK,
     "Lacovara works breaks as small as 2 degrees, and the club gives 68-80 degrees.", ["lacovara_wahoo_temp_break", "josfc_club_wahoo_ledge_depth_temp"], [], None),
    (GRANT, "wahoo_troll_across_depths", "wahoo", "9:04", WA, NE, [], "technique", "Troll across the depths, not north and south along one",
     "Find where bottom structure meets a temperature or color edge, then zigzag across it. West wind smears the edge into a wide band.", None, None, NEW, N1, [], [], None),
    (GRANT, "wahoo_start_short_of_ledge", "wahoo", "6:01", WA, NE, [], "location", "Don't run past fish: start in about 120 ft and link spots out to the ledge",
     "Start short of the ledge and connect wrecks and bottom from about 120 feet out to it.", None, None, OK, "Bump trolls just inside the ledge too.", ["bump_wahoo_inside_ledge"], [], None),
    (GRANT, "wahoo_700_1100_can_be_good", "wahoo", "6:01", WA, NE, [], "depth", "Ledge quiet? 700 to 1,100 ft can hold wahoo too",
     "Some of his good days came well past the ledge, in 700 to 1,100 feet.", (700, 1100), None, NEW, "Past the app's best wahoo depth (130-600 ft) but inside its range. Worth testing on longline catches.", [], [], None),
    (GRANT, "wahoo_days_before_full_moon", "wahoo", "1:03:04", WA, NE, [], "timing", "Best wahoo days: from 7 to 2 days before the full moon",
     "He plans trips for the five days that end two days before the full moon.", None, None, NEW, "Genoun likes the days around the full moon off southeast Florida. The app does not score wahoo by moon.", [], [], None),
    (GRANT, "wahoo_hour_before_slack", "wahoo", "57:11", WA, NE, [], "timing", "The bite is best in the last hour before slack, through slack",
     "Be on your best piece of bottom for that hour.", None, None, NEW, N1, [], [], None),
    (GRANT, "wahoo_keep_going_30_s", "wahoo", "24:04", WA, NE, [], "fight", "Hooked up? Keep the boat going 30 seconds",
     "Hold speed for 30 seconds to draw a second fish, then ease from 14 knots to 10, then to 6 to 8.", None, None, OK, "Genoun also leaves the throttle alone on a strike.", ["mike_genoun_yt_on_a_strike_don_t_touch_the_throttle"], [], None),
    (GRANT, "wahoo_ballyhoo_8_knots", "wahoo", "45:05", WA, NE, [], "technique", "High speed not working? Ballyhoo at about 8 knots",
     "High-speed lures run 10 to 20 knots, 14.5 his favorite. On a tough day he slows to 4.5 to 9.5 knots with ballyhoo, 8 best.", None, {"lure_or_bait": "ballyhoo"}, OK,
     "A Jacksonville club speaker gives the same two methods.", ["nefma_scott_stanley_wahoo_slow_vs_fast"], [], None),
    # Canaveral and Orlando
    (JUSTIN, "slow_pitch_gram_per_foot", "slow", "6:02", ["red_snapper", "gag", "vermilion_snapper"], ECF, [], "tackle", "Slow pitch: 1 gram per foot of water, 1.5 when it drifts faster than 2 knots",
     "In 200 feet that is a 200 g jig, or 300 g in a fast drift. Slim jigs for fast current, short wide ones when it is slow.", None, {"lure_or_bait": "1-1.5 g of jig per foot of water"}, OK,
     "Genoun matches jig shape to current the same way.", ["mike_genoun_yt_jig_weight_and_shape"], [], None),
    (JUSTIN, "slow_pitch_change_shape_first", "slow", "4:04", ["red_snapper", "gag", "vermilion_snapper"], ECF, [], "technique", "Fish there but not biting the jig? Change its shape before its color",
     "Most bites come on the fall or the pause. A different shape falls differently, which matters more than paint. If the hooks foul the line, you are working it too fast.", None, None, NEW, N1, [], [], None),
    (JUSTIN, "slow_pitch_calm_or_choppy", "slow", "18:00", ["red_snapper", "gag", "vermilion_snapper"], ECF, [], "technique", "Slow lifts on flat hot days, faster in choppy fall water",
     "Cast up-current, make four or five lifts near the bottom, then drop again.", None, None, NEW, N1, [], [], None),
    (JUSTIN, "micro_jigs_70_100", "slow", "28:02", ["gray_snapper", "lane_snapper", "black_sea_bass"], ECF, [], "technique", "Small jigs, 20-60 g, in 70-100 ft for mangrove and lane snapper and sea bass",
     "Fish them on light spinning tackle.", (70, 100), {"lure_or_bait": "20-60 g jig"}, NEW, N1, [], [], None),
    (ROSS, "mullet_run_after_first_front", "mullet", "2:04", RUN, ECF, [9, 10], "timing", "The mullet run starts around September 1, on a front or storm",
     "The first drop in temperature or pressure sets it off. They turn south about September 5 to 10 and it lasts six to eight weeks.", None, None, OK, "Drogue and Jorgensen fish the fall mullet run too. FWC describes the fall migration.",
     ["josh_jorgensen_tarpon_mullet_run"], [], "fwc_mullet"),
    (ROSS, "mullet_run_get_ahead", "mullet", "12:04", RUN, ECF, [9, 10], "location", "Find the diving birds, then set up south of them",
     "Drive past the birds to the next beach access and walk back. The schools move south, so they come to you.", None, None, NEW, N1, [], [], None),
    (ROSS, "mullet_run_jig_with_mullet", "mullet", "28:02", RUN, ECF, [9, 10], "bait", "Under the mullet: a bucktail with a finger mullet on it, on the bottom",
     "Snook, reds and tarpon wait below the school for the easy ones.", None, {"lure_or_bait": "bucktail jig with a finger mullet"}, NEW, N1, [], [], None),
    (ROSS, "mullet_run_free_line", "mullet", "18:01", RUN, ECF, [9, 10], "rig", "Free-line a live finger mullet: 4/0 to 6/0 circle, 50 lb leader",
     "No weight, on 30 lb braid and a rod of 7 1/2 ft or more so you can reach fish that shy from the boat.", None, {"rod": "7.5 ft or longer", "main_line": "30 lb braid", "leader": "50 lb", "hook": "4/0-6/0 circle", "lure_or_bait": "live finger mullet"}, NEW, N1, [], [], None),
    (ROSS, "pier_fish_along_the_pilings", "mullet", "16:06", ["common_snook", "red_drum"], ECF, [], "technique", "On a pier, cast along it, not out",
     "The fish sit under and right beside the pier. Work a light jighead or a live bait along the pilings.", None, None, NEW, "Genoun says the same about southeast Florida piers.", [], [], None),
    # Tampa Bay
    (KINGS2, "tb_kings_find_mackerel", "tbkings", "12:06", KG, SW, [3, 4, 10, 11], "location", "Tampa Bay kings: no bait, no kings",
     "Look for schools of Spanish mackerel and bait; the big kings are on them. Muddy water along the beach means none. Don't leave fish to find fish.", None, None, OK, BOTH + " Workman finds Jacksonville kings by bait and water color too.",
     ["strike_zone_dave_workman_kings_finding_fish"], [], None),
    (KINGS2, "tb_kings_slow_with_current", "tbkings", "15:00", KG, SW, [3, 4, 10, 11], "technique", "Troll with the current, as slowly as the boat will go",
     "Baits should swim, not drag. Use trim tabs or a bucket over the side if you have to.", None, None, OK, BOTH, ["hog_squad_fishing_yt_bump_troll_live_bait_around_1_5_mph", "ray_markham_slow_troll_live"], [], None),
    (KINGS2, "tb_kings_big_bait", "tbkings", "6:01", KG, SW, [3, 4, 10, 11], "bait", "Big kings want a bait a foot long or more",
     "Ladyfish and big blue runners. A ladyfish lasts about an hour on top but half a day on a downrigger. Ribbonfish do poorly there.", None, {"lure_or_bait": "live ladyfish or blue runner, 12 in or more"}, OK, BOTH,
     ["hog_squad_fishing_yt_blue_runners_or_ladyfish_are_top_king_ba"], [], None),
    (KINGS2, "tb_kings_three_up_one_down", "tbkings", "30:00", KG, SW, [3, 4, 10, 11], "technique", "Three baits on top, one on a downrigger",
     "Hook the deep one through the nose. Leave one bait out when you hook up; another king may be with it.", None, None, NEW, BOTH, [], [], None),
    (KINGS2, "tb_kings_light_drag", "tbkings", "21:06", KG, SW, [], "fight", "Kings: 2 to 4 lb of drag, and follow the fish",
     "The small trebles pull out under more. Keep steady pressure and chase it with the boat.", None, {"other": "2-4 lb drag"}, OK, BOTH, ["just_fishing_in_florida_yt_fight_kings_on_a_soft_drag"], [], None),
    (KINGS2, "tb_kings_stay_midday", "tbkings", "51:03", KG, SW, [], "timing", "Don't go in early: many winning kings came at 2 to 3 in the afternoon",
     "Stay on the bait through the solunar major period, and keep swapping in fresh baits late in the day.", None, None, NEW, BOTH + " Evidence for solunar periods is weak (docs/TIDES.md).", [], [], None),
    # Southeast and Keys: Genoun
    (MIKE, "sem_blackfin_may_june", "blackfin", "15:01", BF, SE, [5, 6], "timing", "Biggest blackfin off Broward and Palm Beach: May and June",
     "The run of bigger fish starts about the first of May.", None, None, OK, "Lewis also fishes them in spring and early summer.", ["tim_lewis_blackfin_live_chum"], [], None),
    (MIKE, "sem_blackfin_low_light_edge", "blackfin", "21:05", BF, SE, [], "location", "Blackfin at first and last light: 100-180 ft, best 120-160",
     "For the first two and last two hours of the day they come up on the edge, in clean blue water. If the blue water starts at 250 or 300 feet, go there.", (100, 180), None, OK,
     "Brandenburg finds them best at sunup and sundown in the Keys. Shallower than the app's best depth (150 ft and out).", ["joel_brandenburg_december_blackfin_humps_floaters"], [], None),
    (MIKE, "sem_blackfin_predawn_chum", "blackfin", "18:03", BF, SE, [5, 6], "technique", "Before dawn, anchor in 130 ft and throw live pilchards",
     "He starts chumming about 5:30 with 300 or more baits. The bite may last only 30 to 45 minutes.", None, {"lure_or_bait": "live pilchards"}, OK, "Lewis live-chums the same way.", ["tim_lewis_blackfin_live_chum"], [], None),
    (MIKE, "sem_blackfin_midday_350_500", "blackfin", "39:04", BF, SE, [], "technique", "10 to 4: jig the bottom 50 ft in 350-500 ft",
     "Look for a fuzzy layer of squid just off the bottom. Use a long 250 g silver or glow jig, and only while the drift is about 1.2 knots or less.", (350, 500), {"lure_or_bait": "250 g long jig, silver or glow"}, OK,
     "Connell finds Keys blackfin deep on small squid.", ["jamie_connell_blackfin_deep_squid"], [], None),
    (MIKE, "sem_blueline_se_400_600", "tile", "24:01", BT, SE, [], "depth", "Blueline tilefish off southeast Florida: 400-600 ft",
     "On mud, within 10 feet of the bottom, on squid with a 20 oz sinker. An earlier talk of his narrows it to 400 to 450 feet from Miami to Palm Beach.", (400, 600), {"weight": "20 oz", "lure_or_bait": "squid"}, OK, "Inside the app's best depth (250-700 ft).", [], [], None),
    (MIKE, "sem_blueline_keys_600_800", "tile", "1:12:06", BT, KEYS, [], "depth", "Blueline tilefish in the Keys: 600-800 ft, biggest at 750-800",
     "They live deeper in the Keys than off Broward.", (600, 800), None, DIFF, "Deeper than the app's best (250-700 ft) and up to its limit of 774 ft. Brandenburg also catches them around 650 ft in the Keys. Worth testing.", ["joel_brandenburg_deep_drop_tilefish_queen"], [], None),
    (MIKE, "sem_golden_flat_contours", "tile", "30:07", GT, SEK, [], "location", "Golden tilefish: look where the depth lines are far apart",
     "Wide gaps between depth lines mean flat mud. Off southeast Florida his best band is 825 to 860 feet. Stay on the flat: when the bottom drops away the bites stop, so run back and drift it again.", (825, 860), None, OK,
     "Inside the app's best depth (490-950 ft). Papers describe burrows in soft mud.", [], [], "able1993"),
    (MIKE, "sem_golden_keys_800_1200", "tile", "1:12:06", GT, KEYS, [], "depth", "Golden tilefish in the Keys: 800-1,200 ft",
     "Deeper than off Broward and Palm Beach.", (800, 1200), None, DIFF, "Runs deeper than the app's best (490-950 ft). Worth testing.", [], [], None),
    (MIKE, "sem_tile_hop_the_rig", "tile", "1:00:07", ["golden_tilefish", "blueline_tilefish"], SEK, [], "technique", "No bite in 3 to 5 minutes? Wind up 50 ft and drop again",
     "Feed line as you drift so the rig sits still on the bottom. After a few minutes lift it 50 feet and let it down on new mud.", None, None, NEW, N1, [], [], None),
    (MIKE, "sem_tile_feed_then_wind", "tile", "45:02", GT, SEK, [], "technique", "Tilefish bite: feed line 10 to 30 seconds, then wind slowly",
     "Don't jerk on the first tap. Give it line, then come tight with the reel.", None, None, NEW, N1, [], [], None),
    (MIKE, "sem_tile_daylight_only", "tile", "1:21:00", ["golden_tilefish", "blueline_tilefish"], SEK, [], "timing", "Tilefish stop at dark, and sunny days beat gray ones",
     "He has never had a tilefish bite after dark.", None, None, NEW, "Not yet checked against catch data. The test thread can check the hour of longline sets.", [], [], None),
    (MIKE, "sem_golden_fresh_meat_big_bait", "tile", "1:03:06", GT, SEK, [], "bait", "Goldens: squid plus a strip of fresh fish, and go big to skip small ones",
     "Bonito, dolphin or a small butterflied rosefish. Leave off beads and glow.", None, {"lure_or_bait": "squid with a fresh fish strip"}, NEW, N1, [], [], None),
    (MIKE, "sem_deep_drop_lead_by_current", "deep", "18:06", ["golden_tilefish", "blueline_tilefish"], SE, [], "tackle", "Deep-drop lead: 16-20 oz under 2 knots, 2 lb at 3 to 4 knots",
     "For goldens past 1,000 feet he uses an 8 to 10 lb downrigger ball, which hangs up less.", None, {"weight": "16-20 oz; 2 lb at 3-4 kn"}, NEW, N1, [], [], None),
    (MIKE, "sem_squid_flat_line_dolphin", "deep", "54:04", ["dolphinfish"], SE, [], "technique", "Drifting for bottom fish past 300 ft? Put a whole squid on a flat line",
     "He says it catches a dolphin on more than half of his deep-drop trips.", None, {"lure_or_bait": "whole squid"}, NEW, N1, [], [], None),
    (MIKE, "sem_barrelfish_humps", "barrel", "0:00", [], KEYS, [], "location", "Barrelfish in the Keys: tops of humps in 800-1,200 ft",
     "Barrelfish (not in the app's list) school over the tops of deep humps and plateaus with broken bottom, best in 900 to 1,100 feet, from the bottom to 20 feet up. They are there all year.", (800, 1200), {"main_line": "30 lb braid"}, NEW,
     "Species not in the app. Captions end at 15:04, so only the first part was read.", [], [], None),
    (MIKE, "sem_vermilion_se_300_500", "snapper", "57:01", VS, SE, [], "depth", "Bigger vermilion off Broward and Miami: 300-500 ft",
     "Wrecks and rock piles. Inside 200 feet off Hillsboro they are mostly small, and they get bigger farther south.", (300, 500), None, DIFF,
     "Deeper than the app's best (90-250 ft) and past its limit of 450 ft. Survey traps off northeast Florida also found bigger ones deeper. Worth testing.", [], [], None),
    (MIKE, "sem_vermilion_read_the_drift", "snapper", "21:04", VS, SE, [], "technique", "Stop over the wreck 5 minutes and watch which way you drift",
     "Then set up the drift. They may all sit on one corner, so try every side with two or three drifts each. Don't chum.", None, None, NEW, N1, [], [], None),
    (MIKE, "sem_vermilion_high_low_rig", "snapper", "36:05", VS, SE, [], "rig", "Vermilion rig: two thin 2/0 circles 3 to 4 ft apart, narrow bait strips",
     "Short 6 to 8 inch droppers on 50 to 60 lb fluorocarbon with 8 to 24 oz of lead. They have small mouths: use narrow strips of squid or fresh fish.", None,
     {"main_line": "20-30 lb braid", "leader": "50-60 lb fluorocarbon", "hook": "2/0 thin circle", "weight": "8-24 oz", "lure_or_bait": "narrow squid or fish strips"}, OK, "A Jacksonville crew uses tiny squid bits on a similar rig.",
     ["sea_squatch_fishing_yt_chicken_rig_with_tiny_squid_bits_for_b_l"], [], None),
    (MIKE, "sem_vermilion_keys_225_275", "beeliner", "0:00", VS, KEYS, [], "depth", "Vermilion off Marathon: 80-350 ft, best 225-275",
     "Low wrecks and reef. The bites are often on the down-current side.", (225, 275), None, OK, "Overlaps the app's best depth (90-250 ft) and its limit is 450 ft.", [], [], None),
    (MIKE, "sem_vermilion_lift_10_ft", "beeliner", "9:07", VS, KEYS, [], "technique", "Touch bottom, then wind up about 10 ft",
     "He spreads five small hooks over 10 feet of leader so the squid strips cover the depth they feed at. Hold it there. Don't feed line.", None, {"leader": "80-100 lb", "hook": "2/0 circle", "lure_or_bait": "squid strips"}, OK,
     "Lanier also finds them up off the bottom.", ["kevin_lanier_beeliners_scamp_squid"], [], None),
    (MIKE, "sem_yelloweye_300_750", "snapper", "48:04", YE, SE, [], "depth", "Yelloweye (silk) snapper: ledges in 300-750 ft",
     "Same drift as vermilion with a larger hook. Most of the snapper come on the upper hook.", (300, 750), None, OK, "Close to the app's best depth (300-650 ft).", [], [], None),
    (MIKE, "sem_se_mutton_yellowtail_night", "snapper", "6:05", ["mutton_snapper", "yellowtail_snapper"], SE, [], "timing", "Off Broward, muttons and yellowtail bite better at night",
     "He puts it down to boats and divers by day.", None, None, NEW, "Tagged yellowtail at the Dry Tortugas were on the reef edge least at night; that is a quiet, distant reef.", [], [], None),
    (MIKE, "sem_mutton_within_300_ft", "mutton", "0:01", MU, KEYS, [], "location", "Big muttons: the sand around the wreck, not the wreck",
     "In this talk he fishes within about 300 feet of a wreck but never on it. In an earlier one he went 300 yards or more to dodge sharks.", None, None, OK, "Brandenburg fishes the sand beside wrecks too.", ["joel_brandenburg_mutton_fish_the_sand"], [], None),
    (MIKE, "sem_mutton_slow_or_power_drift", "mutton", "6:02", MU, KEYS, [], "technique", "Drift under 1 mph: 6-8 oz. Faster: back into the current to slow down",
     "In a faster drift he turns the stern into the current and uses the engines to hold the boat back. Two baits only, so they stay untangled.", None, {"leader": "40-50 lb", "weight": "6-8 oz sliding sinker"}, NEW, N1, [], [], None),
    (MIKE, "sem_mutton_change_depth", "mutton", "21:06", MU, KEYS, [], "technique", "Not finding muttons? Change depth, not just the spot",
     "If 225 feet is empty he tries 165.", None, None, NEW, N1, [], [], None),
    (MIKE, "sem_yellowtail_big_80_120", "ytail", "21:07", YT, KEYS, [], "location", "Flag yellowtail: 80-120 ft, where you can't see the bottom",
     "The shallow patches hold mostly small fish.", (80, 120), None, OK, "Inside the app's best Keys depth (20-120 ft). Diver counts also found bigger yellowtail deeper.", [], [], None),
    (MIKE, "sem_yellowtail_sand_ball", "ytail", "24:03", YT, KEYS, [], "technique", "Picky or deep yellowtail: hide the bait in a ball of sand, oats and chum",
     "Make it the size of a tennis ball with 10 to 15 feet of leader wrapped around it. It breaks open down where the big ones are.", None, {"main_line": "20 lb braid", "leader": "30 lb fluorocarbon", "lure_or_bait": "bait inside a sand and chum ball"}, OK,
     "Two Keys crews do the same.", ["miss_islamorada_crew_yt_wrap_bait_in_a_chum_sand_ball", "capt_matt_marathon_yt_oats_mixed_with_saltwater_raise_the_scho"], [], None),
    (MIKE, "sem_yellowtail_wind_against_current", "ytail", "12:06", YT, KEYS, [], "location", "Wind against the current? Move 2 or 3 miles",
     "You want both going the same way so the chum runs straight behind the boat. A few miles along the reef it may.", None, None, NEW, N1, [], [], None),
    (MIKE, "sem_yellowtail_ledge_corners", "patch", "27:06", YT, KEYS, [], "location", "Patch reef yellowtail: the corner where the ledge makes a sharp turn",
     "The same corners produce over and over.", None, {"weight": "1/32-1/8 oz jighead", "main_line": "12 lb mono", "leader": "15 lb fluorocarbon"}, NEW, N1, [], [], None),
    (MIKE, "sem_patch_reefs_winter_30_40", "patch", "9:02", ["yellowtail_snapper", "gray_snapper", "mutton_snapper"], KEYS, [12, 1, 2], "location", "Keys patch reefs in 30-40 ft are best in winter",
     "Summer is hardest, with little current. Slightly murky water helps.", (30, 40), None, OK, "Connell fishes the same patches from fall on.", ["jamie_connell_hawk_channel_patches"], [], None),
    (MIKE, "sem_patch_reefs_move_after_45", "patch", "45:02", ["yellowtail_snapper", "gray_snapper"], KEYS, [], "technique", "Chum 15 to 20 minutes, start with one line, move after 30 to 45",
     "Get the chum in while you are still circling and anchoring. A 7 lb block lasts 30 to 60 minutes; bring two cases.", None, None, OK, "Capt. Matt and Connell chum first too.",
     ["capt_matt_marathon_yt_chum_15_30_min_before_any_line_goes_in", "jamie_connell_yellowtail_chum_first"], [], None),
    (MIKE, "sem_patch_mangroves_may_june", "patch", "12:06", MG, KEYS, [5, 6], "timing", "Patch reef mangroves: May and June near the full moon, before sunrise",
     "It is over by 8:30 or 9 in the morning. In another video he puts the peak at the July and August moons.", None, None, NEW, "His own two talks give different months.", [], [], None),
    (MIKE, "sem_patch_grouper_back_of_slick", "patch", "1:00:00", ["mutton_snapper", "black_grouper"], KEYS, [], "technique", "Muttons and black grouper sit on the bottom at the back of the chum",
     "He casts a 1 oz jig with a big pinfish or whole ballyhoo well behind the boat on 30 lb leader. Hit it hard and lift.", None, {"weight": "1 oz jig", "leader": "30 lb", "lure_or_bait": "big pinfish or whole ballyhoo"}, NEW, N1, [], [], None),
    (MIKE, "sem_smoker_where_se", "king", "1:00:02", KG, SE, [], "depth", "Smoker kings off southeast Florida: 80-180 ft, best 130-135",
     "Green water with some current. Now and then the big ones come in to 30 to 50 feet after Spanish mackerel.", (80, 180), None, OK, "Overlaps the app's best depth (30-150 ft, 50-200 in winter).", [], [], None),
    (MIKE, "sem_smoker_leave_small_ones", "king", "9:03", KG, SE, [], "technique", "Catching lots of small kings? Leave them",
     "The giants travel alone. Use only live bait, and big ones: blue runner, goggle-eye or speedo.", None, {"lure_or_bait": "large live bait"}, NEW, "Tampa Bay tournament anglers also use big live baits, but say not to leave fish.", [], [], None),
    (MIKE, "sem_smoker_two_downriggers", "king", "33:02", KG, SE, [], "technique", "Six lines, with two on downriggers at 40 and 60 ft",
     "He says about 9 in 10 giants eat a deep bait. Troll as slowly as you can on one engine, and try both directions.", None, {"main_line": "20 lb mono", "leader": "30-35 ft of 40 lb fluorocarbon, #5 wire", "other": "5 lb of drag or less"}, OK,
     "A northeast Florida crew runs the same two downriggers.", ["reel_hazardous_yt_five_line_king_spread_with_two_downrigge"], [], None),
    (MIKE, "sem_sail_80_180_blue", "sail", "42:00", SA, SE, [12, 1, 2, 3, 4], "location", "Sailfish: 80-180 ft of clean blue water with north current",
     "Best from December to March or April. Leave dark green water. Early in the season look north toward Jupiter, in January and February look south. Free jumpers are a good sign.", (80, 180), None, OK,
     "Lamb starts on the same green-to-blue edge, and Thomas calls January to March the traditional season, with April and May as good.", ["mark_lamb_sail_edge_search", "jimbo_kite_season_bait"], [], None),
    (MIKE, "sem_sail_one_drift", "sail", "57:01", SA, SE, [], "technique", "One drift and no bites? Move. Bites? Do the same drift again",
     "Keep a spinning rod ready for fish tailing on top.", None, None, NEW, N1, ["john_dudas_sail_pitch_rods"], [], None),
    (MIKE, "sem_sail_no_float_light_wind", "sail", "24:04", SA, SE, [], "rig", "Light wind: no float on the kite line",
     "Let the bait swim just under the surface. 12 to 15 feet of 40 lb fluorocarbon and a 9/0 inline circle hook, bridled.", None, {"leader": "12-15 ft of 40 lb fluorocarbon", "hook": "9/0 inline circle"}, OK, "Doll skips the float too, with smaller hooks.",
     ["david_doll_sail_small_hooks_no_float"], [], None),
    (MIKE, "sem_sword_1600_2000", "sword", "9:01", SW_F, SE, [], "location", "Day swordfish off Miami: 1,600-2,000 ft on the east side of the drop",
     "Fish the bumps and holes past the steep wall. Start south and drift north with the Stream. Bigger fish come in winter.", (1600, 2000), None, OK, "Boyle fishes about 1,750 ft and Stanczyk 1,400-1,800 ft.",
     ["stanczyk_sword_where", "boyle_sword_line_to_bottom"], [], None),
    (MIKE, "sem_sword_stop_the_spool", "sword", "42:00", SW_F, SE, [], "technique", "On the way down, stop the spool 5 seconds every 300 to 400 ft",
     "It lets the bait swing clear of the lead so it doesn't tangle.", None, {"weight": "10 lb", "leader": "150 ft of 250 lb wind-on"}, NEW, N1, [], [], None),
    (MIKE, "sem_sword_bite_drop_back", "sword", "1:00:00", SW_F, SE, [], "technique", "Sword bite: a small change in the rod tip. Drop back 50 ft, wait, wind 100",
     "Keep the lead 50 to 200 feet off the bottom and change it every five minutes. Sudden slack means the fish is coming up: wind fast.", None, None, OK, "Boyle drops back 30-50 ft, and Stanczyk and Rigby watch the tip for a small tap.",
     ["boyle_sword_stall_set", "stanczyk_sword_rodtips"], [], None),
    (MIKE, "sem_permit_wrecks_100_200", "permit", "0:00", PE, KEYS, [3, 4, 5], "location", "Spring permit on Keys wrecks and reefs in 100-200 ft",
     "They show from the end of March on the ocean side, on the same structures each year. Look from as high as you can. Let them go: they are there to spawn.", (100, 200), None, DIFF,
     "Deeper than the app's best (up to 100 ft) and past its limit of 150 ft. FWC puts offshore spawning at 33-100 ft. Worth testing.", [], [], None),
    (MIKE, "sem_permit_crab_on_jig", "permit", "12:03", PE, KEYS, [3, 4, 5], "rig", "Wreck permit: a small live crab on a 3/4 oz jighead",
     "Silver-dollar size, hooked through the corner of the shell, on 20 lb line. Start up-current and drift over in a grid. They may sit for two or three hours, then turn on.", None,
     {"main_line": "20 lb braid", "leader": "50 ft of 20 lb fluorocarbon", "weight": "1/2-1 oz jighead", "lure_or_bait": "silver-dollar live crab"}, OK, "The Murphys also hook the crab in the corner and set up up-current.",
     ["ridge_murphy_yt_permit_hook_size_to_the_crab", "rick_murphy_yt_permit_chum_up_current"], [], None),
    (MIKE, "sem_flats_sharks_wait", "shark", "0:00", SHARK, KEYS, [], "technique", "Keys flats sharks: 3-5 ft beside a deep channel, and don't cast until you see one",
     "Fish while the water moves, with fresh barracuda or jack in the water as chum. Nothing in 15 to 30 minutes? Move. He uses heavy mono, not wire, and a non-stainless circle hook.", None,
     {"leader": "3-4 ft of 300 lb mono", "hook": "9/0 non-stainless circle"}, OK, "Rick Murphy chums with barracuda on the flats too, but uses wire.", ["rick_murphy_yt_shark_butterflied_barracuda"], [], None),
    (MIKE, "sem_pier_first_third", "pier", "3:00", ["florida_pompano", "red_drum", "common_snook"], SE, [], "location", "Piers: the first third for pompano, reds and snook; the end for kings",
     "They feed in the troughs close to the sand and close to the pilings. Winter is best, and a bit rough beats flat calm.", None, None, NEW, "Ross also fishes close along the pier.", ["jim_ross_yt_pier_fish_along_the_pilings"], [], None),
    (MIKE, "sem_surf_cuts_first_trough", "pier", "42:08", SN, SE, [], "technique", "Beach snook: live bait walked along the first trough",
     "Look for cuts where the waves break differently. Catch bait there on a sabiki, hook it through the nose on 30 to 40 lb leader and walk it along just off the sand.", None, {"leader": "30-40 lb"}, NEW, N1, [], [], None),
    (MIKE, "sem_bridge_live_mullet", "pier", "57:00", SN, SE, [], "technique", "Bridge snook at night: a live mullet on the side the current runs to",
     "Drop it so it swims in the shadow line. Or cast a jig up-current and bring it back slightly faster than the water.", None, {"lure_or_bait": "live mullet, or a flare hawk jig"}, OK, "Others throw flare hawk jigs at bridges at night too.",
     ["badfish_tv_yt_flarehawks_at_night_for_tarpon_snook"], [], None),
    (MIKE, "sem_keys_bridge_shrimp", "pier", "1:06:05", MG, KEYS, [], "rig", "Keys bridges: a live shrimp on a 1/4 to 1 oz jighead",
     "Use just enough weight for the current, and chum.", None, {"weight": "1/4-1 oz jighead", "lure_or_bait": "live shrimp"}, OK, "Brandenburg teaches the same.", ["joel_brandenburg_bridge_live_shrimp", "joel_brandenburg_bridge_jig_weight_and_cast"], [], None),
]


def main():
    d = json.load(open(PATH, encoding="utf-8"))
    if any(s["id"] == "src_yt_3dqhOgU1imw" for s in d["sources"]):
        sys.exit("Already applied. Edit data/expert-tips.json instead.")
    reviews = json.load(open(os.path.join(ROOT, "data", "source-reviews.json"), encoding="utf-8"))["sources"]
    d["experts"] += EXPERTS
    for e in d["experts"]:
        if e["id"] == "don_dingman":
            e.update(role="Jacksonville charter captain; host of Hook the Future TV", known_for=["red_drum", "king_mackerel"])
            e["links"].append({"label": "channel", "url": "https://www.youtube.com/@CaptDonDingman"})
        if e["id"] == "steve_grant":
            e["identity_note"] = "Quoted in FS high-speed wahoo article and FS NE forecasts. Gave a wahoo seminar filmed by Reel Hazardous (2018). Sells lures."
    for t in d["tips"]:
        if t["id"] == "travis_tanner_tripletail_season_depth":
            t["review"] = {"status": "differs", "note": RECHECK, "last_checked": DAY}
        if t["id"] == "alex_gorichky_bight_wind_etiquette":
            t["review"] = {"status": "new_info", "note": "Wind shelter and manners, not a claim about the bite. The app now rates tripletail low here in winter.", "last_checked": DAY}
    for vid, title, pub, date, who, extra in VIDEOS.values():
        d["sources"].append({"id": f"src_yt_{vid}", "expert_ids": who, "type": "youtube", "title": title, "url": f"https://www.youtube.com/watch?v={vid}",
                             "publisher": pub, "date": date, "read": "full", "note": (READ + " " + extra).strip()})
    community = json.load(open(os.path.join(ROOT, "data", "community-tips.json"), encoding="utf-8"))["tips"]
    who_said = {t["id"]: t.get("expert_id") or t.get("poster_id") for t in d["tips"] + community} | {f"{t[0]}_yt_{t[1]}": t[0] for t in T}
    blank = dict.fromkeys(("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other"))
    for who, slug, vid, ts, species, regions, months, cat, summary, claim, depth, gear, status, note, sup, con, sci in T:
        for i in sup + con:
            if who_said.get(i) in (None, who):
                sys.exit(f"{slug}: {i} is unknown or the same person")
        science = [{"kind": "paper" if reviews[sci]["kind"] == "paper" else "agency", "url": reviews[sci]["url"], "note": reviews[sci]["title"]}] if sci else []
        d["tips"].append({
            "id": f"{who}_yt_{slug}", "expert_id": who, "source_ids": [f"src_yt_{VIDEOS[vid][0]}"], "species": species,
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
