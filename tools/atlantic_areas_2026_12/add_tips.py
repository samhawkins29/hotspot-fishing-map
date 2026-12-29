#!/usr/bin/env python3
"""Add Southeast and Space Coast captain tips to data/expert-tips.json (Samuel, Dec 29, 2026: get "the same information we've got for our
Northeast Florida area in all other areas of Florida").

Safe to run again: it first takes out everything it added before (ids that start with atl_ or hold _atl_). So after a merge, take main's copy
of the data file and run this, then add_lines.py. Tips are in our own words. Each source was opened and the sentence behind each tip found
through a page reader on Dec 29, 2026. No size, bag or season limits, no private spots.
Miami and Biscayne Bay tips carry both SE and KEYS, because the app's map puts that water in its Keys area.
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DAY = "2026-12-29"
FS, SW, SF = "https://www.floridasportsman.com/editorial/", "https://www.saltwatersportsman.com/", "https://www.sportfishingmag.com/"
READ = "Read through a page reader, Dec 29, 2026; the sentences used were found on the page. "
FSN, SWN, SFN = "Florida Sportsman", "Salt Water Sportsman", "Sport Fishing"

# id -> (title, url, publisher, date, who, note)
SOURCES = {
    "atl_fs_lagoon": ("Fishing Mosquito Lagoon", FS + "fishing-mosquito-lagoon-shallows/396726", FSN, "2012-08-12", ["nathaniel_lemmon"], "By Larry Kinder. Some of the advice is the writer's telling of what Lemmon does."),
    "atl_fs_bigtrout": ("Fishing for Big Seatrout", FS + "fishing-for-big-seatrout/398289", FSN, "2013", ["scott_tripp", "ed_zyak"], "By Chris Christian. Zyak's depth and lures are in the writer's words."),
    "atl_sws_reds": ("Rip-Roaring Reds", SW + "species/fish-species/rip-roaring-reds/", SWN, "2007", ["andy_novak"], "By Steve Kantner. The months, depth and rig are the writer's telling of the trip."),
    "atl_sws_lagoon": ("Stalking Mosquito Lagoon Redfish", SW + "stalking-redfish-mosquito-lagoon/", SWN, "2015", ["mark_benson"], "By Dave Lear. He names a lure brand; left out here."),
    "atl_sws_bales": ("Winter fishing report quoting Capt. Michael Bales", SW + "?p=50061", SWN, None, ["michael_bales"], "By Nick Honachefsky. The page shows no headline or date."),
    "atl_sf_sebastian": ("Sebastian Inlet's Inshore Fishing Diversity", SF + "sebastian-inlet-inshore-fishing-variety/", SFN, "2017", ["glyn_austin", "mark_mackenzie"], "By Sam Hudson."),
    "atl_fs_drum": ("Everything You Need to Know About Fishing for Black Drum", FS + "fishing-black-drum/470821", FSN, "2023", ["jamie_glasner", "kade_knuutila"], "By Juan Levesque. Lures and places are in the writer's words."),
    "atl_gf_snook": ("Indian River Snook", "https://www.gameandfishmag.com/editorial/fishing_fl_0410_02/243820", "Game & Fish", "2010-09-30", ["eric_davis_irl"], "By John Kumiski."),
    "atl_fs_tarponbeach": ("Beach Fishing for Tarpon from the Boat", FS + "beach-fishing-for-tarpon/396427", FSN, "2011", ["nathaniel_lemmon"], "By Larry Kinder. The 75 F and cold-water lines are the writer's, not credited to Lemmon."),
    "atl_fs_ec2026": ("East Central Fishing Forecast", FS + "forecasts-east-central/402092", FSN, "2026-10-19", ["jon_lulay"], "Weekly reports; the page changes. Reports used: Sept 24-28 and Oct 15-19, 2026."),
    "atl_fs_se2026": ("Southeast Fishing Forecast", FS + "forecasts-southeast/402042", FSN, "2026-10-19", ["jonathan_earhart"], "Weekly reports; the page changes. Reports used: Jan 16, Feb 12-15, March 13-16, July 13-31, 2026."),
    "atl_fs_s2026": ("South Florida Fishing Forecast", FS + "south-florida-weekend-fishing-forecast/402035", FSN, "2026-11-22", ["alan_sherman"], "Weekly reports; the page changes. Reports used: May 1 to Aug 9 and Nov 6-22, 2026."),
    "atl_sws_pompano": ("Pompano Fishing Tips in Florida", SW + "pompano-fishing-tips-in-florida/", SWN, "2015", ["ed_zyak"], "By Dave Lear."),
    "atl_fs_nightbeat": ("Night Beat", FS + "night-beat/396061", FSN, "2010", ["dave_kostyo"], "By Jeff Weakley."),
    "atl_sf_nighttarpon": ("Miami Night Tarpon", SF + "miami-night-tarpon/", SFN, "2013-02-07", ["bob_lemay", "russell_kleppinger"], "By Mike Mazur. Kleppinger's tide and leader are in the writer's words."),
    "atl_sws_bonefish": ("Fishing for Bonefish in Biscayne Bay", SW + "story/howto/fishing-for-bonefish-in-biscayne-bay/", SWN, "2021", ["joe_gonzalez", "bob_branham"], "By George Poveromo."),
    "atl_sws_biscayne": ("The Resurgence of Biscayne Bay", SW + "howto/the-resurgence-of-biscayne-bay/", SWN, "2023", ["abie_raymond"], "By George Poveromo."),
    "atl_sf_patchmutton": ("How to Catch South Florida Mutton Snapper on Shallow Patch Reefs", SF + "story/howto/how-to-catch-south-florida-mutton-snapper-on-shallow-patch-reefs/", SFN, "2021-09-13", ["abie_raymond"], "By Steve Waters. In one place Raymond says 20 to 60 ft, in another the writer says he looks in 10 to 30 ft."),
    "atl_fs_muttonmoon": ("Mutton Moon Over Miami", FS + "features_mutton_miami/401582", FSN, "2012-07-25", ["dennis_forgione"], "The moon and months are the magazine's words, not Forgione's."),
    "atl_fs_bocatail": ("Fishing Pressure Light off Boca", FS + "features_yellowtail/396030", FSN, "2011-05-16", ["ed_kimmen"], "By Steve Plamann. Leader and hook are in the writer's words."),
    "atl_sws_cobia": ("How to Catch Cobia Off South Florida", SW + "techniques/how-catch-cobia-south-florida/", SWN, "2014", ["mike_holliday"], "Written by Mike Holliday."),
    "atl_fs_whipper": ("How to Target Whipper Snappers for Great Offshore Fishing", FS + "offshore-fishing-snapper-species/526885", FSN, "2025-06-25", ["joey_spoerle", "trent_shapiro"], "By Doug Olander."),
}
ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}
SPACE, STU, MIA, PONCE = "space_coast", "stuart_treasure_coast", "fort_lauderdale_miami", "daytona_ponce"
# id, name, role, home port, known for, region, source, city, note
P = [
    ("nathaniel_lemmon", "Capt. Nathaniel Lemmon", "inshore and beach guide", "Ponce Inlet and Mosquito Lagoon area, FL", ["red_drum", "tarpon"], "ECF", "atl_fs_lagoon", PONCE, ""),
    ("scott_tripp", "Capt. Scott Tripp", "inshore guide", "New Smyrna Beach, FL", ["spotted_seatrout", "red_drum"], "ECF", "atl_fs_bigtrout", PONCE, "The article ties him to New Smyrna Outfitters, a tackle shop."),
    ("ed_zyak", "Capt. Ed Zyak", "inshore guide", "Jensen Beach, FL", ["spotted_seatrout", "florida_pompano"], "SE", "atl_fs_bigtrout", STU, "Quoted by three magazines."),
    ("andy_novak", "Capt. Andy Novak", "captain", "Fishes Sebastian Inlet; home port not given", ["red_drum"], "ECF", "atl_sws_reds", SPACE, ""),
    ("mark_benson", "Capt. Mark Benson", "flats guide", "Fishes Mosquito Lagoon; home port not given", ["red_drum"], "ECF", "atl_sws_lagoon", SPACE, "Praises one lure brand by name."),
    ("michael_bales", "Capt. Michael Bales", "inshore guide", "New Smyrna Beach and Edgewater area, FL", ["red_drum"], "ECF", "atl_sws_bales", PONCE, ""),
    ("mark_mackenzie", "Capt. Mark MacKenzie", "captain", "Sebastian Inlet area, FL", ["common_snook", "red_drum"], "ECF", "atl_sf_sebastian", SPACE, ""),
    ("jamie_glasner", "Capt. Jamie Glasner", "inshore and nearshore guide", "Space Coast, FL", ["black_drum"], "ECF", "atl_fs_drum", SPACE, ""),
    ("kade_knuutila", "Capt. Kade Knuutila", "inshore guide", "Titusville area, FL", ["black_drum"], "ECF", "atl_fs_drum", SPACE, ""),
    ("eric_davis_irl", "Capt. Eric Davis (Indian River Lagoon)", "inshore guide", "Indian River Lagoon, FL", ["common_snook"], "ECF", "atl_gf_snook", SPACE,
     "May or may not be the Capt. Eric Davis of Stuart already in this library (eric_davis). Kept apart, and the two are never counted as two voices."),
    ("jon_lulay", "Capt. Jon Lulay", "inshore guide", "Titusville, FL", ["red_drum", "spotted_seatrout", "black_drum"], "ECF", "atl_fs_ec2026", SPACE, ""),
    ("jonathan_earhart", "Capt. Jonathan Earhart", "charter captain (Chaos Fishing Charters)", "Stuart, FL", ["florida_pompano", "spanish_mackerel", "cobia"], "SE", "atl_fs_se2026", STU, ""),
    ("alan_sherman", "Capt. Alan Sherman", "charter captain and weekly columnist", "Miami, FL", ["bonefish", "tarpon", "spotted_seatrout"], "SE", "atl_fs_s2026", MIA, ""),
    ("dave_kostyo", "Capt. Dave Kostyo", "tarpon charter captain", "Miami, FL", ["tarpon"], "SE", "atl_fs_nightbeat", MIA, "Quoted on tarpon by two magazines over 15 years."),
    ("bob_lemay", "Capt. Bob LeMay", "inshore guide", "Fishes Miami at night; home port not given", ["tarpon"], "SE", "atl_sf_nighttarpon", MIA, ""),
    ("russell_kleppinger", "Capt. Russell Kleppinger", "charter captain", "Fishes Miami at night; home port not given", ["tarpon"], "SE", "atl_sf_nighttarpon", MIA, ""),
    ("joe_gonzalez", "Capt. Joe Gonzalez", "flats guide", "Miami (Biscayne Bay), FL", ["bonefish"], "SE", "atl_sws_bonefish", MIA, ""),
    ("bob_branham", "Capt. Bob Branham", "flats guide", "Miami (Biscayne Bay), FL", ["bonefish"], "SE", "atl_sws_bonefish", MIA, ""),
    ("abie_raymond", "Capt. Abie Raymond", "charter captain", "Miami, FL", ["mutton_snapper", "spotted_seatrout", "common_snook"], "SE", "atl_sws_biscayne", MIA, ""),
    ("dennis_forgione", "Capt. Dennis Forgione", "charter captain", "Miami, FL", ["mutton_snapper"], "SE", "atl_fs_muttonmoon", MIA, ""),
    ("ed_kimmen", "Capt. Ed Kimmen", "captain", "Boca Raton area, FL", ["yellowtail_snapper"], "SE", "atl_fs_bocatail", "palm_beach", ""),
    ("joey_spoerle", "Capt. Joey Spoerle", "charter captain (Canaveral Kings Fishing)", "Port Canaveral, FL", ["lane_snapper"], "ECF", "atl_fs_whipper", SPACE, ""),
    ("trent_shapiro", "Capt. Trent Shapiro", "charter captain (Catch of the Day Charters)", "Stuart, FL", ["lane_snapper"], "SE", "atl_fs_whipper", STU, ""),
]
EC, SE, MI = ["ECF"], ["SE"], ["SE", "KEYS"]
NEW, OK, DIFF = "new_info", "agrees", "differs"
MOS, BIS = "Mosquito Lagoon", "Biscayne Bay, Miami"
RED, TRT, SNK, BLK, TAR, BON, POM = ["red_drum"], ["spotted_seatrout"], ["common_snook"], ["black_drum"], ["tarpon"], ["bonefish"], ["florida_pompano"]
FIT = "Fits the app's depth and season for this fish and area."
# who, slug, source, species, regions, where, months, category, summary, claim, depth, gear, status, note, supported_by, contradicted_by
T = [
    ("nathaniel_lemmon", "lagoon_edges_first", "atl_fs_lagoon", RED + BLK, EC, MOS, [], "location", "Lagoon reds: start on the deep edges, then follow them onto the flat",
     "He starts near deep water, on the edges of creeks, channels and canals. As the shallows warm, the fish move up onto the flats. When it cools they drop back to the nearest deeper creek, channel or slough.", None, None, OK, "FWC also puts them in deeper channels in the coldest months.", ["michael_bales_atl_lagoon_winter_sun"], []),
    ("nathaniel_lemmon", "lagoon_bait_on_flat", "atl_fs_lagoon", RED + BLK, EC, MOS, [], "location", "No bait on the flat? Probably no fish feeding there",
     "If he finds no bait on a flat, he doesn't expect fish to be feeding on it.", None, None, NEW, "", [], []),
    ("nathaniel_lemmon", "lagoon_swimbait_weedless", "atl_fs_lagoon", RED, EC, MOS, [], "rig", "Lagoon reds: weedless swimbait on a 4/0 or 5/0 hook",
     "He rigs swimbaits weedless on a 4/0 or 5/0 hook, or on a 1/16 or 1/8 oz jighead.", None, {"hook": "4/0-5/0 weedless", "weight": "1/16-1/8 oz jighead", "lure_or_bait": "Swimbait"}, OK, "", ["michael_bales_atl_lagoon_shrimp_jighead"], []),
    ("michael_bales", "lagoon_winter_sun", "atl_sws_bales", RED, EC, "North end of Mosquito Lagoon", [12, 1, 2], "location", "Winter reds: very shallow when the sun is high, deeper edges when it's cold",
     "In winter, with the sun high, reds tail and school in 6 inches to 1 foot of water. When nights drop into the 40s they hang along the edges of deeper water.", (0.5, 1), None, OK, FIT, ["nathaniel_lemmon_atl_lagoon_edges_first"], []),
    ("michael_bales", "lagoon_shrimp_jighead", "atl_sws_bales", RED, EC, "North end of Mosquito Lagoon", [12, 1, 2], "bait", "Winter reds: 3 inch soft shrimp on a light jighead",
     "A 3 inch soft plastic shrimp in white on a 1/16 to 1/8 oz jighead with a 3/0 hook.", None, {"hook": "3/0", "weight": "1/16-1/8 oz jighead", "lure_or_bait": "3 in soft plastic shrimp, white"}, OK, "", ["nathaniel_lemmon_atl_lagoon_swimbait_weedless"], []),
    ("mark_benson", "lagoon_cast_across", "atl_sws_lagoon", RED, EC, MOS, [], "technique", "Sight-casting reds: cast side-to-side or quartering, not over them",
     "The best cast crosses in front of the fish from the side or at an angle. He uses a 1/4 oz soft shrimp in very shallow water.", None, {"weight": "1/4 oz", "lure_or_bait": "Soft plastic shrimp"}, NEW, "", [], []),
    ("andy_novak", "sebastian_winter_outgoing", "atl_sws_reds", RED, EC, "Sebastian Inlet", [1, 2], "timing", "Sebastian Inlet's big reds: January and February, outgoing tide",
     "January and February are the top months for big redfish at Sebastian Inlet, on an outgoing tide, with live mullet, pinfish or thread herring on a knocker rig. They anchored over rocks in 15 feet, beside the main channel.", (15, 15), {"lure_or_bait": "Live mullet, pinfish or thread herring"}, OK, FIT, [], []),
    ("andy_novak", "sebastian_wind_danger", "atl_sws_reds", RED, EC, "Sebastian Inlet", [], "safety", "Sebastian Inlet: stay out with a north or east wind on the outgoing",
     "If the wind is from the north or east, Sebastian Inlet can be too dangerous to fish on an outgoing tide.", None, None, NEW, "A caution, never a clearance to go.", [], []),
    ("glyn_austin", "sebastian_spoil_island_snook", "atl_sf_sebastian", SNK, EC, "Indian River Lagoon near Sebastian", [], "location", "Lagoon snook: the deeper water beside spoil islands",
     "Around the spoil islands he looks for the deeper water. Big snook lie still in the sandy holes by day.", None, None, NEW, "", [], []),
    ("mark_mackenzie", "sebastian_croakers", "atl_sf_sebastian", SNK + RED, EC, "Sebastian Inlet", [], "bait", "Sebastian snook and reds: live croakers",
     "He rates croakers above mullet for snook and redfish because they are lively and loud.", None, {"lure_or_bait": "Live croaker"}, OK, "Capt. Eric Davis says the same for May snook.", ["eric_davis_irl_atl_may_mojarra_croaker"], []),
    ("eric_davis_irl", "outgoing_creek_mouths", "atl_gf_snook", SNK, EC, "Indian River Lagoon", [4, 5], "location", "Lagoon snook: creek mouths and culverts with the water running out",
     "He looks for snook where there is current: creek and canal mouths and culvert pipes with water running out. He likes the start of the outgoing tide.", None, None, OK, "", ["william_toney_snook_creek_mouths", "mike_genoun_yt_snook_inlets_moving_water"], []),
    ("eric_davis_irl", "april_creeks", "atl_gf_snook", SNK, EC, "Indian River Lagoon creeks", [4], "timing", "April is his best month for snook in the creeks",
     "April is probably his best month for snook in the creeks off the lagoon, as the water warms.", None, None, NEW, "", [], []),
    ("eric_davis_irl", "may_mojarra_croaker", "atl_gf_snook", SNK, EC, "Indian River Lagoon", [5], "bait", "May snook: mojarras and croakers",
     "Mojarras and croakers are what they eat most, above all in May.", None, {"lure_or_bait": "Live mojarra or croaker"}, OK, "", ["mark_mackenzie_atl_sebastian_croakers"], []),
    ("scott_tripp", "lagoon_trout_seasons", "atl_fs_bigtrout", TRT, EC, MOS, [12, 1, 2, 3], "location", "Lagoon trout: grass flats in winter and early spring",
     "During winter and early spring the grass flats in the Lagoon are the best bet.", None, None, OK, "FWC puts trout in deeper water in the coldest months. The article has him on flats that lie beside deeper water.", [], []),
    ("scott_tripp", "summer_turtle_mound", "atl_fs_bigtrout", TRT, EC, "Turtle Mound north to the SR 44 causeway", [6, 7, 8], "location", "Summer trout: Turtle Mound north to New Smyrna",
     "The water from Turtle Mound north to the State Road 44 causeway moves more with the tide and is deeper, so he fishes it in summer.", None, None, OK, "FWC also puts trout in deeper water in the hottest months.", [], []),
    ("scott_tripp", "creek_mouth_drops_oyster", "atl_fs_bigtrout", TRT, EC, "North Mosquito Lagoon", [6, 7, 8], "location", "Trout: sharp drops by a creek mouth, best with oysters",
     "He looks for sharp drops in the main channel near a creek mouth, above all where there are oysters, on a falling tide.", None, None, NEW, "", [], []),
    ("jon_lulay", "trout_popping_cork", "atl_fs_ec2026", TRT, EC, "Mosquito Lagoon and Indian River", [9], "rig", "Trout: a shrimp under a popping cork",
     "Popping corks with a live shrimp or a soft plastic have been working well (late September 2026).", None, {"lure_or_bait": "Live shrimp or soft plastic under a popping cork"}, OK, "", ["abie_raymond_atl_trout_cork_shrimp"], []),
    ("jon_lulay", "reds_mullet_october", "atl_fs_ec2026", RED, EC, "Mosquito Lagoon and Indian River", [10], "bait", "October reds: mullet",
     "In mid-October 2026 the reds in Mosquito Lagoon and the Indian River were biting very well, on mullet.", None, {"lure_or_bait": "Mullet"}, OK, FIT, [], []),
    ("jon_lulay", "tarpon_channels_mullet_shrimp", "atl_fs_ec2026", TAR, EC, "Lagoon channels near Titusville", [9], "bait", "September tarpon roll in the lagoon channels",
     "In late September 2026 tarpon were rolling in the channels. Live finger mullet or a jumbo shrimp were the best baits.", None, {"lure_or_bait": "Live finger mullet or jumbo shrimp"}, OK, FIT, [], []),
    ("nathaniel_lemmon", "tarpon_beach_bait_pods", "atl_fs_tarponbeach", TAR, EC, "Beaches off Ponce Inlet", [8, 9, 10], "technique", "Beach tarpon: a soft lob to the edge of the bait pod",
     "Off the beach he has anglers lob a live mullet or pogy softly to the edge of a bait pod, on 80 lb fluorocarbon. He prefers a Kahle hook to a big circle.", None, {"leader": "2 ft of 80 lb fluorocarbon", "hook": "Kahle", "lure_or_bait": "Live mullet or pogy"}, OK, FIT, ["eggers_tarpon_pogy_float"], []),
    ("jamie_glasner", "beach_drum_jan_apr", "atl_fs_drum", BLK, EC, "Space Coast beaches", [1, 2, 3, 4], "timing", "Big black drum pass along the beach between January and April",
     "Schools of big black drum can show up along the beach any time between January and April, so keep a rod ready.", None, None, OK, FIT, [], []),
    ("jamie_glasner", "drum_bucktail_ahead", "atl_fs_drum", BLK, EC, "Space Coast beaches", [1, 2, 3, 4], "technique", "Drum school coming? Put a heavy bucktail in front of it",
     "He has the angler cast a heavy yellow bucktail in front of the school as it comes. For bait: blue crab, clams or sand fleas.", None, {"lure_or_bait": "Heavy yellow bucktail; blue crab, clam or sand fleas"}, OK, "Crab and sand fleas match what other captains use for big drum.", ["greg_stamper_black_drum_crab_thirds", "gabrielle_barnes_beach_drum_baits"], []),
    ("kade_knuutila", "titusville_drum_winter", "atl_fs_drum", BLK, EC, "Titusville and Haulover Canal", [1, 2, 3], "location", "Titusville black drum: flats in January and February, then Haulover Canal",
     "He finds black drum on the flats in January and February. In late winter and early spring they favor the Haulover Canal.", None, None, OK, FIT, [], []),
    ("joey_spoerle", "canaveral_lanes_deeper_bigger", "atl_fs_whipper", ["lane_snapper"], EC, "Off Port Canaveral", [], "depth", "Bigger lane snapper: go past the 70-90 ft reefs",
     "Lanes on the 70 to 90 foot reefs run about 9 to 10 inches. On deeper reefs he gets two-pounders regularly.", (70, 90), None, OK, "NOAA interviews off this coast also have bigger ones farther out.", [], []),
    # ---- Southeast: Treasure Coast
    ("trent_shapiro", "stuart_lanes_80_ft", "atl_fs_whipper", ["lane_snapper"], SE, "Off Stuart", [6, 7, 8], "depth", "Stuart lane snapper: out to 80 ft, best in summer",
     "Lanes are a big part of his catch out to 80 feet, above all in summer. He likes them for kids.", None, None, OK, "The article gives only the outer depth, 80 ft.", [], []),
    ("ed_zyak", "trout_big_mid_april_june", "atl_fs_bigtrout", TRT, SE, "Indian River Lagoon near Jensen Beach", [4, 5, 6], "timing", "Big trout: mid April to early June, 1 1/2 to 3 ft, topwater",
     "His favorite time for big trout is mid April through early June. He looks in 1 1/2 to 3 feet over grass with sandy potholes and casts large topwater plugs.", (1.5, 3), {"lure_or_bait": "Large topwater plug"}, OK, FIT, ["dave_ferrell_yt_trout_big_ones_early_and_shallow", "jonathan_earhart_atl_trout_2_4_ft"], []),
    ("jonathan_earhart", "trout_2_4_ft", "atl_fs_se2026", TRT, SE, "North Indian River near Stuart", [7], "depth", "July trout: 2 to 4 ft in the Indian River",
     "In July 2026 trout fishing was strong along the Indian River north of Stuart in 2 to 4 feet.", (2, 4), None, OK, FIT, ["ed_zyak_atl_trout_big_mid_april_june"], []),
    ("ed_zyak", "pompano_incoming_clean", "atl_sws_pompano", POM, SE, "Flats near St. Lucie Inlet", [], "timing", "Pompano on the flats: incoming tide, sun up, clean water",
     "He always starts looking on the incoming tide, when the water is cleaner. Bright sun after 10 a.m. and little wind are best. The fish leave deeper water to feed on flats near the inlets.", None, None, NEW, "", [], []),
    ("ed_zyak", "pompano_small_shrimp_jig", "atl_sws_pompano", POM, SE, "Flats near St. Lucie Inlet", [], "bait", "Pompano: a 2 inch soft shrimp that puffs sand",
     "A 2 inch soft shrimp on a 1/16 oz jighead, in chartreuse. In knee-deep water it reaches the bottom and puffs up sand when you twitch it.", None, {"weight": "1/16 oz jighead", "lure_or_bait": "2 in soft plastic shrimp, chartreuse"}, OK, "Lighter than the jigs other captains use in deeper water.", [], []),
    ("jonathan_earhart", "pompano_jig_weight", "atl_fs_se2026", POM, SE, "Stuart", [1], "tackle", "January pompano: 3/8 oz jig shallow, 1/2 oz deeper, sand fleas at anchor",
     "A 3/8 oz jig in shallow water and a 1/2 oz jig in deeper water. At anchor, sand fleas on a pompano rig.", None, {"weight": "3/8 oz shallow, 1/2 oz deeper", "lure_or_bait": "Pompano jig; sand fleas"}, OK, "", ["ray_markham_pompano_jigs_teasers"], []),
    ("jonathan_earhart", "peck_lake_mackerel_fast", "atl_fs_se2026", ["spanish_mackerel"], SE, "Peck Lake, south of St. Lucie Inlet", [12, 1, 2], "technique", "Peck Lake Spanish mackerel: small shiny jig, wind fast",
     "In January he casts 3/8 oz glass minnow jigs at Peck Lake and winds fast. In February he says the same of any small shiny lure, on a light 3000-size outfit.", None, {"reel": "3000 size", "weight": "3/8 oz", "lure_or_bait": "Glass minnow jig or small shiny lure"}, OK, FIT, ["joel_brandenburg_spanish_cero_gulf_hardbottom"], []),
    ("jonathan_earhart", "cobia_march_beach", "atl_fs_se2026", ["cobia"], SE, "Off Stuart", [3], "location", "March cobia: along the beach and on nearshore reefs and wrecks",
     "March is a great month to look for cobia along the beach and around nearshore reefs and wrecks.", None, None, OK, "A tagging study also had more Florida cobia off south Florida in spring.", ["mike_holliday_atl_cobia_beach_15_30"], []),
    ("mike_holliday", "cobia_beach_15_30", "atl_sws_cobia", ["cobia"], SE, "Southeast Florida beaches", [1, 2, 3], "location", "Winter cobia: run the beach in 15 to 30 ft, looking for rays",
     "On calm days from January to March, run the coast in 15 to 30 feet and look for rays with cobia behind them. They like 68 to 72 F. Keep track of the ray, not the hooked fish, so you can find the rest.", (15, 30), None, OK, FIT, ["jonathan_earhart_atl_cobia_march_beach", "josh_jorgensen_cobia_cobia_manta"], []),
    # ---- Southeast: Palm Beach to Miami
    ("ed_kimmen", "yellowtail_need_current", "atl_fs_bocatail", ["yellowtail_snapper"], SE, "Off Boca Raton", [], "timing", "Yellowtail need current",
     "No current? Try something else. With current, chum, then give them 10 to 15 minutes to come up.", None, None, NEW, "", [], []),
    ("ed_kimmen", "yellowtail_big_below", "atl_fs_bocatail", ["yellowtail_snapper"], SE, "Off Boca Raton", [], "depth", "The bigger yellowtail are underneath",
     "They stack by size: small ones on top, bigger ones deeper. Coarse chum brings bigger fish.", None, {"lure_or_bait": "Coarse chum"}, OK, "Divers off this coast also counted bigger yellowtail in deeper water.", [], []),
    ("ed_kimmen", "yellowtail_20_lb_small_hook", "atl_fs_bocatail", ["yellowtail_snapper"], SE, "Off Boca Raton", [], "tackle", "Yellowtail: 20 lb fluorocarbon and a No. 4 hook",
     "20 lb fluorocarbon leader tied to a No. 4 J hook.", None, {"leader": "20 lb fluorocarbon", "hook": "No. 4 J"}, OK, "", ["mike_genoun_yt_yellowtail_15_lb_braid_long_20_lb_fluoro"], []),
    ("alan_sherman", "yellowtail_40_100_day_night", "atl_fs_s2026", ["yellowtail_snapper", "mutton_snapper", "gray_snapper"], MI, "Off Miami", [7], "depth", "July snappers off Miami: 40 to 100 ft, day and night",
     "In late July 2026 yellowtail, mutton and mangrove snappers were biting on the reefs in 40 to 100 feet, day and night.", (40, 100), None, OK, FIT, [], []),
    ("alan_sherman", "mutton_100_200_may", "atl_fs_s2026", ["mutton_snapper"], MI, "Off Miami", [5], "depth", "May muttons off Miami: hard bottom and wrecks in 100 to 200 ft",
     "In early May 2026 muttons came from hard bottom and artificial reefs in 100 to 200 feet.", (100, 200), None, OK, FIT, [], []),
    ("alan_sherman", "blackfin_wreck_vertical_jig", "atl_fs_s2026", ["blackfin_tuna"], MI, "Off Miami", [5], "technique", "May blackfin over the deep wrecks: vertical jigs",
     "In late May 2026 schools of blackfin held over the deeper artificial reefs. Vertical jigs were the key.", None, {"lure_or_bait": "Vertical jig"}, OK, "", ["mike_genoun_yt_jig_blackfin_whole_column", "tim_lewis_blackfin_jigs"], []),
    ("dennis_forgione", "mutton_sand_around_wreck", "atl_fs_muttonmoon", ["mutton_snapper"], MI, "Wrecks off Miami", [], "location", "Muttons sit in the sand around the wreck, not on it",
     "They may be up-current or down-current, but always in the sand around the wreck. With less current they scatter more. He dives wrecks to see how they lie.", None, None, OK, "", ["mike_genoun_yt_mutton_sand_away_from_wreck"], []),
    ("dennis_forgione", "mutton_long_leader", "atl_fs_muttonmoon", ["mutton_snapper"], MI, "Wrecks off Miami", [], "rig", "Muttons: leader up to 30 ft, 40-60 lb",
     "A mono leader of up to 30 feet, 40 to 60 lb, with a live pilchard hooked so the point faces its tail.", None, {"leader": "Up to 30 ft of 40-60 lb mono", "hook": "Short-shank live-bait, about 6/0", "lure_or_bait": "Live pilchard"}, OK, "", ["mike_genoun_yt_mutton_long_leader_removable_lead"], []),
    ("abie_raymond", "mutton_patch_reefs_fall", "atl_sf_patchmutton", ["mutton_snapper"], MI, "Cape Florida to north Key Largo", [9, 10, 11], "location", "Fall muttons on the patch reefs, after a cold front",
     "From September to November, after a cold front, he checks patch reefs in 10 to 30 feet from Cape Florida to north Key Largo. Hang a chum bag and put out live ballyhoo on 20 lb spinning gear with 4 feet of 30 lb fluorocarbon.", (10, 30), {"main_line": "20 lb mono", "leader": "4 ft of 30 lb fluorocarbon", "lure_or_bait": "Live ballyhoo"}, NEW, "Shallower than the app's best depth for muttons. Elsewhere in the article he says 20 to 60 ft.", [], []),
    ("abie_raymond", "snook_haulover_moving_tide", "atl_sws_biscayne", SNK, MI, "Haulover Inlet and north Biscayne Bay", [], "timing", "Haulover snook: moving tide, live shrimp on a 1/4 oz jig",
     "Moving tides start the bite at Haulover Inlet. He fishes a live shrimp on a yellow 1/4 oz jig.", None, {"weight": "1/4 oz jig", "lure_or_bait": "Live shrimp"}, OK, "", ["mike_genoun_yt_snook_inlets_moving_water", "alan_sherman_atl_snook_tarpon_docklights"], []),
    ("abie_raymond", "bay_15_lb_leader", "atl_sws_biscayne", TRT + SNK, MI, BIS, [], "tackle", "Clear bay water: 15 lb fluorocarbon",
     "In the bay he uses 15 lb fluorocarbon leader, on 10 lb line for trout. Heavier gets fewer bites. Lighter can wear through on snook and tarpon.", None, {"main_line": "10 lb", "leader": "15 lb fluorocarbon"}, NEW, "Much lighter than bridge and inlet snook leaders.", [], []),
    ("abie_raymond", "trout_cork_shrimp", "atl_sws_biscayne", TRT, MI, "North Biscayne Bay", [], "rig", "Bay trout: live shrimp 2 ft under a popping cork",
     "A live shrimp on a 1/4 oz yellow jighead, 2 feet under a popping cork. Pop it every 5 to 10 seconds.", None, {"weight": "1/4 oz jighead", "lure_or_bait": "Live shrimp under a popping cork"}, OK, "", ["jon_lulay_atl_trout_popping_cork", "alan_sherman_atl_trout_live_shrimp_fall"], []),
    ("abie_raymond", "big_jacks_fall_winter", "atl_sws_biscayne", ["crevalle_jack"], MI, BIS, [10, 11, 12, 1, 2], "timing", "Big jacks in the bay channels, fall and winter",
     "In fall and winter they get jacks of 15 to 30 pounds. Look in the channels.", None, None, OK, "Miami anglers told NOAA interviewers they caught jacks most often from November to January.", [], []),
    ("alan_sherman", "trout_3_6_ft_early_late", "atl_fs_s2026", TRT, MI, BIS, [5], "depth", "May bay trout: 3 to 6 ft over grass, early and late",
     "In mid May 2026 seatrout bit very well early and late in the day, on soft plastics cast over grass in 3 to 6 feet.", (3, 6), {"lure_or_bait": "Soft plastics"}, OK, FIT, ["tom_van_horn_big_trout_lowlight"], []),
    ("alan_sherman", "trout_live_shrimp_fall", "atl_fs_s2026", TRT, MI, BIS, [11], "bait", "November bay trout: edges of the grass, live shrimp",
     "In mid November 2026 trout were scattered along the edges of the grass flats, and on top of the deeper flats as it cooled. Large live shrimp and lures that look like shrimp got the bites.", None, {"lure_or_bait": "Large live shrimp or a shrimp-like lure"}, OK, "", ["abie_raymond_atl_trout_cork_shrimp"], []),
    ("alan_sherman", "snook_tarpon_docklights", "atl_fs_s2026", SNK + TAR, MI, "Bay bridges and docks, Miami", [8], "timing", "Summer nights: snook and small tarpon at dock lights, outgoing tide",
     "In early August 2026 snook and small tarpon bit well at night around dock lights and the shadow lines of the bay bridges, best on the outgoing tide.", None, None, OK, "", ["mike_genoun_yt_snook_inlets_moving_water", "russell_kleppinger_atl_tarpon_outgoing"], []),
    ("alan_sherman", "bonefish_morning_incoming", "atl_fs_s2026", BON + ["permit"], MI, BIS, [6], "timing", "Bay bonefish and permit: early morning with the tide coming in",
     "An early morning incoming tide brings bonefish, and a few permit, up on the flats (early June 2026).", None, None, OK, "The Florida Museum also says bonefish feed on a rising tide.", ["bob_branham_atl_bonefish_morning_incoming"], []),
    ("alan_sherman", "bonefish_shrimp_permit_crab", "atl_fs_s2026", BON + ["permit"], MI, BIS, [5], "bait", "Shrimp for bonefish, silver-dollar crabs for permit",
     "Carry shrimp for bonefish, and crabs about the size of a silver dollar for permit and tarpon.", None, {"lure_or_bait": "Live shrimp; silver-dollar size crab"}, OK, "", ["bob_branham_atl_bonefish_chum", "greg_stamper_permit_crabs_circle"], []),
    ("alan_sherman", "bonefish_anchor_chum_edge", "atl_fs_s2026", BON + ["permit"], MI, "Ocean-side flats and south Biscayne Bay", [11], "technique", "Bonefish: anchor on the edge of the flat and chum with shrimp",
     "Anchor on the edge of a flat with good tidal flow and chum with small pieces of shrimp. In November he looks on the ocean-side flats and the inside flats of South Bay.", None, {"lure_or_bait": "Pieces of shrimp"}, OK, "", ["bob_branham_atl_bonefish_chum"], []),
    ("bob_branham", "bonefish_chum", "atl_sws_bonefish", BON, MI, BIS, [], "technique", "Bonefish: break up a few shrimp or crabs behind the boat",
     "Break up several shrimp or crabs and toss them over one spot behind the boat, then wait for fish to find it.", None, {"lure_or_bait": "Broken shrimp or crab"}, OK, "", ["alan_sherman_atl_bonefish_anchor_chum_edge"], []),
    ("bob_branham", "bonefish_morning_incoming", "atl_sws_bonefish", BON, MI, BIS, [], "timing", "Pick a day with a morning incoming and an afternoon falling tide",
     "He plans for a morning incoming tide and an afternoon falling tide.", None, None, OK, "", ["alan_sherman_atl_bonefish_morning_incoming"], []),
    ("joe_gonzalez", "bonefish_summer_strip_banks", "atl_sws_bonefish", BON, MI, BIS, [6, 7, 8], "location", "Summer bonefish: small flats and strip banks with good flow",
     "In summer he looks on smaller flats and strip banks with good tidal flow, where the water is cooler.", None, None, NEW, "", [], []),
    ("dave_kostyo", "tarpon_full_dark", "atl_fs_nightbeat", TAR, MI, "Miami inlets and bridges", [], "timing", "Miami tarpon: wait for full dark",
     "In clear water it is hard to get a bite until full dark. Then they turn on.", None, None, OK, "The writer of another article also found them at night in bridge shadows with him.", ["bob_lemay_atl_tarpon_shrimp_lights"], []),
    ("dave_kostyo", "tarpon_15_20_minutes", "atl_fs_nightbeat", TAR, MI, "Miami inlets", [], "technique", "Tarpon: 15 to 20 minutes, then move",
     "At one spot, if it doesn't happen in the first 15 or 20 minutes, he says it won't. Move.", None, None, NEW, "", [], []),
    ("dave_kostyo", "tarpon_beach_drift", "atl_fs_nightbeat", TAR, MI, "Beach near Miami's inlets", [], "technique", "Beach tarpon: drift 15 to 20 ft slowly",
     "Drift in 15 to 20 feet and look for ledges the tarpon may follow. He adds a sea anchor to slow the drift to about 0.6 to 1.2 knots.", (15, 20), None, OK, FIT, [], []),
    ("dave_kostyo", "tarpon_bridge_shrimp", "atl_fs_nightbeat", TAR, MI, "Miami bridges", [1, 2, 3, 4], "bait", "January to April: shrimp at the bridges",
     "Shrimp are the top bait around the bridges, above all during the shrimp runs, mostly January through April.", None, {"lure_or_bait": "Live shrimp"}, OK, "A tagging study found south Florida catches lowest from November to February, so winter is a bridge and inlet fishery, not the main run.", ["bob_lemay_atl_tarpon_shrimp_lights"], []),
    ("bob_lemay", "tarpon_shrimp_lights", "atl_sf_nighttarpon", TAR, MI, "Miami bridges", [], "technique", "Shrimp ride high in the water by lit bridges at night",
     "As shrimp near a bridge at night they rise toward the street lights.", None, {"lure_or_bait": "Live shrimp"}, OK, "", ["dave_kostyo_atl_tarpon_bridge_shrimp"], []),
    ("russell_kleppinger", "tarpon_outgoing", "atl_sf_nighttarpon", TAR, MI, "Miami inlets", [], "timing", "Big tarpon: outgoing tide, in the slower water beside the current",
     "He prefers the outgoing tide. The big fish lie back in the lighter currents of open water. Leader: 10 to 12 feet of 60 lb fluorocarbon.", None, {"leader": "10-12 ft of 60 lb fluorocarbon"}, OK, "", ["alan_sherman_atl_snook_tarpon_docklights"], []),
]
# tips already in the library that a new, independent source backs: old id -> new ids
BACKS = {
    "mike_genoun_yt_yellowtail_15_lb_braid_long_20_lb_fluoro": ["ed_kimmen_atl_yellowtail_20_lb_small_hook"],
    "mike_genoun_yt_snook_inlets_moving_water": ["abie_raymond_atl_snook_haulover_moving_tide", "alan_sherman_atl_snook_tarpon_docklights"],
    "mike_genoun_yt_mutton_sand_away_from_wreck": ["dennis_forgione_atl_mutton_sand_around_wreck"],
    "mike_genoun_yt_mutton_long_leader_removable_lead": ["dennis_forgione_atl_mutton_long_leader"],
    "mike_genoun_yt_jig_blackfin_whole_column": ["alan_sherman_atl_blackfin_wreck_vertical_jig"],
    "josh_jorgensen_cobia_cobia_manta": ["mike_holliday_atl_cobia_beach_15_30"],
}

# agency, survey or museum pages that say the same thing: tip id -> (id in data/source-reviews.json, kind, what it says)
SCI = {
    "bob_branham_atl_bonefish_morning_incoming": ("flmnh_bonefish", "agency", "Florida Museum: bonefish feed on the rising tide, often in water less than a foot deep."),
    "alan_sherman_atl_bonefish_morning_incoming": ("flmnh_bonefish", "agency", "Florida Museum: bonefish feed on the rising tide, often in water less than a foot deep."),
    "ed_kimmen_atl_yellowtail_big_below": ("ncrmp", "survey", "NOAA reef divers, southeast Florida: yellowtail averaged 8.9 in at 60-100 ft and 5.1 in at 0-15 ft."),
    "joey_spoerle_atl_canaveral_lanes_deeper_bigger": ("mrip", "survey", "NOAA angler interviews, this coast: kept lanes averaged 11.1 in past 3 miles and 8.7 in in bays and rivers."),
    "scott_tripp_atl_summer_turtle_mound": ("fwc_tampa_guide", "agency", "FWC guide: seatrout use deeper water in the hottest and coldest months."),
}


def ours(i):
    return i.startswith("atl_") or "_atl_" in i


def main():
    path = os.path.join(ROOT, "data", "expert-tips.json")
    d = json.load(open(path, encoding="utf-8"))
    d["tips"] = [t for t in d["tips"] if not ours(t["id"])]
    d["sources"] = [s for s in d["sources"] if not ours(s["id"])]
    mine = {p[0] for p in P}
    d["experts"] = [e for e in d["experts"] if e["id"] not in mine]
    for t in d["tips"]:
        if "verification" in t:
            t["verification"]["supported_by"] = [i for i in t["verification"]["supported_by"] if not ours(i)]
    for eid, name, role, port, known, region, src, city, note in P:
        d["experts"].append({"id": eid, "name": name, "role": role, "home_port": port, "known_for": known, "region_ids": [region],
                             "links": [{"label": SOURCES[src][2] + " article", "url": SOURCES[src][1]}], "identity_confidence": "medium",
                             "identity_note": ("Named in " + SOURCES[src][2] + ". " + note).strip(), "city": city, "wins": [], "permission": ASK, "owner_review": None})
    for sid, (title, url, pub, date, who, note) in SOURCES.items():
        d["sources"].append({"id": sid, "expert_ids": who, "type": "article", "title": title, "url": url, "publisher": pub, "date": date, "read": "summary", "note": READ + note})
    community = json.load(open(os.path.join(ROOT, "data", "community-tips.json"), encoding="utf-8"))["tips"]
    who_said = {t["id"]: t.get("expert_id") or t.get("poster_id") for t in d["tips"] + community} | {f"{t[0]}_atl_{t[1]}": t[0] for t in T}
    same = {"eric_davis_irl": "eric_davis"}
    src_of = {f"{t[0]}_atl_{t[1]}": t[2] for t in T}
    reviews = json.load(open(os.path.join(ROOT, "data", "source-reviews.json"), encoding="utf-8"))["sources"]
    science = {tip: [{"kind": kind, "url": reviews[rid]["url"], "note": text}] for tip, (rid, kind, text) in SCI.items()}
    blank = dict.fromkeys(("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other"))
    for who, slug, src, species, regions, where, months, cat, summary, claim, depth, gear, status, note, sup, con in T:
        for i in sup + con:
            if who_said.get(i) in (None, who, same.get(who)) or src_of.get(i) == src:
                sys.exit(f"{slug}: {i} is unknown, the same person or the same article")
        d["tips"].append({
            "id": f"{who}_atl_{slug}", "expert_id": who, "source_ids": [src], "species": species, "regions": regions, "where_note": where, "months": months,
            "category": cat, "summary": summary, "claim": claim, "quote": None, "timestamp": None, "gear": {**blank, **gear} if gear else None,
            "depth_ft": {"min": depth[0], "max": depth[1], "of": "bottom"} if depth else None, "evidence": "first_hand",
            "review": {"status": status, "note": note, "last_checked": DAY},
            "verification": {"science_support": science.get(f"{who}_atl_{slug}", []), "supported_by": sup, "contradicted_by": con},
        })
    by = {t["id"]: t for t in d["tips"]}
    for old, new in BACKS.items():
        by[old]["verification"]["supported_by"] += new
    d["generated"] = max(d["generated"], DAY)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(d, f, indent=1, ensure_ascii=False)
    print(f"{len(SOURCES)} sources, {len(T)} tips, {len(P)} people")


if __name__ == "__main__":
    main()
