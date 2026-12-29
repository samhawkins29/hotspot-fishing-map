# Fish index

The source-of-truth index for everything we know about each fish: what we've learned, the values the app uses, what changed and why, and where every piece of data is stored. One file per fish.

105 species in `data/hotspot-rules.json` v1.1. Fishing aid only. Not for navigation.

## How these files work

- **The first part of every file is the same for all fish**: why it's there, what it's looking for, what to look for, how to catch it. Every line has a graded source, and gaps are shown. It is built from `data/`; see [FISH-FILES.md](../FISH-FILES.md). **What is still missing, fish by fish: [GAPS.md](GAPS.md).**
- **What we've learned** and **Notes** are hand-kept. Edit them when you learn something (forum report, paper, on-the-water result). Cite the source.
- **Live values**, **Changes made** and **Where the data lives** are generated from the rules files. After any rules change run `python3 -I tools/build_species_docs.py` (with project files mounted at `/mnt/project-files` for the evidence lists) and commit the result with the change. Add fish-specific change notes to `MANUAL_CHANGES` in that script.
- The rules files in `data/` are the source of truth for what the app does. These docs explain them.

## Where things are stored

| What | Where |
|---|---|
| Scoring rules, seasons, techniques, release tips (live) | `data/hotspot-rules.json` |
| Inshore grid rules (16 fish) | `data/inshore-rules.json` |
| Cobia beach run | `data/cobia-run.json`, `data/cobia-run.png` |
| Wahoo route depth band | `js/route.js` (`BAND_OVERRIDES`) |
| Science round patches and per-fish change list | `tools/science_2026_12/` |
| Which fish show in each region's list (caught-here tiers, sub-areas) | `data/hotspot-rules.json` `regional_species`; built by `tools/regional_lists_2026_12_21/apply.py` |
| Regional list research and back-check | project files `hotspots/regional-2026-12-19/`; per-fish evidence in `tools/regional_lists_2026_12_21/regional_tiers.json` |
| Science summaries per fish | project files `hotspots/science/species/` (copied into each file here) |
| Evidence, offshore review, back-check | project files `hotspots/science/evidence/`, `offshore-review/`, `BACKCHECK.md` |
| Species audit (every fish in season shows) | project files `hotspots/audit-2026-12-18/` |
| December realism check | project files `hotspots/realism-2026-12-18/` |
| First research report and notes | project files `hotspots/reports/`, `hotspots/research_notes/` |
| Inshore research notes | project files `inshore/` |
| Trolling techniques by region | project files `trolling/trolling-library.json` |
| Structures (reefs, wrecks, ledges) | `data/structures.json`; build in project files `structures/` |

Project files are the project's shared folder, outside this repo.

## All fish

| Group | Fish | Confidence | Evidence | Inshore grid | Trolling route | Open PRs |
|---|---|---|---|---|---|---|
| Offshore blue water | [Atlantic bluefin tuna](bluefin_tuna.md) | low | moderate |  | yes |  |
| Offshore blue water | [Bigeye tuna](bigeye_tuna.md) | low | weak |  | yes |  |
| Offshore blue water | [Blackfin tuna](blackfin_tuna.md) | medium | moderate |  | yes | #atlantic-areas-2026-12-29 |
| Offshore blue water | [Blue marlin](blue_marlin.md) | medium | moderate |  | yes |  |
| Offshore blue water | [Dolphinfish (mahi-mahi)](dolphinfish.md) | medium | strong |  | yes |  |
| Offshore blue water | [Rainbow runner](rainbow_runner.md) | low | weak |  | yes |  |
| Offshore blue water | [Sailfish](sailfish.md) | medium | strong |  | yes |  |
| Offshore blue water | [Shortfin mako](shortfin_mako.md) | low | weak |  |  |  |
| Offshore blue water | [Skipjack tuna](skipjack_tuna.md) | low | weak |  | yes |  |
| Offshore blue water | [Swordfish](swordfish.md) | medium | moderate |  |  |  |
| Offshore blue water | [Wahoo](wahoo.md) | low | moderate |  | yes | #21 |
| Offshore blue water | [White marlin](white_marlin.md) | low | weak |  | yes |  |
| Offshore blue water | [Yellowfin tuna](yellowfin_tuna.md) | low | moderate |  | yes | #136 |
| Nearshore (coastal pelagic) | [Atlantic sharpnose shark](atlantic_sharpnose_shark.md) | low | moderate |  |  |  |
| Nearshore (coastal pelagic) | [Banded rudderfish](banded_rudderfish.md) | low | weak |  |  |  |
| Nearshore (coastal pelagic) | [Bar jack](bar_jack.md) | low | limited |  |  |  |
| Nearshore (coastal pelagic) | [Blacktip shark](blacktip_shark.md) | medium | strong |  |  |  |
| Nearshore (coastal pelagic) | [Blue runner](blue_runner.md) | low | weak |  |  |  |
| Nearshore (coastal pelagic) | [Bluefish](bluefish.md) | low | moderate |  | yes |  |
| Nearshore (coastal pelagic) | [Bull shark](bull_shark.md) | low | moderate |  |  |  |
| Nearshore (coastal pelagic) | [Cero](cero.md) | low | weak |  | yes |  |
| Nearshore (coastal pelagic) | [Cobia](cobia.md) | medium | strong |  |  | #atlantic-areas-2026-12-29 |
| Nearshore (coastal pelagic) | [Crevalle jack](crevalle_jack.md) | medium | weak | yes |  | #atlantic-areas-2026-12-29 |
| Nearshore (coastal pelagic) | [Great barracuda](great_barracuda.md) | low | weak |  | yes |  |
| Nearshore (coastal pelagic) | [Great hammerhead](great_hammerhead.md) | low | moderate |  |  | #33 |
| Nearshore (coastal pelagic) | [Horse-eye jack](horse_eye_jack.md) | low | limited |  |  |  |
| Nearshore (coastal pelagic) | [King mackerel (kingfish)](king_mackerel.md) | medium | strong |  | yes |  |
| Nearshore (coastal pelagic) | [Lemon shark](lemon_shark.md) | medium | moderate |  |  | #33 |
| Nearshore (coastal pelagic) | [Little tunny (false albacore, 'bonito')](little_tunny.md) | medium | weak |  | yes |  |
| Nearshore (coastal pelagic) | [Nurse shark](nurse_shark.md) | low | moderate |  |  |  |
| Nearshore (coastal pelagic) | [Spanish mackerel](spanish_mackerel.md) | medium | moderate |  | yes | #33, #atlantic-areas-2026-12-29 |
| Nearshore (coastal pelagic) | [Spinner shark](spinner_shark.md) | low | weak |  |  |  |
| Nearshore (coastal pelagic) | [Tiger shark](tiger_shark.md) | low | moderate |  |  |  |
| Nearshore (coastal pelagic) | [Tripletail](tripletail.md) | low | weak | yes |  | #33 |
| Reef / bottom | [African pompano](african_pompano.md) | low | weak |  |  |  |
| Reef / bottom | [Almaco jack](almaco_jack.md) | low | weak |  |  |  |
| Reef / bottom | [Atlantic spadefish](atlantic_spadefish.md) | low | weak |  |  |  |
| Reef / bottom | [Bank sea bass](bank_sea_bass.md) | low | limited |  |  |  |
| Reef / bottom | [Black grouper](black_grouper.md) | medium | weak |  |  | #33 |
| Reef / bottom | [Black sea bass](black_sea_bass.md) | low | moderate |  |  | #gaps-2026-12-21 |
| Reef / bottom | [Blackfin snapper](blackfin_snapper.md) | low | weak |  |  |  |
| Reef / bottom | [Blueline tilefish](blueline_tilefish.md) | medium | weak |  |  |  |
| Reef / bottom | [Bluestriped grunt](bluestriped_grunt.md) | low | moderate |  |  |  |
| Reef / bottom | [Cubera snapper](cubera_snapper.md) | low | weak |  |  | #33 |
| Reef / bottom | [French grunt](french_grunt.md) | low | weak |  |  |  |
| Reef / bottom | [Gag grouper](gag.md) | medium | strong |  |  | #33, #75 |
| Reef / bottom | [Golden tilefish](golden_tilefish.md) | medium | moderate |  |  |  |
| Reef / bottom | [Goliath grouper](goliath_grouper.md) | low | strong |  |  |  |
| Reef / bottom | [Gray (mangrove) snapper](gray_snapper.md) | low | moderate | yes |  |  |
| Reef / bottom | [Gray triggerfish](gray_triggerfish.md) | low | moderate |  |  | #33 |
| Reef / bottom | [Graysby](graysby.md) | low | weak |  |  |  |
| Reef / bottom | [Greater amberjack](greater_amberjack.md) | medium | moderate |  |  | #33 |
| Reef / bottom | [Hogfish](hogfish.md) | low | moderate |  |  |  |
| Reef / bottom | [Jolthead porgy](jolthead_porgy.md) | low | limited |  |  |  |
| Reef / bottom | [Knobbed porgy](knobbed_porgy.md) | low | limited |  |  |  |
| Reef / bottom | [Lane snapper](lane_snapper.md) | low | weak |  |  | #75, #atlantic-areas-2026-12-29 |
| Reef / bottom | [Lionfish (invasive)](lionfish.md) | medium | moderate |  |  |  |
| Reef / bottom | [Mutton snapper](mutton_snapper.md) | low | moderate |  |  | #33, #atlantic-areas-2026-12-29 |
| Reef / bottom | [Queen snapper](queen_snapper.md) | low | weak |  |  |  |
| Reef / bottom | [Queen triggerfish](queen_triggerfish.md) | low | weak |  |  |  |
| Reef / bottom | [Red grouper](red_grouper.md) | medium | moderate |  |  |  |
| Reef / bottom | [Red hind](red_hind.md) | low | weak |  |  |  |
| Reef / bottom | [Red porgy](red_porgy.md) | low | moderate |  |  |  |
| Reef / bottom | [Red snapper](red_snapper.md) | medium | strong |  |  | #22, #33 |
| Reef / bottom | [Rock hind](rock_hind.md) | low | weak |  |  |  |
| Reef / bottom | [Sand perch](sand_perch.md) | low | limited |  |  |  |
| Reef / bottom | [Scamp](scamp.md) | low | moderate |  |  | #22, #33 |
| Reef / bottom | [Schoolmaster](schoolmaster.md) | medium | moderate |  |  |  |
| Reef / bottom | [Silk snapper](silk_snapper.md) | low | weak |  |  |  |
| Reef / bottom | [Snowy grouper](snowy_grouper.md) | low | weak |  |  |  |
| Reef / bottom | [Spottail pinfish](spottail_pinfish.md) | low | limited |  |  |  |
| Reef / bottom | [Tomtate](tomtate.md) | medium | moderate |  |  |  |
| Reef / bottom | [Vermilion snapper (beeliner)](vermilion_snapper.md) | medium | moderate |  |  | #33 |
| Reef / bottom | [White grunt](white_grunt.md) | low | moderate |  |  | #33 |
| Reef / bottom | [White margate](margate.md) | low | weak |  |  |  |
| Reef / bottom | [Whitebone porgy](whitebone_porgy.md) | low | limited |  |  |  |
| Reef / bottom | [Yellowedge grouper](yellowedge_grouper.md) | low | weak |  |  |  |
| Reef / bottom | [Yellowfin grouper](yellowfin_grouper.md) | low | weak |  |  |  |
| Reef / bottom | [Yellowtail snapper](yellowtail_snapper.md) | medium | weak |  |  | #atlantic-areas-2026-12-29, #gaps-2026-12-21 |
| Inshore and flats | [Atlantic croaker](atlantic_croaker.md) | low | weak |  |  |  |
| Inshore and flats | [Black drum](black_drum.md) | medium | moderate | yes |  | #atlantic-areas-2026-12-29 |
| Inshore and flats | [Bonefish](bonefish.md) | low | weak | yes |  | #atlantic-areas-2026-12-29 |
| Inshore and flats | [Bonnethead](bonnethead.md) | low | weak |  |  |  |
| Inshore and flats | [Common snook](common_snook.md) | medium | strong | yes |  | #33, #atlantic-areas-2026-12-29 |
| Inshore and flats | [Florida pompano](florida_pompano.md) | medium | moderate | yes |  | #atlantic-areas-2026-12-29 |
| Inshore and flats | [Gafftopsail catfish](gafftopsail_catfish.md) | low | limited |  |  |  |
| Inshore and flats | [Gulf flounder](gulf_flounder.md) | low | moderate | yes |  | #33 |
| Inshore and flats | [Gulf kingfish (whiting)](gulf_kingfish.md) | low | weak |  |  |  |
| Inshore and flats | [Hardhead catfish](hardhead_catfish.md) | low | limited |  |  |  |
| Inshore and flats | [Ladyfish](ladyfish.md) | low | weak | yes |  |  |
| Inshore and flats | [Northern kingfish](northern_kingfish.md) | low | weak |  |  |  |
| Inshore and flats | [Permit](permit.md) | medium | moderate | yes |  | #33, #atlantic-areas-2026-12-29 |
| Inshore and flats | [Pigfish](pigfish.md) | low | moderate |  |  |  |
| Inshore and flats | [Pinfish](pinfish.md) | medium | moderate |  |  |  |
| Inshore and flats | [Red drum (redfish)](red_drum.md) | medium | moderate | yes |  | #33, #atlantic-areas-2026-12-29 |
| Inshore and flats | [Sand seatrout (white trout)](sand_seatrout.md) | low | weak |  |  |  |
| Inshore and flats | [Sheepshead](sheepshead.md) | medium | weak | yes |  | #33 |
| Inshore and flats | [Silver perch](silver_perch.md) | low | limited |  |  |  |
| Inshore and flats | [Southern flounder](southern_flounder.md) | low | weak | yes |  |  |
| Inshore and flats | [Southern kingfish (whiting)](southern_kingfish.md) | low | weak |  |  |  |
| Inshore and flats | [Spot](spot.md) | low | weak |  |  |  |
| Inshore and flats | [Spotted seatrout](spotted_seatrout.md) | medium | moderate | yes |  | #atlantic-areas-2026-12-29 |
| Inshore and flats | [Striped mullet](striped_mullet.md) | low | weak |  |  |  |
| Inshore and flats | [Tarpon](tarpon.md) | medium | strong | yes |  | #atlantic-areas-2026-12-29 |
| Inshore and flats | [Weakfish](weakfish.md) | low | weak | yes |  |  |

## Not scored

- **Sandbar shark**: On Florida's prohibited shark list (verify on FWC). Do not show as a target; if caught, keep it in the water and release.
- **Atlantic bonito**: Rare in Florida and not researched. Locals call little tunny 'bonito'; see little_tunny.
- **Striped bass**: River fish in Florida (St. Johns, a few Panhandle rivers); outside this saltwater model. Does not tolerate water above 75 F for long (FWC).
- **Black marlin**: No confirmed Florida record found. It lives in the Pacific and Indian Oceans; the few in the Atlantic are strays from around South Africa, and old Atlantic reports may be other marlin misnamed.
