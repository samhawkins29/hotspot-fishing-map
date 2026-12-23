# Scamp (*Mycteroperca phenax*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/scamp.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Scamp are a deeper ledge grouper. Most are caught at 131-262 ft on ledges, high-relief hard bottom and Oculina reefs [gsmfc_scamp]. In spring they spawn on the most complex shelf-edge sites, including the Jacksonville and St. Augustine Scarps and Sebastian Pinnacles off Florida [safmc_spawn].

- Food web, 2026-12-23: Mostly fish, some squid and crabs. Seen hunting tomtates and scad under jacks. (Carolinas stomachs and reef video.) Follows its food? Lives on its ledge, but takes bait that jacks drive down to it. [docs/FOOD-WEB.md]

### Habitat and depth
- Survey check, 2026-12-22: most SERFS and MARMAP trap catches off NE and east-central Florida came from past 140 ft, with a few at 70-85 ft; Bacheler 2016 agrees it is a deeper fish. [tools/reef_survey_2026_12/README.md]
- Adults at 39-620 ft (12-189 m), most caught at 131-262 ft (40-80 m) [gsmfc_scamp]. Juveniles at 39-108 ft (12-33 m) on inshore hard bottom.
- SE US video: deeper, with a strong hard-bottom link. Substrate highly significant and 25% of deviance explained [bacheler2016].
- Atlantic scamp have declined over decades (bacheler2018scamp, citation confirmed; content not read).

### Water temperature
- Adults recorded at 57-82 °F (14-28 °C) [gsmfc_scamp]. That is bottom temperature, not SST, and the table's citation mapping is loose.
- Spawning is said to be absent below 47.5 °F (8.6 °C) and mostly above 61.5 °F (16.4 °C) [gsmfc_scamp, loose mapping].

### Structure and bottom type
- Ledges and high-relief hard bottom, especially Oculina reefs. Spawning at shelf-edge sites of greatest complexity [gsmfc_scamp]. Spawning at the base of high-slope sites [safmc_spawn].

### Fronts, water color, current
- No evidence for surface fronts.

### Where and when in Florida (by region)
- **NE / ECF:** shelf-edge scarps and pinnacles are known spawning sites [safmc_spawn].
- **PAN / BIGBEND / SW:** widely distributed on the Gulf shelf, especially off Florida [gsmfc_scamp]. Pensacola winter scamp at 450-700 ft is an angler report, not evidence [grouper_evidence].
- **SE / KEYS:** fewer fish (estimate [current_values]).

### Spawning
- Gulf: late Feb to early Jun. South Atlantic Bight: Apr-Aug. Spawning depth 197-328 ft (60-100 m) [gsmfc_scamp].
- South Atlantic peak in May, at about 171 ± 43 ft (52 ± 13 m) [safmc_spawn].
- NE Gulf shelf-edge spawning habitat: 164-394 ft (50-120 m) [usgs_edge].
- Sebastian Pinnacles may lie in a federal protected area. Info only.

### Forage
- Not sourced.

### Fishing implications
- Target ledges and high relief at about 130-260 ft. In spring, the shelf-edge scarps hold spawners [gsmfc_scamp, safmc_spawn]. Check protected-area rules.


### Sources
- [gsmfc_scamp] GSMFC. Gulf of Mexico habitat tables: Scamp. https://www.gsmfc.org/pubs/habitat/tables/scamp.pdf (agency; verified this round: yes)
- [safmc_spawn] SAFMC. Timing and location of reef fish spawning activity. https://safmc.net/documents/timing-and-location-of-reef-fish-spawning-activity-safmc-meeting-pdf (agency; verified this round: no, round 1)
- [bacheler2016] Bacheler NM et al. 2016. PLoS ONE 11(9):e0162653. https://pmc.ncbi.nlm.nih.gov/articles/PMC5031447 (peer_reviewed; verified this round: yes)
- [usgs_edge] Groupers on the edge. Professional Geographer 63(4):456-474, 2011. https://pubs.usgs.gov/publication/70034342 (peer_reviewed; verified this round: yes, by backcheck)
- [bacheler2018scamp] Bacheler NM, Ballenger JC. 2018. Decadal-scale decline of scamp abundance along the southeast US Atlantic coast. Fisheries Research 204:74-87 (SEDAR68-RD24) (peer_reviewed; verified this round: existence only)
- [schobernd2009] Schobernd CM, Sedberry GR. 2009. Shelf-edge and upper-slope reef fish assemblages in the South Atlantic Bight. Bull Mar Sci 84:67-92 (SEDAR24-RD64) (peer_reviewed; verified this round: existence only)
- [grouper_evidence], [reef_depth_review], [reef_weights_review], [current_values]: internal project files.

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
| Depth ft (min / core / max) | 40 / 130-280 / 620; confidence medium |
| Depth in NE | 50 / 160-330 / 620 |
| Depth in ECF | 50 / 160-330 / 620 |
| Seasonal depth (Mar, Apr, May, Jun, NE/ECF/SE) | core 140-330 ft: Spawning on shelf-edge scarps; Atlantic females average about 170 ft (130-210 ft, SAFMC spawning survey, peak May). |
| Seasonal depth (Mar, Apr, May, Jun, KEYS/SW/BIGBEND/PAN) | core 190-330 ft: Spawning on complex shelf-edge bottom at about 200-330 ft (60-100 m) in the Gulf. |
| Water temp °F (min / best / max) | 53.6 / 60.8-86 / 91.4; cold kill -; confidence low |
| Weights | sst 0.05, depth 0.4, struct 0.45, slope 0.1 |
| Structure | prefers ledge, hardbottom_polygon, survey_hardbottom_station, rock, charted_wreck, vessel, concrete, metal, reef_modules, coral_reef, unverified_reef_site; reach 0.5 nm; relief strong |
| Temperature breaks | weight 0.05, any side |
| Drop-off term | shelf_break weight 0.1 |
| Spawning | Mar, Apr, May, Jun |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Sliding-sinker grouper rig, Knocker rig (heavy), Sabiki (catch your own bait); sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| common | common | occasional | occasional | occasional | occasional | common |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| ECF | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| SE | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| KEYS | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| SW | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| BIGBEND | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |
| PAN | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 |

NE: peak none; shown 12/12 months; ECF: peak none; shown 12/12 months; SE: peak none; shown 12/12 months; KEYS: peak none; shown 12/12 months; SW: peak none; shown 12/12 months; BIGBEND: peak none; shown 12/12 months; PAN: peak none; shown 12/12 months.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:**
  - Mostly fish. (Matheson 1986 A)
  - Ledges where jacks drive bait down to them. ([Auster 2013](https://reef.org/sites/default/files/auster_et_al_2013.pdf) A)
- **What to look for:**
  - Tall, broken hard bottom. Most are caught at about 130-260 ft. ([GSMFC](https://www.gsmfc.org/pubs/habitat/tables/scamp.pdf) B; [Bacheler 2016](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5031447/) A)
- **How to catch it:**
  - Sep, Oct, Nov: PAN: Whole 4-6 in squid in fall. Try halfway up too, a captain says. ([Capt. Kevin Lanier](https://www.floridasportsman.com/editorial/northwest-weekend-fishing-4cast/402039) B)
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:**
  - From about 50 ft and deeper they can bloat. If one has a swollen belly, bulging eyes or can't swim down, send it back with a descending device. ([FWC](https://myfwc.com/fishing/saltwater/outreach/barotrauma/) A)
- **Where by month:**
  - May: NE, ECF, SE: Peak spawning, about 130-215 ft, at the base of steep ledges. ([South Atlantic Council](https://safmc.net/documents/timing-and-location-of-reef-fish-spawning-activity-safmc-meeting-pdf) B)
  - Mar, Apr, May: SW, BIGBEND, PAN: Spawning, about 200-330 ft. ([GSMFC](https://www.gsmfc.org/pubs/habitat/tables/scamp.pdf) B)
  - Apr, Jun, Jul, Aug, Sep: NE, ECF: The shelf edge. Survey traps caught almost none inside 160 ft. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
- **Water temperature:**
  - Grown fish are recorded in bottom water of about 57-82°F. ([GSMFC](https://www.gsmfc.org/pubs/habitat/tables/scamp.pdf) B)

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0.75, depth 1.0, structure 0.8, front 0, chlorophyll 0, slope 1.0.

### What the card says (why)

- **sst:** Surface water of about 61-86°F suits them; surface temperature says little about the bottom, so it counts only a little.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 130-300 ft of water.
- **structure:** Sticks close to ledges, hard bottom, rock piles, wrecks and deep artificial reefs; spots near mapped structure score higher.
- **season:** Offshore year-round; gathers on shelf-edge scarps to spawn around May.
- **slope:** The shelf edge, where the bottom starts dropping off, is a gathering line; water near it scores higher.

### Techniques in the app

- all year, NE, ECF, PAN, BIGBEND, SW (low): Live or cut bait, or vertical jigs, over shelf-edge ledges, hard bottom and deep wrecks.

**Release tip:** Fish from deep water often come up with a swollen belly or bulging eyes. Send it back down quickly with a descending device (best practice; check current rules), and use circle hooks and a dehooker.

**Caveats:** Only spawning depth is documented; other depths and regions are best guesses. Water temperature counts only a little: no good source gives a range for this fish, and surface temperature says little about the bottom. Scamp are scarcer off Florida than farther north: seen on 5% of NOAA reef-survey videos off Florida against 15-19% from Georgia to North Carolina.

**Rules-file sources:** [safmc_spawning](https://safmc.net/documents/timing-and-location-of-reef-fish-spawning-activity-safmc-meeting-pdf); [usgs_groupers_edge](https://pubs.usgs.gov/publication/70034342); [gsmfc_scamp](https://www.gsmfc.org/pubs/habitat/tables/scamp.pdf); [bacheler2019_biodiv](https://repository.library.noaa.gov/view/noaa/52521); [farmer2017](https://doi.org/10.1371/journal.pone.0172968); [seamapsa_serfs](https://gis.myfwc.com/hosting/rest/services/SEAMAP); [bacheler2016](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5031447/)

## Changes made to this fish

- 2026-12-18 [#14](https://github.com/samhawkins29/hotspot-fishing-map/pull/14): Species audit FAIL → PASS: fixed structure, why text, techniques, caveats, forage. Why: every fish must show heat-map water and Top spots wherever it is in season (all months: 36/60 before, 60/60 after).
- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Science round (rules v1.1): spawning Apr-Jun -> Mar-Jun (Gulf late Feb-early Jun, 60-100 m; gsmfc_scamp). SST proposal not adopted: the 14-28C range is bottom temperature, not SST. weights {'sst': 0.05, 'front': 0.05, 'chl': 0.0, 'depth': 0.35, 'struct': 0.45} -> {'sst': 0.05, 'front': 0.0, 'chl': 0.0, 'depth': 0.4, 'struct': 0.45, 'slope': 0.1}; depth {'min': 60, 'opt_min': 130, 'opt_max': 300, 'max': 400} -> {'min': 40, 'opt_min': 130, 'opt_max': 280, 'max': 620}; seasonal_depth set; slope set
- 2026-12-18 [#22](https://github.com/samhawkins29/hotspot-fishing-map/pull/22) **(PR open, not live yet)**: NE + ECF regional depth band 110 / 160-330 / 620 ft; spots on the outer shelf and shelf edge (~60-73 nm out, 180-265 ft). Gulf unchanged. Why: Bacheler & Ballenger 2018 (SERFS trap/video) find scamp highest at 60-100 m and the shelf break and lowest inshore off Florida.
- 2026-12-19 [#33](https://github.com/samhawkins29/hotspot-fishing-map/pull/33) **(PR open, not live yet)**: NE + ECF season 0.8 / 0.7 -> 0.5. Why: NOAA SERFS video saw scamp on 5% of Florida stations vs 15-19% from Georgia to North Carolina (Bacheler 2019).
- 2026-12-22 [#88](https://github.com/samhawkins29/hotspot-fishing-map/pull/88): NE + ECF best 130-280 -> 160-330 ft (takes over the scamp part of PR 22). Why: most SERFS and MARMAP trap catches off NE and east-central Florida came from past 140 ft, with a few at 70-85 ft; Bacheler 2016 agrees it is a deeper fish.
- 2026-12-23 [#92](https://github.com/samhawkins29/hotspot-fishing-map/pull/92): Score now uses survey catches near the spot. Held-back rank: Keys 0.65 -> 0.73. Helps only on reefs with a survey close by. Depth, season and other values unchanged.
- 2026-12-23 [#95](https://github.com/samhawkins29/hotspot-fishing-map/pull/95): Mapped reef and hard bottom areas now fill in the score (docs/ASSESSMENT-PAPERS.md). Keys habitat rank 0.65 -> 0.60 (worse).

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "scamp"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `scamp`
- Science summary (project files): `hotspots/science/species/scamp.md`
- Audit result (project files): `hotspots/audit-2026-12-18/species-pass-fail.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/reef_grouper_deep.md`
  - `hotspots/science/offshore-review/reef_depth_location.md`
  - `hotspots/science/offshore-review/reef_weights_structure.md`
  - `hotspots/realism-2026-12-18/backcheck.md`
  - `hotspots/realism-2026-12-18/claims_atl.txt`
  - `hotspots/realism-2026-12-18/claims_gulf.txt`
  - `hotspots/realism-2026-12-18/claims_south.txt`
  - `hotspots/realism-2026-12-18/evidence_atl.md`
  - `hotspots/realism-2026-12-18/evidence_gulf.md`
  - `hotspots/audit-2026-12-18/findings/reef_rules.md`
  - `hotspots/audit-2026-12-18/findings/reef_scoring.md`
  - `hotspots/audit-2026-12-18/findings/reef_text.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/crosscheck_round1.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/reef_bottom_fish.md`
  - `hotspots/reports/Florida fish hot spot habitat rules.md`
  - `hotspots/science/BACKCHECK.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
