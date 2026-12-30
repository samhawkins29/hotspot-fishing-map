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
- **2026-12-24 evening to 12-25:** Plan menu and three-step trip planning, day planner, long trips, piers, calm map and simpler cards, captains' seminars and
  their claims tested on real catches, one score per spot, safer app updates, screens against best practices, our own sharp chart,
  sea fish out of fresh rivers, a faster start, and back-checks of all of it.

## Waiting on Samuel (2026-12-25)

- Live radar, lightning and depth highlight (#121).
- One button instead of three for Maps, Layers and Views on phones ([UI-CHECK.md](UI-CHECK.md#open)).
- His own ActiveCaptain waypoints as a built-in layer, once he uploads the GPX file.
- Older pull requests #25, #26 and #27 mostly went live in other ones and can be closed.

## Known gaps

- **Not tested at sea.** No real tablet or phone on a boat, no real GPS dropout, no summer satellite data.
- **Scores against real catches:** done for reef fish on surveyed reefs, swordfish, yellowfin, and kingfish and billfish on tagged fish. Ten inshore fish were tested on FWC nets (Dec 28), not on
  hook and line. Not done for wahoo, mahi and tuna, or in winter ([SCORING.md](SCORING.md#open-questions)). The [catch log](CATCH-LOG.md) is there to collect that.
- **Many season values are still estimates**, though 38 fish were corrected from NOAA's angler survey ([FISH-GUIDE.md](FISH-GUIDE.md#angler-survey)).
  Old settings with no source count at half weight until Samuel decides ([SOURCE-RATINGS.md](SOURCE-RATINGS.md)).
- Many sources behind card lines have not been re-read ([LESSONS.md](LESSONS.md#facts-and-sources)). Gaps per fish: [species/GAPS.md](species/GAPS.md).
- No free map of northeast Florida's natural ledges exists, so the Jacksonville Ledge is only in the depths.
- The half-mile depth grid is too coarse for creeks and narrow channels. Inshore scoring uses chart depths there. Creeks NOAA doesn't chart are missing, and Big Bend chart depths are coarse.
- **Collecting catches from other users**: built, switched off until its server exists: [TRIP-REPORTS.md](TRIP-REPORTS.md).
- Single-pass water temperature (ACSPO) has been gone since the S-NPP satellite retired. Latest and Cloud-free still work.
- Wreck names and history from AWOIS were not obtained.
- Roads and towns: state roads and up only (in Texas also the farm roads within about 30 miles of the water). State lines stop at the coast. Rebuild the three land files once or twice a year (`tools/build_land.py`, `tools/build_land_states.py`).
