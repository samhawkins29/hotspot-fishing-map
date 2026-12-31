# Files

What every file and folder is. One line per file, so pull requests don't clash: add yours in the group it fits.
`node dev/docs-check.mjs` fails if one is missing. The top of each file says more. Checks are in [CHECKS.md](CHECKS.md).

At the top of the repo: `index.html` and `sw.js` (the app page and the service worker), `terms.html`, `privacy.html`, `manifest.webmanifest`, `icons/`,
`store/` (Play store icon and files for the samhawkins29.github.io repo, [STORE.md](STORE.md)), `vendor/` (MapLibre GL JS and fonts).

## The app: `js/`

### Map and layers

- `js/app.js`: starts everything; the map, the Layers list, tap-to-read
- `js/map-ready.js`: adds layers without waiting for the NOAA chart
- `js/chart-tiles.js`: chart picture size, asks again for missing pieces, never stretches one
- `js/chart-backup.js`: when the chart you picked doesn't come, the other one stands in
- `js/chart-sharp.js`: the sharp chart, on and off and taps ([SHARP-CHART.md](SHARP-CHART.md))
- `js/chart-draw.js`: how the sharp chart looks
- `js/chart-tilefiles.js`: where its tiles come from
- `js/chart-explain.js`: what chart features mean, in plain words
- `js/basemap.js`: Maps button: chart, satellite photo, today's pass
- `js/stack.js`: drawing order of every layer, one picture at a time
- `js/calm.js`: calm start, turns old layer switches off once
- `js/views.js`: map views, one-tap setups and saved ones
- `js/restore.js`: tools and views put back what they turned on
- `js/panel.js`: the searchable list of layers and fish
- `js/raster.js`: draws data grids so they line up with the chart
- `js/watermask.js`: clips color layers to the water
- `js/west.js`: the Gulf west of Florida: loads it when the map gets there, joins the two halves
- `js/baybottom.js`: grass, oysters, marsh edge and drop-offs in the bays: the layer and the lines on the tap card
- `js/geo.js`: coordinates and nautical math
- `js/satellite.js`: water temperature, water color, weed
- `js/gapmap.js`: cloud gaps and their age
- `js/breaks.js`: temperature breaks
- `js/ledge.js`: finds the shelf-edge ledge
- `js/gulfstream.js`: Gulf Stream layer
- `js/ocean.js`: Currents and Sea surface height
- `js/radar.js`: rain radar and lightning layer, its age and the replay
- `js/radar-worker.js`: fetches and reads the radar files in the background
- `js/radar-colors.js`: radar colors and the words for rain strength
- `js/mrms.js`: reads NOAA's radar and lightning files (GRIB2)
- `js/map-chips.js`: the lines that must stay in sight on the map: radar age, a storm warning where you are
- `js/warnings.js`: storm warnings from the National Weather Service
- `js/bottomtemp.js`: bottom temperature
- `js/depth.js`: the half-mile depth grid
- `js/bathy.js`: fine depths and the Bottom depth layer
- `js/depthband.js`: Highlight a depth range
- `js/dangers.js`: charted wrecks, rocks, obstructions and fish havens near a tapped spot
- `js/relief.js`: shaded relief
- `js/cobia-run.js`: cobia beach run band
- `js/closed-areas.js`: closed areas, drawn and scored zero
- `js/motor-zones.js`: Florida Bay and the Keys: where the gas motor stays off or only idles, and closed keys: tint, outline, card and day plan line
- `js/no-anchor.js`: banks off Alabama to Texas where you may not anchor: outline and card line

### Scores and fish

- `js/hotspot-engine.js`: the scoring math, no page
- `js/hotspot-worker.js`: runs the scoring over Florida in the background
- `js/hotspots.js`: draws the hot spots and their reasons
- `js/hotspots-west.js`: the same off Mississippi, Louisiana and Texas (red snapper)
- `js/inshore-model.js`: inshore scoring, shared by the card and the worker
- `js/inshore-survey.js`: where FWC nets caught each inshore fish, in the score and on the card
- `js/inshore.js`: inshore layer and card
- `js/modifiers.js`: cold snap, red tide, upwelling and other written extras
- `js/survey.js`: survey catches in the reef fish score
- `js/close-calls.js`: best score first, about equal scores (within 3 points) go to the shorter run
- `js/score-scale.js`: how high a score can go, and the bands (fair, good, very good, prime)
- `js/topspots.js`: Top spots list
- `js/fishrank.js`: Fish to target now, the sheet
- `js/alsocaught.js`: the "Focus on" card: what else a trip for one fish can bring
- `js/fish-water.js`: the one line that says you're in the wrong water for a fish
- `js/fishrank-engine.js`: Fish to target now, the ranking
- `js/box-limits.js`: Your box, reads FWC's bag limit words and adds them up for a crew (no DOM)
- `js/yourbox.js`: Your box in Plan my trip, what it shows and which fish it picks to fill the box
- `js/fishcard.js`: the fish part of the tap card
- `js/fishguide.js`: where, when and what to look for on the fish card
- `js/foodweb.js`: what fish eat, bait now
- `js/staterules.js`: whose water a spot is in west of Florida, and loads those states' rules
- `js/fishrules.js`: size, bag and season block
- `js/closed-seasons.js`: closed-season note on the card
- `js/conditions.js`: buoy, tide and moon notes on the card

### Planning

- `js/tripprep.js`: Plan my trip, steps 1 and 3
- `js/tripprep-engine.js`: builds the gear rundown
- `js/dayplan.js`: Plan my trip, step 2, My day
- `js/drive.js`: drive to the ramp, store search, wash down and drive home (My day)
- `js/drive-engine.js`: road distances and which stops to name first
- `js/dayplan-engine.js`: order, hours and miles of the day
- `js/tripwatch.js`: what changed about a planned trip since you last looked, and its waves and wind in words
- `js/tripbar.js`: the line on the map when a planned trip changed
- `js/boat.js`: the boat: length, lowest side, engines, cruising speed and range check
- `js/longtrip.js`: Long trip page
- `js/longtrip-engine.js`: its fuel math
- `js/ramps.js`: Best ramp, the sheet
- `js/ramps-engine.js`: Best ramp, the ranking
- `js/piers.js`: Fishing piers
- `js/guides.js`: Guides
- `js/rigs.js`: Rigs
- `js/rig-art.js`: tappable rig drawings and sizes
- `js/rig-premium.js`: Everyday / Premium switch
- `js/floatplan.js`: Float plan
- `js/checklist.js`: Boat checklist
- `js/leaving.js`: Leaving from, the button and the list of ramps, marinas and inlets
- `js/inlets.js`: Florida inlets, the passes from Alabama to Texas, and the one you picked
- `js/tidetable.js`: Tides and solunar
- `js/solunar.js`: sun, moon and solunar math
- `js/moon.js`: moon phase and notes

### On the water

- `js/boathelp.js`: Boat trouble (fixes step by step, calling for help, kit, upkeep)
- `js/onwater.js`: ties the on-the-water tools together
- `js/today.js`: Weather and tides, your boat, and the daily line
- `js/forecast.js`: reads the marine forecast and makes the go / no-go call
- `js/goto.js`: Go To
- `js/mob.js`: man overboard and anchor alarm
- `js/beep.js`: alarm sounds
- `js/route.js`: trolling route, the card and the line
- `js/route-plan.js`: trolling route, the planner
- `js/measure.js`: Measure distance
- `js/catchlog.js`: Fish on! and My catches
- `js/tripshare.js`: How was the trip?, the report users can choose to share
- `js/trip-format.js`: what a shared report may hold, used by the app and the server
- `js/reports-url.js`: where reports go; empty = sharing off
- `js/spots.js`: My spots
- `js/gpx.js`: stored waypoints and GPX files
- `js/dots.js`: which reef and wreck dots show at each zoom
- `js/share.js`: share a spot or route by link

### Screens

- `js/rail.js`: the bar, pins and Search
- `js/cards.js`: which cards may share the screen
- `js/more.js`: the one "See more" fold
- `js/a11y.js`: names, focus, Escape and zoom for every sheet
- `js/back.js`: Back on Android closes the open card, not the app
- `js/resume.js`: reopen on the fish and map you had
- `js/notes.js`: Helpful notes switch and the "!" button
- `js/refresh.js`: round-arrow refresh button and the "Updated" line
- `js/icons.js`: line icons
- `js/theme.js`: Day, Night and Sunlight
- `js/theme-boot.js`: opens in the right look with no flash
- `js/map-theme.js`: map colors for each look
- `js/layout-boot.js`: picks the arrangement for this screen (phone, phone on its side, tablet, desktop) before the page draws
- `js/phone-screen.js`: phone held upright: the fish and route line on the bottom bar, Find me, the spot card's handle
- `js/map-tabs.js`: phones: one Map button with three tabs for Layers, Views and Maps
- `js/sun.js`: is it night here, for Auto Night
- `js/safety.js`: the "I agree" note
- `js/tour.js`: first-run tips
- `js/rules-sheet.js`: Tools > Fishing rules
- `js/offline.js`: Download this area, offline pack, Offline badge
- `js/install.js`: Install the app

## Styles: `css/`

- `css/theme.css`: every color, for each look. Colors go nowhere else
- `css/app.css`: the base styles
- `css/rail.css`: the bar and menus, and at its end the button and text sizes for each screen
- `css/screens.css`: switches say OFF, large text, small screens
- `css/layouts.css`: loaded last: what the phone and the desktop arrange differently from the tablet
- `css/panel.css`: Layers and Search
- `css/hotspots.css`: fish and spot cards
- `css/topspots.css`: Top spots
- `css/route.css`: trolling route card
- `css/satellite.css`: satellite label, legend and dates
- `css/tripprep.css`: Plan my trip
- `css/boathelp.css`: Boat trouble
- `css/trip.css`: boat checklist and float plan
- `css/longtrip.css`: Long trip
- `css/piers.css`: Fishing piers
- `css/tides.css`: Tides and solunar
- `css/guides.css`: Guides
- `css/rig-art.css`: rig drawings
- `css/onwater.css`: Weather and tides, Go To, man overboard, anchor
- `css/catchlog.css`: Fish on!
- `css/offline.css`: Download this area

## Data: `data/`

"Built" files come from a tool: change the tool or its input, not the file. `data/sat/` is built when the site is published and is not in the repo.

### Scoring and fish (kept by hand unless it says built)

- `data/hotspot-rules.json`: **source of truth** for scoring 105 fish
- `data/inshore-rules.json`: inshore scoring, 16 fish
- `data/inshore-survey.json`: built, where FWC survey nets caught ten inshore fish
- `data/fish-guide.json`: the lines on the fish cards, every one sourced
- `data/shared-howto.json`: built, how-to lines and captain tips that also hold in another area
- `data/food-web.json`: who eats what, where and when
- `data/slow-bite.json`: when to move and best hours, every line sourced
- `data/closed-areas.json`: where fishing is closed
- `data/closed-seasons.json`: closed-season notes
- `data/regulations.json`: rules reminder words and links, no limits
- `data/state-rules.json`: size, bag and season limits, licenses and reporting for Alabama, Mississippi, Louisiana and Texas, built by the daily job. Never edit
- `data/gulf-waters.json`: where those states' water ends, for reef fish and for all other fish
- `data/fish-rules.json`: size, bag and season limits, built by the daily job. Never edit
- `data/source-reviews.json`: every source, what kind it is, how much we read
- `data/value-sources.json`: which source backs which scored value
- `data/source-match.json`: how a study from elsewhere compares with our water
- `data/source-grades.json`: built, a grade for each source
- `data/florida-waters.json`: built, our water temperatures by month
- `data/reef-survey.json`: built, survey catches per cell
- `data/salinity-zones.json`: built, fresh, mixed and salty water in bays and rivers
- `data/fish-best-water.json`: built, which side of the state waters line boats catch each fish on, and lines written by hand for wahoo and cobia
- `data/fish-waters.json`: built, bay and beach fish not scored past state waters, by area, and why
- `data/reef-fill.json`: built, points on mapped reef
- `data/angler-odds.json`: built, how often boats after a fish caught one
- `data/boat-help.json`: Boat trouble: every step, boat, engine, kit item and source
- `data/also-caught.json`: built, what else those boats caught
- `data/two-fish.json`: one way of fishing for more than one fish, every line sourced
- `data/most-wanted.json`: built, which fish boats go for in each part of Florida and how many they keep
- `data/expert-tips.json`: captain tips
- `data/community-tips.json`: forum, club and store tips
- `data/tip-grades.json`: built, a grade for every tip

### Map

- `data/structures.json`: reefs, wrecks and natural bottom
- `data/structure_types.json`: names for the structure types
- `data/hardbottom.json`: mapped reef and hard bottom
- `data/reef_zones.json`: fish havens
- `data/motor-zones.json`: Florida Bay and the Keys: pole-only, no-motor, idle-speed water and closed keys, with the rule for each; built by `tools/keys_2026_12/motor_zones.py`
- `data/no-anchor.json`: banks off Alabama to Texas where a fishing boat may not anchor (Flower Garden Banks sanctuary, Gulf coral areas); copied from `tools/gulf_places_2026_12/areas.json`
- `data/gulf-places.json`: built, reefs, wrecks, rigs and natural bottom off Alabama, Mississippi, Louisiana and Texas (not scored)
- `data/old-grounds.json`: built, the 1963 fishing grounds
- `data/depth.bin`: built, half-mile depth grid
- `data/depth.json`: built, its size and place
- `data/bathy/`: built, fine depth tiles
- `data/relief/`: built, shaded relief pictures
- `data/contours.json`: built, depth lines
- `data/charted-dangers.json`: built, charted wrecks, rocks, obstructions and fish havens with the least depth over them
- `data/land.json`: built, roads and towns in Florida
- `data/land-near.json`: built, the same for Georgia and Alabama, and every state line
- `data/west/land.json`: built, the same for Mississippi, Louisiana and Texas
- `data/water/`: built, water outline
- `data/west/`: built, depths, depth lines, dangers, relief and water outline from Mississippi to Texas
- `data/inshore/`: built, inshore habitat tiles
- `data/west/inshore/`: built, the same for the bays from Mississippi to Texas
- `data/cobia-run.json`: cobia band by area and month
- `data/cobia-run.png`: built, the band
- `data/sample-waypoints.gpx`: a GPX file to test with

### Planning

- `data/tackle.json`: rods, rigs and bait for every fish
- `data/rigbook.json`: rigs copied from the Rig Book
- `data/rig-parts.json`: what each rig part is and why
- `data/rig-premium.json`: premium parts, sizes and brands
- `data/rig-sizing.json`: swivel and crimp charts from the Rig Book
- `data/rig-knots.json`: how-to-tie drawings from the Rig Book
- `data/guides/`: one file per how-to guide, and the list
- `data/ramps.json`: built, boat ramps
- `data/launches.json`: built, marinas, and the run from each ramp and marina to its inlets
- `data/gulf-launches.json`: built, ramps and marinas from Alabama to Texas, the run to each pass, and the pass's warning
- `data/ramps-sea.bin`: built, distances by water
- `data/ramp-extras.json`: washdowns, closures and fixes by hand
- `data/road-stops.json`: built, gas, ice, stores and washes, and the towns people drive from
- `data/drive-net.json`, `data/drive-net.bin`: built, Florida's roads between towns and ramps (ODbL)
- `data/ramp-barriers.json`: water a ramp route must not use
- `data/piers.json`: built, fishing piers
- `data/gulf-piers.json`: built, fishing piers from Alabama to Texas
- `data/long-trip.json`: long trip page, every line sourced

## Tools: `tools/`

### Run by GitHub

- `tools/fetch_satellite.py`: water temperature and color
- `tools/west_sat.sh`: the same satellite and forecast tools, run for the Gulf west of Florida
- `tools/area.py`: which half of the map a tool builds (`AREA=west`)
- `tools/sst_breaks.py`: temperature breaks
- `tools/gulf_stream.py`: Gulf Stream band
- `tools/gulf_stream_gap.py`: Gulf Stream from the ocean model when the satellite currents lose it
- `tools/fetch_sargassum.py`: weedlines
- `tools/fetch_red_tide.py`: red tide samples
- `tools/fetch_wind.py`: buoys
- `tools/fetch_tides.py`: tide predictions
- `tools/fetch_forecast.py`: NWS marine forecast and warnings
- `tools/fetch_outlook.py`: wave model after day 5
- `tools/rtofs.py`: reads NOAA's ocean model
- `tools/fetch_ocean.py`: currents and sea height
- `tools/fetch_bottom_temp.py`: bottom temperature
- `tools/pull_previous_sat.py`: keeps the last good file when a source fails
- `tools/needs_update.py`: is there anything new to publish
- `tools/data_clock.py`: starts updates on time
- `tools/stamp_sw.py`: version code for app updates
- `tools/check_feeds.py`: feed alarm
- `tools/data_files.py`: fingerprints of the data files, so the app downloads only what changed
- `tools/chart/`: builds and checks the sharp chart from NOAA's data (`data/chart/`, not kept in the repo)
- `tools/road_stops/`: builds the stops and roads for Drive to the ramp; `notes.json` is kept by hand
- `tools/fetch_fish_rules.py`: daily rules job
- `tools/fetch_state_rules.py`, `tools/staterules_map.py`: the same for Alabama to Texas, and the limits written from each state's page
- `tools/fishrules_fwc.py`: reads FWC pages
- `tools/fishrules_season.py`: open or closed from season text
- `tools/fishrules_map.py`: which FWC block belongs to which fish
- `tools/test_fishrules_season.py`: test of the season reader

### Run by hand after a change

- `tools/build_species_docs.py`: rebuilds the fish files
- `tools/fish_card.py`: the shared sections in them
- `tools/check_fish_files.py`: are they alike and up to date
- `tools/grade_sources.py`: source grades
- `tools/grade_long_trip.py`: grades on the long trip page
- `tools/grade_tips.py`: tip grades
- `tools/build_fish_guide.py`: source names and grades in the fish guide
- `tools/share_howto/`: which how-to lines and tips other areas may show ([SHARED-HOWTO](SHARED-HOWTO.md))
- `tools/build_slow_bite.py`: the same for the slow-bite lines
- `tools/build_two_fish.py`: the same for the two-fish lines
- `tools/check_expert_tips.py`: checks captain tips
- `tools/check_community_tips.py`: checks forum, club and store tips
- `tools/import_rigbook.py`: copies rigs from the Rig Book
- `tools/merge_catches.py`: merges catch logs and tests them against the scores

### Rebuild map data

- `tools/fetch_bathy.py`: downloads depths
- `tools/build_bathy.py`: builds the depth files
- `tools/apply_fine_depths.py`: depths of reefs and wrecks
- `tools/build_contours.py`: depth lines, held to NOAA's chart
- `tools/cap_depths.py`: holds tapped depths to NOAA's chart
- `tools/build_dangers.py`: charted wrecks, rocks and obstructions for the tapped card
- `tools/chart_caps.py`: reads NOAA's chart depths for the tools above
- `tools/bathy.py`: reads the finished depths
- `tools/fetch_chart_soundings.py`: chart soundings
- `tools/fetch_relief.py`: downloads relief surveys
- `tools/build_relief.py`: draws shaded relief
- `tools/build_land.py`: roads and towns in Florida
- `tools/build_land_states.py`: state lines, and roads and towns from Georgia to Texas
- `tools/water_fetch.sh`: downloads the water outline
- `tools/build_water_mask.py`: builds it
- `tools/build_inshore.py`: inshore tiles
- `tools/inshore_fetch/`: downloads for them
- `tools/inshore_patches/`: fixes to chart coding
- `tools/gulf_bays_2026_12/`: bays from Alabama to Texas: downloads, habitat and tiles
- `tools/build_ramps.py`: boat ramps
- `tools/build_launches.py`: marinas and runs to the inlets
- `tools/build_cobia_run.py`: cobia band
- `tools/piers/`: piers. `notes.json` there is kept by hand
- `tools/florida_waters.py`: our water temperatures
- `tools/build_store_assets.py`: app icons

### Research rounds: tests and builds that can be run again

- `tools/gulf_states_2026_12/`: builds the water lines off Alabama to Texas
- `tools/angler_odds_2026_12/`: builds the angler odds
- `tools/also_caught_2026_12/`: builds what else boats after a fish caught
- `tools/most_wanted_2026_12/`: builds what boats go for and how many they keep
- `tools/angler_survey_2026_12/`: best months, sizes and seasons from dockside interviews
- `tools/assessment_papers_2026_12/`: spawning months
- `tools/billfish_2026_12/`: sailfish and marlin, tested on observer sets
- `tools/bottom_temp_2026_12/`: how good the bottom temperature is
- `tools/advice_check_2026_12/`: Dec 25 re-read of the sourced fish advice, what was wrong and why (applied once)
- `tools/catch_tests_2026_12/`: offshore scores tested on government catch data: every change with its evidence, results fish by fish
- `tools/captain_tests_2026_12/`: captains' claims tested on real catches
- `tools/salinity_2026_12/`: builds `data/salinity-zones.json`
- `tools/fish_waters_2026_12/`: builds `data/fish-waters.json` from dock interviews and trawl nets, and `data/fish-best-water.json` (`best_water.py`)
- `tools/catch_records_2026_12/`: catches by month, longliners and lagoon nets
- `tools/food_web_2026_12/`: builds the survey catches
- `tools/bait_2026_12/`: food web for every fish, bait months from angler interviews, and the tests of whether bait helps find fish
- `tools/gulf_reef_2026_12/`: Gulf cameras and reef fish depths
- `tools/old_grounds_1963/`: builds the 1963 grounds
- `tools/reef_fill_2026_12/`: builds the reef points
- `tools/reef_survey_2026_12/`: reef fish depths against survey catches
- `tools/regional_lists_2026_12_21/`: which fish are common, occasional or rare where
- `tools/swordfish_2026_12/`: swordfish rules from longline catches
- `tools/trap_sizes_2026_12/`: fish size by depth
- `tools/university_2026_12/`: changes from university studies
- `tools/panhandle_2026_12/`: Panhandle fish: months, yellowfin settings, deep rigs, captain tips, with the evidence and tests
- `tools/destin_science_2026_12/`: Destin fish science: facts from papers and surveys with their quotes, Panhandle months and depths, what was tested
- `tools/panhandle_gaps_2026_12/`: what the Panhandle still lacked: pigfish, lane snapper and blue runner months with the test, white trout, lionfish and mullet advice
- `tools/destin_offshore_2026_12/`: writes the Destin offshore guide (wahoo, tuna, oil rigs), with how it was checked
- `tools/destin_live_bait_2026_12/`: writes the Destin section of the live bait guide, with how it was checked
- `tools/fish_families_2026_12/`: writes the guide on what each fish family shares
- `tools/port_bait_2026_12/`: writes the port by port section of the live bait guide, with sources left out and gaps
- `tools/destin_tips_2026_12/`: Destin and Panhandle captains, writers and shops: tips, card lines, how each was checked
- `tools/gulf_places_2026_12/`: builds the reefs, wrecks and rigs off Alabama, Mississippi, Louisiana and Texas, with the sources and what is left out
- `tools/gulf_ramps_2026_12/`: ramps, marinas, passes and piers for Alabama to Texas (`pier_notes.json` there is kept by hand)
- `tools/west_scores_2026_12/`: which fish get a score off Mississippi, Louisiana and Texas, and the test on real catches
- `tools/gulf_universities_2026_12/`: Alabama to Texas fish research from universities and surveys: card lines, months and depths per state, what is worth asking for
- `tools/gulf_states_2026_12/`: Alabama, Mississippi, Louisiana and Texas captains: tips, card lines and bait ports
- `tools/destin_places_2026_12/`: Destin fish buoys, SS United States and reef camera spots: builds and applies them
- `tools/yellowfin_2026_12/`: yellowfin catches off Canaveral
- `tools/content_fixes_2026_12_21.py`: Dec 21 fixes: hides four bad structures, drops a duplicate ramp

### Applied once: kept as a record, do not run again

- `tools/add_wfs_hardbottom.py`: Gulf live bottom
- `tools/captain_seminars_2026_12/`: tips from 22 seminars
- `tools/captain_videos_2026_12/`: tips from 18 captain videos
- `tools/exact_reefs_2026_12/`: exact reef survey spots off east Florida
- `tools/genoun_seminars_2026_12/`: tips and rigs from nine Capt. Mike Genoun videos
- `tools/inshore_catch_2026_12/`: inshore scores tested on FWC net catches, the catch map and the month changes
- `tools/jax_inshore_2026_12/`: northeast Florida inshore tune-up
- `tools/consensus_2026_12/`: facts from research papers found with Consensus, the quote behind each, what was left out, score questions tested on real catches
- `tools/atlantic_areas_2026_12/`: captain tips and fish card lines for the Southeast and Space Coast (`add_tips.py`, `add_lines.py`, safe to run again), and the test of whether Miami fishes like the Keys (`miami_check.py`)
- `tools/ramp_fees_2026_12/`: ramp fees and closures outside the Keys, from the pages of the cities, counties and parks that run them
- `tools/no_entry_2026_12/`: waters nobody may enter outside the Keys: manatee zones, bird islands, bases, ports and power plants
- `tools/keys_2026_12/`: Florida Keys, Florida Bay and Biscayne Bay: captains' tips and card lines, waters nobody may enter, ramp fees, hidden months
- `tools/east_coast_2026_12/`: Space Coast and Southeast, round two: tips, card lines, months from dock interviews, the lane snapper count, what is still missing
- `tools/east_coast_temp_2026_12/`: winter water temperature on real Space Coast and Southeast trips, and the card lines from it
- `tools/panhandle_temp_2026_12/`: winter water temperature on real Panhandle trips, and the card lines from it
- `tools/podcast_winners_2026_12/`: tips from tournament winners
- `tools/rig_art_2026_12/`: rig drawings
- `tools/rig_sets_2026_12/`: the Dec 23 rigs
- `tools/science_2026_12/`: the Dec 18 science round
- `tools/area_match_2026_12/`: every area next to Jacksonville: gaps, hidden months
- `tools/last_howto_2026_12/`: local how-to lines for the last fish without any in the Southeast, Southwest and Big Bend, and the gaps left
- `tools/northeast_2026_12/`: Northeast Florida: 19 month values, captain tips, card lines and winter water temperatures
- `tools/sw_bigbend_2026_12/`: Southwest and Big Bend: hidden months, the deep Gulf area, local captains' tips and card lines, water temperature on real trips (`water_temp.py`), and the second round (`gaps.py`)
- `tools/tackle_2026_12/`: the first tackle file

## Trip report server: `server/reports/`

- `server/reports/worker.js`: receives, deletes and hands out trip reports (Cloudflare Worker), not part of the site
- `server/reports/schema.sql`: its one table
- `server/reports/wrangler.toml`: its settings, no keys

## Jobs: `.github/workflows/`

- `.github/workflows/pages.yml`: builds the satellite data when NOAA has a new hour, and publishes the site
- `.github/workflows/data-clock.yml`: starts that on time
- `.github/workflows/chart.yml`: weekly, rebuilds the sharp chart and keeps it on the chart-data release
- `.github/workflows/checks.yml`: checks on every pull request
- `.github/workflows/feed-alarm.yml`: twice a day, opens an issue while a data feed is overdue
- `.github/workflows/reports.yml`: run by hand, sets up or updates the trip report server
- `.github/workflows/road-stops.yml`: twice a month, looks for a new map and rebuilds gas, ice and washdown stops
- `.github/workflows/fish-rules.yml`: daily FWC and NOAA rules check, opens an issue on changes

## Test pages and samples: `dev/`

- `dev/motor-zones-check.mjs`, `dev/motor-zones-places.json`: known places in Florida Bay and the Keys and what the app must say about the motor there
- `dev/hotspots.html`, `dev/satellite.html`, `dev/tools.html`, `dev/rig-art.html`: test pages, not published
- `dev/d1-stand-in.mjs`: for the checks: plays the trip report database
- `dev/map-button.mjs`: for the checks: opens Maps, Layers or Views on any screen size
- `dev/open-check.mjs`: drops app files on purpose while the app opens with no signal; it must open anyway
- `dev/safety-check.mjs`: leaving from Destin: right rules, float plan place and clock, anchor alarm sound
- `dev/samples/`, `dev/redtide_sample.json`: saved replies the checks use
- `dev/reef-survey/`: survey catches packed for the checks
- `dev/sharp-chart/`: a small chart of Mayport the sharp chart check uses
- `dev/contours-soundings.json`: NOAA chart depths left out of the depth lines, to test them
- `dev/contours-soundings-west.json`: the same from Mississippi to Texas
- `dev/gulf-piers-check.mjs`: piers from Alabama to Texas: sourced, closed ones say so, nothing made for Florida
- `dev/gulf-ports-check.mjs`: leaving from Alabama to Texas: never offered in Florida, never Florida's fish
- `dev/land-check.mjs`: roads, towns and state lines: right places, right side, one switch
- `dev/west-scores-check.mjs`: fish scores off Mississippi, Louisiana and Texas
- `dev/west-check.mjs`: the Gulf west of Florida: nothing extra in Florida, everything there, no seam
- `dev/backcheck-2026-12-19-season-changes.json`: season values changed on Dec 19
