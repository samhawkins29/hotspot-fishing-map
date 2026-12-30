# The Gulf west of Florida

Samuel (Dec 29, 2026, voice): "If there's any like states that have golf charts that affect our area, Florida, we need to add those in", first Alabama,
Mississippi and Louisiana, then Texas to the Mexican border. Salt and brackish water only. Fishing aid only. Not for navigation.

## What there is, and what there isn't yet

| West of 88.5 W now | Not yet |
|---|---|
| Sharp chart, with NOAA's zones and the plain words for them | Scores for any fish but red snapper (below), a list of top spots, seasons, and the trolling route. A tap still shows that state's own fish card, with no score ([FISH-GUIDE](FISH-GUIDE.md)) |
| Depths, depth lines, charted dangers on the tap card, shaded relief | Gas, ice and stores on the drive to the ramp |
| Water temperature, color, breaks, Loop Current edge, weedlines, currents, sea height, bottom temperature | Fishing piers: 38 are in ([PIERS](PIERS.md)), Texas has only the ones we could place |
| 21 passes, 274 ramps and 137 marinas to leave from, Alabama's too ([LEAVING](LEAVING.md)) | |
| Grass, oysters, marsh, docks and drop-offs in the bays ([GULF-BAYS](GULF-BAYS.md)) | Scores for bay fish |
| Marine forecast areas, storm outlook, buoys, tide stations | |
| Roads, towns and state lines on land; a search finds the towns | |
| Offline: saved once you have looked there, or when a downloaded area reaches it | Red tide: our source is Florida's own, so it stops at Florida |

The rules of each state are in the app ([FISH-RULES](FISH-RULES.md)), and so are its reefs, wrecks and rigs (`data/gulf-places.json`).
**A port there never gets Florida's fish.** Picking one shows `noScores()` (`js/staterules.js`) where a list of fish, a best spot or a season would be: Fish to target now, Best ramp, Plan my trip.
You pick the fish and the spot yourself; the trip still gives the run, the weather on the way, the gear, that state's rules and what captains there say. When a state's seasons are tested,
take it out of `NEW_WATER` in `js/tripprep-engine.js` and out of `noScores()`.

## Scores

**Red snapper off all three states**, on the map, in rings and on tap cards. The colors mark rigs, wrecks and reefs at depths where they live. The depths are tested on real catches there. The spots are not: survey nets and long lines stay off them ([test and limits](../tools/west_scores_2026_12/README.md)).

- **Kept apart from Florida's.** The fish, areas, months and depths are the `west` block of `data/hotspot-rules.json`, written by `tools/west_scores_2026_12/apply.py`. Florida's scoring never reads it.
- **The same engine.** `js/hotspots-west.js` starts a second `js/hotspot-worker.js` named `west`, which scores on the western depth grid. It starts only when somebody looks there.
- **No list of spots yet.** Top spots says so (`westNote` in `js/hotspots.js`) and points to the rings. Plan my trip, Fish to target and Best ramp still leave these ports out.
- **The highest score there is 71.** No survey fished the reefs and rigs, and no month is known to be the best.
- **If its files don't load,** the card and Top spots say so, and it tries again when the map moves. A card never waits more than 4 seconds.
- **To add a fish:** test it with `spot_test.mjs`, look at how much water it colors and at the catches inside the color, not only the rank, add it to `apply.py`, tell Samuel what will change.

## How it is built

The map runs from 98.5 W to 78.5 W, 23.5 N to 31.5 N, in two halves of the same size that share one column at **88.5 W**.

- **Florida's half keeps its files, grids and scores.** Its water outline, depth lines, chart cuts and danger list were rebuilt from the wider download (below). Alabama (87.5 to 88.5 W) has always been inside it, so its forecast areas, buoys and tides are in Florida's files.
- **The western half** is a mirror: `data/west/` for `data/`, and `data/sat/w/` for `data/sat/`, with its own manifest.
- **Nothing of it is read until the map shows water west of 88.5 W** (`js/west.js`), so opening the app in Florida costs nothing extra. After that `joinWest` puts two grids side by side
  for drawing and tap cards. Scores and the trolling route never get the joined grid.
- **The same tools build both.** `AREA=west` in front of one (`tools/area.py`) moves its box and its folder. The hourly job runs them as a separate program (`tools/west_sat.sh`), so a
  failure there can't stop or change Florida's data. What fails keeps its last good file.

To add a layer: put the western file in `data/west/`, load it inside `onWest(fn)` (it runs after your own code, also when a port there was saved and the west is on from the start), and add its name to `PACK_WEST` in `js/offline.js`.

**Storm warnings** (`js/warnings.js`) come from one live list for all states. The outlines of the western areas join it once the map goes there, so a gale off Texas is drawn and shows on a tap.

## Area limits the threads agreed on

Alabama 87.52 to 88.4 W; Mississippi 88.4 to 89.6 W north of 29.9 N; Louisiana 88.4 to 93.84 W south of that, with its bays; Texas west of 93.84 W down to 25.95 N.
Working limits for data only, not legal boundaries.

## How good it is (Dec 29, 2026)

| What | Result |
|---|---|
| Fine depths against NOAA chart depths left out of the build | typically 0.5 ft off under 100 ft, 1.4 ft at 100 to 300 ft, 7.9 ft at 300 to 1,000 ft, 46 ft deeper |
| Tapped depth over NOAA's chart depth number at the same spot | 0.0% of 109,769 numbers under 600 ft where a cut holds it; none of the other 104 by over 3 ft |
| Depth lines: chart depths on the wrong side of the 30 and 60 ft lines | 2 of 384, and 0 of 256 (limit 2%) |
| Sharp chart against NOAA's data | every buoy, danger and depth number is there |
| The two depth grids where they meet | 95% of squares within 4.3% |

## After the merge: one run by hand

The guards refuse a chart that grew by over half, and this one did. So the weekly job stops until somebody runs **Update the sharp chart from NOAA** once with **accept** ticked. Until that run is
through, the site keeps the last published chart and depths: Florida's sharp chart only, and the old danger list off Alabama. It takes a few hours.

## What a second reader found (Dec 29, 2026), all fixed

- **A warning could vanish.** New Orleans' forecast areas are split between the two files, and each names only its own. Joining kept one list, so a Small Craft Advisory could read as "Go" south of Grand Isle. Now the lists are put together.
- **Up to 91 ft too deep on the banks of the Mississippi.** Where a square had no fine depth, the half-mile grid answered, with nothing holding it to the chart. Now those squares are cut too, and the build stops if any are left.
- **Off Alabama, 88.1 to 88.5 W, 264 of 266 charted dangers were missing**, in the app before this too: the old download stopped at 88.1 W.
- **Tide times on the weather card followed the tablet's clock.** Now they are in the station's own time, and say so when the tablet is on another.
- An old western file could show Florida's newer date, or hide Florida's bottom temperature.

## Good to know

- **No depths south of 24 N in the west.** Neither NOAA source reaches there. The one that does may not be used in an app that is sold, so it stays blank.
- **The outline of the water** also reads NOAA's "Unsurveyed Area": the spoil banks beside Mobile's ship channel are water, and showed as land without it.
  West of 97.75 W everything is painted land first, because NOAA's detailed charts leave out inland Texas and the Mexican coast.
- Florida's own outline had false land in open water between 87.5 and 88.5 W, near the rigs off Alabama. Those squares were rebuilt; the rest of Florida's outline is as it was.
- **A false wedge in the depth lines near 29.35 N, 87.57 W.** NOAA's chart US3FL1FA has a sliver marked 60 to 120 ft in water that is really over 500 ft, and our lines never go deeper than
  the chart. It errs to the safe side, so the rule stays. It was there before.
- `check_chart.py` calls a danger "gone" only when nothing is within 540 m, and "back" at 500 m. Map tiles move a point by up to 40 m, so a neighbor 499 m away used to look as if it blinked.

## Checks

`node dev/west-check.mjs` and `node dev/gulf-ports-check.mjs` (browser), `node dev/contours-check.mjs --west`. The weekly job runs the second one, and the same guards as for Florida.
