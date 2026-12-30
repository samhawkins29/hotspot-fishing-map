# Silk snapper (*Lutjanus vivanus*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

<!-- card:start -->
Same sections in every fish file, filled from `data/` by `tools/build_species_docs.py`. Do not edit here. Letters are source grades, A best ([SOURCE-RATINGS.md](../SOURCE-RATINGS.md)). "The app" means the value the score uses. Gaps are left open on purpose ([all gaps](GAPS.md)).

## Why it's there

### Bottom and structure

- Not only on rock: older studies also found them over mud bottom, grown fish most of all. ([Cummings 2003](https://sedarweb.org/docs/wpapers/SEDAR4_DW_07.pdf) B)
- Near the edge of the shelf, mostly in about 300 to 460 ft, with grown fish mainly over mud bottom. ([Cummings 2003](https://sedarweb.org/docs/wpapers/SEDAR4_DW_07.pdf) B)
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

- About half fish. The rest was small bottom animals. ([Cummings 2003](https://sedarweb.org/docs/wpapers/SEDAR4_DW_07.pdf) B)
- Fish and crustaceans. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/snapper/silk-snapper/) A)

### Stays put or follows

- **Gap:** no source graded C or better yet.

## What to look for

### Signs to look for

- Rocky ledges in very deep water, mostly off south Florida. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/snapper/silk-snapper/) A)
- At night they are reported to move up into shallower water to feed. ([Cummings 2003](https://sedarweb.org/docs/wpapers/SEDAR4_DW_07.pdf) B)

## How to catch it

### Rigs and tackle

- Rigs: Deep-drop dropper rig. Rods: Deep drop (electric). ([Florida Sportsman](https://floridasportsman.com/editorial/targeting-golden-tilefish/401888) C)

### Bait and lures

- Bait: Squid, Fresh barracuda, bonito or bluefish strips, 6-8 in. ([Florida Sportsman](https://floridasportsman.com/editorial/targeting-golden-tilefish/401888) C)

### How to fish it

- SE: Drift ledges in 300-750 ft with a two-hook rig. Most of the snapper take the upper hook, a captain says. ([Capt. Mike Genoun](https://www.youtube.com/watch?v=gXe_1fNz4ZE) C)
- Shelf-edge drop-off, multi-hook rigs with squid. ([Florida Sportsman](https://floridasportsman.com/editorial/targeting-golden-tilefish/401888) C)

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

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/silk_snapper.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** A deep-drop snapper of the shelf edge and upper slope, about 300-650 ft. Look for rocky drop-offs and ledges along the SE Florida and Keys shelf edge and on deep Gulf ledges. They are often caught at night.

### Habitat and depth
- Rocky shelf-edge and upper-slope bottom at about 300-790 ft (90-240 m), rising shallower at night [allen1985, not verified this round].
- In Puerto Rico silk snapper were the historical main deep-water snapper target, and many snappers there are taken deeper than about 650 ft (200 m) [williams2024; no silk-specific depth given].
- Florida: taken on deep Gulf ledges at about 300-600 ft (unsourced).

### Water temperature
- No study found. The fish live well below the surface layer, so SST says little about where they are. The app should not score on SST.

### Structure and bottom type
- Shelf-edge rock, ledges and drop-offs [allen1985, not verified].

### Fronts, water color, current
- No evidence found.

### Where and when in Florida
- Best in KEYS and SE, where deep water is close to shore; present along the shelf edge in NE, ECF and the Gulf (SW, BIGBEND, PAN) (unsourced estimate).
- Resident year-round; the season weights reflect range and access.

### Spawning
- Caribbean: year-round, with spring and fall peaks [allen1985, not verified]. No Florida study.

### Forage
- Fish, shrimp, crabs, squid and salps (pelagic urochordates) [allen1985, not verified].

### Fishing implications
- Night or deep-drop fishing on shelf-edge ledges in the 300-650 ft band is the logical approach (inference from [allen1985]; Florida pattern unsourced).

### Sources
- [allen1985] Allen GR. 1985. FAO Species Catalogue Vol 6: Snappers of the world. FAO, Rome. No URL. (agency; verified this round: no)
- [williams2024] Williams SM, Prada C, Beltrán DM. 2024. Prey diversity in the deep ocean: metabarcoding feeding ecology of the commercially important queen snapper in the US Caribbean. Front Mar Sci 11:1409336. https://doi.org/10.3389/fmars.2024.1409336. (peer_reviewed; verified this round: yes, context only)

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
| Depth ft (min / core / max) | 200 / 300-650 / 800; confidence medium |
| Water temp | not used for scoring (deep or bottom fish) |
| Weights | depth 0.6, struct 0.15, slope 0.25 |
| Structure | prefers ledge, rock, hardbottom_polygon; reach 0.75 nm |
| Drop-off term | shelf_break weight 0.25 |
| Spawning | Mar, Apr, May, Sep, Oct |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Deep-drop dropper rig; sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| occasional | occasional | occasional | occasional | occasional | hidden (rare) | occasional |

### Season by region (0-1, biology not legal season; under 0.4 is hidden, under 0.6 shows as a slow month)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.3 | 0.3 | 0.3 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.3 | 0.3 |
| ECF | 0.4 | 0.4 | 0.4 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.4 | 0.4 |
| SE | 0.6 | 0.6 | 0.6 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.6 | 0.6 |
| KEYS | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 |
| SW | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| BIGBEND | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 | 0.2 |
| PAN | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |

NE: peak none; shown 7/12 months; ECF: peak none; shown 7/12 months; SE: peak none; shown 12/12 months; KEYS: peak all year; SW: peak none; shown 12/12 months; BIGBEND: not shown; PAN: peak none; shown 12/12 months.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 0, structure 0, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** A deep bottom fish, so surface temperature is not used.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 300-650 ft of water.
- **structure:** Lives on rocky drop-offs and ledges at the shelf edge; the little mapped structure this deep adds to the score.
- **season:** Resident year-round; most accessible along the SE Florida and Keys shelf edge, also on deep Gulf ledges.
- **slope:** The shelf edge, where the bottom starts dropping off, is a gathering line; water near it scores higher.

**Forage:**
- all year: small fish, shrimp, crabs, squid, salps

### Techniques in the app

- all year, SE, KEYS (low): Deep-drop multi-hook rigs baited with squid or cut fish on the shelf-edge drop-off, often at night.

**Release tip:** Fish from this depth rarely survive release. Plan to keep only what you may legally keep and stop when you reach it. If you must release one, a descending device gives it the best chance.

**Caveats:** Depth comes from the FAO snapper catalogue (not re-checked); Florida patterns are estimates not yet tied to a source. Surface temperature is not used. Seasons reflect range, not migration. Structure at 300-650 ft is poorly mapped.

**Rules-file sources:** `allen1985`; [williams2024](https://doi.org/10.3389/fmars.2024.1409336)

## Changes made to this fish

- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Added in the science round (rules v1.1) with sources.
- 2026-12-28 [#181](https://github.com/samhawkins29/hotspot-fishing-map/pull/181): What it eats: new food web entry from stomach studies, checked by a second reader. Bait was tested on held-back catches and moves no score. Why and sources: tools/bait_2026_12/README.md.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "silk_snapper"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `silk_snapper`
- Science summary (project files): `hotspots/science/species/silk_snapper.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_reef_offshore.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
