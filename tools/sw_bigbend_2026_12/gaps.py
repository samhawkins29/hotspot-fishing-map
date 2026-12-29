#!/usr/bin/env python3
"""Second round for St. Marks to Naples (Samuel, Dec 29, 2026, voice: "the same stuff we have for Jacksonville. Throughout the whole Florida and Gulf Coast",
"we need to go back and forth and fill all the gaps").

  python3 -I tools/sw_bigbend_2026_12/gaps.py       then the builds in README.md

Safe to run again: it takes its own rows out first and puts them back, so after a conflict take main's copy of the data files and run it once more.
Edit the rows here, not in the JSON. It writes:
  expert-tips.json      people, sources and tips, ids with _gap2_
  source-reviews.json   the pages, ids gap2_*
  fish-guide.json       card lines (every line here names a gap2_ or oisst_mrip source, or carries "round": "gap2")
  slow-bite.json        slow-bite lines
  inshore-rules.json    why_by_region for SW and BIGBEND
  hotspot-rules.json    tripletail's water temperature band in the Southwest (see water_temp.py)
Every row was read twice on its page through a page reader, the second time for the exact words. No size, bag or season limits, no private spots.
"""
import json
import os

import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DAY, TAG = "2026-12-29", "gap2"
BB, SW, MG = "BIGBEND", "SW", "MIDGROUNDS"
ISL, HM, FS = "https://www.islander.org/", "https://www.hubbardsmarina.com/", "https://www.floridasportsman.com/editorial/"
NNF = "https://www.naturalnorthflorida.com/blog/"

# id -> (kind for the grade, title, url, publisher, date, people)
PAGES = {
    "warr_best": ("charter", "Best time to fish Crystal River (Capt. Nick Warrington)", "https://www.highoctanefishing.com/best-time-to-fish-crystal-river-florida", "High Octane Fishing", "2024-08-26", ["nick_warrington"]),
    "warr_fall": ("charter", "Fall fishing in Crystal River (Capt. Nick Warrington)", "https://www.highoctanefishing.com/fall-fishing-in-crystal-river-florida", "High Octane Fishing", "2025-08-14", ["nick_warrington"]),
    "warr_mar": ("charter", "Crystal River fishing report, March 2024 (Capt. Nick Warrington)", "https://www.highoctanefishing.com/crystal-river-fishing-report-march-2024", "High Octane Fishing", "2024-03-28", ["nick_warrington"]),
    "tt_cobia": ("magazine", "Natural North Florida: Big Bend cobia (Capt. Tommy Thompson)", NNF + "lets-go-fishing-on-floridas-big-bend-lesson-1-cobia/", "Natural North Florida", "2020-06-17", ["tommy_thompson"]),
    "tt_summer": ("magazine", "Natural North Florida: summer fishing at Cedar Key (Capt. Tommy Thompson)", NNF + "sizzlin-summertime-fishing-cedar-key-levy-county-florida/", "Natural North Florida", "2016-06-28", ["tommy_thompson"]),
    "tt_mack": ("magazine", "Natural North Florida: the mackerel are coming (Capt. Tommy Thompson)", NNF + "the-mackerel-are-coming-the-mackerel-are-coming/", "Natural North Florida", "2016-03-03", ["tommy_thompson"]),
    "tt_dog": ("magazine", "Natural North Florida: the Dog Head, Taylor County (Capt. Tommy Thompson)", NNF + "fish-natural-north-floridas-dog-head-in-taylor-county-gulf-waters/", "Natural North Florida", "2015-10-29", ["tommy_thompson"]),
    "tt_reef": ("magazine", "Natural North Florida: reef fish close in, Keaton Beach to St. Marks (Capt. Tommy Thompson)", NNF + "fin-fishing-options-bay-scalloping-floridas-natural-north-florida-gulf-coast/", "Natural North Florida", "2016-06-28", ["tommy_thompson"]),
    "gofc": ("magazine", "Gainesville Offshore Fishing Club: sheepshead primer (Capt. Russ Roy)", "https://gofc.us/targeted-species/sheepshead/", "Gainesville Offshore Fishing Club", "2008-04-01", ["russ_roy"]),
    "hag_0922": ("store", "Sea Hag Marina, Steinhatchee: February 2022 report (Capt. Rick Davidson)", "https://seahag.com/february-2022-fishing-report-and-march-forecast/", "Sea Hag Marina", "2022-02-28", ["rick_davidson"]),
    "hag_0909": ("magazine", "Sea Hag Marina, Steinhatchee: captains' reports, September 2009", "https://seahag.com/report0909.htm", "Sea Hag Marina", "2009-09-01", ["brian_smith"]),
    "hag_1011": ("magazine", "Sea Hag Marina, Steinhatchee: captains' reports, October 2011", "https://seahag.com/report1011.htm", "Sea Hag Marina", "2011-10-01", ["brian_smith", "steve_hart", "steve_rassel"]),
    "hag_0512": ("magazine", "Sea Hag Marina, Steinhatchee: captains' reports, May 2012", "https://seahag.com/report0512.htm", "Sea Hag Marina", "2012-05-01", ["brian_smith", "steve_hart"]),
    "argiro": ("magazine", "Florida Sport Fishing: permit on Florida's Gulf Coast (Capt. Chris Argiro)", "https://www.floridasportfishing.com/offshore/targeting-permit-on-florida-s-gulf-coast/article_0e8856c6-9878-11ee-95bf-37481c052bbe.html", "Florida Sport Fishing", "2023-12-11", ["chris_argiro"]),
    "gallagher": ("magazine", "Sport Fishing: southwest Florida's offshore wrecks (Capt. Ross Gallagher)", "https://www.sportfishingmag.com/kayak-fish-southwest-floridas-offshore-wrecks-from-mini-mothership/", "Sport Fishing", "2019-02-25", ["ross_gallagher"]),
    "geraghty": ("magazine", "Florida Sportsman: permit on the wrecks (Capt. Will Geraghty, Naples)", FS + "permit-on-the-wrecks/397225", "Florida Sportsman", "2012-02-24", ["will_geraghty"]),
    "farner": ("magazine", "Florida Sport Fishing: Gulf Coast African pompano (Capt. Ryan Farner)", "https://www.floridasportfishing.com/offshore/gulf-coast-african-pompano/article_29d933aa-f8db-11ee-b6a6-cbfb67cc9f0c.html", "Florida Sport Fishing", "2024-04-23", ["ryan_farner"]),
    "trigger": ("magazine", "Florida Sportsman: triggerfish (Capts. Brent Gaskill, Dave Zalewski and Sam Maisano)", FS + "tips-for-targeting-triggerfish/397790", "Florida Sportsman", "2023-03-14", ["brent_gaskill", "dave_zalewski", "sam_maisano"]),
    "isl_1801": ("magazine", "The Islander, Anna Maria: captains' reports, January 16, 2018", ISL + "2018/01/careful-timing-can-put-you-on-the-trail-of-fish/", "The Anna Maria Islander", "2018-01-16", ["jason_stock", "aaron_lowman", "david_white", "warren_girle"]),
    "isl_1805": ("magazine", "The Islander, Anna Maria: captains' reports, May 2018", ISL + "2018/05/endless-fishing-possibilities-await-anglers-in-may/", "The Anna Maria Islander", "2018-05-01", ["david_white", "jason_stock", "aaron_lowman"]),
    "isl_1807": ("magazine", "The Islander, Anna Maria: captains' reports, July 16, 2018", ISL + "2018/07/summertime-pattern-settles-in-produces-stellar-fishing/", "The Anna Maria Islander", "2018-07-16", ["warren_girle", "danny_stasny"]),
    "isl_2011": ("magazine", "The Islander, Anna Maria: captains' reports, November 10, 2020", ISL + "2020/11/fish-offshore-with-calm-winds-inshore-when-it-whips-up/", "The Anna Maria Islander", "2020-11-10", ["david_white", "jason_stock", "aaron_lowman"]),
    "isl_2301": ("magazine", "The Islander, Anna Maria: captains' reports, January 17, 2023", ISL + "2023/01/seize-the-moment-head-to-the-gulf-for-a-variety-of-species/", "The Anna Maria Islander", "2023-01-17", ["danny_stasny", "jason_stock", "warren_girle"]),
    "isl_2301b": ("magazine", "The Islander, Anna Maria: captains' reports, January 24, 2023", ISL + "2023/01/venture-into-the-gulf-for-pelagic-consistency-variety/", "The Anna Maria Islander", "2023-01-24", ["jason_stock", "warren_girle"]),
    "isl_2512": ("magazine", "The Islander, Anna Maria: captains' reports, December 30, 2025", ISL + "2025/12/changes-in-fishing-tactics-temps-ring-in-the-new-year/", "The Anna Maria Islander", "2025-12-30", ["david_white", "johnny_mattay"]),
    "hub_nov": ("charter", "Hubbard's Marina fishing report, November 8, 2025", HM + "hubbards-marina-fishing-report-11-8-25/", "Hubbard's Marina", "2025-11-08", ["dylan_hubbard"]),
    "hub_may": ("charter", "Hubbard's Marina fishing report, May 9, 2026", HM + "hubbards-marina-fishing-report-5-9-26/", "Hubbard's Marina", "2026-05-09", ["dylan_hubbard"]),
    "russell_oct": ("magazine", "Capt. Bill Russell: off the beaches, October 2025", "https://www.pineisland-eagle.com/opinion/local-columns/2025/10/on-the-water-there-was-good-fishing-action-off-the-beaches/", "Breeze Newspapers", "2025-10-28", ["bill_russell"]),
    "russell_feb": ("magazine", "Pine Island Eagle: Capt. Bill Russell, February 2025", "https://www.pineisland-eagle.com/sports/local-sports-recreation/2025/02/on-the-water-it-was-another-warm-week-of-fishing-across-southwest-florida/", "Pine Island Eagle", "2025-02-19", ["bill_russell"]),
    "russell_aug": ("magazine", "Cape Coral Breeze: Capt. Bill Russell, August 2026", "https://www.capecoralbreeze.com/sports/sports-columns/2026/08/28/on-the-water-with-capt-bill-russell-it-was-another-week-of-typical-summer-fishing/", "Cape Coral Breeze", "2026-08-28", ["bill_russell"]),
    "patch": ("magazine", "Bradenton Patch: blues and pompano in October (Capt. Rick Grassett)", "https://patch.com/florida/bradenton/get-jazzed-about-blues-this-month", "Patch", "2011-09-30", ["rick_grassett"]),
    "gras": ("magazine", "Visit Sarasota: monthly fishing (Capt. Rick Grassett)", "https://www.visitsarasota.com/node/19051", "Visit Sarasota County", "2026-12-28", ["rick_grassett"]),
    "geroy": ("charter", "Naples and Marco fishing reports, 2015-2018 (Capt. Todd Geroy)", "https://naplesfishing.com/naples-fishing-report-marco-island-fishing-report/", "Capt. Todd Geroy", "2018-01-01", ["todd_geroy"]),
    "mark26": ("magazine", "Florida Sportsman: west central forecast (Capt. Ray Markham)", FS + "west-central-weekend-fishing-forecast/402040", "Florida Sportsman", "2026-12-01", ["ray_markham"]),
    "stam26": ("magazine", "Florida Sportsman: southwest forecast (Capt. Greg Stamper)", FS + "southwest-florida-weekend-fishing-forecast/402036", "Florida Sportsman", "2026-12-01", ["greg_stamper"]),
}
# pages read by scientists or agencies: only in source-reviews.json
SCIENCE = {
    "coleman2004": ("report", "Coleman and others 2004: Florida Middle Grounds habitat mapping and characterization", "https://repository.library.noaa.gov/view/noaa/13168/noaa_13168_DS1.pdf"),
    "clarke1986": ("paper", "Clarke 1986: reef fish of the Florida Middle Ground", "https://core.ac.uk/download/301290915.pdf"),
    "shipp1986": ("paper", "Shipp, Tyler and Jones 1986: reef fish counts by submersible on the Florida Middle Ground", "https://core.ac.uk/download/301290916.pdf"),
    "fs_middle": ("magazine", "Florida Sportsman: fishing the Florida Middle Ground (Capts. Mike Whiteman, Mark Hubbard and Angelo LoGrande)", FS + "fishing_florida_middle_ground/397090"),
    "oisst_mrip": ("survey", "NOAA dockside interviews 2005-2025 next to NOAA satellite sea temperature (OISST), worked out for this app", "https://www.ncei.noaa.gov/products/optimum-interpolation-sst"),
}
CC, G = "charter captain", "inshore guide"
# id: (name, role, home port, known for, region, city, page, how sure, why they count)
PEOPLE = {
    "nick_warrington": ("Capt. Nick Warrington", CC, "Crystal River, FL", ["hogfish", "sheepshead"], BB, "big_bend", "warr_best", "high", "Runs High Octane Fishing out of Crystal River; writes its reports."),
    "tommy_thompson": ("Capt. Tommy Thompson", "captain and writer", "Gainesville, FL", ["cobia", "spanish_mackerel"], BB, "big_bend", "tt_cobia", "high", "Licensed captain who writes the fishing column for Natural North Florida, the regional visitor group."),
    "russ_roy": ("Capt. Russ Roy", "captain, club author", "Gainesville, FL", ["sheepshead"], BB, "big_bend", "gofc", "medium", "Wrote the Gainesville Offshore Fishing Club's sheepshead primer. License not checked."),
    "rick_davidson": ("Capt. Rick Davidson", CC, "Steinhatchee, FL", ["sheepshead"], BB, "big_bend", "hag_0922", "medium", "Named by Sea Hag Marina in its reports."),
    "steve_hart": ("Capt. Steve Hart", CC, "Steinhatchee, FL", ["black_sea_bass", "greater_amberjack"], BB, "big_bend", "hag_1011", "medium", "Named by Sea Hag Marina in its reports."),
    "steve_rassel": ("Capt. Steve Rassel", CC, "Steinhatchee, FL", ["black_sea_bass"], BB, "big_bend", "hag_1011", "medium", "Named by Sea Hag Marina in its reports."),
    "chris_argiro": ("Capt. Chris Argiro", CC, "Southwest Florida", ["permit"], SW, "naples_fort_myers", "argiro", "medium", "Writes in Florida Sport Fishing under his own name. The page gives no port."),
    "ross_gallagher": ("Capt. Ross Gallagher", CC, "Southwest Florida", ["permit"], SW, "naples_fort_myers", "gallagher", "medium", "Writes in Sport Fishing magazine under his own name."),
    "will_geraghty": ("Capt. Will Geraghty", CC, "Naples, FL", ["permit"], SW, "naples_fort_myers", "geraghty", "high", "Naples charter captain writing in Florida Sportsman."),
    "ryan_farner": ("Capt. Ryan Farner", CC, "Tampa Bay, FL", ["african_pompano"], SW, "tampa_bay", "farner", "medium", "Writes in Florida Sport Fishing under his own name."),
    "brent_gaskill": ("Capt. Brent Gaskill", CC, "St. Petersburg, FL", ["gray_triggerfish"], SW, "tampa_bay", "trigger", "high", "Quoted by Florida Sportsman."),
    "dave_zalewski": ("Capt. Dave Zalewski", CC, "Madeira Beach, FL", ["gray_triggerfish"], SW, "tampa_bay", "trigger", "high", "Quoted by Florida Sportsman."),
    "sam_maisano": ("Capt. Sam Maisano", CC, "Tampa Bay, FL", ["gray_triggerfish"], SW, "tampa_bay", "trigger", "high", "Quoted by Florida Sportsman."),
    "jason_stock": ("Capt. Jason Stock", CC, "Anna Maria Island, FL", ["greater_amberjack", "blackfin_tuna", "permit"], SW, "tampa_bay", "isl_2301", "medium", "Quoted for years by the Anna Maria Islander."),
    "danny_stasny": ("Capt. Danny Stasny", CC, "Anna Maria Island, FL", ["white_grunt", "african_pompano"], SW, "tampa_bay", "isl_2301", "medium", "Quoted for years by the Anna Maria Islander."),
    "warren_girle": ("Capt. Warren Girle", G, "Anna Maria Island, FL", ["crevalle_jack", "spanish_mackerel"], SW, "tampa_bay", "isl_1807", "medium", "Quoted for years by the Anna Maria Islander."),
    "david_white": ("Capt. David White", G, "Anna Maria Island, FL", ["florida_pompano", "little_tunny"], SW, "tampa_bay", "isl_2011", "medium", "Quoted for years by the Anna Maria Islander."),
    "aaron_lowman": ("Capt. Aaron Lowman", G, "Anna Maria Island, FL", ["ladyfish", "florida_pompano"], SW, "tampa_bay", "isl_1801", "medium", "Quoted for years by the Anna Maria Islander."),
    "johnny_mattay": ("Capt. Johnny Mattay", CC, "Anna Maria Island, FL", ["yellowtail_snapper"], SW, "tampa_bay", "isl_2512", "medium", "Quoted by the Anna Maria Islander."),
    "bill_russell": ("Capt. Bill Russell", G, "Pine Island, FL", ["spanish_mackerel", "florida_pompano"], SW, "naples_fort_myers", "russell_feb", "high", "Writes the weekly fishing column in the Pine Island and Cape Coral papers."),
    "todd_geroy": ("Capt. Todd Geroy", G, "Naples, FL", ["florida_pompano"], SW, "naples_fort_myers", "geroy", "high", "Naples guide; writes his own reports."),
}
W = [12, 1, 2]
# Captain rows. Each is a tip and a card line: (who, slug, page, fish, region, card list, months, tip category, short name of the tip, the words, depth, said first hand?)
R = [
    # ---- Big Bend
    ("nick_warrington", "red_snapper_70_ft", "warr_best", ["red_snapper"], BB, "look", None, "depth", "Red snapper off Crystal River: 70 ft and deeper", "Off Crystal River, live bottom, wrecks and ledges in 70 ft or more. That is a run of 50 miles or so.", (70, None), 1),
    ("nick_warrington", "sheepshead_spawn_15_30", "warr_best", ["sheepshead"], BB, "year", [1, 2, 3], "location", "Crystal River sheepshead: schooled offshore in 15-30 ft, January to March", "Schooled up in the Gulf to spawn. Off Crystal River a captain fishes rock piles, wrecks and reefs in 15-30 ft; in late March 2024 they were in 30-40 ft.", (15, 40), 1),
    ("russ_roy", "sheepshead_8_50", "gofc", ["sheepshead"], BB, "look", [2, 3], "timing", "Suwannee sheepshead: males first, big females in March", "Off Cedar Key, Suwannee and Steinhatchee they move out to about 8-50 ft. Smaller males come first, bigger females in March.", (8, 50), 1),
    ("russ_roy", "sheepshead_bare_jig", "gofc", ["sheepshead"], BB, "catch", [2, 3], "rig", "Sheepshead: plain jighead and live shrimp, held at their depth", "A live shrimp on a plain jighead and 12-20 lb leader. Let it hang in the current at the depth the fish are.", None, 1),
    ("russ_roy", "sheepshead_moons", "gofc", ["sheepshead"], BB, "when", None, "timing", "Offshore sheepshead: days near the new and full moon", "Offshore in late winter, days near the new and full moon, because the tide runs harder.", None, 1),
    ("rick_davidson", "sheepshead_steinhatchee_reef", "hag_0922", ["sheepshead"], BB, None, [2, 3], "location", "Steinhatchee sheepshead: rock past 15 ft, or the Steinhatchee Reef", "The biggest sheepshead move to nearshore structure to spawn. Try rocky bottom in more than 15 ft, or the Steinhatchee Reef about 8 miles west of the river channel.", (15, None), 0),
    ("tommy_thompson", "grunts_sea_bass_30_ft", "tt_reef", ["white_grunt", "black_sea_bass"], BB, "look", [6, 7, 8], "location", "Summer sea bass and grunts in about 30 ft, Keaton Beach to St. Marks", "Close in for summer, often in about 30 ft from Keaton Beach to St. Marks. Sea bass and grunts are a good bet there.", (30, None), 1),
    ("steve_hart", "grunts_35_ft_october", "hag_1011", ["white_grunt", "black_sea_bass"], BB, "year", [10], "depth", "October off Steinhatchee: grunts and sea bass from 35 ft on out", "Off Steinhatchee, plenty from 35 ft on out. Locals call grunts \"Florida snapper\".", (35, None), 1),
    ("nick_warrington", "sea_bass_20_ft_winter", "warr_best", ["black_sea_bass"], BB, "catch", [12, 1, 2, 3], "bait", "Crystal River sea bass: 20 ft and deeper, December to March", "Live shrimp or cut bait in 20 ft or more. A Crystal River captain does best December to March.", (20, None), 1),
    ("brian_smith", "biggest_sea_bass_70_ft", "hag_0512", ["black_sea_bass"], BB, "bigger", None, "depth", "The biggest sea bass: hard bottom in 70 ft or more", "Hard bottom in 70 ft or more, on cut bait. A Steinhatchee captain saw his biggest there in May.", (70, None), 1),
    ("steve_rassel", "sea_bass_october_channels", "hag_1011", ["black_sea_bass"], BB, None, [10], "location", "October: bigger sea bass on the deeper flats and in channels", "In October the bigger sea bass show up on the deeper flats and in the channels off Steinhatchee.", None, 1),
    ("nick_warrington", "hogfish_oct_dec", "warr_best", ["hogfish"], BB, "year", [10, 11, 12], "timing", "Crystal River hogfish: October to December, 25 ft and deeper", "Very good off Crystal River, over live bottom from 25 ft out.", (25, None), 1),
    ("nick_warrington", "hogfish_knocker_rig", "warr_mar", ["hogfish"], BB, "catch", None, "rig", "Hogfish: a live shrimp on a knocker rig over low live bottom", "A live shrimp on a knocker rig (the sinker slides down to the hook). In March, low live bottom in 40-50 ft, 35 miles out.", (40, 50), 1),
    ("nick_warrington", "amberjack_nov_wrecks", "warr_fall", ["greater_amberjack"], BB, "year", [11], "depth", "November amberjack: wrecks in 50-70 ft", "Wrecks in 50-70 ft off Crystal River.", (50, 70), 1),
    ("brian_smith", "amberjack_bigger_bait", "hag_0909", ["greater_amberjack"], BB, "catch", None, "bait", "Amberjack: a bigger live bait beats a small one", "A bigger live bait beats a small one. Vertical jigs work too.", None, 1),
    ("steve_hart", "amberjack_wrecks_springs", "hag_0512", ["greater_amberjack"], BB, "look", [5], "location", "May amberjack off Steinhatchee: wrecks and springs", "Off Steinhatchee, most of the wrecks and the springs on the bottom hold them. A big topwater popper works there.", None, 1),
    ("nick_warrington", "cobia_may_june", "warr_best", ["cobia"], BB, "year", [5, 6], "timing", "Crystal River cobia peak in May and June", "The peak. Look on channel markers, wrecks and big rock piles.", None, 1),
    ("tommy_thompson", "cobia_check_tripods", "tt_cobia", ["cobia"], BB, "look", None, "location", "Cobia: check every marker, the big tripods most of all", "Check every marker. The big three-legged ones are few, but often hold more cobia than a single post.", None, 1),
    ("tommy_thompson", "cobia_two_baits", "tt_cobia", ["cobia"], BB, "catch", None, "rig", "Cobia at a marker: one bait under a cork, one on the bottom", "At a marker, put one bait under a cork and another on the bottom. Crabs and live pinfish are good, eels are best.", None, 1),
    ("nick_warrington", "tripletail_may_october", "warr_best", ["tripletail"], BB, "look", [5, 10], "timing", "Crystal River tripletail: May and October, by the crab trap floats", "Best when stone crab trap floats are going in or coming out. Drop a live shrimp or small pinfish under a cork.", None, 1),
    ("nick_warrington", "macks_leave_below_65", "warr_fall", ["spanish_mackerel"], BB, None, [10, 11], "timing", "Spanish mackerel stay until the water drops below 65\u00b0F", "In fall, Spanish mackerel off Crystal River stay until the water drops below 65\u00b0F.", None, 1),
    ("tommy_thompson", "macks_birds_flats", "tt_mack", ["spanish_mackerel"], BB, "look", [3], "location", "March mackerel: gulls and terns over the flats", "Gulls and terns wheeling over splashing fish, on the flats and shallow reefs from Taylor to Wakulla County, and at Seahorse Reef off Cedar Key.", None, 1),
    ("tommy_thompson", "black_drum_dead_shrimp", "tt_summer", ["black_drum"], BB, "catch", [6, 7, 8], "bait", "Cedar Key black drum: dead shrimp, along bars and shorelines", "Big ones cruise the bars and shorelines at Cedar Key. They often take a dead shrimp over a live one.", None, 1),
    ("tommy_thompson", "tarpon_cedar_key_summer", "tt_summer", ["tarpon"], BB, "year", [6, 7, 8], "timing", "Tarpon come close to shore at Cedar Key in summer", "Close to shore at Cedar Key on their way north, a captain says.", None, 1),
    ("tommy_thompson", "trout_dog_head", "tt_dog", ["spotted_seatrout"], BB, "look", [11], "location", "The Dog Head: a 4 ft hump northwest of Steinhatchee", "The Dog Head, a hump of 4 ft water about 10 miles northwest of Steinhatchee. Drift across it, and start over once you are in 6-8 ft.", (4, 8), 1),
    # ---- Southwest: wrecks and reefs
    ("chris_argiro", "permit_black_fin_tips", "argiro", ["permit"], SW, "look", None, "location", "Permit on southwest wrecks: black fin tips just under the top", "Wrecks in 20-100 ft. Look for black fin tips moving just under the surface.", (20, 100), 1),
    ("ross_gallagher", "permit_march_october", "gallagher", ["permit"], SW, "year", [3, 4, 5, 6, 7, 8, 9, 10], "timing", "Permit on the wrecks from March to late October", "On the wrecks from the Ten Thousand Islands to Boca Grande, until the first cold fronts of late October.", None, 1),
    ("ross_gallagher", "permit_biggest_deep", "gallagher", ["permit"], SW, "bigger", None, "depth", "The biggest permit hold on the deeper wrecks", "The deeper wrecks, some more than 100 ft down.", None, 1),
    ("will_geraghty", "permit_drift_cast_ahead", "geraghty", ["permit"], SW, "catch", None, "technique", "Permit: drift 75-100 ft off the wreck and cast a crab ahead of them", "Drift 75-100 ft off the wreck. Cast a live crab the size of a silver dollar at least 3 ft ahead of the fish.", None, 1),
    ("ross_gallagher", "permit_quiet", "gallagher", ["permit"], SW, None, None, "technique", "Permit: come in quietly", "Come in quietly. Revving the engine or slamming a hatch can push permit down. If they stay deep, put the crab on a 1/4 oz jighead.", None, 1),
    ("ryan_farner", "african_pompano_march", "farner", ["african_pompano"], SW, "year", [3], "timing", "African pompano off Tampa Bay: March can be best", "March can be the best month off Tampa Bay, a captain says. In summer more boats make it harder.", None, 1),
    ("ryan_farner", "african_pompano_strip_drift", "farner", ["african_pompano"], SW, "catch", None, "technique", "African pompano: drift a cut strip in sardine chum", "Over a spring or wreck, chum with sardine blocks and drift a 2-4 in strip on a light jighead. Keep letting line out until one bites.", None, 1),
    ("bill_russell", "african_pompano_feb_wrecks", "russell_feb", ["african_pompano"], SW, "look", [2], "depth", "February African pompano: wrecks in 90-115 ft west of Sanibel", "Wrecks in 90-115 ft west of Sanibel.", (90, 115), 0),
    ("brent_gaskill", "trigger_20_ft", "trigger", ["gray_triggerfish"], SW, "look", None, "depth", "Triggerfish as shallow as 20 ft off Pinellas", "A St. Petersburg captain often finds them as shallow as 20 ft. They get more common farther out.", (20, None), 1),
    ("brent_gaskill", "trigger_dont_jerk", "trigger", ["gray_triggerfish"], SW, None, None, "technique", "Triggerfish: anchor right on the spot, and don't jerk", "Anchor exactly on the spot. When one pecks, don't jerk. Keep steady pressure on.", None, 1),
    ("dylan_hubbard", "trigger_bait_too_big", "hub_may", ["gray_triggerfish"], SW, "catch", None, "bait", "Pecks but no hook-up? The bait is too big", "Pecks but no fish? The bait is too big. Use a small, narrow strip of squid or bonito.", None, 1),
    ("danny_stasny", "grunts_20_45_ft", "isl_2301", ["white_grunt", "hogfish"], SW, "catch", [1], "bait", "January grunts and hogfish: live shrimp on ledges in 20-45 ft", "Live shrimp on the bottom along ledges and reefs in 20-45 ft off Anna Maria.", (20, 45), 1),
    ("dylan_hubbard", "yellowtail_go_light", "hub_nov", ["yellowtail_snapper"], SW, "catch", None, "rig", "Yellowtail: lighter tackle, small hooks, thin strips of squid", "Lighter tackle, about 40 lb, with small hooks and thin strips of squid.", None, 1),
    ("johnny_mattay", "yellowtail_december_45_65", "isl_2512", ["yellowtail_snapper"], SW, "year", [12], "depth", "Late December yellowtail in 45-65 ft off Anna Maria", "In 45-65 ft off Anna Maria in late December, with mangrove snapper and hogfish.", (45, 65), 1),
    ("dylan_hubbard", "mutton_medium_pinfish", "hub_nov", ["mutton_snapper"], SW, "catch", None, "bait", "Mutton off Tampa Bay: a medium pinfish, a lighter leader and patience", "A medium pinfish on a lighter leader. Give it time to eat.", None, 1),
    ("dylan_hubbard", "scamp_ledges_pinfish", "hub_may", ["scamp"], SW, "catch", None, "bait", "Scamp: a medium pinfish on ledges and hard bottom", "Ledges, breaks and hard bottom with some height. A medium pinfish on 50-60 lb leader.", None, 1),
    ("greg_stamper", "deep_mix_past_120", "stam26", ["greater_amberjack", "african_pompano", "yellowtail_snapper"], SW, None, [5], "depth", "May off Fort Myers: amberjack, African pompano and yellowtail past 120 ft", "In May, amberjack, African pompano and yellowtail were found past 120 ft off Bonita Springs and Fort Myers.", (120, None), 0),
    ("jason_stock", "amberjack_january_poppers", "isl_1801", ["greater_amberjack"], SW, "year", [1], "technique", "January amberjack come up for poppers at the wrecks", "On the offshore wrecks. They come up for poppers and other topwater plugs.", None, 1),
    ("bill_russell", "barracuda_reefs_30_35", "russell_aug", ["great_barracuda", "greater_amberjack"], SW, "catch", [8], "bait", "August barracuda and amberjack: drifted live baits 30-35 miles out", "Drift live baits over reefs and wrecks 30-35 miles off Sanibel and Captiva.", None, 0),
    # ---- Southwest: open water
    ("jason_stock", "blackfin_january_wrecks", "isl_2301b", ["blackfin_tuna", "little_tunny"], SW, "year", [1], "technique", "January blackfin: troll plugs over the offshore wrecks", "Off Anna Maria on full-day trips: troll plugs over the wrecks.", None, 1),
    ("jason_stock", "blackfin_freeline_may", "isl_1805", ["blackfin_tuna"], SW, "catch", [5], "bait", "May blackfin: freelined shiners or cigar minnows", "Drift live shiners or cigar minnows back with no weight.", None, 1),
    ("ray_markham", "october_color_breaks", "mark26", ["wahoo", "dolphinfish", "blackfin_tuna"], SW, "look", [10], "location", "October: color breaks well offshore for wahoo, mahi and blackfin", "Color breaks well offshore of Tampa Bay. In late October blackfin were past 140 ft.", None, 0),
    ("dylan_hubbard", "flat_line_out", "hub_may", ["sailfish", "wahoo", "dolphinfish"], SW, "catch", [4, 5], "technique", "Keep a flat line out while you bottom fish", "While you bottom fish, keep a flat line out and a rod ready to cast, most of all when bait or splashes show.", None, 1),
    ("david_white", "bonito_november_beach", "isl_2011", ["little_tunny"], SW, "catch", [11], "technique", "November bonito within a mile of the beach", "Within a mile of the Anna Maria beaches: a live shiner on a long-shank hook with no weight.", None, 1),
    ("bill_russell", "october_bait_schools_beach", "russell_oct", ["spanish_mackerel", "bluefish", "crevalle_jack", "blacktip_shark"], SW, "look", [10], "location", "Late October: bait schools from the beach to 35 ft, Boca Grande to Sanibel", "Bait schools from the beach out to about 35 ft, Boca Grande to Sanibel. Cast or troll a small shiny spoon.", (5, 35), 0),
    ("warren_girle", "july_ledges_shiners", "isl_1807", ["spanish_mackerel", "little_tunny"], SW, "catch", [7], "technique", "July mackerel and bonito: shiners on top over ledges in 40-75 ft", "Anchor over a ledge in 40-75 ft and drift live shiners on top.", (40, 75), 1),
    ("rick_grassett", "blues_october_deep_grass", "patch", ["bluefish"], SW, "catch", [10], "rig", "October blues over deep grass: add 6 in of 60 lb leader", "Look for them breaking on top over deep grass in Sarasota Bay. Add 6 in of 60 lb leader against their teeth.", None, 1),
    ("warren_girle", "jacks_january_passes", "isl_2301b", ["crevalle_jack", "bluefish"], SW, "year", [1], "location", "January jacks and bluefish in the passes", "In the passes near Anna Maria. Open water is fine, you don't need structure.", None, 1),
    # ---- Southwest: beaches, passes, bays
    ("dylan_hubbard", "pompano_pass_trough", "hub_may", ["florida_pompano"], SW, "look", None, "location", "Pompano: sandy passes, beach troughs and bridge edges", "Sandy passes, troughs along the beach and bridge edges near a pass, where the water is moving and cleaner.", None, 1),
    ("todd_geroy", "pompano_naples_jig", "geroy", ["florida_pompano"], SW, "catch", [11, 12], "technique", "Naples pompano: bump a jig along the bottom outside the passes", "Naples: bump a jig along the bottom in the channels outside the passes, on either tide as long as it runs.", None, 1),
    ("david_white", "pompano_ladyfish_4_6", "isl_2512", ["florida_pompano", "ladyfish", "crevalle_jack"], SW, "year", [12], "technique", "Late December: drift and jig the flats in 4-6 ft", "On the flats in 4-6 ft, Tampa Bay to Sarasota Bay. Drift and jig.", (4, 6), 1),
    ("bill_russell", "surf_october_sanibel", "russell_oct", ["florida_pompano", "southern_kingfish", "gulf_kingfish", "ladyfish"], SW, "catch", [10], "bait", "October surf at Sanibel: pompano, whiting and ladyfish on shrimp", "From the sand at Sanibel, and Cayo Costa north of Captiva Pass: shrimp, or a small jig tipped with shrimp.", None, 0),
    ("aaron_lowman", "whiting_january_beach", "isl_1801", ["southern_kingfish", "gulf_kingfish", "florida_pompano"], SW, "year", [1], "location", "January beaches: plenty of whiting, with pompano", "Along the Anna Maria beaches, on shrimp. Reports say \"whiting\" for both kinds.", None, 1),
    ("bill_russell", "ladyfish_february_matlacha", "russell_feb", ["ladyfish"], SW, "year", [2], "location", "February ladyfish schools in Matlacha Pass and Charlotte Harbor", "Large schools in north Matlacha Pass and Charlotte Harbor.", None, 0),
    ("aaron_lowman", "ladyfish_deep_grass_may", "isl_1805", ["ladyfish", "crevalle_jack"], SW, "look", [5], "location", "May jacks and ladyfish on the deeper grass", "The deeper grass flats of Tampa Bay, mixed in with trout.", None, 1),
    ("ray_markham", "flounder_passes_drag", "mark26", ["gulf_flounder"], SW, "catch", [9], "technique", "September flounder in the passes: drag a 3/8 oz jig slowly", "In the passes, drag a 3/8 oz jig with a curly tail slowly along the bottom.", None, 1),
    ("dylan_hubbard", "flounder_sandy_seams", "hub_nov", ["gulf_flounder"], SW, "look", [11], "location", "November flounder: sandy seams beside structure", "Sandy seams right beside structure. Hop a bucktail or a 3-4 in grub tight to the bottom, with long pauses.", None, 1),
    ("david_white", "black_drum_beach_december", "isl_2512", ["black_drum"], SW, "catch", [12], "bait", "Late December black drum along the Gulf beaches", "Cast live shrimp along the Gulf beaches at Anna Maria.", None, 1),
    ("todd_geroy", "sharks_back_bays", "geroy", ["bull_shark", "blacktip_shark"], SW, "look", [5, 6], "location", "May and June sharks in the shallow bays behind Naples", "Shallow bays behind Naples, often only 4-5 ft deep.", (4, 5), 1),
    ("dylan_hubbard", "bonnethead_beaches_may", "hub_may", ["bonnethead", "blacktip_shark"], SW, "catch", [5], "bait", "May bonnetheads and blacktips: fresh cut bait", "Fresh cut bait at beaches, passes, flats and the deeper channels.", None, 1),
    ("danny_stasny", "sharks_july", "isl_1807", ["great_hammerhead", "bull_shark", "blacktip_shark"], SW, "year", [7], "location", "July sharks off Anna Maria: blacktips, bulls and hammerheads", "Off Anna Maria: mostly blacktips, with some bulls and hammerheads.", None, 1),
]
T = "oisst_mrip"
# (fish, list, regions, months, text, sources)
LINES = [
    # what the water was when they were caught (water-temp.json): November to March, so summer can't blur it
    ("tripletail", "temp", [SW], [11, 12, 1, 2, 3], "Down to about 64\u00b0F in winter: anglers had one on 1.1% of Gulf trips at 64-68\u00b0F and 1.9% above 70. Under 64, almost none.", [T]),
    ("king_mackerel", "temp", [SW], [11, 12, 1, 2, 3], "In the cold months, 68\u00b0F and up: anglers had kings on 10% of Gulf trips there, 5% at 66-68\u00b0F and 1% at 64-66.", [T]),
    ("spanish_mackerel", "temp", [SW], [11, 12, 1, 2, 3], "In the cold months, 68\u00b0F and up: anglers had them on 16% of Gulf trips there, 8% at 66-68\u00b0F and 3% at 62-66.", [T]),
    ("spanish_mackerel", "temp", [BB], [11, 12, 1, 2, 3], "A captain says they stay until it drops below 65\u00b0F. Dock interviews agree: on 6% of cold-month Gulf trips above 66\u00b0F, 1% below 62.", [T, "gap2_warr_fall"]),
    ("cobia", "temp", [SW], [11, 12, 1, 2, 3], "In the cold months, warmer is better: anglers had one on 1.5% of Gulf trips above 70\u00b0F, 0.6% at 66-70 and next to none below.", [T]),
    ("great_barracuda", "temp", [SW], None, "70\u00b0F and up, best in the mid 80s. Anglers had none on about 3,500 Gulf trips below 68\u00b0F.", [T]),
    ("crevalle_jack", "temp", [SW], [11, 12, 1, 2, 3], "The warmer the better in winter: anglers had them on 12% of bay trips above 74\u00b0F and 4% at 62-68.", [T]),
    ("ladyfish", "temp", [SW], [11, 12, 1, 2, 3], "They stay in the cold: anglers had them on 15% of bay trips at 60-66\u00b0F and 20% above 68.", [T]),
    ("white_grunt", "temp", [SW], [11, 12, 1, 2, 3], "Cold water helps: from November to March anglers had them on 43% of Gulf trips at 58-66\u00b0F and 27% at 70-76.", [T]),
    ("black_sea_bass", "temp", [SW], [11, 12, 1, 2, 3], "Cold water helps: from November to March anglers had them on 13% of Gulf trips at 60-66\u00b0F and 4% at 70-76.", [T]),
    ("sheepshead", "temp", [SW], [11, 12, 1, 2, 3], "Best below about 68\u00b0F: anglers had them on 16% of cold-month bay trips at 60-68\u00b0F and 8% above 70.", [T]),
    ("lane_snapper", "temp", [BB], None, "Warm water: anglers had them on 1% of Gulf trips above 78\u00b0F and almost none below 72.", [T]),
    ("tripletail", "look", [BB], [5, 6, 7, 8, 9, 10], "The thin stakes that mark the clam beds south of Cedar Key.", ["swbb_cedar_key"]),
    # Middle Grounds only (guideRegion in js/fishguide.js)
    ("king_mackerel", "temp", [MG], [12, 1, 2, 3], "Middle Grounds: the surface averages 68-73\u00b0F from December to March, against 59-66 off Cedar Key. 68\u00b0F is about where kings turn on.", [T]),
    ("gray_snapper", "look", [MG], None, "Middle Grounds: the flat tops of the ridges, where a camera survey found grown ones. They are among the most common fish there.", ["gap2_coleman2004"]),
    ("gag", "look", [MG], None, "Middle Grounds: where the reef stands tallest. Gag, scamp, mangrove snapper and hogfish gathered there.", ["gap2_clarke1986"]),
    ("scamp", "look", [MG], None, "Middle Grounds: where the reef stands tallest. Divers in a small submarine saw far more scamp than red grouper.", ["gap2_clarke1986", "gap2_shipp1986"]),
    ("hogfish", "look", [MG], None, "Middle Grounds: where the reef stands tallest.", ["gap2_clarke1986"]),
    ("red_grouper", "look", [MG], None, "Middle Grounds: scientists counted about 1,560 on one 120-acre reef in 72-131 ft. That was before 1986, so it shows the bottom suits them, not how many are there now.", ["gap2_shipp1986"]),
    ("almaco_jack", "why", [MG], None, "Middle Grounds: one of the ten fish seen most on a 2003 camera survey.", ["gap2_coleman2004"]),
    ("greater_amberjack", "look", [MG], None, "Middle Grounds: ledges rise as much as 50 ft, with tops 80-100 ft down. Bait holds on the peaks and the fish crowd around the tops, a captain says.", ["gap2_coleman2004", "gap2_fs_middle"]),
    ("red_snapper", "why", [MG], None, "Middle Grounds: once a famous red snapper ground. A 2003 survey hardly saw any, and nothing newer that we could read counts them there.", ["gap2_coleman2004"]),
]
SLOW = [
    ("permit", [SW], "No bites? Pinch on a small split shot, then another, until they eat. If they refuse a crab, try shrimp. Have two more wrecks to run to.", ["gap2_argiro"]),
    ("florida_pompano", [SW], "Keep moving. One spot can be quiet for hours, then a school comes through.", ["gap2_hub_may"]),
    *[(f, [SW], "Don't leave good bottom yet. Go to a lighter leader, trim the bait smaller, let it drift differently, or switch to live bait.", ["gap2_hub_may"]) for f in ("vermilion_snapper", "yellowtail_snapper", "scamp", "gray_triggerfish")],
    ("sheepshead", [BB], "Offshore, change the depth your bait hangs at until you find them.", ["gap2_gofc"]),
]
# why this spot, on the inshore card: names a person, or says where it comes from
WHY = {
    SW: {
        "spotted_seatrout": {"seagrass": "Around Bonita Springs, trout take a live shrimp under a popping cork over grass in 2 to 4 ft as the water cools in November and December (Captain Greg Stamper).",
                             "channel_edge": "In fall, big trout around Tampa Bay were in channels as deep as 10 ft (Captain Ray Markham)."},
        "red_drum": {"oyster": "In October and November, work a live bait near the oyster bars on the lower tides (Captain Greg Stamper, Bonita Springs).",
                     "marsh_edge": "On high tides in October and November, reds move up along the mangroves (Captain Greg Stamper, Bonita Springs).",
                     "seagrass": "On the flats near Pine Island in early October, reds fed on the first part of the incoming tide (Captain Greg Stamper)."},
        "common_snook": {"docks": "At night, fish the lights with a 3 inch shad or a small plug (Captain Ray Markham, Tampa Bay, August).",
                         "marsh_edge": "In winter, snook move deep into the backcountry (Captain Garrett Drogue)."},
        "sheepshead": {"hard_structure": "In Tampa Bay, small rock piles and old bridge rubble in the middle of the bay hold sheepshead in late winter, not only the bridges (Captain Mike Genoun).",
                       "docks": "In a Tampa Bay winter, look for dock pilings with oysters on them and let a fiddler crab sink beside them (Hog Squad Fishing)."},
        "black_drum": {"bridges": "At the Tampa Bay bridges, fish the down-current side of the pilings (Captain Eli Rico).",
                       "docks": "In January, black drum are caught around docks and seawalls in the canals near Anna Maria and Sarasota Bay (Captain Warren Girle)."},
        "florida_pompano": {"inlet": "Look for pompano in sandy passes with clean, moving water (Captain Dylan Hubbard, Pinellas). Around Naples, November and December are good (Captain Todd Geroy).",
                            "bridges": "Pompano hold along bridge edges near the passes (Captain Dylan Hubbard, Pinellas).",
                            "seagrass": "Around Sarasota, pompano mix with trout on the deep grass flats in January and April (Captain Rick Grassett)."},
        "gulf_flounder": {"inlet": "In September, passes around Tampa Bay hold flounder. Drag a jig slowly along the bottom (Captain Ray Markham).",
                          "hard_structure": "In November, look on the sandy seams right beside structure (Captain Dylan Hubbard, Pinellas)."},
        "tarpon": {"bridges": "In late September, tarpon are caught on the bottom at the Howard Frankland and Gandy bridges (Captain Ray Markham)."},
        "crevalle_jack": {"inlet": "In January, jacks are in the passes near Anna Maria, out in open water too (Captain Warren Girle).",
                          "seagrass": "In May, jacks run with trout over the deeper grass of Tampa Bay (Captain Aaron Lowman)."},
        "ladyfish": {"seagrass": "In May, ladyfish are over the deeper grass flats of Tampa Bay with trout and jacks (Captain Aaron Lowman).",
                     "channel_edge": "In early December around Bonita Springs, low tide put ladyfish and jacks in the channels (Captain Greg Stamper)."},
        "tripletail": {"channel_edge": "Check channel markers, buoys and trap floats from August to October. The Egmont Key ship channel was good (Captain Ray Markham)."},
    },
    BB: {
        "spotted_seatrout": {"seagrass": "Off Homosassa from July into early November, trout feed over rock and grass in 3 to 6 ft on the outgoing tide (Captain William Toney).",
                             "channel_edge": "In winter, extreme low tides pile trout into the deep pools (Captain Greg DeVault, Econfina)."},
        "red_drum": {"marsh_edge": "Around St. Marks, look where a small creek runs into deeper water, and at points (Captain Leif Lundquist).",
                     "seagrass": "At Steinhatchee in May and June, reds feed over grass beside sandy potholes on rising water (Captain Ryan Accursio).",
                     "channel_edge": "In winter, extreme low tides pile reds into the deep pools (Captain Greg DeVault, Econfina)."},
        "common_snook": {"marsh_edge": "In September and October, fish the creek mouths south of the Homosassa River at first light and on the high outgoing tide (Captain William Toney)."},
        "sheepshead": {"hard_structure": "In February and March the biggest sheepshead gather on nearshore rock to spawn, off Steinhatchee in more than 15 ft (Captain Rick Davidson)."},
        "southern_flounder": {"marsh_edge": "Around St. Marks, flounder wait on the bottom at creek mouths at high tide and as it turns, when bait comes out (Captain Leif Lundquist)."},
        "black_drum": {"marsh_edge": "In summer, big black drum cruise the bars and shorelines at Cedar Key (Captain Tommy Thompson)."},
    },
}
SST = {"min": 62.0, "opt_min": 72.0, "opt_max": 86.0, "max": 91.4}
SST_WHY = "Best above about 72\u00b0F. In winter they are still caught off this coast down to about 64\u00b0F, less often (NOAA dock interviews and satellite water temperature, 2005-2025)."


def main():
    path = {n: os.path.join(ROOT, "data", n + ".json") for n in ("expert-tips", "source-reviews", "fish-guide", "slow-bite", "inshore-rules", "hotspot-rules", "value-sources")}
    d, end = {}, {}
    for n, p in path.items():
        raw = open(p, encoding="utf-8").read()
        d[n], end[n] = json.loads(raw), "\n" if raw.endswith("\n") else ""
    e, rev, g, slow, ins, rules = (d[n] for n in ("expert-tips", "source-reviews", "fish-guide", "slow-bite", "inshore-rules", "hotspot-rules"))
    own = {f"{TAG}_{k}" for k in [*PAGES, *SCIENCE]} | {T}

    # out with this script's own rows
    e["tips"] = [t for t in e["tips"] if f"_{TAG}_" not in t["id"]]
    e["sources"] = [s for s in e["sources"] if not s["id"].startswith(TAG + "_")]
    e["experts"] = [x for x in e["experts"] if x["id"] not in PEOPLE or not any((k.get("url") or "") in {p[2] for p in PAGES.values()} for k in x["links"])]
    rev["sources"] = {k: v for k, v in rev["sources"].items() if k not in own}
    mine = {t[4] for t in LINES} | {r[9] for r in R}
    for lists in g["fish"].values():
        for k in list(lists):
            if isinstance(lists[k], list):
                lists[k] = [x for x in lists[k] if not (isinstance(x, dict) and (x.get("text") in mine or set(x.get("src", [])) & own))]
                if not lists[k]:
                    del lists[k]
    for f in list(slow["slow"]):
        slow["slow"][f] = [x for x in slow["slow"][f] if not set(x["src"]) & own]
        if not slow["slow"][f]:
            del slow["slow"][f]

    # people, pages, tips
    ask = {"status": "not_asked", "note": "Credited by name from public sources only. No endorsement implied. Ask before using photos, video clips or long quotes."}
    names = {x["id"] for x in e["experts"]}
    for pid, (name, role, port, known, region, city, page, sure, note) in PEOPLE.items():
        if pid in names:
            sys.exit(f"{pid} is already in the library")
        e["experts"].append({"id": pid, "name": name, "role": role, "home_port": port, "known_for": known, "region_ids": [region], "links": [{"label": "source", "url": PAGES[page][2]}],
                             "identity_confidence": sure, "identity_note": note, "city": city, "wins": [], "permission": ask, "owner_review": None})
    names |= set(PEOPLE)
    for k, (kind, title, url, pub, date, who) in PAGES.items():
        e["sources"].append({"id": f"{TAG}_{k}", "expert_ids": who, "type": "article", "title": title, "url": url, "publisher": pub, "date": date, "read": "summary",
                             "note": "Read twice through a page reader, Dec 29, 2026, the second time for the exact words."})
        rev["sources"][f"{TAG}_{k}"] = {"title": title, "url": url, "kind": kind, "read": "yes", "area": "florida", "note": "Read twice through a page reader Dec 29, 2026, the lines used checked against its words."}
    for k, (kind, title, url) in SCIENCE.items():
        rev["sources"][k if k == T else f"{TAG}_{k}"] = {"title": title, "url": url, "kind": kind, "read": "yes", "area": "florida",
                                                         "note": "tools/sw_bigbend_2026_12/water_temp.py. County and day, not the spot." if k == T else "The parts used were read twice through a page reader Dec 29, 2026."}
    for who, slug, page, fish, region, where, months, cat, short, words, depth, first in R:
        if who not in names or who not in PAGES[page][5]:
            sys.exit(f"{slug}: {who} is not on {page}")
        e["tips"].append({"id": f"{who}_{TAG}_{slug}", "expert_id": who, "source_ids": [f"{TAG}_{page}"], "species": fish, "regions": [region], "where_note": None, "months": months or [], "category": cat,
                          "summary": short, "claim": words, "quote": None, "timestamp": None, "gear": None, "depth_ft": {"min": depth[0], "max": depth[1], "of": "bottom"} if depth else None,
                          "evidence": "first_hand" if first else "reported", "review": {"status": "agrees", "note": "", "last_checked": DAY}, "verification": {"science_support": [], "supported_by": [], "contradicted_by": []}})
        if where:
            for f in fish:
                g["fish"][f].setdefault(where, []).insert(0, {**({"months": months} if months else {}), "regions": [region], "text": words, "src": [f"{TAG}_{page}"]})
    for f, where, regions, months, words, src in LINES:
        g["fish"][f].setdefault(where, []).insert(0, {**({"months": months} if months else {}), "regions": regions, "text": words, "src": src})
    for f, regions, words, src in SLOW:
        slow["slow"].setdefault(f, []).insert(0, {"regions": regions, "text": words, "src": src})
    for region, table in WHY.items():
        for f, notes in table.items():
            ins["species"][f].setdefault("why_by_region", {}).setdefault(region, {}).update(notes)
    trip = next(s for s in rules["species"] if s["id"] == "tripletail")
    trip.setdefault("offshore_sst_f_by_region", {})[SW] = SST
    trip["why_by_region"].setdefault(SW, {})["sst"] = SST_WHY
    back = d["value-sources"]["fish"].setdefault("tripletail", {}).setdefault("sst", [])
    if T not in back:
        back.append(T)
    for n, p in path.items():
        with open(p, "w", encoding="utf-8") as f:
            f.write(json.dumps(d[n], indent=1, ensure_ascii=False) + end[n])
    print(f"{len(PEOPLE)} people, {len(PAGES)} pages, {len(R)} tips, {len(LINES)} other card lines, {len(SLOW)} slow-bite lines, notes for {sum(map(len, WHY.values()))} bay fish")


if __name__ == "__main__":
    main()
