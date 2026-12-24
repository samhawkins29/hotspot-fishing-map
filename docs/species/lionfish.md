# Lionfish (invasive) (*Pterois volitans / P. miles*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/lionfish.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Invasive and found on almost any hard structure statewide, from shallow reefs out to the shelf edge and deeper. They are densest on artificial reefs and wrecks. Cold bottom water (below about 61 °F) shuts down feeding in the north.

### Habitat and depth
- The predicted overwintering range covers the SE US shelf, out to the shelf break at about 650 ft (200 m) [kimball2004].
- Recorded deeper than about 1,000 ft (300 m) on mesophotic and deep reefs (unsourced, from the research agent's memory).

### Water temperature
- Lab tests: chronic lethal minimum 50.0 °F (10.0 °C); feeding stops at 61.0 °F (16.1 °C). Neither acclimation temperature nor cooling rate changed these limits [kimball2004].
- The inshore limit follows the mean 53.6 °F (12 °C) winter isotherm. Temperature does not limit lionfish south of Miami, in the Gulf or in the Caribbean [kimball2004].
- Bottom temperature matters more than SST for this species.
- Back-check note: the paper's existence was confirmed, but these numbers were not re-read by the back-checker. The research agent read them on a fetched page [backcheck2026].

### Structure and bottom type
- All hard structure. Densities are much higher on artificial reefs than on natural reef in the northern Gulf [dahl2014, not verified this round].

### Fronts, water color, current
- No evidence found.

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- Year-round in all regions [kimball2004]. Slightly lower winter weights in NE, BIGBEND and PAN, where inshore bottom water can approach the 61 °F feeding limit (estimate).
- Occasionally inshore in SE and KEYS canals and bays (estimate).

### Spawning
- Year-round, every few days [morris2009, not verified].

### Forage
- Generalist fish-eater: gobies, wrasses, juvenile snapper and grouper, and shrimp [morris2009, not verified].

### Fishing implications
- Artificial reefs and wrecks are the best bet for numbers [dahl2014]. Spearing is a common removal method.
- Venomous spines: handle with care. Ciguatera risk is reported as low but not zero (unsourced).

### What the app uses (new entry this round)
- Group: reef_bottom. Zones: nearshore, offshore (occasionally inshore in SE/KEYS).
- SST °F: lethal_min 50.0 / min 61.0 [kimball2004] / opt 72-86 / max 90 (upper values are estimates). Lower bound: high confidence.
- Depth ft: min 3 / opt 40-300 / max 1,000 (medium).
- Structure: reef_modules, concrete, vessel, metal, charted_wreck, wellhead, ledge, rock, hardbottom_polygon, coral_reef, patch_reef, obstruction.
- Spawning months 1-12.
- Season weights (Jan-Dec; estimates):
  - NE 0.6,0.6,0.6,0.7,0.8,0.9,0.9,0.9,0.9,0.8,0.7,0.6
  - ECF 0.8,0.8,0.8,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.8,0.8
  - SE 0.9 all months
  - KEYS 0.9 all months
  - SW 0.8,0.8,0.8,0.9,0.9,0.9,0.9,0.9,0.9,0.9,0.8,0.8
  - BIGBEND 0.6,0.6,0.6,0.7,0.8,0.8,0.8,0.8,0.8,0.8,0.7,0.6
  - PAN 0.7,0.7,0.7,0.8,0.9,0.9,0.9,0.9,0.9,0.9,0.8,0.7
- Regulatory: invasive, harvest encouraged (FWC promotes removal). Not re-checked this round [backcheck2026].

### Sources
- [kimball2004] Kimball ME, Miller JM, Whitfield PE, Hare JA. 2004. Thermal tolerance and potential distribution of invasive lionfish (Pterois volitans/miles complex) on the east coast of the United States. Mar Ecol Prog Ser 283:269-278. https://doi.org/10.3354/meps283269. (peer_reviewed; verified this round: yes)
- [dahl2014] Dahl KA, Patterson WF III. 2014. Habitat-specific density and diet of rapidly expanding invasive red lionfish, Pterois volitans, populations in the northern Gulf of Mexico. PLoS ONE 9(8):e105852. No URL recorded. (peer_reviewed; verified this round: no)
- [morris2009] Morris JA Jr, Akins JL. 2009. Feeding ecology of invasive lionfish (Pterois volitans) in the Bahamian archipelago. Environ Biol Fishes 86:389-398. No URL. (peer_reviewed; verified this round: no)
- [backcheck2026] Project back-check of citations and regulations, 2026-12-18 (BACKCHECK.md). (academic_other; verified this round: yes)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Reef / bottom (zones: nearshore, offshore) |
| Overall confidence | medium; season basis: estimate |
| Depth ft (min / core / max) | 3 / 40-300 / 1000; confidence medium |
| Water temp °F (min / best / max) | 61 / 72-86 / 90; cold kill 50; confidence medium |
| Weights | sst 0.1, depth 0.35, struct 0.55 |
| Structure | prefers reef_modules, concrete, vessel, metal, charted_wreck, wellhead, ledge, rock, hardbottom_polygon, coral_reef, patch_reef, obstruction; reach 0.5 nm |
| Spawning | all year |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Jig head and shrimp (reef); typical practice (no source checked yet) (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| common | common | common | common | common | occasional | common |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.6 | 0.6 | 0.6 | 0.7 | 0.8 | 0.9 | 0.9 | 0.9 | 0.9 | 0.8 | 0.7 | 0.6 |
| ECF | 0.8 | 0.8 | 0.8 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.8 | 0.8 |
| SE | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 |
| KEYS | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 |
| SW | 0.8 | 0.8 | 0.8 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.8 | 0.8 |
| BIGBEND | 0.6 | 0.6 | 0.6 | 0.7 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.7 | 0.6 |
| PAN | 0.7 | 0.7 | 0.7 | 0.8 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.8 | 0.7 |

NE: peak May, Jun, Jul, Aug, Sep, Oct; shown 12/12 months; ECF: peak all year; SE: peak all year; KEYS: peak all year; SW: peak all year; BIGBEND: peak May, Jun, Jul, Aug, Sep, Oct; shown 12/12 months; PAN: peak Apr, May, Jun, Jul, Aug, Sep, Oct, Nov; shown 12/12 months.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:**
  - Small reef fish on natural reef. On artificial reefs, also small bottom fish, jacks, scads, shrimp and crabs. ([Dahl 2014](https://doi.org/10.1371/journal.pone.0105852) A)
- **What to look for:**
  - Artificial reefs. In the northern Gulf they held about 30 times more lionfish than natural reef. ([Dahl 2014](https://doi.org/10.1371/journal.pone.0105852) A)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - May, Jun, Jul, Aug, Sep, Oct, Nov: SE, KEYS: Past 60 ft: survey divers saw them on 15-24% of dives there and 2% inside 20 ft. ([Diver counts 2014-2024](https://www.ncei.noaa.gov/archive/accession/NCRMP-Fish-Florida) A)
- **Water temperature:**
  - They stop eating at about 61°F and die near 50°F. ([Kimball 2004](https://doi.org/10.3354/meps283269) A)

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0.9, depth 1.0, structure 0, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Stops feeding below about 61°F and dies near 50°F (lab study); bottom temperature matters more than the surface, so it counts only a little.
- **front:** Temperature breaks are not used for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 40-300 ft of water.
- **structure:** Found on almost any hard structure and densest on artificial reefs and wrecks; spots near mapped structure score higher.
- **season:** Resident year-round statewide; in the north, cold bottom water in winter slows feeding.

**Forage:**
- all year: small reef fish (gobies, wrasses, juvenile snapper and grouper), shrimp, crabs

### Techniques in the app

- all year, all regions (low): Divers remove most lionfish with pole spears; on hook and line they are an occasional catch on small baits near wrecks and reefs.

**Release tip:** Invasive: removal is encouraged, so do not release it. The spines are venomous: use puncture-resistant gloves or a containment tube, and if stung soak the wound in hot (not scalding) water and seek medical care if symptoms are severe.

**Caveats:** The cold limits (50°F lethal, 61°F feeding stops) come from a verified lab study; the map applies them to surface temperature, which is only a proxy for bottom water. Depth to 1,000 ft is partly an estimate not yet tied to a source. Seasons are estimates. Ciguatera risk is reported as low but not zero. Regulatory status was not re-checked this round.

**Rules note:** Invasive species: FWC encourages removal, including by spearfishing. Check current FWC rules on gear and on areas where spearfishing is limited.

**Rules-file sources:** [kimball2004](https://doi.org/10.3354/meps283269); [dahl2014](https://doi.org/10.1371/journal.pone.0105852); `morris2009`; [backcheck2026](file:///mnt/project-files/hotspots/science/BACKCHECK.md)

## Changes made to this fish

- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Added in the science round (rules v1.1) with sources.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "lionfish"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `lionfish`
- Science summary (project files): `hotspots/science/species/lionfish.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_reef_offshore.md`
  - `hotspots/science/BACKCHECK.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
