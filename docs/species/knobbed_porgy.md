# Knobbed porgy (*Calamus nodosus*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/knobbed_porgy.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Fish ledges and hard bottom in about 60-180 ft (estimate). Most common off NE Florida; trap surveys find them mostly in deeper water in the north.

### Habitat and depth
- Coastal hard bottom from North Carolina to south Florida and the whole Gulf [fwc_knobbedporgy].
- No depth numbers found this round; SERFS trap catches (survey depth about 46-360 ft) are mostly in deeper water [serfs_trends2025].

### Water temperature
- No evidence found.

### Structure and bottom type
- Hard bottom [fwc_knobbedporgy].

### Fronts, water color, current
- No evidence found.

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- Catches centered in the north of the SE US survey area, limited in the south; below long-term mean [serfs_trends2025].
- Treated as occasional in the Gulf (regional research notes, estimate).

### Spawning
- Ripe females February-April, April peak [burton2019]. The abstract as read ties these to Florida Keys fish.

### Forage
- Mainly invertebrates [fwc_knobbedporgy].

### Fishing implications
- Deeper ledges off NE Florida are the best bet.
- Late winter to spring is spawning time.

### What the app uses (new entry this round)
- Group: reef_bottom. Zones: nearshore, offshore.
- SST °F: min 55 / opt 64-82 / max 88 (low confidence).
- Depth ft: min 30 / opt 60-180 / max 330 (low).
- Structure: ledge, hardbottom_polygon, rock, patch_reef, reef_modules, concrete, vessel, charted_hard_bottom, charted_rock_bottom, survey_hardbottom_station, charted_wreck, shipwreck, fish_haven.
- Spawning months 2,3,4,5.
- Season weights (Jan-Dec; estimates):
  - NE 0.8,0.8,0.9,1,1,0.9,0.9,0.9,0.9,0.9,0.8,0.8
  - ECF 0.5,0.5,0.6,0.7,0.7,0.6,0.6,0.6,0.6,0.6,0.5,0.5
  - SE 0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2
  - KEYS 0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2,0.2
  - SW 0.5,0.5,0.6,0.7,0.7,0.6,0.6,0.6,0.6,0.6,0.5,0.5
  - BIGBEND 0.5,0.5,0.6,0.7,0.7,0.6,0.6,0.6,0.6,0.6,0.5,0.5
  - PAN 0.5,0.5,0.6,0.7,0.7,0.6,0.6,0.6,0.6,0.6,0.5,0.5
- Regulatory: none flagged (FWC profile shows no prohibited status).

### Sources
- [fwc_knobbedporgy] Florida Fish and Wildlife Conservation Commission. Saltwater species profile: Knobbed porgy, Calamus nodosus. https://myfwc.com/wildlifehabitats/profiles/saltwater/porgy/knobbed-porgy/. (agency; verified this round: yes)
- [burton2019] Burton ML, Potts JC, Poholek AJ, Ostrowski A, Page J. 2019. Age, growth, natural mortality, and reproductive seasonality of knobbed porgy from southeastern United States waters. Marine and Coastal Fisheries 11(2):231-245. https://doi.org/10.1002/mcf2.10074 https://repository.library.noaa.gov/view/noaa/51777. (peer_reviewed; verified this round: yes (abstract page only))
- [serfs_trends2025] Finch MW, Vecchio JL, Bacheler NM, Smart TI. 2025. Reef fish trends in relative abundance from the Southeast Reef Fish Chevron Trap Survey (1990-2019, 2021-2024). MARMAP/SEAMAP-SA Reef Fish Survey Tech Rep 2025-002, SCDNR (SAFMC briefing document; authors ask that it not be cited without permission, so used only for broad distribution notes). https://safmc.net/documents/7a_serfs_trends_report_1990-2024_final-pdf. (agency; verified this round: yes)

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
| Depth ft (min / core / max) | 30 / 60-180 / 330; confidence low |
| Water temp °F (min / best / max) | 55 / 64-82 / 88; cold kill -; confidence low |
| Weights | sst 0.1, front 0.05, depth 0.4, struct 0.45 |
| Structure | prefers ledge, hardbottom_polygon, rock, patch_reef, reef_modules, concrete, vessel, charted_hard_bottom, charted_rock_bottom, survey_hardbottom_station, charted_wreck, shipwreck, fish_haven; reach 0.75 nm |
| Temperature breaks | weight 0.05, any side |
| Spawning | Mar, Apr, May, Jun, Jul |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Chicken (two-hook dropper) rig, Knocker rig (light); typical practice (no source checked yet) (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| common | occasional | hidden (rare) | hidden (rare) | occasional | occasional | occasional |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.8 | 0.8 | 0.9 | 1 | 1 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.8 | 0.8 |
| ECF | 0.5 | 0.5 | 0.6 | 0.7 | 0.7 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.5 | 0.5 |
| SE | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 |
| KEYS | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 |
| SW | 0.5 | 0.5 | 0.6 | 0.7 | 0.7 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.5 | 0.5 |
| BIGBEND | 0.5 | 0.5 | 0.6 | 0.7 | 0.7 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.5 | 0.5 |
| PAN | 0.5 | 0.5 | 0.6 | 0.7 | 0.7 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.5 | 0.5 |

NE: peak all year; ECF: peak none; shown 12/12 months; SE: not shown; KEYS: not shown; SW: peak none; shown 12/12 months; BIGBEND: peak none; shown 12/12 months; PAN: peak none; shown 12/12 months.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:**
  - Mainly bottom animals without backbones. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/porgy/knobbed-porgy/) A)
- **What to look for:**
  - Hard bottom near the coast. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/porgy/knobbed-porgy/) A)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - Apr, May: NE, ECF: Peak spawning, about 150-195 ft off the Carolinas and Georgia. ([Sedberry 2006](https://sedarweb.org/documents/s24rd37-spawning-locations-for-atlantic-reef-fishes-off-the-southeastern-u-s/) A)
- **Water temperature:** no good source found yet.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 0.95, structure 0.8, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** No temperature study found; surface water of about 64-82°F is a best guess.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Best guess core of about 60-180 ft, in the deeper part of reef trap surveys.
- **structure:** Lives on hard bottom; spots near ledges and live bottom score higher.
- **season:** Common off NE Florida, occasional elsewhere on the Atlantic and Gulf coasts, rare in SE Florida and the Keys. Present all year.

**Forage:**
- all year: crabs, shrimp, small molluscs, sea urchins and other bottom invertebrates

### Techniques in the app

- all year, all regions (low): Anchor on ledges and live bottom in 60-180 ft and fish squid, shrimp or cut bait on the bottom with small, strong hooks. Often caught with black sea bass and other porgies.

**Release tip:** Use circle hooks and a dehooker, keep the fish in the water or handle it with wet hands, and release it quickly. Carry a descending device for fish from deeper water.

**Caveats:** No depth numbers found this round; the depth range is an estimate built from the SERFS note that catches are in deeper water (survey covers about 46-360 ft). Spawning comes from a study abstract only. The study's Keys samples hint the fish may be more common in the Keys than the 'rare' tier says. No temperature data. Seasons are estimates.

**Rules-file sources:** [fwc_knobbedporgy](https://myfwc.com/wildlifehabitats/profiles/saltwater/porgy/knobbed-porgy/); [burton2019](https://repository.library.noaa.gov/view/noaa/51777); [serfs_trends2025](https://safmc.net/documents/7a_serfs_trends_report_1990-2024_final-pdf); [sedberry2006](https://sedarweb.org/documents/s24rd37-spawning-locations-for-atlantic-reef-fishes-off-the-southeastern-u-s/)

## Changes made to this fish

- 2026-12-23 [#95](https://github.com/samhawkins29/hotspot-fishing-map/pull/95): Spawning months 2-5 -> 3-7 (peak April-May). Why: Sedberry 2006.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "knobbed_porgy"` (source of truth)
- Science summary (project files): `hotspots/science/species/knobbed_porgy.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_reef_offshore.md`
<!-- live:end -->
