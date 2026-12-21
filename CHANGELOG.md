# Changelog

Every change to the app, newest first: **when** it was made, **what** changed, and **why**.
Times are US Eastern (Jacksonville) and are when the change was merged into `main` and went live.

**Rule: every change adds an entry here in the same pull request.** Use the template at the bottom.

---

## Open pull requests (not live yet)

Move each one into its date below, with the merge time, when it merges.

- Content clean-up from the Dec 21 back-check (2026-12-21): **Keys yellowtail** can now score on the shallow reef line: depth floor 33 to 12 ft (best 20-120 ft) in the Keys, after Keys captains' reports of yellowtail on Hawk Channel patches and ledges in 15-35 ft (estimate, sources in the rules). **Gulf black sea bass** get Gulf depths (best 8-60 ft in Southwest and Big Bend, 20-120 ft in the Panhandle) instead of Atlantic ones, after captains' reports of sea bass in 6-20 ft off Homosassa and Tampa Bay (estimates). **Deep dropping guide** now covers the descending device (have it rigged and ready; the rules change, confirm with FWC and NOAA), the Atlantic deep-water MPAs where snapper-grouper bottom fishing is closed (North Florida, St. Lucie Hump, East Hump; trolling allowed) and the federal HMS Angling permit for swordfish, tunas and billfish; the **trolling guide** mentions the HMS permit too. **Closed-area notes** agree with the closed-areas layer (Oculina no longer says "not yet in the app", Madison-Swanson and Steamboat Lumps say closed to all but HMS, Pulley Ridge is labeled a protected habitat area). Eleven fish whose values were marked "from memory" are now labeled as estimates not tied to a source. **Philippe Park** ramp listed once (FWC lists it twice), and `tools/build_ramps.py` drops repeated ramp ids. Four charted points hidden from the map: two "obstructions" charted at 90 ft in about 1,400 ft of water off Pensacola (probably old debris) and two Palm Beach shore points charted at 0 ft. FWC reefs with an unknown deploy month show just the year instead of "00/00/2015". Two Hull Truth links (a site whose terms don't allow reuse) dropped from the trolling library, and a captain quote that read like a size limit ("5 inch minimum", about lure size) removed. Wahoo high-speed troll wording is "about 12-18 knots", and docs/ROUTE.md explains why the route band, trip prep and hot spot rules give three different wahoo depths. `tools/content_fixes_2026_12_21.py` re-applies the data part safely on top of other changes. The changelog's open list no longer carries 12 PRs that merged Dec 18-21 (moved under their dates). SW v51-gaps-1. Why: Samuel asked on Dec 21 to fix every gap and problem on the back-check list.
- Small fixes from old PRs #25 and #27 (2026-12-21): **search** finds layers by their keywords again ("fwc", "artificial", "waypoints" used to find nothing) and a search now looks past a fish filter chip (typing "mahi" with Reef / bottom picked used to show nothing); Chrome's own little ✕ in the search box is hidden since the app has its own. **Top spots** bearings say °T. A fish's "Best months here" now lists only months that count as in season (it could say "Not their season here in December. Best months here: Dec–Apr"). The tap card says "No satellite reading for this spot" when water temperature is already on, instead of telling you to turn it on. GPX route text says "1 stop", not "1 stops"; the safety note says By tapping "I agree". **GPS**: on devices that don't report speed, a 10 m GPS wobble no longer shows as ~19 kn and a heading while you sit still; "Approx." shows when the fix is worse than 500 m. **Offline**: the app asks the browser to keep its saved maps and data when storage runs low, and a full storage no longer breaks loading data or chart tiles (it just skips saving). **iPhone**: the GPX import picker no longer greys out .gpx files, and the Home Screen icon opens full screen with the label "Hotspot". Changelog: trip prep (#52) moved to its merge time (Dec 20, 10:07 AM), from PR #54. Why: these were the low-risk pieces of PRs #25, #27 and #54 that never reached main; the rest of those PRs is left for Samuel to decide.
- Region fish lists and 20 more fish (2026-12-21, brings PR [#29](https://github.com/samhawkins29/hotspot-fishing-map/pull/29) up to date with today's app): the fish list now shows only fish people actually catch around the map center. Off Mayport you no longer see yellowtail, bonefish or cero; in the Keys no black sea bass, croaker or spot; off Tampa no sailfish or marlin. Finer lists for the Treasure Coast, Martin/Palm Beach vs Broward/Miami-Dade, and Pasco to Cedar Key (snook are common there but hidden from Steinhatchee north). A fish that isn't caught in an area gets no hot spots there either; a fish you already switched on stays in the list so you can switch it off. In NE Florida sand seatrout shows as "White trout (sand seatrout)". 20 new fish (105 total): pinfish and pigfish (bait, info only), silver perch (Jax "yellowtail"), hardhead and gafftopsail catfish, tomtate, sand perch, whitebone ("ringtail"), knobbed and jolthead porgy, bank sea bass, spottail pinfish, bluestriped and French grunt, white margate, schoolmaster, graysby, horse-eye and bar jack, and nurse shark. Each has full hot spot rules with sources (FWC, FLMNH, IFAS, Biscayne NP creel data, SERFS, peer-reviewed papers), a starter Trip prep entry (typical practice, marked as such), a fish file in docs/species, and its FWC rules block (copied by the rules job from FWC's pages; nurse shark's "may be kept" line now points to the FWC/NOAA rules instead of saying it in our own words). Each fish file now has a "Where it's caught" table. Built by `tools/regional_lists_2026_12_21/apply.py`, which can be re-run on top of other changes (`--check` to test) and never touches existing fish's seasons or scoring. Many tiers are judgment calls because the federal catch survey (MRIP) query tool couldn't be reached. Why: Samuel wanted each area's list to show the fish caught there and the common fish that were missing; PR #29 had gone stale behind 30+ later PRs.
- Back-check UI fixes (2026-12-21): sixteen small fixes from Samuel's Dec 21 back-check list. **Top spots** stop re-ranking as you pan: the list stays put, and a big **Refresh for this view** button shows once the map has moved well away (half a screen, or a zoom step); picking another fish refreshes on its own, and tapping a spot to fly there doesn't count as moving away. **Trolling route** stays steady once drawn: panning no longer re-plans it; **Re-plan for this view** on the card does, and a new fish or a change in Line settings still re-plans. The card title now says where it starts and how long ("From Mayport · 24.2 nm", stops under it) and wraps instead of cutting off ("Route 24.7 nm li..."). On a fresh start with no fish, Tools > **Trolling route** no longer reads ON with nothing drawn: it says "Pick a fish first, or tap for wahoo" and doesn't light the Tools dot. **Tools** is split into **Plan** (Trip prep, Guides, Boat checklist, Float plan, Best ramp) and **On the water** (Fish on!, Trolling route, Save route GPX, Temperature breaks, Measure, Follow me, Fishing rules); row ids, Search and pins are unchanged, and adding a row to a group is one button in `index.html`. **Auto Night** (Settings, under Day/Night/Sunlight, on by default): with Day picked, the app goes to the Night look after sunset and back to Day after sunrise, worked out on the device from the map center (new `js/sun.js`, no data needed); it never replaces Sunlight, and tapping Day or Night yourself holds until the next sunrise or sunset. **Hot spot colors** no longer use the water-temp rainbow: heat map, rings on reefs and wrecks, and the Top spots legend now run pale yellow to orange to deep red (in `js/map-theme.js`), so they can't be mistaken for water temperature and stay clear of the magenta ledge glow, the pink cobia band and the cyan route; the rainbow is for temperature only. **Search** closes after you pick a fish or a view; picking a second fish asks **Show both** or **Switch to (fish)** with two big buttons (Switch is the default). One name: Layers now says **Temperature breaks** like Tools (searching "trolling breaks" still finds it). Rules box: where the FWC/NOAA size is "None" (wahoo) it now reads **No minimum size** (wording only; the value still comes from `data/fish-rules.json`). **My waypoints**: Me has **Remove waypoints** with a Keep / Remove all question right in the menu, and loading a second GPX file now adds to the saved waypoints (same name at the same spot is skipped) instead of replacing them. Tapping a waypoint shows **From you: 12.4 nm at 087°T** when GPS has a fix, or "Turn on GPS for distance". **Upright tablet** first start fits Mayport out to the Gulf Stream by width (zoom about 8 instead of Hilton Head to Daytona). **Phone start screen** opens at the title instead of scrolled to the bottom (the dialog gets focus, not the I agree button). **Short screens** (phone sideways, under 500 px tall) show rail icons only and a smaller position box and badge. **Guides** has a line icon like the other rows, and the **Me** avatar no longer goes white on white when its menu is open. The **satellite badge** on phones shows a short form ("SST 2 h · Chl 3 d") instead of "SST: Latest...". Tested: toggle, theme contrast, hot spot, route, catch log, trip, tackle and guides checks; headless Chromium at 1280x800, 800x1280, iPhone 15 and 852x393 in Day, Night and Sunlight with no console errors (shots in project files, backcheck-2026-12-21/fix-shots/ui/). Why: Samuel's Dec 21 back-check list (UI items he approved, defaults decided).
- On the water tools (2026-12-21): **Tools > Today** shows the NWS marine forecast for the water the map is on (wind, gusts, seas and how far apart the waves are, for today, tonight and tomorrow), any small craft advisory or marine warning in red, the nearest buoy right now, next high and low tide, the moon, and how old the water temp is, topped by a big **Go**, **Think twice** or **Stay in** with the reason. It's a rough small-boat guide: Go at seas 3 ft or less and wind 15 kt or less; Stay in at 6 ft, 25 kt or any advisory; change the go numbers for your boat under Adjust. It opens by itself once a day the first time you open the app. With no signal it shows the last forecast saved on the tablet and says how old it is ("Forecast from 6 h ago, no signal"); if none was ever saved it says the forecast needs a signal. **Go to** on every tap card (hot spots, top spots, reefs and wrecks, your waypoints): a big bar across the top with distance, bearing, time to get there at your speed and how far off the line you've drifted, a beep when you're within 0.1 nm, and a big Stop; it keeps the screen on and turns GPS on and back off. **Man overboard**: a big red Tools row (pin it to the bar) that marks where you are and the time with one tap and steers you straight back. **Anchor alarm**: set anchor here with a 150 ft circle (change it); it beeps, buzzes and flashes red if the boat drags out of it, and keeps the screen on (a web app loses GPS when the screen sleeps, and the sheet says so). **Share link** on tap cards and the trolling route card: the spot or route rides inside the link itself, no server; whoever opens it sees it on the map with a Shared route card, Save as GPX and Go to. Shared text and GPX keep "Fishing aid only. Not for navigation." GPS on now keeps the screen on by itself and lets it sleep again when GPS stops. Three short tips after "I agree" on the very first run (Settings > Show tips again). Everything except fetching a new forecast works offline. New data step `tools/fetch_forecast.py` (api.weather.gov, generic User-Agent, keeps the last good file if NWS is down) writes `data/sat/forecast_latest.json` every 2 hours; terms credits and privacy updated. Details: docs/ON-THE-WATER.md. Checks: `node dev/onwater-check.mjs`. Why: owner approved this set of on-the-water tools from the Dec 21 back-check (a go / no-go look at the day, getting back to a spot or a person in the water, anchor watch, and sending a spot or route to a buddy).
- On the water safety fixes after a second-agent back-check (2026-12-21): **Today** never says Go unless it has read a real NWS forecast with wind and seas numbers, checked marine alerts, and the forecast is under 12 h old (otherwise Think twice, with why); it reads "knots", spelled-out directions ("Northeast"), "gusts to around 25 knots" and "building to 5 ft"; it uses your GPS spot when GPS is on and says "at the map center" when it isn't. A card's **Go to** asks before replacing a running **man overboard** steer-back, and the old mark clears properly. **Anchor alarm**: warns after 1 min with no GPS, re-alarms after Silence if the boat drags another full circle, and the radius tip now says about twice the line out (the boat can swing past the anchor). **Keep screen on** off no longer lets the screen sleep during Go To or the anchor alarm. A shared link on first run opens the shared card instead of the tips tour on top of it. Shared spot name no longer shows twice; Search's "switch to" question uses the local fish name; offline, the forecast/wind/tide files saved at install are found again; the data job keeps the last good forecast if NWS fails. Why: the reviewer found a Go on unread forecast text and a silent MOB replace, both safety problems.
- [#22](https://github.com/samhawkins29/hotspot-fishing-map/pull/22) Jax realism: scamp on the shelf edge (NE/ECF 160–330 ft core), red snapper mid-shelf (core from 80 ft). Why: SERFS survey and USGS habitat work put scamp at the shelf break and red snapper mid-shelf off east Florida.

## 2026-12-21

### 8:55 AM — Rig drawings you can tap ([#67](https://github.com/samhawkins29/hotspot-fishing-map/pull/67))

every rig in Trip prep and Tools > Guides is now a clean drawing, top (rod end) to bottom, with each part's name and size beside it, in Day, Night and Sunlight colors. **Tap any part** (hook, leader, swivel, sinker, crimp, bead, skirt, jig, bait, float, light) **or any knot** and a card says what it is, why it's used, a tip, how it's tied to the part above and where that comes from; Part above / Part below step through the rig. Rig Book rigs also show the Rig Book's own "why it's on this rig" note. All 38 trip prep rigs got a drawing for the first time (they were text only). **Size drop-down**: the 7 rigs with size options (chicken, knocker, grouper slider, fish-finder, deep-drop, surf, live-bait flat line) have "Size [Light ▾]" above the drawing; each option is a whole matched set (main line, sinker, swivel, leader, hook, crimp) in the order it sits on the line, and the picture redraws: hooks and weights get bigger or smaller and the line thicker or thinner. Swivels with no rating in the source are matched from the Rig Book's sourced swivel chart to at least the heaviest line tied to them, and crimps get the charted sleeve for the leader (marked "matched from chart"). New check `node dev/rig-art-check.mjs` fails on unexplained parts, numbers not in the sources, swivels rated under their line, wrong crimp sleeves, crimps on single-strand wire, parts out of order (anything but bait or a stinger below a hook, sinkers and swivels in the wrong spot) and size ladders that step down. It also found 3 things to look at in the Rig Book (shown as drawn, not changed here): Whitaker marlin rig swivel 300 lb on a 300-550 lb leader, bull red three-way 70 lb on an 80 lb leader, and the slow pitch jig with its assist hooks below the jig. New `js/rig-art.js`, `css/rig-art.css`, `data/rig-parts.json`, `data/rig-sizing.json` (copied from the Rig Book by `tools/import_rigbook.py`, which now also brings each part's why note); the old copied Rig Book drawing code (`js/rigbook-diagram.js`) is gone. Dev page `dev/rig-art.html`. SW v50-rigart-1. Details: docs/TRIP-PREP.md, "Rig drawings you can tap". Why: Samuel (Dec 21) asked for better rig images where you can pick a piece and it tells you what it is and why it's used, drop-downs that change the image to the different sizes people run, and matched terminal tackle so hooks and hardware never end up on the wrong leader or line.

## 2026-12-20

### 8:00 PM — Tighter Layers panel ([#66](https://github.com/samhawkins29/hotspot-fishing-map/pull/66))

Tighter Layers panel (2026-12-20): the Layers panel has about 20% less empty space. Same font size, but each row is shorter (68 to 54 px on the tablet in landscape, 66 to 53 px upright), the checkboxes are smaller (46 to 37 px), the fish filter bubbles (All, Offshore blue water, Reef / bottom...) are smaller (60 to 48 px tall, less side padding), and the gaps and indents around them shrank to match. About 25% more layers fit on screen without scrolling. Rows are still bigger than the 44 px tap minimum. Only the Layers panel changed; Tools, Maps, Search and the rest keep their sizes. SW v49-tightlayers-1. Why: Samuel (voice, Dec 20) said the Layers panel had too much white space and asked to shrink the checkboxes, filter bubbles and spacing by about 20%, keeping the font.

### 4:53 PM — Fishing guides and rig sizes ([#62](https://github.com/samhawkins29/hotspot-fishing-map/pull/62))

Fishing guides ([#62](https://github.com/samhawkins29/hotspot-fishing-map/pull/62), builds on the Guides page from the live bait guide PR): seven new guides in **Tools > Guides**, in plain words with sources: **Ways to fish** (a table of the main styles, what each is, which fish, where, with links to each guide), **Slow pitch jigging** (why almost every reef fish hits it, rod/reel/line/leader/assist hooks, a jig weight by depth table, step-by-step how to work it, fighting fish, Samuel's 300 g rig), **Jigging styles compared** (speed, flutter, slow pitch, casting jigs, bucktails), **Bottom fishing** (anchor or drift, how to anchor up-current on a spot, the drift check and stop-and-drop, the rigs and bait, releasing fish with a descending device), **Deep dropping**, **Trolling and slow trolling** (standard, high-speed wahoo, live bait slow troll) and **Kite fishing**. Sources: Salt Water Sportsman, Sport Fishing, Florida Sportsman (Key West, Islamorada, Sarasota and Jacksonville captains), In The Spread, FWC and UF/IFAS. No size, bag or season limits in any guide; each ends with the FWC/NOAA rules block. Each fish in Trip prep now has **How-to guides** buttons that open the guides that fit it (red snapper: bottom fishing, slow pitch, live bait). Rig Book import now drops FishTrack links from rig sources (3 rigs), per the free-public-data rule. **Rig sizes**: the main bottom and bait rigs in Trip prep (chicken/dropper rig, heavy knocker, sliding-sinker grouper rig, Carolina/fish-finder rig, deep-drop rig, surf dropper, live-bait flat line) now have size buttons, such as Light / Standard / Heavy, Hand crank / Electric / Heavy current, or Small bait / Big bait / Amberjack. Each size changes the hook, leader, line and weight together, says what it's for, and starts on the size that fits the fish (sea bass get the light dropper rig with 1/0-2/0 hooks, 30-40 lb mono and 2-4 oz; red snapper the 6/0-9/0 knocker on 60-80 lb). Your pick is remembered on the device for that fish and shows in the print sheet and pack list. Sizes come from Florida Sportsman, Salt Water Sportsman, In The Spread and the Rig Book's sourced rigs. SW v48-rigsizes-3. Why: Samuel asked (voice, Dec 20) for rigs you can change by hook size, with the matching line and weights, because not everyone fishes the same rig. Guides why: Samuel asked (voice, Dec 20) to explain slow pitch jigging, bottom fishing, the jigging styles and the main kinds of fishing in the app.

### 4:35 PM — Guides, starting with live bait ([#63](https://github.com/samhawkins29/hotspot-fishing-map/pull/63))

New **Tools > Before you go > Guides** sheet that lists how-to guides, one file each in `data/guides/`, with jump-to chips, folded sections and pickers that remember your area and fish. First guide: **Live bait: catch it, keep it, use it**: an honest science check of whether live bait really is the best method (partly: it wins some catch records, ties or loses others, catches smaller fish in one controlled test, and kills more released fish; 9 studies and agency reports cited), when to use it and when not, what to look for (birds, flickers, sounder marks, structure), where bait is in each of the 7 areas by season and how far out to start, sabiki and cast net how-to (hook and net sizes), traps, keeping bait alive, which bait for 18 target fish with rigs from trip prep and the Rig Book, hooking, and FWC bait rules (license, cast net size and species, unregulated limit, Keys sanctuary, live FWC rules for mullet, blue runner, croaker and spot, with the confirm-with-FWC note). Check `dev/guides-check.mjs`; docs `docs/GUIDES.md`. The Rig Book thread adds its fishing-style and jigging guides on the same format in its own PR. SW v47-livebait-4.

Why: Samuel wanted a big in-app section on catching and using live bait, and wanted to know if the science backs up live bait as the most effective method.

### 4:31 PM — Captain tips cross-checked ([#61](https://github.com/samhawkins29/hotspot-fishing-map/pull/61))

Captain tips cross-checked ([#61](https://github.com/samhawkins29/hotspot-fishing-map/pull/61), 2026-12-20): Trip prep now has about three times as many captain tips that pass the zero-trust grade: 211 of 465 (was 77), and 35 for NE Florida in December (was 14). Every captain tip was read against the app's science (`hotspot-rules.json`, `tackle.json`, trolling library, species files) and against the other captains and forum tips. Captains who independently say the same thing are now linked (for example #3-4 wire for kings, cobia showing up around 68-70 F, incoming tide for reds, fluorocarbon first and wire only after cut-offs for blackfin), and 74 tips cite an FWC, NOAA, Sea Grant, UF/IFAS or peer-reviewed page that backs them. A second strict audit removed 159 of 356 links that were only loosely related; captains in the same article are never counted as independent, and the grader now also treats two tips citing the same web page as one article (`tools/grade_tips.py`). Jorgensen's tiger-shark rig with a J hook is now hidden (FWC requires circle hooks for sharks with natural bait). 19 leads for the rules back-check (Panhandle fall blackfin, NE winter cobia on deep wrecks, shallow Gulf sea bass, SE summer sailfish, wahoo troll speed wording, a J-hook daytime swordfish rig for tackle.json) are in docs/expert-tips-research/2026-12-20-crosscheck-leads.md; nothing in the scoring changed. SW v44-tipcheck-1. Why: Samuel picked zero trust for captains (Dec 20), which left only 77 captain tips showing; he said Ok to cross-checking them so honest ones pass.

### 4:30 PM — Water temperature fills the whole map again ([#65](https://github.com/samhawkins29/hotspot-fishing-map/pull/65))

On Dec 20 NOAA's main CoastWatch data server (coastwatch.noaa.gov ERDDAP) stopped serving every dataset, so the 2-hour job could only use the last 12 hours of GOES satellite readings. Under the clouds there was nothing to fill the holes with, and the map showed only patches off Georgia and north Florida with bare water off Jacksonville and south. Now the job (1) tries each NOAA dataset on the West Coast CoastWatch server too, (2) fills cloud gaps from NASA JPL's MUR cloud-free water temperature (1 km, about a day old, free public data on NOAA CoastWatch ERDDAP) when the NOAA Blended product can't be reached, and (3) as a last resort keeps the previous run's clear readings (up to 7 days old) with their real age. Tap still shows each spot's age, and the top label now says how old the filled gaps are ("SST: Latest hourly · 2 h old · gaps 34 h old"). The straight line near Sapelo Island is the north edge of the app's data box (31.5 N), not a bug. Terms credits and docs/DATA-SOURCES.md updated. SW v43-sstfill-1. 

Why: Samuel's tablet showed the water temp layer covering only part of the area on Dec 20.

### 4:27 PM — Tools and views turn back off cleanly ([#64](https://github.com/samhawkins29/hotspot-fishing-map/pull/64))

Tools and views turn back off cleanly ([#64](https://github.com/samhawkins29/hotspot-fishing-map/pull/64), 2026-12-20): turning a tool or a map view off now puts back what it turned on, and leaves alone anything you had on before or changed yourself since. **Trolling route**: turning it on from Tools still turns on wahoo hot spots when no fish is picked; turning it off (Tools or Layers) now takes wahoo and the hot spots back off. Its line settings stay as you set them. **Map views** now work like a switch: the view that's on says "On · tap to turn off" on its card and lights up its pin on the bar (and shows ON in Search); tap it again and the layers, fish and base map go back to how they were before the view (the map doesn't move). **Best ramp**: Clear on the ramp banner now also puts back the fish you had showing before "Show on map". **Follow me**: if it turned GPS on, turning Follow me off turns GPS back off (dragging the map still just stops following and keeps GPS on). Checked the rest: Temperature breaks, Measure, Fish on!, Before you go, rules, GPS, Sun mode and Keep screen on only ever change themselves. Temperature breaks' on/off code is fine; how they look depends on the water temperature data, which another fix covers. New `js/restore.js`, `node dev/toggle-check.mjs`. SW v42-toggles-1. Why: Samuel (voice, Dec 20) turned the trolling route off in Tools and the layers it had turned on stayed on; he asked that every Tools/Views toggle turn off everything it turned on.

### 1:18 PM — Rig Book rigs in Trip prep ([#60](https://github.com/samhawkins29/hotspot-fishing-map/pull/60))

Each fish in Tools > Before you go > Trip prep now has a **From the Rig Book** section with up to 3 rigs from Samuel's Rig Book app: the rig drawing (same picture as the Rig Book), every part top to bottom with line test, leader length, weight and hook size, the knots, who it's from (Samuel's own rig or the captain), notes, where sources differ, source links, and a **Step through in Rig Book** button that opens the hands-free step-by-step card. Samuel's own rigs come first (NE wahoo: his High-speed wahoo, then the Nomad DTX). 38 of the Rig Book's 61 rigs are fished in Florida waters and come in, covering 48 fish; Gulf rigs show on the Gulf side, South Atlantic rigs on the east coast, Keys rigs in the Keys and Southeast. Northeast, Mid-Atlantic, Pacific and Bahamas-only rigs stay out. Samuel named the fish for his two rigs that had none: the Nomad DTX is for wahoo and kings, and the slow pitch jig is a blanket rig for almost any reef or bottom fish (it draws reaction strikes), so it shows for 27 fish: the snappers, groupers, jacks, triggers, porgy, sea bass, grunts and hinds, plus kings, blackfin and cobia (not goliath, lionfish, hogfish, spadefish or the deep-drop fish). The print sheet gets one line per rig and the pack list includes them. The import (`tools/import_rigbook.py`) is re-run whenever the Rig Book changes; it drops any size, bag or season limit text (two cobia sentences), and `dev/tackle-check.mjs` now checks every Rig Book rig. SW v41-rigbook-1. Details: docs/TRIP-PREP.md. Why: Samuel added the Rig Book repo to this project to fold its rigs and drawings into trip prep. (Bonita-Tubes was looked at only, not brought in, per Samuel.)

### 1:15 PM — Changelog cleanup

Removed leftover merge-conflict lines from the top of this file (the #55 and #56 lines were already moved under 1:05 PM). No app change. Why: merging #57 carried the marker lines in by mistake.

### 1:10 PM — Forum, club and shop tips with trust grades ([#57](https://github.com/samhawkins29/hotspot-fishing-map/pull/57))

Trip prep now shows up to 2 **"What local anglers report"** lines per fish, with a grade letter and a source link, from a new `data/community-tips.json`: 96 tips paraphrased from the Jacksonville Offshore Sport Fishing Club's public newsletters, NE Florida Marlin Association and JOSFC columns in Coastal Angler, West Palm Beach Fishing Club magazines, Strike-Zone Fishing and Kingfish Zone how-to pages ("Wahoo Zone" is Strike-Zone's online wahoo shop, with no reports), and Florida trips on the TigerDroppings forum. Zero trust: every tip and poster starts at grade F, and a new `tools/grade_tips.py` gives points only for checks (fits the app's depth, temperature and season science; agency or peer-reviewed support; independent anglers or captains saying the same; later the catch log), takes points for pushback, old info and sellers talking about their gear, and carries each poster's grade into their other tips. Only tips with 40+ points that aren't disputed are shown (36 of 96 today). The same zero-trust grades now apply to captain tips too (Samuel's pick on Dec 20): "What the captains say" shows only captain tips graded C or better, with the grade, so it shows fewer tips (14 for NE Florida in December, down from 97; 77 of 465 captain tips usable) until more captain tips are back-checked. Sites whose robots.txt or terms forbid reuse were not read and are listed with the reason: The Hull Truth, CyberAngler, CharlestonFishing, StripersOnline, Pensacola Fishing Forum and other TollBit-gated forums, Facebook groups (likely where "Wahoo Junkies" is); the Florida Sportsman forum is gone. New `tools/check_community_tips.py`. Terms credits updated. SW v40-angler-tips-3. Details: docs/TIP-TRUST.md. Why: Samuel asked (voice, Dec 20) for Jacksonville and Florida knowledge from Strike Zone, Wahoo Zone, fishing clubs and forums, turned into source-linked tips per poster with a trust grade and use/don't-use flag that starts at zero and rises only when checked against data.

### 1:05 PM — Magazine captains for every Florida city ([#56](https://github.com/samhawkins29/hotspot-fishing-map/pull/56))

The captain tips library grows from 211 to 465 tips and from 34 to 73 captains, with every Florida city now covered. New tips come from captains who write for or are profiled in Florida Sport Fishing magazine, Florida Sportsman's weekly regional forecasts, Keys Weekly and Coastal Angler: Amelia Island wahoo (live-bait and high-speed rigs with wire, leader and spread numbers) and Jacksonville cobia timing from Capt. Tim Altman, NE Florida winter sea bass, St. Augustine and Daytona season calendars, Space Coast kings, cobia and tripletail, Southeast kite and slow-troll sailfish, Keys yellowtail, sailfish and blackfin, and new Naples/Fort Myers, Tampa Bay, Big Bend and Panhandle captains. Each tip is paraphrased with a link, and each was checked against the app's depth and season numbers: 63 agree, 159 are gear or technique detail the scoring doesn't cover, 19 differ (marked with a note for the monthly back-check), 13 not checkable yet. No size, bag or season limits were copied. Trip prep shows the new tips automatically. Research notes: docs/expert-tips-research/. SW v39-captaintips-3. Why: Samuel asked (voice, Dec 20) to add the big-name Florida Sport Fishing captains, read their articles, and mine local captains region by region. YouTube captions are blocked from the cloud, so video transcripts are the next step, run on his computer.

### 1:05 PM — Captain Mike Genoun's tips; Blake Rigby shown ([#55](https://github.com/samhawkins29/hotspot-fishing-map/pull/55))

Samuel's "Captain Mike" is Capt. Mike Genoun of Marathon, founder of Florida Sport Fishing magazine and host of Florida Sport Fishing TV. Added him to the captain tips library with 13 tips from his own articles: yellowtail chumming (about a 7-lb block an hour, move if the slick won't drift), a free-line rig (4000 spinner, 20-lb braid, 8 ft of 20-lb fluoro, 3/0 short-shank) and knocker rig (1/4-2 oz egg sinker), Ponce Inlet mangrove snapper (8-ft grouper rod, 30-40 lb mono, fish-finder rig with 6-10 ft of 20-80 lb fluoro by water clarity, sardines first, anchor up-current, 70-90 ft, best June-August around the full moon) and party-boat basics. His filmed seminars are listed as sources to watch later. Capt. Blake Rigby's tips now show in Trip prep. SW v38-captaintips-2. Why: Samuel confirmed (voice, Dec 20) who Captain Mike is and asked to keep Rigby in.

### 10:20 AM — Weedlines on cloudy days: last clear image ([#51](https://github.com/samhawkins29/hotspot-fishing-map/pull/51))

When NOAA's newest weed satellite picture is mostly cloud, the map now shows the last clear one instead of nothing, and the top of the map says so in a few words, for example "Weedlines: old image (Dec 16–18) · too cloudy, no new NOAA image". A **More info** button opens the details (which day was cloudy, how much water could be seen, which day is shown, and that weed drifts). The data job walks back day by day, up to 10 days, to the newest day with at least 25% of the Florida box readable, and dates the image by the days it really came from (cloud gaps are filled from up to 2 earlier days). SW v35-weed-fallback-1. Why: Samuel opened the weedlines on Dec 20 and got "too cloudy" for Dec 19 with nothing on the map. NOAA's 1-day picture really was cloud-covered (only 8% of the box readable on Dec 19, 10% on Dec 18, 17% on Dec 17, per the Dec 20 data job log), so he wanted the last usable picture with its date, and the wording "old image, too cloudy, no new image from NOAA", with the details behind a tap.

### 10:13 AM — Top spots close button ([#49](https://github.com/samhawkins29/hotspot-fishing-map/pull/49))

[#49](https://github.com/samhawkins29/hotspot-fishing-map/pull/49) Top spots close button: the Top spots box now has a big X (60 px tap target) in its top right corner that closes it all the way, whether the list is open or folded. A small "★ Top spots" chip stays in the same corner; tap it to bring the box back. The app remembers on this device that you closed it. The numbered rings on the map stay. Works in Day, Night and Sunlight looks. SW v37-topspots-close-1. Why: Samuel (voice, Dec 20) wanted to fully close the Top spots box, even after opening it, without losing a way to get it back.

### 10:12 AM — Before you go: boat checklist and float plan ([#50](https://github.com/samhawkins29/hotspot-fishing-map/pull/50))

[#50](https://github.com/samhawkins29/hotspot-fishing-map/pull/50) Before you go, 2026-12-20: new **Tools > Before you go** section with a **Boat checklist** and a **Float plan**. Checklist: a Quick list (15 main items: drain plug, life jackets and throwable, fire extinguisher, flares, horn, lights, kill switch, papers, VHF/EPIRB, first aid, fuel, bilge, trim down, forecast, float plan) or a 32-step Step by step from home to trailer to ramp to launch to running out and coming home; tap to tick, edit both lists (add, remove, reorder), gear the USCG/FWC require is marked "Required". Float plan: fill in your contact, boat and crew once, the trip fills from the trolling route or the map and from Trip prep; Email it or Text it opens your own mail or messages app with the plan written out (where, when, who, boat, what to do if you're late); "We're back safe" sends the all-clear. No server: nothing is sent unless you press Send. Saved on the device, works offline. Terms privacy updated. SW v36-trip-1. Details: docs/BEFORE-YOU-GO.md. Why: Samuel asked (voice, Dec 20) for a float plan that emails where you're going to someone ashore and an editable pre-departure boat checklist (simple list or detailed sequence), inside this app next to trip prep.

### 10:10 AM — Captain and expert tips library ([#53](https://github.com/samhawkins29/hotspot-fishing-map/pull/53))

New `data/expert-tips.json` with 198 paraphrased, source-linked tips from 33 named experts: Josh Jorgensen (BlacktipH), swordfish captains (Blake Rigby of Venice, Louisiana; Nick Stanczyk; RJ Boyle; Dean Panos; Pat Price; Bob Taute; Bouncer Smith), 16 Jacksonville captains and anglers (Sipler, Cockerham, Eggers, Starling, Dingman, Bump and others), and seminar speakers (Poveromo, Vernon, Jimbo Thomas, Mike Anderson). Each tip has species, region, months, category (rig, tackle, bait, depth, technique...), gear fields, and a back-check status against the hot spot rules (14 agree, 4 differ, 4 conflict, 2 new, the rest queued). New `tools/check_expert_tips.py` checks the file and lists what needs a back-check; docs/EXPERT-TIPS.md covers the schema, credit and permission rules, the captain roster by city and the monthly back-check process. Notes added to the swordfish, wahoo and red snapper files. Not shown in the app yet; the trip prep planner will read it. YouTube transcripts are blocked from the build machines, so tips come from articles, captains' reports, podcast pages and video descriptions.

**Why:** Samuel asked (voice, Dec 20) for a knowledge base of tips from trusted creators and local seminar captains, credited by name, kept in one editable place and back-checked over time.

### 10:09 AM — No footer on the map ([#48](https://github.com/samhawkins29/hotspot-fishing-map/pull/48))

[#48](https://github.com/samhawkins29/hotspot-fishing-map/pull/48) No footer on the map (Dec 20): the always-on line "Fishing aid only. Not for navigation. Terms & privacy" along the bottom of the map is gone, so the map runs to the bottom edge. The line stays on the start screen with the "I agree" button and Terms of Use link, and Settings (gear) now has **Safety note** (opens that start screen again) and **Terms & privacy**. Me keeps its Terms & privacy link; the terms page, route card, ramp cards and every GPX export keep the line. SW v34-nofooter-1. CLAUDE.md and docs/STANDARDS.md updated. Why: Samuel asked (voice, Dec 20) to take the footer off the main screen and keep it on the launch screen and in settings.

### 10:07 AM — Trip prep: tackle rundown for your trip ([#52](https://github.com/samhawkins29/hotspot-fishing-map/pull/52))

New Tools > Before you go > **Trip prep**. Pick the day (tomorrow by default), the area (where the map is) and up to 4 fish, filtered by kind of trip (offshore trolling, reef and bottom, nearshore and beach, inshore and flats) with green/yellow/gray dots for how much each fish is around that month. The app builds a rundown per fish: when they're around, the water temp and depth they like and what they eat; 4-5 things to focus on (including this area and month's technique notes and, for trolled fish, the trolling plan with speed, bottom depth, water temp and timing); rods and reels; rigs to tie with every part (hook size, leader pound test and length, weights) and how to tie and fish each; bait and lures; what else people use; release gear and the FWC gear rules (circle hooks, dehooker, descending device for reef fish; circle hooks and a cutting tool for sharks); and the daily FWC/NOAA rules block with its confirm-in-the-Fish-Rules-app line. Then a pack list (rods, rigs to tie, bait, lures, release gear) and a night-before list picked from the rigs the trip uses. "Print or save as PDF" makes a compact two-column sheet (2 pages for 1-2 fish). Everything comes from the new `data/tackle.json` knowledge base: 85 fish, 38 rigs, 15 rod and reel setups, 37 sources (FWC, FWRI, UF/IFAS, Florida Sportsman, In The Spread, project research), each item marked sourced or "typical" (23 rarely targeted fish are typical-practice only for now). No limits are stored there. When the captain tips library (#53) is in, each fish also shows up to 4 "What the captains say" tips for that area and month with source links, leaving out tips under dispute and captains awaiting your review. The trip is saved on the device for the float plan. Works offline. Checked by `node dev/tackle-check.mjs`. SW v33-tripprep-1. Details: docs/TRIP-PREP.md.

**Why:** Samuel asked (voice, Dec 20) for a way to build out the next day's trip for certain fish and get a page or two on the terminal tackle, hooks, line rigs, rod and reel setups and common variations, pulled from a stored system of information built from scientific data and known methods.

## 2026-12-19

### 11:04 PM — Best ramp for a fish ([#47](https://github.com/samhawkins29/hotspot-fishing-map/pull/47))

[#47](https://github.com/samhawkins29/hotspot-fishing-map/pull/47) Best ramp for a fish: new Tools > **Best ramp for a fish** sheet, same look as Map views. Pick any fish (search box, fish in season first), and it finds the best water for that fish in all of Florida right now (today's satellite water and the season, same scores as the hot spot map), then the boat ramp to launch from: the ramp closest to that water plus the three best trips (good water, shorter run by water, better ramp, washdown). Each card shows the fish score, the run in nm by water and which inlet, lanes, condition, trailer parking, docks, restrooms, lights, fee and hours, washdown, warnings (Nassau Sound bar, Keys bay-side bridges, closures, closed season), and the points behind the rank; "Show on map" turns on that fish and marks the ramp and the spot. "Near the map" limits it to ramps within 50 nm. 530 saltwater trailer ramps from the FWC Florida Boat Ramp Inventory, distances measured over NOAA chart water at ~100 m (`tools/build_ramps.py`); Matanzas Inlet is never used as a way out. Washdown isn't in any free statewide data, so only ramps whose official page lists one get credit, and you can mark ones you know on your device. No ratings are used because no free source allows it. Works offline. SW v32-ramps-1. Details: docs/RAMPS.md. Why: Samuel asked (voice, Dec 19) for a statewide best-ramp finder for any fish, weighing nearness to the hot spots, ramp quality and amenities, with washdown a high priority.

### 10:30 PM — Day, Night and Sunlight looks ([#45](https://github.com/samhawkins29/hotspot-fishing-map/pull/45))

The old navy/orange colors and the yellow-on-black Sun mode are gone. Settings ⚙ now has a **Look** switch with three choices. **Day**: clean white panels, gray text, one blue accent. **Night**: dark gray panels, softer text, and the map itself goes dark: the NOAA chart is inverted and dimmed, photos are dimmed, the water-temp colors are toned down, roads and town names are dimmed, and label halos turn dark so nothing glows in the cockpit. **Sunlight**: black on white with bold text, thick borders and thicker map lines, since a light screen reads better than a dark one in direct sun. The fishing colors (water temp, hot spots, cyan route, magenta ledge, blue Gulf Stream, reef dots) keep the same meaning in all three; only casings, halos and brightness change. Every colored emoji button icon is now a simple line icon that follows the look. The terms page and the Android launch screen follow too. First open picks Night if the device is in dark mode, otherwise Day; anyone who had Sun mode on lands in Sunlight. Colors live in `css/theme.css` (checked by `node dev/theme-contrast.mjs`), map colors in `js/map-theme.js`, icons in `js/icons.js`. SW v31-themes-1. Also themes the catch log and the closed-area labels.

**Why:** Samuel called the old high-vis colors terrible and asked for a proper modern Day mode and a real Night mode that is easy on the eyes on the boat at night, with high contrast kept as its own option.

### 10:26 PM — Phone bottom bar tidy ([#46](https://github.com/samhawkins29/hotspot-fishing-map/pull/46))

On a phone held upright the five main buttons and Me now share the bar's width evenly, the half-hidden "+ Pin" button is gone from the bar ("Pin buttons to the bar" is in the Me menu instead, on every screen), and the Me label lines up with the others. SW v30-phonebar-1.

**Why:** the design thread spotted a clipped "+ Pin" sliver beside Me and a low Me label on iPhone.

### 10:15 PM — Catch log, "Fish on!" ([#43](https://github.com/samhawkins29/hotspot-fishing-map/pull/43))
- **What:** **Tools > Fish on! Log a catch** (or **Log a catch here** on any tap card) logs a fish with one tap on big fish buttons. It saves the species, time and spot (GPS, or the reef, wreck or waypoint you tapped) and fills in the conditions by itself: depth, water temp, chlorophyll, moon, tide, wind, nearest reef or wreck within 1 nm, and the hot spot score the map gave that fish at that spot. Kept/released, count, length and notes are optional; a mis-tap has Undo. Stored on the device, works offline, yellow dots on the map. **My catches** sends a catch file to the shared Google Drive folder, or saves CSV or GPX (GPX carries the not-for-navigation line). `tools/merge_catches.py` merges Samuel's and Ben's files and writes a hot spot check report. New docs/CATCH-LOG.md (record format, Drive workflow, and the open pre-launch item on collecting catches from other users with its privacy and consent questions); terms privacy section updated. SW v29-catchlog-1.
- **Why:** Samuel asked for a quick catch logger so the two of them can check whether the hot spots actually put them on fish; Drive was his pick for the shared log (private, free).

### 10:10 PM — Layer back-check: closed areas, a real wahoo line, closed fish labeled, cleaner weedlines and dots ([#42](https://github.com/samhawkins29/hotspot-fishing-map/pull/42))
- **What:** (1) inshore hot spots drew nothing anywhere on screen when the view
  touched Georgia, Alabama or inland river cells outside every region (Fernandina, Ponce Inlet, Mosquito Lagoon, far west
  Panhandle); those cells are now skipped instead of crashing the layer. (2) The trolling route no longer draws a stray
  line (0 nm, or 80-200 nm to a random break) when no fish is picked, as Samuel's PR 7 rule says. (3) Fish list and Top
  spots card say "Closed to keeping now: release only" for fish whose harvest is closed where you are looking (gag, red
  porgy, tilefish, snook...), from the daily FWC/NOAA rules, or "Closed to keeping in <month>" when planning another month
  from the closed-season calendar; the tap card also shows the month's closed-season note when you plan ahead. (4) The
  Gulf Stream card no longer says "newer downloads failed" when the NOAA current map is its normal 2-3 days old; the
  layer hint says "Latest position" instead of "Today's". (5) Wreck descriptions cleaned: "non-dangerous wreck (test)"
  (333) and "any portion of h" (297, now "hull"). SW v28-layer-backcheck-1.
  Second part (Samuel picked "Top 5 as recommended" on 2026-12-20): (6) hot spots score zero inside federal closed
  areas for the fish each closes, with red dashed outlines and a tap note: North Florida MPA, Oculina Bank closed area,
  St. Lucie Hump, East Hump, Warsaw Hole (snapper-grouper fish), Madison-Swanson and Steamboat Lumps (all but tunas,
  billfish and sharks, all year), The Edges (Jan-Apr), from 50 CFR 622 (`data/closed-areas.json`, `js/closed-areas.js`,
  `dev/closed-areas-check.mjs`). Before, red snapper scored 81 inside the North Florida MPA 61 nm off Mayport.
  (7) Wahoo line: auto length 12-30 nm instead of "fit the view" (it drew 120-200 nm lines), stops ordered one way,
  wahoo stops on or near the ledge, no line when no picked fish has a good spot, out-of-season fish don't set the depth.
  (8) Water temp and chlorophyll fade to about 25% while fish hot spots show, so the two color scales don't blend.
  (9) Weedlines: marks in water under 68 F dropped (estimate; Sargassum is a warm-water weed) and images under 25% clear
  are not shown or scored, with "too cloudy" on the label. (10) Structure dots from zoom 9; 1,423 wrecks and
  obstructions that are always dry, awash, or on land/in rivers without chart depth are not drawn (`hide: 1`).
- **Why:** Samuel's captain-style back-check of every map layer (findings in project files
  hotspots/layer-backcheck-2026-12-20/) found these as clear bugs that send people to the wrong place or hide good water.

### 10:05 PM — Left rail like the Claude app, search everything, pins, bigger buttons on the tablet ([#44](https://github.com/samhawkins29/hotspot-fishing-map/pull/44))

The top bar is gone. A narrow rail of icon buttons runs down the left side like the Claude app: Search, Maps, Layers, Views (out of Tools into its own button), Tools, your pinned icons, a "+" to pin more, and Me at the bottom (your GPX waypoints, saved views, terms). Each opens its panel beside the rail. The coordinates moved into a small blue box at the top right (lat and long on their own lines, then speed, heading and depth; tap it to start GPS), with a ⚙ settings gear next to it (GPS, Sun mode, keep screen on, and a slot for the coming Day/Night switch). New **Search** finds fish, layers, tools, views, inlets and towns, named reefs and wrecks, and your waypoints in one box. **Pins**: + on the rail, + on each view card, or 📌 beside a search result gives a view, tool, fish or layer its own rail button (up to 8, saved on the device). Sizes now step with the screen: tablet landscape gets 60 px buttons, 68 px menu rows and 19 px text; tablet portrait a little less; phones keep today's sizes, and on a phone held upright the rail becomes a bottom bar. All sizes and colors are CSS variables so the Day/Night theme work can restyle everything. SW v27-rail-1.

**Why:** Samuel asked for bigger buttons and text on the Tab S11 in landscape, sizes that adapt to the screen, and a Claude-app-style left rail with search and pinning instead of the top bar.

### 10:40 PM — Roads and towns on land ([#36](https://github.com/samhawkins29/hotspot-fishing-map/pull/36))
- **What:** The empty land on the chart now shows interstates, toll roads, US highways and state roads (labeled I-95,
  US 1, A1A, SR 16, Turnpike) and town names. Big cities show when zoomed out to the whole state; smaller towns, then
  census places like Key Largo and Ponte Vedra Beach (zoom 9), then communities like Mayport and Tavernier (zoom 11)
  appear as you zoom in. Roads are muted slate grays with a white edge so they read clearly but never compete with the
  colored fishing layers, and reef, hot spot and break labels always win over town labels. Sun mode makes roads
  darker and thicker and town names bigger. On by default as "Roads and towns" in the Maps menu, with an on/off switch.
  Town names that fell in the water (city limits that run offshore, like Jacksonville Beach 0.6 nm out, or St.
  Augustine in the Matanzas River) are moved to the nearest land using TIGER water areas. Shore communities the NOAA chart
  already prints (Mayport, East Mayport) hide at zoom 13 and closer on the chart base, where the chart's harbor view names them; they always show on the satellite base.
  The beach road where US 90 Alt shares 3rd Street in Jax Beach is labeled A1A. The data is one prebuilt file (`data/land.json`, about 180 KB over the wire) saved for offline use with the
  rest of the app. New builder `tools/build_land.py`. SW v26-land-1. Terms section 8 credits FDOT and USGS.
- **Why:** Samuel said the land areas on the nautical chart look empty and wanted highways, major roads and town
  names there so people feel oriented to exactly where they are. Sources are the state's own FDOT road records and
  USGS GNIS (public domain); Census TIGER and other road services were blocked from the build machine, and
  OpenStreetMap tiles were skipped to stay with government data. A second review checked the style and the data:
  it found duplicate "Saint/St." town labels, campground and trailer-park names, and land labels that could hide
  reef labels near shore, all fixed before the PR. A captain-view map check then found town names in the water and
  names repeated from the chart; Samuel chose to fix those before merging.

### 9:35 PM — Clean shorelines on rivers, ICW and lagoons; inshore spots in narrow channels ([#41](https://github.com/samhawkins29/hotspot-fishing-map/pull/41))
- **What:** Water temperature, chlorophyll, sargassum, hot spot, cobia band and depth colors are now cut to the real shoreline, so their coarse 2 km squares no longer spill over land along the St Johns, the ICW, Mosquito Lagoon, the Indian River and every other shore. The cut uses a new water outline built from NOAA chart land, depth, river, lake and canal areas (`data/water/`, ~0.6 MB, `tools/build_water_mask.py`, saved for offline use on install). Inshore hot spots now also cover charted waterways the old grid skipped: channels narrower than a cell (the ICW land cut from Pablo Creek to Palm Valley, marsh creeks around Sisters Creek and Fort George) and charted river and canal areas, about 57,000 more cells statewide (inshore grid rebuilt with today's FWC and NOAA data). Fixed a page error when the inshore layer was scored in a view that reached into Georgia. SW v25-water-outline-1.
- **Why:** Samuel said the inland waterway mapping looked bad; the satellite and hot spot squares smeared over land in the rivers and lagoons, and the ICW south of Pablo Creek had no inshore spots at all.

### 9:30 PM — Map views: one tap sets up the map for how you're fishing ([#39](https://github.com/samhawkins29/hotspot-fishing-map/pull/39))
- **What:** New **Map views** row at the top of Tools. Presets: Troll for wahoo, Troll blue water for mahi, Kingfish nearshore, Bottom fish the reefs, Inshore (sheepshead, flounder, trout), Cobia run, and Just the chart. Each sets the base map, which layers are on and which fish the hot spots show; the reef and inshore views pick the fish in season where the map is. Save your own view (base map, layers, fish and map spot) by name; saved on the device, works offline. Every view has an Undo. Layer choices follow the hot spot rule weights (docs/VIEWS.md). SW v24-views-1.
- **Why:** Samuel asked for a Views item in Tools that shows people how to set up the map for each kind of fishing, plus saved custom views.

### 9:25 PM — Top bar: just Maps, Layers and Tools menus plus your coordinates ([#38](https://github.com/samhawkins29/hotspot-fishing-map/pull/38))
- **What:** the top bar is now just **Maps**, **Layers** and **Tools** dropdowns plus the coordinates readout. Maps holds the base map choice (NOAA chart, Satellite, Today's NASA pass) with the "Chart on top" slider, and will pick up Roads and towns when that layer merges. Layers is the same layer and fish panel, minus the base map picker. Tools holds Temperature breaks, Trolling route, Save route as GPX (opens the route card at its Save buttons, with the terms line), Measure, GPS, Follow me, Sun mode, Keep screen on, Load my waypoints (GPX) and the Fishing rules reminder; a dot on Tools shows something in it is on. On phones the three buttons show an icon over a short label so the coordinates keep room; in tablet portrait the coordinates wrap to two lines instead of cutting off. Replaces PR 24's partial Tools menu, which was closed unmerged (its water-temp chip and default changes were not carried over). SW v23-three-menus-1.
- **Why:** Samuel's screenshot showed a crowded bar (Layers, coordinates, Breaks, Route, Measure, GPS, Follow, Sun) and he asked for exactly three menus with only the coordinates beside them.

### 9:20 PM — Wahoo line settings: one-tap ⚙, real Home port off, short lines that work ([#40](https://github.com/samhawkins29/hotspot-fishing-map/pull/40))
- **What:** a ⚙ button now sits on the route card's top row, so Line settings open in one tap (before, you had to open the card and then find the menu). "Show run out from port" became **Home port On/Off**: Off now really plans without the port, picking the best water on screen with no run out and no "Start near" (before, it only hid the dashed line and still bent the line toward the inlet). A short line length now finds 2+ stops close together instead of showing "1 stop · 0.0 nm" (and runs straight, with a note, when it's too short for S-turns), the Stops slider starts at 2, and a single spot says plainly that there's no line (GPX is off for it). With Home port off the line no longer re-plans as the boat moves. "Start near: My position" with no GPS fix says it is using the nearest inlet. The card no longer redraws while a picker is open or a slider is held, which could close the Android picker before the choice landed. Defaults unchanged. SW v22-route-settings-1.
- **Why:** Samuel said the wahoo line still didn't let him use all the toggles discussed; turning off the home port and just taking the line was his original ask for PR 19.

### 8:05 PM — Water temp slider moves into the Layers menu ([#37](https://github.com/samhawkins29/hotspot-fishing-map/pull/37))
- **What:** The floating "Temp" see-through slider over the map is gone. Under Layers > Water an Opacity slider now sits right under "Sea surface temperature" (and under Chlorophyll when that is on) and hides when the layer is off. The SST age label stays on the map. SW v21-temp-slider-1.
- **Why:** Samuel saw the slider floating over the map on his tablet and wanted it in the Layers menu under the temperature layer.

### 8:00 PM — Keep the last good satellite image ([#35](https://github.com/samhawkins29/hotspot-fishing-map/pull/35))

Keep the last good satellite image (PR pending): when a NOAA download fails, every satellite layer (water temperature, chlorophyll, Gulf Stream, weedlines) keeps showing the last good image, labeled "out of date" with its date and age, instead of disappearing or saying "no recent image". The 2-hour data job now keeps a copy of each build (GitHub Actions cache) and restores from it when the live site has lost a layer too. Weedlines: the 1-day satellite product is used first (the 3- and 7-day products pile up sensor noise), a pixel must beat the scene's own noise level, specks under 4 pixels are dropped, and a scene with more than 5% "weed" is thrown out as noisy; old weed images are shown but not used for scores. SW v20-lastgood-1. Why: Samuel saw "no recent image" for weedlines after CoastWatch went down, and the first weed image (Dec 18) flagged about a third of clear water as weed, which was noise.

### 5:45 PM — Jacksonville winter sheepshead, flounder and trout ([#32](https://github.com/samhawkins29/hotspot-fishing-map/pull/32))
- **What:** Mayport and Fernandina rock jetties now count as rock in the inshore map (NOAA charts code them as "pier", so
  they scored as docks), and St Marys Entrance counts as an inlet. Winter sheepshead and fall flounder crowd toward the jetties
  and inlets instead of piling up downtown and far up the St Johns. Sheepshead show on nearshore reefs in Feb-Mar (core 15-55 ft;
  NE max depth 120 ft from #33). Flounder follow the Atlantic run: out Nov to mid-Dec, offshore 50-120 ft in Jan-Feb, back Mar-Apr,
  and only faint inshore in Jan-Feb. Gulf flounder stay near the inlets. NE trout score on marsh, oyster, creek-mouth
  drop-offs and docks instead of seagrass (none is mapped in NE Florida), with a 55°F+ inshore comfort band. All four fish get
  NE card text and techniques. Naval Station and Coast Guard Station Mayport restricted areas never show as hot spots.
  New inshore rule keys: `season_by_region`, `why_by_region`, `sst_f_by_region`, seasonal `inlet_pull` and `replace_why`.
  SW v19-jax-inshore-1.
- **Why:** Samuel asked to focus on sheepshead and flounder around Jacksonville this winter and to tailor trout to the local
  fishery. Research and back-check: project files `hotspots/jax-inshore-2026-12-19/`. No local report of flounder on the Jax
  reefs in winter; Samuel and Ben have no evidence either way yet, so they show there faintly from tagging depth.

### 5:40 PM — Hot spots grounded in university fish research ([#33](https://github.com/samhawkins29/hotspot-fishing-map/pull/33))
- **What:** 20 fish get cited rule changes and 24 new sources. Off Jax: amberjack core 100-250 ft (min 50 ft), red snapper NE season 1.0, scamp NE/ECF 0.5, offshore sheepshead out to 120 ft, tripletail leave NE in October-November. Also Spanish mackerel 64.4°F floor; spawning months and places for gag, mutton, cubera, black grouper, permit, lemon and great hammerhead sharks; red drum cold-kill level 37.4°F; snook April inlet run (inshore); sailfish citation fix. Applied by `tools/university_2026_12/apply.py` (safe to re-run after other rule PRs merge; gulf flounder's St Johns reach applies once PR 32 is in).
- **Why:** Samuel and Ben want the algorithm grounded in peer-reviewed marine biology (NOAA SERFS reef survey, FWC-FWRI, SC DNR, FIU, Nova Southeastern, USGS). Back-checked by running the engine: off Jax the amberjack heat under 80 ft fell from 53% to about 30%.

### 5:33 PM — Fishing rules from FWC and NOAA, checked daily ([#30](https://github.com/samhawkins29/hotspot-fishing-map/pull/30))

[#30](https://github.com/samhawkins29/hotspot-fishing-map/pull/30) Fishing rules from FWC and NOAA, checked daily: every fish card shows size limit, bag limit and season for
  the side of Florida you tapped (Atlantic or Gulf, and the management region for redfish, snook and trout), an
  "Open now"/"Closed now" badge when the season is clear, federal (NOAA) closures and HMS limits, and recent FWC
  emergency orders and NOAA bulletins for that fish. Every rules block says it is copied automatically and must be
  confirmed in the FWC Fish Rules app or with FWC/NOAA. A GitHub Actions job (`fish-rules.yml`) re-reads the FWC and NOAA
  pages every morning, updates `data/fish-rules.json`, redeploys the site, and opens a GitHub issue when rules change or
  something can't be read, or when the hand-kept closed-season notes disagree with FWC. Rules sheet shows the last check date and recent notices; terms updated. SW v16-fishrules-1.
  Why: Samuel wanted the app's rules and "closed season now" notes to stay correct automatically, with a clear reminder to
  double-check so nobody relies on the app alone. This replaces the earlier "never show limits" rule.

### 5:32 PM — Gulf Stream layer ([#28](https://github.com/samhawkins29/hotspot-fishing-map/pull/28))

[#28](https://github.com/samhawkins29/hotspot-fishing-map/pull/28) Gulf Stream layer: today's Gulf Stream (Loop Current in the Gulf) as a light blue band with edges and flow arrows, on by default under Layers > Water, rebuilt every 2 hours. Band from NOAA altimetry currents (about 1 kt+); where the latest SST shows a warm wall the edge snaps to it and is drawn bold, otherwise dashed. Tap for speed and direction. Display only, no hot spot bonus. SW v15-gulfstream-1. Why: Samuel wanted the Gulf Stream marked on the map, following its daily position, drawn cleanly.

## 2026-12-18

### 6:12 PM — Temperature breaks on the ledge boost wahoo ([#21](https://github.com/samhawkins29/hotspot-fishing-map/pull/21))

[#21](https://github.com/samhawkins29/hotspot-fishing-map/pull/21) Show temperature breaks on the ledge and boost wahoo there.

### 5:13 PM — Trolling route: pop-open Line settings ([#19](https://github.com/samhawkins29/hotspot-fishing-map/pull/19))
- **What:** A small "⚙ Line settings" button in the route card, closed by default. Inside: Straight or S-turns, S-turn size
  (Tight 15°/0.25 nm, Standard 20°/0.5 nm, Wide 25°/1 nm), show or hide the run out from port, start near (Auto, my position
  or any inlet), waypoint depth (Auto per fish, or one fixed band for the whole line with a safety margin for legs), max from
  port, line length, number of stops, and Reset to defaults. Defaults are unchanged; settings are saved on the device.
- **Why:** The owner wanted to adjust the line (pattern, depth, start, stops) without cluttering the card, keeping the simple
  default view.

### Project docs, this changelog and the fish knowledge base (reached main through #28 and #30; PR #20 closed)
- **What:** Added `CLAUDE.md`, `CHANGELOG.md` and `docs/` (STANDARDS, HISTORY, DATA-SOURCES, SCORING, ROUTE). Added
  `docs/species/`: one file per fish (85) with what we've learned, the values the app uses, every change made and why,
  and where each piece of data is stored, plus `docs/species/INDEX.md` linking them all. `tools/build_species_docs.py`
  regenerates the live parts from the rules files and keeps the hand-written parts.
- **Why:** Write down what has been built, the standards set along the way, and how things should be done, so every
  future change follows the same rules and the timeline of changes is kept in one place. The fish files give one place to
  find everything gathered about each fish instead of digging through research folders.

### 8:06 AM — Wahoo line in 120–300 ft with a 110 ft safety floor ([#17](https://github.com/samhawkins29/hotspot-fishing-map/pull/17))
- **What:** Wahoo waypoints and S-turns stay in 120–300 ft (150–250 ft along the ledge ranks higher); runs between them
  never go under 110 ft (the old 90 ft graze is gone). Every other trolled fish uses its own core depth band from the rules.
  Lone deep pixels inside shallow water no longer count as stops.
- **Why:** On the tablet the line ran at 80–107 ft, right on the 100 ft line, which is too shallow for wahoo. 120–300 ft is
  the Jacksonville captain's band, checked against forums and magazines.

### 8:05 AM — Science round: offshore spots on drop-offs, 26 new fish ([#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18))
- **What:** Rules v1.1 (85 species, 194 sources). New drop-off/shelf-break term, per-species front floor, soft maximum depth,
  regional depth bands, structure scoring by relief and type (tall wrecks for amberjack, natural bottom for red grouper).
- **Why:** Offshore hot spots felt wrong: wahoo depth bands were so wide that depth did nothing (about 30,000 "good" cells
  off Mayport), nothing knew where the bottom drops off, and reef fish piled onto shallow artificial reef fields.

### 6:09 AM — Inshore hot spots ([#13](https://github.com/samhawkins29/hotspot-fishing-map/pull/13))
- **What:** 16 inshore fish (trout, redfish, sheepshead, snook, flounder, black drum, tarpon, pompano and others) scored on a
  ~200 m grid of bays, rivers and the ICW from FWC seagrass, oyster, mangrove and marsh maps and NOAA chart depth and
  structures, shifted by season and water temperature.
- **Why:** The app should help with every Florida recreational fish, not just offshore species.

### 6:06 AM — Chart-true depths, route under Wahoo, breaks explained ([#16](https://github.com/samhawkins29/hotspot-fishing-map/pull/16))
- **What:** Depth grid pulled toward 21,765 NOAA chart soundings (p90 error 43 → 12 ft). Offshore fish need the shallowest
  water within ~0.5 nm to be min + 10 ft. Trolling route moved under Wahoo in the panel. One-line explanation for trolling breaks.
- **Why:** Wahoo hot spots showed where the chart reads 100 ft or shallower; the satellite depth grid was off by 100+ ft
  in places near the SE Florida shelf. "What are trolling breaks?" needed an answer in the app.

### 5:57 AM — Realism fixes ([#15](https://github.com/samhawkins29/hotspot-fishing-map/pull/15))
- **What:** December southern flounder moved inshore; Panhandle yellowfin and little tunny winter values cut; pelagic depth
  bands tightened; chlorophyll falls back to NOAA-20 when NOAA-21 is missing.
- **Why:** A check of December output against charter reports, FWC pages, MRIP catch and tagging found offshore flounder
  scoring as the top NE Florida fish and the chlorophyll layer silently missing (CoastWatch dropped the dataset).

### 5:57 AM — Hot spots audit ([#14](https://github.com/samhawkins29/hotspot-fishing-map/pull/14))
- **What:** All 59 species fixed so each shows heat-map water and Top spots wherever it's in season (2,430 of 2,430 checks).
  Bahamas, Cay Sal and Georgia water excluded. Plain-language text for every fish. Added `dev/species-audit.mjs`.
- **Why:** 39 of 57 scored species failed at least one check: fish vanished in summer water, in season off NE Florida, or
  showed inshore fish on 60 ft reefs.

## 2026-12-17

### 9:13 PM — Structure database v2 ([#12](https://github.com/samhawkins29/hotspot-fishing-map/pull/12))
- **What:** 10,741 reefs, wrecks, obstructions and natural bottom sites; 20,096 hard bottom polygons; 103 official closed and
  regulated areas tagged on points. divespots.com entries removed.
- **Why:** More natural bottom and named wrecks for better reef fish spots, and divespots.com's terms forbid republishing.

### 9:10 PM — Cobia beach run and season dots ([#11](https://github.com/samhawkins29/hotspot-fishing-map/pull/11))
- **What:** Cobia beach-run band layer (sight-fishing with rays) by region and month; cobia species now means cobia on
  reefs and wrecks; green/yellow/gray season dots in the fish list.
- **Why:** The spring cobia run is a beach-band fishery the hot spot grid didn't show, and anglers want to see at a glance
  which fish are around now.

### 9:06 PM — Terms of Use, disclaimer and privacy ([#9](https://github.com/samhawkins29/hotspot-fishing-map/pull/9))
- **What:** `terms.html` with "Please don't sue me." at the top, full disclaimer, liability and privacy text; linked from
  the footer, launch note and GPX save.
- **Why:** Protect the owner now that the app is public and gives fishing and route suggestions.

### 9:05 PM — Depth shading and daily safety note ([#8](https://github.com/samhawkins29/hotspot-fishing-map/pull/8))
- **What:** Rainbow depth shading toggle; a daily safety note.
- **Why:** Easier to read depth at a glance; remind people this is a fishing aid, not for navigation.

### 8:51 PM — Route: trolling line only, depth floors, close to port ([#7](https://github.com/samhawkins29/hotspot-fishing-map/pull/7))
- **What:** GPX holds only the trolling line (run out from the inlet drawn dashed); waypoints at each fish's minimum depth;
  stops within 60 nm of an inlet (auto stretch to 100); route hidden unless a trolled fish is picked.
- **Why:** Owner feedback: the GPX should be what you troll, not the run out; the line went too shallow and too far; a
  trolling line makes no sense for bottom fish. (Depth rule replaced by #17.)

### 8:51 PM — Reef fish hot spots ([#10](https://github.com/samhawkins29/hotspot-fishing-map/pull/10))
- **What:** Heat-colored rings on top-scoring reefs and wrecks; Top spots lists the best local peaks in view.
- **Why:** With red snapper picked, Top spots showed nothing off NE Florida because single reefs never formed a "zone".

### 7:56 PM — Bigger touch targets ([#6](https://github.com/samhawkins29/hotspot-fishing-map/pull/6))
- **What:** Larger checkboxes, filter chips, rows and satellite chips.
- **Why:** Hard to hit on the tablet on a moving boat.

### 7:48 PM — Fish filter, heat map, top spots ([#5](https://github.com/samhawkins29/hotspot-fishing-map/pull/5))
- **What:** Filter chips (offshore, reef, nearshore, inshore); graded heat map with legend; Top spots card; Breaks and Route
  buttons; the app updates itself on the tablet.
- **Why:** Tablet testing: too many fish to scroll, hot spots hard to read, updates didn't reach the tablet.

### 7:21 PM — See-through slider ([#3](https://github.com/samhawkins29/hotspot-fishing-map/pull/3))
- **What:** Opacity slider for temperature and chlorophyll; wahoo weight tuning.
- **Why:** See the chart under the satellite layers.

### 7:20 PM — Trolling breaks and automatic route ([#4](https://github.com/samhawkins29/hotspot-fishing-map/pull/4))
- **What:** Lines where water changes 3 °F+ within ~5 nm (77 °F flagged); automatic trolling route ("wahoo line") through hot
  spots and breaks with S-turns and GPX export.
- **Why:** Temperature breaks are where pelagics feed; the owner wanted a ready-made line to load on the chartplotter.

### 6:45 PM — Step 3: fishing layers ([#2](https://github.com/samhawkins29/hotspot-fishing-map/pull/2))
- **What:** SST (hourly, single pass, blend) and chlorophyll with date chips, °F legend and age badge; cloud gaps filled with
  age; fish hot spots with explanations; searchable panel; GPX import; measure tool; GitHub Actions data job every 2 hours.
- **Why:** Stage 3 of the plan. NOAA's ERDDAP sends no CORS header, so a scheduled job fetches the data instead of a proxy.

### 2:00 PM — Step 2: core map ([#1](https://github.com/samhawkins29/hotspot-fishing-map/pull/1))
- **What:** NOAA charts, labeled depth contours, live GPS, tap-to-read, Florida structures, Sun mode, rules reminder.
- **Why:** Stage 2 of the plan: the base everything else sits on.

### Initial commit
- Repository created on the `samhawkins29` GitHub account and hosted on GitHub Pages.

---

## Template for new entries

Add at the top of the right date (create the date heading if needed). Use the merge time in Eastern time.

```
### H:MM AM/PM — Short title ([#N](https://github.com/samhawkins29/hotspot-fishing-map/pull/N))
- **What:** What changed, in plain words, as the person on the boat sees it.
- **Why:** The reason: owner feedback, a bug, a science finding, a data source change.
```

Before merge, write "pending merge" in place of the time, and fix it after merging.
