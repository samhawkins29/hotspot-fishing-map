# Atlantic sharpnose shark (*Rhizoprionodon terraenovae*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/atlantic_sharpnose_shark.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** The most common small coastal shark in the Gulf, over open sand and mud from the beaches out past 100 ft. Numbers peak in fall. Males and young fish are shallow; mature females are mostly deeper.

### Habitat and depth
- Northern Gulf longline catch rates (sharks per 100 hooks per hour, 1995-2008): 2.01 at 0-32 ft, 2.82 at 33-98 ft, and 5.22 deeper than 98 ft (0-9.9 m, 10-29.9 m, >30 m) [drymon2010].
- The paper's text says mid-depth catch rates beat deep ones in 2006-2008, which conflicts with the pooled numbers. The depth peak is therefore uncertain [drymon2010].
- Shallower than 33 ft (10 m), males outnumber females 2:1 and no shallow females were mature. Deep water held about 2.9 females per male, mostly mature [drymon2010].

### Water temperature
- Survey bottom temperatures ran from 56 °F (13.5 °C, Feb) to 89 °F (31.5 °C, Aug) in the shallow stratum, but no species temperature result was given [drymon2010].
- A cited hypothesis: sharpnose move offshore in summer to avoid heat and/or low oxygen [drymon2010].
- They leave inshore northern Gulf waters as water cools in late fall and return in spring [parsons2005, not verified this round].

### Structure and bottom type
- Open sand and mud bottom; also caught near reefs and rigs (unsourced). No structure preference in the app.

### Fronts, water color, current
- No evidence found.

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- Strongest along the Gulf coast (SW, BIGBEND, PAN) and in NE and ECF in warm months; lower in SE and KEYS (estimate).
- Fall peak in abundance [drymon2010]. In winter they shift deeper rather than leave, so winter weights stay above zero (estimate).

### Spawning (pupping)
- Pups are born nearshore in late May-June (unsourced, low confidence).

### Forage
- Small fish (anchovies, menhaden), shrimp and crabs (unsourced).

### Fishing implications
- Fall is the peak [drymon2010]. Shallow water mostly holds males and young fish; bigger mature females are more likely past about 100 ft [drymon2010].
- ID caution: Caribbean sharpnose looks similar and is prohibited [fwc2026sharks].

### What the app uses (new entry this round)
- Group: coastal_pelagic. Zones: nearshore, inshore, offshore.
- SST °F: min 59 / opt 70-86 / max 90 (low; survey range and memory, not a preference study).
- Depth ft: min 0 / opt 10-100 / max 330 (medium; [drymon2010]).
- Structure: none (open bottom).
- Pupping months 5, 6 (low).
- Season weights (Jan-Dec; estimates):
  - NE 0.2,0.2,0.3,0.6,0.9,1,1,1,1,0.8,0.4,0.2
  - ECF 0.3,0.3,0.5,0.7,0.9,1,1,1,1,0.8,0.5,0.3
  - SE 0.4,0.4,0.5,0.6,0.6,0.6,0.6,0.6,0.6,0.6,0.5,0.4
  - KEYS 0.3 all months
  - SW 0.5,0.5,0.7,0.9,1,1,1,1,1,1,0.8,0.6
  - BIGBEND 0.3,0.3,0.5,0.8,1,1,1,1,1,1,0.7,0.4
  - PAN 0.3,0.3,0.4,0.7,1,1,0.9,0.9,1,1,0.7,0.4
- Regulatory: not prohibited (harvestable) [fwc2026sharks; confirmed by backcheck2026]. Shore-based shark fishing requires the FWC shark permit; ID caution for the prohibited Caribbean sharpnose.

### Sources
- [drymon2010] Drymon JM, Powers SP, Dindo J, Dzwonkowski B, Henwood TA. 2010. Distributions of sharks across a continental shelf in the northern Gulf of Mexico. Mar Coast Fish 2:440-450. https://doi.org/10.1577/C09-061.1. (peer_reviewed; verified this round: yes)
- [parsons2005] Parsons GR, Hoffmayer ER. 2005. Seasonal changes in the distribution and relative abundance of the Atlantic sharpnose shark in the north central Gulf of Mexico. Copeia 2005(4):914-920. No URL. (peer_reviewed; verified this round: no)
- [fwc2026sharks] FWC, Recreational shark fishing regulations page (retrieved 2026-12-17/18). https://myfwc.com/fishing/saltwater/recreational/sharks/. (agency; verified this round: yes)
- [backcheck2026] Project back-check of citations and regulations, 2026-12-18 (BACKCHECK.md). (academic_other; verified this round: yes)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Nearshore (coastal pelagic) (zones: nearshore, inshore, offshore) |
| Overall confidence | low; season basis: estimate |
| Depth ft (min / core / max) | 0 / 10-100 / 330; confidence medium |
| Water temp °F (min / best / max) | 59 / 70-86 / 90; cold kill -; confidence low |
| Weights | sst 0.45, front 0.05, depth 0.5 |
| Temperature breaks | weight 0.05, any side |
| Spawning | May, Jun |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Shark cut-bait rig; sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| common | common | occasional | occasional | common | common | common |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.2 | 0.2 | 0.3 | 0.6 | 0.9 | 1 | 1 | 1 | 1 | 0.8 | 0.4 | 0.2 |
| ECF | 0.3 | 0.3 | 0.5 | 0.7 | 0.9 | 1 | 1 | 1 | 1 | 0.8 | 0.5 | 0.3 |
| SE | 0.4 | 0.4 | 0.5 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.5 | 0.4 |
| KEYS | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| SW | 0.5 | 0.5 | 0.7 | 0.9 | 1 | 1 | 1 | 1 | 1 | 1 | 0.8 | 0.6 |
| BIGBEND | 0.3 | 0.3 | 0.5 | 0.8 | 1 | 1 | 1 | 1 | 1 | 1 | 0.7 | 0.4 |
| PAN | 0.3 | 0.3 | 0.4 | 0.7 | 1 | 1 | 0.9 | 0.9 | 1 | 1 | 0.7 | 0.4 |

NE: peak May, Jun, Jul, Aug, Sep, Oct; shown 7/12 months; ECF: peak May, Jun, Jul, Aug, Sep, Oct; shown 9/12 months; SE: peak none; shown 9/12 months; KEYS: peak none; shown 12/12 months; SW: peak Apr, May, Jun, Jul, Aug, Sep, Oct, Nov; shown 12/12 months; BIGBEND: peak Apr, May, Jun, Jul, Aug, Sep, Oct; shown 9/12 months; PAN: peak May, Jun, Jul, Aug, Sep, Oct; shown 8/12 months.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:** no good source found yet.
- **What to look for:**
  - Northern Gulf surveys caught the most past 98 ft. Inside 33 ft they were mostly males. ([Drymon 2010](https://doi.org/10.1577/C09-061.1) A)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:** no good source found yet.
- **Water temperature:** no good source found yet.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0.9, depth 0.9, structure 0, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Comfortable in about 70-86°F water; in cool months they move deeper rather than leave.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 10-100 ft of water.
- **structure:** Not tied to bottom structure in this map.
- **season:** The most common small coastal shark in the Gulf; numbers peak in fall. Males and young fish are shallow; mature females are mostly deeper.

**Forage:**
- all year: small fish (anchovies, menhaden), shrimp, crabs

### Techniques in the app

- all year, all regions (low): Fish small pieces of cut bait on the bottom from beaches, piers and nearshore boats, using non-offset, non-stainless circle hooks.

**Release tip:** Keep sharks in the water, use non-offset, non-stainless circle hooks, and carry a cutter so you can cut the leader close to the hook if you cannot remove it safely. Check whether the species is prohibited before you fish.

**Caveats:** Depth comes from a northern Gulf longline survey, where the depth with the most fish is unclear (pooled catch rates highest deep, but the paper's text says mid-depth > deep in 2006-2008). The temperature range comes from the survey range and memory, not a preference study. Seasons are estimates.

**Rules note:** Not a prohibited species, but the prohibited Caribbean sharpnose looks very similar: if you cannot tell them apart, release it in the water. Shore-based shark fishing in Florida needs the free FWC shark permit; check FWC and HMS shark rules.

**Rules-file sources:** [drymon2010](https://doi.org/10.1577/C09-061.1); [parsons2005](https://doi.org/10.1643/0045-8511(2005)005[0914:SCITDA]2.0.CO;2); [fwc_sharks](https://myfwc.com/fishing/saltwater/recreational/sharks/); [backcheck2026](file:///mnt/project-files/hotspots/science/BACKCHECK.md)

## Changes made to this fish

- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Added in the science round (rules v1.1) with sources.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "atlantic_sharpnose_shark"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `atlantic_sharpnose_shark`
- Science summary (project files): `hotspots/science/species/atlantic_sharpnose_shark.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_sharks_inshore.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
