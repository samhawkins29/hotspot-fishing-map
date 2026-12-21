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
Georgia water are excluded by `exclude_boxes`).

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
score = 100 × season[region][month] × gates × weighted geometric mean of terms × modifiers (capped ±30%)
```

- **Gates**: depth (`depth_ft.min`/`max`; `gate_max: false` makes deep water taper instead of cut off), cold-kill
  (`sst_c.lethal_min`), prohibited species, federal closed areas (`data/closed-areas.json` via `js/closed-areas.js`:
  North Florida MPA, Oculina Bank closed area, St. Lucie Hump, East Hump, Warsaw Hole close snapper-grouper fish;
  Madison-Swanson and Steamboat Lumps close every fish but HMS all year, The Edges Jan-Apr; checked by
  `node dev/closed-areas-check.mjs`). Offshore fish with min depth ≥ 60 ft need the shallowest depth
  within ~0.5 nm to be at least min + 10 ft (wahoo never scores shallower than 110 ft).
- **Terms** (weights in `species[].weights`, terms with weight 0 or missing data are dropped):
  - SST: trapezoid on `sst_f` (min, opt_min, opt_max, max).
  - Front: temperature break strength, warm/cold side; `front.floor` keeps a measured "no front" above a cloud gap.
  - Chlorophyll: preferred mg/m³ band plus color-edge bonus; coastal mask where satellite chl is unreliable.
  - Depth: core band `opt_min`–`opt_max`, `depth_ft_by_region`, `seasonal_depth` (with region limits).
  - Slope: steep bottom (80 ft/nm Atlantic/Keys, 40 ft/nm Gulf) and the shelf break, from the depth grid.
  - Structure: distance to reefs, wrecks, ledges, by `structure_type`, with `relief_pref` and `type_multiplier`
    (tall wrecks for amberjack, natural bottom for red grouper and hogfish), small cluster bonus (0.03 each, max 0.09).
- **Season** multiplies the score, so a season value under about 0.5 effectively hides the fish. Season = biology, not law.
- Reef fish score on structure points; single reefs get heat-colored rings (score 60+).
- Display classes: 40 fair, 60 good, 75 very good. Top spots lists local peaks in view, at least 3 nm apart, with a cutoff that
  follows the best water in view (40–55).

## Inshore species

`js/inshore.js` scores ~200 m cells (`data/inshore/` tiles, about 750k cells) at zoom 9+ on mapped habitat (seagrass, oysters,
mangrove and marsh edges, inlets, docks, bridges, jetties, seawalls, nearshore reefs, drop-offs), chart depth at low tide
shifted by season, region season and nearest satellite SST (a cold snap switches to the winter pattern).

Regional inshore keys (`data/inshore-rules.json`, added 2026-12-19 for NE Florida): `season_by_region` (inshore-only season,
e.g. flounder mostly offshore in Jan-Feb while the offshore layer still shows them), `sst_f_by_region` (inshore comfort band in °F),
`why_by_region` (card text per habitat), seasonal `inlet_pull` {near_m, far_m, floor, why} (habitat x1 near an inlet, fading to
`floor` far up the river) and `replace_why` (drop the statewide wording that month). `restricted_areas` (GeoJSON, e.g. Naval Station
Mayport, 33 CFR 334.500/505) are never scored. Tile patches that fix chart coding (Mayport and Fernandina jetties coded as piers)
live in `tools/inshore_patches/` and are applied on a full rebuild too. Check NE output with `node dev/jax-inshore.mjs --month 12 --sst 58`.

## Every card explains itself

Why here, what's holding it back (weighted by importance), forage, technique for the region and month, release tip, rules
reminder (links only), confidence. Text is plain angler language.

## Evidence standard

- Every number has a source in `sources[]` (types: peer_reviewed, agency, academic_other, magazine, forum) or is marked an
  estimate in `season_basis`, `*_confidence` or `caveats`.
- Confidence: high = several agreeing agency or peer-reviewed sources; medium = one good source; low = estimate or weak source.
- Captain and forum advice is checked against sources before it changes the model.

## Validation done so far

| Date | Check | Where the evidence is (project files) |
|---|---|---|
| 2026-12-18 | Species audit: all species, every region and month in season, ideal and real satellite data (PR #14) | `hotspots/audit-2026-12-18/` |
| 2026-12-18 | December realism check vs charter reports, FWC, MRIP, tagging (PR #15) | `hotspots/realism-2026-12-18/` |
| 2026-12-18 | Science round: depth, weights, structure per species with independent back-check (PR #18) | `hotspots/science/` |

## Checks to run

```
node dev/hotspot-checks.mjs                                  # engine numbers vs README sanity values
node dev/species-audit.mjs --month 1,2,3,4,5,6,7,8,9,10,11,12 --mode ideal
node dev/species-audit.mjs --month 12 --mode real --sat DIR  # with downloaded data/sat
```

A rule change passes when every species still shows heat-map water and Top spots wherever it is in season, and the result
looks right to an angler (offshore pelagics on breaks and the shelf edge, reef fish on structure, inshore fish inshore).

## Open questions

- Closed-season badge for Gulf red snapper, gag, amberjack and triggerfish (biology says present, harvest closed).
- Mahi December weight; NE wahoo summer weight; offshore weighting is still under review.
- Hard bottom polygons and the Jacksonville Ledge in structure scoring.
- Validation against real catch data.
