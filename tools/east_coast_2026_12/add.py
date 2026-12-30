#!/usr/bin/env python3
"""East coast round two, Volusia to Miami-Dade: captain and writer tips, fish card lines and slow-bite lines.

    python3 -I tools/east_coast_2026_12/add.py      safe to run again: it only adds what is not there yet

tips.json holds the tips. Each page was read once, then read again by a reader who had not written the tip (README.md). Our own words, each person
credited, no size, bag or season limits. Then run apply.py, tools/grade_sources.py, grade_tips.py, build_fish_guide.py, build_slow_bite.py and
build_species_docs.py.
"""
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
DAY = "2026-12-29"
ASK = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}
PONCE, SPACE, STU, PB, MIA = "daytona_ponce", "space_coast", "stuart_treasure_coast", "palm_beach", "fort_lauderdale_miami"
NOWIN = " Tournament wins not checked."
FSI = "https://www.floridasportsman.com/editorial/florida-fishing-tournament-insider/"
# id: name, role, home port, known for, area, city, how we know, how sure
PEOPLE = {
    "jeff_patterson": ("Capt. Jeff Patterson", "charter captain (Pole Dancer)", "Ponce Inlet, FL", ["sheepshead", "black_drum"], "ECF", PONCE, "Quoted week after week by the Daytona Beach News-Journal." + NOWIN, "high"),
    "billy_pettigrew": ("Capt. Billy Pettigrew", "charter captain", "Halifax and Indian River, Volusia County; home port not given", ["sheepshead"], "ECF", PONCE, "Quoted by the Daytona Beach News-Journal." + NOWIN, "high"),
    "craig_korczynski": ("Capt. Craig Korczynski", "charter captain", "Fishes Jupiter and Palm Beach; home port not given", ["sheepshead", "florida_pompano"], "SE", PB, "Writes the Jupiter inshore report in Coastal Angler Magazine." + NOWIN, "high"),
    "jim_mathie": ('Jim "Chiefy" Mathie', "diver and spearfishing author", "Deerfield Beach, FL", ["hogfish"], "SE", PB, "Quoted by The Coastal Star, 2024. Not a charter captain.", "high"),
    "michael_anthony": ("Capt. Michael Anthony", "writer, Florida Sport Fishing", "Not given", ["permit"], "SE", MIA, "Byline in Florida Sport Fishing, 2024." + NOWIN, "medium"),
    "cliff_budd": ("Cliff Budd", "fishing guide and writer", "Jupiter, FL", ["little_tunny"], "SE", PB, "Byline in Florida Sportsman, 2016." + NOWIN, "high"),
    "paul_dabill": ("Paul Dabill", "free diver and underwater photographer", "Not given", ["cobia"], "SE", PB, "Own account in Florida Sportsman, 2014. Not a captain.", "medium"),
    "terry_wildey": ("Capt. Terry Wildey", "charter captain (Big Easy Fishing Charters)", "Sebastian, FL", ["wahoo", "dolphinfish"], "ECF", SPACE, "Writes the Sebastian offshore forecast in Coastal Angler Magazine." + NOWIN, "high"),
    "colton_hester": ("Capt. Colton Hester", "charter captain (Sonna Girl Fishing Charters)", "Fort Pierce, FL", ["wahoo", "dolphinfish"], "ECF", STU, "Fort Pierce offshore forecaster in Coastal Angler Magazine, 2021." + NOWIN, "high"),
    "bo_samuel": ("Capt. Bo Samuel", "charter captain (Pullin Drag Charters)", "Fort Pierce, FL", ["mutton_snapper", "gray_snapper"], "ECF", STU, "Writes the St. Lucie County offshore column in Coastal Angler Magazine, 2026." + NOWIN, "high"),
    "richard_hunt": ("Capt. Richard Hunt", "charter captain (Little Adam)", "Fort Pierce, FL", ["wahoo"], "ECF", STU, "Named by TCPalm for an eight-wahoo day, February 2024." + NOWIN, "high"),
    "roger_montz": ("Capt. Roger Montz", "offshore captain", "Runs out of Sebastian Inlet, FL", ["swordfish"], "ECF", SPACE, "Coastal Angler Magazine story of one trip, 2018. The tactics are in the writer's words.", "medium"),
    "adam_jeffrey": ("Capt. Adam Jeffrey", "charter captain (Reel Dream)", "Port Canaveral, FL", ["yellowfin_tuna"], "ECF", SPACE, "Quoted at length in Sport Fishing, 2026." + NOWIN, "high"),
    "keith_lawhun": ("Capt. Keith Lawhun", "captain (Barely Rigged, in 2000)", "Ponce Inlet to Fort Pierce, FL, in 2000", ["yellowfin_tuna"], "ECF", SPACE, "Florida Sportsman, 2000. Not known whether still fishing.", "medium"),
    "dave_rogers": ("Dave Rogers", "offshore angler (in 2000)", "Ponce Inlet, FL, in 2000", ["yellowfin_tuna"], "ECF", PONCE, "Florida Sportsman, 2000. The page does not call this person a captain.", "medium"),
    "maccabee_herman": ("Maccabee Herman", "tournament kingfish angler (Macdaddy)", "Not given", ["king_mackerel"], "ECF", STU, "Florida Sportsman names the boat as winner at Fort Pierce, spring 2025.", "high"),
    "dustin_jones": ("Dustin Jones", "boat owner and captain (Mo Money)", "Grant, FL", ["yellowfin_tuna"], "ECF", SPACE, "Florida Sportsman names the boat as top boat at Port Canaveral, spring 2025.", "high"),
    "hank_baron": ("Hank Baron", "boat owner (Reef Thief)", "Grant, FL", ["gag"], "ECF", SPACE, "Florida Sportsman: the boat had the winning gag at Sebastian, 2025.", "high"),
    "michael_lauer": ("Michael Lauer", "redfish tour angler", "Port Charlotte, FL", ["red_drum"], "ECF", SPACE, "Winner at Titusville, February 2020, in the tour's release. Not a local guide.", "high"),
}
IFA = "https://huntinglife.com/?p=306419"
# the win, read in the event's own release or a published result: event, year, fish, source id or link, note
WINS = {
    "nathaniel_lemmon": ("IFA Redfish Tour, Titusville", 2014, "red_drum", "https://outdoorhub.com/?p=373853", "First with Patrick Rood, 14.75 lb. Same name, home water and hometown as the Ponce Inlet guide."),
    "michael_lauer": ("IFA Redfish Tour, Titusville", 2020, "red_drum", IFA, "First with Jessie Craddock."),
    "maccabee_herman": ("Fort Pierce Kingfish Invitational", 2025, "king_mackerel", None, "Year taken from the page's publication date."),
    "dustin_jones": ("Otherside Invitational, Port Canaveral, top boat", 2025, "yellowfin_tuna", None, "Year taken from the page's publication date."),
    "hank_baron": ("Sebastian Bluewater Open, gag", 2025, "gag", "ecse_fs_tourn_sep2025", "50.88 lb. Year taken from the page's publication date."),
}
POSTERS = {
    "tcp_ed_killer": ("Ed Killer", "tcpalm", STU, ["ECF", "SE"], "Outdoors columnist, Treasure Coast Newspapers."),
    "cs_steve_waters": ("Steve Waters", "coastal_star", PB, ["SE"], "Outdoors writer, byline in The Coastal Star."),
}
R = "Opened by the page reader on Dec 29, 2026 without a refusal. Terms page not read. Facts only, in our own words."
COMMUNITIES = {
    "tcpalm": ("Treasure Coast Newspapers (TCPalm), columns carried by AOL", "magazine", "https://www.tcpalm.com/", STU, ["ECF", "SE"]),
    "coastal_star": ("The Coastal Star (Palm Beach County)", "magazine", "https://thecoastalstar.com/", PB, ["SE"]),
}
# science and survey sources for the cards: title, link, kind, how much was read, note
LINK = "https://consensus.app/papers/details/"
SCIENCE = {
    "ecs_tremain2004": ("Tremain, Harnden & Adams 2004. Movements of sportfish between the Kennedy Space Center no-take waters and the lagoon around them. Fishery Bulletin", "https://corpora.tika.apache.org/base/docs/govdocs1/490/490190.pdf", "paper", "part", "Archive copy of the paper, relevant parts read twice Dec 29, 2026."),
    "ecs_tremain1995": ("Tremain & Adams 1995. Seasonal fish catches in gill nets, northern Indian River Lagoon. Bulletin of Marine Science", "https://www.vliz.be/imisdocs/publications/ocrd/299044.pdf", "paper", "part", "Netted 1990-1993, before the big seagrass losses."),
    "ecs_snelson1979": ("Snelson 1979. Fish survey of the lagoons around Kennedy Space Center. NASA report CR-163122", "https://ntrs.nasa.gov/api/citations/19800020438/downloads/19800020438.pdf", "report", "part", "Old: fish were counted in the 1970s."),
    "ecs_boem2022": ("BOEM 2022-018. Fish and sea turtles on the Canaveral shoals, tracked with tags", "https://espis.boem.gov/final%20reports/BOEM_2022-018.pdf", "report", "part", "Front and last parts read."),
    "ecs_barbieri2003": ("Barbieri & Colvocoresses 2003. Southeast Florida reef fish, five year report (SEDAR51-RD-20)", "https://sedarweb.org/documents/sedar-51-rd-20-southeast-florida-reef-fish-abundance-and-biology-five-year-performance-report", "report", "part", "Diet results are called preliminary."),
    "ecs_kilfoyle2017": ("Kilfoyle et al. 2017. Southeast Florida reef fish dives 2012-2016", "https://floridadep.gov/sites/default/files/SEFCRI_FIA_5_Year_Summary_%20Report-FINAL_1.pdf", "report", "part", "Mutton part read twice."),
    "ecs_noaaocul": ("NOAA Ocean Exploration 2001. Gag and scamp on the Oculina reefs", "https://oceanexplorer.noaa.gov/explorations/islands01/background/islands/media/ocu_groupers.html", "agency", "yes", "Short caption page."),
    "ecs_robillard2007": ("Robillard et al. 2007. Bluefish spawning along the East Coast", LINK + "w:bd16b0ec-452c-4c9f-8147-a1fc8510dcd9/", "paper", "part", "Abstract, saved Dec 25, 2026."),
    "ecs_runde2019": ("Runde et al. 2019. Survival of released gray triggerfish", LINK + "w:b0334195-5d7c-48cc-b587-fdd31d690ba8/", "paper", "part", "Abstract, saved Dec 25, 2026."),
    "ecs_boucek2022": ("Boucek et al. 2022. Ten years of tagged permit in Florida", LINK + "w:06560204-95cf-4c3e-886c-5e7ad8ea595c/", "paper", "part", "Abstract, saved Dec 25, 2026."),
    "ecs_johnson1991": ("Johnson & Funicelli 1991. Red drum spawning in Mosquito Lagoon", LINK + "w:11030424-f6c2-4491-91d3-d938d00fcb4d/", "paper", "part", "Abstract, saved Dec 25, 2026. One fall."),
}
EC, SE, MI = ["ECF"], ["SE"], ["SE", "MIAMI"]
WIN = [12, 1, 2]
SH, MG, HO, PE, WA, SW, MA, YF, BL = "sheepshead", "gray_snapper", "hogfish", "permit", "wahoo", "swordfish", "dolphinfish", "yellowfin_tuna", "bluefish"
MU, LA, GT, BD, RD, GG, BG = "mutton_snapper", "lane_snapper", "gray_triggerfish", "black_drum", "red_drum", "gag", "black_grouper"
# fish, list, regions, months, text, sources
G = [
    # Space Coast, bays and inlets
    (SH, "look", EC, [12, 1], "Ponce Inlet jetties, and docks and bridges on the Halifax and Indian River.", ["ecse_dbnj_whiting_season"]),
    (SH, "look", EC, [1], "The ends of the inlet jetties, and the ends of docks on a cool day.", ["ecse_killer_2024_01", "ecse_killer_dock_croaker"]),
    (SH, "catch", EC, [12, 1, 2], "A fiddler crab on a jig head, or fresh shrimp on a sliding sinker rig. At the jetties, sand fleas and small shrimp work too.", ["ecse_dbnj_2023_02_10", "ecse_dbnj_2023_12_29"]),
    (SH, "why", EC, None, "Winter and early spring are when tagged fish from the Kennedy Space Center lagoon turned up at the inlets. Only 8 fish.", ["ecs_tremain2004"]),
    (BL, "catch", EC, [1], "From the end of a jetty: a shiny jig, wound back fast.", ["ecse_killer_2024_01"]),
    ("spanish_mackerel", "catch", EC, [1], "From the end of a jetty: a shiny jig, wound back fast. The writer says only mackerel.", ["ecse_killer_2024_01"]),
    ("southern_flounder", "look", EC, [10, 11], "Sebastian Inlet: drift the first and last hour of the tide, or anchor west of the bridge with a mullet or killifish on the bottom.", ["ecse_sargeant_sebastian_1999"]),
    ("southern_flounder", "catch", EC, [1], "Fort Pierce jetty, inshore of the spur: live shrimp or mud minnows. Most are small, a writer says.", ["ecse_killer_2022_01"]),
    ("southern_kingfish", "look", EC, [12], "From a boat off Ponce Inlet: the reefs close to the beach, more than the river.", ["ecse_dbnj_whiting_season"]),
    ("southern_kingfish", "year", EC, [12, 1, 2, 3], "In a 1970s count near Merritt Island, grown fish were more numerous in winter and early spring.", ["ecs_snelson1979"]),
    (BD, "catch", EC, WIN, "Ponce Inlet jetties and bridges: half a blue crab, a shrimp or sand fleas on the bottom.", ["ecse_dbnj_2023_12_29", "ecse_dbnj_whiting_season", "ecse_dbnj_2023_02_24"]),
    (BD, "why", EC, None, "They crush clams and mussels: every stomach checked near Merritt Island held shell.", ["ecs_snelson1979"]),
    (RD, "when", EC, [9, 10, 11], "Try the inlets. Catches of tagged reds there peaked in these months.", ["ecs_tremain2004"]),
    (RD, "why", EC, None, "Off Cape Canaveral, about half the tagged big reds went between the shoals and the offshore reefs, most often in spring.", ["ecs_boem2022"]),
    (RD, "catch", EC, WIN, "Cold front and low water: find the school and let a soft plastic shrimp or crab lie still. It won at Titusville in February 2020.", ["ecse_ifa_titusville_2020"]),
    ("tripletail", "year", EC, WIN, "A federal study calls Cape Canaveral an important winter home for them.", ["ecs_boem2022"]),
    ("tarpon", "look", EC, None, "Tagged tarpon ranged all over the Canaveral shoals, from the beach to the offshore reefs.", ["ecs_boem2022"]),
    ("crevalle_jack", "year", EC, [6, 7, 8, 9, 10, 11], "Net catches in the northern Indian River Lagoon peaked in summer or fall. There were often none in winter and spring.", ["ecs_tremain1995"]),
    # Space Coast, offshore
    (WA, "look", EC, [1], "Off Sebastian, the bigger peaks in 240-260 ft, a captain says.", ["ecse_wildey_2021_01"]),
    (WA, "look", EC, [8], "Several came from only 80-120 ft off Fort Pierce in August 2021.", ["ecse_hester_2021_08"]),
    (WA, "look", EC, [12], "Any edge where green water turns clear blue-green. A degree or two of temperature change makes it better.", ["ecse_wildey_2025_12"]),
    (WA, "catch", EC, [1], "Wahoo lures at 12-14 knots on 7 ft of No. 10 wire. When one hits, keep the boat moving.", ["ecse_wildey_2021_01"]),
    (WA, "catch", EC, [2], "Live blue runners: one Fort Pierce charter boated eight that way on a February day in 2024.", ["ecse_killer_2024_02"]),
    (WA, "catch", EC, [4, 5], "While you troll for mahi, keep one ballyhoo down 40-60 ft on wire.", ["ecse_wildey_2021_04", "ecse_killer_late_may"]),
    (SW, "look", EC, [8], "One Sebastian crew runs about 40 miles to the middle of the Gulf Stream and drops in 1,500 ft.", ["ecse_montz_sword"]),
    (SW, "catch", EC, None, "Foot-long belly strips of bonito, mahi or wahoo, 10 lb of lead and lights up the line. It can take all day to get one bite.", ["ecse_montz_sword"]),
    (YF, "look", EC, [3, 4, 5, 6], "East side of the Gulf Stream, 66 to 80 miles out of Port Canaveral. Find the temperature change, then birds packed low on the radar.", ["ecse_jeffrey_yft"]),
    (YF, "year", EC, [3, 4], "A Canaveral captain says the bite starts in March, in the warmer water on the Stream's east edge, 76-81°F.", ["ecse_jeffrey_yft"]),
    (YF, "year", EC, [7, 8], "In 2000 a captain called mid-July to mid-August the best shot at big ones, 60 to 90 lb.", ["ecse_bolin_yft"]),
    (YF, "catch", EC, None, "Put lures out a quarter mile before the birds. Work the front edge of the school and never troll through it.", ["ecse_bolin_yft"]),
    (YF, "when", EC, None, "The schools bunch tighter later in the day, so don't go home early.", ["ecse_jeffrey_yft"]),
    (MA, "look", EC, [4, 5], "The first color and temperature change past 120 ft. Where two currents meet is best.", ["ecse_wildey_2022_04"]),
    (MA, "look", EC, [6], "Many came from 140-180 ft off Port Canaveral in June 2026. Some school fish come in to the 80-90 ft reefs.", ["ecse_cameron_2026_06", "ecse_wildey_2022_06"]),
    (MA, "look", EC, [1], "Off Sebastian, the peaks in 240-260 ft and wherever blue water meets green.", ["ecse_wildey_2021_01"]),
    ("blackfin_tuna", "look", EC, [1], "North of Sebastian Inlet: current edges in 120-180 ft.", ["ecse_killer_2024_01"]),
    (LA, "look", EC, [12, 1, 4, 5], "The 80 and 90 ft reefs. In April, artificial reefs in 45-75 ft too.", ["ecse_wildey_2025_12", "ecse_wildey_2021_01", "ecse_wildey_2022_04", "ecse_wildey_2022_05"]),
    (MU, "look", EC, [12, 1, 6], "Reefs in 80-90 ft off Sebastian, and 90-150 ft out of Fort Pierce in December.", ["ecse_wildey_2021_01", "ecse_wildey_2022_06", "ecse_samuel_2026_12"]),
    (MU, "catch", EC, None, "Live bait and light fluorocarbon get more bites. Out of Fort Pierce, live shrimp or cut bait.", ["ecse_wildey_2022_06", "ecse_samuel_2026_12"]),
    (MG, "look", EC, [12, 1, 4, 5, 6], "Reefs in 60-90 ft off Sebastian. In April, artificial reefs from 45 ft.", ["ecse_wildey_2025_12", "ecse_wildey_2022_04", "ecse_wildey_2022_05", "ecse_wildey_2022_06"]),
    (MG, "catch", EC, None, "Light fluorocarbon and live bait get more bites. Out of Fort Pierce, live shrimp or cut bait in 90-150 ft.", ["ecse_wildey_2022_06", "ecse_samuel_2026_12"]),
    (GT, "look", EC, [12, 4, 5], "Reefs in 65-90 ft off Sebastian. They usually bite well as the water cools in December.", ["ecse_wildey_2025_12", "ecse_wildey_2021_04", "ecse_wildey_2022_05"]),
    (GG, "look", EC, [5], "160-200 ft off Fort Pierce in May, with dead sardines or cut grunts.", ["ecse_killer_late_may"]),
    (GG, "bigger", EC, None, "The 50 lb winner at Sebastian in 2025 ate a live 6 in reef fish caught that morning.", ["ecse_fs_tourn_sep2025"]),
    (GG, "year", EC, [2, 3], "Big groups gather to spawn on the deep Oculina coral. Those reefs are protected, so check the closed area before you go.", ["ecs_noaaocul"]),
    ("greater_amberjack", "look", EC, [5], "The same 160-200 ft spots that hold grouper off Indian River County.", ["ecse_killer_grouper"]),
    ("golden_tilefish", "look", EC, None, "About 15 miles off Fort Pierce. Start on a flat area in 500-700 ft, where the depth lines are far apart.", ["ecse_wickstrom_tile"]),
    ("king_mackerel", "bigger", EC, [4], "Big fish eat big bait: the 60 lb winner at Fort Pierce in 2025 took a bait on the long kite line.", ["ecse_fs_insider_apr2025"]),
    # Southeast, reefs and wrecks
    (HO, "look", SE, [5], "Off Boca and Deerfield, divers work the shore side of the third reef, 50-65 ft, and wrecks in about 65 ft.", ["ecse_cs_grouper_hogfish_2024"]),
    (HO, "look", SE, None, "Divers: check behind sea fans. A hogfish tries to hide there when you come close.", ["ecse_cs_grouper_hogfish_2024"]),
    (HO, "catch", SE, None, "They do bite: live shrimp on the wrecks in winter, or dead sardines and squid. Other fish usually get there first, so few are caught on a hook.", ["ecse_sws_reefwreck", "ecse_pk_hogfish_2019", "ecse_cs_grouper_hogfish_2024"]),
    (MG, "look", MI, None, "Right on top of the wreck, a Miami captain says.", ["ecse_sws_reefwreck"]),
    (MG, "catch", MI, WIN, "Wrecks: a live shrimp on a 6/0 circle hook with 6 ft of 30 lb leader. Use the lightest sinker that still holds bottom.", ["ecse_sws_reefwreck"]),
    (MG, "wants", SE, None, "On southeast Florida reefs they ate small fish, crabs and shrimp, taken on or close to the reef.", ["ecs_barbieri2003"]),
    (PE, "look", MI, None, "Wrecks that stand high off the bottom.", ["ecse_sws_reefwreck"]),
    (PE, "catch", MI, None, "Live crabs. Wrecks are best in summer and fall and can still be good in winter. Florida permit wrecks are often in 20-80 ft.", ["ecse_fsf_permit_2024"]),
    (PE, "look", ["MIAMI"], [11, 12, 1, 2, 3], "Government Cut in the cooler months, when a strong tide sweeps crabs through. They are hard to pin down there.", ["ecse_fsf_permit_2024"]),
    (PE, "follows", ["ECF", "SE"], None, "They seldom go to the Keys: of 28 tagged fish caught again, only two had crossed between the two areas.", ["ecs_boucek2022"]),
    (BG, "look", SE, [5], "Wrecks in 75-120 ft off Pompano Beach, and deeper ones out to 240 ft.", ["ecse_cs_grouper_hogfish_2024"]),
    (BG, "catch", MI, None, "Set up so the bait lands on the side of the wreck the current hits first. On a bite, give no line.", ["ecse_sws_reefwreck", "ecse_pk_hogfish_2019"]),
    (GG, "look", SE, [5], "Wrecks in 75-120 ft off Pompano Beach.", ["ecse_cs_grouper_hogfish_2024"]),
    (GG, "look", MI, [11], "After a cold front, patch reefs in 12-30 ft where ballyhoo pile up. Fish a live ballyhoo.", ["ecse_pk_patch_2020"]),
    ("red_grouper", "look", SE, [5], "As shallow as 30-40 ft off Pompano Beach: rock piles, ledges, grass patches and wrecks.", ["ecse_cs_grouper_hogfish_2024"]),
    (MU, "wants", SE, None, "They feed most on sand and broken bottom off the reef: small fish, swimming crabs and mantis shrimp.", ["ecs_barbieri2003"]),
    (MU, "look", SE, None, "Of the reefs divers checked from Miami to Stuart, those past about 33 ft off northern Palm Beach County had the most.", ["ecs_kilfoyle2017"]),
    (LA, "look", SE, None, "Try the sand beside the reef as well as the reef. Lanes fed there more than mangrove snapper did.", ["ecs_barbieri2003"]),
    ("cobia", "look", SE, [3], "Off Lake Worth Inlet, divers drifting 100-120 ft saw a bull shark 65 ft down with 30 cobia behind it.", ["ecse_fs_cobia_bulls_2014"]),
    ("crevalle_jack", "look", SE, [12, 1, 2, 3], "Schools of 15-40 lb fish pass Palm Beach, sometimes within 1,000 yards of the sand.", ["ecse_fs_bigjacks_2020"]),
    ("crevalle_jack", "catch", SE, None, "A big one is too strong to stop at first. Let it run and tire, then put the pressure on.", ["ecse_fs_bigjacks_2020"]),
    ("little_tunny", "catch", SE, [6, 7, 8], "Off Jupiter: chum with glass minnows, then cast a fly that looks like one.", ["ecse_fs_bonito_2016"]),
    # Southeast, bays and beaches
    (SH, "look", SE, None, "Stuart: the Roosevelt Bridge, and docks and bridges in Martin County.", ["ecse_killer_dock_croaker", "ecse_killer_2024_01"]),
    (SH, "catch", SE, [1], "A jig tipped with shrimp, at docks and bridges or over Jupiter's grass flats in 2-7 ft. Look for bait first.", ["ecse_killer_2024_01", "ecse_korczynski_2021_01"]),
    (BD, "look", SE, None, "Stuart: the Roosevelt Bridge.", ["ecse_killer_dock_croaker"]),
    (BD, "catch", SE, [1], "A jig tipped with shrimp at Martin County docks and bridges.", ["ecse_killer_2024_01"]),
    (BL, "look", SE, [12], "Jupiter flats and channel edges. Find birds or a school of bait first, then free-line a live shrimp.", ["ecse_korczynski_2020_12"]),
    (BL, "catch", SE, [11, 12, 1, 2, 3], "From Martin County beaches: a large spoon, a topwater plug or a fast jig.", ["ecse_killer_martin_surf"]),
    ("spanish_mackerel", "look", MI, [12, 1, 2, 3], "20-40 ft off the beach is best, a Miami captain says. They range from inside the inlets out to 90 ft.", ["ecse_spanish_holidays"]),
    ("florida_pompano", "catch", SE, None, "Martin County surf: a two-hook rig with small baits, such as clam strips, shrimp pieces or sand fleas.", ["ecse_killer_martin_surf"]),
    ("florida_pompano", "when", SE, None, "Martin County surf: the incoming tide and the start of the outgoing.", ["ecse_killer_martin_surf"]),
    ("southern_kingfish", "catch", SE, None, "Martin County surf: a two-hook rig with small baits, such as clam strips, shrimp pieces or sand fleas.", ["ecse_killer_martin_surf"]),
    # both
    (BL, "year", ["ECF", "SE"], [3, 4], "Females ready to spawn were found off Florida in these months.", ["ecs_robillard2007"]),
    (GT, "release", ["ECF", "SE"], None, "Many let-go triggerfish die. One study puts it at about 1 in 3 living in Florida.", ["ecs_runde2019"]),
]
SLOW = [
    (YF, EC, "No birds on the radar? Move on. No birds, no tuna, a Canaveral captain says.", ["ecse_jeffrey_yft"]),
    (GT, EC, "Mahi haven't shown up yet in April? Drop to the bottom in 85-90 ft for triggerfish until they do.", ["ecse_wildey_2021_04"]),
    (RD, EC, "Cold front and low water? Stop moving the lure. Let a soft plastic lie still beside the school.", ["ecse_ifa_titusville_2020"]),
]
GEAR = ("rod", "reel", "main_line", "leader", "hook", "weight", "lure_or_bait", "other")
FILES = ("expert-tips.json", "community-tips.json", "source-reviews.json", "fish-guide.json", "slow-bite.json")


def main():
    data = {n: json.load(open(os.path.join(ROOT, "data", n), encoding="utf-8")) for n in FILES}
    before = json.dumps(data)
    lib, com, reviews, guide, slow = (data[n] for n in FILES)
    new = json.load(open(os.path.join(HERE, "tips.json"), encoding="utf-8"))
    src = new["sources"]

    def add(items, fresh):
        have = {x["id"] for x in items}
        items.extend(x for x in fresh if x["id"] not in have)

    first, people_on = {}, {}
    for t in new["tips"]:
        first.setdefault(t["who"], src[t["src"]]["url"])
        people_on.setdefault((t["src"], t["community"]), []).append(t["who"])
    uniq = lambda v: list(dict.fromkeys(v))
    link = lambda u: src[u]["url"] if u in src else u
    add(lib["experts"], [{"id": i, "name": n, "role": role, "home_port": port, "known_for": known, "region_ids": [reg], "links": [{"label": "article", "url": first[i]}], "identity_confidence": sure,
                          "identity_note": note, "city": city, "permission": ASK, "owner_review": None} for i, (n, role, port, known, reg, city, note, sure) in PEOPLE.items()])
    for i, (event, year, fish, url, note) in WINS.items():
        e = next(e for e in lib["experts"] if e["id"] == i)
        if not any(w["event"] == event and w["year"] == year for w in e.get("wins", [])):
            e.setdefault("wins", []).append({"event": event, "year": year, "species": fish, "url": link(url or "ecse_fs_insider_apr2025"), "note": note})
    e = next(e for e in lib["experts"] if e["id"] == "joe_gonzalez")
    if "2022" not in (e["identity_note"] or ""):
        e["identity_note"] = ((e["identity_note"] or "") + " Bonefish & Tarpon Trust announced his death in March 2022.").strip()
    read = "Read by page reader, Dec 29, 2026, and each tip checked again by a second reader. Limits stated there were not copied."
    source = lambda i, s, who: {"id": i, "expert_ids": uniq(who), "type": "article", "title": s["title"], "url": s["url"], "publisher": s["publisher"], "date": s["date"], "read": "full", "note": read}
    add(lib["sources"], [source(i, s, people_on[(i, False)]) for i, s in src.items() if (i, False) in people_on])
    add(com["communities"], [{"id": i, "name": n, "kind": kind, "url": url, "city": city, "region_ids": reg, "access": "ok", "terms_note": R, "note": "Used for the east coast, Dec 2026."} for i, (n, kind, url, city, reg) in COMMUNITIES.items()])
    add(com["posters"], [{"id": i, "handle": n, "name": n, "kind": "writer", "community_ids": [c], "city": city, "region_ids": reg, "links": [first[i]], "identity_confidence": "high", "identity_note": note,
                          "conflict_of_interest": None, "expert_id": None} for i, (n, c, city, reg, note) in POSTERS.items()])
    where = {**{i: p[1] for i, p in POSTERS.items()}, "fs_frank_sargeant": "florida_sportsman"}
    fresh = []
    for i, s in src.items():
        if (i, True) in people_on:
            x = source("src_" + i, s, [])
            x.pop("expert_ids")
            fresh.append({"id": x.pop("id"), "poster_ids": uniq(people_on[(i, True)]), "community_id": where[people_on[(i, True)][0]], **x})
    add(com["sources"], fresh)
    for i, s in src.items():
        reviews["sources"].setdefault(i, {"title": f"{s['publisher']}: {s['title']}", "url": s["url"], "kind": "magazine", "read": "yes", "area": "florida"})
    for i, (title, url, kind, how, note) in SCIENCE.items():
        reviews["sources"].setdefault(i, {"title": title, "url": url, "kind": kind, "read": how, "area": "florida", "note": note})

    def tip(t, extra):
        d = t["depth_ft"]
        return {"id": t["id"], **extra, "species": t["species"], "regions": t["regions"], "where_note": t["where_note"], "months": t["months"], "category": t["category"], "summary": t["summary"], "claim": t["claim"],
                "quote": None, "gear": None, "depth_ft": d, "evidence": t["evidence"], "review": {"status": t["status"], "note": t["note"], "last_checked": DAY},
                "verification": {"science_support": t["science"], "supported_by": t["supported_by"], "contradicted_by": []}}

    add(lib["tips"], [{**tip(t, {"expert_id": t["who"], "source_ids": [t["src"]]}), "timestamp": None} for t in new["tips"] if not t["community"]])
    fresh = []
    for t in new["tips"]:
        if t["community"]:
            x = tip(t, {"poster_id": t["who"], "source_ids": ["src_" + t["src"]]})
            x.update(water_temp_f=None, troll_knots=None, report_date=src[t["src"]]["date"], replies_agree=None, replies_disagree=None, note=None)
            x["verification"]["catch_log"] = None
            fresh.append(x)
    add(com["tips"], fresh)

    def line(rows, e):
        if not any(x["text"] == e["text"] and x.get("regions") == e.get("regions") for x in rows):
            rows.append(e)

    for fish, key, reg, months, text, s in G:
        assert not [x for x in s if x not in reviews["sources"]], s
        line(guide["fish"][fish].setdefault(key, []), {**({"months": months} if months else {}), "regions": reg, "text": text, "src": s})
    for fish, reg, text, s in SLOW:
        line(slow["slow"].setdefault(fish, []), {"regions": reg, "text": text, "src": s})
    print(f"{len(PEOPLE)} people, {len(new['tips'])} tips, {len(G)} card lines, {len(SLOW)} slow-bite lines;", "files changed" if json.dumps(data) != before else "nothing new")
    if json.dumps(data) != before:
        for name, d in data.items():
            path = os.path.join(ROOT, "data", name)
            with open(path, encoding="utf-8") as f:
                end = "\n" if f.read().endswith("\n") else ""
            with open(path, "w", encoding="utf-8") as f:
                f.write(json.dumps(d, indent=1, ensure_ascii=False) + end)


if __name__ == "__main__":
    main()
