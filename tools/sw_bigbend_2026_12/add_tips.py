#!/usr/bin/env python3
"""Add tips from Gulf captains, Big Bend to Naples, to data/expert-tips.json (Samuel, Dec 29, 2026: bring every area up to what
Northeast Florida has, and "check every panhandle fish and every gulf fish").

Applied once on 2026-12-29. It refuses to run again: edit data/expert-tips.json from now on.
Every tip is in our own words, from a captain who fishes the water the tip is for. No size, bag or season limits, no private spots.
"read" says how a source was read: "full" = the captions or page word for word, "summary" = through a page summary.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = os.path.join(ROOT, "data", "expert-tips.json")
DAY = "2026-12-29"
YT = "https://www.youtube.com/watch?v="
FS = "https://floridasportsman.com/editorial/"
SF = "https://www.sportfishingmag.com/?p="
HEARD = "Captions read in full on YouTube, Dec 29, 2026. Tips are paraphrased; timestamps are to about a minute."
PAGE = "Read through a page summary, Dec 29, 2026."

# short name -> (id, title, url, publisher, date, who, type, read, note)
SOURCES = {
    "crys": ("swbb_sf_crystal_river", "Florida's Crystal River Offers a Saltwater Fishing Bonanza", SF + "45285", "Sport Fishing", "2014-02-08",
             ["clay_shidler", "zack_hoffman", "don_chancey", "gt_cox", "dan_clymer", "william_toney"], "article", "summary", PAGE + " The page spells Clay Shidler's name Shindler; Florida Sportsman spells it Shidler."),
    "snap": ("swbb_fs_snapper_species", "How to Target Whipper Snappers for Great Offshore Fishing", FS + "offshore-fishing-snapper-species/526885", "Florida Sportsman", "2025-06-25",
             ["dylan_hubbard", "clay_shidler"], "article", "summary", PAGE),
    "kbb": ("swbb_gf_kings_big_bend", "Kings of the Big Bend", "https://www.gameandfishmag.com/editorial/aa070904a/243903", "Game & Fish", "2010-09-30",
            ["brian_smith"], "article", "summary", PAGE),
    "cam": ("swbb_cam_steinhatchee", "Steinhatchee Fishing Report (April 2020)", "https://coastalanglermag.com/?p=165191", "Coastal Angler", "2020-04-04",
            ["brian_smith"], "article", "summary", PAGE),
    "hub": ("swbb_hub_species", "Hubbard's Marina Fishing Report 4-19-26", "https://hubbardsmarina.com/?p=21371", "Hubbard's Marina", "2026-04-19",
            ["dylan_hubbard"], "article", "summary", PAGE + " His own business site."),
    "marks": ("swbb_sf_st_marks", "Fishing Guide to Florida's Forgotten Coast", SF + "61960", "Sport Fishing", "2026-04-27",
              ["leif_lundquist"], "article", "summary", PAGE + " Only the St. Marks captain's parts are used here."),
    "drum": ("swbb_fs_black_drum", "Everything You Need to Know About Fishing for Black Drum", FS + "fishing-black-drum/470821", "Florida Sportsman", "2023-03-23", ["eli_rico"], "article", "summary", PAGE),
    "gag": ("swbb_fs_shallow_gag", "Bring Down the Thunder to Catch Shallow Gag Grouper", FS + "shallow-gag-grouper/511789", "Florida Sportsman", "2024-12-03",
            ["ed_walker", "brandon_branch"], "article", "summary", PAGE),
    "gras": ("swbb_vs_grassett", "Monthly Fishing Reports from Sarasota Area", "https://www.visitsarasota.com/article/monthly-fishing-reports-sarasota-area", "Visit Sarasota County", "2026-12-28",
             ["rick_grassett"], "article", "summary", PAGE + " His month-by-month table."),
    "steps": ("swbb_mm_steps", "Billfishing Along Florida's West Coast", "https://www.marlinmag.com/?p=41628", "Marlin", "2016-11-29",
              ["brian_turner"], "article", "summary", PAGE),
    "med": ("swbb_fs_medina", "Wreck Fishing (southwest offshore reports)", FS + "southwest-offshore-reports/397242", "Florida Sportsman", "2020",
            ["dan_medina"], "article", "summary", PAGE + " Reports from 2016 to 2020."),
    "mang": ("swbb_yt_mcclure", "How to Catch Big Mangrove Snapper", YT + "ro-lf-l2uqQ", "Hubbard's Marina", "2024-12-10", ["will_mcclure"], "youtube", "full", HEARD),
    "night": ("swbb_yt_night_snapper", "Master the 12 Hour Night Snapper Trip", YT + "9ryC8qR8qGs", "Hubbard's Marina", "2025-03-20", ["dylan_hubbard"], "youtube", "full",
              HEARD + " It also sells the trip. He talks with one of his captains, James."),
    "semi": ("swbb_yt_hub_seminar", "Near Shore & Offshore Fishing Seminar", YT + "XwSnV40HsgQ", "Hubbard's Marina", "2021-10-14", ["dylan_hubbard"], "youtube", "full", HEARD),
    "spring": ("swbb_yt_hub_spring", "Fishing Report 2-20-2026 | Spring Fishing Outlook with Capt. Dylan Hubbard", YT + "nliTGCAaln4", "Hubbard's Marina", "2026-02-28", ["dylan_hubbard"], "youtube", "full", HEARD),
    "hog": ("swbb_yt_hogfish", "How to Rig for Hogfish | Best Hogfish Rigs & Hog Ball Setup", YT + "gZR9aGyUtFw", "FishNCrazy Charters", "2025-09-05", ["dustin_fishncrazy"], "youtube", "full", HEARD),
    "branch": ("swbb_yt_branch", "Flats Class - Incredible Shallow Water Grouper Fishing", YT + "j86RF_EfbvY", "Flats Class", "2020-07-03", ["brandon_branch"], "youtube", "full", HEARD + " The show has tackle sponsors."),
    "napior": ("swbb_yt_napior", "Capt. Justin Napior Triple tail tips!!", YT + "cRuliWWiHyU", "Capt. Justin Napior", "2018-11-10", ["justin_napior"], "youtube", "full", HEARD),
    "allen": ("swbb_yt_allen", "Reel Animals S16:E13 \"Cedar Key\"", YT + "-M4O_dxpkeo", "Reel Animals", "2023-02-18", ["mike_anderson", "danny_allen"], "youtube", "full", HEARD + " The show has tackle sponsors."),
    "stein": ("swbb_yt_accursio", "Flats Class S19:E7 \"Backwater Reds: Steinhatchee Delivers Big\"", YT + "ToBJ7y-if8E", "Flats Class", "2025-06-03", ["ryan_accursio"], "youtube", "full", HEARD + " The show has tackle sponsors."),
    "keaton": ("swbb_yt_devault", "We Found Florida's MOST UNDERRATED Redfish Fishery!!", YT + "fBE00ZwOey8", "Reel Animals", "2026-05-27", ["mike_anderson", "greg_devault"], "youtube", "full", HEARD + " Filmed in October."),
    "seager": ("swbb_yt_seager", "Sportsman's Adventures: \"Sarasota Snappers & Groupers\" Season 14 | Episode 9", YT + "DmAkLSRvF6g", "Rick Murphy Fishing", "2016-02-27", ["chris_seager"], "youtube", "full", HEARD + " A June trip."),
    "shad": ("swbb_yt_shadley", "Fishing The Florida Middle Grounds For Mangroves, And Red Snapper (BONUS KINGFISH) With Capt. Blake!", YT + "fjlfbvrweCU", "Hang'em High Charters", "2024-08-19", ["blake_shadley"], "youtube", "full", HEARD),
    "sheep": ("swbb_yt_hogsquad_sheep", "You Have Been Lied To About Sheepshead Fishing!", YT + "cVUlq_DuSaA", "Hog Squad Fishing", "2026-02-27", ["hog_squad_fishing"], "youtube", "full", HEARD),
}

ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}


def person(eid, name, role, port, known, region, src, city, note="Named as a captain there by the source.", sure="high"):
    return {"id": eid, "name": name, "role": role, "home_port": port, "known_for": known, "region_ids": [region],
            "links": [{"label": "source", "url": SOURCES[src][2]}], "identity_confidence": sure, "identity_note": note, "city": city,
            "wins": [], "permission": ASK, "owner_review": None}


BB, SW = "BIGBEND", "SW"
CC, G = "charter captain", "inshore guide"
EXPERTS = [
    person("clay_shidler", "Capt. Clay Shidler", CC, "Crystal River, FL", ["king_mackerel", "lane_snapper", "yellowtail_snapper"], BB, "crys", "big_bend", "Named by Sport Fishing (2014) and Florida Sportsman (2025)."),
    person("zack_hoffman", "Capt. Zack Hoffman", CC, "Crystal River, FL", ["red_grouper"], BB, "crys", "big_bend"),
    person("don_chancey", "Capt. Don Chancey", G, "Crystal River, FL", ["spotted_seatrout", "cobia"], BB, "crys", "big_bend"),
    person("gt_cox", "Capt. Gary \"G.T.\" Cox", G, "Crystal River, FL", ["red_drum"], BB, "crys", "big_bend"),
    person("dan_clymer", "Capt. Dan Clymer", G, "Homosassa / Crystal River, FL", ["tarpon"], BB, "crys", "big_bend"),
    person("brian_smith", "Capt. Brian Smith", CC, "Steinhatchee, FL", ["king_mackerel"], BB, "kbb", "big_bend", "Big Bend Charters. Named by Game & Fish (2010) and writes for Coastal Angler (2020)."),
    person("leif_lundquist", "Leif Lundquist", G, "St. Marks, FL", ["southern_flounder", "red_drum"], BB, "marks", "big_bend", "Viking Coastal Charters, named by Sport Fishing."),
    person("eli_rico", "Capt. Eli Rico", G, "Tampa, FL", ["black_drum"], SW, "drum", "tampa_bay"),
    person("ed_walker", "Capt. Ed Walker", CC, "Tarpon Springs, FL", ["gag"], SW, "gag", "tampa_bay"),
    person("brandon_branch", "Capt. Brandon Branch", CC, "Crystal River, FL", ["gag"], BB, "branch", "big_bend", "Named by Flats Class (2020) and Florida Sportsman (2024)."),
    person("rick_grassett", "Capt. Rick Grassett", G, "Sarasota, FL", ["little_tunny", "tripletail", "spotted_seatrout"], SW, "gras", "tampa_bay"),
    person("brian_turner", "Capt. Brian Turner", "offshore captain", "Tampa Bay area, FL", ["swordfish"], SW, "steps", "tampa_bay", sure="medium"),
    person("dan_medina", "Capt. Dan Medina", CC, "Fort Myers, FL", ["lane_snapper", "red_grouper"], SW, "med", "naples_fort_myers", "Writes the southwest offshore report for Florida Sportsman."),
    person("will_mcclure", "Capt. Will McClure", "party boat captain", "Madeira Beach, FL", ["gray_snapper"], SW, "mang", "tampa_bay", "Named in Hubbard's Marina's own video."),
    person("dustin_fishncrazy", "Capt. Dustin (FishNCrazy Charters)", CC, "Tampa, FL", ["hogfish"], SW, "hog", "tampa_bay", "First name only in the video; last name not found.", "medium"),
    person("justin_napior", "Capt. Justin Napior", G, "Naples, FL", ["tripletail", "common_snook"], SW, "napior", "naples_fort_myers", "Coastal Angler (Feb 2020) names him as owner of Backcountry Culture Fishing in Naples."),
    person("danny_allen", "Capt. Danny Allen", G, "Cedar Key, FL", ["common_snook", "red_drum", "tripletail"], BB, "allen", "big_bend"),
    person("ryan_accursio", "Capt. Ryan Accursio", G, "Steinhatchee, FL", ["red_drum"], BB, "stein", "big_bend"),
    person("chris_seager", "Capt. Chris Seager", CC, "Longboat Key, FL", ["red_snapper", "scamp"], SW, "seager", "tampa_bay", "Tight Lines Charters."),
    person("blake_shadley", "Capt. Blake Shadley", CC, "Crystal River, FL", ["gray_snapper", "yellowtail_snapper"], BB, "shad", "big_bend"),
]

OK, NEW = "agrees", "new_info"
CIRCLE = "Regulation: Gulf reef fish with natural bait need non-stainless circle hooks (FWC gear rules), so use circles whatever hook the tip names."
OLD = "The article is from 2010, so treat the pattern as sound and the details as dated."
KG, TT, MS, GG, LS, YT_, VS, RD = ["king_mackerel"], ["tripletail"], ["gray_snapper"], ["gag"], ["lane_snapper"], ["yellowtail_snapper"], ["vermilion_snapper"], ["red_drum"]
H = "dylan_hubbard"
# who, slug, source, time, species, regions, months, category, summary, claim, depth, gear, status, note, supported_by, contradicted_by
T = [
    # ---- king and Spanish mackerel
    ("clay_shidler", "kings_spring_fall_30_60_mi", "crys", None, KG, [BB], [4, 5, 10], "timing", "Kings off Crystal River: mid April to May, and October",
     "Off Crystal River, kings are best from mid April through May and again in October, when the water is 68-69\u00b0F, on ledges and wrecks 30 to 60 miles out.", None, None, OK, "The app has the same two runs.", [], []),
    ("clay_shidler", "kings_two_plugs_6_7_mph", "crys", None, KG, [BB], [4, 5, 10], "technique", "Troll two plugs at 6-7 mph, one shallow and one deep",
     "To find kings off the Big Bend, troll two big lipped plugs at 6 to 7 mph over ledges and wrecks: one that runs shallow and one that runs deep.", None, {"lure_or_bait": "One floating plug, one deep diver"}, NEW, "", [], []),
    ("clay_shidler", "kings_drift_herring", "crys", None, KG, [BB], [4, 5, 10], "bait", "Chum cut herring every minute, and drift a whole one back",
     "Anchored over a ledge, drop a piece of cut herring every minute and drift a whole one back in it, on 8 in of number 5 to 6 wire.", None,
     {"leader": "30 lb mono, 8 in of #5-6 wire", "hook": "5/0 or a treble", "lure_or_bait": "Whole threadfin or herring"}, OK, "", ["kevin_lanier_kings_flatline_wire", "kyle_kosiba_kings_chum_heavy", "brian_smith_swbb_kings_anchor_chum_freeline"], []),
    ("brian_smith", "kings_middle_grounds_summer", "kbb", None, KG, [BB], [6, 7, 8], "location", "Summer kings off Steinhatchee: the Middle Grounds",
     "In the heat of summer, kings off Steinhatchee are far out at the Middle Grounds, about 80 miles southwest. They stay there all year.", None, None, OK, OLD, ["blake_shadley_swbb_middle_grounds_mix"], []),
    ("brian_smith", "kings_anchor_chum_freeline", "kbb", None, KG, [BB], [], "technique", "Anchor, hang a chum block, and freeline a bait on wire",
     "For kings, anchor on structure, hang a chum block and let a bait drift back in it with no weight, or under a cork. The article shows 3 to 5 ft of number 5 wire and a number 2 treble.", None,
     {"leader": "3-5 ft of #5 wire", "hook": "#2 treble", "weight": "None"}, OK, OLD, ["kevin_lanier_kings_flatline_wire", "kyle_kosiba_kings_chum_heavy", "clay_shidler_swbb_kings_drift_herring"], []),
    ("brian_smith", "macks_april_bait_pods", "cam", None, ["spanish_mackerel", "king_mackerel"], [BB], [4], "location", "April mackerel follow the bait pods",
     "In April off the Big Bend, Spanish and king mackerel follow pods of bait. Find the bait first. Start with 30 lb mono, and add a foot of light wire only if you get cut off.", None,
     {"leader": "30 lb mono, plus 1 ft of #1-2 wire if cut off"}, OK, "Dock interviews show Spanish mackerel best in April here too.", ["randy_keys_yt_tb_kings_find_mackerel"], []),
    (H, "kings_trap_lines_fall", "semi", None, KG + ["spanish_mackerel"], [SW], [10, 11, 12], "location", "From mid October, troll the stone crab trap lines",
     "Stone crab traps go in from mid October, and they mark hard bottom and draw fish like chum. Troll along the lines of buoys for kings and Spanish mackerel.", None, None, OK, "", ["ray_markham_slow_troll_live"], []),
    (H, "kings_72_78", "semi", None, KG, [SW], [3, 4, 10, 11], "timing", "Gulf kings run when the water is 72-78\u00b0F",
     "Off Tampa Bay the king run comes when the water is 72 to 78\u00b0F, and is best at 73 to 76.", None, None, OK, "In line with the app's king mackerel temperatures.", [], []),
    # ---- tripletail
    ("justin_napior", "tripletail_beach_buoys_idle", "napior", "7:02", TT, [SW], [10, 11, 12], "location", "Idle along the crab trap buoys just off the beach",
     "In November he idles along crab trap buoys from a quarter mile to a mile off the southwest beaches, looking for tripletail beside each float. Small boats can do it on a calm day.", None, None, OK, "NOAA dock interviews: best October to December in the open Gulf here.", ["ray_markham_tripletail_crab_traps", "dylan_hubbard_swbb_tripletail_pass_circle_back"], []),
    ("justin_napior", "tripletail_shrimp_cast_long", "napior", "6:01", TT, [SW], [], "technique", "Shut off, get upwind, and start with long casts",
     "See a tripletail? Shut the motor off, get upwind and drift back. Start with long casts, then work closer. Use a live shrimp with no weight on a 1/0 or 2/0 circle hook.", None,
     {"main_line": "15 lb", "leader": "20-40 lb", "hook": "1/0-2/0 circle", "lure_or_bait": "Free-lined live shrimp"}, OK, "", ["travis_tanner_tripletail_tackle", "dave_ferrell_yt_tripletail_put_it_in_its_face"], []),
    (H, "tripletail_pass_circle_back", "semi", None, TT, [SW], [10, 11, 12], "boat_handling", "Pass the buoy, circle back, and coast up",
     "When you see a tripletail on a trap buoy, don't stop. Go past, circle back and coast up to it. Cast beyond the buoy and bring a shrimp to the fish under a popping cork with 18 to 24 in of leader.", None, {"leader": "18-24 in under a popping cork"}, OK, "", ["ray_markham_tripletail_crab_traps", "justin_napior_swbb_tripletail_beach_buoys_idle"], []),
    ("danny_allen", "tripletail_marker_shrimp", "allen", None, TT, [BB], [], "bait", "Tripletail on a channel marker: a small plastic shrimp",
     "Near Cedar Key they took tripletail beside a channel marker on a small brown plastic shrimp with 40 lb leader. Check every marker you pass.", None, {"leader": "40 lb", "lure_or_bait": "Small plastic shrimp"}, OK, "", ["randall_shaw_yt_switch_to_markers_for_tripletail"], []),
    # ---- cobia
    ("don_chancey", "cobia_anchor_upcurrent_chum", "crys", None, ["cobia"], [BB], [4, 5, 6, 7, 8, 9], "technique", "Anchor 50-75 ft up-current of the reef, chum, and freeline a pinfish",
     "For cobia off Crystal River, anchor 50 to 75 ft up-current of a reef, chum, and let a live pinfish swim with no weight.", (3, 100), {"main_line": "40-50 lb braid", "leader": "3-4 ft of 80 lb", "weight": "None", "lure_or_bait": "Live pinfish"}, OK, "", ["chris_cameron_cobia_tackle_lead"], []),
    # ---- grouper
    ("brandon_branch", "gag_swimbaits_7_10_ft", "branch", "17:00", GG, [BB], [10, 11, 12], "depth", "Gag in 7-10 ft: reel a big swimbait over the rocks",
     "Off Crystal River, gag hold on small rock piles in 6 to 20 ft, most of them in 7 to 10. Cast a 6 to 10 in swimbait past the rock and swim it over the top. Bigger baits keep small fish off.", (6, 20), {"rod": "8 ft heavy, 15-30 lb", "lure_or_bait": "6-10 in swimbait on a 10/0, 1 oz head"}, OK, "", ["dave_ferrell_yt_grouper_shallow_gulf_winter", "william_toney_gag_shallow_september", "ed_walker_swbb_gag_chum_pinfish"], []),
    ("brandon_branch", "gag_move_after_30_casts", "branch", "12:05", GG, [BB], [10, 11, 12], "technique", "No bite in 30-40 casts? Go to the next rock",
     "On shallow gag rocks, 30 to 40 casts with no bite means move. When one fish strikes, keep casting: the rest fire up, and they quit when you stop.", None, None, NEW, "", [], []),
    ("brandon_branch", "gag_oct_dec_best", "branch", "7:00", GG, [BB], [10, 11, 12], "timing", "Shallow gag are best from October to December",
     "He rates October through December the best time for big gag on the shallow rocks off Crystal River.", None, None, OK, "NOAA dock interviews: November and December were the two best months in the open water here.", ["ed_walker_swbb_gag_chum_pinfish", "clay_shidler_swbb_gag_fall_troll"], []),
    ("ed_walker", "gag_chum_pinfish", "gag", None, GG, [SW, BB], [10, 11, 12, 1, 2], "technique", "Fall and winter gag in 8-30 ft: toss out pinfish, then a live one on a hook",
     "From Tarpon Springs to Chassahowitzka in fall and winter, gag are on limestone in 8 to 30 ft, about 15 on average. Stay off the rock. Toss out loose pinfish to bring them up, then cast one on a 9/0 circle hook.", (8, 30), {"hook": "9/0 circle", "lure_or_bait": "Live pinfish or pigfish"}, OK, "", ["dave_ferrell_yt_grouper_shallow_gulf_winter", "brandon_branch_swbb_gag_swimbaits_7_10_ft"], []),
    ("clay_shidler", "gag_fall_troll", "crys", None, GG, [BB], [10, 11], "technique", "Late October and November: troll deep plugs for gag",
     "From late October through November off Crystal River, troll deep-diving plugs over the rocks for gag.", None, {"lure_or_bait": "Deep-diving plug"}, OK, "", ["groupermvp_yt_troll_deep_plugs_5_6_mph_in_50_60_ft", "brandon_branch_swbb_gag_oct_dec_best"], []),
    ("zack_hoffman", "red_grouper_50_60_bucktail", "crys", None, ["red_grouper"], [BB], [], "depth", "Crystal River red grouper: 50-60 ft limestone, a bucktail and a big plastic",
     "He and Capt. Shidler ran about 34 miles from Crystal River to limestone in 50 to 60 ft for red grouper, and dropped a 3 oz bucktail with a 5.5 in plastic on it.", (50, 60), {"main_line": "50 lb braid", "leader": "4 ft of 60 lb fluorocarbon", "weight": "3 oz bucktail"}, OK, "", [], []),
    ("dan_medina", "red_grouper_95_110", "med", None, ["red_grouper"], [SW], [], "depth", "Red grouper off Fort Myers: from 95-110 ft",
     "Out of Fort Myers, his reports have red grouper starting at 95 to 110 ft.", (95, 110), None, OK, "Reports from 2016 to 2020.", [], []),
    ("chris_seager", "snapper_wind_first_ten_seconds", "seager", None, ["red_snapper", "scamp", "gag"], [SW], [6, 7], "fight", "160-200 ft: wind hard for the first 10 seconds",
     "Forty to 60 miles west of Sarasota, in 160 to 200 ft, he drops a sardine hooked through the nose on a small circle hook with 10 oz. On the bite, wind hard for the first 10 seconds to get the fish off the bottom.", (160, 200), {"leader": "50 lb mono", "hook": "Small circle", "weight": "10 oz", "lure_or_bait": "Sardine, through the nose"}, OK, CIRCLE, [], []),
    # ---- snappers
    (H, "lanes_60_ft_small_bait", "hub", None, LS, [SW], [], "bait", "Lane snapper: past 60 ft, small baits",
     "Off Tampa Bay, lane snapper start at about 60 ft. Use a live shrimp or a small piece of cut threadfin.", None, {"lure_or_bait": "Live shrimp or cut threadfin"}, OK, CIRCLE, ["dan_medina_swbb_lanes_60_65"], []),
    (H, "lanes_big_120_200", "snap", None, LS, [SW], [], "depth", "Bigger lane snapper in 120-200 ft",
     "For the biggest lane snapper off Tampa Bay, fish 120 to 200 ft with a small chunk of threadfin or a live shrimp.", (120, 200), {"lure_or_bait": "Small threadfin chunk or live shrimp"}, OK, CIRCLE, [], []),
    ("dan_medina", "lanes_60_65", "med", None, LS, [SW], [], "depth", "Fort Myers lane snapper and porgies: 60-65 ft",
     "Out of Fort Myers, his lane snapper and porgies came from about 60 to 65 ft, with vermilion mixed in from about 80 to 100.", (60, 100), None, OK, "", ["dylan_hubbard_swbb_lanes_60_ft_small_bait"], []),
    ("clay_shidler", "lanes_knocker_2oz", "snap", None, LS, [BB], [], "rig", "Crystal River lanes: a 2 oz knocker rig on light braid",
     "For lane snapper off Crystal River, use a knocker rig, a 2 oz egg sinker sliding right down to the hook, on 15 lb braid.", None, {"main_line": "15 lb braid", "weight": "2 oz egg"}, OK, CIRCLE, [], []),
    ("clay_shidler", "vermilion_before_daylight", "snap", None, VS, [BB], [], "timing", "Vermilion: the hour before daylight, two small hooks",
     "Off Crystal River, the biggest vermilion snapper bite in the hour before daylight. Use a chicken rig, two small hooks above the sinker.", None, {"other": "Chicken rig, two hooks"}, OK, "Commercial hook lines did best at night too (already on the card). " + CIRCLE, [], []),
    (H, "vermilion_100_ft", "hub", None, VS, [SW], [], "depth", "Vermilion snapper from about 100 ft",
     "Off Tampa Bay, vermilion snapper start at about 100 ft. Use small pieces of squid or threadfin.", None, {"lure_or_bait": "Cut squid or threadfin"}, OK, CIRCLE, ["dan_medina_swbb_lanes_60_65"], []),
    (H, "yellowtail_60_70_ft", "snap", None, YT_, [SW], [], "depth", "Yellowtail off Tampa Bay, as shallow as 60-70 ft",
     "His boats now often catch yellowtail snapper off Tampa Bay in as little as 60 or 70 ft, as well as farther out.", None, None, OK, "New for this coast in the app: dock interviews back it (651 trips).", ["garrett_drogue_winter_offshore_mix"], []),
    ("clay_shidler", "yellowtail_middle_grounds", "snap", None, YT_, [BB], [6, 7, 8], "location", "Yellowtail at the Middle Grounds, 80-100 ft, in summer",
     "Yellowtail snapper live on the Middle Grounds, in 80 to 100 ft, and summer is best. Let a shrimp sink free on a light jig head. He skips the chum because of sharks.", (80, 100), {"weight": "Light jig head", "lure_or_bait": "Shrimp"}, OK, CIRCLE, ["blake_shadley_swbb_middle_grounds_mix"], []),
    ("blake_shadley", "middle_grounds_mix", "shad", None, ["gray_snapper", "yellowtail_snapper", "vermilion_snapper", "red_porgy"], [BB], [6, 7, 8], "location", "Middle Grounds in summer: mangroves, yellowtail, vermilion",
     "A summer overnight run of 106 miles from Crystal River to the Middle Grounds brought mangrove snapper, yellowtail, vermilion, porgies and a king of about 30 lb.", None, None, OK, "", ["clay_shidler_swbb_yellowtail_middle_grounds", "brian_smith_swbb_kings_middle_grounds_summer"], []),
    ("will_mcclure", "mangrove_live_pinfish_tail", "mang", "7:00", MS, [SW], [], "bait", "Big mangrove snapper: one hook and a small live pinfish",
     "For big mangrove snapper, use a 3 to 5 in live pinfish on a single hook and 3.5 to 4 ft of leader. In under about 150 ft with little current, hook it near the tail so it swims down. In deep water or current, hook it through the chin and nose.", None, {"leader": "3.5-4 ft", "hook": "One, no double snell", "lure_or_bait": "3-5 in live pinfish"}, OK, CIRCLE, [], []),
    (H, "mangrove_night_95_120", "night", "7:00", MS, [SW], [3, 4, 5, 6, 7, 8, 9], "depth", "Night mangroves: 95-120 ft, light leader, threadfin chunks",
     "Their night trips fish 95 to 120 ft, 25 to 35 miles out. Use 30 lb leader, 40 at most, and two 4/0 hooks in a chunk of threadfin with the head, tail and belly cut off. Trimming the belly lets the scent out.", (95, 120), {"leader": "30-40 lb fluorocarbon", "hook": "4/0, two snelled", "lure_or_bait": "Trimmed threadfin chunk"}, OK, CIRCLE, ["greg_stamper_mangrove_night_chum", "alex_applefield_yt_cut_threadfin_herring_with_tail_removed"], []),
    # ---- hogfish
    ("dustin_fishncrazy", "hogfish_sand_off_ledge", "hog", "8:00", ["hogfish"], [SW], [], "location", "Hogfish: fish the sand beside the ledge, not the ledge",
     "Off Tampa, put the bait on the sand just off the ledge, on the top or bottom side, in 30 to 80 ft. The bite is a soft tap.", (30, 80), None, OK, "", ["william_toney_hogfish_18_25"], []),
    ("dustin_fishncrazy", "hogfish_knocker_beads_shrimp", "hog", "4:00", ["hogfish"], [SW], [], "rig", "Hogfish rig: 2 oz knocker with beads, and a shrimp",
     "A 2 oz egg sinker and three beads sliding down to a 2/0 or 3/0 circle hook, on about 3 ft of 30 lb fluorocarbon. Frozen shrimp works as well as live.", None, {"leader": "3 ft of 30 lb fluorocarbon", "hook": "2/0-3/0 circle", "weight": "2 oz egg", "lure_or_bait": "Shrimp, live or frozen", "other": "3 beads"}, OK, "", ["ray_markham_hogfish_mangroves_deep", "td_lanierspots_sarasota_hog_ball"], []),
    (H, "hogfish_until_late_april", "spring", None, ["hogfish"], [SW], [11, 12, 1, 2, 3, 4], "timing", "Hogfish are bunched up in the cool months, to late April",
     "Off Tampa Bay, hogfish are bunched together through the cool months until about late April, then spread out. After a front, try small 1 to 2 ft ledges in 30 to 90 ft.", (30, 90), None, OK, "NOAA dock interviews: November to February were the best months in the open Gulf here.", ["garrett_drogue_winter_offshore_mix"], []),
    # ---- amberjack, triggerfish
    ("dan_medina", "aj_wrecks_live_runners", "med", None, ["greater_amberjack"], [SW], [], "bait", "Fort Myers amberjack: wrecks from 90 ft, live runners",
     "Off Fort Myers, his amberjack came from wrecks in about 90 ft and deeper. Send down a live blue runner or a big tomtate.", None, {"lure_or_bait": "Live blue runner or tomtate"}, OK, CIRCLE, ["mark_hotza_aj_live_hardtails", "jimbo_thomas_yt_aj_big_live_bait"], []),
    (H, "trigger_small_hook_chewy", "hub", None, ["gray_triggerfish"], [SW], [], "bait", "Triggerfish: small hook, chewy bait",
     "For triggerfish off Tampa Bay, drop to a smaller hook and use a chewy strip of bait they can't steal.", None, {"hook": "Small circle", "lure_or_bait": "Chewy cut strip, such as squid"}, OK, CIRCLE, [], []),
    # ---- inshore
    ("don_chancey", "trout_big_feb_apr", "crys", None, ["spotted_seatrout"], [BB], [2, 3, 4], "depth", "Big trout from February to April in 2-6 ft",
     "Around Crystal River the bigger trout come from February to April in 2 to 6 ft. Fish a 1/4 oz jig 2.5 ft under a cork on 20 lb leader.", (2, 6), {"leader": "2.5 ft of 20 lb", "weight": "1/4 oz jig head", "other": "Cork"}, OK, "", ["william_toney_trout_popping_cork"], []),
    ("gt_cox", "reds_september_schools", "crys", None, RD, [BB], [9], "timing", "September redfish schools: weedless gold spoons",
     "September is best for redfish around Crystal River, in schools of 150 to 200. Keep moving along the shore and throw a weedless gold spoon.", None, {"lure_or_bait": "Weedless gold spoon"}, OK, "", ["ray_markham_dull_weedless_spoon"], []),
    ("leif_lundquist", "reds_creeks_points_mullet", "marks", None, RD, [BB], [], "location", "St. Marks reds: small creeks and points, with a chunk of mullet",
     "Around St. Marks, look for redfish where a small creek runs into deeper water, or at a point. If lures aren't working, use a chunk of mullet.", None, {"lure_or_bait": "Cut mullet"}, OK, "", [], []),
    ("leif_lundquist", "flounder_creek_mouth_minnow", "marks", None, ["southern_flounder"], [BB], [], "bait", "Flounder: a live bull minnow on the bottom at creek mouths",
     "Around St. Marks, fish a live bull minnow or mud minnow on the bottom at creek mouths, on a high tide or as it turns. Bait comes out with the water.", None, {"lure_or_bait": "Live bull or mud minnow"}, OK, "", ["cockerham_flounder_falling_tide", "gabrielle_barnes_flounder_carolina_rig"], []),
    ("greg_devault", "reds_off_edge_rock_piles", "keaton", None, RD, [BB], [10], "location", "Keaton Beach reds: rock piles out from the marsh edge",
     "Redfish off Keaton Beach often hold away from the marsh, over rock piles and hard bottom that keep bait. Miss a topwater strike? Cast a jig to the same place within about five seconds.", None, None, NEW, "", [], []),
    ("ryan_accursio", "reds_crab_potholes_rising", "stein", None, RD, [BB], [5, 6], "bait", "Steinhatchee reds: a soft crab low over the grass on rising water",
     "On rising water at Steinhatchee, a soft plastic crab on a 1/4 oz jig, worked low over grass beside sandy potholes, beat plugs. Topwater drew the biggest reds.", None, {"weight": "1/4 oz jig head", "lure_or_bait": "Soft plastic crab"}, OK, "", ["ray_markham_dull_weedless_spoon"], []),
    ("dan_clymer", "tarpon_lead_the_school", "crys", None, ["tarpon"], [BB], [5, 6], "technique", "May and June tarpon: lead the school, aim for the third fish",
     "Homosassa tarpon run in May and June. Cast several feet ahead of a string of fish and aim for the third or fourth, so you don't spook the leaders. Shallower than about 6 ft, pole instead of using the trolling motor.", None, {"main_line": "30 lb braid", "leader": "6 ft of 80 lb", "hook": "7/0", "lure_or_bait": "10 in soft plastic"}, OK, "", ["greg_devault_big_bend_seasons", "rick_murphy_yt_tarpon_8_ft_rod_40_braid"], []),
    ("eli_rico", "black_drum_bay_bridges", "drum", None, ["black_drum"], [SW], [5, 6, 7], "location", "Tampa Bay black drum: big bridges, May to July",
     "Big black drum are at the Gandy and Howard Frankland bridges from May to July, best in June. Work the down-current side and the shadow line with a dark 3 to 4 in shad tail.", None, {"weight": "1/4-3/8 oz jig head", "lure_or_bait": "Dark 3-4 in shad tail"}, OK, "The app rates other months as good or better: dock interviews here run highest in winter.", [], []),
    ("hog_squad_fishing", "sheepshead_free_fiddler", "sheep", None, ["sheepshead"], [SW], [1, 2, 3], "technique", "Winter sheepshead: a fiddler crab with no weight between pilings",
     "In 58\u00b0F water in Tampa Bay they let a fiddler crab sink with no weight between dock pilings with oysters on them, and watched the line for a jump.", None, {"main_line": "20 lb braid", "leader": "20-25 lb", "hook": "#1 J hook", "weight": "None", "lure_or_bait": "Fiddler crab"}, OK, "", ["bump_fiddler_flip", "dave_sipler_yt_sheepshead_big_fiddlers_big_fish"], []),
    ("danny_allen", "snook_trough_15_20", "allen", "12:00", ["common_snook"], [BB], [], "depth", "Cedar Key snook in a 15-20 ft trough: a 1 oz jig on the bottom",
     "Near Cedar Key big snook school in a trough 15 to 20 ft deep. Find them with side scan and keep the boat off them, then bounce a 1 oz jig with a 5 in plastic through the school.", (15, 20), {"leader": "40 lb", "weight": "1 oz jig head", "lure_or_bait": "5 in soft jerkbait"}, NEW, "A new northern fishery: he says mild winters let them stay.", [], []),
    # ---- little tunny, deep water
    ("rick_grassett", "bonito_mar_jun_oct_dec", "gras", None, ["little_tunny"], [SW], [3, 4, 5, 6, 10, 12], "timing", "Sarasota bonito (false albacore): March to June, October and December",
     "Off the Sarasota beaches, look for false albacore from March to June, in October and in December.", None, None, OK, "NOAA dock interviews have them in every month, best August to December.", [], []),
    ("rick_grassett", "tripletail_sarasota_months", "gras", None, TT, [SW], [3, 4, 5, 6, 10, 12], "timing", "Sarasota tripletail: March to June, October and December",
     "Off Sarasota, he lists tripletail from March to June, in October and in December.", None, None, OK, "NOAA dock interviews agree on fall and early winter; spring was slow there.", ["ray_markham_tripletail_crab_traps"], []),
    ("brian_turner", "steps_swords_1200_3000", "steps", None, ["swordfish"], [SW], [], "depth", "Swordfish at the Steps: 1,200-3,000 ft",
     "For swordfish at the Steps, about 120 miles southwest of Tampa Bay, he fishes over bottom 1,200 to 3,000 ft deep.", (1200, 3000), None, OK, "The writer's words about how he fishes, not a quote. NOAA longline sets had swordfish over 900-1,800 ft too.", [], []),
]
REPORTED = {"brian_turner"}


def main():
    d = json.load(open(PATH, encoding="utf-8"))
    if any(s["id"] == SOURCES["crys"][0] for s in d["sources"]):
        sys.exit("Already applied. Edit data/expert-tips.json instead.")
    d["experts"] += EXPERTS
    for sid, title, url, pub, date, who, kind, read, note in SOURCES.values():
        d["sources"].append({"id": sid, "expert_ids": who, "type": kind, "title": title, "url": url, "publisher": pub, "date": date, "read": read, "note": note})
    community = json.load(open(os.path.join(ROOT, "data", "community-tips.json"), encoding="utf-8"))["tips"]
    who_said = {t["id"]: t.get("expert_id") or t.get("poster_id") for t in d["tips"] + community} | {f"{t[0]}_swbb_{t[1]}": t[0] for t in T}
    names = {e["id"] for e in d["experts"]}
    blank = dict.fromkeys(("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other"))
    for who, slug, src, ts, species, regions, months, cat, summary, claim, depth, gear, status, note, sup, con in T:
        if who not in names:
            sys.exit(f"{slug}: no person {who}")
        for i in sup + con:
            if who_said.get(i) in (None, who):
                sys.exit(f"{slug}: {i} is unknown or the same person")
        d["tips"].append({
            "id": f"{who}_swbb_{slug}", "expert_id": who, "source_ids": [SOURCES[src][0]], "species": species,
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
