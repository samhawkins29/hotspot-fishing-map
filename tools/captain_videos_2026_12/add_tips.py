#!/usr/bin/env python3
"""Add tips from 18 more Florida captain videos to data/expert-tips.json (Samuel, Dec 24, 2026: "Look for more of these to add").

Applied once on 2026-12-24. It refuses to run again: edit data/expert-tips.json from now on.
Tips are in our own words from the captions, each with its moment in the video and the person who said it. No size, bag or season limits.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, "data", "expert-tips.json")
DAY = "2026-12-24"
READ = "Captions read in full on YouTube, Dec 24, 2026. Tips are paraphrased; each tip's timestamp points to the moment in the video."
RICK, FSF, SPON = "Captain Rick Murphy (Florida Insider Fishing Report)", "Florida Sport Fishing TV", "The show names its sponsors' tackle."

# short name -> (video id, title, publisher, date, who speaks, extra note)
VIDEOS = {
    "aj": ("SNeA6nAX19g", "Beef Up Your Tackle for Amberjack | Florida Insider Fishing Report Rigs & Techniques", RICK, "2025-09-27", ["jimbo_thomas", "dave_ferrell"], SPON),
    "ajtv": ("7rbZt8tg4b8", "Monster Amberjack - Florida Sport Fishing TV - Tackling The Strongest Reef Fish", FSF, "2017-07-24", ["mike_genoun"], "States seasons that are out of date. None were copied."),
    "tripletail": ("2CYsWeB9sYs", "Tricks to Catch Tripletail in Florida!", RICK, "2025-06-14", ["dave_ferrell"], SPON),
    "permit": ("0Mt1_5ZqzX4", "How to Catch Permit in Florida! | Inshore vs. Offshore", RICK, "2025-05-31", ["rick_murphy", "ridge_murphy"], SPON),
    "bump": ("cHhyWSyqpA4", "Flounder fishing tip for Jacksonville, Florida", "Roger Bump", "2014-08-20", ["roger_bump"], ""),
    "flounder": ("b-iSNsAAcNM", "How To Catch FLOUNDER in FLORIDA! | S19 E24", RICK, "2023-09-11", ["dave_ferrell"], SPON),
    "sheepshead": ("AV3jpZfd6Qk", "Are You a Sheepshead Slayer? Check Out These Useful Rigs!", RICK, "2023-05-13", ["dave_ferrell"], SPON),
    "sheeptv": ("99SFaG31Oow", "Sheepshead Slayfest - Florida Sport Fishing TV - From Finding Them To Fooling Them", FSF, "2017-08-15", ["mike_genoun", "florida_sport_fishing_tv"], "States limits that may be out of date. None were copied."),
    "sipler": ("Zv_wDFOJIwo", "WINTER SHEEPSHEAD in FLORIDA", "Capt Dave's Sport Fishing", "2017-01-31", ["dave_sipler"], ""),
    "mango": ("AzMdm_dCbGw", "How To Fool Mangrove Snapper Into Biting Your Bait!", RICK, "2024-07-23", ["dave_ferrell", "rick_murphy"], SPON + " States limits. None were copied."),
    "mangotv": ("kTJZMtLciPw", "Mangrove Snapper Step-By-Step Slayfest | Capt. Mike's Rigging Station", FSF, "2024-04-10", ["mike_genoun"], SPON),
    "grouper": ("xI1mr8-hocE", "Grouper Rigs and Techniques - Florida Insider Fishing Report 2023", RICK, "2023-05-02", ["dave_ferrell"], SPON + " States limits. None were copied."),
    "surf": ("yHvU99wax74", "Florida Insider Fishing Report - 2021 - Surf Fishing - Rigs & Techniques", RICK, "2021-05-06", ["dave_ferrell"], SPON),
    "tarpon": ("XOiFQ1Tznm4", "Want To Catch Tarpon? These Techniques Can Help!", RICK, "2023-05-06", ["rick_murphy"], SPON),
    "shark": ("nR3HxnsczuA", "SHARK School with Captain Rick Murphy | Rigs & Techniques", RICK, "2025-08-16", ["rick_murphy"], SPON),
    "cobia": ("Ymr9zKOhmhA", "Our GO TO Rigs for Cobia Fishing in Florida", RICK, "2025-04-05", ["dave_ferrell", "rick_murphy"], SPON),
    "blackfin": ("9kDHe3UfkGo", "Blackfin Tuna At The Humps: 3 Proven Tactics", FSF, "2026-06-22", ["mike_genoun"], SPON),
    "trout": ("bx6TUSxftuA", "Top Rigs & Techniques for Trout Fishing in Florida | Inshore Fishing Tips", RICK, "2025-05-27", ["dave_ferrell", "rick_murphy"], SPON),
}

ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}
EXPERTS = [
    {"id": "dave_ferrell", "name": "Dave Ferrell", "role": "co-host of Florida Insider Fishing Report (Rigs & Techniques)", "home_port": "Florida (used to live in the Orlando and Cape Canaveral area)",
     "known_for": ["tripletail", "sheepshead", "florida_pompano"], "region_ids": ["ECF"],
     "links": [{"label": "profile", "url": "https://www.linkedin.com/in/dave-red-ferrell-60b10b35/"}, {"label": "podcast", "url": "https://anglersjournal.com/podcast/talking-tackle/"}],
     "identity_confidence": "high", "identity_note": "Named with Capt. Jimbo Thomas in the show's own description of the amberjack segment; his profile says co-host of the show.",
     "city": "statewide", "permission": ASK, "owner_review": None},
    {"id": "ridge_murphy", "name": "Capt. Ridge Murphy", "role": "Florida Keys region captain on Florida Insider Fishing Report", "home_port": "Florida Keys",
     "known_for": ["permit"], "region_ids": ["KEYS"], "links": [{"label": "video", "url": "https://www.youtube.com/watch?v=0Mt1_5ZqzX4"}],
     "identity_confidence": "high", "identity_note": "The show's own video description names him as its Florida Keys region captain.",
     "city": "keys", "permission": ASK, "owner_review": None},
]

SE, ECF, NE, KEYS, SW, BB = ["SE"], ["ECF"], ["NE"], ["KEYS"], ["SW"], ["BIGBEND"]
AJ, TT, PM, SH, MG = ["greater_amberjack"], ["tripletail"], ["permit"], ["sheepshead"], ["gray_snapper"]
FL, CO, TA, BF, TR = ["southern_flounder"], ["cobia"], ["tarpon"], ["blackfin_tuna"], ["spotted_seatrout"]
SURF, SHARK, GR = ["florida_pompano", "southern_kingfish"], ["blacktip_shark", "spinner_shark"], ["gag", "red_grouper", "black_grouper", "scamp"]
NEW, OK, DIFF = "new_info", "agrees", "differs"
JIMBO, DAVE, RIDGE, RM, MIKE = "jimbo_thomas", "dave_ferrell", "ridge_murphy", "rick_murphy", "mike_genoun"

# (who, slug, video, time, species, regions, months, category, summary, claim, depth or None, gear or None, status, note, supported_by, contradicted_by, science)
T = [
    # ---- amberjack
    (JIMBO, "aj_march_to_may", "aj", "1:38", AJ, SE, [3, 4, 5], "timing", "South Florida amberjack: March to May is best",
     "March, April and May are his best months, as the fish gather on deep wrecks to spawn.", None, None, OK, "Tagging work puts peak spawning off south Florida in spring.",
     ["mike_genoun_yt_big_spring_ajs_on_wrecks_200_ft_drift_do"], [], "marmap2007_gaj"),
    (JIMBO, "aj_full_moon", "aj", "1:50", AJ, SE, [3, 4, 5], "timing", "Amberjack bites pick up around the full moon",
     "He sees more bites around the full moons, when the fish school up on the wrecks.", None, None, NEW, "A Panhandle captain quoted by BlacktipH says the opposite.",
     [], ["josh_jorgensen_yt_aj_bite_shuts_off_around_the_full_moon"], None),
    (JIMBO, "aj_wrecks_150_to_400", "aj", "0:46", AJ, SE, [], "depth", "Amberjack: deep wrecks from 150 ft out to 400",
     "He fishes deep wrecks from about 150 feet out, with spots as deep as 400. Don't be afraid to go too deep.", (150, 400), None, OK, "Inside the app's amberjack range (best 80-250 ft, to 525).",
     ["mike_genoun_yt_big_spring_ajs_on_wrecks_200_ft_drift_do"], [], None),
    (JIMBO, "aj_above_the_wreck", "aj", "2:07", AJ, SE, [], "location", "Amberjack sit above the wreck, around the bait",
     "They usually hold in mid-water above the wreck, close to bait. In a strong current they may be behind it or ahead of it. Drift over, see where you mark them or get bit, then line up on that.", None, None, OK,
     "A reef study filmed amberjack hunting bait over tall structure.", [], [], "auster2013"),
    (JIMBO, "aj_big_live_bait", "aj", "2:44", AJ, SE, [], "bait", "Amberjack: a big live bait beats a jig",
     "Jigs work, but a big live bait is hard to beat: a large pinfish, a blue runner, a speedo or a small bonito.", None, {"lure_or_bait": "Live blue runner, large pinfish, speedo or small bonito"}, OK, "",
     ["mark_hotza_aj_live_hardtails"], [], None),
    (JIMBO, "aj_three_way_long_leader", "aj", "3:04", AJ, SE, [], "rig", "Amberjack drop rig: three-way swivel and 20-30 ft of leader",
     "A big three-way swivel with the weight on the bottom, usually 5 or 6 oz and up to 2 lb when the Gulf Stream is ripping, and 20 to 30 feet of leader to a circle hook sized to the bait.", None,
     {"leader": "20-30 ft", "hook": "Circle hook matched to the bait", "weight": "5-6 oz, up to 2 lb in strong current"}, OK, "Same three-way idea as Capt. Mike Genoun's amberjack show, with a longer leader.", [], [], None),
    (JIMBO, "aj_keep_the_bait_from_spinning", "aj", "3:53", AJ, SE, [], "technique", "Hook the bait through the lips and let the leader come tight before you drop",
     "Hook the bait at the very front, through the lips or nose, so it can't spin. Toss it out, let the long leader come tight, then drop, or it wraps the main line.", None, None, NEW, "", [], [], None),
    (JIMBO, "aj_two_or_three_drifts", "aj", "4:53", AJ, SE, [], "technique", "No amberjack in two or three drifts? Move",
     "If amberjack are on a wreck they bite right away. After two or three drifts without a bite, go to the next one.", None, None, NEW, "", [], [], None),
    (MIKE, "aj_topshot_weak_sinker_line", "ajtv", "16:42", AJ, SE, [], "rig", "Amberjack: 60 lb braid, 100 lb top shot, and a lighter line to the sinker",
     "60 lb braid with 30 to 40 feet of 100 lb mono on top for stretch, a three-way swivel, 10 to 12 feet of 100 lb mono and a 9/0 inline circle hook. The sinker hangs on 30 lb line, so a snag costs only the lead.", None,
     {"main_line": "60 lb braid", "leader": "30-40 ft top shot, then 10-12 ft, of 100 lb mono", "hook": "9/0 inline circle"}, OK, "Close to his later amberjack rig already in the app.", [], [], None),

    # ---- tripletail
    (DAVE, "tripletail_big_under_weed_mats", "tripletail", "1:58", TT, ECF, [], "location", "Biggest tripletail: under big weed mats offshore",
     "Many of his biggest came late in the day, when the boat eased up to a big mat of sargassum on the way in from trolling. Big ones float alone; the tiny ones school.", None, None, NEW, "", [], [], None),
    (DAVE, "tripletail_drop_down_when_it_dives", "tripletail", "2:12", TT, ECF, [], "technique", "It dived out of sight? Drop a jig or a ballyhoo down",
     "Some swim out to the boat and are ready to eat. Others peel off and go down. Drop a jig, or even a whole ballyhoo, after them: they will eat out of sight.", None, None, NEW, "", [], [], None),
    (DAVE, "tripletail_put_it_in_its_face", "tripletail", "3:51", TT, ECF, [], "technique", "Put the bait right in a tripletail's face",
     "A tripletail often won't eat anything that isn't right in front of it. Cast to its face or let the bait drift by it.", None, None, OK, "", ["josh_jorgensen_yt_pitch_a_small_bait_right_in_front_of_tri"], [], None),
    (DAVE, "tripletail_circle_hook_close_the_bail", "tripletail", "3:32", TT, ECF, [], "technique", "Circle hook: close the bail and let the tripletail hook itself",
     "It darts out, grabs the bait and heads back under cover. With a circle hook just close the bail and let the line come tight.", None, {"hook": "Circle hook"}, NEW, "", [], [], None),
    (DAVE, "tripletail_canaveral_winter", "tripletail", "1:16", TT, ECF, [12, 1, 2], "timing", "Canaveral tripletail in winter, on white shrimp",
     "Around Cape Canaveral they move in during winter, when white shrimp are thick. They like water of 70 to 75 degrees. Fish the buoy line and shallow wrecks with live shrimp.", None, {"lure_or_bait": "Live shrimp"}, DIFF,
     "A second captain also says December to February at Canaveral, but the app has winter as the slow time there and FWC says spring to fall.", ["travis_tanner_tripletail_season_depth"], [], None),
    (DAVE, "tripletail_tackle", "tripletail", "4:16", TT, ECF, [], "tackle", "Tripletail: 7 ft spinning rod, 20 lb braid, 20-40 lb fluorocarbon",
     "A 7-foot spinning rod with 20 lb braid and a 20 or 25 lb fluorocarbon leader, up to 40 for big fish near structure. Their fins and gill covers cut line, and hands: wear gloves.", None,
     {"rod": "7 ft spinning", "main_line": "20 lb braid", "leader": "20-25 lb fluorocarbon, to 40"}, OK, "Close to Travis Tanner's 30 lb braid and 30 lb leader.", [], [], None),

    # ---- permit
    (RIDGE, "permit_crab_close_on_the_flats", "permit", "1:39", PM, KEYS, [], "technique", "Permit on the flats: land the crab close, don't over-lead",
     "The common mistake is leading the fish by 10 or 15 feet, which gives it time to say no. Put the crab or fly right in front of it, then let it dive and don't move it.", None, {"lure_or_bait": "Live crab"}, NEW, "", [], [], None),
    (RIDGE, "permit_hook_size_to_the_crab", "permit", "0:54", PM, KEYS, [], "rig", "Permit: circle hook through the corner of the crab, 3/0 to 5/0",
     "Work a circle hook slowly through the corner of the shell and wiggle it out. Match it to the crab: 5/0 for a big one, 3/0 for a smaller one.", None, {"hook": "3/0-5/0 circle", "lure_or_bait": "Live crab"}, OK, "",
     ["greg_stamper_permit_crabs_circle"], [], None),
    (RIDGE, "permit_flats_tackle", "permit", "2:24", PM, KEYS, [], "tackle", "Permit on the flats: 7 1/2 ft spinning rod, 15 lb braid, 25-30 lb leader",
     "A 7-foot-6 spinning rod with a light tip and a strong butt, a 4000-size reel, 15 lb braid and a 25 to 30 lb leader, to get the fish in before sharks do.", None,
     {"rod": "7 ft 6 in spinning", "reel": "4000 size", "main_line": "15 lb braid", "leader": "25-30 lb"}, NEW, "", [], [], None),
    (RIDGE, "permit_reef_feed_it_back", "permit", "3:05", PM, KEYS, [], "technique", "Permit on a 40 ft reef: feed a crab back like a yellowtail bait",
     "Over reefs, even 40 feet deep, let a lightly weighted crab sink in front of the fish and feed line. When the line changes speed, close the bail and wind.", (30, 50), None, OK, "Inside the app's permit depth (best 2-100 ft).",
     [], [], None),
    (RM, "permit_chum_up_current", "permit", "3:31", PM, KEYS, [], "technique", "Permit on wrecks and reefs: set up up-current and drop the crab in the chum",
     "Anchor or hold up-current of the structure. Permit rise into the chum and pass through fast, so don't wait to see one. Throw the crab out and let it sink into the chum.", None, {"lure_or_bait": "Live crab"}, NEW, "", [], [], None),
    (RM, "permit_rubber_band_the_crab", "permit", "3:53", PM, KEYS, [], "bait", "A small rubber band around the crab makes it cast better and last longer",
     "Pick male crabs without eggs. If you have to use a female, put a small rubber band around the shell to keep the belly flap shut: it lives longer and casts farther.", None, None, NEW, "", [], [], None),

    # ---- flounder
    ("roger_bump", "flounder_quarter_ounce_jighead", "bump", "0:16", FL, NE, [8, 9], "rig", "Jacksonville flounder: 1/4 oz painted jighead with a small finger mullet",
     "Late summer baits are small, so he uses a 1/4 oz jighead with a 1/0 or 2/0 hook in pink, chartreuse or white. Hook a small finger mullet or mud minnow up through the lips.", None,
     {"hook": "1/0-2/0 on a 1/4 oz jighead", "lure_or_bait": "Small finger mullet or mud minnow"}, OK, "Same baits as Capt. Chris Cockerham's docks and creek mouths.", ["cockerham_flounder_falling_tide"], [], None),
    ("roger_bump", "flounder_lift_straight_up", "bump", "1:07", FL, NE, [8, 9], "technique", "Flounder jig: lift straight up and down, not side to side",
     "Flip short casts close to the cover and lift the jig straight up and down. Pulled sideways it hangs up.", None, None, NEW, "", [], [], None),
    ("roger_bump", "flounder_one_slow_hookset", "bump", "1:47", FL, NE, [8, 9], "technique", "Flounder: take your time, then set the hook once",
     "When you feel weight that moves, there is no hurry. Reel down until the rod has a slight bend and set once. Setting again and again loses fish.", None, None, OK, "Capt. Blair Wiggins also lets them eat first.",
     ["blair_wiggins_yt_open_the_bail_on_a_bite_then_set_the_hoo"], [], None),
    (DAVE, "flounder_short_leader_in_current", "flounder", "2:21", FL, ["NE", "ECF"], [], "rig", "Flounder in strong current: leader of 12 inches or less",
     "In a hard-running inlet like Sebastian keep the weight close to the bait. Leaders of 12 inches or shorter caught him more fish there than longer ones. In slack water a longer one is fine.", None, {"leader": "12 in or shorter in current"}, NEW, "", [], [], None),
    (DAVE, "flounder_wind_tight_dont_swing", "flounder", "3:09", FL, ["NE", "ECF"], [], "technique", "Flounder: let it chew, then wind until it's tight. Don't swing",
     "A flounder grabs a bait and chews it. Set too soon and you get half a bait back. Wind until the line is tight; if it lets go, it often grabs the bait again.", None, None, OK, "",
     ["blair_wiggins_yt_open_the_bail_on_a_bite_then_set_the_hoo"], [], None),
    (DAVE, "flounder_fall_bait_from_the_creeks", "flounder", "0:28", FL, ["NE", "ECF"], [9, 10, 11], "timing", "Fall flounder wait for bait washing out on big tides",
     "In fall they move in to meet the mullet run and wait on the bottom for small bait and shrimp coming out of the creeks, best on the big full-moon tides.", None, None, OK, "Check the season first: flounder close for part of the fall.",
     ["cockerham_fall_flounder"], [], None),

    # ---- sheepshead
    (DAVE, "sheepshead_february_march", "sheepshead", "1:02", SH, [], [2, 3], "timing", "Sheepshead pile up to spawn in February and March",
     "You can catch them all year, but in February and March they gather in big groups to spawn and feed hard. A good spot can give up 20 or 30 bites.", None, None, OK, "",
     ["josfc_john_moscarillo_mar_inshore_calendar", "chris_nguyen_pcb_sheepshead_spring"], [], "fwc_sheepshead"),
    (DAVE, "sheepshead_short_dropper", "sheepshead", "2:47", SH, [], [], "rig", "Sheepshead: a very short dropper and a tight line, to feel the bite",
     "Keep the weight on the bottom and the line tight, and tie the hook on a very short dropper close to the main line. On a long one the fish can swim off with the bait before you feel it.", None, None, NEW, "", [], [], None),
    (DAVE, "sheepshead_weight_that_pulls_off", "sheepshead", "3:39", SH, [], [], "rig", "Around rocks, hang the weight on a tiny loop that pulls free",
     "He hangs the weight on a very small loop at the bottom of the rig that isn't tied off hard. If the weight sticks in the rocks it pops out and you keep the rest of the rig.", None, None, NEW, "", [], [], None),
    (DAVE, "sheepshead_find_the_depth", "sheepshead", "4:43", SH, [], [], "technique", "Start on the bottom and work up until you find their depth",
     "Start at the bottom and move the bait up the piling. Once you get a bite, mark that depth and keep going back to it.", None, None, NEW, "", [], [], None),
    (MIKE, "sheepshead_tampa_bay_rubble", "sheeptv", "1:46", SH, SW, [1, 2, 3], "location", "Tampa Bay sheepshead: rock piles and bridge rubble in mid-bay",
     "Late winter is prime time. The bridges are well known, but so many small rock piles and dumped bridge rubble in the middle of the bay hold fish, and charts show them.", None, None, OK, "",
     ["greg_stamper_sheepshead_jigs_rockpiles"], [], "fwc_tampa_guide"),
    (MIKE, "sheepshead_light_tackle", "sheeptv", "17:43", SH, SW, [], "tackle", "Sheepshead: light graphite rod, 10 lb braid, a number 1 hook",
     "A light 6 1/2-foot graphite rod, 10 lb braid, 24 to 30 inches of 15 or 20 lb fluorocarbon, split shot to suit the current, and a number 1 J hook. No swivels. A small jighead works too if its hook is tiny.", None,
     {"rod": "6 1/2 ft light graphite spinning", "reel": "3000 size", "main_line": "10 lb braid", "leader": "24-30 in of 15-20 lb fluorocarbon", "hook": "No. 1 J hook", "weight": "Split shot"}, OK,
     "Small hooks and little weight match two other captains.", ["bump_fiddler_flip", "greg_stamper_sheepshead_jigs_rockpiles"], [], None),
    ("florida_sport_fishing_tv", "sheepshead_pitch_up_current", "sheeptv", "24:29", SH, SW, [], "technique", "Pitch up-current so there is no slack when it bites",
     "Cast up-current and let the bait settle back. The line has no slack in it, so you feel the bite at once. Said by Carlos, Capt. Mike Genoun's crewmate on the show.", None, None, NEW, "", [], [], None),
    ("dave_sipler", "sheepshead_big_fiddlers_big_fish", "sipler", "3:42", SH, NE, [12, 1, 2], "bait", "Jacksonville sheepshead: the bigger the fiddler, the bigger the fish",
     "He says big fiddler crabs catch bigger sheepshead. On this January trip he landed an 8-pounder on a small hook and 20 lb leader in about 12 feet of water.", (8, 16), {"leader": "20 lb", "hook": "Small", "lure_or_bait": "Large fiddler crab"}, OK,
     "Fiddlers are the bait three other Jacksonville sources use; only he links their size to the size of the fish.", ["josfc_jeff_rodda_dec_sheepshead_baits", "bump_fiddler_flip"], [], None),
    ("dave_sipler", "sheepshead_when_the_tide_drops", "sipler", "6:15", SH, NE, [12, 1, 2], "timing", "Nothing at high tide, then a bite as it started to fall",
     "On a windy winter day nothing bit at the top of the tide. As it began to fall he got bites as soon as he pulled up.", None, None, NEW, "One day's fishing.", [], [], None),

    # ---- mangrove (gray) snapper
    (MIKE, "mangrove_july_august_moons", "mangotv", "1:17", MG, KEYS, [7, 8], "timing", "Keys mangroves peak around the July and August full moons",
     "They come to the outer reef to spawn. The best days are a couple before and after the July and August full moons.", None, None, OK, "",
     ["john_ellis_big_mangroves"], [], "fwc_graysnapper"),
    (MIKE, "mangrove_dawn_window", "mangotv", "2:57", MG, KEYS, [], "timing", "Bigger Keys mangroves: be anchored and chumming at sunrise",
     "Night is best of all. By day the bigger fish have a short window, from first light until 9 or 10. After that you mostly catch small ones.", None, None, OK, "Two Gulf captains also catch their big ones at night.",
     ["greg_stamper_mangrove_night_chum", "ray_markham_hogfish_mangroves_deep"], [], None),
    (MIKE, "mangrove_sharp_ledges_32_38", "mangotv", "3:34", MG, KEYS, [], "location", "Keys patch reefs: sharp ledges in 32-38 ft",
     "There are more patch reefs than you could fish in a lifetime. He looks for ledges and sharp drops in 32 to 38 feet.", (32, 38), None, OK, "Inside the app's best mangrove snapper depth (5-120 ft).",
     ["jamie_connell_hawk_channel_patches"], [], None),
    (MIKE, "mangrove_move_after_30_min", "mangotv", "4:53", MG, KEYS, [], "technique", "No big mangroves after 20 to 30 minutes of chum? Move",
     "Give the chum 20 to 30 minutes at most. If the bigger fish aren't there, pick up and go a few miles up or down the reef.", None, None, NEW, "", [], [], None),
    (MIKE, "mangrove_big_bait_still_on_bottom", "mangotv", "15:16", MG, KEYS, [], "technique", "Bigger mangroves: a whole small pinfish or ballyhoo sitting still on the bottom",
     "The bigger ones hang at the back of the chum, on the bottom, behind the small ones. Use a flat-faced jighead or a knocker rig with a whole small live pinfish or ballyhoo, and let it sit dead still.", None,
     {"lure_or_bait": "Small live pinfish, or whole or cut ballyhoo"}, NEW, "", [], [], None),
    (MIKE, "mangrove_patch_reef_tackle", "mangotv", "11:46", MG, KEYS, [], "tackle", "Patch reef mangroves: 12-15 ft of 20 lb fluorocarbon, a thin 3/0 circle",
     "20 lb line with 12 to 15 feet of 20 lb fluorocarbon, and a 3/8 or 1/2 oz jighead or a knocker rig with a thin-wire 3/0 circle hook. The long leader lets you cut off nicks. Keep a heavier rod ready for when something breaks you off.", None,
     {"main_line": "20 lb", "leader": "12-15 ft of 20 lb fluorocarbon", "hook": "3/0 thin-wire circle, or a 3/8-1/2 oz jighead"}, OK, "Same light leader he gives for clear water off Ponce.", [], [], None),
    (MIKE, "mangrove_wind_with_current", "mangotv", "5:23", MG, KEYS, [], "boat_handling", "Wind and current together, so the chum runs off the stern",
     "He wants wind and current going the same way. If the chum runs under the boat, move. Reset the anchor until the chum flows over the ledge.", None, None, NEW, "", [], [], None),
    (DAVE, "mangrove_offshore_at_night", "mango", "2:49", MG, ECF, [], "timing", "Big offshore mangroves bite at night on ledges and wrecks",
     "Offshore, the biggest are caught at night on ledges, reefs and wrecks, with a small live pinfish on a circle hook.", None, {"lure_or_bait": "Small live pinfish"}, OK, "Reported from a friend's catches off central Florida as well as his own view.",
     ["greg_stamper_mangrove_night_chum", "ray_markham_hogfish_mangroves_deep"], [], None),
    (DAVE, "mangrove_step_the_leader_down", "mango", "3:46", MG, [], [], "technique", "Mangroves won't bite? Go lighter on leader and smaller on hook",
     "They see well. At night offshore he may start with 50 lb fluorocarbon. If they don't bite, step the leader down, to about 25 or 20, and use a smaller hook.", None, None, OK, "",
     ["dustin_lee_outdoors_yt_fish_finder_rig_shrimp_20_lb_for_mangrov"], [], None),
    (RM, "mangrove_clip_the_pinfish_tail", "mango", "4:16", MG, [], [], "bait", "Clip the pinfish's tail so it struggles in place",
     "Trim the tail of a live pinfish with scissors before you drop it. It wiggles hard but can't swim off, and the scent draws big snapper.", None, {"lure_or_bait": "Live pinfish, tail trimmed"}, NEW, "", [], [], None),

    # ---- grouper
    (DAVE, "grouper_bait_from_the_same_ledge", "grouper", "4:18", GR, [], [], "bait", "Best grouper bait: a live grunt or pinfish from that same ledge",
     "Catch bait on a sabiki right on the ledge you are fishing, then send it back down on a knocker rig with an 8 oz weight and an 8/0 circle hook. Only use fish that are legal as bait.", None,
     {"hook": "8/0 circle", "weight": "8 oz", "lure_or_bait": "Live grunt or pinfish"}, OK, "Big live bait for grouper is common ground.", ["chris_cameron_bottom_bait_size"], [], None),
    (DAVE, "grouper_wind_for_the_first_50_ft", "grouper", "3:30", GR, [], [], "fight", "Grouper: wind and don't stop until it's 50 ft up",
     "The first 20 feet decide it: if the fish turns its head it is back in the wreck. Keep winding until it is at least 50 feet off the bottom.", None, None, OK, "Capt. Kevin Lanier gives you about five seconds.",
     ["kevin_lanier_gag_set_fast"], [], None),
    (DAVE, "grouper_chum_on_the_bottom", "grouper", "3:55", GR, [], [], "technique", "Chum on the bottom, not at the surface",
     "A weighted chum cage sent to the bottom works much better for grouper than a block hung beside the boat, and shows you sooner what is down there.", None, None, NEW, "", [], [], None),
    (DAVE, "grouper_shallow_gulf_winter", "grouper", "1:48", ["gag"], BB, [11, 12], "location", "Cool weather brings Gulf grouper into very shallow rock",
     "On the Gulf side they come in shallow when it cools. Off Ozello he caught good ones on lures in 5 and 6 feet of water, over limestone holes and springs.", (5, 20), None, OK, "", ["william_toney_gag_shallow_september"], [], None),

    # ---- surf
    (DAVE, "surf_tight_line_sputnik", "surf", "1:03", SURF, ECF, [], "rig", "Surf: a sputnik sinker and a tight line hook the fish for you",
     "A 3 or 4 oz sputnik sinker digs in and keeps the line tight. The fish feels the pull and hooks itself on a small circle hook. If the line goes slack first, it is often a good one.", None, {"hook": "Small circle", "weight": "3-4 oz sputnik"}, NEW, "", [], [], None),
    (DAVE, "surf_two_droppers_with_floats", "surf", "2:08", SURF, ECF, [], "rig", "Surf rig: two or three droppers with floats and 2/0 circles",
     "Two or three dropper loops, each with a 1/0 or 2/0 circle hook and a small float. The float draws fish and keeps the bait above catfish and crabs. White and chartreuse work in all water colors.", None, {"hook": "1/0-2/0 circle"}, NEW, "", [], [], None),
    (DAVE, "surf_hold_the_bait_on", "surf", "3:12", SURF, ECF, [], "bait", "Surf: put a scented strip behind the shrimp, or tie it on with bait elastic",
     "Put the shrimp, clam or sand flea on first, then a small piece of scented strip bait behind it to hold it for the cast. Or peel the shrimp and wrap it with thin bait elastic.", None, {"lure_or_bait": "Shrimp, clam or sand flea"}, NEW, "", [], [], None),
    (DAVE, "surf_cast_past_the_bar", "surf", "6:07", SURF, ECF, [], "technique", "Surf: the longest cast usually wins",
     "He wants to reach over the bar, about 100 yards out. Lighter braid and swivels that really spin help you get there.", None, None, NEW, "Other surf anglers often do well close in, in the first trough. Not checked against a second source.", [], [], None),

    # ---- tarpon
    (RM, "tarpon_fish_deeper_water_with_bait", "tarpon", "0:24", TA, KEYS, [], "location", "Tarpon with bait or lures: fish bridges, channels and passes",
     "In 5 or 6 feet of clear water a bait or lure lands close enough to spook them. In deeper bridges, channels, passes and rivers they are calmer and there are more of them.", None, None, OK, "",
     ["see_ya_dude_yt_tarpon_stack_in_passes_and_along_beaches"], [], "fwc_tampa_guide"),
    (RM, "tarpon_turn_the_sonar_off", "tarpon", "1:13", TA, KEYS, [], "technique", "Crowded pass gone quiet? Turn the sonar off",
     "With 20 or 30 boats pinging in one pass he thinks the sound shuts the bite down. Turn off the transducer, not the whole screen.", None, None, NEW, "His own view. No study found.", [], [], None),
    (RM, "tarpon_start_at_60_then_lighter", "tarpon", "2:59", TA, KEYS, [], "technique", "Tarpon: start with 60 lb leader and go lighter if they won't bite",
     "He starts with a 60 lb leader. A lighter one lets the bait move more and gets more bites. Watch the jump to see where the hook is: if you can't see it, pull easier, because the line is rubbing.", None, {"leader": "60 lb to start"}, OK, "",
     ["see_ya_dude_yt_5_0_circle_uni_knot_4_ft_50_60_lb_fluoro"], [], None),
    (RM, "tarpon_go_smaller", "tarpon", "4:13", TA, KEYS, [], "technique", "Tarpon refusing? Try a smaller lure or fly",
     "When the big lure or fly stops working, go smaller. He goes dark early and late, bright under a bright sky.", None, None, NEW, "", [], [], None),
    (RM, "tarpon_8_ft_rod_40_braid", "tarpon", "2:22", TA, KEYS, [], "tackle", "Tarpon spinning outfit: 8 ft rod, 40 lb braid, 6500-8000 reel",
     "An 8-foot rod casts farther. He loads a 6500 to 8000 size reel with 40 lb braid and uses 40 to 60 lb leader.", None, {"rod": "8 ft spinning", "reel": "6500-8000 size", "main_line": "40 lb braid", "leader": "40-60 lb"}, OK, "",
     ["see_ya_dude_yt_8000_spinner_40_lb_braid_7_ft_mh", "tank_diaz_yt_40_lb_braid_casts_better_than_50"], [], None),

    # ---- sharks
    (RM, "shark_wind_against_tide", "shark", "2:56", SHARK, KEYS, [], "technique", "Flats sharks: drift with the wind against the tide",
     "Days with 15 to 20 mph of wind are his best. When the wind pushes the boat one way and the tide carries the scent the other, sharks follow the trail in. If wind and tide run together, stake out instead.", None, None, NEW, "", [], [], None),
    (RM, "shark_butterflied_barracuda", "shark", "1:26", SHARK, KEYS, [], "bait", "Shark chum: a butterflied barracuda hung off the bow",
     "Fillet both sides of a legal barracuda and leave the fillets on. Hang it from the bow cleat with its head out of the water so it swings like a chum bag. One lasts the day.", None, {"lure_or_bait": "Barracuda, butterflied"}, NEW, "", [], [], None),
    (RM, "shark_mono_above_the_wire", "shark", "2:25", SHARK, KEYS, [], "rig", "Sharks: 40-50 lb mono between the braid and the wire",
     "Circle hook, a piece of wire, then 40 or 50 lb line before the braid. Blacktips and spinners roll up when they jump and their skin cuts braid. Drag the bait as you drift so it looks hurt.", None,
     {"main_line": "30 lb braid", "leader": "Wire, then 40-50 lb mono", "hook": "Circle"}, NEW, "", [], [], None),

    # ---- cobia
    (DAVE, "cobia_heavy_jig_long_cast", "cobia", "4:33", CO, [], [], "technique", "Cobia on top: a heavy jig and a long cast from far back",
     "Most cobia jigs are 3 oz or more so you can throw them a long way. Stay as far back as you can and cast far: a boat that gets close spooks them.", None, {"lure_or_bait": "3 oz bucktail or eel jig"}, NEW, "", [], [], None),
    (DAVE, "cobia_carry_three_baits", "cobia", "4:10", CO, [], [], "bait", "Bring more than one cobia bait: mullet, eel and crab",
     "You never know what they will refuse, so he carries several live baits, such as mullet and eel, as well as jigs.", None, {"lure_or_bait": "Live mullet, eel or crab; jigs"}, OK, "", ["willy_le_cobia_baits", "glyn_austin_cobia_live_circle"], [], None),
    (DAVE, "cobia_leader_40_50", "cobia", "0:27", CO, [], [], "tackle", "Cobia: 30-50 lb braid with 40-50 lb fluorocarbon",
     "30 to 50 lb braid and at least 3 feet, better 4 to 6, of 40 to 50 lb fluorocarbon, tied with an FG knot. Extra leader lets you cut and retie.", None, {"main_line": "30-50 lb braid", "leader": "4-6 ft of 40-50 lb fluorocarbon"}, OK, "",
     ["chris_cameron_cobia_tackle_lead", "glyn_austin_cobia_gear"], [], None),
    (RM, "cobia_chug_it_back", "cobia", "5:20", CO, KEYS, [], "technique", "Cobia on top: throw a chugger past it and chug it back",
     "Cast a chugger or a popping cork past the fish and work it back noisily. He learned it from Ralph Delph in Key West.", None, {"lure_or_bait": "Chugger or popping cork"}, NEW, "", [], [], None),
    (RM, "cobia_grub_tail_down", "cobia", "2:46", CO, [], [], "rig", "Rig a curly-tail grub with the curl hanging down",
     "On a cobia jig, put the grub on with the curl pointing down, away from the hook point. It swims better and stays out of the way of the hook.", None, None, NEW, "", [], [], None),

    # ---- blackfin tuna
    (MIKE, "blackfin_live_pilchards_humps", "blackfin", "2:20", BF, KEYS, [], "technique", "Humps blackfin: hold up-current and throw live pilchards",
     "The surest way. Hold the boat just up-current of the hump, throw live pilchards, and drift one back on a hook among them.", None, {"leader": "30 lb fluorocarbon", "hook": "4/0-6/0 short-shank J", "lure_or_bait": "Live pilchard"}, OK, "",
     ["tim_lewis_blackfin_live_chum", "shannon_attales_blackfin_pilchard_chum"], [], None),
    (MIKE, "blackfin_bigger_ones_deeper", "blackfin", "7:34", BF, KEYS, [], "technique", "Bigger blackfin are deeper: jig 300 ft down",
     "The bigger fish are often under the small ones, about 300 feet down. A slim 150 to 200 gram jig gets there quickly. One or two hooks at the top are enough.", None, {"main_line": "30 lb braid", "leader": "25 ft of 40 lb fluorocarbon", "lure_or_bait": "150-200 g slim jig"}, OK,
     "A Keys captain also finds late-summer blackfin past 400 ft.", ["jamie_connell_blackfin_deep_squid"], [], None),
    (MIKE, "blackfin_two_small_lures_10_mph", "blackfin", "11:17", BF, KEYS, [], "technique", "Trolling the humps: two small fast lures, no more",
     "Two rods only, one from each corner, zigzagging around the hump at about 10 mph with fast-running lures the size of a pilchard on 80 lb leader. More lines get in everyone's way.", None, {"leader": "80 lb", "lure_or_bait": "Pilchard-size high-speed lure"}, NEW, "", [], [], None),
    (MIKE, "blackfin_beat_the_sharks", "blackfin", "3:58", BF, KEYS, [], "fight", "Heavy drag on the humps, or the sharks get the tuna",
     "Sharks wait at the humps. Use a rod and reel with enough drag to crank the fish straight up.", None, None, OK, "", ["fisher_family_adventures_yt_shark_chasing_tighten_drag_and_hurry"], [], None),

    # ---- trout
    (DAVE, "trout_big_ones_early_and_shallow", "trout", "0:28", TR, [], [], "timing", "Biggest trout: first thing in the morning, in inches of water",
     "The big ones push right up on the shoreline early to chase small bait, in as little as 6 to 8 inches of water. They spook easily, so be quiet and use the lightest lure you can throw far.", None, None, OK, "",
     ["tom_van_horn_big_trout_lowlight", "eggers_trout_topwater_dawn"], [], None),
    (DAVE, "trout_midday_potholes", "trout", "1:55", TR, [], [], "location", "Midday trout: potholes and the deeper edges of the grass",
     "In the heat of the day they drop off the flat into the potholes and small cuts beside the grass. Cover water with a gold spoon or a swimbait.", None, {"lure_or_bait": "Gold spoon or swimbait"}, OK, "Capt. William Toney also finds summer trout deeper.",
     ["william_toney_summer_trout_deeper", "eggers_trout_after_sunrise"], [], "flmnh_spotted_seatrout"),
    (DAVE, "trout_quiet_topwater_when_calm", "trout", "3:50", TR, [], [], "technique", "Flat calm? Use a quiet topwater, not a rattling one",
     "On slick calm mornings throw a walking plug without rattles.", None, None, NEW, "", [], [], None),
    (DAVE, "trout_bottom_in_current", "trout", "5:07", TR, [], [], "technique", "Trout in current: keep the bait near the bottom",
     "Where current runs through, trout hug the bottom and wait for shrimp to wash by. That is where most of the bites come.", None, None, NEW, "", [], [], None),
    (RM, "trout_cork_deep_flats", "trout", "5:42", TR, SW, [], "rig", "Deeper grass flats: popping cork with 4 or 5 ft of leader",
     "Over grass flats 5 to 10 feet deep, a popping cork with 4 or 5 feet of leader under it is deadly.", (5, 10), {"leader": "4-5 ft under a popping cork"}, OK, "", ["greg_stamper_trout_corks_cooling"], [], None),
]


def main():
    d = json.load(open(PATH, encoding="utf-8"))
    if any(s["id"] == "src_yt_SNeA6nAX19g" for s in d["sources"]):
        sys.exit("Already applied. Edit data/expert-tips.json instead.")
    reviews = json.load(open(os.path.join(ROOT, "data", "source-reviews.json"), encoding="utf-8"))["sources"]
    d["experts"] += EXPERTS
    for e in d["experts"]:
        if e["id"] == "rick_murphy":
            e.update(role="South Florida fishing guide and tournament angler; host of Florida Insider Fishing Report", known_for=["tarpon", "permit"], region_ids=["KEYS", "SE"])
            e["links"].append({"label": "channel", "url": "https://www.youtube.com/@CaptainRickMurphy"})
            e["identity_note"] = "Gave seminars at the 2021 Jacksonville Spring Boat Show. His own channel describes him as a South Florida fishing guide and tournament professional."
    for vid, title, pub, date, who, extra in VIDEOS.values():
        d["sources"].append({"id": f"src_yt_{vid}", "expert_ids": who, "type": "youtube", "title": title, "url": f"https://www.youtube.com/watch?v={vid}",
                             "publisher": pub, "date": date, "read": "full", "note": (READ + " " + extra).strip()})
    community = json.load(open(os.path.join(ROOT, "data", "community-tips.json"), encoding="utf-8"))["tips"]
    who_said = {t["id"]: t.get("expert_id") or t.get("poster_id") for t in d["tips"] + community}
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
