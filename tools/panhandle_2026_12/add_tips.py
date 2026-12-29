#!/usr/bin/env python3
"""Panhandle captains' tips (data/expert-tips.json), card lines (data/fish-guide.json) and slow-bite lines (data/slow-bite.json).

    python3 -I tools/panhandle_2026_12/add_tips.py      safe to run again: it only adds what is not there yet

Sources: Great Days Outdoors' weekly Northwest Florida Fishing Report (robots.txt allows reading; read Dec 29, 2026), Sport Fishing
magazine, and the angler interviews in season_test.py. Our own words, each captain credited. No size, bag or season limits copied.
Then run tools/grade_sources.py, grade_tips.py, build_fish_guide.py and build_slow_bite.py.
"""
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DAY = "2026-12-29"
GDO = "https://greatdaysoutdoors.com/northwest-florida-fishing-report-"
ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}

# source id -> (title, url, date, who)
S = {
    "pan_gdo_nov27": ("Northwest Florida Fishing Report, Nov 27 to Dec 3, 2026", GDO + "for-november-27-december-3-2026/", "2026-11-27", ["adam_schroeder", "blake_nelson"]),
    "pan_gdo_nov6": ("Northwest Florida Fishing Report, Nov 6 to 12, 2026", GDO + "for-november-6-12-2026/", "2026-11-06", ["rob_weiss", "justin_leake"]),
    "pan_gdo_nov13": ("Northwest Florida Fishing Report, Nov 13 to 19, 2026", GDO + "for-november-13-19-2026/", "2026-11-13", ["chris_vecsey", "justin_reed_surf", "tyler_massey"]),
    "pan_gdo_nov20": ("Northwest Florida Fishing Report, Nov 20 to 26, 2026", GDO + "for-november-20-26-2026/", "2026-11-20", ["brandon_barton"]),
    "pan_gdo_dec4": ("Northwest Florida Fishing Report, Dec 4 to 10, 2026", GDO + "for-december-4-10-2026/", "2026-12-04", ["justin_reed_surf"]),
    "pan_gdo_dec11": ("Northwest Florida Fishing Report, Dec 11 to 17, 2026", GDO + "for-december-11-17-2026/", "2026-12-11", ["adam_schroeder", "justin_leake"]),
    "pan_gdo_oct16": ("Northwest Florida Fishing Report, Oct 16 to 22, 2026", GDO + "for-october-16-22-2026/", "2026-10-16", ["justin_reed_surf"]),
    "pan_gdo_sep18": ("Northwest Florida Fishing Report, Sep 18 to 24, 2026", GDO + "for-september-18-24-2026/", "2026-09-18", ["tyler_massey", "adam_schroeder", "king_marchand"]),
    "pan_gdo_aug28": ("Northwest Florida Fishing Report, Aug 28 to Sep 3, 2026", GDO + "for-august-28-september-3-2026/", "2026-08-28", ["adam_peeples", "evan_wheeler"]),
    "pan_gdo_aug14": ("Northwest Florida Fishing Report, Aug 14 to 20, 2026", GDO + "for-august-14-20-2026/", "2026-08-14", ["justin_leake", "brandon_barton"]),
    "pan_gdo_jul24": ("Northwest Florida Fishing Report, Jul 24 to 30, 2026", GDO + "for-july-24-30-2026/", "2026-07-24", ["myles_colley", "harris_scruggs", "blake_nelson"]),
    "pan_gdo_may22": ("Northwest Florida Fishing Report, May 22 to 28, 2026", GDO + "for-may-22-28-2026/", "2026-05-22", ["brandon_barton", "adam_peeples"]),
    "pan_gdo_feb20": ("Northwest Florida Fishing Report, Feb 20 to 26, 2026", GDO + "for-february-20-26-2026/", "2026-02-19", ["justin_reed_surf", "justin_leake"]),
    "pan_gdo_dec19": ("Northwest Florida Fishing Report, Dec 19 to 24, 2025", GDO + "december-19-24-2025/", "2025-12-19", ["adam_peeples"]),
    "pan_sfm_cobia": ("Colossal Cobia Await off Florida's Panhandle", "https://sportfishingmag.com/cobia-fishing/colossal-cobia-await-florida-s-panhandle", "2013-04-05", ["don_dineen"]),
}


def person(eid, name, role, port, known, src, note, sure="high"):
    return {"id": eid, "name": name, "role": role, "home_port": port, "known_for": known, "region_ids": ["PAN"], "links": [{"label": "report", "url": S[src][1]}],
            "identity_confidence": sure, "identity_note": note, "city": "panhandle", "permission": ASK, "owner_review": None}


N = "Named with this business in Great Days Outdoors' weekly report, 2026."
EXPERTS = [
    person("adam_schroeder", "Capt. Adam Schroeder", "charter captain (Ignite The Bite Charters)", "Destin, FL", ["southern_flounder", "sheepshead", "red_drum"], "pan_gdo_nov27", N),
    person("blake_nelson", "Capt. Blake Nelson", "charter captain (Last Cast Charters)", "Choctawhatchee Bay, FL", ["red_drum", "crevalle_jack"], "pan_gdo_nov27", N),
    person("justin_leake", "Capt. Justin Leake", "charter captain (Panama City Inshore)", "Panama City, FL", ["spotted_seatrout", "red_drum"], "pan_gdo_dec11", N),
    person("tyler_massey", "Capt. Tyler Massey", "charter captain (Hot Spots Charters)", "Pensacola, FL", ["red_drum", "gag"], "pan_gdo_sep18", N),
    person("king_marchand", "Capt. King Marchand", "charter captain (Capt. Mike's Deep Sea Fishing)", "Northern Gulf coast", ["yellowfin_tuna"], "pan_gdo_sep18", N + " The report does not name the port.", "medium"),
    person("harris_scruggs", "Capt. Harris Scruggs", "charter captain (Triple B Fishing Charters)", "Panama City, FL", ["red_grouper", "gray_triggerfish"], "pan_gdo_jul24", N),
    person("myles_colley", "Capt. Myles Colley", "billfish captain (It Just Takes Time)", "Northern Gulf coast", ["blue_marlin"], "pan_gdo_jul24", N + " The report does not name the port.", "medium"),
    person("evan_wheeler", "Capt. Evan Wheeler", "inshore captain (Tall Pines Tight Lines)", "Pensacola, FL", ["spotted_seatrout", "gray_snapper"], "pan_gdo_aug28", N),
    person("brandon_barton", "Brandon Barton", "kayak guide (Emerald Waters Kayak Charters)", "Pensacola area, FL", ["spotted_seatrout", "southern_flounder"], "pan_gdo_nov20", N),
    person("justin_reed_surf", "Justin Reed", "surf guide (Justin Reed Surf Fishing Charters)", "Pensacola and Navarre beaches, FL", ["florida_pompano", "gulf_kingfish"], "pan_gdo_dec4", N),
    person("chris_vecsey", "Chris Vecsey", "tackle shop angler (J&M Tackle)", "Pensacola Beach to Navarre, FL", ["blackfin_tuna"], "pan_gdo_nov13", N + " J&M sells tackle.", "medium"),
    person("rob_weiss", "Rob Weiss", "private boat angler", "Pensacola, FL", ["yellowfin_tuna"], "pan_gdo_nov6", "Named in the report with the weight and time of the catch.", "medium"),
    person("don_dineen", "Capt. Don Dineen", "charter captain (Sure Lure)", "Destin, FL", ["cobia"], "pan_sfm_cobia", "Sport Fishing magazine says a win in the World Cobia Championship came the year before (2012). Result not looked up."),
]
YF, BF, BE, CO, WF, PO = "yellowfin_tuna", "blackfin_tuna", "bigeye_tuna", "cobia", "gulf_kingfish", "florida_pompano"
FL, TR, RD, SH, MG, GA = ["southern_flounder", "gulf_flounder"], "spotted_seatrout", "red_drum", "sheepshead", "gray_snapper", "gag"
NEW, OK, DIFF = "new_info", "agrees", "differs"
N1 = "Technique the scoring does not cover."
WIN = [12, 1, 2]
# who, slug, source, fish, months, category, summary, claim, depth, gear, status, note, supported_by
T = [
    ("king_marchand", "pan_yellowfin_live_chum", "pan_gdo_sep18", [YF], [9], "technique", "Yellowfin at the rigs: chum with live bait when they are marked at 180 ft or higher",
     "Fish marked at about 180 ft or shallower come up for live chum. Fish at 250 to 300 ft hardly move. Small ones take after 4 or 5 baits, big ones may need 20 to 25. The bite came back about an hour before dark.", None,
     {"main_line": "65 lb braid", "leader": "40-50 ft of 80 lb fluorocarbon, 40 lb when tough", "hook": "2/0 circle", "lure_or_bait": "live baitfish"}, NEW, N1, []),
    ("adam_schroeder", "pan_yellowfin_rigs_hardtail_popper", "pan_gdo_nov27", [YF], [11, 12], "bait", "Late fall yellowfin at the rigs: live hardtail, poppers and soft plastics",
     "Four yellowfin of about 60 to 100 lb on one trip to the oil rigs, on a live hardtail, topwater poppers and soft plastics.", None, {"lure_or_bait": "live hardtail, popper, soft plastic"}, OK, "Longline boats had yellowfin in this water in every winter month.", []),
    ("rob_weiss", "pan_yellowfin_near_beach_nov", "pan_gdo_nov6", [YF], [11], "location", "Some Novembers yellowfin come within sight of Pensacola Beach",
     "A 116.8 lb yellowfin in less than 50 ft of water, 71.8°F, on a bridled live bait trolled slowly 150 to 200 ft back, around wrecks and reefs near the beach.", None,
     {"main_line": "60 lb braid with 60 lb mono", "hook": "7/0 ringed circle", "lure_or_bait": "live hardtail, cigar minnow or squirrelfish"}, DIFF, "Far shallower than the app scores yellowfin. Vecsey reports the same run. Not enough to move the score.", ["chris_vecsey_pan_blackfin_beach_nov"]),
    ("chris_vecsey", "pan_blackfin_beach_nov", "pan_gdo_nov13", [BF], [11, 12], "location", "November blackfin close to the beach: 35-60 ft, Pensacola to Navarre",
     "Many are 20 to 30 lb. Deep-diving plugs 50 to 70 ft behind the boat, each next line 20 ft farther back. Best around sunrise. It can last into December.", None,
     {"lure_or_bait": "deep-diving minnow plugs"}, DIFF, "Shallower than the app scores blackfin. A short fall run near the beach.", ["rob_weiss_pan_yellowfin_near_beach_nov"]),
    ("adam_peeples", "pan_bigeye_dusk_100_ft", "pan_gdo_dec19", [BE], [12], "timing", "Winter bigeye: right at dark, about 100 ft down",
     "Three bigeye on one overnight trip out of Destin, the largest 225 lb. The bite came right at dark with baits about 100 ft down.", None, {"main_line": "130 lb"}, OK, "Tagged Pacific bigeye also come up at night.", []),
    ("adam_peeples", "pan_billfish_40_60_miles", "pan_gdo_aug28", ["sailfish", "white_marlin"], [8, 9], "location", "Late summer sails and white marlin: 40 to 60 miles off Destin",
     "Dredges and teasers with four small rigged ballyhoo on light tackle. Drag about 8 lb at the strike.", None, {"main_line": "30 lb", "leader": "60 lb fluorocarbon", "hook": "small circle", "lure_or_bait": "medium or small ballyhoo"}, NEW, N1, []),
    ("myles_colley", "pan_marlin_current_first", "pan_gdo_jul24", ["blue_marlin"], [7], "technique", "Blue marlin: look for 1 to 1.5 knots of current",
     "Above about 2.5 to 3 knots it gets much harder. In 86°F water a change of a quarter to half a degree is reason to move.", None, None, NEW, N1, []),
    ("don_dineen", "pan_cobia_run_mar15_apr15", "pan_sfm_cobia", [CO], [3, 4], "timing", "Destin cobia run: March 15 to April 15, half a mile to three miles off the beach",
     "They swim west near the surface, often 5 to 8 together. A southeast wind and an east current keep them up where you can see them. The biggest come in this first month.", None, None, OK, "Fits the app's cobia beach-run layer. The article is from 2013.", []),
    ("don_dineen", "pan_cobia_eel_or_jig", "pan_sfm_cobia", [CO], [3, 4, 5], "bait", "Cobia: cast a live eel or a 2 to 3 oz jig in front of the fish",
     "Sight fish from a tower or high seat. Two feet of 60 to 80 lb leader, down to 30 lb when they are fussy.", None, {"main_line": "30 lb class spinning", "leader": "2 ft of 60-80 lb", "hook": "9/0 circle", "lure_or_bait": "live eel, mullet or pinfish; 2-3 oz jig"}, NEW, N1, []),
    ("adam_schroeder", "pan_flounder_wrecks_winter", "pan_gdo_nov27", FL, [11, 12], "location", "Early winter flounder: reefs and wrecks in 65-70 ft",
     "Cast about 20 yards from the boat, lift a foot, let it settle. Give a spot 5 to 15 minutes.", (65, 70), {"main_line": "30 lb braid", "leader": "12 in of 20-30 lb fluorocarbon", "lure_or_bait": "live cigar minnow or 4-5 in herring"}, OK, "Barnes and Barton fish the same winter reefs.", ["brandon_barton_pan_flounder_reefs_late_dec"]),
    ("brandon_barton", "pan_flounder_reefs_late_dec", "pan_gdo_nov20", FL, [12, 1, 2], "timing", "Winter flounder on near reefs: late December through January",
     "Public reefs a mile to a mile and a half off the beach, in 60 to 65 ft. Cast up-current to the down-current side and drag a 3 oz jig tipped with cigar minnow or squid.", (60, 65), {"weight": "about 3 oz jig", "lure_or_bait": "jig tipped with cigar minnow or squid"}, OK, "Fits the winter spawning move offshore.", ["adam_schroeder_pan_flounder_wrecks_winter"]),
    ("adam_schroeder", "pan_sheepshead_bridge_fog", "pan_gdo_dec11", [SH], [12, 1, 2, 3], "location", "Winter sheepshead: the down-current side of bridge pilings",
     "Best on calm, foggy mornings with a moderate tide. Fiddler crab, oyster or ghost shrimp right beside the concrete. Raise the rod tip slowly and set the hook only if it stays loaded.", None, {"leader": "1 ft of 15-20 lb fluorocarbon", "hook": "small J", "lure_or_bait": "fiddler crab, oyster, ghost shrimp"}, OK, "Angler interviews put the best months in winter.", []),
    ("justin_leake", "pan_trout_winter_deep_bayous", "pan_gdo_dec11", [TR], [12, 1, 2], "timing", "Winter trout around Panama City: best in January and February",
     "They stack up over sand and mud in the bayous. A light drop shot: 15 lb leader, 1/0 light hook, 1/4 oz weight on an 18 inch tag, live shrimp hooked through the head.", None, {"leader": "10 ft of 15 lb fluorocarbon", "hook": "1/0 light wire", "weight": "1/8-1/2 oz", "lure_or_bait": "live or soft plastic shrimp"}, OK, "Trout move to deeper water in the cold.", []),
    ("justin_leake", "pan_trout_feb_mud_4_6_ft", "pan_gdo_feb20", [TR, RD], [2], "location", "February: 4 to 6 ft over dark, soft bottom in protected creeks",
     "Dark mud, not hard sand, out of the wind. Suspending jerkbaits find them; live shrimp catches everything.", (4, 6), {"lure_or_bait": "suspending jerkbait, live shrimp"}, OK, "Inside the app's depth for trout.", []),
    ("brandon_barton", "pan_trout_depth_by_hour", "pan_gdo_may22", [TR], [5, 6], "depth", "May trout: 0 to 3 ft early and late, 3 to 5 ft once it warms up",
     "Topwater and wake baits in the shallows at dawn, weedless plastics deeper later.", (0, 5), {"lure_or_bait": "topwater, wake bait, weedless soft plastic"}, OK, "Inside the app's depth for trout.", []),
    ("tyler_massey", "pan_bull_reds_bay_nov", "pan_gdo_nov13", [RD], [10, 11], "location", "Fall bull reds in Pensacola Bay: under menhaden pushed to the surface",
     "Steady since late October. 30 to 40 lb braid on a 5000 or 6000 spinning reel.", None, {"main_line": "30-40 lb braid"}, OK, "Lanier also finds the menhaden first in November.", []),
    ("adam_schroeder", "pan_bull_reds_bridge_outgoing", "pan_gdo_sep18", [RD], [9, 10], "technique", "Destin bull reds: bridges on the outgoing tide",
     "Anchor up-current of the bridge. A live croaker or spot on 40 to 60 lb leader with about 6 oz.", None, {"main_line": "65-80 lb braid", "leader": "40-60 lb", "hook": "5/0-6/0", "weight": "about 6 oz", "lure_or_bait": "live croaker or spot"}, OK, "Angler interviews put the best months in fall.", []),
    ("blake_nelson", "pan_docks_winter_reds", "pan_gdo_nov27", [RD, "black_drum", TR], [11, 12], "location", "Choctawhatchee Bay in late fall: docks in 7-10 ft",
     "Live shrimp on a light rig around bayou docks. Stronger 3/0 or 4/0 circles and 20 lb leader where big reds sit on the pilings.", (7, 10), {"leader": "15 lb fluorocarbon", "hook": "2/0 circle", "weight": "1/2 oz", "lure_or_bait": "live shrimp"}, NEW, N1, []),
    ("blake_nelson", "pan_jacks_east_pass_incoming", "pan_gdo_jul24", ["crevalle_jack"], [7], "location", "Summer jacks in the Destin bayous, and at East Pass late in the incoming tide",
     "Fish of 15 to 25 lb in Rocky, Boggy and Joe's bayous, on a large topwater or swimbait.", None, {"main_line": "20-30 lb braid", "leader": "30-40 lb", "lure_or_bait": "large topwater or swimbait"}, OK, "Summer is in the app's season.", []),
    ("tyler_massey", "pan_gag_250_290_mackerel", "pan_gdo_sep18", [GA], [9], "depth", "September gags off Pensacola: 250-290 ft on butterflied Boston mackerel",
     "Mostly 20 to 30 lb.", (250, 290), {"lure_or_bait": "butterflied Boston mackerel"}, OK, "At the deep end of the app's best depth.", []),
    ("tyler_massey", "pan_triggers_pyramids", "pan_gdo_nov13", ["gray_triggerfish"], [11], "location", "Triggerfish: small pyramids and reef balls beat big barges and tugs",
     "If small fish take over, move to the next one.", None, None, NEW, N1, []),
    ("harris_scruggs", "pan_red_grouper_knocker", "pan_gdo_jul24", ["red_grouper"], [7], "rig", "Panama City red grouper: knocker rig, and move after 3 to 5 minutes",
     "30 to 40 lb fluorocarbon with 1 to 3 oz and a 3/0 or 4/0 circle. Dead cigar minnow, mackerel or bonito strips beat live bait then.", None, {"leader": "30-40 lb fluorocarbon", "hook": "3/0-4/0 circle", "weight": "1-3 oz", "lure_or_bait": "dead cigar minnow, mackerel, bonito strip"}, NEW, N1, []),
    ("evan_wheeler", "pan_mangrove_docks_light_line", "pan_gdo_aug28", [MG], [7, 8], "tackle", "Pensacola mangroves nip and won't commit? 12 lb leader and a No. 2 circle",
     "Deeper docks, bridge pilings and jetties. Live menhaden first, then live shrimp. More of them around the July and August full moons.", None, {"main_line": "15 lb braid", "leader": "12 lb fluorocarbon", "hook": "No. 2 light circle", "lure_or_bait": "live menhaden or shrimp"}, OK, "Late summer is best in the angler interviews too.", []),
    ("justin_leake", "pan_pilchard_chum_points", "pan_gdo_aug14", [RD, MG, "spanish_mackerel"], [8], "technique", "August points: live pilchards thrown up-current near the turn of the tide",
     "Anchor in about 8 ft, 50 to 100 ft up-current of the point, last of the incoming or first of the outgoing. Start with 10 to 15 stunned baits, then 2 or 3 at a time. Give it 5 minutes.", (8, 8), {"lure_or_bait": "live 3-4 in pilchards or pogies"}, NEW, N1, []),
    ("justin_reed_surf", "pan_pompano_near_60", "pan_gdo_dec4", [PO], WIN, "timing", "Winter pompano in the Pensacola surf: slow once the water nears 60°F",
     "Big ones still come in early December: six over 3 lb on one trip. Ghost shrimp is the top bait; check it every 15 minutes.", None, {"leader": "20 lb fluorocarbon", "weight": "3-4 oz pyramid", "lure_or_bait": "ghost shrimp"}, OK, "A 1986 review calls water under 59°F poor for pompano.", []),
    ("justin_reed_surf", "pan_whiting_close_in", "pan_gdo_oct16", [WF], [11], "technique", "Whiting in the surf: a bare hook close to the beach",
     "A single drop with a bare hook or one bead and no float when there is surf or current. In calm water a half-ounce egg sinker. Fish them inside the bar, not past it.", None, {"weight": "1/2 oz egg in calm water", "lure_or_bait": "sand flea, ghost shrimp, shrimp"}, OK, "Angler interviews put the best months in November to February.", []),
]

MORE = {"pan_whiting_close_in": ["pan_gdo_nov13"]}
MR = "pan_mrip"
# fish, list, months, text, sources
GUIDE = [
    (YF, "year", list(range(1, 13)), "Here all year past 2,000 ft. Longline boats had one on 9 of 10 sets there in January and February, and on 1 or 2 of 10 inside 1,500 ft.", ["noaa_longline_log"]),
    (YF, "year", [11], "Some years they also come within sight of the beach. In November 2026 a boat near Pensacola got one of about 117 lb in under 50 ft.", ["pan_gdo_nov6", "pan_gdo_nov13"]),
    (YF, "look", [], "The deep rigs: Petronius, Marlin, Ram Powell and Horn Mountain are the closest. They are 70 to 95 nautical miles from Pensacola Pass, farther from Destin.", ["price2022", "pan_enc"]),
    (YF, "catch", [], "Mark them first. At 180 ft or higher, throw live bait to bring them up, a captain says. At 250 to 300 ft they hardly move.", ["pan_gdo_sep18"]),
    (YF, "catch", [11, 12, 1, 2], "A live hardtail, a topwater popper or a soft plastic at the rigs. A Destin captain got four of 60 to 100 lb this way in late November.", ["pan_gdo_nov27"]),
    (YF, "when", [], "The last hour before dark: a captain went back then and the bite was on.", ["pan_gdo_sep18"]),
    (BF, "year", [8, 9, 10, 11], "Best now: anglers got them on 11 of 1,000 offshore trips, against 4 the rest of the year. October tops the list.", [MR]),
    (BF, "look", [11, 12], "A fall run close to the beach: 35-60 ft from Pensacola to Navarre, many of 20 to 30 lb.", ["pan_gdo_nov13"]),
    (BF, "catch", [11, 12], "Near the beach: deep-diving plugs 50-70 ft back at sunrise, each next line 20 ft farther.", ["pan_gdo_nov13"]),
    (BE, "year", [10, 11, 12, 1, 2, 3], "The better months. Longline boats had one on about 1 in 10 deep sets from November to March, 1 in 50 in summer.", ["noaa_longline_log"]),
    (BE, "when", [12], "Right at dark with baits about 100 ft down: a Destin captain got three on one trip, the biggest 225 lb.", ["pan_gdo_dec19"]),
    (WF, "year", [11, 12, 1, 2], "Best now: beach anglers got them on 7% of trips, against 2% the rest of the year.", [MR]),
    (WF, "catch", [], "Fish close in, not past the bar. A single drop with a bare hook, or a half-ounce egg sinker when it is calm.", ["pan_gdo_nov13", "pan_gdo_oct16"]),
    (PO, "year", [12, 1, 2], "Fewer, but some stay: beach anglers got them on 2% of trips, against 6% in April.", [MR]),
    (PO, "temp", [12, 1, 2], "A Pensacola surf guide sees the bite fall off as the water nears 60°F.", ["pan_gdo_dec4"]),
    (PO, "catch", [], "Ghost shrimp on a single drop with 20 lb leader. Check it every 15 minutes.", ["pan_gdo_dec4"]),
    ("tripletail", "year", [5, 6, 7, 8, 9], "Nearly all are caught now. Bay anglers got them on 7 of 1,000 trips in these months and almost none in the others.", [MR]),
    ("great_barracuda", "year", [8, 9, 10, 11, 12], "Best now: anglers got them on 1% of offshore trips, against 0.2% the rest of the year.", [MR]),
    ("little_tunny", "year", [6, 7, 8, 9, 10], "Best now: anglers got them on 6% of offshore trips, against 3.5% the rest of the year.", [MR]),
    ("blacktip_shark", "year", [6, 7, 8, 9, 10], "Beach anglers got them on 6 of 1,000 trips in these months, 1 the rest of the year.", [MR]),
    ("atlantic_spadefish", "year", [4, 5, 6, 7, 8], "Best now: anglers near the beach got them on 2% of trips, against 0.7% the rest of the year.", [MR]),
    ("sand_seatrout", "year", [8, 9, 10, 11, 12], "Best now: bay anglers got them on 12% of trips, against 6% the rest of the year.", [MR]),
    ("sheepshead", "year", [12, 1, 2, 3, 4], "Along beaches, jetties and passes: on 7% of trips now, 0.5% the rest of the year.", [MR]),
    ("sheepshead", "look", [12, 1, 2, 3], "The down-current side of bridge pilings on calm, foggy mornings.", ["pan_gdo_dec11"]),
    ("sheepshead", "catch", [12, 1, 2, 3], "Fiddler crab, oyster or ghost shrimp right beside the piling. Lift the rod slowly; set the hook only if it stays loaded.", ["pan_gdo_dec11"]),
    (CO, "when", [3, 4], "The beach run: about March 15 to April 15, half a mile to three miles out, moving west. (2013 article)", ["pan_sfm_cobia"]),
    (CO, "look", [3, 4], "Small groups near the surface. Sun, a southeast wind and an east current help you see them.", ["pan_sfm_cobia"]),
    (CO, "catch", [3, 4, 5], "Cast a live eel or a 2-3 oz jig in front of the fish. Two feet of 60-80 lb leader.", ["pan_sfm_cobia"]),
    (TR, "look", [12, 1, 2], "Deep bayous over sand and mud. In February, 4-6 ft over dark, soft mud out of the wind.", ["pan_gdo_dec11", "pan_gdo_feb20"]),
    (TR, "catch", [12, 1, 2], "A light drop shot: 1/4 oz weight on an 18 in tag, 1/0 hook, live shrimp.", ["pan_gdo_dec11"]),
    (TR, "when", [5, 6], "First and last light in 0-3 ft, then 3-5 ft as it warms up.", ["pan_gdo_may22"]),
    ("southern_flounder", "look", [12, 1, 2], "Public reefs 1 to 1.5 miles off the beach, 60-70 ft. A kayak guide does best from late December through January.", ["pan_gdo_nov20", "pan_gdo_nov27"]),
    ("gulf_flounder", "look", [12, 1, 2], "Public reefs 1 to 1.5 miles off the beach, 60-70 ft. A kayak guide does best from late December through January.", ["pan_gdo_nov20", "pan_gdo_nov27"]),
    (RD, "catch", [9, 10], "Bull reds: anchor up-current of a bridge on the outgoing tide, with a live croaker on 40-60 lb leader and about 6 oz.", ["pan_gdo_sep18"]),
    (RD, "look", [11, 12], "Docks in 7-10 ft around the Choctawhatchee bayous.", ["pan_gdo_nov27"]),
    ("crevalle_jack", "look", [7], "Rocky, Boggy and Joe's bayous, and East Pass late in the incoming tide. Fish of 15 to 25 lb.", ["pan_gdo_jul24"]),
    (GA, "look", [9], "250-290 ft off Pensacola, mostly 20 to 30 lb, a captain says.", ["pan_gdo_sep18"]),
    ("gray_triggerfish", "look", [], "Small pyramids and reef balls. A captain does better there than on big barges and tugs.", ["pan_gdo_nov13"]),
    ("red_grouper", "catch", [7], "Knocker rig off Panama City: 30-40 lb leader, 1-3 oz, 3/0 or 4/0 circle, with a dead cigar minnow or bonito strip.", ["pan_gdo_jul24"]),
    (MG, "catch", [7, 8], "Deep docks and pilings with live menhaden or shrimp. If they only nip, drop to 12 lb leader and a No. 2 circle.", ["pan_gdo_aug28"]),
    ("blue_marlin", "look", [7, 8], "Current of about 1 to 1.5 knots. Above 2.5 it gets much harder, a captain says.", ["pan_gdo_jul24"]),
    ("sailfish", "look", [8, 9], "About 40 to 60 miles off Destin, mixed with white marlin.", ["pan_gdo_aug28"]),
    ("white_marlin", "look", [8, 9], "About 40 to 60 miles off Destin, mixed with sailfish.", ["pan_gdo_aug28"]),
]
SLOW = [
    (YF, None, "Marking them deep, at 250 ft or more? Save your bait. Try the next rig, or come back in the last hour of light.", ["pan_gdo_sep18"]),
    ("gray_triggerfish", None, "Only small ones? Move to the next pyramid or reef ball.", ["pan_gdo_nov13"]),
    ("red_grouper", 5, "No bite in 3 to 5 minutes? A Panama City captain moves.", ["pan_gdo_jul24"]),
    ("southern_flounder", 15, "Give a reef 5 to 15 minutes, then try the next one.", ["pan_gdo_nov27"]),
    ("gulf_flounder", 15, "Give a reef 5 to 15 minutes, then try the next one.", ["pan_gdo_nov27"]),
]
DROP = [(YF, "year", "23 to 63% the rest of the year"), (YF, "temp", "32% below that")]  # both mixed up place with month and temperature
GEAR = ("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other")


def load(name):
    with open(os.path.join(ROOT, "data", name), encoding="utf-8") as f:
        return json.load(f)


def save(name, d):
    path = os.path.join(ROOT, "data", name)
    with open(path, encoding="utf-8") as f:
        end = "\n" if f.read().endswith("\n") else ""
    with open(path, "w", encoding="utf-8") as f:
        f.write(json.dumps(d, indent=1, ensure_ascii=False) + end)


def main():
    lib, reviews, guide, slow = load("expert-tips.json"), load("source-reviews.json"), load("fish-guide.json"), load("slow-bite.json")
    n = 0

    def add(items, new):
        have = {x["id"] for x in items}
        fresh = [x for x in new if x["id"] not in have]
        items.extend(fresh)
        return len(fresh)

    n += add(lib["experts"], EXPERTS)
    pub = lambda i: "Sport Fishing" if i == "pan_sfm_cobia" else "Great Days Outdoors"
    n += add(lib["sources"], [{"id": i, "expert_ids": who, "type": "article", "title": t, "url": u, "publisher": pub(i), "date": d, "read": "full",
                               "note": "Read by page reader, Dec 29, 2026. Limits stated there were not copied."} for i, (t, u, d, who) in S.items()])
    for i, (t, u, _, _) in S.items():
        reviews["sources"].setdefault(i, {"title": f"{pub(i)}: {t}", "url": u, "kind": "magazine", "read": "yes", "area": "florida"})
    reviews["sources"].setdefault("pan_enc", {"title": "NOAA nautical chart data (ENC Direct): deep platforms west of the Panhandle, read Dec 29, 2026", "url": "https://encdirect.noaa.gov/", "kind": "agency", "read": "yes", "area": "florida"})
    n += add(lib["tips"], [{"id": f"{who}_{slug}", "expert_id": who, "source_ids": [src] + MORE.get(slug, []), "species": fish, "regions": ["PAN"], "where_note": None, "months": months, "category": cat,
                            "summary": summary, "claim": claim, "quote": None, "timestamp": None, "gear": {k: (gear or {}).get(k) for k in GEAR} if gear else None,
                            "depth_ft": {"min": depth[0], "max": depth[1], "of": "bottom"} if depth else None, "evidence": "first_hand",
                            "review": {"status": status, "note": note, "last_checked": DAY}, "verification": {"science_support": [], "supported_by": sup, "contradicted_by": []}}
                           for who, slug, src, fish, months, cat, summary, claim, depth, gear, status, note, sup in T])
    for fish, key, part in DROP:
        old = guide["fish"][fish].get(key, [])
        guide["fish"][fish][key] = [e for e in old if part not in e["text"]]
        n += len(old) - len(guide["fish"][fish][key])

    def line(where, e):
        if any(x["text"] == e["text"] for x in where):
            return 0
        where.append(e)
        return 1

    for fish, key, months, text, src in GUIDE:
        n += line(guide["fish"][fish].setdefault(key, []), {**({"months": months} if months else {}), "regions": ["PAN"], "text": text, "src": src})
    for fish, mins, text, src in SLOW:
        n += line(slow["slow"].setdefault(fish, []), {"regions": ["PAN"], **({"moveMin": mins} if mins else {}), "text": text, "src": src})
    print(f"{len(EXPERTS)} people, {len(T)} tips, {len(GUIDE)} card lines, {len(SLOW)} slow-bite lines; {n} changes made this time")
    if n:
        for name, d in (("expert-tips.json", lib), ("source-reviews.json", reviews), ("fish-guide.json", guide), ("slow-bite.json", slow)):
            save(name, d)


if __name__ == "__main__":
    main()
