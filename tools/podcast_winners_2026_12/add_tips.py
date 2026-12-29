#!/usr/bin/env python3
"""Add tips from tournament winners' podcasts and interviews to data/expert-tips.json (Samuel, Dec 24, 2026: "People who've won
tournaments ... fishing podcasts that you can pull the transcripts from").

Applied once on 2026-12-24. It refuses to run again: edit data/expert-tips.json from now on.
Tips are in our own words, each with its moment in the show where there is one. No size, bag or season limits, no private spots.
`experts[].wins` holds only wins checked against the event or a published result, never a win we only heard claimed.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, "data", "expert-tips.json")
DAY = "2026-12-24"
YT = "https://www.youtube.com/watch?v="
HEARD = "Captions read in full on YouTube, Dec 24, 2026. Tips are paraphrased; timestamps are to about a minute."
ITB = "https://inthebite.com/2026/03/northeast-florida-wahoo-fishing/"
ITB_BY = "Written by Capt. Paul Dozier, who founded and runs the Northeast Florida Wahoo Shootout."

# short name -> (id, title, url, publisher, date, who, type, read, note)
SOURCES = {
    "wj": ("pod_wj_nowicki", "Wahoo Fishing with Capt. Kris Nowicki | Six-Line Spread, S-Turns & Temp Breaks", YT + "SSeTn3DDIrM", "Wahoo Junkies", "2026-12-10",
           ["kris_nowicki"], "podcast", "full", HEARD + " Sponsored by a tackle shop, and he praises the lures and rods he uses."),
    "904n": ("pod_904_nowicki", "904 UNFILTERED LIVE - Episode 17 - Guests Chris Nowicki and Chad Stidham", YT + "wutusoTgwN8", "904 Unfiltered", "2026-04-03",
             ["kris_nowicki"], "podcast", "full", HEARD + " They thank a lure maker, a tackle shop and a boat maker."),
    "904v": ("pod_904_vining", "904 Unfiltered LIVE - Episode 12 - Guest Frank Vining", YT + "lZ7B6u3KS34", "904 Unfiltered", "2026-02-25",
             ["frank_vining"], "podcast", "full", HEARD),
    "friel": ("pod_friel_sapp", "Tournament Talk Sailfish Season Wrap Up | Podcast 80", YT + "Z9dv36mesyA", "D. Friel - Connected by Water", "2021-04-16",
              ["art_sapp"], "podcast", "full", HEARD + " The captions don't label speakers; his parts are told apart by what is said. Strong language."),
    "code": ("pod_code_sapp", "The Captain's Code with Art Sapp & Robert Diaz", YT + "GkiArhfmhUM", "Casey Graves", "2025-08-25",
             ["art_sapp"], "podcast", "full", HEARD + " Strong language."),
    "kite": ("pod_taco_rosher", "Pro Kite Fishing Advice", YT + "3PQ9kuE-MZ8", "TACO Marine", "2020-08-16",
             ["ray_rosher"], "youtube", "full", HEARD + " The channel sells kite and outrigger gear and he sells tackle."),
    "itb": ("pod_itb_ne_wahoo", "Epic Northeast Florida Wahoo Fishing: Move Over San Salvador", ITB, "InTheBite", "2026-03",
            ["rob_rowe", "paul_dozier"], "article", "full", ITB_BY + " Same article as src_inthebite_ne_fl_wahoo_2026 in the forum and club tips."),
    "kirby": ("pod_cam_kirby", "The Kingfish Tactics of Clayton Kirby", "https://coastalanglermag.com/kingfish-tactics/", "Coastal Angler", "2014-08-12",
              ["clayton_kirby"], "article", "full", "Magazine interview, read in full."),
    "bedell": ("pod_rowland_bedell", "Wes, Weston & Perry Bedell: 3 generations of charter fishing",
               "https://www.tomrowlandpodcast.com/episodes/wes-weston-perry-bedell-3-generations-of-keys-charter-fishing-tom-rowland-podcas", "Tom Rowland Podcast", "2026-03-24",
               ["weston_bedell"], "podcast", "summary", "The page carries the full transcript; read through a page summary, twice."),
    "simmons": ("pod_rowland_simmons", "HOW 2 TUESDAY - Setting the Florida Keys Record For Most Sailfish In A Day Ft. Capt. Brandon Simmons",
                YT + "awVKeEcDgAA", "Tom Rowland Podcast", "2020-08-04", ["brandon_simmons"], "podcast", "full",
                HEARD + " He calls the 76-fish day an unofficial record. Marlin Magazine says it was April 22, 2020, with Capt. Sam Milazzo running the boat and Simmons in the crew."),
    "stuart": ("pod_904_stuart", "904 Unfiltered Jax - Episode 36 - w/Nathan Stuart", YT + "HXhlMbtXLPY", "904 Unfiltered", "2026-11-20",
               ["nathan_stuart"], "podcast", "full", HEARD + " His wins are his own word and not checked. His rods are made for him by a tackle shop and he praises brands, so none is named here."),
    "henninger": ("pod_904_henninger", "904 Unfiltered Jax - Episode 26 - w/ Redfish Champion John Henninger", YT + "9FRgpVpuURU", "904 Unfiltered", "2026-09-15",
                  ["john_henninger"], "podcast", "full", HEARD + " His wins (mostly about 2006) are his own word and not checked. He was sponsored by the maker of the bait he praises."),
}

ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}


def person(eid, name, role, port, known, region, url, note, city, wins=(), sure="high"):
    return {"id": eid, "name": name, "role": role, "home_port": port, "known_for": known, "region_ids": [region],
            "links": [{"label": "source", "url": url}], "identity_confidence": sure, "identity_note": note, "city": city,
            "wins": [dict(zip(("event", "year", "species", "url", "note"), w)) for w in wins], "permission": ASK, "owner_review": None}


SHOOTOUT = "Northeast Florida Wahoo Shootout"
EXPERTS = [
    person("kris_nowicki", "Capt. Kris Nowicki", "tournament captain", "Mayport, Jacksonville, FL", ["wahoo"], "NE", YT + "SSeTn3DDIrM",
           "The tournament's own site names Captain Kris Nowicki and his crew as its 2026 champions.", "jacksonville",
           [(SHOOTOUT, 2026, "wahoo", "https://www.wahooshootout.com/", "Named as 2026 champion on the event's own site.")]),
    person("frank_vining", "Frank Vining", "tournament angler", "Jacksonville Beach, FL", ["wahoo", "southern_flounder", "king_mackerel"], "NE", YT + "lZ7B6u3KS34",
           "Named as the 2024 winner by the man who runs the event.", "jacksonville",
           [(SHOOTOUT, 2024, "wahoo", ITB, "311 lb for three fish, by the event's founder. His flounder and kingfish wins are his own word and not checked.")]),
    person("rob_rowe", "Rob Rowe", "tournament angler", "Northeast Florida", ["wahoo"], "NE", ITB, "Quoted by the man who runs the event.", "jacksonville",
           [(SHOOTOUT, 2011, "wahoo", ITB, "By the event's founder."), (SHOOTOUT, 2012, "wahoo", ITB, "By the event's founder.")], "medium"),
    person("paul_dozier", "Capt. Paul Dozier", "founder and director of the Northeast Florida Wahoo Shootout", "Jacksonville, FL", ["wahoo", "king_mackerel"], "NE", ITB,
           "Byline of the InTheBite article. Runs the event, so he has an interest in it. Not a winner of it.", "jacksonville"),
    person("art_sapp", "Capt. Art Sapp", "charter and sailfish tournament captain (Native Son)", "Hillsboro Inlet, FL", ["sailfish"], "SE", YT + "Z9dv36mesyA",
           "Named as captain of Native Son in published tournament results.", "fort_lauderdale_miami",
           [("Silver Sailfish Derby", 2026, "sailfish", "https://www.marlinmag.com/tournaments/silver-sailfish-derby-2026-results/", "8 releases, 50 boats."),
            ("Silver Sailfish Derby", 2024, "sailfish", "https://inthebite.com/2024/01/native-son-wins-87th-silver-sailfish-derby/", "11 releases."),
            ("Sailfish Challenge", 2021, "sailfish", "https://www.marlinmag.com/story/tournaments/sailfish-challenge-2021-results-native-son/", "13 releases.")]),
    person("ray_rosher", "Capt. Ray Rosher", "charter captain (Miss Britt); tackle maker", "Miami, FL", ["sailfish"], "SE", YT + "3PQ9kuE-MZ8",
           "Named as winning captain in published tournament results. Sells tackle.", "fort_lauderdale_miami",
           [("Sailfish Challenge", 2017, "sailfish", "https://www.marlinmag.com/sailfish-challenge-2017-quest-for-crest/", "16 releases in two days.")]),
    person("clayton_kirby", "Clayton Kirby", "king mackerel tournament angler (team Vengeance)", "Fishes the Jacksonville tournament; home port not given", ["king_mackerel"], "NE",
           "https://coastalanglermag.com/kingfish-tactics/",
           "The magazine credits him with five Jacksonville kingfish tournament wins and two SKA Angler of the Year titles. SKA's own list confirms his team's 2014 title; the others were not found in results.",
           "jacksonville", [("SKA National Championship, Open Class", 2014, "king_mackerel", "https://www.fishska.com/competitors/ska-top-lists.php", "Listed by team name, Vengeance.")]),
    person("weston_bedell", "Weston Bedell", "charter fishing guide", "Naples, FL", ["permit"], "SW", SOURCES["bedell"][2],
           "Interviewed with his father Wes and brother Perry. They say the family won a local Naples tournament ten years running; not checked.", "naples_fort_myers", sure="medium"),
    person("brandon_simmons", "Capt. Brandon Simmons", "charter and sailfish tournament captain", "Hawks Cay, Duck Key, FL", ["sailfish"], "KEYS", SOURCES["simmons"][2],
           "Marlin Magazine lists him in the crew that released 76 sailfish in a day in 2020. No tournament win found.", "keys"),
]

SE, NE, KEYS, SW = ["SE"], ["NE"], ["KEYS"], ["SW"]
WA, KG, SA, PM = ["wahoo"], ["king_mackerel"], ["sailfish"], ["permit"]
NEW, OK, DIFF = "new_info", "agrees", "differs"
N, V, S, R, K, B, W, NS, JH = "kris_nowicki", "frank_vining", "art_sapp", "ray_rosher", "clayton_kirby", "brandon_simmons", "weston_bedell", "nathan_stuart", "john_henninger"
WINTER = [11, 12, 1, 2, 3]

# (who, slug, source, time, species, regions, months, category, summary, claim, depth or None, gear or None, status, note, supported_by, contradicted_by)
T = [
    # ---- wahoo, northeast Florida: Nowicki (trolled lures, 2026 winner)
    (N, "wahoo_run_to_the_jump", "wj", "21:08", WA, NE, [2, 3], "location", "Wahoo: keep running until the water jumps to 67-69 F",
     "On the winning day the water inshore was cold, so they kept running until the gauge jumped, and put lines in there. Most of that day's fish came in 67 to 69 F.", None, None, OK,
     "His two talks give different temperatures for the cold side (62 F at 100 ft, and 52 F out to 110 ft), so only the warm side is used. Inside the app's wahoo range (63.5-87.8 F), a little under its best band.",
     ["steve_grant_yt_wahoo_half_degree", "lacovara_wahoo_temp_break"], []),
    (N, "wahoo_back_through_the_bite", "wj", "22:02", WA, NE, [], "technique", "Got bit? Turn round and go back through the same water",
     "Got bit? Turn round and go back through the same water. The first three passes through one patch of bait gave three fish, two of them over 70 lb. They also went back late in the day to where the early bites were and caught another big one about 4 PM.", None, None, OK,
     "The app's slow-bite advice for southeast Florida says the same.", ["josfc_club_wahoo_packs_circle_back"], []),
    (N, "wahoo_six_line_spread", "wj", "31:04", WA, NE, [], "tackle", "Six-line spread: 75, 200, 300, 375, 450 and 600 ft back",
     "One very short line, one very long one and four in the middle that look like a small school. The middle four get most of the bites. The distances suit a boat with a 12 1/2 ft beam and long rods, so a narrower boat has to work out its own.", None,
     {"main_line": "130 lb hollow-core braid", "leader": "Premade shock leader, about 20-30 ft, no wire line", "weight": "24-96 oz trolling leads"}, NEW,
     "Longer than the spreads other Jacksonville crews describe (50-250 ft). He names the lure brand he likes; left out.", [], []),
    (N, "wahoo_heavy_short_line", "wj", "30:04", WA, NE, [], "rig", "The short line: a 96 oz lure behind a 96 oz lead",
     "For high-speed wahoo he runs one short line: a 96 oz lure behind a 96 oz lead. It runs deep close to the boat and draws fish in. It is rarely bitten, but when it is, it is usually a big one.", None, {"weight": "96 oz lead", "lure_or_bait": "96 oz lure"}, OK, "",
     ["tim_altman_wahoo_highspeed_rig"], []),
    (N, "wahoo_hard_turns", "904n", "39:07", WA, NE, [], "technique", "High-speed trolling: turn hard and often",
     "At 20 to 22 mph he makes turns of 90 to 120 degrees. From his own video, about 60% of hookups come as the boat comes out of a hard turn. He learned it when a boat making S-turns caught nine beside him while he caught none.", None, None, NEW,
     "20-22 mph is 17-19 knots, the usual speed here. Other Jacksonville crews troll in a straight line.", [], ["maire_wahoo_spread"]),
    (N, "wahoo_stay_in_gear", "904n", "38:00", WA, NE, [], "boat_handling", "Hooked up: go straight, stay in gear, leave the other rods alone",
     "Hooked up at high speed? Leave the other rods alone. If you stop, the heavy leads sink and pull the hooks. Straighten out and keep the speed on, and more bites often follow.", None, None, OK, "Capt. Tim Altman zigzags after a hookup instead, and says he has no data for it.",
     ["mike_genoun_yt_on_a_strike_don_t_touch_the_throttle", "steve_grant_yt_wahoo_keep_going_30_s"], []),
    (N, "wahoo_water_that_held", "904n", "29:03", WA, NE, [], "location", "Pick water that has held for days, not today's prettiest picture",
     "He looks at three days of satellite water. He wants a mix of blue and green that has stayed put long enough for bait to gather, and he sets up on the clean side of the green.", None, None, NEW, "", [], []),
    (N, "wahoo_not_yesterdays_spot", "904n", "28:05", WA, NE, [], "location", "Don't go back to yesterday's spot just because you caught there",
     "He believes they can swim 40 to 50 miles in a day, so he goes where the good water is now.", None, None, NEW, "The distance is his belief. Not checked.", [], []),
    (N, "wahoo_downsea_in_rough", "wj", "24:04", WA, NE, [], "boat_handling", "Steep seas: troll fast down-sea only, idle back up",
     "In a steep sea only the leg running with the waves can be fished at speed. Idle back up and run down again.", None, None, NEW, "", [], []),
    (N, "wahoo_new_moon", "904n", "31:04", WA, NE, [], "timing", "His favorite moon: the three days before new, and the days after full",
     "He likes the three days up to the new moon and the days after the full moon, but says a good moon does not save bad water.", None, None, NEW,
     "Steve Grant prefers the days before the full moon, and Frank Vining puts water and bait ahead of the moon.", [], ["steve_grant_yt_wahoo_days_before_full_moon"]),
    # ---- wahoo: Vining (live bait, 2024 winner), Rowe, Dozier
    (V, "wahoo_switch_to_live_bait", "904v", "26:07", WA, NE, WINTER, "technique", "Fish on the screen that won't hit lures? Switch to live bait",
     "When many boats are trolling over marked fish that won't bite, slow-troll live bait instead. His first try took until mid afternoon, then gave four or five fish. The next winter he won the Wahoo Shootout that way.", None,
     {"lure_or_bait": "Live blue runner or bonito"}, OK, "The event's founder tells the same story in InTheBite.", ["strike_zone_dave_workman_hs_plus_live_bait", "tim_altman_wahoo_live_baits"], []),
    (V, "wahoo_inshore_of_ledge_120_130", "904v", "24:03", WA, NE, WINTER, "depth", "Winter wahoo: 120-130 ft, well inside the ledge, on bait and bottom",
     "You don't have to run to the ledge. They are caught inshore of it in 120 to 130 feet, around bait and bottom.", (120, 130), None, OK, "Inside the app's range (100 ft and deeper).",
     ["bump_wahoo_inside_ledge", "steve_grant_yt_wahoo_start_short_of_ledge"], []),
    (V, "wahoo_bait_first", "904v", "41:00", WA, NE, [], "bait", "Spend the first 30-60 minutes catching bait",
     "Spend the first 30 to 60 minutes catching bait. Load up on blue runners and put any small bonito in tuna tubes. Bait often stops biting around midday, so have it by then.", None, {"lure_or_bait": "Live blue runners, bonito in tuna tubes"}, OK, "",
     ["tim_altman_wahoo_live_baits"], []),
    (V, "wahoo_live_bait_tackle", "904v", "40:04", WA, NE, [], "tackle", "Live-bait wahoo: 25-30 lb line, 20-size reels, wire at the end",
     "For live-baiting wahoo: mono main line of 25 to 30 lb, a fluorocarbon top shot, then wire. The rod is heavier than a kingfish rod, on a 20-size reel that winds fast.", None,
     {"rod": "Heavier than a kingfish rod", "reel": "20 size", "main_line": "25-30 lb mono", "leader": "Fluorocarbon top shot, then wire"}, OK, "Lighter than Capt. Tim Altman's 50-60 lb.",
     ["strike_zone_dave_workman_live_bait_wahoo_outfit"], []),
    (V, "wahoo_slow_troll_always_moving", "904v", "28:02", WA, NE, [], "technique", "Live bait: bump along on one or two engines, always moving a little",
     "Bump-troll live baits on one or two engines, always moving a little. Never sit still.", None, None, OK, "", ["reel_hazardous_yt_troll_live_bonita_at_2_5_3_mph_for_wahoo"], []),
    (V, "wahoo_back_side_of_front", "904v", "46:01", WA, NE, WINTER, "timing", "Go on the back side of a front, as the sea lies down",
     "He likes the back side of a front: the day that starts rough at dawn and calms down later. He says one of his wins came that way. Water and bait matter more to him than the moon.", None, None, NEW, "Check the marine forecast first.", [], []),
    ("rob_rowe", "wahoo_130_ft_live_bottom", "itb", None, WA, NE, WINTER, "location", "Winter wahoo: live bottom with bait in 130 ft, 15 miles inside the ledge",
     "He won the first two Wahoo Shootouts by high-speed trolling live bottom that held bait, in about 130 feet, some 15 miles inshore of the ledge and the rest of the fleet.", (130, 130), None, OK, "Told by the event's founder, with a quote from him.",
     ["bump_wahoo_inside_ledge", "steve_grant_yt_wahoo_start_short_of_ledge"], []),
    ("paul_dozier", "wahoo_winter_100_125_ft", "itb", None, WA, NE, WINTER, "depth", "November to March, the wahoo bite is in about 100-125 ft",
     "The cold-season bite off northeast Florida runs from November to March in about 100 to 125 feet. In recent winters that water has bottomed out near 68 to 70 F, and blue runners now stay all year.", (100, 125), None, OK, "",
     ["bump_wahoo_inside_ledge", "tim_altman_wahoo_season"], []),
    # ---- king mackerel: Kirby
    (K, "kings_top_half_of_the_water", "kirby", None, KG, NE, [], "depth", "Beach and inlet kings are in the top half of the water",
     "Along beaches and inlets he seldom sets a bait deeper than 10 feet, and runs downrigger baits at 5 to 7 feet. Offshore he sets them at the depth where he marks fish.", None, None, NEW,
     "Captains who fish 75 ft and deeper set downriggers at 30 ft and more, which fits his second half.", [], []),
    (K, "kings_fresh_chum", "kirby", None, KG, NE, [], "bait", "Grind fresh pogies every five minutes while you slow-troll",
     "A mesh bag of fresh-ground menhaden hangs from a cleat, topped up about every five minutes, on about 20 lb of iced bait for the day. Frozen chum has done poorly for his team.", None, {"lure_or_bait": "Live menhaden; fresh-ground menhaden for chum"}, OK, "",
     ["mike_genoun_smoker_presentation"], []),
    (K, "kings_work_one_small_area", "kirby", None, KG, NE, [], "technique", "Work one small area and build a slick",
     "He slow-trolls the same small area where a big king is likely instead of covering ground, so the chum builds up. He keeps changing the steering so baits sink, then come up and skitter.", None, None, NEW, "", [], []),
    (K, "kings_big_baits_deep", "kirby", None, KG, NE, [], "bait", "Deeper water: large blue runners or goggle-eyes",
     "For kings in deep water he uses large blue runners and goggle-eyes, set at the depth where he marks fish.", None, {"lure_or_bait": "Large live blue runner or goggle-eye"}, OK, "",
     ["randy_keys_yt_tb_kings_big_bait"], []),
    # ---- sailfish: Sapp, Rosher, Simmons
    (S, "sail_leave_the_other_baits", "friel", "45:08", SA, SE, [], "technique", "Hooked a sail? Leave the other baits out",
     "Don't rush to clear the lines. One bite can turn into three to six, because the jumping fish brings others.", None, None, NEW, "Josh Jorgensen clears every rod once two are hooked.", [], []),
    (S, "sail_change_to_what_they_eat", "friel", "1:44:02", SA, SE, [], "bait", "Watch which bait they pick, then change the rest",
     "Watch which bait the sailfish pick, then change the rest. Fish swam past goggle-eyes on the long lines to eat herring and sardines. He should have changed the long baits, he says. Carry more than one kind.", None, {"lure_or_bait": "Goggle-eyes, herring and sardines"}, OK, "",
     ["jimbo_kite_season_bait"], []),
    (S, "sail_run_to_free_jumpers", "friel", "1:11:06", SA, SE, [], "technique", "See one jump? Run over and get baits in front of it",
     "See one sailfish jump? Run over and get baits in front of it. There are often more with it, even while you are fighting one.", None, None, OK, "", ["mike_genoun_yt_sem_sail_80_180_blue"], []),
    (S, "sail_liveliest_bait", "friel", "1:53:02", SA, SE, [], "bait", "Put out the liveliest bait in the well",
     "Pick the one that looks ready to be eaten, not the first one you net.", None, None, NEW, "", [], []),
    (S, "sail_summer_stuart", "code", "3:05", SA, SE, [7, 8], "timing", "Summer sailfish off Stuart, in flat calm",
     "There is a July and August sailfish bite off Stuart, in calm seas. He says he had just won an event there with more than 20 releases in two days.", None, None, OK, "That win is his own word and not checked.",
     ["scott_fawcett_summer_sails"], []),
    (R, "sail_get_ahead_of_a_jumper", "kite", "0:00", SA, SE, [], "technique", "Fish jumping inshore of you? Lift the baits, move, and drop them in front",
     "Drifting in 150 feet, his kite baits cover about 140 to 160. If one jumps shallower, he lifts the baits out with the kites, runs in and ahead of it at 45 degrees and sets them down in front.", (120, 160), None, OK, "",
     ["art_sapp_pod_sail_run_to_free_jumpers", "mike_genoun_yt_sem_sail_80_180_blue"], []),
    (R, "sail_face_into_the_current", "kite", "0:00", SA, SE, [], "location", "Sails swim into the current: with north current, look for them heading south",
     "They usually face and travel into the current, like trout in a river. Get ahead of them, not behind.", None, None, OK, "A captain quoted by Marlin Magazine says the same; it is already on the sailfish card.", [], []),
    (R, "kite_start_with_one", "kite", "2:07", SA, SE, [], "technique", "New to kites? One kite, one bait",
     "Start with one kite and one bait, with a balloon on the kite so it floats. Add baits, then a second kite, once you can handle it. Rinse kites: dried salt makes them spin.", None, None, NEW, "The channel sells kite gear. Nothing here needs a brand.", [], []),
    (B, "sail_powder_edge_80_200", "simmons", "1:04", SA, KEYS, [], "depth", "Keys sails: the powder-blue edge in 80-200 ft",
     "For Keys sailfish, work both sides of the line between green water, powder-blue water and clear blue. Most fish are on the powder side, in 80 to 200 feet depending on the current.", (80, 200), None, OK, "",
     ["joel_brandenburg_sailfish_kite_or_bump", "jamie_connell_sabiki_goggle_eyes_sails"], []),
    (B, "sail_belly_hook_pilchard", "simmons", "18:02", SA, KEYS, [], "rig", "Big live pilchard, hooked in the belly, on 15 ft of 30 lb fluoro",
     "For casting at sails you can see: a hand-size pilchard hooked in the belly so it stays up, 20 lb mono and at least 15 feet of 30 lb fluorocarbon to a circle hook.", None,
     {"main_line": "20 lb mono", "leader": "15 ft of 30 lb fluorocarbon", "hook": "Circle", "lure_or_bait": "Hand-size live pilchard"}, NEW, "", [], []),
    (B, "sail_come_from_the_side", "simmons", "5:03", SA, KEYS, [], "technique", "Tailing sail: come from the side or behind, cast downwind ahead of it",
     "Don't run up on a tailing fish or it sinks out. Ease in from the side, nearly behind, and cast downwind out in front. Open the bail, count about seven seconds, then close it and wind.", None, None, NEW, "", [], []),
    (B, "sail_tailing_east_wind", "simmons", "1:04", SA, KEYS, [2, 3], "timing", "Tailing sails: strong east wind with the current running into it",
     "After winter, about February and March, look for a strong east wind blowing against the current. Sailfish come up and surf down the waves. Run into the waves: you see them coming from further off.", None, None, NEW, "", [], []),
    # ---- king mackerel: Stuart (kites)
    (NS, "kings_kites_with_wind", "stuart", "55:08", KG, ["NE", "SE"], [], "technique", "Wind enough for a kite? Hang the bait from it instead of trolling",
     "A kite holds the bait from above, so the fish sees no line in the water and he can use big hooks and titanium leader. Two baits a kite, three at most. He trolls only when there is no wind.", None,
     {"leader": "Titanium wire", "lure_or_bait": "Bluefish, large blue runner or large menhaden"}, OK, "His wins are his own word and not checked.",
     ["josh_jorgensen_yt_kite_rig_50_lb_fluoro_50_lb_titanium_5_0", "carl_torsen_yt_summer_kings_eat_goggle_eyes_off_the_kit"], []),
    (NS, "kings_stay_on_marked_bait", "stuart", "52:03", KG, ["NE", "SE"], [], "timing", "Know big kings are there? Stay",
     "Off West Palm his crew sat on marked bait from 7 AM to 1 PM with nothing, then caught all their big fish in the last three hours, day after day. Off Jacksonville a mid-40s fish came the same way after they nearly left.", None, None, OK, "",
     ["randy_keys_yt_tb_kings_stay_midday"], []),
    (NS, "kings_bait_care", "stuart", "57:06", KG, ["NE"], [], "bait", "Dip live baits one at a time, and keep the slime on",
     "He keeps several kinds of bait in pens and dips them one at a time with a net that doesn't knock off scales or slime. He credits this as a main edge.", None, None, NEW, "", [], []),
    (NS, "kings_boat_over_the_fish", "stuart", "56:02", KG, ["NE", "SE"], [], "technique", "Sharks around? Put the boat over the king and pull hard",
     "After the hookup he runs the boat over the fish and tightens the drag, to land it before the sharks get there. That needs strong hooks and leader.", None, None, NEW, "Others fight kings on a soft drag, which suits small hooks.", [], []),
    (NS, "kings_january_west_palm", "stuart", "1:12:06", KG, SE, [1, 2, 3], "timing", "West Palm has the best king fishing from January to March",
     "He rates West Palm the best king fishing now, January to March. In January the fish are to the south and moving north.", None, None, OK, "", [], []),
    # ---- redfish: Henninger
    (JH, "reds_slow_in_clear_potholes", "henninger", "47:07", ["red_drum"], SW, [], "technique", "Clear water: slow down, and leave the bait still in a pothole",
     "In clear water around Sarasota he fishes slowly on light line, in potholes and small cuts with moving water, and lets a soft shrimp sit. A pothole that was white yesterday and dark today can be the school.", None,
     {"lure_or_bait": "Soft plastic shrimp on a jig head"}, NEW, "", [], []),
    # ---- permit off Naples
    (W, "permit_wreck_drive_away", "bedell", None, PM, SW, [4, 5], "technique", "Wreck permit: hold the rod, and drive off the wreck when it bites",
     "Don't leave the rod in the holder. When the line bounces or flicks, wind fast while the boat drives away from the wreck.", None, None, NEW, "He guides this with his brother and father.", [], []),
    (W, "permit_wreck_tackle", "bedell", None, PM, SW, [4, 5], "tackle", "Naples wreck permit: crab on a 3/0-5/0 circle, 25 lb leader",
     "A live crab on a 3/0 to 5/0 circle hook and an 8 ft tarpon-style rod with braid. 25 lb leader most of the time, 40 or 50 lb around big wrecks.", None,
     {"rod": "8 ft tarpon-style", "main_line": "Braid", "leader": "25 lb, 40-50 lb on big wrecks", "hook": "3/0-5/0 circle", "lure_or_bait": "Live crab"}, OK, "",
     ["greg_stamper_permit_crabs_circle", "ridge_murphy_yt_permit_hook_size_to_the_crab"], []),
]
REPORTED = {"rob_rowe"}


def main():
    d = json.load(open(PATH, encoding="utf-8"))
    if any(s["id"] == "pod_wj_nowicki" for s in d["sources"]):
        sys.exit("Already applied. Edit data/expert-tips.json instead.")
    d["experts"] += EXPERTS
    for sid, title, url, pub, date, who, kind, read, note in SOURCES.values():
        d["sources"].append({"id": sid, "expert_ids": who, "type": kind, "title": title, "url": url, "publisher": pub, "date": date, "read": read, "note": note})
    community = json.load(open(os.path.join(ROOT, "data", "community-tips.json"), encoding="utf-8"))["tips"]
    who_said = {t["id"]: t.get("expert_id") or t.get("poster_id") for t in d["tips"] + community} | {f"{t[0]}_pod_{t[1]}": t[0] for t in T}
    blank = dict.fromkeys(("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other"))
    for who, slug, src, ts, species, regions, months, cat, summary, claim, depth, gear, status, note, sup, con in T:
        for i in sup + con:
            if who_said.get(i) in (None, who):
                sys.exit(f"{slug}: {i} is unknown or the same person")
        d["tips"].append({
            "id": f"{who}_pod_{slug}", "expert_id": who, "source_ids": [SOURCES[src][0]], "species": species,
            "regions": regions, "where_note": None, "months": months, "category": cat, "summary": summary, "claim": claim, "quote": None,
            "timestamp": ts, "gear": {**blank, **gear} if gear else None,
            "depth_ft": {"min": depth[0], "max": depth[1], "of": "bottom"} if depth else None, "evidence": "reported" if who in REPORTED else "first_hand",
            "review": {"status": status, "note": note, "last_checked": DAY},
            "verification": {"science_support": [], "supported_by": sup, "contradicted_by": con},
        })
    d["generated"] = DAY
    with open(PATH, "w", encoding="utf-8") as f:
        json.dump(d, f, indent=1, ensure_ascii=False)
    print(f"added {len(SOURCES)} sources, {len(T)} tips, {len(EXPERTS)} people")


if __name__ == "__main__":
    main()
