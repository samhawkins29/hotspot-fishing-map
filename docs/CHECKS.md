# Checks

What each check proves and when to run it. Run the group for what you changed.

- **Run on GitHub by themselves** on every pull request (`.github/workflows/checks.yml`): every `dev/*.mjs` that needs no browser, except the two `jax-` ones, plus
  `update-check.mjs`, `backend-check.py`, `data-clock-check.py`, `outlook-check.py`, `season-reader-check.py`, `check_fish_files.py`, `check_expert_tips.py` and `check_community_tips.py`. A new
  `dev/*.mjs` is picked up by itself. Red doesn't stop a merge, so look.
- **Browser** means it opens the app in headless Chrome (Playwright). Except for `update-check.mjs` and `open-check.mjs`, GitHub does not run these: run them yourself. Run
  `plan-check.mjs` alone, because it fails when other browser checks run beside it.
- How to run: `node dev/<name>.mjs`, or `python3 -I <path>.py`. Needs `pip install -r tools/requirements.txt`.
- A passing check only proves what its line says. For a score change the [rest of the rule](../CLAUDE.md#before-you-call-it-done) still counts.

## Scores, seasons and depths

Run when: any change to scoring, `data/hotspot-rules.json`, inshore rules, depths or structure data.

| Check | What it proves |
|---|---|
| `dev/hotspot-checks.mjs` | Engine sanity numbers. |
| `dev/engine-check.mjs` | Season gate and badges, slow-month cap, rings, ties, cloud gaps, through the real worker. |
| `dev/modifiers-check.mjs` | Written modifiers (cold snap, red tide, mullet run...) and the x0.7 to x1.3 cap. |
| `dev/one-score-check.mjs` | Map, Top spots, Plan and card give a spot the same score. |
| `dev/species-audit.mjs` | Prints each fish's heat-map water and Top spots by region (`--month 12 --mode ideal`). **It never fails: read the table.** A fish that lost its water shows up only there. |
| `dev/contours-check.mjs` | Depth lines don't claim more water than NOAA's chart near the inlets (if `data/contours.json` changed; `--inlets` lists each inlet). |
| `dev/contours-check.mjs --west` | The same from Mississippi to Texas (if `data/west/contours.json` changed). |
| `dev/fresh-water-check.mjs` | Sea fish get no score where the water is too fresh, and keep it where NOAA has them (about 100 s; `--table` lists the water each fish loses). |
| `dev/fish-water-check.mjs` | The "wrong water for this fish" line: facts, sources, places people know, and never on a spot the map calls very good; fish boats catch closer in stay fair past state waters (about 60 s; `--clash` lists fish that score high where boats don't catch them, `--held` the ones held at fair past state waters). |
| `dev/fish-waters-check.mjs` | No fish is a hot spot past state waters where boats and trawl nets don't catch it, unless the reason it stays is written down; nothing else changes (about 60 s; `--table` lists the squares each fish loses). Ocean water inside the state line is not covered. |
| `dev/closed-areas-check.mjs` | Closed areas and Keys no-take zones score zero for the fish they close. |
| `dev/motor-zones-check.mjs` | Pole-only, no-motor and idle-speed water in Florida Bay and the Keys: 50-odd known places say the right thing, marked channels are open, rules cited, saved for no signal. |
| `dev/no-entry-check.mjs` | Manatee, bird, base and port waters nobody may enter: no bay hot spot inside while closed, scores again when open, no ramp inside, a tap says closed, Fleming Key Cut stays a way through (about 40 s). |
| `dev/inshore-check.mjs` | Inshore scoring: tide, cold snap, ties, tiles in view. |
| `dev/fishrank-check.mjs` | Fish to target now: every inlet, known seasons, runs by water. |
| `dev/alsocaught-check.mjs` | "Focus on" card: only fish in reach, in season and really caught are named, closed ones never, every way to fish is sourced (about 50 s; `--show destin --month 12 --fish wahoo` prints a card). |
| `dev/close-calls-check.mjs` | Which spot goes first: the rule, and how big a score gap means more fish on held-back trap catches. |
| `dev/score-scale-check.mjs` | Nothing scores over 95, missing data never lifts a score, the 90s stay rare for every fish, each band caught more than the one below it on held-back catches. |
| `dev/bathy-check.mjs` | Depths against what divers and trap crews measured; no tapped depth near the inlets says more water than NOAA's chart; charted wrecks and rocks are found. |
| `dev/depth-card-check.mjs` | Tapped depth on the card: average beside it, steep bottom and charted danger warnings. **Browser** |
| `dev/position-box-check.mjs` | Position box: depth, charted wreck or rock close by, room beside Go To and Man overboard, and depth tiles renamed by a weekly update (if `js/bathy.js` or `js/dangers.js` changed). **Browser** |
| `dev/weekly-depths-check.mjs` | The weekly depths: damaged sets are refused, a normal week passes, nothing half-finished goes on the site. |

## Scores against real catches

Run when: a score, season or depth changed. This is the "real catches" half of the rule in [CLAUDE.md](../CLAUDE.md#before-you-call-it-done).

| Check | What it proves |
|---|---|
| `dev/reef-survey-check.mjs` | Reef fish spots against survey catches held back from the score. |
| `dev/survey-history-check.mjs` | Survey catches in the score, tested on years it never saw. |
| `dev/gulf-stations-check.mjs` | Gulf camera catches in the score, on stations it never saw. |
| `dev/inshore-catch-check.mjs` | Inshore scores against FWC nets from 2015 to 2023, with a catch map made only from earlier nets. |
| `dev/swordfish-catch-check.mjs` | Swordfish score against longline catches it never saw. |
| `dev/panhandle-check.mjs` | Panhandle yellowfin color against longline catches it never saw, winter apart; the deep rigs, the water west of Pensacola, blackfin and whiting months. |
| `dev/yellowfin-catch-check.mjs` | Yellowfin color off Canaveral against longline catches it never saw. |

## Fish facts, tips and rigs

Run when: anything in the fish guide, food web, tips, tackle or rigs.

| Check | What it proves |
|---|---|
| `dev/fish-guide-check.mjs` | Fish guide lines and source grades: every line has a usable source. |
| `dev/shared-howto-check.mjs` | How-to shared between areas: the fish is there that month, own-area lines come first, the port is named, no rules travel. |
| `dev/food-web-check.mjs` | Food web: sources, months, depths. |
| `tools/check_fish_files.py` | Every fish file has the same sections and says what the data says. |
| `tools/grade_tips.py` | Grades every tip again. Run it before the two tip checks. |
| `tools/check_expert_tips.py` | Captain tips library. |
| `tools/check_community_tips.py` | Forum, club and store tips, and that the grades are up to date. |
| `dev/tackle-check.mjs` | Trip prep tackle knowledge base and rundowns. |
| `dev/rig-art-check.mjs` | Rig drawings: every part explained, matched sizes, parts in order. |
| `dev/rig-premium-check.mjs` | Premium version of every rig: brands make the size, matched ratings, titanium knots, wording. |
| `dev/boathelp-check.mjs` | Tools > Boat trouble: every step has a source, gas and battery warnings in place, notes fit the boat picked, an old position says it is old. |
| `dev/guides-check.mjs` | Plan > Guides (sources, rig ids, no typed limits, every inlet has a port in the bait list). |

## Rules and seasons

Run when: the rules job, closed seasons or anything that says open or closed.

| Check | What it proves |
|---|---|
| `dev/closed-seasons-check.mjs` | The closed-season note on the fish card. |
| `dev/state-rules-check.mjs` | Off Alabama to Texas: whose rules count at a spot (state, federal or on the line; where you land), red snapper past Alabama, changed pages, nothing from there in Florida. |
| `dev/season-dates-check.mjs` | Open or closed on any date, and the right FWC region for a point. |
| `dev/season-reader-check.py` | FWC season text is read right on any date (if `tools/fishrules_season.py` changed). |
| `tools/test_fishrules_season.py` | Reads "open" or "closed" out of season text. |

## Planning

Run when: Plan menu, day planner, ramps, piers, long trips, float plan.

| Check | What it proves |
|---|---|
| `dev/pick-check.mjs` | Top spots: one start, the list stays put, a tap opens the named card. Search finds fish by the names people use. **Browser.** |
| `dev/plan-check.mjs` | Plan my trip start to finish, every Plan page fits its box, phone to tablet and 150% text. **Browser.** |
| `dev/box-check.mjs` | Your box: every bag limit in the rules file is read right or left out, crew totals never go over a limit, old rules never add up. |
| `dev/tripwatch-check.mjs` | A planned trip as the day gets closer: what counts as a change, waves and wind in words, no spot moves on the day itself. |
| `dev/tripwatch-app-check.mjs` | The same in the app: the line on the map, what changed, one tap back, a saved trip, no signal (about 2 min; `"saved\|signal"` runs only those parts). **Browser.** |
| `dev/every-fish-check.mjs` | Every fish in Plan my trip: offshore and bottom fish that are around get a spot from each port, long runs included. `--month`, `--ports`. |
| `dev/tripmap-check.mjs` | My trip on the map: off and on keeps the same trip and puts back only what it turned on, after a reload, with a saved trip, a trolling line and no signal. **Browser** |
| `dev/dayplan-check.mjs` | Day planner: order, hours, miles, range, forecast, closures, slow-bite sources. |
| `dev/longtrip-check.mjs` | Long trip page: fuel math, every line sourced, sheet and day plan card. **Browser.** |
| `dev/piers-check.mjs` | Fishing piers: every line sourced, catch numbers, sheet, dots, search. **Browser.** |
| `dev/leaving-check.mjs` | Leaving from: every ramp and marina goes out of an open inlet, picking, search and switching back work, and the button touches nothing at any size. **Browser.** |
| `dev/drive-check.mjs` | Drive to the ramp: known road lengths, gas, ice and wash picks, every stop has a road, then saving, changing and reusing a trip, phone to tablet and 150% text. **Browser.** |
| `dev/ramps-check.mjs` | Best ramp picks for 15 fish, statewide and near Mayport. |
| `dev/trip-check.mjs` | Float plan message and boat checklist. |

## On the water

Run when: weather, Go To, man overboard, tides, spots, catch log, trolling route.

| Check | What it proves |
|---|---|
| `dev/onwater-check.mjs` | Today forecast parsing and go / no-go call, share links, Go To math, anchor alarm. |
| `dev/safety-check.mjs` | Leaving from Destin with the map still on Mayport: Can I keep it? uses Gulf rules, the float plan names Destin and Central time, a reopened anchor alarm says it has no sound yet, and no small message covers the Man overboard instructions on five screen sizes. **Browser.** |
| `dev/boat-call-check.mjs` | Your boat on Weather and tides: typed in, bad numbers refused, kept, the call follows it, also in Plan my trip. **Browser.** |
| `dev/notes-check.mjs` | Moon dates, buoy reading and tide stage on the tap cards. |
| `dev/tides-check.mjs` | Tide table, solunar and moon times against an astronomy library. **Browser.** |
| `dev/spots-check.mjs` | My spots: typed coordinates, save, edit, delete, GPX, search. **Browser.** |
| `dev/catchlog-check.mjs` | Catch log exports and merge tool. |
| `dev/trip-server-check.mjs` | Trip reports: names and exact spots are dropped, zeros kept, only the sender can delete, nobody reads without the key, terms and privacy explain it. |
| `dev/tripshare-check.mjs` | How was the trip?: hidden while off, nothing sent before a yes and a Send, no signal, delete, stop, fits four screens (`--shots` for pictures). **Browser.** |
| `dev/route-check.mjs` | Route planner rules (wahoo band, floors, length). |
| `dev/route-app-check.mjs` | The trolling route as the app runs it: depths, closed areas, dead-end inlets. |
| `dev/breaks-check.mjs` | Trolling breaks carry their age, and the soft rule for cloudy days (needs scipy). |

## Screens and layers

Run when: anything people see.

| Check | What it proves |
|---|---|
| `dev/ui-check.mjs` | Every sheet: focus, name, Escape, 44 px buttons, 200% text, two-finger zoom, man overboard. **Browser.** |
| `dev/phone-screen-check.mjs` | Phone held upright: the map keeps most of the screen, nothing overlaps, and Settings, zoom, the lists and GPS are where they moved to; also small and with large text. **Browser.** |
| `dev/screens-check.mjs` | A real finger press on Man overboard starts it over every sheet and menu, on five screen sizes, and clears the map; it also starts when the button moves in the middle of a press, or the finger shakes or holds on; Fishing rules opens right away on a weak signal; a picked spot stays in sight when the screen turns; Go to shows you and the spot (about 2 minutes; name one size to run it alone). **Browser.** |
| `dev/layouts-check.mjs` | Phone, phone sideways, tablet, laptop and desktop each get their own arrangement; every sheet fits, no card touches Man overboard, also with large text. **Browser.** |
| `dev/pickup-check.mjs` | Reopening brings back the fish and map, Back closes one card at a time, the position box saves, follows and heads in, Top spots clears the Go To bar. **Browser.** |
| `dev/cards-rigs-check.mjs` | Cards never pile up, nothing hides under the Go To bar, Plan > Rigs. **Browser.** |
| `dev/folds-check.mjs` | Everything that opens also shuts: every menu, sheet and fold, on phone, upright tablet and laptop (about 80 s a size; `phone`, `tablet` or `laptop` runs one). **Browser.** |
| `dev/menus-check.mjs` | Left bar: every row in one home, menus fit the tablet, old pins still work. **Browser.** |
| `dev/layers-check.mjs` | Every layer has its place, one picture at a time, map views, old saved views. **Browser.** |
| `dev/dots-check.mjs` | Reef and wreck dots: some at every zoom, never crowded, all of them close in, your own spots are the only pins. |
| `dev/gulf-places-check.mjs` | Reefs, wrecks and rigs off Alabama, Mississippi, Louisiana and Texas: sourced, no-anchor notes in view, never crowded, loaded only when wanted, a failed download tried again, no fish advice made for Florida (name `phone`, `tablet` or `search` to run one part). **Browser.** |
| `dev/toggle-check.mjs` | Turning a tool or map view off puts back what it turned on. |
| `dev/help-notes-check.mjs` | Helpful notes switch and "!" buttons, no safety text can be hidden. **Browser.** |
| `dev/theme-contrast.mjs` | Text contrast in Day, Night and Sunlight. |
| `dev/gaps-check.mjs` | Cloud gaps layer, water temp label folds / opens / X. **Browser.** |
| `dev/relief-check.mjs` | Shaded relief: files, layer switch, tapped card. **Browser.** |
| `dev/gulf-piers-check.mjs` | Piers from Alabama to Texas: every line sourced, storm-closed piers say so, each side of the Florida line lists its own, no Florida license, shark rule or catch number on another state's card, a failed download never hurts Florida's list. **Browser.** |
| `dev/gulf-ports-check.mjs` | Leaving from Alabama to Texas: every place goes out of a pass we offer, Florida is never offered one, a port there never shows Florida's fish, seasons or rules, the day plan works on a spot you pick, and the app opens there next time (name `data`, `phone` or `tablet` to run one part). **Browser.** |
| `dev/baybottom-check.mjs` | Grass, oysters and marsh in the bays: files, known places, the layer drawn where you are, card lines, large text, no signal (about 3 minutes). **Browser.** |
| `dev/land-check.mjs` | Roads, towns and state lines: known roads reach known towns, each line is where it should be and stops at the coast, each state's name stands on its own side, one switch turns it all off, Florida doesn't wait for the west (if `data/land*.json` or `data/west/land.json` changed; about 25 s). **Browser.** |
| `dev/west-scores-check.mjs` | Fish scores off Mississippi, Louisiana and Texas: only the tested fish, colors where they should be and not on land or in deep water, and Florida's scores don't read any of it. |
| `dev/west-check.mjs` | The Gulf west of Florida: opening in Florida reads none of it, it all comes once you look there, the two halves meet. Needs `data/sat/` and `data/sat/w/` for the full picture. **Browser.** |
| `dev/bottomtemp-check.mjs` | Bottom temperature: file, layer switch, tap and reef card. **Browser.** |
| `dev/ocean-check.mjs` | Currents and Sea surface height: math, separate switches, day buttons, old data. **Browser.** |
| `dev/depthband-check.mjs` | Highlight a depth range: right water lit, follows the fish, own range. **Browser.** |
| `dev/radar-check.mjs` | Rain radar and lightning: file reader, right place, old pictures, no signal. **Browser.** |
| `dev/warnings-check.mjs` | Storm warnings: what is drawn where, GPS banner, no signal, past 60 nm. **Browser.** |

## Loading, offline and updates

Run when: `sw.js`, how data loads, the chart, the data jobs.

| Check | What it proves |
|---|---|
| `dev/offline-check.mjs` | Every data file saved for offline, area download tile addresses. |
| `dev/open-check.mjs` | The app opens with no signal when Chrome drops one of its files, or a file hangs (if `index.html`, `sw.js` or how the app starts changed). **Browser.** |
| `dev/update-check.mjs` | App updates on weak signal, opening offline after one (if sw.js changed). **Browser.** |
| `dev/freshness-check.mjs` | New satellite data reaches an open app, weak signal, refresh buttons on the cards, label and Maps menu. **Browser.** |
| `dev/chart-text-check.mjs` | Chart text keeps its size at every zoom (`--part zooms`), a slow or dead chart server (`--part slow`), and the map keeps drawing while a failed piece comes again (`--part retry`). **Browser.** |
| `dev/chart-backup-check.mjs` | The other chart stands in when NOAA's server hangs, is gone, or a place is only saved on the other one. **Browser.** Run it alone: it goes by seconds, and fails on a busy machine. |
| `dev/sharp-chart-check.mjs` | Sharp chart: safety rules of the drawing, switches, tap, offline. **Browser.** |
| `dev/sharp-pieces-check.mjs` | Sharp chart files read piece by piece, on good and bad signal. No browser. |
| `dev/chart-gzip-check.mjs` | Sharp chart pieces and whole files from a server that compresses like GitHub, with the browser's own store on. After a change to `js/chart-tilefiles.js` or how `sw.js` handles chart files. |
| `tools/chart/check_chart.py raw data/chart` | Sharp chart against NOAA's data (if `tools/chart/` changed; the weekly chart job runs it too). |
| `tools/chart/check_last.py data/chart --last LAST_CHART` | The new sharp chart against the last good one: nothing much missing, no jump in depths (the weekly job runs it). |
| `tools/chart/whole.py data/chart` | Every chart file arrived undamaged (the weekly job and the deploy run it). |
| `tools/chart/check_depths.py DEPTHS --last LAST_DEPTHS` | The new depth lines, tapped depths and dangers against the last good ones (the weekly job runs it). |
| `dev/speed-check.mjs` | Opens from saved copies and downloads only what changed (if `sw.js`, `js/satellite.js` or how data loads changed). **Browser.** |
| `dev/chart-wait-check.mjs` | Hot spots and layers start while the NOAA chart server hangs. **Browser.** |
| `dev/backend-check.py` | Version stamp and feed alarm. |
| `dev/data-clock-check.py` | The data clock rounds. |
| `dev/gulf-stream-gap-check.py` | The Gulf Stream gap filler. |
| `dev/outlook-check.py` | Long-range wind and seas job. |
| `dev/sargassum-check.py` | The weedline job, on made-up data. |
| `dev/store-check.mjs` | Manifest, icons, privacy page matches terms, store files. |

## These pages

Run when: every pull request.

| Check | What it proves |
|---|---|
| `dev/docs-check.mjs` | Links, file names, menu names and counts in these pages are right, every file is listed. |

## To read by eye

Run when: checking northeast Florida or the Currents layer. They print numbers and never fail.

| Check | What it proves |
|---|---|
| `dev/jax-inshore.mjs` | Prints northeast Florida inshore scores to read by eye (`--month 12 --sst 58`). |
| `dev/jax-offshore.mjs` | Prints where each offshore fish scores off Mayport, to read by eye. |
| `dev/ocean-radar-check.py` | How far the Currents layer is from shore radar on a day (needs internet). |
| `dev/mrms-reference.py` | Radar and lightning reader against a second reader in Python (needs a NOAA MRMS file). |
