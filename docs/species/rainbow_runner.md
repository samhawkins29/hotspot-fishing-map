# Rainbow runner (*Elagatis bipinnulata*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

<!-- card:start -->
Same sections in every fish file, filled from `data/` by `tools/build_species_docs.py`. Do not edit here. Letters are source grades, A best ([SOURCE-RATINGS.md](../SOURCE-RATINGS.md)). "The app" means the value the score uses. Gaps are left open on purpose ([all gaps](GAPS.md)).

## Why it's there

### Bottom and structure

- Not a home-reef fish. It gathers under floating objects. ([Forget 2020](https://consensus.app/papers/details/w:011bbad7-6a9e-434f-9187-2cf3dea474f4/) B)
- **Still missing:** a source for the structure value the score uses.

### Depth

- **Gap:** no source graded C or better yet.

### Water temperature

- **Gap:** no source graded C or better yet.

### Breaks, color and drop-offs

- **Gap:** no source graded C or better yet.

### Where it is by month and area

- **Gap:** no source graded C or better yet.

### Spawning

- **Gap:** no source graded C or better yet.

## What it's looking for

### Food

- Small herring close to the coast. Around open-ocean islands, tiny krill, plus flyingfish when they gather there. ([Garcia 2014](https://consensus.app/papers/details/w:7bf69c29-fff0-4756-9481-d6ef69925e20/) B; [Vaske 2006](https://consensus.app/papers/details/w:0033abd5-a45b-4da8-a39a-cd68b9bcb872/) B)

### Stays put or follows

- Travels with floating objects. Tagged fish in the Indian Ocean stayed with the same drifting object about 3 months on average. Whether bait alone moves it has not been tested. ([Forget 2020](https://consensus.app/papers/details/w:011bbad7-6a9e-434f-9187-2cf3dea474f4/) B)

## What to look for

### Signs to look for

- AL, MS, LA, TX: Near the top. At a Louisiana rig in about 200 ft of water they stayed close to the surface, but they were not common there. ([Stanley 2000](https://espis.boem.gov/final%20reports/3156.pdf) B)
- AL, MS, LA, TX: At a deep Louisiana rig (720 ft of water) they were common 65 to 200 ft down, with blackfin tuna. ([Stanley 2000](https://espis.boem.gov/final%20reports/3156.pdf) B)

## How to catch it

### Rigs and tackle

- **Gap:** no source graded C or better yet.

### Bait and lures

- **Gap:** no source graded C or better yet.

### How to fish it

- **Gap:** no source graded C or better yet.

### Best light, tide and moon

- **Gap:** no source graded C or better yet.

### Bigger fish

- **Gap:** no source graded C or better yet.

### Letting it go

- Wet your hands, hold it level and put it back head first. If it is hooked deep, cut the line close and leave the hook. ([FWC](https://myfwc.com/fishing/saltwater/recreational/fish-handling/) A)

## Checks

### Studies from elsewhere

- None used. Everything above comes from Florida, the southeast, or reviews of the fish across its whole range.

### Size, bag and season rules

- On file from [FWC](https://myfwc.com/fishing/saltwater/recreational/unregulated/), checked daily (`data/fish-rules.json`). Confirm in the FWC Fish Rules app or with FWC/NOAA.
<!-- card:end -->

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/rainbow_runner.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** An open-ocean jack that sticks to weedlines, floating debris, FADs and rigs, often with dolphinfish and tunas. In Florida, fish the weedlines off SE Florida and the Keys in summer, and deep Gulf platforms. There is no Florida-specific science on it.

### Habitat and depth
- Open-ocean, near the surface (to about 500 ft, 150 m) [smithvaniz2002, not verified this round].
- The bottom-depth band in the app (outer shelf to oceanic) is an estimate.

### Water temperature
- Mostly in water warmer than about 70 °F (21 °C) (unsourced, from the research agent's memory). No study found.

### Structure and bottom type
- Floating objects, FADs, Sargassum and weedlines [smithvaniz2002, not verified]; oil platforms and buoys (unsourced).

### Fronts, water color, current
- Strong association with weedlines and floating debris, which form along fronts [smithvaniz2002, not verified]. The app treats it like dolphinfish here.

### Where and when in Florida
- Offshore SE and KEYS on weedlines and floating debris; deep Gulf platforms off PAN (unsourced).
- Mainly summer, matching the warm-water preference (estimate).

### Spawning
- Unknown in Florida (warm months in the tropics; unsourced).

### Forage
- Small fish, squid and larval crustaceans (unsourced).

### Fishing implications
- Work weedlines, rips and floating debris in summer, especially where dolphinfish are found [smithvaniz2002].

### Sources
- [smithvaniz2002] Smith-Vaniz WF. 2002. Carangidae. In: Carpenter KE (ed) The Living Marine Resources of the Western Central Atlantic, Vol 3. FAO, Rome. No URL. (agency; verified this round: no)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Offshore blue water (zones: offshore) |
| Overall confidence | low; season basis: mixed |
| Depth ft (min / core / max) | 100 / 200-20000 / 25000; confidence low |
| Water temp °F (min / best / max) | 70 / 75.9-84.9 / 89.1; cold kill -; confidence low |
| Weights | sst 0.3, front 0.3, chl 0.15, depth 0.15, struct 0.1 |
| Structure | prefers wellhead, obstruction; reach 3 nm |
| Temperature breaks | weight 0.3, any side |
| Water color (chlorophyll) | prefers [0.01, 0.15] mg/m³, edge weight 0.4 |
| Trolling route | yes: listed for the trolling route |
| Trip prep tackle | Small trolling lures and feathers, Live bait flat line; typical practice (no source checked yet) (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| occasional | occasional | occasional | occasional | hidden (rare) | hidden (rare) | occasional |

### Season by region (0-1, biology not legal season; under 0.4 is hidden, under 0.6 shows as a slow month)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.1 | 0.1 | 0.1 | 0.1 | 0.3 | 0.4 | 0.5 | 0.5 | 0.4 | 0.2 | 0.1 | 0.1 |
| ECF | 0.1 | 0.1 | 0.1 | 0.2 | 0.4 | 0.5 | 0.6 | 0.6 | 0.5 | 0.3 | 0.1 | 0.1 |
| SE | 0.4 | 0.4 | 0.4 | 0.5 | 0.7 | 0.8 | 0.8 | 0.8 | 0.7 | 0.5 | 0.4 | 0.4 |
| KEYS | 0.4 | 0.4 | 0.5 | 0.6 | 0.7 | 0.8 | 0.8 | 0.8 | 0.7 | 0.6 | 0.5 | 0.4 |
| SW | 0.1 | 0.1 | 0.1 | 0.1 | 0.2 | 0.3 | 0.3 | 0.3 | 0.2 | 0.1 | 0.1 | 0.1 |
| BIGBEND | 0 | 0 | 0 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0 | 0 |
| PAN | 0.1 | 0.1 | 0.1 | 0.1 | 0.3 | 0.4 | 0.5 | 0.5 | 0.4 | 0.2 | 0.1 | 0.1 |

NE: peak none; shown 4/12 months; ECF: peak none; shown 5/12 months; SE: peak Jun, Jul, Aug; shown 12/12 months; KEYS: peak Jun, Jul, Aug; shown 12/12 months; SW: not shown; BIGBEND: not shown; PAN: peak none; shown 4/12 months.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 0, structure 0, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Best in about 76-85°F water; below about 70°F they thin out or move on.
- **front:** Weedlines and temperature breaks gather the floating debris and bait it lives under.
- **chlorophyll:** Water color counts a little: clear blue water near colour edges.
- **depth:** An open-water fish of the outer shelf and beyond, over about 200 ft or more of water.
- **structure:** Sticks to floating objects and rigs; only rigs and charted obstructions are mapped.
- **season:** Best off SE Florida and the Keys in summer, around deep Gulf platforms in summer, and rare in winter in the north.

**Forage:**
- all year: small fish, squid, larval crustaceans

### Techniques in the app

- Apr, May, Jun, Jul, Aug, Sep, Oct, SE, KEYS, ECF (low): Troll small lures or cast small jigs and live baits along weedlines and floating debris while fishing for dolphinfish.

**Release tip:** Use circle hooks with bait and fight the fish quickly. To release, keep it in the water and hold it headfirst while the boat idles forward so water flows over the gills until it kicks away.

**Caveats:** No Florida-specific science; habitat comes from an FAO guide (not re-checked) and temperature and seasons are best guesses. Weedlines and FADs, its main habitat, are not mapped.

**Rules-file sources:** `smithvaniz2002`

## Changes made to this fish

- 2026-12-18 [#17](https://github.com/samhawkins29/hotspot-fishing-map/pull/17): Trolled fish: the trolling route puts waypoints in this fish's core band (depth_ft opt_min-opt_max) and keeps legs at least halfway between min and opt_min.
- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Added in the science round (rules v1.1) with sources.
- 2026-12-28 [#181](https://github.com/samhawkins29/hotspot-fishing-map/pull/181): What it eats: new food web entry from stomach studies, checked by a second reader. Bait was tested on held-back catches and moves no score. Why and sources: tools/bait_2026_12/README.md.
- 2026-12-29 [#213](https://github.com/samhawkins29/hotspot-fishing-map/pull/213): Card lines for Alabama, Mississippi, Louisiana and Texas from universities, marine labs and surveys (tools/gulf_universities_2026_12). They wait for the map there. No score change.
- 2026-12-29 [#214](https://github.com/samhawkins29/hotspot-fishing-map/pull/214) **(PR open, not live yet)**: SE Jan 0.3 -> 0.4, Feb 0.3 -> 0.4, Dec 0.3 -> 0.4. Why: NOAA dock interviews 2005-2014 and 2015-2025, each on its own (tools/east_coast_2026_12/README.md).

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "rainbow_runner"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `rainbow_runner`
- Science summary (project files): `hotspots/science/species/rainbow_runner.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_reef_offshore.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
