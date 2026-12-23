# Queen triggerfish (*Balistes vetula*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/queen_triggerfish.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** A tropical reef triggerfish, most common in the Keys and SE Florida. Look on coral and rocky reef, rubble, and the sand edges next to them, mostly shallower than about 200 ft. Florida-specific science is lacking.

### Habitat and depth
- Coral and rocky reef, rubble and nearby sand or seagrass, at about 7-900 ft (2-275 m), mostly shallower than about 200 ft (60 m) (unsourced, from the research agent's memory).
- They nest in sand (unsourced).

### Water temperature
- No study found. The app range is an estimate for a tropical species.

### Structure and bottom type
- Coral reef, patch reef, rubble/hard bottom and rock, with sand edges (unsourced).

### Fronts, water color, current
- No evidence found.

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- Mainly KEYS and SE; some in ECF and SW; scarce in NE, BIGBEND and PAN, mostly in summer there (estimate).
- Resident year-round in the south.

### Spawning
- US Caribbean sample (1,148 fish, 2013-2018) ran 2.6-17 in fork length (67-434 mm FL). The smallest mature male was 7.2 in (184 mm FL) and the smallest mature female 8.5 in (215 mm FL) [rivera2019].
- Spawning months are in the full paper, which was not read. Unknown for Florida.

### Forage
- Mainly sea urchins (Diadema), plus crabs, molluscs and other bottom invertebrates [randall1967, not verified this round].

### Fishing implications
- Reef edges and rubble where urchins and crabs live are the logical places to look (inference from [randall1967]). Small, tough baits fished near bottom suit this diet.

### What the app uses (new entry this round)
- Group: reef_bottom. Zones: nearshore, offshore.
- SST °F: min 66 / opt 72-86 / max 90 (estimate, low).
- Depth ft: min 5 / opt 20-200 / max 500 (low).
- Structure: coral_reef, patch_reef, hardbottom_polygon, rock, ledge, reef_modules.
- Spawning months: none (unknown until the full text of [rivera2019] is read).
- Season weights (Jan-Dec; estimates):
  - NE 0.05,0.05,0.05,0.1,0.15,0.2,0.2,0.2,0.2,0.1,0.05,0.05
  - ECF 0.2,0.2,0.2,0.3,0.35,0.35,0.35,0.35,0.35,0.3,0.2,0.2
  - SE 0.6 all months
  - KEYS 0.8 all months
  - SW 0.2,0.2,0.2,0.2,0.25,0.25,0.25,0.25,0.25,0.2,0.2,0.2
  - BIGBEND 0.05,0.05,0.05,0.05,0.1,0.1,0.1,0.1,0.1,0.05,0.05,0.05
  - PAN 0.05,0.05,0.05,0.05,0.1,0.1,0.1,0.1,0.1,0.05,0.05,0.05
- Regulatory: none flagged in Florida. Under SEDAR 80 assessment for the US Caribbean (info only).

### Sources
- [rivera2019] Rivera Hernández JM, Peña Alvarado N, Correa Vélez K, Nemeth R, Appeldoorn R, Shervette V. 2019. Queen triggerfish reproductive biology in U.S. Caribbean waters. Trans Am Fish Soc 148(1):134-147. https://doi.org/10.1002/tafs.10124. (peer_reviewed; verified this round: yes, abstract numbers)
- [randall1967] Randall JE. 1967. Food habits of reef fishes of the West Indies. Stud Trop Oceanogr 5:665-847. No URL. (peer_reviewed; verified this round: no)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Reef / bottom (zones: nearshore, offshore) |
| Overall confidence | low; season basis: estimate |
| Depth ft (min / core / max) | 5 / 20-200 / 500; confidence low |
| Water temp °F (min / best / max) | 66 / 72-86 / 90; cold kill -; confidence low |
| Weights | sst 0.1, front 0.05, depth 0.35, struct 0.5 |
| Structure | prefers coral_reef, patch_reef, hardbottom_polygon, rock, ledge, reef_modules; reach 0.75 nm |
| Temperature breaks | weight 0.05, any side |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Knocker rig (light); sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| hidden (rare) | occasional | occasional | occasional | hidden (rare) | hidden (rare) | hidden (rare) |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.2 | 0.2 | 0.2 | 0.2 | 0.1 | 0.1 | 0.1 |
| ECF | 0.3 | 0.3 | 0.3 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.3 | 0.3 |
| SE | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |
| KEYS | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 |
| SW | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 |
| BIGBEND | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| PAN | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |

NE: not shown; ECF: peak none; shown 5/12 months; SE: peak none; shown 12/12 months; KEYS: peak all year; SW: not shown; BIGBEND: not shown; PAN: not shown.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:**
  - Mostly sea urchins, then crabs (Caribbean study). ([Randall 1967](https://repository.library.noaa.gov/view/noaa/5496/noaa_5496_DS1.pdf) B)
- **What to look for:** no good source found yet.
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - May, Jun, Jul, Aug, Sep, Oct, Nov: SE: Deeper reef: survey divers saw them on 11% of dives past 80 ft and 1% inside 40 ft. ([Diver counts 2014-2024](https://www.ncei.noaa.gov/archive/accession/NCRMP-Fish-Florida) A)
  - May, Jun, Jul, Aug, Sep, Oct, Nov: KEYS: Scattered: survey divers saw them on 1-2% of dives. ([Diver counts 2014-2024](https://www.ncei.noaa.gov/archive/accession/NCRMP-Fish-Florida) A)
- **Water temperature:** no good source found yet.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 1.0, structure 0, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** A tropical reef fish; surface water of about 72-86°F suits it, but surface temperature says little about the bottom, so it counts only a little.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 20-200 ft of water.
- **structure:** Lives on coral and rocky reef and rubble and the sand edges next to them; spots near mapped structure score higher.
- **season:** Resident year-round, most common in the Keys and SE Florida.

**Forage:**
- all year: sea urchins, crabs, molluscs, brittle stars

### Techniques in the app

- all year, KEYS, SE (low): Small strong hooks with squid or shrimp on the bottom near reef and rubble.

**Release tip:** Use circle hooks and a dehooker, keep the fish in the water or handle it with wet hands, and release it quickly. Carry a descending device for fish from deeper water.

**Caveats:** Florida-specific science is lacking: the verified study is from the US Caribbean (maturity sizes only). Depth, temperature and seasons are best guesses.

**Rules-file sources:** [rivera2019](https://doi.org/10.1002/tafs.10124); `randall1967`

## Changes made to this fish

- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Added in the science round (rules v1.1) with sources.
- 2026-12-23 [#92](https://github.com/samhawkins29/hotspot-fishing-map/pull/92): Score now uses survey catches near the spot. Held-back rank: Southeast 0.66 -> 0.70. Helps only on reefs with a survey close by. Depth, season and other values unchanged.
- 2026-12-23 [#95](https://github.com/samhawkins29/hotspot-fishing-map/pull/95): Mapped reef and hard bottom areas now fill in the score (docs/ASSESSMENT-PAPERS.md). Southeast 0.66 -> 0.72, better than with survey catches, so it no longer uses them.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "queen_triggerfish"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `queen_triggerfish`
- Science summary (project files): `hotspots/science/species/queen_triggerfish.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_reef_offshore.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
