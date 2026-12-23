# French grunt (*Haemulon flavolineatum*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/french_grunt.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Abundant small grunt that schools on Keys coral reefs and ledges in about 10-60 ft. Mostly caught as bycatch. It feeds on sand and grass next to the reef at night.

### Habitat and depth
- Large schools over rocky bottom, coral reefs, under ledges and near elkhorn coral; juveniles in seagrass in bays and lagoons [flmnh_frenchgrunt].
- Shallow water down to about 197 ft (60 m) [flmnh_frenchgrunt].

### Water temperature
- No thermal study found. The app range is an estimate for a tropical reef fish.

### Structure and bottom type
- Coral heads, ledges and rocky reef by day; nearby sand flats and seagrass at night [flmnh_frenchgrunt].

### Fronts, water color, current
- No evidence found.

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- Range reaches South Carolina and the northern Gulf [flmnh_frenchgrunt], but in Florida it is mainly a Keys reef fish.
- Listed in Biscayne creel angler preferences but not counted separately; unidentified grunts were 7.3% of landings [bnp_creel].
- Frequently seen on FKNMS reef surveys [noaa_fknms_reeffish, not verified this round].
- Common in KEYS, occasional in SE, rare elsewhere (tiers are estimates).

### Spawning
- Little is known. Eggs are pelagic and larvae drift about 15 days [flmnh_frenchgrunt].
- Females mature at about 6.3 in (16 cm) [flmnh_frenchgrunt].

### Forage
- Small crustaceans, worms and molluscs, taken at night on sand and grass near reefs [flmnh_frenchgrunt].

### Fishing implications
- Expect them on almost any shallow Keys reef. Small hooks and small baits are needed.
- Night feeding means the sand and grass edges of reefs are worth fishing at dusk (inference from [flmnh_frenchgrunt]).

### What the app uses (new entry this round)
- Group: reef_bottom. Zones: nearshore, offshore.
- SST °F: min 64 / opt 74-86 / max 90 (estimate, low confidence).
- Depth ft: min 3 / opt 10-60 / max 200 (medium).
- Structure: patch_reef, coral_reef, ledge, rock, hardbottom_polygon, charted_coral_bottom, charted_hard_bottom, reef_modules, concrete, vessel, shipwreck, charted_wreck.
- Spawning months: unknown.
- Season weights (Jan-Dec; SE and KEYS from regional tiers plus judgment, others rare):
  - NE 0,0,0,0,0,0,0,0,0,0,0,0
  - ECF 0,0,0,0,0.1,0.1,0.1,0.1,0.1,0,0,0
  - SE 0.5,0.5,0.5,0.6,0.7,0.7,0.7,0.7,0.7,0.6,0.6,0.5
  - KEYS 0.9,0.9,0.9,1,1,1,1,1,1,1,0.9,0.9
  - SW 0.05,0.05,0.05,0.1,0.15,0.15,0.15,0.15,0.15,0.1,0.05,0.05
  - BIGBEND 0,0,0,0,0,0,0,0,0,0,0,0
  - PAN 0,0,0,0,0,0,0,0,0,0,0,0
- Regulatory: not prohibited (status only).

### Sources
- [flmnh_frenchgrunt] Florida Museum of Natural History, Discover Fishes: French grunt (Haemulon flavolineatum) species profile. https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/haemulon-flavolineatum (academic_other; verified this round: yes)
- [bnp_creel] Recreational Fisheries in Biscayne National Park, Florida, 1976-1991 (NPS/NOAA creel survey report). https://corpora.tika.apache.org/base/docs/govdocs1/371/371195.pdf (agency; verified this round: yes)
- [noaa_fknms_reeffish] NOAA Sanctuaries: Distribution and sighting frequency of reef fishes in the Florida Keys National Marine Sanctuary (Jeffrey et al.). https://sanctuaries.noaa.gov/science/conservation/reeffish.html (agency; verified this round: no)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Reef / bottom (zones: nearshore, offshore) |
| Overall confidence | low; season basis: mixed |
| Depth ft (min / core / max) | 3 / 10-60 / 200; confidence medium |
| Water temp °F (min / best / max) | 64 / 74-86 / 90; cold kill -; confidence low |
| Weights | sst 0.1, front 0.05, depth 0.35, struct 0.5 |
| Structure | prefers patch_reef, coral_reef, ledge, rock, hardbottom_polygon, charted_coral_bottom, charted_hard_bottom, reef_modules, concrete, vessel, shipwreck, charted_wreck; reach 0.5 nm |
| Temperature breaks | weight 0.05, any side |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Chicken (two-hook dropper) rig, Knocker rig (light); typical practice (no source checked yet) (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| hidden (rare) | hidden (rare) | occasional | common | hidden (rare) | hidden (rare) | hidden (rare) |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| ECF | 0 | 0 | 0 | 0 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0 | 0 | 0 |
| SE | 0.5 | 0.5 | 0.5 | 0.6 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.6 | 0.6 | 0.5 |
| KEYS | 0.9 | 0.9 | 0.9 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 0.9 | 0.9 |
| SW | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| BIGBEND | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| PAN | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

NE: not shown; ECF: not shown; SE: peak none; shown 12/12 months; KEYS: peak all year; SW: not shown; BIGBEND: not shown; PAN: not shown.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:**
  - Small crabs, shrimp, worms and clams, taken at night on sand and grass. ([Florida Museum](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/haemulon-flavolineatum) B)
- **What to look for:**
  - Schools under ledges and around coral by day. ([Florida Museum](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/haemulon-flavolineatum) B)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - May, Jun, Jul, Aug, Sep, Oct, Nov: KEYS: Reefs at every depth: survey divers saw them on 30-51% of dives. ([Diver counts 2014-2024](https://www.ncei.noaa.gov/archive/accession/NCRMP-Fish-Florida) A)
  - May, Jun, Jul, Aug, Sep, Oct, Nov: SE: Inside 40 ft: survey divers saw them on 46% of dives there and under 10% past 60 ft. ([Diver counts 2014-2024](https://www.ncei.noaa.gov/archive/accession/NCRMP-Fish-Florida) A)
- **Water temperature:** no good source found yet.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 1.0, structure 0.75, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Surface water of about 74-86°F suits them; surface temperature says little about the bottom, so it counts only a little.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 10-60 ft of water, but reported down to about 200 ft.
- **structure:** Schools tight to coral heads, ledges and rocky reef by day; spots near mapped reef score higher.
- **season:** Year-round and abundant on Keys reefs; less common in SE Florida and rare elsewhere in the state.

**Forage:**
- all year: small crabs and shrimp, worms, small molluscs

### Techniques in the app

- all year, SE, KEYS (low): Mostly caught as bycatch on shallow reefs and ledges. Small hooks and bits of shrimp or squid on the bottom will catch them; they also make good live bait for larger reef fish where that is allowed.

**Release tip:** Use circle hooks and a dehooker, keep the fish in the water or handle it with wet hands, and release it quickly.

**Caveats:** A small fish that is usually bycatch, so catch data are poor; Biscayne creel counts lump it with unidentified grunts. No temperature or Florida spawning study found. Seasons are tiers plus judgment.

**Rules-file sources:** [flmnh_frenchgrunt](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/haemulon-flavolineatum); [bnp_creel](https://corpora.tika.apache.org/base/docs/govdocs1/371/371195.pdf); [noaa_fknms_reeffish](https://sanctuaries.noaa.gov/science/conservation/reeffish.html)

## Changes made to this fish

- 2026-12-23 [#92](https://github.com/samhawkins29/hotspot-fishing-map/pull/92): Score now uses survey catches near the spot. Held-back rank: Southeast 0.45 -> 0.53; Keys 0.60 -> 0.65. Helps only on reefs with a survey close by. Depth, season and other values unchanged.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "french_grunt"` (source of truth)
- Science summary (project files): `hotspots/science/species/french_grunt.md`
- No other project-files evidence mentions this fish by name.
<!-- live:end -->
