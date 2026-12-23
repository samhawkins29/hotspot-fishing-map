# White margate (*Haemulon album*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/margate.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** The largest grunt. Fish the sand edges of Keys patch reefs and wrecks, about 15-90 ft, especially late in the day and at night. Year-round in the Keys; less common in SE Florida.

### Habitat and depth
- Seagrass beds, sand flats, coral reefs and wrecks [fishbase_margate].
- FishBase gives 66-197 ft (20-60 m) [fishbase_margate]. Keys anglers report them on shallower patch reefs (not verified), so the app widens the optimal range to 15-90 ft (estimate).

### Water temperature
- No thermal study found. The app range is an estimate for a tropical reef fish.

### Structure and bottom type
- Reefs and wrecks next to sand and grass; it roots in the sand for buried animals [fishbase_margate].

### Fronts, water color, current
- No evidence found.

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- Range starts at the Florida Keys and runs south to Brazil [fishbase_margate].
- The Biscayne creel survey lists a 'Margate' row that may lump species [bnp_creel].
- Common in KEYS, occasional in SE, rare elsewhere (tiers are estimates).

### Spawning
- Pairs up to breed and lays eggs; first maturity at about 12 in (30.5 cm) [fishbase_margate].
- No timing data found for Florida.

### Forage
- Bottom invertebrates dug from the sand, such as peanut worms and heart urchins [fishbase_margate].

### Fishing implications
- Anchor where reef meets sand, chum, and fish bait on the bottom (estimate based on its sand-feeding habit).
- Big fish run up to about 31 in (79 cm) and 15 lb (7.1 kg) [fishbase_margate]; heavier tackle than for other grunts helps.

### What the app uses (new entry this round)
- Group: reef_bottom. Zones: nearshore, offshore.
- SST °F: min 64 / opt 74-86 / max 90 (estimate, low confidence).
- Depth ft: min 5 / opt 15-90 / max 200 (low).
- Structure: patch_reef, coral_reef, ledge, rock, hardbottom_polygon, charted_coral_bottom, charted_hard_bottom, reef_modules, concrete, vessel, shipwreck, charted_wreck, unverified_reef_site.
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
- [fishbase_margate] FishBase species summary: Haemulon album, White margate. https://www.fishbase.se/summary/1126 (academic_other; verified this round: yes)
- [bnp_creel] Recreational Fisheries in Biscayne National Park, Florida, 1976-1991 (NPS/NOAA creel survey report). https://corpora.tika.apache.org/base/docs/govdocs1/371/371195.pdf (agency; verified this round: yes)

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
| Depth ft (min / core / max) | 5 / 15-90 / 200; confidence low |
| Water temp °F (min / best / max) | 64 / 74-86 / 90; cold kill -; confidence low |
| Weights | sst 0.1, front 0.05, depth 0.35, struct 0.5 |
| Structure | prefers patch_reef, coral_reef, ledge, rock, hardbottom_polygon, charted_coral_bottom, charted_hard_bottom, reef_modules, concrete, vessel, shipwreck, charted_wreck, unverified_reef_site; reach 0.5 nm |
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
  - Worms, urchins and crabs dug out of the sand. ([FishBase](https://www.fishbase.se/summary/1126) C)
- **What to look for:**
  - Reefs and wrecks with sand and grass beside them. ([FishBase](https://www.fishbase.se/summary/1126) C)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - May, Jun, Jul, Aug, Sep, Oct, Nov: KEYS: Past 40 ft: survey divers saw them on 4-6% of dives. ([Diver counts 2014-2024](https://www.ncei.noaa.gov/archive/accession/NCRMP-Fish-Florida) A)
- **Water temperature:** no good source found yet.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 1.0, structure 0.55, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Surface water of about 74-86°F suits them; surface temperature says little about the bottom, so it counts only a little.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 15-90 ft of water; reported to about 200 ft.
- **structure:** Stays near reefs and wrecks but feeds on the sand and grass beside them; spots near mapped reef score higher.
- **season:** Year-round in the Keys and less common in SE Florida. Rare elsewhere in Florida.

**Forage:**
- all year: buried worms (peanut worms), heart urchins, crabs and shrimp, small molluscs

### Techniques in the app

- all year, SE, KEYS (low): Anchor near the sand edge of a patch reef or wreck, chum, and fish shrimp, squid or cut fish on the bottom. Late afternoon into night is best.

**Release tip:** Use circle hooks and a dehooker, keep the fish in the water or handle it with wet hands, and release it quickly. Carry a descending device for fish from deeper water.

**Caveats:** Evidence is thin. FishBase gives 66-197 ft (20-60 m), which looks deep for Keys patch reefs where anglers catch them shallower, so the optimal depth is widened by judgment. The Biscayne creel 'Margate' row may lump white and black margate. No temperature or Florida spawning data. Seasons are tiers plus judgment.

**Rules-file sources:** [fishbase_margate](https://www.fishbase.se/summary/1126); [bnp_creel](https://corpora.tika.apache.org/base/docs/govdocs1/371/371195.pdf)

## Changes made to this fish

- 2026-12-23 [#92](https://github.com/samhawkins29/hotspot-fishing-map/pull/92): Score now uses survey catches near the spot. Held-back rank: Keys 0.40 -> 0.56. Helps only on reefs with a survey close by. Depth, season and other values unchanged.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "margate"` (source of truth)
- Science summary (project files): `hotspots/science/species/margate.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_reef_offshore.md`
<!-- live:end -->
