# Hot spot scoring

Hot spots show **relative habitat suitability**, not guaranteed fish. Every score is explained on its card.

## Where the rules live

- **`data/hotspot-rules.json`** (v1.1, 105 species, 7 regions) is the **source of truth** for offshore,
  nearshore and reef species. Edit it directly or with a reviewed patch script, then run the checks below.
- `data/inshore-rules.json`: inshore habitat preferences (16 species) for the inshore grid.
- `data/cobia-run.json`: cobia beach run band per region and month.
- The research copy in project files (`hotspots/`) and its `build/*.py` scripts are **stale**. Never regenerate over the
  app copy. `tools/science_2026_12/apply.py` already ran and refuses to re-run; `tools/science_2026_12/CHANGES.md`
  explains that round.
- Per-fish detail (values, seasons, changes, evidence files): [species/INDEX.md](species/INDEX.md).
- The schema is described in the project-files `hotspots/hotspot-rules-README.md` and in the `conventions` block of the JSON.

Regions: NE, ECF, SE, KEYS, SW, BIGBEND, PAN (`regions[]`, priority in `region_assignment`; Bahamas banks, Cay Sal and
Georgia water are excluded by `exclude_boxes`). Since Dec 29, 2026 the Southwest reaches 86.6 W and 25.0 N, so the swordfish and tuna water west of
Tampa Bay and Naples gets scores. A box south of 25.7 N and west of 85.0 W stays out: the Cuba and Mexico lines there were not checked ([why](../tools/sw_bigbend_2026_12/README.md)).

**Region fish lists** (`regional_species`, written by `tools/regional_lists_2026_12_21/apply.py`): every fish is
`common`, `occasional` or `rare` in each region, from FWC guides, Biscayne NP creel data, SEFIS/headboat summaries,
IFAS and charter/pier reports (PR #29 research, 2026-12-19; many tiers are judgment calls). Four sub-areas override their
region inside their box: Treasure Coast, Martin/Palm Beach, Broward/Miami-Dade, and Pasco to Cedar Key (snook).
A `rare` fish is left out of that area's fish list and gets no hot spots there (offshore engine `localSeason` and the
inshore grid). A fish switched on stays in the list so it can be switched off. A fish with no tier counts as
occasional (shown). To change a tier, edit `regional_tiers.json` in that folder and re-run the script (`--check` tells
you if the rules file is out of date).

## Offshore, nearshore and reef species

Engine: `js/hotspot-engine.js` (pure functions, used by Node checks too), run in `js/hotspot-worker.js` on a ~0.6 nm grid.
Display: `js/hotspots.js` (heat map), `js/topspots.js` (Top spots card).

```
score = 100 × seasonWeight × gates × weighted geometric mean of terms × extras (capped to ×0.7–×1.3)
seasonWeight = 0.7 + 0.3 × (season − 0.4) / 0.6       for season ≥ 0.4; season < 0.4 is a gate (not shown)
slow month (season < 0.6): score capped at 74, just under "very good"
```

Reef fish near a government survey: the weighted mean (habitat) is then mixed with what crews caught there,
`habitat^(1-c) × catches^c`, `c` up to 0.75 with many visits. Only fish and areas where it helped on held-back years.
Method, results, limits: [FOOD-WEB.md](FOOD-WEB.md).

- **Gates**: season under 0.4 (the fish is not around), depth (`depth_ft.min`/`max`; `gate_max: false` makes deep
  water taper instead of cut off), cold-kill (`sst_c.lethal_min`), the cold-snap shallow-flat zero (`js/modifiers.js`,
  lasting cold-stress water on a flat at or under `cold_refuge_depth_ft`), prohibited species, federal closed areas
  (`data/closed-areas.json` via `js/closed-areas.js`: North Florida MPA, Oculina Bank closed area, St. Lucie Hump,
  East Hump, Warsaw Hole close snapper-grouper fish; Madison-Swanson and Steamboat Lumps close every fish but HMS
  all year (the old May-Oct trolling window ended Aug 20, 2021, 86 FR 38418), The Edges Jan-Apr; two FWC seasonal
  closures close every fish: Western Dry Rocks Apr-Jul and the Biscayne NP bonefish area Mar-May; 35 Florida Keys
  sanctuary no-take zones (SPAs, Western Sambo and Tortugas ecological reserves, conservation, restoration and special
  use areas) close every fish all year; checked by `node dev/closed-areas-check.mjs`; waters nobody may enter in the rest of Florida, by `node dev/no-entry-check.mjs`). Reefs and wrecks inside an area
  that closes a fish that month are not structure candidates for it, so they never lift nearby water or get a ring.
  Offshore fish with min depth ≥ 60 ft need the shallowest depth within ~0.5 nm to be at least min + 10 ft (wahoo
  never scores shallower than 110 ft). Sailfish in the Keys and southeast need it only at the spot itself (`near_shallow_ok`, Dec 2026):
  the steep reef edge was blank, and 45% of tagged Keys sailfish were there ([catch tests](../tools/catch_tests_2026_12/README.md)); reef fish that live on walls (`slope.target` set or `ledge` preferred) need
  only 0.85 × min, so the wall itself isn't cut off.
- **Source ratings**: each term's weight is then multiplied by 0.5 to 1 by how good its source is
  ([SOURCE-RATINGS.md](SOURCE-RATINGS.md)).
- **Terms** (weights in `species[].weights`, terms with weight 0 or missing data are dropped):
  - SST: trapezoid on `sst_f` (min, opt_min, opt_max, max).
  - Cloud gaps: when an SST or chlorophyll image is loaded but this cell has no reading, the term is not dropped
    (that let a full gap beat measured, merely-fair water). SST uses the newest older daily blend that saw the cell
    (`sstHist`), else a neutral 0.6; chlorophyll uses a neutral 0.7 (chl gaps cover over half the water on most days, so a lower value would dim good water everywhere; 0.7 still keeps a gap from beating measured fair water). Confidence still drops one level. The same
    values count with no image at all (offline, first run), and the score can't pass 74 ([below](#how-high-a-score-can-go)).
  - Front: temperature break strength, warm/cold side; `front.floor` keeps a measured "no front" above a cloud gap.
  - Chlorophyll: preferred mg/m³ band plus color-edge bonus; coastal mask where satellite chl is unreliable.
  - Temperature: `offshore_sst_f_by_region` replaces the fish's own band in one area (yellowfin, Panhandle; tripletail, Southwest). The inshore map has its own field, `sst_f_by_region`.
  - Rigs: `rig_bonus` lifts a fish up to 10% beside a deep platform (`oil_platform` in the structure file), only in the areas it names. Counts inside the 30% cap on extras.
  - Areas: `more_boxes` adds water to an area beyond its main `bbox` (the deep rigs west of Pensacola count as Panhandle). [Why](../tools/panhandle_2026_12/README.md)
  - Depth: core band `opt_min`–`opt_max`, `depth_ft_by_region`, `seasonal_depth` (with region limits).
  - Slope: steep bottom (80 ft/nm Atlantic/Keys, 40 ft/nm Gulf) and the shelf break, from the depth grid.
  - Structure: distance to reefs, wrecks, ledges, by `structure_type`, with `relief_pref` and `type_multiplier`
    (tall wrecks for amberjack, natural bottom for red grouper and hogfish), small cluster bonus (0.03 each, max 0.09)
    that counts only reefs at least `density_bonus.min_separation_nm` (0.1 nm) apart, so a reef logged twice counts
    once. `type_quality` and `position_error_nm` are looked up by the original type first (e.g. `charted_hard_bottom`),
    then by its alias. A wreck whose depth is a NOAA chart sounding uses `depth_est_ft` (the bottom), not the sounding
    (the top of the wreck), for the depth filter.
- **Season** (biology, not law): under 0.4 the fish is gated out. From 0.4 up it is a weight (0.7 at 0.4, 1.0 at
  1.0), so habitat ranks the spots and a slow month still shows its best water, but a slow-month fish (season under 0.6)
  tops out at 74, never the "very good" color: before this (Dec 21 back-check) slow fish such as December sailfish off NE
  Florida lit up 30,000+ cells at 78. Some 0.4–0.6 season values may still mean "rare here" and need a back-check. Badges on the tap card, on Top spots
  (each spot's fish) and on the inshore card: **Hot month** at 0.75+, **Slow month** from 0.4 to under 0.6. Fish list
  dots: Hot 0.75+, Fair 0.6+, Slow 0.4+, Not around under 0.4. `hotspots.suggestedSpecies` (catch log suggestions)
  lists fish at 0.4+ (every fish that can show on the map there).
- **Extras cap**: written modifiers (red tide ×0.2, tarpon arrival ×0.3, upwelling ×0.6, mullet run ×1.15) times the
  ledge-break bonus are clamped to ×0.7–×1.3 together (`capExtras` in `js/modifiers.js`), offshore and inshore. Their card
  notes still explain why. The cold-snap flat zero is a gate, not an extra.
- **Inshore season** (`js/inshore.js`): season 0.4+ uses the same weight; 0 < season < 0.4 keeps the old raw multiplier so
  out-of-season water still reads as faint blue.
- Reef fish score on the grid like every fish (the structure term is part of each cell's score). Rings are display only:
  a reef or wreck gets a heat-colored ring (60+) only when it is a structure candidate for the fish that scores best on its
  cell (never a no-take reef, never a type the fish doesn't use).
- Display classes: 40 fair, 60 good, 75 very good, 90 prime. Top spots lists local peaks in view, at least 3 nm apart, with a cutoff that
  follows the best water in view (40–55). Spots that tie on the shown score are ordered by the worker's `fine` value: the
  unrounded score with the structure term uncapped, plus a tie-break under 1 point (relief past full credit on a log scale,
  depth near the middle of the core band, nearness to steep bottom, distinct reefs within 0.25 nm). The shown score stays
  under 96. When the best fish at a listed spot scores on structure, the pin moves onto that reef or wreck (within ~0.6 nm).

## How high a score can go

`js/score-scale.js`, used offshore and inshore (Samuel, Dec 24, 2026: "you shouldn't be able to get that unless it's actually in the hot
spot", and no 100s). The factors say how well the water suits the fish. On top of that, limits say how high the score may go. **The lowest
limit wins**, so one weak point can't be averaged away and a boost can't lift a spot past it. The season weight and any penalty come off after the limit.

| Limit | Highest score |
|---|---|
| Anything | 95. Even the best reefs come up empty on many trips |
| Weakest main factor (15% or more of the fish's weights), at the spot itself: a cluster of reefs nearby doesn't count | 90 needs 0.9, 74 at 0.5, 59 at 0.2 |
| A main factor nobody could read (clouds, no image, inshore no chart depth) | 74 |
| A main factor from an older day (image over 3 days old, or cloud gap filled from before), or water color close to the coast | 89 |
| A smaller factor (10 to 15%) under 0.7 or unread | 89 |
| Nothing but depth and temperature to go by (swordfish, some sharks): fits wide water, points to no spot | 89 |
| Share of the score with good cited sources ([SOURCE-RATINGS.md](SOURCE-RATINGS.md)) | 95 at all, 90 at three quarters, 85 at half, 74 at none |
| Reef fish, no survey catches there or too few visits | 84 |
| Reef fish with survey catches, next to the area's best tenth of reefs | 95 at the same rate, 90 at nine tenths, 79 at half, 59 at none |

Where crews really caught the fish, a weak guess from the map about the bottom counts for less, by the same share as in the score.
Water nobody read counts as poor to middling (temperature 0.6, color 0.7, no break), also when no image is loaded at all.

**The bands (fair 40, good 60, very good 75, prime 90) and every limit above are judgment calls.** No paper gives them. They were checked on
catches the scores had not seen: 57 reef fish and areas, survey catches before 2021 in the score, crew visits from 2021 on
(`node dev/score-scale-check.mjs`; "the usual" = that fish in that area):

| Band | Before: caught | Now: caught |
|---|---|---|
| 60-74 good | x0.82 the usual | x0.89 |
| 75-89 very good | x1.08 | x1.26 |
| 90 and up | x1.63 (30% of visits) | x1.81 (53% of visits) |

**What this does not do:** it does not rank spots better. Rank match was 0.663 before and is 0.660 now. The number is more honest, the order is about
the same. Eight in ten of the 90+ test visits are divers' counts in the Keys and southeast. **Not tested here:** trolled fish and
sharks. Inshore fish got their own test later (Inshore catches, below). Kingfish, sailfish and marlin were tested later on tagged fish ([catch tests](../tools/catch_tests_2026_12/README.md)); wahoo, mahi and tuna still can't be. About 25 fish, such as yellowfin, white marlin and scamp, can't reach "very good" in their best month
until better sources or catches back their values.

## Which spot goes first

`js/close-calls.js`, used by Top spots, Fish to target now, Best ramp and the day plan. **The better score goes first, however long the run. Scores
within 3 points are about equal, so there the shorter run goes first**, and the list says "about equal to the best". Distance never changes a
score. Each spot, fish and ramp says why it goes ahead of the next one (`whyFirst`), and "about even" when there is no real reason. Trip range limits
(the farthest run for each kind of fish, your boat's range) still decide what is in reach, and the fish picked for a day must leave as much
fishing as running ([DAY-PLAN.md](DAY-PLAN.md)). `CLOSE` = 0 would always put the best score first.

**Just past the screen.** Top spots ranks only the water in its view. When water up to 20 nm past the edge scores more than 3 points higher than anything in
view, and a boat can get there, the card says how good it is, how far and which way, with **Show me** (`betterPast` in `js/topspots.js`). It never looks
farther, and not at all when the view is more than 4 degrees tall. The 20 nm is Samuel's range (10 to 20 nm), not a measured number.

**When is a longer run worth it?** SERFS traps, six reef fish, eight ports. Every spot scoring 75 or more against every lower-scored spot at least 10 nm closer,
with survey catches from before the test years in the score. 95% ranges are from resampling six-mile squares:

| The farther spot scores | 2021-22: farther caught | nearer | Difference | 2018-20: difference |
|---|---|---|---|---|
| 1 to 3 more | 35% | 30% | +5 points (-1 to +12) | -1 (-12 to +8) |
| 4 to 6 more | 34% | 26% | +9 (3 to 14) | +8 (0 to +18) |
| 7 to 10 more | 34% | 20% | +14 (8 to 20) | +12 (-1 to +24) |
| 11 to 20 more | 32% | 18% | +14 (7 to 22) | +14 (4 to 24) |

So 1 to 3 points could be nothing, and 7 or more is worth a run. The 3 is a judgment call. **A list test leans the other way:** on the best 10 sites of 2021-22, always taking the best score
caught 37% at 33 nm, this rule 31% at 30 nm; in 2018-20 it was 36% against 35%. Ten picks are few. A charge per mile (30%) and the nearest spot (21%) did worse.
Check: `node dev/close-calls-check.mjs`.

Example: red snapper from Mayport in December goes to a reef 54 nm out scoring 91, not to the close reefs at 84. Survey traps caught them there on 16 of 26 sets, and on 8 of 31
within 3 nm of the closest one. In the newest years alone it is 6 of 12 against 7 of 18, too few to be sure. From St. Augustine the same reef is a 28 nm run.

**Limits:** traps, not hooks; not tested on trolled fish, inshore fish (they have their own test, Inshore catches) or in the Gulf. Many reefs share a score.

- **Top spots:** the run is by water from your GPS, else from the inlet picked in "Leaving from" (Fish to target now or Best ramp), else from the inlet nearest the middle of the map.
- **A slow day says so:** when the best in view is under 75, the list says nothing is very good; under 60, that it is only fair water.

## Fish to target now

Plan > **Fish to target now** (`js/fishrank.js`, `js/fishrank-engine.js`, `rank()` in `js/hotspot-worker.js`) orders every
fish in reach of one inlet for today. It adds no new science: it uses the same cell scores, season gate, caps and closed
areas as the map.

- **Best trip per fish:** the shortest run to a spot about equal to the best in reach ([Which spot goes first](#which-spot-goes-first)). The longest run
  comes from Best ramp ([RAMPS.md](RAMPS.md)).
- **Order of the fish:** by score, about equal scores by the shorter run. Among fish within 3 points, those with angler numbers trade places, the
  one caught most often first (`orderFish`). Never across groups: sorting everything by catch rate buried tarpon at Boca Grande in May
  under easy fish.
- **Angler numbers** (`data/angler-odds.json`): on what share of boat trips after that fish did someone on the boat catch one, kept or
  let go. From NOAA's dockside interviews (MRIP) 2015 to 2025, by region and three-month window, 30 boats or more each
  (`tools/angler_odds_2026_12/build.py`). Counted per boat party, not per interview: NOAA books a group's kept fish on one member, so
  counting interviews made Panhandle red snapper in July 57% instead of 70%. They cover a whole region, not the spot; they are shares of
  the interviews, not NOAA's weighted estimates; and people who go for a hard fish are often better at it. Few swordfish or tilefish
  trips are met at the dock, so those often show no number. How steady they are: the 2015-2019 order of fish matches 2020-2025 well (rank
  match 0.82), with a typical change of 6 points.
- **Run** is measured by water over the depth grid from the inlet (or its `exit`), so it never crosses land.
- **Inlet:** the one nearest the middle of the map, or the one picked (saved on the device). Month is always today's.
- **Closed to keeping today** goes in its own fold. It is judged for the water the fish's best spot is in (`watersOf`, then
  `keepAt` in `js/fishrules.js`): state waters end 3 nm out on the Atlantic and 9 nm on the Gulf side. Clearly inside, the
  state season counts; anywhere else a state or a federal closure closes it. Gulf-side federal water off the Keys goes by
  Gulf rules. Red drum may never be kept from federal waters, so only state-water spots count for it. When NOAA gives special terms instead of dates (Atlantic red snapper in 2026: declared trips only), the fish
  stays in the list with a "special rules" warning. Rules more than 3 days old: the sheet says closed fish may be listed.
- **Sharks, bait and small fish** go in a fold too. The list (`SIDE_FISH` in `js/fishrank-engine.js`) is a judgment call.
- **Limits:** scores say how well the water suits each fish. They are not catch rates, so a fish with no angler number is still a
  rough guess next to another fish. Wind and seas are not in it. With no satellite data, offshore fish can come out of order (sailfish lean on
  temperature breaks), and the sheet says so.
- Check: `node dev/fishrank-check.mjs [--sat DIR] [--show mayport --month 12]`.

## Focus on: what else one trip can bring

Samuel (Dec 29, 2026, voice): "We should suggest that to people so they know. Like, hey, I should focus on [this], because I have a chance of catching the
blackfin and the wahoo." The card is one line naming the other fish until you open it. It sits on top of **Fish to target now** (the first of the five best that is open to keep and has one) and in step 1 of **Plan my trip** (the
first of your fish that has one, on the trip's date). Code: `js/alsocaught.js`. It changes no score and no order.

- **The odds are counted, not worked out** (`data/also-caught.json`, `tools/also_caught_2026_12/build.py`): of the boats that said they were after this fish in
  this part of Florida, the share that also caught the other one, kept or let go. Same NOAA dock interviews (MRIP, 2015 to 2025) and same rules as the angler
  numbers above. A month is pooled with its neighbors; under 30 boats the whole year is used and the card says so; under 30 a year there is no card.
- **Named:** at least 5% of those boats and at least 3, scoring in reach on that date, in season there (0.4 or more), and a fish people go for (100 boats or more in Florida said they were
  after it, and 1 or more for every 20 that caught it, which leaves out bait, catfish, bonito and jacks). These cut-offs are our choice. A captain or club
  tip graded A or B that names both fish for that area and month also puts a fish on the card, as "Captains name it", with the count beside it under See more.
- **The same way / a stop:** trolled fish on a trolling trip come first; reef fish are under "If you also stop and drop a bait".
- **Don't count on:** trolled fish that are around but that fewer than 1 in 20 of these boats had. Off Destin that is blackfin on a wahoo trip.
- **Closed fish** and fish with special terms are never suggested. They are named under See more, as ones you may hook.
- **How:** a cited line for that area (`data/two-fish.json`, hand-kept, then `python3 -I tools/build_two_fish.py`), else a graded captain tip that names both fish. None: it says no source was found.
- **How steady:** of 464 pairs named from 2015-2019 at 5% or more, 83% were still 5% or more in 2020-2025. Typical change 4 points; rank match 0.77.
- **Limits:** whole regions, not spots. It can't say if both fish came from the same water or the same lines. For wahoo everywhere but Southeast Florida and the Keys in winter, the
  count is for the whole year. **Unknown:** whether blackfin eat at high speed (12 to 18 knots). No source found says so either way; one Southeast crew says 18 knots catches almost nothing but wahoo.
- Check: `node dev/alsocaught-check.mjs [--show destin --month 12 --fish wahoo]`.

## Inshore species

**One spot, one score.** For the 16 fish in `data/inshore-rules.json`, bays, rivers and beach water are scored by the inshore rules
only. `js/inshore-model.js` holds that scoring, and both the inshore card (`js/inshore.js`) and the hot spot worker
(map color, rings, Top spots, Fish to target now, day plan, Best ramp, catch log) use it. A half-mile cell whose middle is in inshore water takes
the best ~200 m cell inside it, and the pin goes there. Offshore, the pin goes on the reef or wreck behind the score only when that
reef is open to the fish and its own card is no more than 3 points worse (`onReef` in the worker); the list shows the reef's number.
Until Dec 24, 2026 the worker scored that water a second time from depth, temperature and distance to a reef alone, so it missed how far up a river a spot
is and what habitat is mapped there. George Holt Reef, 16 nm from the Mayport inlet, came out 91 for sheepshead in the list and 49 on its card. With December
water the two were 10 or more points apart on 77-97% of inshore cells, depending on the fish. The inshore score was kept because it uses more of
what the sources say. If the inshore files can't be read, the half-mile grid scores that water
on both. Check: `node dev/one-score-check.mjs`.

`js/inshore-model.js` scores ~200 m cells (`data/inshore/` tiles, about 805,000 cells) on mapped habitat (seagrass, oysters,
mangrove and marsh edges, inlets, docks, bridges, jetties, seawalls, nearshore reefs, drop-offs), chart depth at low tide
shifted by season, region season and nearest satellite SST (a cold snap switches to the winter pattern).

Regional inshore keys (`data/inshore-rules.json`, added 2026-12-19 for NE Florida): `season_by_region` (inshore-only season,
e.g. flounder mostly offshore in Jan-Feb while the offshore layer still shows them), `sst_f_by_region` (inshore comfort band in °F),
`why_by_region` (card text per habitat; Northeast and, since Dec 29, Panhandle, Southwest and Big Bend, from named captains), seasonal `inlet_pull` {near_m, far_m, floor, why} (habitat x1 near an inlet, fading to
`floor` far up the river) and `replace_why` (drop the statewide wording that month). `restricted_areas` (GeoJSON, e.g. Naval Station
Mayport, 33 CFR 334.500/505, and Coast Guard Station Destin, 334.746) are never scored. Tile patches that fix chart coding (Mayport, Fernandina, Destin and Panama City jetties coded as piers)
live in `tools/inshore_patches/` and are applied on a full rebuild too. Check NE output with `node dev/jax-inshore.mjs --month 12 --sst 58`.

### Inshore catches

Tested Dec 28, 2026 on 13,950 FWC survey nets from 2015 to 2023. Habitat and depth alone picked water inside a bay no better than a coin flip. Where FWC nets caught a fish
in earlier years does find it again, so `data/inshore-survey.json` now takes up to half of the habitat share for ten fish: seatrout, red drum, black drum, snook, southern and
gulf flounder, permit, pompano, mangrove snapper and ladyfish. The best-scored fifth of a bay caught 1.2 to 1.9 times the usual, against about 1.0 to 1.3 before.

- **Not used** within 200 m of a bridge or past 12 ft: nets hardly work there, and photographed catches by bridges fit habitat better.
- **No nets nearby, or a fish not on the map:** 84 at best, as for a reef nobody surveyed. Squeezed from 74 up, so the order stays.
- **Limits:** nets, not hooks, in about 10 ft or less; one map for all months. Sheepshead, tarpon, tripletail, bonefish, jack crevalle and weakfish still rest on habitat alone.

Method, what was left out and why: [tools/inshore_catch_2026_12](../tools/inshore_catch_2026_12/README.md). Check: `node dev/inshore-catch-check.mjs`.

## Off Mississippi, Louisiana and Texas

Only red snapper has a score there, with its own months and depths, on a grid of their own: [WEST](WEST.md#scores).

## Fresh and salt water

The half-mile grid used to score sea fish on depth and temperature alone, so cobia, Spanish mackerel, bluefish and sharks came
out as hot spots at Palatka, about 60 miles up the St. Johns. Now `tooFresh` in `js/hotspot-engine.js` gives a fish no
score where the water is too fresh for it, or where nobody catches it, in both the grid and the inshore score. It never changes a score anywhere else.

- **Where:** NOAA's salinity zones for each bay and river: fresh (under 0.5 ppt), mixed (0.5 to 25) and salty (over 25), yearly average.
  Water up-river of a zone that NOAA didn't outline takes the zone below it. The Atlantic side's creeks,
  lagoons and Intracoastal that NOAA didn't outline either count as salty bays, one per area: St. Marys to Flagler; the Halifax River and
  Tomoka Basin; the Loxahatchee, Lake Worth Lagoon and the Intracoastal down to Miami. Other water with no zone nearby has no limit.
- **Which fish:** NOAA's estuary fish tables (ELMR) say, bay by bay, whether adults or young are found in each zone. Only "not
  present" rules a fish out; "rare" still scores. If a bay has no table for a fish, any Florida bay with that kind of water counts.
- **What anglers caught comes first where NOAA only guessed.** Some table entries are marked "reasonable inference", and many fish
  have none. There, mixed water goes by NOAA's dockside interviews (MRIP, 2015 to 2025, 5,000 or more bay and river trips per area):
  a fish caught on fewer than 1 trip in 1,000 isn't scored. The 1 in 1,000 is our cut-off, not a NOAA number.
- **Salty bay water** rules a fish out only if fewer than 1 in 3,000 of those trips caught it (our cut-off too). That takes cobia out of the whole St. Johns and the creeks:
  0 of 14,570 trips in northeast Florida. Kingfish (3) and little tunny (1) go there too. Cobia are also out of the Halifax River
  (2 of 20,689 trips in east central Florida) and the lagoons from Jupiter to Miami (1 of 8,887). Open Gulf shores (Big Bend, Ten Thousand Islands) are left alone.
- **Sharks with no NOAA table, and lionfish:** none in fresh water, and none in mixed water unless the rules list them as inshore fish. Interviewers
  often write "shark" without the kind, and lionfish are speared, so the interviews can't decide. That is our cautious reading, not a NOAA finding.
- **Limits:** interviews are by area, not by bay, and few anglers target some of these fish inside. The tables are from the 1990s and the zones are yearly averages. In a dry spell salty water, and the fish, reach farther up.

Built by `tools/salinity_2026_12/build.py` into `data/salinity-zones.json`. Check: `node dev/fresh-water-check.mjs --table`.

## Bay and beach fish far offshore

Each fish in the rules has words for where it lives (`zones`: inshore, nearshore, offshore), but the score never used them. It
went by depth and temperature, so bay fish such as croaker, black drum and silver perch came out as hot spots 20 to 60 miles off southwest
Florida. Now `wrongWater` in `js/hotspot-engine.js` gives such a fish no score past state waters in areas where boats out there
don't catch it. Like fresh water, it is decided before anything is added up, so no bonus can bring it back. It never changes a score anywhere else.

- **Where:** past NOAA's state waters line: 9 nm on the Gulf side, 3 nm on the Atlantic. Around the Keys we use 9 nm on both sides,
  because interviewers there ask about "10 miles".
- **Which fish:** only fish the rules call inshore or nearshore, never offshore ones. Out of an area when all of these hold: fewer than 1 in
  1,000 boats that fished out there caught one, in 2015-2020 and again in 2021-2025; fewer than 2 in 1,000 in its best three months; under 5% of its
  best rate anywhere in Florida; and NOAA's trawl nets there caught it in fewer than 1 haul in 100 (where there are 100 hauls). Fish written
  down only by family ("drum family") count as the fish. All these cut-offs are ours, not NOAA's.
- **Southern flounder off southwest Florida** goes by a published range (GSMFC No. 83: absent south of Tampa Bay except the Caloosahatchee estuary) and 1
  caught on 12,206 trips. Unnamed flounder are too common to use the rule.
- **Left alone on purpose:** tarpon (few boats try far out, those that do catch them about as often as close in, and FWC says adults spawn
  offshore), goliath grouper and mullet. Sailfish, wahoo, hogfish and a few others are also rarely caught in some areas, but few boats go for them there, or they are speared.
- **Limits:** "boats don't catch it" is not "it isn't there": most of these boats were after snapper and grouper. Croaker, spot, drum and
  flounder go offshore to spawn in fall and winter, and the Gulf trawl hauls are from summer. The area is where the boat landed. Water inside the state line isn't judged, because the
  cleaned interviews leave out people fishing the ocean from shore. State waters are a legal line; fish don't stop at it.

Built by `tools/fish_waters_2026_12/` into `data/fish-waters.json`. Check: `node dev/fish-waters-check.mjs --table`. It goes through every fish, and
fails if one is a hot spot far offshore where boats and nets don't catch it and nobody has written down why it stays.

## Wrong water for this fish

Samuel (Dec 25, 2026, voice): a wahoo search inside the ledge should say so, and a plan too short for the fish should say that. `js/fish-water.js` turns facts into one line, or nothing. It never
changes a score. Used by Plan my trip ([DAY-PLAN](DAY-PLAN.md)) and by Top spots, when one fish is picked: the line comes first, better water just past the screen follows in
the same line, and the reason is under See more. With nothing listed, Top spots looks at 36 points across the view. It never points to more of the same wrong water.

1. **Boats on this side hardly catch it.** NOAA dock interviews 2015-2025, inside against past the state waters line (3 nm Atlantic, 9 nm Gulf and Keys). At least 300 boats on each side, 15 with
   the fish, 5 times the rate, 2.5 times in both halves of the years. Silent in months when the poor side does at least 0.4 times as well (a single month needs 30 boats on each side), and where boats that **went for** the fish do 0.6 times as well there: gag inside
   9 miles off the Big Bend looked poor only because trout boats fish there. Few boats go for bay fish far out, so for those
   all of Florida counts together and 5 boats are enough: that takes out red drum, black drum, snook, seatrout, sheepshead and bluefish. Also silent when the depth points the other way.
2. **Lines written by hand**, each with its tips or data: wahoo and the ledge off northeast Florida, cobia past 600 ft.
3. **Far outside its usual depths:** less than half, or more than twice, when the depth has a source graded about B or better. Not for fish that also live in bays, or sharks.

- **People off one boat** are interviewed one after the other. We count interviews in a row with the same dock, day, water and hours as one boat, so the counts are "about".
- **All of what is on screen must be wrong**, and no spot in it may score 75 or more, so the screen never says two things. `--clash` lists fish that do score that high where boats rarely catch them:
  catfish and jack crevalle past state waters are now held down (next section).
- **Winter wahoo inside the ledge is not called wrong:** three captains put it at 100 to 130 ft, against one club newsletter for 200 to 500 ft.
- **No message for 37 fish** (red drum, seatrout, Spanish mackerel, gray snapper, permit, croaker and most sharks among them): too little known, or no clear side.
- **Limits:** the interviews know two sides of a line, not a depth or a reef. The cut-offs are ours. Few winter boats stay close to shore off northeast Florida.

Build: `python3 -I tools/fish_waters_2026_12/best_water.py FOLDER`. Check: `node dev/fish-water-check.mjs`.

## Fish boats catch closer in

Hardhead catfish, jack crevalle, pompano, gafftopsail catfish and ladyfish scored 60 to 85 past state waters, where boats rarely catch them. Now such a fish is **fair at best (59)** there (`rareOut` in
`js/hotspot-engine.js`, a limit like the others in `js/score-scale.js`). No other water changes, and the card gives the counts. Weakfish, southern kingfish, gulf kingfish, sand seatrout and bonefish fall under the
same rule but hardly scored there anyway.

- **Which fish and areas:** those marked `fair` in `data/fish-best-water.json`: the rule of the section above, with the closer side better. Same silent months.
- **Areas beside them (`also`):** when two or more areas pass, an area where the fish is caught at least 2.5 times as often closer in, and 1.5 times in both halves of the years, is held too. No "wrong water" line there.
- **Left alone: red drum, black drum, snook, seatrout, sheepshead and bluefish.** The few boats that went for them far out did about as well as those close in (red drum 25 of 51 boats against 2,138 of 3,975, sheepshead
  46 of 67 against 189 of 285, bluefish only 3 of 5 against 12 of 27). So the low counts say where people fish, not where the fish are. Tarpon is left alone for the same reason.
- **Nets:** a fish in 5 of 100 NOAA trawl hauls past the line lives there, so it is left alone (Gulf flounder off the Panhandle). Off northeast Florida every haul was in under 40 ft, so weakfish, southern kingfish
  and hardhead catfish are left alone in under 40 ft there and held past it. East-central Florida has no hauls, so it follows the northeast.
- **Tested on years it hadn't seen:** picked on 2015-2020, 26 of 28 fish and areas were still at least 2.5 times better closer in during 2021-2025; the other way round 29 of 30. None turned around.
- **Limits:** "boats rarely catch it" is not "it isn't there". Hardly any boats go for catfish or jack crevalle far out (4 for jacks, none caught one; none for catfish), so those can't be tested the way red drum was.
  The state line is a legal line, so the score steps down there, and a thin month in one area (jack crevalle off the Panhandle in June and July) leaves a step beside its neighbor. 59 is our choice.

Check: `node dev/fish-water-check.mjs --held` lists before and after.

## Every card explains itself

Why here, what's holding it back (weighted by importance), forage, technique for the region and month, release tip, rules
reminder (links only), confidence. Text is plain angler language.

## Before a scoring change ships

A score, season, depth or habitat change is not done until all four are true ([why](LESSONS.md#fish-and-scores)):

1. **Where it lives.** For every fish the change touches, compare its hot spots with fresh, brackish or salt water, depth, area and month, from a cited source. Look at the edges:
   up the rivers, inside the lagoons, off the shelf, the slow months.
2. **Real catches.** Compare with catches the score has not seen ([checks](CHECKS.md#scores-against-real-catches)). No records for that fish? Say so.
3. **A guess isn't proof.** Many tables mark their own entries as inferred or estimated. Those can't be the only reason for a value.
4. **Samuel hears it first:** which fish, which water, up or down, and what stays unproven.

## Evidence standard

- Every new number has a source in `sources[]`, with its [grade](SOURCE-RATINGS.md). Older estimates are marked in `season_basis`, `*_confidence` or `caveats` and count at half
  weight. No new estimates.
- Confidence: high = several agreeing agency or peer-reviewed sources; medium = one good source; low = estimate or weak source.
- Captain and forum advice is checked against sources before it changes the model.

## Validation done so far

| Date | Check | Where the evidence is (project files) |
|---|---|---|
| 2026-12-18 | Species audit: all species, every region and month in season, ideal and real satellite data (PR #14) | `hotspots/audit-2026-12-18/` |
| 2026-12-18 | December realism check vs charter reports, FWC, MRIP, tagging (PR #15) | `hotspots/realism-2026-12-18/` |
| 2026-12-18 | Science round: depth, weights, structure per species with independent back-check (PR #18) | `hotspots/science/` |
| 2026-12-23 | Survey catches added to the reef fish score; food web; do reef fish follow food? | [FOOD-WEB.md](FOOD-WEB.md) |
| 2026-12-24 | Season values against NOAA dockside interviews 2015-2025; 89 fish and areas corrected, tested on later years | [FISH-GUIDE.md](FISH-GUIDE.md#seasons-from-the-angler-survey) |
| 2026-12-25 | Best months of seven fish, one area each, where captains beat the app; set from 2005-2025 interviews, tested on the other half of the years | [captain tests](../tools/captain_tests_2026_12/README.md#the-months-changed-samuels-pick-2026-12-25) |
| 2026-12-25 | Stricter score scale: what each band caught on visits it never saw, re-tested by a second checker | [How high a score can go](#how-high-a-score-can-go) |
| 2026-12-22 | Reef fish spots against real survey catches, NE and east-central Florida, the Keys, and coarsely the Gulf. First test against catch data | [tools/reef_survey_2026_12/README.md](../tools/reef_survey_2026_12/README.md) in this repo |

## Checks to run

```
node dev/hotspot-checks.mjs                                  # engine numbers vs README sanity values
node dev/one-score-check.mjs                                 # list, plan and card give a spot the same number (40 s)
node dev/fresh-water-check.mjs                               # sea fish not scored in fresh water, nothing else changed (100 s)
node dev/fish-waters-check.mjs                              # no bay or beach fish far offshore where boats do not catch it, nothing else changed (60 s)
node dev/engine-check.mjs                                    # season gate/badges, cap, rings, tie-break, clouds (real worker)
node dev/modifiers-check.mjs                                 # written modifiers and the x0.7-x1.3 cap
node dev/survey-history-check.mjs                            # survey catches in the score vs later years (6 s)
node dev/reef-survey-check.mjs                               # reef spots vs held-back survey catches (4 s)
node dev/close-calls-check.mjs                               # how big a score gap means more fish, on held-back trap sets
node dev/score-scale-check.mjs                               # top limit, how rare the 90s are, does each band catch more
node dev/west-scores-check.mjs                               # scores off Mississippi to Texas, and Florida's left alone (2 s)
node dev/closed-areas-check.mjs                              # federal closed areas and Keys no-take zones
node dev/species-audit.mjs --month 1,2,3,4,5,6,7,8,9,10,11,12 --mode ideal
node dev/species-audit.mjs --month 12 --mode real --sat DIR  # with downloaded data/sat
```

A rule change passes when every species still shows heat-map water and Top spots wherever it is in season, and the result
looks right to an angler (offshore pelagics on breaks and the shelf edge, reef fish on structure, inshore fish inshore).

## Open questions

- Closed-season badge for Gulf red snapper, gag, amberjack and triggerfish (biology says present, harvest closed).
- Slow months now show (season weight, 2026-12-21). Season values of 0.4-0.6 that really mean "rare here" (e.g. Atlantic
  red grouper, Gulf-side mutton snapper) should be lowered under 0.4 after a back-check, or they light up wide areas.
- Mahi December weight; NE wahoo summer weight; offshore weighting is still under review.
- The Jacksonville Ledge is not in structure scoring: no free map of NE Florida's natural ledges was found. (Mapped reef and hard bottom areas are in since 2026-12-23: [ASSESSMENT-PAPERS.md](ASSESSMENT-PAPERS.md).)
- Natural bottom off Panama City: no free map found, and scores there are a coin flip against headboat stops.
- Validation against real catch data: done for reef fish off NE and east-central Florida (April-September) and in the Keys.
  Gulf side only coarsely, against camera counts per 10-minute square. Swordfish and yellowfin off Canaveral are checked against longline sets, sailfish and marlin against observer sets ([SWORDFISH.md](SWORDFISH.md),
  [yellowfin](../dev/yellowfin-catch-check.mjs), [billfish](../tools/billfish_2026_12/README.md)). Kingfish and billfish are checked against tagged fish by exact spot,
  and every offshore fish has a line on what is tested in [FISH.md](../tools/catch_tests_2026_12/FISH.md). Where in an area to go is not tested for winter, wahoo, mahi, tuna or six inshore fish (Inshore catches, above). Red snapper spots off east Florida
  rank little better than a coin flip by depth; the survey catches separate them.

### Dec 21 follow-up (independent back-check of PR 75)

- Small closed zones (most Keys SPAs and nurseries) were smaller than one ~0.6 nm grid cell and missed every cell centre.
  A cell is now closed when a zone covers one of its corners or has a corner inside it, and a tap checks the exact point
  first. `dev/closed-areas-check.mjs` taps Molasses Reef and every Keys zone's own cell.
- Soft breaks (2 °F over ~10 nm on day-old blended data) are drawn but never feed the wahoo ledge boost.
- Pulley Ridge: the KEYS box reaches 84.0W (deep mesophotic reef, Keys seasons) instead of stretching SW down to 24.5N,
  which had switched on ~18k cells of open deep Gulf.
- Top spots pins snap only onto a reef the winning fish uses, and never onto a reef inside an area closed to it.
- Season cutoffs elsewhere follow the map's 0.4 gate: trolling route (which fish set the line depth) and Best ramp
  ("in season" list).
- **Uncommon here** (Dec 21, second follow-up): a fish whose best month in a region is still under 0.6 is only caught
  there now and then. About 140 fish-region pairs show with this badge; 55 of them were raised to a flat 0.5 on Dec 19 as "caught here
  occasionally" (`dev/backcheck-2026-12-19-season-changes.json`, basis `regional-occasional`), and most of the rest are
  the researched raises that stopped at 0.5-0.55 (red snapper SE, mutton snapper NE, snook NE...). They keep showing
  (Samuel's Dec 19 call: raise where caught), badged **Uncommon here**, and top out at 59 ("fair"), so they never look
  like a local staple. Deep-water fish with a flat 0.5 all year (snowy grouper, scamp off NE/ECF, tilefish) fall in this
  group too; that matches Samuel's note that scamp are rare nearshore off Jax, but raise a region's values to 0.6+ if
  the fish is a regular catch there. Fish-list dots stay Hot / Fair / Slow / Not around. Inshore cells (`js/inshore.js`)
  use their own `season_by_region` and are left out of the Uncommon badge and cap on purpose, but slow months (0.4 to under 0.6) top out at 74 there too. Inshore cells also score 0 inside closed areas (`data/closed-areas.json`) for the fish an area closes. Top spots shows no season pill on inshore spots, because the pill uses the offshore season. Capped spots keep
  their order: the Top spots ranking value is squeezed under the cap, not clamped.
- **Inlet exit points** (`js/inlets.js` `exit`): Key Largo (the grid paints the reef line as a 1 ft wall), Crystal
  River and Cedar Key (long channels across 2-8 ft flats) start the run out at a point past the reef or at the channel's
  12 ft end; the card names that first piece "by chart".
- Dec 21 review: lane snapper SW (May-Sep 0.6; Gulf Council: ~98% of Gulf landings in Florida, peak May-Aug; FWC: most
  common in south Florida) and gag ECF (0.6 all year like NE; SEDAR 71-WP05 east Florida landings, NOAA Oculina spawning
  aggregations) were raised above the badge line. Left at 0.5 for lack of a source showing a regular catch: great
  barracuda SW, hogfish ECF, bull shark NE/PAN summer, almaco jack (UF/IFAS: mostly bycatch), cero SE, tripletail KEYS,
  spinner shark SW. Raise them only with a cited source.
- **Chlorophyll cloud gaps** (Dec 21): chlorophyll uses the newest older daily image (`data/sat/chl_YYYYMMDD.bin`) that saw
  the cell: dailies up to 7 days before today's image are read, and a reading is used if it is no more than 10 days older
  than today's image and no more than 10 days old counted from now, so a stalled feed can't reach further back (each daily is already gap-filled from earlier passes, so a 2-day-old daily can hold an 8-day-old
  reading; 10 days is an estimate: blue Gulf Stream/Loop Current water and green shelf water hold their color for a week
  or more). The filled value scores like a measured one (same band and edge terms); when it is over 3 days old the cell
  loses one confidence level (per cell from `_age.bin`). The tap card says "Water color from Dec 8 (clouds since)." Only
  when no daily saw the cell does the neutral 0.7 apply. The older dailies load once per data build, only when today's
  image covers under 95% of the most water the dailies have shown on this device; offline, days not in the cache are
  skipped. Code: `chlBackAdd` in `js/hotspot-engine.js`, `loadChlBack` in `js/satellite.js`.
- **Closed-area holes**: an area may have `holes` (open water inside it), e.g. the 1 nm circle around Garden Key in the
  Dry Tortugas Research Natural Area (added Dec 21, NOAA MPA Inventory 2023, rule `all_fish`). French Reef is not a
  no-take zone: the Jan 17, 2025 Restoration Blueprint rule dropped it (NOAA's 2026 layer puts it in the Key Largo
  Management Area, fishing allowed).

### Inshore (Dec 21)

- **Top spots ties.** Shown inshore scores are whole numbers. Equal scores are ranked by a tie-break under 1 point, used
  only for ranking (`tieBreak` in `js/inshore.js`): share of the fish's habitats (affinity ≥ 0.3, not inlet) within
  ~300 m (0.45), nearness to a drop-off (0.3), and chart depth near the middle of the fish's best band (0.25). No more
  than 2 Top spots may share the same short reason unless there aren't enough other spots in view. Tile depths are mostly
  the middle of the chart's depth band (e.g. 12–18 ft → ~15 ft); the card says so.
- **Tiles in view.** At most 16 one-degree tiles (a 2560x1440 view at zoom 9 touches up to 13); over that the Top spots
  card says "Zoom in a little for inshore spots."
- **Cold snap, unknown depth.** Cells with no chart depth that sit on a mapped seagrass bed or oyster bar are shallow
  flats and drop to 0 in a lasting cold snap like other flats. Unknown-depth charted river and canal cells stay refuges.
- **Tide** (`tide` in `data/inshore-rules.json`). Stage from the nearest NOAA CO-OPS station within 20 nm
  (`data/sat/tides_latest.json`), only when the map shows the current month. Falling tide favors channel edges, creek
  mouths (marsh edge on a drop-off) and holes 5–12 ft+; rising tide favors marsh and mangrove edges, oyster bars and grass
  flats, weighted by shallowness (≤4 ft full, ≥10 ft none). Factor = 1 + amp × (0.4 + 0.6 × progress through the
  half-cycle) × position (−1..1); amp per species (red drum 0.15, trout 0.12, snook 0.10, southern flounder 0.10, gulf
  flounder 0.08, sheepshead 0 because sources disagree), at most ±15%, through the extras cap (×0.7–×1.3 combined).
  Directions come from FWC (Tampa Bay guide), the species knowledge files and captain tips graded usable in
  `data/tip-grades.json`; the amounts are estimates. No tide data or no near station: no effect. Check:
  `node dev/inshore-check.mjs`.
