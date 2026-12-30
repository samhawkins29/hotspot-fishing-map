# Hotspot Fishing Map

**More fish, less time.** We use real data to put you on your best shot, fast.

Offline-capable offshore fishing map for Florida, built as a Progressive Web App (plain HTML, CSS and JavaScript with MapLibre GL JS). No backend server.

**Fishing aid only. Not for navigation.**

Live app: https://samhawkins29.github.io/hotspot-fishing-map/

## Install it

- **Android tablet or phone, Windows PC, Chromebook:** open the live app in Chrome or Edge and tap the install icon in the address bar (or the browser menu > Install / Add to Home screen). It gets its own icon and window and works offline.
- **iPhone:** Safari > Share > Add to Home Screen.
- **Google Play and Microsoft Store:** in progress, see [docs/STORE.md](docs/STORE.md).

Project docs: [CLAUDE.md](CLAUDE.md) (start here), [CHANGELOG.md](CHANGELOG.md), [docs/](docs/), [fish index](docs/species/INDEX.md).

## What's in it: the core map

- NOAA nautical charts (NOAA Chart Display Service, WMS) as the base map
- Roads, towns and state lines on land from Georgia to Texas (FDOT, USGS and Census), so you can see where you are; smaller places appear as you zoom in
- Depth contours at 100, 200, 600, 1000 and 1500 ft, labeled
- Live GPS position with heading (course over ground) and speed in knots
- Tap anywhere for lat/long in degrees and decimal minutes, estimated depth, and details of the nearest reef or wreck
- 11,484 reefs, wrecks, obstructions and natural bottom sites for all of Florida (FWC artificial reefs, NOAA chart wrecks, reef survey, sanctuary and park sites)
- Optional layers: FWC-FWRI mapped hard bottom and coral, charted fish havens, and 187 party, charter and commercial fishing grounds from a 1963 state survey
- Every layer explains what it is for and why it is (or is not) on marine charts. Settings ⚙ > Helpful notes hides the
  explanations and leaves a small "!" to tap.
- Toggle and opacity slider for every layer, Day, Night and Sunlight looks (Settings ⚙ > Look), keep-screen-on option
- Fishing rules reminder linking to FWC and NOAA Fisheries

## Fishing layers and tools

- Water temperature (surface): Latest (GOES-19 hourly composite), Single pass (ACSPO daily, when NOAA has it; none since the S-NPP satellite retired) and Cloud-free blend, past 7 days, °F legend with auto range and an "Adjust colors" fold, on-screen water temp label that folds to a small button (always showing the picture's age), opens when tapped and folds with X, with a refresh button and the time it was last refreshed
- Water color (chlorophyll, NOAA-21 VIIRS, Sentinel-3A backup), same date chips
- Cloud gaps filled from the newest older clear reading, with a per-spot age and an optional "Cloud gaps and how old they are" layer (gray over cloudy water, darker = older, age written on each patch; also a switch in the water temp label)
- The app checks for newer data every time it opens or comes back online
- Fish hot spots: per-species habitat scores from `data/hotspot-rules.json` (105 fish), with a tap-to-explain card (why here, what's holding it back, forage, technique, release tip, rules reminder)
- Reef cards: tap a reef for the fish survey crews caught there, bait for each this month, and bait schools usually around ([docs/FOOD-WEB.md](docs/FOOD-WEB.md))
- One searchable panel for every layer and species
- **Highlight a depth range** (Layers): only water between two depths lights up, from the best depth of the fish on the map or a range you set
- **Rain radar and lightning** (Layers > Weather now, off until you turn it on): NOAA radar about every 5 minutes, ground strikes in the last 30 minutes, a 30-minute replay, and the picture's age always on the map ([docs/WEATHER-NOW.md](docs/WEATHER-NOW.md))
- **Storm warnings** (on by default): National Weather Service storm and gale warnings drawn live, a banner when GPS says you are inside one; tap to read them
- **My spots** (Me > My spots, or Save spot on any tap card): save, name, edit and delete your own places, type in coordinates, save them all as GPX. Search also reads coordinates
- GPX waypoint import (saved on the device) and a measure tool (nm and true bearing, from your position or between taps)

## Temperature breaks and trolling route

- **Temperature breaks** (also called trolling breaks): lines where the water temperature changes 3 °F or more within about 5 nm, built on every data run from the latest SST by `tools/sst_breaks.py` (`data/sat/breaks_latest.json`). Every whole degree is drawn, so a tight break shows as bunched lines; the 77 °F line is dashed white. Tap a line for details.
- **Trolling route (wahoo line)**: an automatic trolling line through the best hot spots and breaks on screen. It starts at the end farthest from your inlet, so you run out and troll back toward home (**Go first to** on the card turns it around). The inlet is the one under **Leaving from** (else Mayport when it is in view, your GPS position, or the nearest inlet); the run out to it is drawn dashed and is not in the GPX. It only shows for trolled fish (wahoo, mahi, tunas, marlin, sailfish, kingfish, Spanish mackerel and similar) and hides for bottom, reef and inshore fish. Waypoints and S-turns sit in each fish's core depth band (wahoo 120–300 ft, preferring 150–250 ft along the ledge; other fish use depth_ft.opt_min–opt_max from the rules) and the runs between them never go under a safety floor (wahoo 110 ft). Lone deep pixels in shallow water are skipped and within 60 nm of the nearest inlet (stretching to 100 nm only when nothing good is closer). The line stays put while you pan; tap **Re-plan for this view** on the card for a new one (a new fish or a settings change re-plans by itself). Card title: start and length, e.g. "From Mayport · 24.2 nm". Card controls: run out from, max from port, line length, S-turns (about 20° each side). Save or share the line as a GPX route for a Garmin chartplotter. Fishing aid only, not for navigation.
- **Bottom temperature** (off by default): how warm the water is on the sea floor in 40 to 600 ft, from NOAA's RTOFS ocean model, built by `tools/fetch_bottom_temp.py`. Also on the tap card and the reef card. A model estimate: off by 1.5 °F on average off northeast Florida in 40 to 200 ft, about 3 °F too warm when cold water is on the bottom. Display only.
- **Gulf Stream**: today's Gulf Stream (and the Loop Current in the Gulf) as a light blue band with edge lines and flow arrows, built on every data run by `tools/gulf_stream.py` (`data/sat/gulfstream_latest.json`). The band comes from NOAA satellite-altimetry currents (about 1 kt or faster); where the latest SST shows a warm wall, the edge snaps to it and is drawn bold, otherwise it is dashed. Zoom in for speed in knots; tap for speed and direction. Display only: it does not change hot spot scores.
- **Currents** and **Sea surface height**: two separate layers, off until you turn them on, for today and the next two days. Currents = arrows (longer is faster, knots when zoomed in). Sea surface height = lines in inches above or below level, with HIGH and LOW marked. Tap the map for the numbers. From NOAA's Global RTOFS ocean model, built by `tools/fetch_ocean.py`. Display only: no effect on hot spots. See [docs/CURRENTS.md](docs/CURRENTS.md)
- `node dev/route-check.mjs` checks the planner (line only, wahoo 120–300 ft waypoints, 110 ft legs and S-turns, length budget, mixed fish).

## Layout

A narrow rail of icon buttons runs down the left side: **Search**, **Maps**, **Layers**, **Views**, **Plan** (before you go), **Tools** (on the water), any
icons you pinned, **+** to pin more, and **Me** at the bottom (your waypoints, saved views, terms). Each opens its panel
beside the rail. Top right: the ⚙ settings gear (Day / Night / Sunlight look, GPS, keep screen on) and the blue position box (lat/long,
speed, heading, depth; tap it to start GPS, then to save this spot, follow the boat or head in). On a phone held upright the rail becomes a bottom bar. Buttons and text
are biggest on a tablet in landscape.

- **Search** finds anything: fish, layers, tools, map views, inlets and towns, reefs and wrecks by name, and your GPX
  waypoints. Tap a fish or layer to switch it on, a place to fly there.
- **Pin**: tap + on the rail (or + on a view card, or 📌 next to a search result) to give a view, tool, fish or layer
  its own rail button. Up to 8, saved on the device.

## Map views

The **Views** rail button sets the map up in one tap for a kind of fishing: wahoo trolling, mahi in blue water, kingfish,
reef bottom fishing, inshore (sheepshead, flounder, trout), cobia run, or just the chart. Each picks the base map,
the layers and the fish (reef and inshore pick the fish in season where the map is). Save your own views by name; they
stay on the device and work offline. Details: [docs/VIEWS.md](docs/VIEWS.md).

## Fishing piers

Plan > **Fishing piers**: every public pier, jetty and fishing bridge in Florida (640, from FWC), nearest first, and 38 from Alabama to Texas when you are over there. Each one says if it is open and
when that was checked, what it costs, what anglers catch there this month, how to fish it and the pier rules. Details: [docs/PIERS.md](docs/PIERS.md).

## Best ramp for a fish

Plan > **Best ramp for a fish**: pick any fish and the app finds the best water for it in Florida right now, then the
ramp to launch from (closest to that water, plus the best trips weighing run by water, ramp quality and washdown). Shows
the reasons on each card and works offline. 529 saltwater ramps from the FWC Florida Boat Ramp Inventory. Details and
rebuild: [docs/RAMPS.md](docs/RAMPS.md).

**Fish to target now** (Plan): every fish in reach of your inlet, best bets first, from the season, today's water and the
length of the run. Fish closed to keeping are listed apart. Tap one to see its spot. How it works:
[docs/SCORING.md](docs/SCORING.md).

## Guides

Plan > **Guides**: how-to guides that work offline. **Live bait** covers whether live bait really
works best (what the studies say), when to use it, where bait is in your area each season and how far out to start,
sabiki and cast net how-to, keeping bait alive, which bait for your fish (with rigs), and FWC bait rules. More guides
(fishing styles, jigging, bottom fishing) use the same format. See [docs/GUIDES.md](docs/GUIDES.md).

## Rigs

Plan > **Rigs**: pick a fish and see every rig for it, what to tie and how, with sizes and step-by-step knots. Works offline.

## Plan my trip

Plan > **Plan my trip**: pick the day (tomorrow by default) and where you leave from. The app picks the fish (swap any, up to 4) and
a spot for each. Next is a plan for the day (order, times, forecast, what to do when it's slow, miles against your
boat's range) that fills the float plan ([docs/DAY-PLAN.md](docs/DAY-PLAN.md)), the drive to the ramp and home (gas with room for a trailer, last ice, a store
search, washdown: [docs/ROAD-STOPS.md](docs/ROAD-STOPS.md)), and a rundown
of what to focus on, rods and reels, rigs to tie (hooks, leaders, weights), bait and lures, common variations, release
gear, gear rules and each fish's FWC/NOAA rules block, plus a pack list and a night-before list. Print or save it as a
PDF (2 pages for 1-2 fish). Built from `data/tackle.json`, a sourced tackle knowledge base for all 105 fish. Each fish
also shows up to 3 rigs from Samuel's [Rig Book](https://samhawkins29.github.io/Rig-Book/) and a button to step through
it in the Rig Book. Every rig is a drawing you can tap: tap a hook, leader, swivel, sinker, crimp or knot to see what it
is and why it's used. Rigs with size options have a Size drop-down that redraws the whole matched set. Works offline. Details: [docs/TRIP-PREP.md](docs/TRIP-PREP.md).

## Water outline

Water temperature, chlorophyll, sargassum, hot spot, cobia band and depth colors are cut to the shoreline so their coarse
grid squares don't spill over land in rivers, the ICW and lagoons (`js/watermask.js`). The outline (`data/water/`, ~0.6 MB,
saved for offline use) comes from NOAA chart land, depth, river, lake and canal areas. Rebuild:

```
pip install numpy pillow
tools/water_fetch.sh /tmp/water_raw
python3 -I tools/build_water_mask.py /tmp/water_raw .
```

## Inshore hot spots

Pick an inshore fish (spotted seatrout, redfish, sheepshead, snook, flounder, black drum, tarpon, pompano and others: 16 species) and zoom in on a bay, river or the ICW (zoom 9 and closer). Every ~200 m cell of inshore water statewide is scored hot to cold on:

- mapped habitat: FWC-FWRI seagrass (dense or patchy), oyster beds, mangrove and salt marsh edges, 241 inlets and passes; NOAA chart docks and piers, bridges, jetties, rip rap and seawalls, nearshore reefs, and drop-offs (fast depth changes and dredged channel edges)
- chart depth (NOAA ENC depth areas, low tide), shifted by season (for example winter trout move to deep holes, canals and drop-offs; late-winter sheepshead stack on jetties and bridge pilings)
- the fish's season for the region and the nearest satellite water temperature (a cold snap switches to the winter pattern early)

The top spots card lists the best inshore spots in view with a short reason ("oyster bar, drop-off, ~5 ft"). Tap any spot for the full why. Habitat rules: `data/inshore-rules.json` (sources and confidence per species). Scores are relative habitat suitability, not catch predictions.

Rebuild the grid (`data/inshore/`, about 805k cells in 1° tiles):

```
pip install numpy scipy pillow
tools/inshore_fetch/fetch_all.sh /tmp/inshore_raw
python3 -I tools/build_inshore.py /tmp/inshore_raw .
```

Narrow charted channels (like the ICW land cut at Palm Valley) and charted river and canal areas near other inshore water are included.

Gaps: tidal creeks the NOAA chart doesn't draw are left out unless seagrass or oysters are mapped there; Big Bend chart depths are coarse; mangrove maps stop north of about 29.9° N.

## Offline

Works with no signal once data is saved. **Plan > Download this area** saves the NOAA chart for the map on screen
or a box you draw (Normal detail to zoom 12, or Close-in to zoom 13) plus all 7 days of water temp and water color,
shows the size first, and lists saved areas with date and size. Hard bottom, fish havens, inshore spots, guides and
the newest satellite pictures save by themselves after the app opens with signal. With weak signal the app uses saved
copies after a few seconds instead of waiting. An Offline badge shows when there's no connection, and features that
need internet say so. **Me > Install the app** installs it with one tap on Android and Windows (Chrome or Edge) and shows the Add to Home Screen
steps on iPhone and iPad. Details: [docs/OFFLINE.md](docs/OFFLINE.md).

## Written score modifiers

`js/modifiers.js` applies the rules written in `data/hotspot-rules.json` `scoring.optional_modifiers` (offshore/coastal map and inshore map). Each one needs its own input; without it the score does not change.

- **Tarpon arrival**: in NE, ECF, Big Bend and the Panhandle, migrating tarpon score x0.3 until the water reaches 26 °C (about 79 °F; Luo et al. 2020). South Florida residents are unaffected.
- **Summer upwelling** (NE, ECF, Jun–Sep): where nearshore water (< 66 ft) has dropped 8 °F or more in 1–3 days (daily SST blend history), coastal pelagics and inshore fish score x0.6.
- **Cold snap**: when the water is at a fish's cold-stress level (`cold_rule.stress_c`) today and in yesterday's blend, the card warns and asks people not to target cold-stunned fish; shallow flats score 0, deeper refuges keep their score.
- **Red tide** (SW, Big Bend, Panhandle; reef and inshore fish): x0.2 within ~5 nm of an FWC sample with 100,000+ Karenia brevis cells/L. `tools/fetch_red_tide.py` writes `data/sat/redtide_latest.json` from the FWC-FWRI HAB service on each data run (sample: `dev/redtide_sample.json`).
- **Fall mullet run** (Sep–Nov, not the Keys): snook, tarpon, redfish, bluefish and jacks score x1.15 near inlets and beaches.

`node dev/modifiers-check.mjs` checks each one through the real engine, worker and inshore map.

## Before you go: boat checklist and float plan

- **Plan > Boat checklist**: a Quick list (15 main items) or a Step by step sequence (32 steps, home to ramp to running out and back). Tap to tick; edit either list (add, take off, reorder). Gear the USCG or FWC require is marked. Saved on the device.
- **Plan > Float plan**: fill in your contact, boat and crew once; the trip fills from the trolling route or the map. Email it or Text it opens your own mail or messages app with the plan written out, including what to do if you're late. "We're back safe" sends the all-clear. Nothing is sent by the app itself. Details: [docs/BEFORE-YOU-GO.md](docs/BEFORE-YOU-GO.md). Checks: `node dev/trip-check.mjs`.

## On the water: Today, Go To, man overboard, anchor alarm, share by link

- **Plan > Weather and tides** (once a day a one-line call on the map opens it): the NWS marine forecast for the zone at the map center (wind, gusts, seas, wave period, every day NWS writes, about 5), a fold with NOAA's wave model for the days after that (to about 16 days, unchecked by a forecaster), any small craft advisory or marine warning, the nearest buoy now, next tides, moon, how old the water temp is, and a rough small-boat call: **Go** (seas 3 ft or less, wind 15 kt or less), **Think twice** or **Stay in** (6 ft, 25 kt or an advisory), with the reason. **Add your boat** (length and lowest side) and the call uses its own limit, from a Coast Guard formula. Sources: [docs/ON-THE-WATER.md](docs/ON-THE-WATER.md). Offline it shows the last saved forecast with its age. Data: `tools/fetch_forecast.py` (api.weather.gov) writes `data/sat/forecast_latest.json` on every data run.
- **Plan > Tides and solunar**: today's high and low tides, a tide curve you can touch, solunar feeding times (major and minor), sun and moon, and a two-week table, for the nearest NOAA tide station or one you pick. Works offline. Solunar times are an old rule of thumb, not proven, and don't change the hot spots. Details: [docs/TIDES.md](docs/TIDES.md).
- **Go to** on any tap card: big bar with distance, bearing, ETA and how far off the line you are, beep on arrival (0.1 nm), keeps the screen on, Stop puts GPS back.
- **Tools > Boat trouble**: what to do, one step at a time, for fire, flooding, a dead or hot engine, oil alarms, lost steering or no power, and what to say on VHF 16 with your position filled in. Pick your boat and engine and the steps fit. Also a kit to keep aboard and upkeep. Works offline. Details and gaps: [docs/BOAT-HELP.md](docs/BOAT-HELP.md).
- **Man overboard** (red Tools row, pinnable): one tap marks your spot and time and steers you back.
- **Anchor alarm**: set anchor here with a radius (150 ft default); beeps, buzzes and flashes red if GPS puts you outside it. Keeps the screen on.
- **Share** on tap cards and the trolling route card: the points ride in the link itself (no server). Opening one shows a Shared route card with Save as GPX and Go to.
- GPS on keeps the screen on automatically. First-run tips after "I agree" (Settings > Show tips again).
- Details: [docs/ON-THE-WATER.md](docs/ON-THE-WATER.md). Checks: `node dev/onwater-check.mjs`. Fishing aid only. Not for navigation.

## Catch log ("Fish on!")

- **Tools > Fish on! Log a catch**, or **Log catch** on any tap card (a reef, wreck or waypoint you tapped). One tap on the fish saves it: species, time, position, and the conditions at that moment fill in by themselves (depth, water temp, chlorophyll, moon, tide, wind, nearest reef or wreck within 1 nm, and the hot spot score the map gave that fish there). Kept or released, how many, length and notes are optional.
- Saved on the device (IndexedDB), works with no signal. Catches show as yellow dots on the map; tap one to see or edit it.
- **My catches**: send the catch file to the shared Google Drive folder (Android share sheet), or save a spreadsheet (CSV) or Garmin waypoints (GPX).
- `python3 -I tools/merge_catches.py <folder> --out <folder>` merges everyone's files and writes a hot spot check (`report.md`). Details and the record format: [docs/CATCH-LOG.md](docs/CATCH-LOG.md). Checks: `node dev/catchlog-check.mjs`.

## Card notes: moon, wind and seas, tide

These notes are display only. One thing does count: a rising or falling tide moves the inshore score by at most 15% ([docs/SCORING.md](docs/SCORING.md#inshore-dec-21)).

- **Moon** (swordfish, mutton snapper, cubera snapper, goliath grouper): moon phase worked out on the device (`js/moon.js`, mean synodic month, good to about a day) with a one-line note. For a month other than this one, the card lists that month's full or new moons.
- **Wind and seas** (offshore and coastal cards, once per card): latest reading from the nearest NOAA buoy or C-MAN station within 60 nm, with its age; hidden when older than 6 h. Yellowfin and sailfish get a one-line wind hint. Data: `tools/fetch_wind.py` (NDBC realtime2) writes `data/sat/wind_latest.json` on every data run.
- **Buoy water temp** (every tap card with a water temp): the nearest NOAA buoy's own thermometer within 30 nm (under 6 h old), with a warning (open water or within 10 nm of the buoy) when the satellite map differs from it by 2 °F or more, plus a note in water under about 6 ft that satellite temps can be well off there.
- **Tide** (inshore card): rising or falling, next high and low in the phone's local time, at the nearest NOAA tide station within 25 nm. Data: `tools/fetch_tides.py` (NOAA CO-OPS high/low predictions, ~80 Florida stations, 15 days ahead, refreshed about daily) writes `data/sat/tides_latest.json`, so tides keep working offline for a two-week trip.
- `node dev/notes-check.mjs` checks moon dates, buoy parsing and tide stage against the samples in `dev/samples/`.
- `node dev/help-notes-check.mjs` checks the Helpful notes switch and its "!" buttons in a browser, and that no safety text can be hidden.

## Satellite data job

`.github/workflows/pages.yml` runs `tools/fetch_satellite.py` when NOAA has a new satellite hour (GitHub skips some scheduled runs) and on every push, then deploys the site with the fresh `data/sat/` files. `tools/fetch_sargassum.py` adds weedlines (floating Sargassum from the USF/NOAA AOML AFAI; check it offline with `python3 dev/sargassum-check.py`). Pages source must be set to **GitHub Actions**.

## Data

| File | Source |
|---|---|
| `data/relief/` | NOAA BlueTopo surveys since 2000 and the NCEI multibeam mosaic: `tools/fetch_relief.py`, then `tools/build_relief.py` ([docs/RELIEF.md](docs/RELIEF.md)) |
| `data/contours.json`, `data/depth.bin`, `data/bathy/` | NOAA BlueTopo and 2023 Coastal Relief Model, set to chart soundings: `tools/fetch_bathy.py`, then `tools/build_bathy.py`, `tools/build_contours.py`, `tools/cap_depths.py` and `tools/apply_fine_depths.py` ([docs/DEPTHS.md](docs/DEPTHS.md)) |
| `data/structures.json`, `data/hardbottom.json`, `data/reef_zones.json` | Florida structure database (FWC, FWRI, NOAA ENC, NOAA FKNMS, NPS, FL DEP) |
| `data/regulations.json` | Rules reminder text and links |
| `data/guides/` | Guides: `index.json` plus one JSON file per guide, each fact with its source. Check with `node dev/guides-check.mjs` |
| `data/tackle.json` | Tackle knowledge base for Plan my trip and Rigs: rods, rigs, bait and focus for every fish, each with sources (FWC, FWRI, UF/IFAS, Florida Sportsman, In The Spread, project research). Edit by hand; check with `node dev/tackle-check.mjs` |
| `data/rigbook.json`, `data/rig-sizing.json`, `data/rig-knots.json` | Florida rigs, the swivel/crimp sizing charts and the how-to-tie knot drawings copied from Samuel's Rig Book (github.com/samhawkins29/Rig-Book) by `python3 -I tools/import_rigbook.py /path/to/Rig-Book`. Edit rigs in the Rig Book, then re-run the import |
| `js/rig-art.js`, `css/rig-art.css`, `data/rig-parts.json` | Tappable rig drawings and the "what is it, why it's used" text for every part and knot. Checked by `node dev/rig-art-check.mjs` |
| `data/land.json` | Roads and towns drawn on land. Built by `tools/build_land.py` from FDOT open data (interstates, US highways, state and toll roads, cities with population) and USGS GNIS place names. Re-run once or twice a year (takes about 3 minutes). |
| `data/land-near.json`, `data/west/land.json` | State lines, and roads and towns from Georgia to Texas. Built by `tools/build_land_states.py` from USGS The National Map. Re-run once or twice a year (about 2 minutes after a 2 GB download). |
| `data/inshore/` | Built by `tools/build_inshore.py` from FWC-FWRI Seagrass, Oyster Beds, Mangrove, Salt Marsh and Inlets and Passes open data (credit FWC-FWRI; not for navigation) and NOAA ENC Direct |
| `data/inshore-rules.json` | Inshore habitat preferences per species (FWC, ASMFC, USFWS, UF/IFAS and angler reports) |
| `data/sat/outlook_latest.json` (built in CI) | Wind and seas after the NWS forecast ends, to 16 days, from NOAA's GFS-Wave model, by `tools/fetch_outlook.py` (Plan > Weather and tides, More days) |
| `data/sat/forecast_latest.json` (built in CI) | NWS marine zone forecasts, zone outlines and active marine alerts for Florida from api.weather.gov, by `tools/fetch_forecast.py` (Plan > Weather and tides) |

Chart tiles come live from NOAA and are cached as you view them.

## Base maps

Pick the base map under the **Maps** button. Everything else (depth lines, reefs, water temp, hot spots, route) draws on top. Tiles are cached as you view them (up to 4,000 chart and 3,000 photo tiles).

| Choice | Source | Freshness | Notes |
|---|---|---|---|
| Chart | NOAA Chart Display Service (WMS) | Updated weekly by NOAA | Default |
| Satellite | [Sentinel-2 cloudless](https://s2maps.eu) by EOX (10 m, newest yearly mosaic the server has; the app tries 2025, then 2024, then 2023) + USGS/USDA NAIP aerial photos (`imagery.nationalmap.gov` USGSNAIPImagery ImageServer, 0.3-0.6 m, newest flight first) from zoom 12 | Yearly / NAIP every ~2-3 years | EOX tiles are CC BY-NC-SA 4.0: free for non-commercial use with the on-map credit. NAIP is public domain. Slider "Chart on top" lays the chart over the photo. |
| Today | NASA GIBS VIIRS true color (NOAA-20, then NOAA-21, then MODIS Terra) | Most recent full day (afternoon pass) | 250 m, clouds included. Public domain. |

No keys, no paid services. MapLibre needs each host to allow cross-origin loading (CORS); the build machine could not reach these hosts, so this was checked on the device, not in CI. If one host fails, the others keep working.

## Rebuild the depth data

The steps, and what the depths were checked against, are in [docs/DEPTHS.md](docs/DEPTHS.md#sources).

## Licenses

MapLibre GL JS (BSD-3-Clause, `vendor/maplibre/LICENSE.txt`). Noto Sans glyphs (SIL OFL 1.1, `vendor/fonts/OFL.txt`). Data are US government or Florida public records, except the Sentinel-2 cloudless base map (EOX IT Services GmbH, CC BY-NC-SA 4.0, contains modified Copernicus Sentinel data).
