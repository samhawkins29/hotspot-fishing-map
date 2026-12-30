#!/usr/bin/env python3
"""Build the per-fish knowledge base in docs/species/.

One markdown file per species plus docs/species/INDEX.md.

Each species file has three kinds of content:
  * The card, between <!-- card:start --> and <!-- card:end -->: the same sections for every fish, with graded sources, gaps shown
    (tools/fish_card.py, docs/FISH-FILES.md). docs/species/GAPS.md lists every gap.
  * Hand-kept sections (what we've learned, notes). Written once from the science summary in project files,
    then edited by hand. The script never overwrites them.
  * Generated sections between <!-- live:start --> and <!-- live:end -->: the values the app uses right now
    (from data/hotspot-rules.json, data/inshore-rules.json, data/cobia-run.json), the change log for the fish,
    and where every piece of data lives. Re-run this script after any rules change.

Usage:
  python3 -I tools/build_species_docs.py [--project-files /mnt/project-files] [--repo .]

  python3 -I tools/build_species_docs.py --cards     # only the cards and GAPS.md; needs nothing outside the repo
  python3 -I tools/check_fish_files.py               # are all files alike and up to date?

For a full run, the project-files folder (the project's shared folder) is required: the audit table, science summaries,
trolling library and evidence lists come from there.
"""
import argparse
import functools
import importlib.util
import json
import os
import re
import sys

MONTHS = "J F M A M J J A S O N D".split()
MONTH_NAMES = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split()
REGION_NAMES = {"NE": "Northeast (Jax to Volusia)", "ECF": "East-central", "SE": "Southeast", "KEYS": "Keys",
                "SW": "Southwest", "BIGBEND": "Big Bend", "PAN": "Panhandle",
                "AL": "Alabama", "MS": "Mississippi", "LA": "Louisiana", "TX": "Texas"}  # the last four: tips on file, map not there yet
GROUP_LABEL = {"offshore_pelagic": "Offshore blue water", "coastal_pelagic": "Nearshore (coastal pelagic)",
               "reef_bottom": "Reef / bottom", "inshore": "Inshore and flats"}
AUDIT_GROUP = {"offshore_pelagic": "offshore", "coastal_pelagic": "coastal", "reef_bottom": "reef", "inshore": "inshore"}
TROLLED_EXTRA = {"king_mackerel", "spanish_mackerel", "cero", "bluefish", "little_tunny", "great_barracuda"}
NOT_TROLLED = {"swordfish"}
LIVE_START, LIVE_END = "<!-- live:start -->", "<!-- live:end -->"

# Names that are ordinary words: search evidence files by scientific name or a specific phrase instead.
SEARCH_OVERRIDE = {
    "spot": [r"Leiostomus", r"\bspot (and|or) (atlantic )?croaker", r"croaker (and|or) spot\b", r"\bspot_?\b(?=[^\n]{0,40}(drum|panfish|Leiostomus))"],
    "permit": [r"Trachinotus falcatus", r"\b[Pp]ermit\b(?=[^\n]{0,30}(flats|crab|wreck|Trachinotus|bonefish|tarpon))",
               r"(bonefish|tarpon|pompano)[^\n]{0,30}\b[Pp]ermit\b"],
    "cero": [r"\bcero\b", r"Scomberomorus regalis"],
    "gag": [r"\bgag\b", r"Mycteroperca microlepis"],
}

# Changes made to individual fish that are not in tools/science_2026_12/changelog.json or the audit table.
# (date, PR, status, text). Status "merged" or "open". Keep the why in the text.
MANUAL_CHANGES = {
    "wahoo": [
        ("2026-12-17", 3, "merged", "Weights tuned for wahoo while adding the see-through slider."),
        ("2026-12-18", 15, "merged", "Core depth 150-600 ft, hard max 6,000 ft. Why: 'very good' wahoo water off NE Florida had 2,538 cells deeper than 1,000 ft."),
        ("2026-12-18", 16, "merged", "Offshore depth gate: shallowest water within ~0.5 nm must be at least min + 10 ft, so wahoo never scores shallower than 110 ft. Why: hot spots showed where the chart reads 100 ft or less."),
        ("2026-12-18", 17, "merged", "Trolling route (wahoo line): waypoints 120-300 ft, prefer 150-250 ft, no leg under 110 ft (route override in js/route.js, BAND_OVERRIDES). Why: the line ran at 80-107 ft on the tablet, too shallow; 120-300 ft is the Jacksonville captain band, checked against forums."),
        ("2026-12-18", 21, "open", "Temperature breaks on the ledge boost wahoo there (PR open)."),
    ],
    "sailfish": [("2026-12-18", 15, "merged", "Core depth 90-300 ft, hard max 3,000 ft. Why: SE Florida 'very good' cells deeper than 1,000 ft fell from 905 to 89.")],
    "blackfin_tuna": [("2026-12-18", 15, "merged", "Core depth 150-800 ft, hard max 6,000 ft, to keep spots on the ledge.")],
    "yellowfin_tuna": [("2026-12-18", 15, "merged", "Panhandle Dec-Feb season 0.6 -> 0.3. Why: it painted ~27k cells of deep Gulf; December reports show only sporadic FAD fish.")],
    "little_tunny": [("2026-12-18", 15, "merged", "Panhandle December season 0.8 -> 0.5 (December realism check).")],
    "southern_flounder": [("2026-12-18", 15, "merged", "December season cut (NE/PAN 1.0 -> 0.6, Big Bend 0.9 -> 0.6, ECF/SW 0.8 -> 0.5); December uses the inshore pattern; offshore spawning depths in January only. Why: offshore water off Jax and Destin scored 100 in December, but adults are spawning offshore then and December catches are inshore and at jetties.")],
    "cobia": [("2026-12-18", 11, "merged", "Species now means cobia on reefs and wrecks; the spring beach run is its own layer (data/cobia-run.json, data/cobia-run.png). Why: the run is a beach-band sight fishery the hot spot grid didn't show.")],
    "red_snapper": [
        ("2026-12-17", 10, "merged", "Heat-colored rings on top-scoring reefs and Top spots by local peaks. Why: with red snapper picked, Top spots showed nothing off NE Florida."),
        ("2026-12-18", 22, "open", "NE + ECF core depth starts at 80 ft instead of 60 ft, so Top spots favor mid-shelf reefs (91-123 ft, 23-45 nm off Mayport); 60-70 ft reefs still show, lower. Why: USGS/SERFS habitat study finds highest abundance mid-shelf off east Florida; FS NE reports put Jax red snapper mostly at 70-130 ft."),
    ],
    "scamp": [("2026-12-18", 22, "open", "NE + ECF regional depth band 110 / 160-330 / 620 ft; spots on the outer shelf and shelf edge (~60-73 nm out, 180-265 ft). Gulf unchanged. Why: Bacheler & Ballenger 2018 (SERFS trap/video) find scamp highest at 60-100 m and the shelf break and lowest inshore off Florida.")],
}
JAX_PR = 32
FAR_PR = 152
MANUAL_CHANGES.setdefault("southern_flounder", []).append(("2026-12-19", JAX_PR, "merged", "NE Florida: season Oct-Nov 1.0, Dec 0.7, Jan-Mar 0.6, Apr 0.8, May-Sep 0.7; inshore-only season Jan-Feb 0.5 (few stay in the creeks); Jan-Feb offshore core 50-120 ft; Nov-Dec inshore favors jetties, inlets and lower-river docks (inlet pull), Mar-Apr returning fish near inlets; NE techniques. Why: South Atlantic satellite tags (2020-22) put spawners at 50-100 ft Nov-Jan; Jax guides still catch them moving out in early-mid December; the map piled flounder up downtown and far upriver."))
MANUAL_CHANGES.setdefault("gulf_flounder", []).append(("2026-12-19", JAX_PR, "merged", "NE Florida season 0.4 -> 0.5 (faint, never a Top spot inshore); inshore kept near inlets (salty water, inlet pull); Nov-Feb offshore core 60-130 ft. Why: needs salinity over ~20 ppt (Gilbert 1986); spawns offshore at 20-40 m."))
MANUAL_CHANGES["yellowfin_tuna"].append(("2026-12-25", 136, "open", "ECF (Ponce Inlet to Fort Pierce) shown as Uncommon here: season 0.3 -> 0.5, depth from 1,000 ft, best past 2,000 ft. Why: NOAA longline sets 1999-2005, held back: a yellowfin on about 6 in 10 sets in the colored water against about 2 in 10 in the rest. Jacksonville tested the same way did not hold up and stays blank. Samuel's pick."))
CONSENSUS_PR = 171
MANUAL_CHANGES.setdefault("red_grouper", []).append(("2026-12-29", 187, "merged", "The 521 reef camera spots added off the Panhandle don't count for red grouper (avoid_types survey_reef_camera). Why: with them the score matched NOAA's camera counts worse, 0.34 to 0.29 in May; cameras there saw few red grouper."))
for _f in ("red_snapper", "vermilion_snapper", "gag", "scamp", "gray_triggerfish"):
    MANUAL_CHANGES.setdefault(_f, []).append(("2026-12-29", 187, "merged", "521 natural reefs off the Panhandle where a NOAA camera filmed reef fish are on the map and score as reef. The score rises right at them, almost nowhere else."))
MANUAL_CHANGES.setdefault("scamp", []).append(("2026-12-29", 197, "open", "The card shows the Atlantic federal limit of 1 a person (with yellowmouth grouper) since July 6, 2026, NOAA bulletin FB26-031. FWC's page still said 3."))
MANUAL_CHANGES.setdefault("red_snapper", []).append(("2026-12-29", 197, "open", "Gulf: counts as open on days FWC's private boat season is open, in state and federal water. NOAA's Gulf table row is the charter season, so the app had skipped it as special rules."))
MANUAL_CHANGES.setdefault("hogfish", []).append(("2026-12-29", 197, "open", "Gulf side south of 25 09 N goes by the Atlantic season and limit (FWC hogfish page, NOAA 2017 final rule). It had shown as open in winter."))
PAN_GAPS_PR = 201
MANUAL_CHANGES.setdefault("pigfish", []).append(("2026-12-29", PAN_GAPS_PR, "merged", "Panhandle months turned around: best October to December, no longer May to June. Why: on 2015-2025 dock interviews the old months did worse than luck (0.46); months picked from 2005-2014 alone scored 0.63."))
MANUAL_CHANGES.setdefault("lane_snapper", []).append(("2026-12-29", PAN_GAPS_PR, "merged", "Panhandle December 0.35 -> 0.4, so it shows faintly. Why: 0.41 of its best months in 21 years of dock interviews, on only 9 trips."))
MANUAL_CHANGES.setdefault("blue_runner", []).append(("2026-12-29", PAN_GAPS_PR, "merged", "Panhandle November 0.3 -> 0.4, so it shows faintly. Why: 0.29 of its best months in dock interviews, caught in 12 of 21 years."))
KEYS_PR = 218
MANUAL_CHANGES.setdefault("bluefish", []).append(("2026-12-29", KEYS_PR, "open", "Keys: rare to occasional, November to March opened to 0.4. Why: on 2.0% of dock-interview trips inside 10 miles then, 0.2% otherwise, and the same in 2005-2014 (tools/keys_2026_12)."))
MANUAL_CHANGES.setdefault("knobbed_porgy", []).append(("2026-12-29", KEYS_PR, "open", "Keys: rare to occasional, November to March and July opened to 0.4. Why: caught then in dock interviews 2005-2014 and 2015-2025, like trips compared (tools/keys_2026_12)."))
MANUAL_CHANGES.setdefault("gag", []).append(("2026-12-29", KEYS_PR, "open", "Keys: May 0.35 to 0.4, so it shows faintly. Why: caught in dock interviews in both decades, on few trips (tools/keys_2026_12)."))
BAIT_PR = 181
SWBB_GAPS_PR = 210
DESTIN_PR = 190
_destin = json.load(open(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tools", "destin_science_2026_12", "changes.json"), encoding="utf-8"))
for _c in _destin["changes"]:
    MANUAL_CHANGES.setdefault(_c["fish"], []).append(("2026-12-29", DESTIN_PR, "open", f"Panhandle {'months' if _c['set'].startswith('season') else 'depth band'} changed. {_c['plain']} Why: tools/destin_science_2026_12/README.md."))
GULF_UNI_PR = 213
for _f in ("almaco_jack", "atlantic_croaker", "atlantic_sharpnose_shark", "atlantic_spadefish", "black_drum", "blackfin_tuna", "blacktip_shark", "blue_marlin", "blue_runner", "bluefin_tuna", "bluefish", "bonnethead", "bull_shark", "cobia", "common_snook", "crevalle_jack", "dolphinfish", "florida_pompano", "gafftopsail_catfish", "golden_tilefish", "gray_snapper", "gray_triggerfish", "great_barracuda", "great_hammerhead", "greater_amberjack", "gulf_flounder", "gulf_kingfish", "hardhead_catfish", "horse_eye_jack", "king_mackerel", "ladyfish", "lane_snapper", "lionfish", "little_tunny", "nurse_shark", "permit", "pinfish", "rainbow_runner", "red_drum", "red_porgy", "red_snapper", "rock_hind", "sailfish", "sand_seatrout", "scamp", "sheepshead", "shortfin_mako", "southern_flounder", "southern_kingfish", "spanish_mackerel", "spinner_shark", "spot", "spotted_seatrout", "striped_mullet", "tarpon", "tiger_shark", "tomtate", "tripletail", "vermilion_snapper", "wahoo", "white_marlin", "whitebone_porgy", "yellowedge_grouper", "yellowfin_tuna"):
    MANUAL_CHANGES.setdefault(_f, []).append(("2026-12-29", GULF_UNI_PR, "merged", "Card lines for Alabama, Mississippi, Louisiana and Texas from universities, marine labs and surveys (tools/gulf_universities_2026_12). They wait for the map there. No score change."))

NE_PR = 217
for _f, _t in {
    "weakfish": "Northeast months turned around: December to March 0.3 -> 0.6, the best stretch, May to October 0.6 -> 0.4, still shown. Why: anglers caught them on 1.7% of bay trips December to March and 0.5% the rest of the year, 2005-2025, in both halves.",
    "great_barracuda": "Northeast May 0.05 -> 0.4, so it shows faintly. Why: 0.4 of its best months in dock interviews, 27 catches, nearly all more than 3 miles out.",
    "gray_snapper": "Northeast December 0.3 -> 0.4, so it shows faintly. Why: 0.27 of its best months in dock interviews, 54 catches, nearly all in bays and rivers.",
    "ladyfish": "Northeast April and November 0.05 -> 0.4, so they show faintly. Why: about half of its best months in dock interviews, in both halves of 2005-2025.",
    "pigfish": "Northeast November 0.3 -> 0.5 and December 0.2 -> 0.4. Why: dock interviews 2005-2025, 49 winter catches, nearly all in bays and rivers.",
    "gulf_kingfish": "Northeast December and January 0.3 -> 0.6, February 0.3 -> 0.5. Why: anglers caught them in winter as often as the rest of the year, dock interviews 2005-2025.",
}.items():
    MANUAL_CHANGES.setdefault(_f, []).append(("2026-12-29", NE_PR, "open", _t + " tools/northeast_2026_12/README.md."))


def _food_web_new():
    """Fish whose food web entry came with the Dec 28 bait work: everything the readers' files hold."""
    import glob
    ids = set()
    for f in glob.glob(os.path.join(os.path.dirname(os.path.abspath(__file__)), "bait_2026_12", "diets", "*.json")):
        with open(f, encoding="utf-8") as fh:
            d = json.load(fh)
        for part in ("fish", "new_fish", "new_fish_agency_only"):
            ids |= set(d.get(part) or {})
    return sorted(ids)


GAPS_PR = "gaps-2026-12-21"
ATLANTIC_PR = 183
for _fish in ("red_drum spotted_seatrout black_drum common_snook tarpon florida_pompano spanish_mackerel bonefish permit cobia yellowtail_snapper mutton_snapper "
              "lane_snapper crevalle_jack blackfin_tuna").split():
    MANUAL_CHANGES.setdefault(_fish, []).append(("2026-12-29", ATLANTIC_PR, "merged", "Card lines and captain tips added for the Southeast and Space Coast from magazine articles (tools/atlantic_areas_2026_12). No score change."))
MANUAL_CHANGES.setdefault("tripletail", []).append(("2026-12-29", SWBB_GAPS_PR, "open", "Southwest Gulf: shows down to 62 F surface water, best from 72 (offshore_sst_f_by_region.SW), was 68 and 75.2. Why: 68 was a guess. In NOAA dock interviews matched to satellite temperature, boats had one on 1.1% of winter trips at 64-68 F and 1.9% above 70, in both decades; under 64 almost none."))
MANUAL_CHANGES.setdefault("yellowtail_snapper", []).append(("2026-12-21", GAPS_PR, "open", "Keys depth floor 33 -> 12 ft, best 20-120 ft (depth_ft_by_region.KEYS). Why: Keys captains fish yellowtail on Hawk Channel patch reefs and ledges in 15-35 ft and on reefs from 20 ft (Keys Weekly, Florida Sportsman); the map gave zero on much of the real water. Estimate."))
MANUAL_CHANGES.setdefault("black_sea_bass", []).append(("2026-12-21", GAPS_PR, "open", "Gulf depths: SW and Big Bend best 8-60 ft (4-150), Panhandle best 20-120 ft (10-250). Why: Gulf sea bass run small and shallow; captains report them in 6-20 ft off Homosassa and Tampa Bay. Estimates."))
MANUAL_CHANGES.setdefault("sheepshead", []).append(("2026-12-19", JAX_PR, "merged", "NE Florida: Nov 0.6 -> 0.7, Dec 0.8 -> 0.9; depth max 60 -> 90 ft and Feb-Mar core 15-55 ft so nearshore reefs and wrecks show; Dec-Mar inshore favors jetties, bridges and rock near the inlets (inlet pull) with a 46/55-78.8°F inshore temperature band; Mayport and Fernandina jetties now count as rock; NE techniques. Why: SC/GA agencies put spawning on nearshore reefs and jetties Feb-Apr; NOAA charts code the big jetties as 'pier', so they scored as docks."))
MANUAL_CHANGES.setdefault("spotted_seatrout", []).append(("2026-12-19", JAX_PR, "merged", "NE Florida: seagrass weight 1.0 -> 0.2 all year (almost none mapped north of the Indian River Lagoon); marsh edge, oyster, creek-mouth drop-offs and docks carry the score by season; winter 2/4-12/20 ft; inshore temperature band 45/55-82°F; NE techniques by season. Why: FWC SIMM and FL DEP show no NE seagrass, and NE guides fish creek bends, oyster bars and spartina edges."))
# University research round, 2026-12-19 (PR open): cited changes from tools/university_2026_12/apply.py.
_UNI = {
    "greater_amberjack": "NE + ECF depth 50 / 100-250 ft (was 40 / 90-250); spawning Jan-Jun. Why: FWC observers put east-Florida headboat catches at 89-108 ft and charter catches at 114-227 ft; MARMAP tagging (Atlantic spawning Jan-Jun). Off Jax the share of bright heat under 80 ft fell from 53% to about 30%.",
    "red_snapper": "NE season 0.9 -> 1.0 and Atlantic spawning text (80-100 ft off NE Florida, Jun-Jul). Why: NOAA SERFS video saw red snapper on 53% of Florida stations, the most of any state (Bacheler 2019); Farmer 2017 spawning model.",
    "scamp": "NE + ECF season 0.8 / 0.7 -> 0.5. Why: NOAA SERFS video saw scamp on 5% of Florida stations vs 15-19% from Georgia to North Carolina (Bacheler 2019).",
    "sheepshead": "NE + ECF max depth 60 -> 120 ft, so offshore reef sheepshead show. Why: on 18% of NOAA SERFS reef videos off Florida, 2% or less elsewhere (Bacheler 2019).",
    "tripletail": "NE season Mar 0.05 -> 0.25, Oct 0.9 -> 0.7, Nov 0.7 -> 0.3. Why: Georgia estuary tagging (Streich 2013): fish leave in early October near 75F, return late March.",
    "spanish_mackerel": "Coldest workable water 68 -> 64.4F; Atlantic spawning Jul-Sep off Florida. Why: ASMFC habitat sheet (rarely below 18C).",
    "gag": "Spawning months Feb-Mar -> Jan-Apr (text only). Why: FWRI saw active spawning Feb 1-Apr 18 at 230-330 ft; SC DNR gives Atlantic Jan-Apr.",
    "mutton_snapper": "Spawning Apr-Aug and Florida lunar timing. Why: Feeley 2018 Riley's Hump telemetry.",
    "cubera_snapper": "Spawning Jun-Oct at about 200 ft. Why: Binder 2021 (FIU/NOAA Homestead aggregation), Munoz 2026 (Riley's Hump).",
    "black_grouper": "Spawning Dec-May, peak April. Why: Sanchez 2017 courtship-sound recordings at Riley's Hump.",
    "permit": "Spawning adds March. Why: Brownscombe 2023 Keys telemetry (FIU/BTT/FWRI).",
    "lemon_shark": "SE summer season 0.4 -> 0.15 (Jun-Sep); pupping May-Jun. Why: adults at Jupiter Dec-May only (Reuder 2022, Kessel 2014).",
    "great_hammerhead": "Pupping Jun-Jul off Crystal River. Why: Guttridge 2025 satellite tracks.",
    "red_drum": "Cold-kill level 37.4F (3C) for winter-acclimated fish. Why: Procarione & King 1993.",
    "common_snook": "Inshore: April joins the inlet/pass spawning pattern. Why: FIU/FWRI Shark River telemetry, over half of spawning runs Apr-Jun (Massie 2022).",
    "gulf_flounder": "Inshore NE: salty-water reach up the St Johns 10 -> 18 km (with PR 32). Why: USGS 2023 salinity, 22-24 ppt at Dames Point.",
    "gray_triggerfish": "Atlantic spawning text (Jun-Jul, 160-255 ft). Why: Farmer 2017.",
    "vermilion_snapper": "Atlantic spawning text (170-205 ft). Why: Farmer 2017.",
    "white_grunt": "Atlantic spawning text (May-Jun, 100-120 ft). Why: Farmer 2017.",
}
for _sid, _txt in _UNI.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-19", 33, "open", _txt))
# Dec 25 source check: tools/advice_check_2026_12/ (reasons in its README).
_ADV = {
    "hogfish": "Rig is a knocker rig, or a jig head with a circle hook. Why: FWC's reef fish hook rule calls for circle hooks with natural bait in the Gulf and north of 28° N, and doesn't mention jig heads, so this is the safe reading.",
    "gray_snapper": "Baited jighead lines now say circle hook on the Gulf side. Why: FWC reef fish hook rule.",
    "black_sea_bass": "Squid and shrimp line now says circle hook. Why: FWC reef fish hook rule.",
    "red_grouper": "Source for the red tide note changed to SEDAR61-WP-06. Why: the FWC page cited before names goliath grouper, not red grouper. No score change.",
}
for _sid, _txt in _ADV.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-25", 144, "merged", _txt))
for _sid, _txt in {
    "yellowfin_tuna": "Panhandle: season 0.3-0.6 -> 0.65 in every month, depth best from 2,000 ft (from 1,000), surface water best from 68°F, up to +10% beside deep rigs, and the area now reaches west to the rigs (more_boxes). Why: longline sets 1999-2005, held back: a yellowfin on 74% of sets in colored water in December to February against 7% in blank water. Turns back the December 18 cut (0.6 -> 0.3), which was made because the color covered so much deep Gulf.",
    "blackfin_tuna": "Panhandle: no hidden month any more (January-May and October-December were 0.2), October best at 0.7. Why: angler interviews, 2021-2025 held back: rank 0.45 to 0.62.",
    "bigeye_tuna": "Panhandle: rare -> occasional, October-March 0.5, and deep rigs count as its structure. Why: 7-13% of deep longline sets in November-March; Destin Rodeo weigh-ins in four Octobers. Still uncommon, capped at 59.",
    "gulf_kingfish": "Panhandle months turned around: best November-February (was summer). Why: angler interviews, 2021-2025 held back: rank 0.31 to 0.72.",
    "florida_pompano": "Panhandle December-February 0.1 -> 0.4-0.5. Why: beach anglers catch them all winter at a third to a half of the best months' rate.",
    "spanish_mackerel": "Panhandle November 0.3 -> 0.5. Why: angler interviews, 53 days.",
    "great_barracuda": "Panhandle May 0.03 -> 0.4, October 0.03 -> 0.45. Why: angler interviews, both halves of the years agree.",
    "gray_snapper": "Panhandle December 0.2 -> 0.4 (slow month). Why: angler interviews, 37 days.",
    "lane_snapper": "Panhandle February 0.35 -> 0.4 (slow month). Why: angler interviews, 9 days.",
    "wahoo": "Panhandle December-February 0.3 -> 0.4 (slow month). Why: longline sets past 2,000 ft had them as often in January and February as in summer, but anglers rarely connect.",
}.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-29", 185, "merged", _txt))
# River and bay fix, 2026-12-25: tools/salinity_2026_12/ (all 105 fish checked, reasons in its README).
for _sid, _n in {"cobia": "none", "king_mackerel": "3", "little_tunny": "1"}.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-25", 149, "merged", f"No score in the St. Johns, the creeks and the Intracoastal from St. Marys to Flagler. Why: {_n} caught on 14,570 bay and river trips NOAA interviewers met in northeast Florida, 2015-2025 (docs/SCORING.md, Fresh and salt water)."))
MANUAL_CHANGES.setdefault("cobia", []).append(("2026-12-25", 157, "merged", "No score in the Halifax River and Tomoka Basin, nor from the Loxahatchee and Lake Worth Lagoon down the Intracoastal to Miami. Why: 2 caught on 20,689 bay and river trips in east central Florida, 1 on 8,887 in the southeast (docs/SCORING.md, Fresh and salt water)."))
# Two reef fish set to how often boats really catch them, Samuel's card tap 2026-12-25: tools/consensus_2026_12/README.md.
SCORE_PR = 172
MANUAL_CHANGES.setdefault("white_grunt", []).append(("2026-12-25", SCORE_PR, "merged", "NE and ECF now \"Uncommon here\": season capped at 0.5 (was up to 1.0). Why: caught by 15 of 1,596 reef boats past 3 nm in northeast Florida (0.9%) and 48 of 2,729 in east central (1.8%), 2015-2025. Off Indian River and St. Lucie counties it is commoner (4.0%) but shares the same setting."))
MANUAL_CHANGES.setdefault("almaco_jack", []).append(("2026-12-25", SCORE_PR, "merged", "NE season 0.5 -> 0.8 all year, no longer \"Uncommon here\". Why: caught by 143 of 1,596 reef boats past 3 nm (9.0%), 2015-2025, as often as greater amberjack (9.2%). Charters catch most of them (25.7% of charters, 3.2% of private boats)."))
# Bay and beach fish far offshore, 2026-12-25: tools/fish_waters_2026_12/ (every fish checked, reasons in its README).
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "fish-waters.json"), encoding="utf-8") as _f:
    _FAR = json.load(_f)["species"]
for _sid, _n in {"southern_flounder": ["SW"], "atlantic_croaker": ["SW"], "black_drum": ["SW", "KEYS", "PAN"], "silver_perch": ["SW", "BIGBEND", "PAN"],
                 "sand_seatrout": ["SW", "PAN"], "spot": ["SW"], "southern_kingfish": ["SW", "BIGBEND", "PAN"], "gulf_kingfish": ["BIGBEND"], "common_snook": ["NE"], "bonefish": ["KEYS"]}.items():
    _t = "; ".join(f"{g} {_FAR[_sid][g]['caught']} of {_FAR[_sid][g]['trips']:,} boats" for g in _n)
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-25", FAR_PR, "merged", f"No score past state waters where boats out there don't catch it: {_t} (NOAA dock interviews, 2015-2025; docs/SCORING.md, Bay and beach fish far offshore)."))
# Food web for every fish, 2026-12-28: tools/bait_2026_12/ (words only, no score reads it).
for _sid in _food_web_new():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-28", BAIT_PR, "merged", "What it eats: new food web entry from stomach studies, checked by a second reader. Bait was tested on held-back catches and moves no score. Why and sources: tools/bait_2026_12/README.md."))
# Papers found with Consensus, 2026-12-25: tools/consensus_2026_12/ (every fact checked against its paper by a second reader).
for _sid in ["cobia", "great_barracuda", "black_drum", "king_mackerel", "african_pompano", "tripletail", "gulf_flounder", "red_hind", "striped_mullet", "weakfish", "southern_kingfish", "spot"]:
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-25", CONSENSUS_PR, "merged", "Spawning months and place now follow a cited paper (words only; no score reads them). Why: tools/consensus_2026_12/README.md."))
# Fish boats catch closer in, 2026-12-25: fair at best past state waters (tools/fish_waters_2026_12/best_water.py).
HELD_PR = 164
with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data", "fish-best-water.json"), encoding="utf-8") as _f:
    _BEST = json.load(_f)["species"]
for _sid, _v in _BEST.items():
    _t = "; ".join(f"{g} {a['off'][0]} of about {round(a['off'][1], -1):,} boats, against {a['near'][0]} of about {round(a['near'][1], -1):,} closer in" for g, a in {**_v.get("areas", {}), **_v.get("also", {})}.items() if a.get("fair"))
    if _t:
        MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-25", HELD_PR, "merged", f"Fair at best (59) past state waters, where boats rarely catch it: {_t} (NOAA dock interviews, 2015-2025; docs/SCORING.md, Fish boats catch closer in)."))
# "Uncommon here" review, 2026-12-21 (PR 75): raised only where a public source backs a regular catch.
MANUAL_CHANGES.setdefault("lane_snapper", []).append(("2026-12-21", 75, "open", "SW season May-Sep 0.5 -> 0.6 (other months stay 0.5), so it is no longer badged Uncommon here in summer and SW now sits above Big Bend. Why: Gulf Council lane snapper paper: about 98% of Gulf landings are in Florida, most in May-Aug; FWC: most common in south Florida. The SW vs Keys split is not published, so 0.6 is an estimate."))
MANUAL_CHANGES.setdefault("gag", []).append(("2026-12-21", 75, "open", "ECF season 0.5 -> 0.6 all year (same as NE), so gag off Canaveral and Fort Pierce lose the Uncommon here badge. Why: SEDAR 71-WP05 puts east Florida far above every other South Atlantic state for gag recreational landings; NOAA notes gag spawning aggregations on the Oculina reefs from Fort Pierce to Cape Canaveral. Month shape is an estimate."))
# Reef survey round, 2026-12-22: tools/reef_survey_2026_12/ (method, results, limits in its README).
_REEF = {
    "black_sea_bass": "NE best depth 45-160 -> 45-70 ft (15-300). Why: SERFS traps caught them on most sets at 60-75 ft but under 10% of sets at 135-180 ft; on held-back 2021-22 sites the rank went 0.57 -> 0.87.",
    "red_porgy": "NE best 100-300 -> 150-300 ft, ECF 165-300 ft, neither under 100 ft. Why: SERFS traps caught almost none shallower than about 110 ft; Bacheler 2016 agrees it is a deeper fish.",
    "tomtate": "NE + ECF best 30-180 -> 30-70 ft (10-300). Why: SERFS traps, held-back rank NE 0.61 -> 0.68, ECF 0.55 -> 0.74.",
    "sand_perch": "NE best 20-105 ft, none past 180 ft (was 20-120, 260). Why: SERFS traps caught none past 180 ft.",
    "vermilion_snapper": "ECF best 90-250 -> 75-180 ft. Why: SERFS traps, held-back rank 0.42 -> 0.55; the older MARMAP traps got slightly worse (0.66 -> 0.61).",
    "gray_triggerfish": "ECF best 70-220 -> 60-135 ft; Keys from 5 ft, best from 30 ft (was hidden under 40 ft). Why: SERFS traps; Keys divers saw good-sized fish on shallow reefs the app hid.",
    "bank_sea_bass": "ECF best 60-160 -> 80-180 ft. Why: SERFS traps; thin evidence (7 held-back sites).",
    "scamp": "NE + ECF best 130-280 -> 160-330 ft (takes over the scamp part of PR 22). Why: most SERFS and MARMAP trap catches off NE and east-central Florida came from past 140 ft, with a few at 70-85 ft; Bacheler 2016 agrees it is a deeper fish.",
    "snowy_grouper": "NE shown from 230 ft (was 300). Why: SERFS traps catch some at 235-300 ft on the shelf edge. Best depth unchanged.",
    "mutton_snapper": "Keys best 30-120 -> 60-120 ft. Why: diver counts of fish over 40 cm; held-back rank 0.46 -> 0.52.",
    "lane_snapper": "Keys best 20-130 -> 60-130 ft. Why: diver counts of fish over 20 cm; held-back rank 0.54 -> 0.60.",
    "rock_hind": "Keys best 30-180 -> 70-180 ft. Why: diver counts of good-sized fish; held-back rank 0.65 -> 0.67.",
    "red_grouper": "Gulf best 70-300 -> 65-230 ft, Feb-Jun 150-330 -> 100-260 ft (estimate). Why: SEDAR42-DW-04 survey model has adults most often at 66-197 ft and very few past 328 ft. Tested afterwards on NOAA Gulf camera counts per 10-minute square: match 0.23 -> 0.33 in May, 0.31 -> 0.34 in August.",
    "red_snapper": "No change. SERFS traps catch it at every shelf depth off NE Florida, on about half the sets at 60-90 ft (and more at 235-300 ft, though that is nearly all one spot), so the 80 ft start proposed in PR 22 is not supported, and depth can't rank its spots (0.46, a coin flip).",
}
for _sid, _txt in _REEF.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-22", 88, "merged", _txt))
CATCH_PR = 180
# Offshore catch tests, 2026-12-28: tools/catch_tests_2026_12/ (every change with its evidence is in changes.json there)
def _catch_tests():
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "catch_tests_2026_12")
    sys.path.insert(0, here)
    from fish_table import change_text
    with open(os.path.join(here, "changes.json"), encoding="utf-8") as h:
        rows = json.load(h)["changes"]
    with open(os.path.join(here, "tests.json"), encoding="utf-8") as h:
        tests = json.load(h)
    lines = {}
    for c in rows:
        lines.setdefault(c["fish"], []).append(change_text(c))
    for key, say in (("survey_added", "survey catches now count in the score"), ("survey_dropped", "survey catches no longer count, the score does as well without")):
        for fish, areas in tests[key].items():
            lines.setdefault(fish, []).append(f"{', '.join(areas)}: {say}")
    for fish, what in lines.items():
        MANUAL_CHANGES.setdefault(fish, []).append(("2026-12-28", CATCH_PR, "merged", "; ".join(what) + ". Why: government catch data, tools/catch_tests_2026_12/README.md and FISH.md there."))



_catch_tests()
# Gulf reef fish round, 2026-12-23: tools/gulf_reef_2026_12/ and docs/FOOD-WEB.md ("Gulf cameras").
_SWORD = "Depth 1,200-3,000 ft everywhere -> by region (Gulf 1,000-1,800, Keys 900-1,900, SE 900-2,100, ECF 900-1,800, NE 1,000-2,600 ft). Flat months -> August to December best off NE, less so in the Keys and SE. Southwest Florida shown. Breaks 0.26 -> 0.10, drop-offs 0.16 -> 0.10, water color out. Why: catch per hook on 35,000 NOAA longline sets; on held-back years the match went -0.08 -> 0.45, mostly in the Gulf. See docs/SWORDFISH.md."
MANUAL_CHANGES.setdefault("swordfish", []).append(("2026-12-24", 107, "merged", _SWORD))
_GULF = {
    "red_snapper": "Big Bend best 90-250 -> 150-300 ft, Southwest 110-280 -> 170-330 ft. Panhandle and Big Bend scores now use NOAA reef camera catches. Why: cameras saw them on about 20% of Big Bend stations past 200 ft against 3-5% in 80-150 ft; a commercial catch study puts the west Florida peak at about 200-330 ft.",
    "vermilion_snapper": "Big Bend best 90-250 -> 130-300 ft, Southwest 90-250 -> 170-330 ft. Panhandle and Big Bend scores now use NOAA reef camera catches. Off Mayport no change: survey traps (35% of sets at 90-100 ft, 2% under 70 ft) and Mayport headboat reports (90-100 ft, inside 25 miles) agree with the range in use.",
    "lane_snapper": "Big Bend score now uses NOAA reef camera catches: rank 0.49 -> 0.91 at hidden stations, on only 32 sightings.",
    "red_grouper": "Panhandle, Big Bend and Southwest scores now use NOAA reef camera catches. Rank at hidden stations 0.66 -> 0.81, 0.58 -> 0.66, 0.48 -> 0.64.",
    "gag": "Panhandle and Big Bend scores now use NOAA reef camera catches. Rank at hidden stations 0.52 -> 0.60 and 0.48 -> 0.60.",
    "golden_tilefish": "Panhandle and Big Bend best 490-950 -> 680-1,250 ft. Why: NOAA longlines (1995-2013, from the BP oil spill damage case) caught them on most sets past 700 ft and far fewer shallower.",
    "yellowedge_grouper": "Panhandle and Southwest best 525-1,000 -> 550-900 ft, shown from 350 ft. Why: NOAA longlines (BP oil spill damage case) caught them on 56-62% of sets in 600-900 ft in 2004-2013, 5% at 900-1,000 ft.",
    "blueline_tilefish": "Southwest best 250-700 -> 400-900 ft, shown to 1,300 ft (was 774). Why: NOAA longlines (BP oil spill damage case), nearly all catches in 400-900 ft; thin evidence (31 catches).",
}
for _sid, _txt in _GULF.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-23", 93, "merged", _txt))
# Billfish round, 2026-12-23: tools/billfish_2026_12/README.md.
_BILLFISH = {
    "sailfish": "Best depth 90-400 -> 90-600 ft. Summer raised off NE, ECF and SE; NE now to December; Panhandle Jul-Oct 0.6; now shown in SW Apr-Sep. Why: 1,173 longline sets watched by NOAA observers, plus captains. The winter peak is unchanged.",
    "blue_marlin": "ECF all year 0.5, SE from May, now shown in SW Jun-Oct. Depth unchanged and now sourced. Why: NOAA observer sets and captains.",
    "white_marlin": "ECF Feb-Dec 0.5, Panhandle through October, now shown in SW Jun-Oct. Why: NOAA observer sets and captains.",
}
for _sid, _txt in _BILLFISH.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-24", 108, "merged", _txt))
# Survey catches in the score, 2026-12-23: docs/FOOD-WEB.md, dev/survey-history-check.mjs.
_SURVEY = {
    "red_snapper": "Score now uses survey catches near the spot. Held-back rank: NE 0.46 -> 0.76; East-central 0.44 -> 0.66. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "vermilion_snapper": "Score now uses survey catches near the spot. Held-back rank: NE 0.53 -> 0.62; East-central 0.55 -> 0.66; Southeast 0.65 -> 0.79. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "black_sea_bass": "Score now uses survey catches near the spot. Held-back rank: NE 0.87 -> 0.96; East-central 0.55 -> 0.80. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "red_porgy": "Score now uses survey catches near the spot. Held-back rank: NE 0.69 -> 0.80. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "bank_sea_bass": "Score now uses survey catches near the spot. Held-back rank: NE 0.40 -> 0.86. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "sand_perch": "Score now uses survey catches near the spot. Held-back rank: NE 0.68 -> 0.91; East-central 0.48 -> 0.82. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "tomtate": "Score now uses survey catches near the spot. Held-back rank: NE 0.68 -> 0.75; Southeast 0.44 -> 0.62; Keys 0.42 -> 0.54. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "lane_snapper": "Score now uses survey catches near the spot. Held-back rank: East-central 0.66 -> 0.76; Southeast 0.49 -> 0.70; Keys 0.46 -> 0.64. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "gray_snapper": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.52 -> 0.62; Keys 0.30 -> 0.58. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "gray_triggerfish": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.62 -> 0.67. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "hogfish": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.52 -> 0.58; Keys 0.35 -> 0.54. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "graysby": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.59 -> 0.63; Keys 0.58 -> 0.64. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "red_hind": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.52 -> 0.56; Keys 0.46 -> 0.64. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "rock_hind": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.53 -> 0.58; Keys 0.52 -> 0.69. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "queen_triggerfish": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.66 -> 0.70. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "schoolmaster": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.41 -> 0.48; Keys 0.57 -> 0.67. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "jolthead_porgy": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.55 -> 0.63; Keys 0.43 -> 0.45. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "white_grunt": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.53 -> 0.58; Keys 0.47 -> 0.52. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "bluestriped_grunt": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.46 -> 0.52; Keys 0.55 -> 0.58. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "french_grunt": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.45 -> 0.53; Keys 0.60 -> 0.65. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "atlantic_spadefish": "Score now uses survey catches near the spot. Held-back rank: Southeast 0.38 -> 0.46. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "mutton_snapper": "Score now uses survey catches near the spot. Held-back rank: Keys 0.50 -> 0.71. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "yellowtail_snapper": "Score now uses survey catches near the spot. Held-back rank: Keys 0.45 -> 0.63. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "red_grouper": "Score now uses survey catches near the spot. Held-back rank: Keys 0.53 -> 0.68. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "black_grouper": "Score now uses survey catches near the spot. Held-back rank: Keys 0.51 -> 0.62. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "scamp": "Score now uses survey catches near the spot. Held-back rank: Keys 0.65 -> 0.73. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
    "margate": "Score now uses survey catches near the spot. Held-back rank: Keys 0.40 -> 0.56. Helps only on reefs with a survey close by. Depth, season and other values unchanged.",
}
_SURVEY["gray_triggerfish"] += " Not used off NE (it got worse, 0.47 -> 0.40) or east-central Florida: tagged triggerfish often switch reefs."
for _sid, _txt in _SURVEY.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-23", 92, "merged", _txt))
# Assessment papers round, 2026-12-23: docs/ASSESSMENT-PAPERS.md.
PAPERS_PR = 95
_FILL = "Mapped reef and hard bottom areas now fill in the score (docs/ASSESSMENT-PAPERS.md). "
_PAPERS = {
    "red_snapper": "No change to values: checked against 412 files behind the two federal rulings. NE Florida charter boats averaged 92-110 ft in every short season reported, 2017-2024; survey video peaks near 130 ft. Both sit inside the 60-200 ft best range.",
    "gray_triggerfish": "No change. Note: traps rarely caught them in bottom water under 68 F, best near 81 F (SEDAR41-DW11). The app has no bottom temperature.",
    "gray_snapper": _FILL + "Keys habitat rank 0.30 -> 0.45; southeast 0.52 -> 0.45, back to 0.63 with survey catches.",
    "mutton_snapper": _FILL + "Keys habitat rank 0.50 -> 0.57; southeast 0.61 -> 0.58.",
    "yellowtail_snapper": _FILL + "Keys habitat rank 0.45 -> 0.54.",
    "lane_snapper": _FILL + "Keys habitat rank 0.46 -> 0.51; southeast 0.49 -> 0.44, 0.70 with survey catches as before.",
    "black_grouper": _FILL + "Keys habitat rank 0.51 -> 0.64.",
    "scamp": _FILL + "Keys habitat rank 0.65 -> 0.60 (worse).",
    "white_grunt": _FILL + "Keys habitat rank 0.47 -> 0.43 (worse).",
    "red_hind": _FILL + "Keys habitat rank 0.46 -> 0.42 (worse). Southeast 0.52 -> 0.58, better than with survey catches, so it no longer uses them there.",
    "queen_triggerfish": _FILL + "Southeast 0.66 -> 0.72, better than with survey catches, so it no longer uses them.",
    "jolthead_porgy": "Keys score no longer uses survey catches: they stopped helping once mapped reefs filled in.",
    "red_porgy": "Spawning months 3-4 -> 11-3 (peak November to February). Why: Sedberry 2006, 10,870 females checked.",
    "knobbed_porgy": "Spawning months 2-5 -> 3-7 (peak April-May). Why: Sedberry 2006.",
    "bank_sea_bass": "Spawning months 1-4 -> October-November and January-April (peak February to April). Why: Sedberry 2006.",
    "tomtate": "Spawning months 3-6 -> 4-7. Why: Sedberry 2006 (May to July, none ready in April) next to an older study (April-May).",
    "sand_perch": "Spawning months 3-7 -> 3-9. Why: Sedberry 2006.",
    "snowy_grouper": "Spawning months 6-8 -> 4-9, mostly May to August, 615-990 ft. Why: Sedberry 2006.",
    "rock_hind": _FILL + "Southeast 0.53 -> 0.64, better than with survey catches, so it no longer uses them there. Spawning months 1-4 (a placeholder) -> March, May, June, from 5 fish (Sedberry 2006).",
}
for _sid, _txt in _PAPERS.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-23", PAPERS_PR, "merged", _txt))
# where FWC nets caught each inshore fish (tools/inshore_catch_2026_12)
_NETS = {
    "spotted_seatrout": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.50 to 0.57 (0.5 = coin flip); the best-scored fifth of a bay caught 1.3 times the usual (was 1.0). Northeast Florida bays, June to September: slower than the rest of the year (season 0.9 to 0.62-0.69), in both NOAA interviews and FWC nets.",
    "red_drum": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.52 to 0.61 (0.5 = coin flip); the best-scored fifth of a bay caught 1.3 times the usual (was 1.0).",
    "black_drum": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.49 to 0.59 (0.5 = coin flip); the best-scored fifth of a bay caught 1.2 times the usual (was 1.0).",
    "common_snook": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.52 to 0.60 (0.5 = coin flip); the best-scored fifth of a bay caught 1.2 times the usual (was 1.0).",
    "southern_flounder": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.54 to 0.64 (0.5 = coin flip); the best-scored fifth of a bay caught 1.9 times the usual (was 1.3).",
    "gulf_flounder": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.51 to 0.62 (0.5 = coin flip); the best-scored fifth of a bay caught 1.4 times the usual (was 1.0).",
    "permit": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.62 to 0.66 (0.5 = coin flip); the best-scored fifth of a bay caught 1.6 times the usual (was 1.3).",
    "florida_pompano": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.52 to 0.60 (0.5 = coin flip); the best-scored fifth of a bay caught 1.8 times the usual (was 1.3).",
    "gray_snapper": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.49 to 0.55 (0.5 = coin flip); the best-scored fifth of a bay caught 1.5 times the usual (was 1.1). Southwest bays, November to April: a little slower (season 0.9 to 0.72-0.79), in both NOAA interviews and FWC nets.",
    "ladyfish": "Inside bays, where FWC survey nets caught it in 1996-2023 now counts up to half of the habitat share. On later nets the map had not seen, rank match 0.50 to 0.56 (0.5 = coin flip); the best-scored fifth of a bay caught 1.2 times the usual (was 1.0).",
    "sheepshead": "Tested on FWC survey nets, not put on the inshore catch map: the map found them again in later nets, but fits photographed catches clearly worse: anglers catch them on docks and bridges, where nets don't work. Inshore spots top out at 84. Big Bend bays, November: better (season 0.6 to 0.95), in both NOAA interviews and FWC nets.",
    "crevalle_jack": "Tested on FWC survey nets, not put on the inshore catch map: the map fits photographed catches a little worse. Inshore spots top out at 84.",
    "tarpon": "Tested on FWC survey nets, not put on the inshore catch map: only 238 long nets had one of 10 inches or more, too few. Inshore spots top out at 84.",
    "tripletail": "Tested on FWC survey nets, not put on the inshore catch map: only 105 long nets had one of 10 inches or more, too few. Inshore spots top out at 84.",
    "bonefish": "Tested on FWC survey nets, not put on the inshore catch map: only 66 long nets had one of 10 inches or more, too few. Inshore spots top out at 84.",
    "weakfish": "Tested on FWC survey nets, not put on the inshore catch map: FWC records them only as a mix with sand seatrout. Inshore spots top out at 84.",
}
for _sid, _txt in _NETS.items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-28", 179, "merged", _txt))
# Southwest and Big Bend round (tools/sw_bigbend_2026_12): one note per fish, from its own list of settings
SWBB_PR = 184


def _swbb():
    with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "sw_bigbend_2026_12", "changes.json"), encoding="utf-8") as f:
        changes = json.load(f)["changes"]
    out = {}
    for c in changes:
        kind, area, *month = c["set"].split(".")
        out.setdefault(c["fish"], {}).setdefault(area, []).append(
            f"{MONTH_NAMES[int(month[0])]} {c['old']:g} -> {c['new']:g}" if kind == "season" else "now shown as Uncommon here" if kind == "tier" else f"depth {c['new']['min']}-{c['new']['max']} ft, best {c['new']['opt_min']}-{c['new']['opt_max']}")
    return {f: "; ".join(f"{a} " + ", ".join(v) for a, v in areas.items()) for f, areas in out.items()}


for _sid, _txt in _swbb().items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-29", SWBB_PR, "merged", _txt + ". Why: hidden months next to NOAA dock interviews 2015-2025 and longline sets (tools/sw_bigbend_2026_12/README.md)."))
# East coast round two (tools/east_coast_2026_12): months from its own list, and a note for each fish that only got words
EAST_PR = 214


def _east():
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "east_coast_2026_12")
    out = {}
    for c in json.load(open(os.path.join(here, "changes.json"), encoding="utf-8"))["changes"]:
        kind, area, *month = c["set"].split(".")
        out.setdefault(c["fish"], {}).setdefault(area, []).append(f"{MONTH_NAMES[int(month[0])]} {c['old']:g} -> {c['new']:g}" if kind == "season" else "now shown as Uncommon here")
    return {f: "; ".join(f"{a} " + ", ".join(v) for a, v in areas.items()) for f, areas in out.items()}


for _sid, _txt in _east().items():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-29", EAST_PR, "open", _txt + ". Why: NOAA dock interviews 2005-2014 and 2015-2025, each on its own (tools/east_coast_2026_12/README.md)."))
for _sid in ("sheepshead wahoo swordfish yellowfin_tuna hogfish permit gray_snapper mutton_snapper black_grouper dolphinfish southern_flounder black_drum red_drum gray_triggerfish crevalle_jack spanish_mackerel "
             "florida_pompano southern_kingfish golden_tilefish little_tunny king_mackerel").split():
    MANUAL_CHANGES.setdefault(_sid, []).append(("2026-12-29", EAST_PR, "open", "Card lines and tips added for the Space Coast or the Southeast (tools/east_coast_2026_12). No score change."))
INSHORE_PR = ("2026-12-18", 13, "merged", "Inshore grid scoring (~200 m cells, zoom 9+) on seagrass, oysters, marsh and mangrove edges, docks, bridges, drop-offs and chart depth, shifted by season and water temperature (data/inshore-rules.json).")
ROUTE_PR = ("2026-12-18", 17, "merged", "Trolled fish: the trolling route puts waypoints in this fish's core band (depth_ft opt_min-opt_max) and keeps legs at least halfway between min and opt_min.")


def fmt(v):
    if v is None:
        return "-"
    if isinstance(v, float):
        return f"{v:g}"
    return str(v)


def months_str(ms):
    ms = sorted(ms or [])
    if not ms:
        return "-"
    if ms == list(range(1, 13)):
        return "all year"
    return ", ".join(MONTH_NAMES[m - 1] for m in ms)


def load_json(path):
    with open(path, encoding="utf-8") as f:
        return json.load(f)


def is_trolled(sp):
    if sp.get("info_only_note"):
        return False
    if sp["id"] in TROLLED_EXTRA:
        return True
    if sp["id"] in NOT_TROLLED:
        return False
    return sp.get("group") == "offshore_pelagic"


def search_patterns(sp):
    if sp["id"] in SEARCH_OVERRIDE:
        return [re.compile(p) for p in SEARCH_OVERRIDE[sp["id"]]]
    names = {sp["id"].replace("_", " ")}
    cn = sp.get("common_name", "")
    names.add(re.sub(r"\s*\(.*?\)", "", cn).strip())
    for alt in re.findall(r"\(([^)]*)\)", cn):
        for a in alt.split(","):
            a = a.strip(" '\"")
            if len(a) > 3:
                names.add(a)
    pats = [re.compile(r"\b" + re.escape(n) + r"\b", re.I) for n in names if n]
    if sp.get("scientific_name"):
        pats.append(re.compile(re.escape(sp["scientific_name"]), re.I))
    return pats


def evidence_files(pf):
    """Project-files documents worth pointing to, by folder."""
    out = []
    for sub in ["hotspots/science/evidence", "hotspots/science/offshore-review", "hotspots/realism-2026-12-18",
                "hotspots/audit-2026-12-18/findings", "hotspots/research_notes/Florida fish hot spot habitat rules",
                "hotspots/reports", "inshore", "trolling"]:
        d = os.path.join(pf, sub)
        if not os.path.isdir(d):
            continue
        for fn in sorted(os.listdir(d)):
            if fn.endswith((".md", ".txt")) and not fn.startswith("_"):
                p = os.path.join(d, fn)
                with open(p, encoding="utf-8", errors="replace") as f:
                    out.append((f"{sub}/{fn}", f.read()))
    for fn in ["hotspots/science/BACKCHECK.md", "hotspots/science/CHANGES.md", "hotspots/audit-2026-12-18/backcheck.md"]:
        p = os.path.join(pf, fn)
        if os.path.exists(p):
            with open(p, encoding="utf-8", errors="replace") as f:
                out.append((fn, f.read()))
    return out


def audit_rows(pf):
    p = os.path.join(pf, "hotspots/audit-2026-12-18/species-pass-fail.md")
    rows = {}
    if not os.path.exists(p):
        return rows
    for line in open(p, encoding="utf-8"):
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if len(cells) >= 8 and cells[0] not in ("Fish", "---"):
            rows[cells[0].lower()] = cells
    return rows


def strip_stale(md):
    """Drop the science summary's front matter and its 'What the app uses' section (pre-v1.1 values)."""
    md = re.sub(r"\A---\n.*?\n---\n", "", md, flags=re.S)
    md = re.sub(r"\n## What the app uses\n.*?(?=\n## |\Z)", "\n", md, flags=re.S)
    md = re.sub(r"\A# .*\n", "", md)
    return md.strip() + "\n"


def season_table(season):
    lines = ["| Region | " + " | ".join(MONTHS) + " |", "|---|" + "---|" * 12]
    for rid, vals in season.items():
        lines.append(f"| {rid} | " + " | ".join(f"{v:.1f}".rstrip("0").rstrip(".") if v else "0" for v in vals) + " |")
    return "\n".join(lines)


def peak_summary(season):
    out = []
    for rid, vals in season.items():
        peak = [MONTH_NAMES[i] for i, v in enumerate(vals) if v >= 0.75]
        shown = sum(1 for v in vals if v >= 0.4)
        if not shown:
            out.append(f"{rid}: not shown")
        elif len(peak) == 12:
            out.append(f"{rid}: peak all year")
        else:
            out.append(f"{rid}: peak {', '.join(peak) if peak else 'none'}; shown {shown}/12 months")
    return out


TIER_WORD = {"common": "common", "occasional": "occasional", "rare": "hidden (rare)"}


def caught_lines(sid, ctx):
    """Per-region caught-here tier from rules regional_species (shown/hidden in the fish list)."""
    rs = ctx.get("regional") or {}
    if not rs.get("regions"):
        return []
    tier = {}
    for rid, lists in rs["regions"].items():
        for k in ("common", "occasional", "rare"):
            if sid in lists.get(k, []):
                tier[rid] = k
    L = ["### Where it's caught (fish list)", "",
         "From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and "
         "get hot spots; rare ones are hidden there.", "",
         "| " + " | ".join(rs["regions"].keys()) + " |", "|" + "---|" * len(rs["regions"]),
         "| " + " | ".join(TIER_WORD.get(tier.get(r), "-") for r in rs["regions"]) + " |"]
    subs = [f"{a['name']} ({a['parent']}): {TIER_WORD[k]}" for a in rs.get("subareas", []) for k in ("common", "occasional", "rare") if sid in a.get(k, [])]
    if subs:
        L += ["", "Sub-areas: " + "; ".join(subs) + "."]
    ln = [f"{rid}: \"{names[sid]}\"" for rid, names in (rs.get("local_names") or {}).items() if sid in names]
    if ln:
        L += ["", "Local name in the list: " + "; ".join(ln) + "."]
    return L + [""]


def fish_card():
    """tools/fish_card.py. python3 -I leaves this folder off the import path, so load it by file."""
    spec = importlib.util.spec_from_file_location("fish_card", os.path.join(os.path.dirname(os.path.abspath(__file__)), "fish_card.py"))
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


# The hand-kept research notes: the same headings, in this order, in every file. Extra ones may follow, before Sources.
NOTE_HEADINGS = ["Habitat and depth", "Water temperature", "Structure and bottom type", "Fronts, water color, current",
                 "Where and when in Florida", "Spawning", "Forage", "Fishing implications", "Sources"]


def uncited_notes(text):
    """How many lines of the research notes cite nothing."""
    notes = text.split("## What we've learned", 1)[-1].split("### Sources", 1)[0]
    return sum(1 for l in notes.split("\n") if l.startswith("- ") and not re.search(r"\[[^\]]+\]", l))


def put_card(text, card, fc):
    """Replace the card, or put it above the research notes in a file that has none."""
    block = fc.CARD_START + "\n" + card + fc.CARD_END
    if fc.CARD_START in text:
        return re.sub(re.escape(fc.CARD_START) + r".*?" + re.escape(fc.CARD_END), lambda m: block, text, flags=re.S)
    return text.replace("## What we've learned", block + "\n\n## What we've learned", 1)


def write_cards(out_dir):
    fc = fish_card()
    cards, uncited = fc.Cards(), {}
    for sid in cards.species:
        path = os.path.join(out_dir, sid + ".md")
        if not os.path.exists(path):
            raise SystemExit(f"{path} is missing: run this script without --cards to make it.")
        with open(path, encoding="utf-8") as f:
            text = put_card(f.read(), cards.card(sid), fc)
        uncited[sid] = uncited_notes(text)
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
    with open(os.path.join(out_dir, "GAPS.md"), "w", encoding="utf-8") as f:
        f.write(cards.gaps_page(uncited))


@functools.lru_cache(maxsize=1)
def captain_seasons():
    """Best months changed where captains beat the app (tools/captain_tests_2026_12/seasons.py), as one change note per fish."""
    path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "captain_tests_2026_12", "season-changes.json")
    out = {}
    for f, areas in load_json(path).items():
        for r, x in areas.items():
            diff = [f"{MONTH_NAMES[m]} {a:g} -> {b:g}" for m, (a, b) in enumerate(zip(x["was"], x["now"])) if a != b]
            if diff:
                out.setdefault(f, []).append(("2026-12-25", 131, "merged", f"{r} season: {', '.join(diff)}. Why: captains' best months beat the app's in NOAA dockside interviews, "
                                              "in 2005-2014 and again in 2015-2025 (tools/captain_tests_2026_12/README.md)."))
    return out


@functools.lru_cache(maxsize=1)
def survey_seasons():
    """Season values set from the angler survey (tools/angler_survey_2026_12/apply_seasons.py), as one change note per fish."""
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "angler_survey_2026_12", "apply_seasons.py")
    spec = importlib.util.spec_from_file_location("apply_seasons", here)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return {f: [("2026-12-24", 113, "merged", "Season: " + "; ".join(f"{r} " + ", ".join(f"{MONTH_NAMES[m - 1]} {v:g}" for m, v in sorted(months.items())) for r, months in areas.items())
                 + ". Why: NOAA dockside interviews 2015-2025 show how often anglers caught them each month (docs/FISH-GUIDE.md).")] for f, areas in mod.changes().items()}


def live_block(sp, ctx):
    sid = sp["id"]
    L = []
    w = sp.get("weights", {})
    d = sp.get("depth_ft") or {}
    t = sp.get("sst_f") or {}
    L.append("## Live values in the app")
    L.append("")
    L.append(f"Generated from `data/hotspot-rules.json` (v{ctx['rules_version']}) by `tools/build_species_docs.py`. "
             "Do not edit this section by hand; change the rules and re-run the script.")
    L.append("")
    L.append("| | Value |")
    L.append("|---|---|")
    L.append(f"| Group | {GROUP_LABEL.get(sp.get('group'), sp.get('group'))} (zones: {', '.join(sp.get('zones') or [])}) |")
    L.append(f"| Overall confidence | {sp.get('overall_confidence', '-')}; season basis: {sp.get('season_basis', '-')} |")
    L.append(f"| Depth ft (min / core / max) | {fmt(d.get('min'))} / {fmt(d.get('opt_min'))}-{fmt(d.get('opt_max'))} / {fmt(d.get('max'))}"
             f"{' (soft max: deep water tapers)' if d.get('gate_max') is False else ''}; confidence {sp.get('depth_confidence', '-')} |")
    if sp.get("depth_ft_by_region"):
        for rid, b in sp["depth_ft_by_region"].items():
            if isinstance(b, dict):
                L.append(f"| Depth in {rid} | {fmt(b.get('min'))} / {fmt(b.get('opt_min'))}-{fmt(b.get('opt_max'))} / {fmt(b.get('max'))} |")
    for sd in d.get("seasonal_depth") or sp.get("seasonal_depth") or []:
        L.append(f"| Seasonal depth ({months_str(sd.get('months'))}{', ' + '/'.join(sd['regions']) if sd.get('regions') else ''}) | "
                 f"core {fmt(sd.get('opt_min'))}-{fmt(sd.get('opt_max'))} ft{': ' + sd['note'] if sd.get('note') else ''} |")
    if sp.get("uses_sst_for_scoring") is False:
        L.append("| Water temp | not used for scoring (deep or bottom fish) |")
    else:
        L.append(f"| Water temp °F (min / best / max) | {fmt(t.get('min'))} / {fmt(t.get('opt_min'))}-{fmt(t.get('opt_max'))} / {fmt(t.get('max'))}; "
                 f"cold kill {fmt(t.get('lethal_min'))}; confidence {sp.get('sst_confidence', '-')} |")
        for rid, b in (sp.get("offshore_sst_f_by_region") or {}).items():
            L.append(f"| Water temp in {rid} °F | {fmt(b['min'])} / {fmt(b['opt_min'])}-{fmt(b['opt_max'])} / {fmt(b['max'])} |")
    rig = sp.get("rig_bonus")
    if rig:
        L.append(f"| Deep oil and gas rigs | up to +{round(100 * rig['bonus'])}% within {fmt(rig['max_distance_nm'])} nm ({', '.join(rig['regions'])}) |")
    L.append("| Weights | " + ", ".join(f"{k} {fmt(v)}" for k, v in w.items() if v) + " |")
    st = sp.get("structure") or {}
    if st.get("weight"):
        L.append(f"| Structure | prefers {', '.join(st.get('preferred_types') or []) or '-'}; reach {fmt(st.get('max_distance_nm'))} nm"
                 f"{'; relief ' + st['relief_pref'] if st.get('relief_pref') else ''}"
                 f"{'; avoids ' + ', '.join(st['avoid_types']) if st.get('avoid_types') else ''} |")
    fr = sp.get("front") or {}
    if fr.get("weight"):
        L.append(f"| Temperature breaks | weight {fmt(fr.get('weight'))}, {fr.get('side', 'any')} side{', floor ' + fmt(fr['floor']) if fr.get('floor') is not None else ''} |")
    ch = sp.get("chlorophyll") or {}
    if ch.get("weight"):
        L.append(f"| Water color (chlorophyll) | prefers {ch.get('preferred_mg_m3')} mg/m³, edge weight {fmt(ch.get('edge_weight'))} |")
    sl = sp.get("slope") or {}
    if sl.get("weight"):
        L.append(f"| Drop-off term | {sl.get('target')} weight {fmt(sl.get('weight'))} |")
    sw = sp.get("spawning") or {}
    if sw.get("months"):
        L.append(f"| Spawning | {months_str(sw.get('months'))} |")
    L.append(f"| Trolling route | {'yes: listed for the trolling route' if is_trolled(sp) else 'no (route hides for this fish)'} |")
    tk = (ctx.get("tackle") or {}).get("species", {}).get(sid)
    if tk:
        prof = (ctx["tackle"].get("profiles") or {}).get(tk.get("profile"), {})
        rigs = tk.get("rigs", prof.get("rigs", []))
        names = [ctx["tackle"]["rigs"][r]["name"] for r in rigs if r in ctx["tackle"]["rigs"]]
        basis = tk.get("basis") or prof.get("basis") or "estimate"
        L.append(f"| Trip prep tackle | {', '.join(names) or '-'}; {'sourced' if basis == 'sourced' else 'typical practice (no source checked yet)'} "
                 f"(`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |")
    L.append("")
    L += caught_lines(sid, ctx)
    if sp.get("season"):
        L.append("### Season by region (0-1, biology not legal season; under 0.4 is hidden, under 0.6 shows as a slow month)")
        L.append("")
        L.append(season_table(sp["season"]))
        L.append("")
        L.append("; ".join(peak_summary(sp["season"])) + ".")
        L.append("")
    trust = ctx["trust"].get(sid)
    if trust:
        L += ["**How far each scored value is backed by a source (0 to 1, 0 = none):** " + ", ".join(f"{k} {v}" for k, v in trust.items()) + ".", ""]
    why = sp.get("why") or {}
    if why:
        L.append("### What the card says (why)")
        L.append("")
        for k, v in why.items():
            if v:
                L.append(f"- **{k}:** {v}")
        L.append("")
    if sp.get("forage"):
        L.append("**Forage:**")
        for fo in sp["forage"]:
            if isinstance(fo, dict):
                L.append(f"- {months_str(fo.get('months'))}{' (' + ', '.join(fo['regions']) + ')' if fo.get('regions') else ''}: "
                         + ", ".join(fo.get("items") or []))
            else:
                L.append(f"- {fo}")
        L.append("")
    if sp.get("techniques"):
        L.append("### Techniques in the app")
        L.append("")
        for tq in sp["techniques"]:
            L.append(f"- {months_str(tq.get('months'))}, {', '.join(tq.get('regions') or []) or 'all regions'} "
                     f"({tq.get('confidence', '-')}): {tq.get('text', '')}")
        L.append("")
    for k, label in [("release_tip", "Release tip"), ("caveats", "Caveats"), ("cold_rule", "Cold rule"),
                     ("arrival_cue", "Arrival cue"), ("lunar_note", "Moon"), ("season_note", "Season note"),
                     ("regulatory_note", "Rules note"), ("info_only_note", "Info only")]:
        v = sp.get(k)
        if v:
            L.append(f"**{label}:** {v if isinstance(v, str) else json.dumps(v)}")
            L.append("")
    if sp.get("sources"):
        L.append("**Rules-file sources:** " + "; ".join(
            f"[{s}]({ctx['sources'][s]['url']})" if ctx["sources"].get(s, {}).get("url") else f"`{s}`" for s in sp["sources"]))
        L.append("")

    inshore = ctx["inshore"].get(sid)
    if inshore:
        L.append("### Inshore grid rules (`data/inshore-rules.json`)")
        L.append("")
        aff = inshore.get("affinity") or {}
        L.append("- Habitat: " + ", ".join(f"{k} {fmt(v)}" for k, v in sorted(aff.items(), key=lambda x: -x[1])))
        di = inshore.get("depth_ft") or {}
        L.append(f"- Depth ft: {fmt(di.get('min'))} / {fmt(di.get('opt_min'))}-{fmt(di.get('opt_max'))} / {fmt(di.get('max'))}; "
                 f"cold trigger {fmt(inshore.get('cold_trigger_f'))} °F; confidence {inshore.get('confidence', '-')}")
        for s in inshore.get("seasonal") or []:
            L.append(f"- {months_str(s.get('months'))}"
                     f"{' (' + ', '.join(s['regions']) + ')' if s.get('regions') and len(s['regions']) < 7 else ''}: {s.get('why', '')}")
        L.append("")
    if sid == "cobia":
        L.append("### Cobia beach run layer")
        L.append("")
        L.append("`data/cobia-run.json` (per-region monthly status, depth band, distance off the beach, start temperature, sources) and "
                 "`data/cobia-run.png` built by `tools/build_cobia_run.py`. Rebuild the PNG after changing depth or distance values.")
        L.append("")

    tr = ctx["trolling"].get(sid, [])
    if tr:
        L.append("### Trolling library (project files `trolling/trolling-library.json`)")
        L.append("")
        for t2 in tr:
            sk = t2.get("speed_kn") or {}
            bd = t2.get("bottom_depth_ft") or {}
            sf = t2.get("sst_f") or {}
            L.append(f"- **{t2.get('region')} {t2.get('method', '').replace('_', ' ')}** ({months_str(t2.get('months'))}, "
                     f"confidence {t2.get('confidence', '-')}): {fmt(sk.get('min'))}-{fmt(sk.get('max'))} kn, bottom "
                     f"{fmt(bd.get('min'))}-{fmt(bd.get('max'))} ft, water {fmt(sf.get('best_min'))}-{fmt(sf.get('best_max'))} °F, "
                     f"pattern {t2.get('pattern', '-')}")
        L.append("")
        if sid == "wahoo":
            L.append("Jacksonville captain advice check: see [docs/ROUTE.md](../ROUTE.md#the-wahoo-advice-check-summary).")
            L.append("")

    # Change log for this fish
    L.append("## Changes made to this fish")
    L.append("")
    changes = []
    if sid in ctx["inshore"]:
        changes.append(INSHORE_PR)
    if sid in ctx["audit"]:
        c = ctx["audit"][sid]
        changes.append(("2026-12-18", 14, "merged", f"Species audit {c[6].replace('*', '')}: fixed {c[7]}. Why: every fish must show heat-map water and Top spots wherever it is in season (all months: {c[3]} before, {c[5]} after)."))
    sci = ctx["sci_changes"].get(sid)
    if sci:
        txt = "Added in the science round (rules v1.1) with sources." if sci == ["new species"] else "Science round (rules v1.1): " + " ".join(sci)
        changes.append(("2026-12-18", 18, "merged", txt))
    if is_trolled(sp):
        changes.append(ROUTE_PR)
    changes += MANUAL_CHANGES.get(sid, []) + survey_seasons().get(sid, []) + captain_seasons().get(sid, [])
    changes.sort(key=lambda c: (c[0], c[1]))
    if changes:
        for date, pr, status, text in changes:
            tag = "" if status == "merged" else " **(PR open, not live yet)**"
            L.append(f"- {date} [#{pr}](https://github.com/samhawkins29/hotspot-fishing-map/pull/{pr}){tag}: {text}")
    else:
        L.append("- No fish-specific changes since the first rule set (2026-12-17).")
    L.append("")

    # Where the data lives
    L.append("## Where the data lives")
    L.append("")
    L.append(f"- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `\"id\": \"{sid}\"` (source of truth)")
    if sid in ctx["inshore"]:
        L.append(f"- Inshore grid rules: `data/inshore-rules.json` → `species.{sid}`")
    if sid == "cobia":
        L.append("- Beach run: `data/cobia-run.json`, `data/cobia-run.png`, `tools/build_cobia_run.py`")
    if sid == "wahoo":
        L.append("- Route depth band override: `js/route.js` → `BAND_OVERRIDES.wahoo` and `WAHOO_DEFAULT`; tests in `dev/route-check.mjs`")
    if sid in ctx["sci_changes"]:
        L.append(f"- Science round patch: `tools/science_2026_12/changelog.json` → `{sid}`")
    L.append(f"- Science summary (project files): `hotspots/science/species/{sid}.md`" + ("" if ctx["has_summary"](sid) else " (none)"))
    if tr:
        L.append("- Trolling techniques (project files): `trolling/trolling-library.json` → `techniques[]` where `species` is `" + sid + "`")
    if sid in ctx["audit"]:
        L.append("- Audit result (project files): `hotspots/audit-2026-12-18/species-pass-fail.md`")
    ev = ctx["evidence_hits"].get(sid)
    if ev is not None:
        if ev:
            L.append("- Evidence and reviews that mention this fish (project files):")
            for p in ev:
                L.append(f"  - `{p}`")
        else:
            L.append("- No other project-files evidence mentions this fish by name.")
    return "\n".join(L).rstrip() + "\n"


def new_file_body(sp, summary_md):
    head = [f"# {sp.get('common_name', sp['id'])}" + (f" (*{sp['scientific_name']}*)" if sp.get("scientific_name") else ""), "",
            "[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; "
            "check FWC and NOAA Fisheries rules.", "",
            "## What we've learned", "",
            "Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/"
            f"{sp['id']}.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live "
            "values below where the review chose otherwise.", "", ""]
    body = strip_stale(summary_md) if summary_md else "\n".join(f"## {h}\n- Nothing written yet.\n" for h in NOTE_HEADINGS)
    body = re.sub(r"^## ", "### ", body, flags=re.M)
    return "\n".join(head) + body + "\n## Notes\n\nHand-kept: forum and on-the-water notes, open questions.\n\n- None yet.\n\n" + LIVE_START + "\n" + LIVE_END + "\n"


def make_ctx(repo, rules, inshore):
    """What live_block needs from data/. main() adds the parts that come from project files."""
    return {"trust": load_json(os.path.join(repo, "data/source-grades.json"))["trust"], "tackle": load_json(os.path.join(repo, "data/tackle.json")),
            "rules_version": rules.get("version"), "regional": rules.get("regional_species"), "inshore": inshore, "sci_changes": {}, "trolling": {},
            "sources": {s["id"]: s for s in rules.get("sources", [])}, "has_summary": lambda sid: False, "audit": {}, "evidence_hits": {}}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--repo", default=".")
    ap.add_argument("--project-files", default="/mnt/project-files")
    ap.add_argument("--cards", action="store_true", help="only refresh the cards and GAPS.md")
    a = ap.parse_args()
    repo, pf = a.repo, a.project_files
    if a.cards:
        write_cards(os.path.join(repo, "docs/species"))
        print("cards and GAPS.md refreshed")
        return
    rules = load_json(os.path.join(repo, "data/hotspot-rules.json"))
    inshore = load_json(os.path.join(repo, "data/inshore-rules.json")).get("species", {})
    sci_path = os.path.join(repo, "tools/science_2026_12/changelog.json")
    sci = load_json(sci_path) if os.path.exists(sci_path) else {}
    have_pf = os.path.isdir(os.path.join(pf, "hotspots"))
    if not have_pf:
        raise SystemExit(f"Project files not found at {pf}: the audit table, science summaries and evidence lists come "
                         "from there. Pass --project-files PATH.")
    trolling = {}
    tl = os.path.join(pf, "trolling/trolling-library.json")
    if os.path.exists(tl):
        for t in load_json(tl).get("techniques", []):
            trolling.setdefault(t.get("species"), []).append(t)
    sum_dir = os.path.join(pf, "hotspots/science/species")
    audit = audit_rows(pf)
    files = evidence_files(pf) if have_pf else []

    out_dir = os.path.join(repo, "docs/species")
    os.makedirs(out_dir, exist_ok=True)
    ctx = make_ctx(repo, rules, inshore)
    ctx.update({"sci_changes": sci, "trolling": trolling, "has_summary": lambda sid: os.path.exists(os.path.join(sum_dir, sid + ".md"))})
    index_rows = []
    for sp in rules["species"]:
        sid = sp["id"]
        cn = re.sub(r"\s*\(.*?\)", "", sp.get("common_name", "")).strip().lower()
        row = audit.get(sp.get("common_name", "").lower()) or audit.get(cn)
        if row:
            ctx["audit"][sid] = row
        if have_pf:
            pats = search_patterns(sp)
            ctx["evidence_hits"][sid] = [p for p, txt in files if any(pt.search(txt) for pt in pats)]
        path = os.path.join(out_dir, sid + ".md")
        if os.path.exists(path):
            text = open(path, encoding="utf-8").read()
        else:
            summ = None
            sp_sum = os.path.join(sum_dir, sid + ".md")
            if os.path.exists(sp_sum):
                summ = open(sp_sum, encoding="utf-8").read()
            text = new_file_body(sp, summ)
        block = LIVE_START + "\n" + live_block(sp, ctx) + LIVE_END
        if LIVE_START in text and LIVE_END in text:
            text = re.sub(re.escape(LIVE_START) + r".*?" + re.escape(LIVE_END), lambda m: block, text, flags=re.S)
        else:
            text = text.rstrip() + "\n\n" + block + "\n"
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        evs = re.search(r"evidence_strength: (\w+)", open(os.path.join(sum_dir, sid + ".md")).read()) if ctx["has_summary"](sid) else None
        open_prs = sorted({c[1] for c in MANUAL_CHANGES.get(sid, []) if c[2] == "open"}, key=str)
        index_rows.append((GROUP_LABEL.get(sp.get("group"), sp.get("group")), sp.get("common_name", sid), sid,
                           sp.get("overall_confidence", "-"), evs.group(1) if evs else "-",
                           "yes" if sid in inshore else "", "yes" if is_trolled(sp) else "",
                           ", ".join(f"#{p}" for p in open_prs)))

    order = list(GROUP_LABEL.values())
    index_rows.sort(key=lambda r: (order.index(r[0]) if r[0] in order else 9, r[1].lower()))
    I = ["# Fish index", "",
         "The source-of-truth index for everything we know about each fish: what we've learned, the values the app uses, "
         "what changed and why, and where every piece of data is stored. One file per fish.", "",
         f"{len(index_rows)} species in `data/hotspot-rules.json` v{rules.get('version')}. Fishing aid only. Not for navigation.", "",
         "## How these files work", "",
         "- **The first part of every file is the same for all fish**: why it's there, what it's looking for, what to look for, how to catch it. "
         "Every line has a graded source, and gaps are shown. It is built from `data/`; see [FISH-FILES.md](../FISH-FILES.md). "
         "**What is still missing, fish by fish: [GAPS.md](GAPS.md).**",
         "- **What we've learned** and **Notes** are hand-kept. Edit them when you learn something (forum report, paper, "
         "on-the-water result). Cite the source.",
         "- **Live values**, **Changes made** and **Where the data lives** are generated from the rules files. After any rules "
         "change run `python3 -I tools/build_species_docs.py` (with project files mounted at `/mnt/project-files` for the "
         "evidence lists) and commit the result with the change. Add fish-specific change notes to `MANUAL_CHANGES` in that script.",
         "- The rules files in `data/` are the source of truth for what the app does. These docs explain them.", "",
         "## Where things are stored", "",
         "| What | Where |", "|---|---|",
         "| Scoring rules, seasons, techniques, release tips (live) | `data/hotspot-rules.json` |",
         "| Inshore grid rules (16 fish) | `data/inshore-rules.json` |",
         "| Cobia beach run | `data/cobia-run.json`, `data/cobia-run.png` |",
         "| Wahoo route depth band | `js/route.js` (`BAND_OVERRIDES`) |",
         "| Science round patches and per-fish change list | `tools/science_2026_12/` |",
         "| Which fish show in each region's list (caught-here tiers, sub-areas) | `data/hotspot-rules.json` `regional_species`; built by `tools/regional_lists_2026_12_21/apply.py` |",
         "| Regional list research and back-check | project files `hotspots/regional-2026-12-19/`; per-fish evidence in `tools/regional_lists_2026_12_21/regional_tiers.json` |",
         "| Science summaries per fish | project files `hotspots/science/species/` (copied into each file here) |",
         "| Evidence, offshore review, back-check | project files `hotspots/science/evidence/`, `offshore-review/`, `BACKCHECK.md` |",
         "| Species audit (every fish in season shows) | project files `hotspots/audit-2026-12-18/` |",
         "| December realism check | project files `hotspots/realism-2026-12-18/` |",
         "| First research report and notes | project files `hotspots/reports/`, `hotspots/research_notes/` |",
         "| Inshore research notes | project files `inshore/` |",
         "| Trolling techniques by region | project files `trolling/trolling-library.json` |",
         "| Structures (reefs, wrecks, ledges) | `data/structures.json`; build in project files `structures/` |", "",
         "Project files are the project's shared folder, outside this repo.", "",
         "## All fish", "",
         "| Group | Fish | Confidence | Evidence | Inshore grid | Trolling route | Open PRs |", "|---|---|---|---|---|---|---|"]
    for g, name, sid, conf, evs, ins, trl, prs in index_rows:
        I.append(f"| {g} | [{name}]({sid}.md) | {conf} | {evs} | {ins} | {trl} | {prs} |")
    I += ["", "## Not scored", ""]
    for ex in rules.get("excluded_species", []):
        I.append(f"- **{ex.get('common_name')}**: {ex.get('reason')}")
    with open(os.path.join(out_dir, "INDEX.md"), "w", encoding="utf-8") as f:
        f.write("\n".join(I) + "\n")
    write_cards(out_dir)
    print(f"wrote {len(index_rows)} species files and INDEX.md to {out_dir}")


if __name__ == "__main__":
    main()
