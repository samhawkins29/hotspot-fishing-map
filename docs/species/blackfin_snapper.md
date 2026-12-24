# Blackfin snapper (*Lutjanus buccanella*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

<!-- card:start -->
Same sections in every fish file, filled from `data/` by `tools/build_species_docs.py`. Do not edit here. Letters are source grades, A best ([SOURCE-RATINGS.md](../SOURCE-RATINGS.md)). "The app" means the value the score uses. Gaps are left open on purpose ([all gaps](GAPS.md)).

## Why it's there

### Bottom and structure

- **Gap:** no source graded C or better yet.

### Depth

- **Gap:** no source graded C or better yet.

### Water temperature

- **Gap:** no source graded C or better yet.

### Breaks, color and drop-offs

- **Gap:** no source graded C or better yet.

### Where it is by month and area

- **Gap:** no source graded C or better yet.

### Spawning

- The app: Apr-Aug. ([Burton 2016](https://doi.org/10.18785/gcr.2701.10) A)

## What it's looking for

### Food

- **Gap:** no source graded C or better yet.

### Stays put or follows

- **Gap:** no source graded C or better yet.

## What to look for

### Signs to look for

- **Gap:** no source graded C or better yet.

## How to catch it

### Rigs and tackle

- **Source not rated yet:** Rigs: Deep-drop dropper rig. Rods: Deep drop (electric). ([Florida Sportsman: Targeting golden tilefish](https://floridasportsman.com/editorial/targeting-golden-tilefish/401888))

### Bait and lures

- **Source not rated yet:** Bait: Squid, Fresh barracuda, bonito or bluefish strips, 6-8 in. ([Florida Sportsman: Targeting golden tilefish](https://floridasportsman.com/editorial/targeting-golden-tilefish/401888))

### How to fish it

- **Source not rated yet:** Shelf-edge drop-off and deep reef. ([Florida Sportsman: Targeting golden tilefish](https://floridasportsman.com/editorial/targeting-golden-tilefish/401888))

### Best light, tide and moon

- **Gap:** no source graded C or better yet.

### Bigger fish

- **Gap:** no source graded C or better yet.

### Letting it go

- From about 50 ft and deeper they can bloat. If one has a swollen belly, bulging eyes or can't swim down, send it back with a descending device. ([FWC](https://myfwc.com/fishing/saltwater/outreach/barotrauma/) A)

## Checks

### Studies from elsewhere

- None used. Everything above comes from Florida, the southeast, or reviews of the fish across its whole range.

### Size, bag and season rules

- On file from [FWC](https://myfwc.com/fishing/saltwater/recreational/snappers/), checked daily (`data/fish-rules.json`). Confirm in the FWC Fish Rules app or with FWC/NOAA.
<!-- card:end -->

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/blackfin_snapper.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** A shelf-edge snapper of deep reef and drop-offs, about 200-450 ft. It is best in the Keys and SE Florida. Its depth, habitat and season are poorly studied in Florida.

### Habitat and depth
- Adults on shelf-edge drop-offs and deep reef at about 200-460 ft (60-140 m); juveniles on shallower reef at about 65-200 ft (20-60 m) [allen1985, not verified this round].

### Water temperature
- No study found. A deep fish, so SST is not useful for scoring.

### Structure and bottom type
- Shelf-edge ledges, reef drop-offs and deep rock or coral reef [allen1985, not verified].

### Fronts, water color, current
- No evidence found.

### Where and when in Florida
- Mainly KEYS and SE, some in ECF; scarce in NE and the Gulf (estimate).
- Resident year-round; season weights reflect range.

### Spawning
- Caribbean: reported year-round with a spring-summer peak [allen1985, not verified]. No Florida study.
- Growth rings form Mar-Jul (peak Apr-Jun). This is growth timing, not spawning [burton2016].

### Forage
- Small fish, shrimp, crabs and squid [allen1985, not verified].

### Fishing implications
- Shelf-edge ledges in the 200-450 ft band are the logical target (inference from [allen1985]).
- Fish live a long time: ages 1-27 years in SE US and Caribbean samples, length 7-24 in (180-609 mm TL) [burton2016]. Heavily fished deep spots may take a long time to recover (inference).

### Sources
- [burton2016] Burton ML, Potts JC, Carr DR. 2016. Age, growth and natural mortality of blackfin snapper Lutjanus buccanella from the southeastern United States and U.S. Caribbean. Gulf Caribb Res 27(1):66-73. https://doi.org/10.18785/gcr.2701.10. (peer_reviewed; verified this round: yes)
- [allen1985] Allen GR. 1985. FAO Species Catalogue Vol 6: Snappers of the world. FAO, Rome. No URL. (agency; verified this round: no)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Reef / bottom (zones: offshore) |
| Overall confidence | low; season basis: estimate |
| Depth ft (min / core / max) | 80 / 200-450 / 600; confidence low |
| Water temp | not used for scoring (deep or bottom fish) |
| Weights | depth 0.6, struct 0.15, slope 0.25 |
| Structure | prefers ledge, rock, hardbottom_polygon, coral_reef; reach 0.75 nm |
| Drop-off term | shelf_break weight 0.25 |
| Spawning | Apr, May, Jun, Jul, Aug |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Deep-drop dropper rig; sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| hidden (rare) | occasional | occasional | occasional | hidden (rare) | hidden (rare) | hidden (rare) |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| ECF | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| SE | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |
| KEYS | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 |
| SW | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 |
| BIGBEND | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| PAN | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |

NE: not shown; ECF: peak none; shown 7/12 months; SE: peak none; shown 12/12 months; KEYS: peak all year; SW: not shown; BIGBEND: not shown; PAN: not shown.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 0, structure 0, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** A deep bottom fish, so surface temperature is not used.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 200-450 ft of water.
- **structure:** Lives on shelf-edge ledges and deep reef drop-offs; spots near mapped structure score higher.
- **season:** Resident year-round, best in the Keys and SE Florida.
- **slope:** The shelf edge, where the bottom starts dropping off, is a gathering line; water near it scores higher.

**Forage:**
- all year: small fish, shrimp, crabs, squid

### Techniques in the app

- all year, SE, KEYS (low): Deep-drop baited rigs along the shelf-edge drop-off and deep reef.

**Release tip:** Fish from this depth rarely survive release. Plan to keep only what you may legally keep and stop when you reach it. If you must release one, a descending device gives it the best chance.

**Caveats:** Only age and growth were verified (burton2016); depth comes from the FAO catalogue and spawning months are a placeholder. Surface temperature is not used. Seasons reflect range.

**Rules-file sources:** [burton2016](https://doi.org/10.18785/gcr.2701.10); `allen1985`

## Changes made to this fish

- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Added in the science round (rules v1.1) with sources.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "blackfin_snapper"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `blackfin_snapper`
- Science summary (project files): `hotspots/science/species/blackfin_snapper.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_reef_offshore.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
