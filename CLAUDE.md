# CLAUDE.md

Guide for anyone (human or AI) changing this repo. Read this first, then the docs it points to.

**Hotspot Fishing Map** is an offline-capable fishing map for all of Florida, built as a Progressive Web App:
plain HTML, CSS and JavaScript with MapLibre GL JS, no backend server, hosted on GitHub Pages.
Live: https://samhawkins29.github.io/hotspot-fishing-map/

**★ Main point: more fish, less time** (Samuel, 2026-12-24). Put people on fish fast, using real data. No fuel math. Judge features and
rankings by it. See [docs/STANDARDS.md](docs/STANDARDS.md#purpose).

**Goal: useful to someone brand new to fishing, and to an experienced angler too.** Samuel started it knowing nothing about
fishing, so it has what a newcomer wants to see; as he learns, it gains what experienced people want. Add the advanced
material without burying the simple view a newcomer needs. See [docs/STANDARDS.md](docs/STANDARDS.md#purpose).

**Fishing aid only. Not for navigation.** This line stays on the start screen (the "I agree" note), in Settings > Safety note, on the daily weather bar and Weather and tides card, on the terms page and in every GPX export. There is no always-on footer on the map (Samuel's call, Dec 20).

## The non-negotiables

1. **Free public data only.** US government and Florida public records (NOAA, FWC/FWRI, NPS, FL DEP, county reef programs).
   Never scrape or copy FishTrack, Garmin/ActiveCaptain, Navionics, divespots.com, paid spot lists or any site whose terms
   forbid republishing. See [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md).
2. **Size, bag and season rules come only from `data/fish-rules.json`**, which a daily job rebuilds from FWC and NOAA
   pages (`tools/fetch_fish_rules.py`, see [docs/FISH-RULES.md](docs/FISH-RULES.md)). Never type limits into code or
   other data files. Every place that shows them must also say to confirm in the FWC Fish Rules app or with FWC/NOAA.
   Season values in the hot spot rules mean *when the fish are around*, not legal seasons.
3. **Very simple UI with good defaults.** Few knobs, big touch targets, advanced options folded away. If a feature needs a
   setting, pick a sensible default first and hide the setting.
4. **`data/hotspot-rules.json` is the source of truth** for species scoring. Do not regenerate it from the old build
   scripts in project files; they are stale. Edit the JSON (or a reviewed patch script) and run the checks.
5. **Science-backed and checked against the real world.** **Never add a value without a cited source**: leave the gap and say it is
   unknown (older estimates are still labeled). Every source is rated and the rating counts in the score
   ([docs/SOURCE-RATINGS.md](docs/SOURCE-RATINGS.md)).
   Big changes get a back-check against agency data, peer-reviewed work, charter reports and forums.
   See [docs/SCORING.md](docs/SCORING.md).
6. **Wahoo trolling line: waypoints in 120–300 ft (prefer 150–250 ft), no leg under 110 ft.** See [docs/ROUTE.md](docs/ROUTE.md).
7. **Target device: Samsung Galaxy Tab S11 in Chrome** (Android tablet). Windows Chrome second. Test in sunlight-readable
   high-contrast mode too.
8. **GitHub: use the `samhawkins29` account only** for commits, pushes and PRs on this repo.
9. **Every change gets a [CHANGELOG.md](CHANGELOG.md) entry** (when, what, why) in the same PR.
10. **Each fish has one knowledge file** in [docs/species/](docs/species/INDEX.md), with the same sections as every other fish and its gaps shown.
    Keep it current when its rules or what we know change. See [docs/FISH-FILES.md](docs/FISH-FILES.md).

Full list with reasons: [docs/STANDARDS.md](docs/STANDARDS.md).

## Docs

| File | What's in it |
|---|---|
| [docs/STANDARDS.md](docs/STANDARDS.md) | Every rule and preference the owner has set, and how to work in this repo |
| [CHANGELOG.md](CHANGELOG.md) | Timeline of every change: when, what, why |
| [docs/species/INDEX.md](docs/species/INDEX.md) | One file per fish: what we've learned, live values, changes and why, where the data is |
| [docs/FISH-FILES.md](docs/FISH-FILES.md) | The shared sections of every fish file, where each is filled from, how to fill a gap |
| [docs/species/GAPS.md](docs/species/GAPS.md) | Built: what is still missing, fish by fish |
| [docs/HISTORY.md](docs/HISTORY.md) | The plan, what's in progress, known gaps |
| [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md) | Endpoints, CORS status, the satellite data job, the structure database, what's blocked |
| [docs/DEPTHS.md](docs/DEPTHS.md) | Depth data: sources, how it is built, how well it matches divers and charts, the Bottom depth layer |
| [docs/RELIEF.md](docs/RELIEF.md) | Shaded relief layer: which surveys, where there are none, how it is built, offline sizes |
| [docs/SCORING.md](docs/SCORING.md) | How hot spots are scored, the rules file, validation and audits |
| [docs/FISH-GUIDE.md](docs/FISH-GUIDE.md) | Where each fish is by month and area, water temperature, food and what to look for: every line sourced, gaps shown |
| [docs/SOURCE-RATINGS.md](docs/SOURCE-RATINGS.md) | How every source is graded A to F and how the grade counts in the score |
| [docs/BOTTOM-TEMP.md](docs/BOTTOM-TEMP.md) | Bottom temperature layer: source, checks against real casts, why it isn't in the score |
| [docs/FOOD-WEB.md](docs/FOOD-WEB.md) | Survey catches in the reef fish score, the food web (who eats what, where, when), test results and limits |
| [docs/ASSESSMENT-PAPERS.md](docs/ASSESSMENT-PAPERS.md) | What the red snapper assessment papers say next to our settings, the 1963 fishing grounds layer, mapped reef fill in the score |
| [docs/SWORDFISH.md](docs/SWORDFISH.md) | Swordfish scoring: where each number comes from, the test on NOAA longline catches, what is still unknown |
| [docs/ROUTE.md](docs/ROUTE.md) | Trolling breaks and the trolling route ("wahoo line") rules |
| [docs/BEFORE-YOU-GO.md](docs/BEFORE-YOU-GO.md) | Boat checklist and float plan (Plan > Get ready) |
| [docs/LONG-TRIPS.md](docs/LONG-TRIPS.md) | Long trip page (Dry Tortugas, Bahamas): how the fuel figure is worked out, sources, what to re-read and when |
| [docs/ON-THE-WATER.md](docs/ON-THE-WATER.md) | Today card (NWS marine forecast, go / no-go guide), Go To, man overboard, anchor alarm, My spots, share by link, first-run tips |
| [docs/TIDES.md](docs/TIDES.md) | Tides and solunar table: NOAA tide times, how solunar times are worked out, how weak the evidence is |
| [docs/CATCH-LOG.md](docs/CATCH-LOG.md) | Catch log ("Fish on!"): record format, shared Drive log, merge/check tool, open item on public catches |
| [docs/MENUS.md](docs/MENUS.md) | The left bar and its menus: what goes in Plan, Tools, Me, Layers, Views and Settings, and how to add a row |
| [docs/CARDS.md](docs/CARDS.md) | Which cards and sheets may be open together (no piling up), what is in view and what goes under "See more", tap card size, water temp legend fold |
| [docs/UI-CHECK.md](docs/UI-CHECK.md) | Best practices for every screen with sources: button and text size, how much shows at once, keyboard and screen reader, what was measured |
| [docs/HELP-NOTES.md](docs/HELP-NOTES.md) | Helpful notes: the Settings switch, the "!" button, how to write a note, what must never be hidden |
| [docs/LAYERS.md](docs/LAYERS.md) | What is drawn on top of what, one full-color picture at a time, how the Layers list is grouped, how to add a layer |
| [docs/SHARP-CHART.md](docs/SHARP-CHART.md) | Our own chart drawn from NOAA's chart data (Maps > Sharp chart): what shows when, safe rounding, weekly update, offline, checks |
| [docs/VIEWS.md](docs/VIEWS.md) | Map views: one-tap presets per kind of fishing and saved views |
| [docs/CURRENTS.md](docs/CURRENTS.md) | Currents and Sea surface height layers: NOAA RTOFS model, how close it is to radar and satellite readings, sources for the notes |
| [docs/OFFLINE.md](docs/OFFLINE.md) | Offline: what is saved and when, Download this area, weak-signal timeout, what needs internet, how to test offline |
| [docs/PIERS.md](docs/PIERS.md) | Fishing piers: the state list, which ones we checked and when, what anglers catch there, how to refresh it |
| [docs/RAMPS.md](docs/RAMPS.md) | Best ramp for a fish: data, scoring, washdown, barriers, gaps |
| [docs/GUIDES.md](docs/GUIDES.md) | Guides (Plan > Guides): one JSON file per how-to guide, block format, live bait guide and its science verdict |
| [docs/DAY-PLAN.md](docs/DAY-PLAN.md) | Day planner (Plan my trip, steps 1 and 2): spots, order, best hours, what to do when it's slow, range check, saved days |
| [docs/TRIP-PREP.md](docs/TRIP-PREP.md) | Plan my trip (was Trip prep): the three steps, tackle knowledge base (rods, rigs, bait, focus per fish), sources, saved trip, Plan > Rigs |
| [docs/FISH-RULES.md](docs/FISH-RULES.md) | Daily FWC/NOAA fishing rules job: what it reads, what it can't, how to fix it |
| [docs/TIP-TRUST.md](docs/TIP-TRUST.md) | Forum, club and store tips (`data/community-tips.json`), zero-trust grading of every tip and poster (`data/tip-grades.json`), blocked sites |
| [docs/EXPERT-TIPS.md](docs/EXPERT-TIPS.md) | Captain and expert tips library (`data/expert-tips.json`): schema, credit rules, captain roster by city, ongoing back-check |
| [docs/STORE.md](docs/STORE.md) | Google Play (Android) and Microsoft Store (Windows) launch: wrappers, store answers, data safety, owner-only steps |
| [README.md](README.md) | User-facing feature list and rebuild commands |
| [terms.html](terms.html) | Terms of Use, disclaimer, privacy notice |

## Layout

```
index.html, terms.html, privacy.html, manifest.webmanifest, sw.js   app shell, terms, privacy policy, PWA manifest, service worker
store/     Play store icon, files for the samhawkins29.github.io repo (Android app link), see docs/STORE.md
js/        app.js (map, layers, tap-to-read), more.js (the one "See more" fold), fishcard.js (fish part of the tap card), map-ready.js (add layers without waiting for the NOAA chart), chart-tiles.js (chart picture size, asks again for missing pieces, never stretches one, plain land and water underneath), calm.js (calm start: turns old layer switches off once), satellite.js + gapmap.js (cloud gaps and their age), bottomtemp.js (bottom temperature), hotspots.js + hotspot-engine.js + hotspot-worker.js, ocean.js (Currents and Sea surface height layers), survey.js (survey catches in the reef fish score), foodweb.js (what fish eat, bait now), fishguide.js (where, when and what to look for on the fish card),
           inshore.js + inshore-model.js (inshore card and layer, and the scoring they share with the worker), topspots.js, breaks.js, route.js + route-plan.js, inlets.js, panel.js, gpx.js + spots.js (My spots: saved places, typed coordinates), measure.js,
           chart-sharp.js + chart-draw.js + chart-tilefiles.js + chart-explain.js (the sharp chart: on/off and taps, look, files, words),
           cobia-run.js, relief.js (shaded relief of the bottom), views.js (map views), stack.js (drawing order of every layer, one picture at a time), restore.js (tools and views put back what they turned on), cards.js (which cards may share the screen), more.js (the shared "See more" fold), catchlog.js (catch log), ramps.js + ramps-engine.js (best ramp for a fish), fishrank.js + fishrank-engine.js (fish to target now), close-calls.js (within 3 points the shorter run goes first), floatplan.js + checklist.js (before you go), safety.js, depth.js + bathy.js (depth grid, fine depths and the Bottom depth layer), raster.js, watermask.js (clips color layers to water), geo.js, fishrules.js (size/bag/season block on fish cards),
           tripprep.js + tripprep-engine.js (Plan > Plan my trip, gear rundown), dayplan.js + dayplan-engine.js (its spots and hour by hour day), boat.js (cruising speed, range check), piers.js (Plan > Fishing piers, pier dots), longtrip.js + longtrip-engine.js (Plan > Long trip: fuel, gear and permits for the Tortugas and Bahamas), refresh.js (round-arrow refresh button, "Updated" line), rig-art.js (tappable rig drawings + size drop-down), rig-premium.js (Everyday / Premium switch), offline.js (Plan > Download this area, offline pack, Offline badge), install.js (Me > Install the app), guides.js (Plan > Guides), rigs.js (Plan > Rigs),
           onwater.js + forecast.js + today.js + goto.js + mob.js + share.js + tour.js + beep.js (on the water: Today, Go To, man overboard, anchor alarm, share by link, first-run tips), sun.js (auto Night), notes.js (helpful notes switch and the "!" button), a11y.js (names, focus, Escape and zoom for every sheet), rules-sheet.js (Tools > Fishing rules), tidetable.js + solunar.js (Plan > Tides and solunar)
css/       app.css, panel.css, route.css, satellite.css, tides.css, screens.css (loaded last)
data/      hotspot-rules.json, reef-survey.json (built, survey catches per cell), reef-fill.json (built, mapped reef points for scoring), old-grounds.json (built, 1963 grounds layer), food-web.json (hand-kept), fish-guide.json (hand-kept, every line sourced), slow-bite.json (hand-kept, when to move and best hours, every line sourced), source-reviews.json + value-sources.json (hand-kept, every source and which value it backs) + source-match.json (hand-kept, how a study from elsewhere compares with our water) + florida-waters.json (built) + source-grades.json (built), inshore-rules.json, structures.json, hardbottom.json, reef_zones.json, depth.bin/json, bathy/ (fine depth tiles), relief/ (shaded relief pictures),
           contours.json, regulations.json, fish-rules.json (daily job), rig-parts.json (tap-a-part text) + rig-premium.json (premium parts, sizes, brands) + rig-sizing.json (swivel/crimp charts from the Rig Book) + rig-knots.json (how-to-tie drawings from the Rig Book), expert-tips.json (captain tips library), community-tips.json + tip-grades.json (forum/club tips, zero-trust grades), angler-odds.json (built, how often boats after a fish caught one), ramps.json + ramps-sea.bin + ramp-extras.json + ramp-barriers.json (best ramp), tackle.json (trip prep), rigbook.json (Rig Book rigs, imported), piers.json (built, fishing piers), long-trip.json (long trip page, hand-kept, every line sourced), guides/ (one JSON per how-to guide + index.json), salinity-zones.json (built, fresh and salty water, fish not scored there), water/ (water outline), cobia-run.json/png, inshore/ tiles, sample-waypoints.gpx
           data/sat/ is built in CI (gitignored)
tools/     Python builders: fetch_satellite.py, sst_breaks.py, fetch_bathy.py + build_bathy.py + build_contours.py + cap_depths.py + chart_caps.py + apply_fine_depths.py + bathy.py (depths and depth lines, held to NOAA's chart, see docs/DEPTHS.md), fetch_relief.py + build_relief.py (shaded relief, see docs/RELIEF.md), fetch_chart_soundings.py,
           build_inshore.py, build_water_mask.py, build_ramps.py, add_wfs_hardbottom.py (Gulf live bottom, applied once), exact_reefs_2026_12/ (exact reef survey spots off east Florida, applied once), gulf_reef_2026_12/ (Gulf camera stations and reef fish depths, re-runnable), build_cobia_run.py, merge_catches.py (shared catch log), check_expert_tips.py (captain tips checks), grade_sources.py (source grades), grade_long_trip.py (grades for the long trip page), piers/ (builds data/piers.json; notes.json there is hand-kept), florida_waters.py (our water temperatures, to compare studies with), build_fish_guide.py (source names and grades in the fish guide), build_slow_bite.py (the same for slow-bite.json), grade_tips.py + check_community_tips.py (tip grades, forum/club tips), build_species_docs.py + fish_card.py (fish files) + check_fish_files.py (are they all alike and up to date), import_rigbook.py (Rig Book rigs into trip prep), fetch_forecast.py (NWS marine forecast, CI), fetch_outlook.py (NOAA wave model after day 5, CI), rtofs.py + fetch_ocean.py (NOAA ocean model: currents and sea height, CI), gulf_stream_gap.py (Gulf Stream from that model when the satellite currents lose it, CI), fetch_bottom_temp.py (bottom temperature, CI) + bottom_temp_2026_12/ (its checks, re-runnable), stamp_sw.py (version code for app updates, CI), check_feeds.py (feed alarm, CI), needs_update.py (is there anything new to publish, CI), data_files.py (fingerprint of every data file, so devices download only what changed, CI), content_fixes_2026_12_21.py + regional_lists_2026_12_21/ (re-runnable patch scripts), reef_survey_2026_12/ (reef fish depths checked against survey catches, re-runnable), food_web_2026_12/ (builds data/reef-survey.json), catch_records_2026_12/ (catches by month from longline logbooks and lagoon nets), old_grounds_1963/ + reef_fill_2026_12/ (build data/old-grounds.json and data/reef-fill.json), assessment_papers_2026_12/ (spawning months, re-runnable), angler_survey_2026_12/ (best months, sizes and season corrections from NOAA dockside interviews, re-runnable), angler_odds_2026_12/ (builds data/angler-odds.json), billfish_2026_12/ (sailfish and marlin seasons and depths, tested on NOAA observer sets), swordfish_2026_12/ (swordfish rules from longline catches, re-runnable), yellowfin_2026_12/ (yellowfin catches off Canaveral for its check, re-runnable), rig_art_2026_12/ and rig_sets_2026_12/ (rig drawings and the Dec 23 rig set, applied once), advice_check_2026_12/ (Dec 25 re-read of the sourced fish advice: what was wrong and why, applied once), genoun_seminars_2026_12/ (tips, rigs and card lines from nine Capt. Mike Genoun videos, applied once), captain_tests_2026_12/ (captains' claims tested on real catches, and the season changes that came of it, re-runnable), captain_seminars_2026_12/ (tips and card lines from 22 seminars, applied once), podcast_winners_2026_12/ (tips and card lines from tournament winners and podcasts, applied once), captain_videos_2026_12/ (tips and card lines from 18 more Florida captain videos, applied once), salinity_2026_12/ (builds data/salinity-zones.json), science_2026_12/ (applied once, do not re-run)
docs/      standards, history, data sources, scoring, route; docs/species/ one file per fish + INDEX.md
dev/       Node checks and test pages (not deployed)
vendor/    MapLibre GL JS (ESM) and Noto Sans glyphs
.github/workflows/pages.yml   builds data when NOAA has a new satellite hour (asked 4x an hour, GitHub skips many) and deploys Pages
.github/workflows/data-clock.yml   starts pages.yml on time (tools/data_clock.py), see docs/DATA-SOURCES.md
.github/workflows/chart.yml   weekly: tools/chart/ rebuilds data/chart/ (the sharp chart, gitignored) from NOAA, checks it, puts it on the chart-data release
.github/workflows/checks.yml   runs the checks that need no browser, plus dev/update-check.mjs, on every pull request
.github/workflows/feed-alarm.yml   twice a day: opens an issue while any data feed is overdue (tools/check_feeds.py)
.github/workflows/fish-rules.yml   daily FWC/NOAA rules check: commits data/fish-rules.json, opens an issue on changes
```

## Before you open a PR

```
node dev/bathy-check.mjs                        # depths vs what divers and trap crews measured (if depth data changed)
node dev/depth-card-check.mjs                   # tapped depth on the card, average beside it, steep bottom warning (Playwright)
node dev/contours-check.mjs                     # depth lines vs NOAA chart depths near the inlets (if data/contours.json changed)
node dev/relief-check.mjs                       # shaded relief: files, layer switch, tapped card (Playwright)
node dev/hotspot-checks.mjs                     # engine sanity numbers
node dev/fresh-water-check.mjs                   # sea fish not scored in fresh water, nothing else changed (if scoring or salinity-zones.json changed)
node dev/one-score-check.mjs                     # map, Top spots, Plan and card give a spot the same score (if scoring, inshore or worker code changed)
node dev/pick-check.mjs                          # Top spots: one start, list stays put, tap opens the named card; Search finds fish by the names people use (Playwright)
node dev/reef-survey-check.mjs                  # reef fish spots vs held-back survey catches (if reef fish rules changed)
node dev/survey-history-check.mjs                # survey catches in the score, tested on years it never saw (if scoring or survey data changed)
node dev/gulf-stations-check.mjs                 # Gulf camera catches in the score, on stations it never saw (same cases)
node dev/food-web-check.mjs                     # food web: sources, months, depths (if data/food-web.json changed)
node dev/fish-guide-check.mjs                   # fish guide and source grades (if fish-guide.json, source-reviews.json or value-sources.json changed)
node dev/swordfish-catch-check.mjs               # swordfish score vs NOAA longline catches it never saw (if swordfish rules, depths or the engine changed)
node dev/yellowfin-catch-check.mjs               # yellowfin color off Canaveral vs NOAA longline catches it never saw (if yellowfin rules or depths changed)
node dev/route-check.mjs                        # route planner rules (wahoo band, floors, length)
node dev/species-audit.mjs --month 12 --mode ideal   # every fish shows where it's in season
node dev/catchlog-check.mjs                     # catch log exports and merge tool
node dev/trip-check.mjs                         # float plan message and boat checklist
node dev/plan-check.mjs                         # Plan my trip start to finish, every Plan page fits its box, phone to tablet and 150% text (Playwright)
node dev/dayplan-check.mjs                       # day planner: order, hours, miles, range, forecast, closures, slow-bite sources
node dev/longtrip-check.mjs                     # long trip page: fuel math, every line sourced, sheet and day plan card (Playwright)
node dev/piers-check.mjs                        # fishing piers: every line sourced, catch numbers, sheet, dots, search (Playwright)
node dev/tackle-check.mjs                       # trip prep tackle knowledge base and rundowns
node dev/menus-check.mjs                         # left bar: every row in one home, menus fit the tablet, old pins still work (Playwright)
node dev/ui-check.mjs                            # every sheet: focus, name, Escape, 44 px buttons, 200% text, two-finger zoom, man overboard (Playwright)
node dev/cards-rigs-check.mjs                    # cards never pile up, nothing hides under the Go To bar, Plan > Rigs (Playwright)
node dev/guides-check.mjs                       # Plan > Guides (sources, rig ids, no typed limits)
node dev/layers-check.mjs                       # every layer has its place, one picture at a time, map views, old saved views (Playwright)
node dev/toggle-check.mjs                       # turning a tool or map view off puts back what it turned on
node dev/speed-check.mjs                        # opens from saved copies, downloads only what changed (if sw.js, js/satellite.js or how data loads changed) (Playwright)
node dev/offline-check.mjs                      # every data file saved for offline, area download tile addresses
node dev/rig-art-check.mjs                      # rig drawings: every part explained, matched sizes, parts in order
node dev/rig-premium-check.mjs                  # premium version of every rig: brands make the size, matched ratings, titanium knots, wording
node dev/freshness-check.mjs                     # new satellite data reaches an open app, weak signal, refresh buttons on the cards, label and Maps menu (Playwright)
node dev/chart-text-check.mjs --part zooms        # chart text keeps its size at every zoom; --part slow: slow or dead chart server (Playwright)
node dev/chart-wait-check.mjs                    # hot spots and layers start while the NOAA chart server hangs (Playwright)
node dev/sharp-chart-check.mjs                   # sharp chart: safety rules of the drawing, switches, tap, offline (Playwright)
python3 tools/chart/check_chart.py raw data/chart   # sharp chart vs NOAA's data (if tools/chart/ changed; CI runs it too)
node dev/gaps-check.mjs                          # cloud gaps layer, water temp label folds / opens / X (Playwright)
node dev/bottomtemp-check.mjs                    # bottom temperature: file, layer switch, tap and reef card (Playwright)
node dev/help-notes-check.mjs                       # Helpful notes switch and "!" buttons, no safety text can be hidden (Playwright)
node dev/ocean-check.mjs                         # Currents and Sea surface height: math, separate switches, day buttons, old data (Playwright)
node dev/spots-check.mjs                         # My spots: typed coordinates, save, edit, delete, GPX, search (Playwright)
node dev/season-dates-check.mjs                  # open or closed on any date, the right FWC region for a point (if the rules job or js/fishrules.js changed)
python3 -I dev/season-reader-check.py             # reads FWC season text right on any date (if tools/fishrules_season.py changed)
node dev/onwater-check.mjs                      # Today forecast parsing and go / no-go call, share links, Go To math, anchor alarm
node dev/tides-check.mjs                        # tide table, solunar and moon times against an astronomy library (Playwright)
node dev/update-check.mjs                         # app updates on weak signal, opening offline after one (if sw.js changed, Playwright)
python3 -I dev/backend-check.py                  # version stamp and feed alarm (if tools/stamp_sw.py or check_feeds.py changed)
python3 dev/data-clock-check.py                  # data clock rounds (if tools/data_clock.py changed)
python3 dev/gulf-stream-gap-check.py            # Gulf Stream gap filler (if tools/gulf_stream*.py changed)
python3 dev/outlook-check.py                     # long-range wind and seas job (if tools/fetch_outlook.py changed)
node dev/fishrank-check.mjs                      # fish to target now: every inlet, known seasons, runs by water
node dev/close-calls-check.mjs                   # shorter run first within 3 points: the rule, runs by water, held-back trap catches
node dev/store-check.mjs                        # manifest, icons, privacy page matches terms, store files
python3 -I tools/check_fish_files.py            # every fish file has the same sections and says what the data says
python3 -I tools/check_expert_tips.py           # captain tips library (if data/expert-tips.json changed)
python3 -I tools/grade_tips.py && python3 -I tools/check_community_tips.py   # re-grade all tips (if either tips file changed)
```

- Smoke-test in headless Chrome (Playwright) with no console errors; screenshot at tablet size.
- Add new shell files to `SHELL_FILES` in `sw.js`, or they are missing offline. `VERSION` needs no bump: the deploy adds a code made from the app files.
  A new data file the app loads goes in `CORE_DATA` (sw.js) or `PACK_STATIC` (js/offline.js), or it won't work offline.
- If a data source changes, update the credits in `terms.html` (section 8) and [docs/DATA-SOURCES.md](docs/DATA-SOURCES.md).
- If GPS or data handling changes, update the privacy section of `terms.html` and the same list in `privacy.html` (store listings link it), and the Data safety answers in docs/STORE.md.
- If you changed anything about a fish (rules, fish guide, food web, tackle, tips, source grades), run `python3 -I tools/build_species_docs.py`
  (`--cards` without project files), then `python3 -I tools/check_fish_files.py`, and commit `docs/species/`. Put what you
  learned (forum report, paper) in that fish's "What we've learned" or "Notes" section, and add a `MANUAL_CHANGES` note
  in the script for changes it can't see.
- **Add an entry to [CHANGELOG.md](CHANGELOG.md) in the same PR**: when, what changed, and why. Every change, no exceptions.
- Write PR descriptions in plain angler language: what changed for the person on the boat, then how it was tested.
