# History

The big picture: the plan, what is in progress, and known gaps. The change-by-change timeline is in [CHANGELOG.md](../CHANGELOG.md).

## Plan

The original brief asked for four stages, stopping after each for testing on the tablet:

1. Data sources, repo and hosting; base chart, depth contours and live position
2. Core map
3. SST, chlorophyll, GPX import, measure tool, high contrast, fish hot spots
4. Offline area download and install steps

Scope grew during the work: all of Florida instead of Jacksonville only, science-based hot spots for every Florida
recreational species, inshore fish, a structure database, a trolling route, release tips and a rules reminder.

## Timeline

The full timeline of every change (when, what, why) is in [CHANGELOG.md](../CHANGELOG.md). In short:

- **2026-12-17:** core map (#1), satellite layers, hot spots, GPX and measure (#2), trolling breaks and route (#4),
  see-through slider (#3), fish filter and Top spots (#5), bigger touch targets (#6), route rules (#7), reef fish rings (#10),
  depth shading and safety note (#8), Terms of Use (#9), cobia beach run (#11), structure database v2 (#12).
- **2026-12-18:** species audit (#14), realism fixes (#15), chart-true depths (#16), inshore hot spots (#13),
  science round with 26 new fish (#18), wahoo line 120–300 ft (#17), route Line settings (#19), project docs and changelog.

- **2026-12-19 to 12-20:** daily FWC/NOAA rules (#30), region fish lists, roads and towns, left rail and settings, Day / Night /
  Sunlight, map views, catch log, best ramp, trip prep, float plan and checklist, captain and forum tips, guides.
- **2026-12-21:** back-check of five systems and the fixes from it, offline area download, on-the-water tools, tappable rig
  drawings with sizes and knots, store preparation.
- **2026-12-22 to 12-24:** premium rigs, survey catches and food web in the reef fish score, tides and solunar, 15-day outlook,
  currents, sea surface height, bottom temperature, sharper depths, fish guide with graded sources, matching fish files,
  swordfish, sailfish and marlin libraries, satellite updates on time.

## In progress (as of 2026-12-24)

- Shaded relief of the bottom; simpler Layers panel and updated fishing views; own spots, depth highlight and radar; shorter
  runs first in close calls plus a mission statement in Settings; best months from NOAA's angler survey (#113).
- Waiting on the owner: modern chart test page (#26). #25 and #27 are older versions of fixes that mostly went live in other PRs.
- The owner's ActiveCaptain waypoints become a built-in layer once the GPX file is uploaded.

## Known gaps

- Inshore water in the St Johns River, ICW, Mosquito and Indian River lagoons is missing from the coarse depth grid (needs the
  NOAA Coastal Relief Model, whose server times out from the build environment). Tap-to-read uses inshore chart depth there,
  and color layers are cut to water by the water outline (`data/water/`), so this no longer shows on the map.
- Hard bottom polygons and the Jacksonville Ledge are not in structure scoring; no free list of NE Florida natural ledges exists.
- Many season values are estimates. NOAA's angler survey is now used to check them (#113, waiting on the owner). The catch log (2026-12-20) starts collecting Samuel's and Ben's catches for this; see [CATCH-LOG.md](CATCH-LOG.md).
- **Before a public launch: collecting catches from other users** is not built. Open questions (consent, privacy, where data lives) are listed in [CATCH-LOG.md](CATCH-LOG.md#open-item-catches-from-other-users-before-a-public-launch).
- Summer not tested with real summer satellite data.
- Single-pass SST (ACSPO) dataset is gone since the S-NPP retirement; Latest (GOES) and the blend still work.
- AWOIS wreck names and history not obtained.
- Inshore: tides are shown (Tools > Tides and solunar) but don't change the inshore score; Big Bend depths coarse. Narrow channels and charted rivers were added in the water outline PR;
  creeks the NOAA charts don't draw are still missing.
- Roads and towns layer: only numbered state, US and interstate roads (no county or city streets); GNIS communities have no
  population, so all show from zoom 11 and collisions decide which appear. Rebuild `data/land.json` once or twice a year.
