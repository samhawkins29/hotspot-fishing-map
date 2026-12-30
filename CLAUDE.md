# CLAUDE.md

For anyone, human or AI, changing this repo. It is short on purpose, so read all of it, then only the pages that fit your change.

**Hotspot Fishing Map**: a fishing map for all of Florida that works with no signal. Plain HTML, CSS and JavaScript with MapLibre GL JS, no
server, hosted on GitHub Pages. Live: https://samhawkins29.github.io/hotspot-fishing-map/

**★ Main point: more fish, less time** (Samuel, 2026-12-24). Put people on fish fast, using real data. Judge every feature and
ranking by it. No fuel math, except the range to plan for on a [long trip](docs/LONG-TRIPS.md).

**For someone brand new to fishing, and for an experienced angler.** Keep the simple view simple; expert detail goes one tap deeper.

**Fishing aid only. Not for navigation.** That line stays where it is shown today ([list](docs/STANDARDS.md#safety-and-legal)). No always-on footer on the map.

## Rules that never bend

Reasons and the full list: [docs/STANDARDS.md](docs/STANDARDS.md).

1. **Free public data only** (NOAA, FWC/FWRI, NPS, FL DEP, county reef programs). Never copy FishTrack, Garmin/ActiveCaptain, Navionics,
   divespots.com, paid spot lists, or any site whose terms forbid it. [DATA-SOURCES](docs/DATA-SOURCES.md)
2. **Never fill in anything without a cited source.** Leave the gap and say it is unknown. Every source is rated A to F and the rating counts
   in the score. [SOURCE-RATINGS](docs/SOURCE-RATINGS.md)
3. **Size, bag and season limits come only from `data/fish-rules.json`** (Florida, NOAA) **and `data/state-rules.json`** (Alabama to Texas), checked daily. Never type one anywhere else. Wherever
   they show, say to confirm with FWC or NOAA. "In season" in the scoring files means *the fish are around*, not that it is legal. [FISH-RULES](docs/FISH-RULES.md)
4. **`data/hotspot-rules.json` is the source of truth for scoring.** Edit it, never regenerate it from old scripts. [SCORING](docs/SCORING.md)
5. **Simple screens.** Good defaults, few knobs, big buttons, new layers off. [UI-CHECK](docs/UI-CHECK.md)
6. **Wahoo trolling line: waypoints in 120-300 ft (prefer 150-250), no leg under 110 ft.** [ROUTE](docs/ROUTE.md)
7. **Built for a Samsung Galaxy Tab S11 in Chrome.** Windows Chrome second. Phones must work too. Check the Sunlight look.
8. **GitHub: the `samhawkins29` account only.** Work on a branch and open a pull request.
9. **Samuel decides what goes live.** Merge only after a typed Ok or a card tap in that pull request's own thread.
10. **Every change gets a [CHANGELOG](CHANGELOG.md) entry** in the same pull request: when, what, why.

## Before you call it done

These come from things that went wrong. The stories are in [docs/LESSONS.md](docs/LESSONS.md).

| If you changed | Do this first |
|---|---|
| **A score, season or depth** | For **every fish it touches**, compare its hot spots with (a) where it lives: fresh, brackish or salt water, depth, area, month, and (b) real catches the score has not seen. An entry a table marks as a guess or an inference is **not proof**. Then **tell Samuel what will change before it ships** |
| **A fact, tip or number on a card** | Open the source and find the sentence. It must name that fish, that place and that month. If you can't open it, don't cite it |
| **How something looks** | Show Samuel **before and after pictures** first. Phone, upright tablet, sideways tablet, and large text |
| **A card or sheet** | The essentials in view, the rest under **See more**. Nothing overlaps, stretches or runs out of its box. Never fold away a warning, a closure or how old the data is. [CARDS](docs/CARDS.md) |
| **A map layer** | Off until wanted, its place in the drawing order, a note on what it is for. [LAYERS](docs/LAYERS.md) |
| **Weather, or a go / no-go call** | Say who issued the forecast and when. Use the **roughest** zone on the whole run, not only the one under the map |
| **Rules or seasons** | Right for the exact spot and the exact date, also with no signal. When unsure, never say "open" |
| **Any number shown in two places** | It must match in both |
| **Anything big, or anything safety-related** | Have someone who didn't build it check it. Give them the question, not your answer |

Say what you did **not** test. Don't write "checked" for something you only read about.

## Before you open a pull request

1. Run the checks for what you changed: [docs/CHECKS.md](docs/CHECKS.md). Always run `node dev/docs-check.mjs`; it is quick.
2. Open the app in headless Chrome at tablet and phone size. No console errors.
3. Update what your change made untrue: the page for that part of the app, and these when they apply:
   - **New file:** one line in [docs/FILES.md](docs/FILES.md). Shell files also go in `SHELL_FILES` (`sw.js`), data files in `CORE_DATA` (`sw.js`)
     or `PACK_STATIC` (`js/offline.js`), or they won't work offline. `VERSION` needs no bump.
   - **New or dropped data source:** `terms.html` section 8 and [DATA-SOURCES](docs/DATA-SOURCES.md).
   - **GPS or personal data:** the privacy section of `terms.html`, the same list in `privacy.html`, and Data safety in [STORE](docs/STORE.md).
   - **Anything about a fish:** put what you learned in its "What we've learned" or Notes section, add a `MANUAL_CHANGES` note in
     `tools/build_species_docs.py` for a change the build can't see, then rebuild: `python3 -I tools/build_species_docs.py` (`--cards` without project files), then
     `python3 -I tools/check_fish_files.py`. [FISH-FILES](docs/FISH-FILES.md)
4. Write the description for an angler: what changes on the boat, why, how it was tested, what wasn't.

## The pages

Read the one for what you are changing.

**Start here**

| Page | What is in it |
|---|---|
| [STANDARDS.md](docs/STANDARDS.md) | Every rule and preference Samuel has set, with the reason |
| [LESSONS.md](docs/LESSONS.md) | What went wrong, the rule it left, and what checks it now |
| [CHECKS.md](docs/CHECKS.md) | Every check: what it proves and when to run it |
| [FILES.md](docs/FILES.md) | What every file and folder is |
| [HISTORY.md](docs/HISTORY.md) | The plan, what is waiting, known gaps |

**Fish and scoring**

| Page | What is in it |
|---|---|
| [SCORING.md](docs/SCORING.md) | How hot spots are scored, how high a score can go, which spot goes first, the rules file, validation and audits |
| [species/INDEX.md](docs/species/INDEX.md) | One file per fish: what we've learned, live values, changes and why, where the data is |
| [FISH-FILES.md](docs/FISH-FILES.md) | The shared sections of every fish file, where each is filled from, how to fill a gap |
| [species/GAPS.md](docs/species/GAPS.md) | Built: what is still missing, fish by fish |
| [FISH-GUIDE.md](docs/FISH-GUIDE.md) | The sourced lines on each fish card, and how seasons were set from real catches |
| [SHARED-HOWTO.md](docs/SHARED-HOWTO.md) | How-to tips shown in other areas: what has to match, what never travels |
| [SOURCE-RATINGS.md](docs/SOURCE-RATINGS.md) | How every source is graded A to F and how the grade counts in the score |
| [FOOD-WEB.md](docs/FOOD-WEB.md) | Survey catches in the reef fish score, the food web (who eats what, where, when), test results and limits |
| [ASSESSMENT-PAPERS.md](docs/ASSESSMENT-PAPERS.md) | What the red snapper assessment papers say next to our settings, the 1963 fishing grounds layer, mapped reef fill in the score |
| [SWORDFISH.md](docs/SWORDFISH.md) | Swordfish scoring: where each number comes from, the test on NOAA longline catches, what is still unknown |
| [TIP-TRUST.md](docs/TIP-TRUST.md) | Forum, club and store tips (`data/community-tips.json`), zero-trust grading of every tip and poster (`data/tip-grades.json`), blocked sites |
| [EXPERT-TIPS.md](docs/EXPERT-TIPS.md) | Captain and expert tips library (`data/expert-tips.json`): schema, credit rules, captain roster by city, ongoing back-check |
| [CATCH-LOG.md](docs/CATCH-LOG.md) | Catch log ("Fish on!"): record format, shared Drive log, merge/check tool, open item on public catches |
| [TRIP-REPORTS.md](docs/TRIP-REPORTS.md) | How was the trip?: what users can choose to share, what we promise them, the report format, the server, how to turn it on |

**Map and data**

| Page | What is in it |
|---|---|
| [DATA-SOURCES.md](docs/DATA-SOURCES.md) | Endpoints, CORS status, the satellite data job, the structure database, what's blocked |
| [FISH-RULES.md](docs/FISH-RULES.md) | Daily FWC/NOAA fishing rules job: what it reads, what it can't, how to fix it |
| [WEST.md](docs/WEST.md) | The Gulf from Alabama to Texas: what is there and what isn't yet, how it stays out of Florida's way, how to add to it |
| [GULF-BAYS.md](docs/GULF-BAYS.md) | Bays from Alabama to Texas: grass, oysters, marsh, docks and drop-offs, the layer and card lines, sources and how old they are, gaps |
| [LAYERS.md](docs/LAYERS.md) | What is drawn on top of what, one full-color picture at a time, how the Layers list is grouped, how to add a layer |
| [SHARP-CHART.md](docs/SHARP-CHART.md) | Our own chart drawn from NOAA's chart data (Maps > Sharp chart): what shows when, safe rounding, weekly update, offline, checks |
| [VIEWS.md](docs/VIEWS.md) | Map views: one-tap setups per kind of fishing, saved views |
| [DEPTHS.md](docs/DEPTHS.md) | Depth data: sources, how it is built, how well it matches divers and charts, the Bottom depth layer |
| [RELIEF.md](docs/RELIEF.md) | Shaded relief layer: which surveys, where there are none, how it is built, offline sizes |
| [BOTTOM-TEMP.md](docs/BOTTOM-TEMP.md) | Bottom temperature layer: source, checks against real casts, why it isn't in the score |
| [CURRENTS.md](docs/CURRENTS.md) | Currents and Sea surface height layers: NOAA RTOFS model, how close it is to radar and satellite readings, sources for the notes |
| [WEATHER-NOW.md](docs/WEATHER-NOW.md) | Live rain radar, lightning and storm warnings: NOAA files read on the tablet, old-picture rules, what they can miss |
| [OFFLINE.md](docs/OFFLINE.md) | What is saved and when, Download this area, weak signal, how to test offline |

**Screens**

| Page | What is in it |
|---|---|
| [UI-CHECK.md](docs/UI-CHECK.md) | Best practices for every screen with sources: button and text size, how much shows at once, keyboard and screen reader, what was measured |
| [CARDS.md](docs/CARDS.md) | Which cards and sheets may be open together (no piling up), what is in view and what goes under "See more", tap card size, water temp legend fold |
| [MENUS.md](docs/MENUS.md) | The left bar and its menus: what goes in Plan, Tools, Me, Layers, Views and Settings, and how to add a row |
| [HELP-NOTES.md](docs/HELP-NOTES.md) | Helpful notes: the Settings switch, the "!" button, how to write a note, what must never be hidden |

**Planning and on the water**

| Page | What is in it |
|---|---|
| [TRIP-PREP.md](docs/TRIP-PREP.md) | Plan my trip: the three steps, tackle knowledge base, rigs, premium rigs, saved trip |
| [DAY-PLAN.md](docs/DAY-PLAN.md) | Day planner (Plan my trip, steps 1 and 2): spots, order, best hours, what to do when it's slow, range check, saved days |
| [BOAT-HELP.md](docs/BOAT-HELP.md) | Boat trouble (Tools): step-by-step fixes, calling for help, boat and engine notes, kit and upkeep, sources and gaps |
| [ROAD-STOPS.md](docs/ROAD-STOPS.md) | Drive to the ramp: gas, last ice, store search, washdown; where the stops come from, licenses, monthly update |
| [BEFORE-YOU-GO.md](docs/BEFORE-YOU-GO.md) | Boat checklist and float plan (Plan > Get ready) |
| [LEAVING.md](docs/LEAVING.md) | Leaving from (top left of the map): one place to pick the ramp, marina or inlet, what follows it, where the marinas come from |
| [LONG-TRIPS.md](docs/LONG-TRIPS.md) | Long trip page (Dry Tortugas, Bahamas): how the fuel figure is worked out, sources, what to re-read and when |
| [ROUTE.md](docs/ROUTE.md) | Trolling breaks and the trolling route ("wahoo line") rules |
| [RAMPS.md](docs/RAMPS.md) | Best ramp for a fish: data, scoring, washdown, barriers, gaps |
| [PIERS.md](docs/PIERS.md) | Fishing piers: the state list, which ones we checked and when, what anglers catch there, how to refresh it |
| [TIDES.md](docs/TIDES.md) | Tides and solunar table: NOAA tide times, how solunar times are worked out, how weak the evidence is |
| [GUIDES.md](docs/GUIDES.md) | Guides (Plan > Guides): one JSON file per how-to guide, block format, live bait guide and its science verdict |
| [ON-THE-WATER.md](docs/ON-THE-WATER.md) | Weather and tides (NWS marine forecast, go / no-go), Go To, man overboard, anchor alarm, My spots, share by link, first-run tips |

**Going public**

| Page | What is in it |
|---|---|
| [STORE.md](docs/STORE.md) | Google Play (Android) and Microsoft Store (Windows) launch: wrappers, store answers, data safety, owner-only steps |
| [README.md](README.md) | User-facing feature list and rebuild commands |
| [terms.html](terms.html) | Terms of Use, disclaimer, privacy notice |
