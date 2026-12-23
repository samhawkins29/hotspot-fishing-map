# Swordfish (*Xiphias gladius*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/swordfish.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Off SE Florida, swordfish spend the day 1,300-2,600 ft down, so daytime fishing means bottom depths of about 1,200-3,000 ft over the Straits slope. At night they come up within ~330 ft of the surface. A bright moon keeps them deeper at night. Surface temperature barely matters for daytime fishing.

### Habitat and depth
- Tagged 10-20 mi (16-32 km) off SE Florida: 87% of daytime at 1,312-2,625 ft (400-800 m) swim depth; at night 71% within 328 ft (100 m) and 93% within 656 ft (200 m); max 4,751 ft (1,448 m) [lerner2013].
- All tracks were fall/winter except one, so seasonal coverage is uneven [lerner2013].

### Water temperature
- Day: 96% at 46-61 °F (8-16 °C). Night: 82% at 75-86 °F (24-30 °C) [lerner2013].
- N Gulf larvae densest below 83.3 °F (28.5 °C) surface temperature [rooker2012].

### Structure and bottom type
- No app structure. Steep slopes (Miami Terrace, Straits escarpment, DeSoto Canyon) are a reasonable but untested association: the only support is where longline bycatch closures were drawn in 2000 [hms_closures]. Those closures were changed by HMS Amendment 15 (2026), so they are not presented here as current rules [backcheck].

### Fronts, water color, current
- Longline catch was higher near SST fronts, but the effect is moderate [podesta1993; content not re-read].
- Larvae were near the Loop Current and in cold-core eddies [rooker2012].

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- SE and KEYS: the Florida Straits fishery; tagged fish were only partly resident, with pop-ups 2-1,167 mi (3-1,878 km) away (Bahamas, Gulf, Caribbean) [lerner2013].
- PAN: DeSoto Canyon slope (closure-area evidence only) [hms_closures].
- NE, ECF, SW, BIGBEND: no regional evidence. The app's flat year-round weights are estimates.

### Spawning
- Authors treat Gulf spawning as year-round, near the Loop Current and cold-core eddies [rooker2012]. No aggregation sites. Low confidence.

### Forage
- No diet study read this round. App list: squid, deep-water fish.

### Fishing implications
- Daytime: drop baits near bottom in ~1,300-2,600 ft over the slope [lerner2013].
- Night: fish the upper ~330 ft; around the new moon 82% of night time was shallower than ~250 ft (75 m), while at full moon 64% was at 330-1,640 ft (100-500 m) [lerner2013]. Go deeper near full moon.
- Basking at the surface was seen in all seasons, more by big fish [lerner2013].


### Sources
- [lerner2013] Lerner JD, Kerstetter DW, Prince ED, Talaue-McManus L, Orbesen ES, Mariano A, Snodgrass D, Thomas GL. 2013. Swordfish vertical distribution and habitat use in relation to diel and lunar cycles in the western North Atlantic. Trans Am Fish Soc 142(1):95-104. doi:10.1080/00028487.2012.720629 (peer_reviewed; verified this round: yes)
- [rooker2012] Rooker JR et al. 2012. PLoS ONE 7(4):e34180. https://pmc.ncbi.nlm.nih.gov/articles/PMC3324529 (peer_reviewed; verified this round: yes)
- [podesta1993] Podestá GP, Browder JA, Hoey JJ. 1993. Exploring the association between swordfish catch rates and thermal fronts on U.S. longline grounds in the western North Atlantic. Cont Shelf Res 13:253-277. (peer_reviewed; verified this round: no, exists only)
- [hms_closures] NMFS 2000. Regulatory Amendment 1 to the 1999 Atlantic Tunas, Swordfish and Sharks FMP (time/area closures), 65 FR 47213. (agency; verified this round: partial; modified by HMS Amendment 15, 2026)
- [pdl_review] / [pw_review] / [backcheck] Project reviews, 2026-12-18. (academic_other; internal)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- Captain tips (2026-12-20, [EXPERT-TIPS.md](../EXPERT-TIPS.md)): Florida daytime drop depths from Stanczyk (1,400-1,800 ft), Panos (1,600-1,800), Boyle (~1,750) and Jorgensen (~1,500) fit the app's band. Capt. Blake Rigby fishes shallower (1,000-1,700 ft) in the north-central Gulf off Venice, Louisiana, outside Florida. Bouncer Smith and Stanczyk add a buoy bait hung 900-1,500 ft down. Capt. Pat Price likes the days around the full moon at night, against the usual advice; the app has no moon factor.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Offshore blue water (zones: offshore) |
| Overall confidence | medium; season basis: estimate |
| Depth ft (min / core / max) | 700 / 1200-3000 / 25000; confidence medium |
| Water temp | not used for scoring (deep or bottom fish) |
| Weights | front 0.263, chl 0.105, depth 0.474, slope 0.158 |
| Temperature breaks | weight 0.263, any side, floor 0.4 |
| Water color (chlorophyll) | prefers [0.03, 0.3] mg/m³, edge weight 0.5 |
| Drop-off term | steep weight 0.158 |
| Spawning | all year |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Daytime swordfish rig, Night swordfish balloon rig; sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| occasional | occasional | common | common | hidden (rare) | hidden (rare) | occasional |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| ECF | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |
| SE | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 |
| KEYS | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 |
| SW | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 | 0.3 |
| BIGBEND | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| PAN | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |

NE: peak none; shown 12/12 months; ECF: peak none; shown 12/12 months; SE: peak all year; KEYS: peak all year; SW: not shown; BIGBEND: not shown; PAN: peak none; shown 12/12 months.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:** no good source found yet.
- **What to look for:**
  - Deep by day (about 1,300-2,600 ft down), near the surface at night. ([Lerner 2013](https://doi.org/10.1080/00028487.2012.720629) A)
  - By day a captain works humps, holes and upwellings in 1,600-1,800 ft, with the bait 50-100 ft off the bottom. ([Capt. Dean Panos](https://www.sportfishingmag.com/?p=45971) A)
  - At night a captain drifts over 1,000-1,800 ft with baits in the upper third. ([Capt. Mike Genoun](https://www.floridasportfishing.com/offshore/midnight-mules/article_513b4130-0f44-53f8-92ab-35dfd3f15d67.html) A)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - all year: KEYS: A captain fishes about 1,400-1,800 ft along steep walls and flats, and names no season. ([Capt. Nick Stanczyk](https://inthebite.com/2020/03/the-united-states-of-swordfishing-where-how-around-the-states/) A)
  - all year: SE: Captains fish them all year and rate winter excellent. ([Capt. Dean Panos](https://www.sportfishingmag.com/?p=45971) A; [Capt. Mike Genoun](https://www.floridasportfishing.com/offshore/midnight-mules/article_513b4130-0f44-53f8-92ab-35dfd3f15d67.html) A)
  - Jan: PAN: A captain says they still bite in cold surface water. ([Capt. Gabrielle Barnes](https://www.floridasportsman.com/editorial/forecasts-panhandle/402037) C)
  - Sep: PAN: One Destin crew hooked them at night. ([Sea Hoss, TigerDroppings Outdoor Board](https://www.tigerdroppings.com/rant/outdoor/crushed-em-on-a-72-hr-trip-out-of-destin/104313215/) B)
  - all year: NE, ECF, SE, KEYS: Offshore longline boats had them on 90 to 100% of sets in every month. ([Longline logbooks 1992-2005](https://obis.org/dataset/0ca901d4-bdc3-4136-8a66-6028f4c3ba40) A)
  - Jan, Feb, Mar, Nov, Dec: PAN: Longline boats far out in the Gulf had them on 83 to 91% of sets in these months, 38 to 51% in June to September. In summer many boats there may be after tuna instead. ([Longline logbooks 1992-2005](https://obis.org/dataset/0ca901d4-bdc3-4136-8a66-6028f4c3ba40) A)
- **Water temperature:**
  - Deep fish off southeast Florida stayed in 46-61°F by day and 75-86°F near the top at night. ([Lerner 2013](https://doi.org/10.1080/00028487.2012.720629) A)

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0.95, depth 0.9, structure 0, front 0.9, chlorophyll 0, slope 0.9.

### What the card says (why)

- **sst:** Lives deep, so surface temperature says little about where it is; the map leans on depth instead.
- **front:** Temperature breaks help a little because they gather bait.
- **chlorophyll:** Water color counts a little: edges between clear and green water often hold bait.
- **depth:** Spends the day about 1,800 ft down and rises at night, so bottom about 1,200-2,400 ft deep scores best.
- **structure:** Not tied to bottom structure in this map.
- **season:** Present year-round off SE Florida and the Keys, and over the deep canyon water off the Panhandle; monthly patterns are rough.
- **slope:** Drop-offs, humps and canyon walls gather bait; water near steep bottom scores higher.

**Forage:**
- all year: squid, deep-water fish

### Techniques in the app

- all year, SE, KEYS, ECF, PAN (low): Daytime deep-dropping baits near the bottom in about 1,200-2,000 ft; at night, drift baits shallower over deep water.

**Release tip:** Keep billfish in the water, aim to release within 20 minutes of the hookup, and cut the leader close to the hook if it will not come out easily.

**Caveats:** Day and night depths are well known from fish tagged off Miami. Surface temperature barely matters for daytime deep fishing, so it is not scored. The bottom-depth band is rough, and the map can't see steep drop-offs. A bright moon pushes swordfish deeper at night, so fish baits deeper around the full moon.

**Moon:** Swordfish catch rose with moon illumination in a global review (night fishing). Display only.

**Rules note:** Highly migratory species: a federal HMS permit is needed from a private boat; check current NOAA HMS and FWC rules before keeping one.

**Rules-file sources:** [braun2019](https://www.washington.edu/news/2019/11/04/swordfish-as-oceanographers-satellite-tags-allow-research-of-oceans-twilight-zone-off-florida); [dewar2011](https://www.soest.hawaii.edu/PFRP/reprints/Dewar_et_al_2011_FOG.pdf); [seki2002](https://www.soest.hawaii.edu/PFRP/reprints/seki_swordfish_2002.pdf); [ncsg_moon](https://ncseagrant.ncsu.edu/hooklinescience/how-does-the-moon-phase-affect-fish/); [lerner2013](https://doi.org/10.1080/00028487.2012.720629); [rooker2012](https://pmc.ncbi.nlm.nih.gov/articles/PMC3324529)

## Changes made to this fish

- 2026-12-18 [#14](https://github.com/samhawkins29/hotspot-fishing-map/pull/14): Species audit PASS → PASS: fixed seasons, why text, techniques, caveats, rules note. Why: every fish must show heat-map water and Top spots wherever it is in season (all months: 36/36 before, 48/48 after).
- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Science round (rules v1.1): spawning filled year-round (Gulf larvae; authors' inference, low; rooker2012); moon caveat reworded: fish deeper at night near full moon (lerner2013). weights {'sst': 0.0, 'front': 0.15, 'chl': 0.05, 'depth': 0.8, 'struct': 0.0} -> {'sst': 0.0, 'front': 0.263, 'chl': 0.105, 'depth': 0.474, 'slope': 0.158, 'struct': 0.0}; depth {'min': 600, 'opt_min': 1200, 'opt_max': 2400, 'max': 25000} -> {'min': 700, 'opt_min': 1200, 'opt_max': 3000, 'max': 25000}; slope set; front floor 0.4

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "swordfish"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `swordfish`
- Science summary (project files): `hotspots/science/species/swordfish.md`
- Audit result (project files): `hotspots/audit-2026-12-18/species-pass-fail.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_sharks_inshore.md`
  - `hotspots/science/evidence/offshore_pelagic.md`
  - `hotspots/science/offshore-review/pelagic_depth_location.md`
  - `hotspots/science/offshore-review/pelagic_weights.md`
  - `hotspots/realism-2026-12-18/claims_atl.txt`
  - `hotspots/realism-2026-12-18/claims_gulf.txt`
  - `hotspots/realism-2026-12-18/claims_south.txt`
  - `hotspots/realism-2026-12-18/evidence_atl.md`
  - `hotspots/realism-2026-12-18/evidence_gulf.md`
  - `hotspots/realism-2026-12-18/evidence_south.md`
  - `hotspots/audit-2026-12-18/findings/offshore_rules.md`
  - `hotspots/audit-2026-12-18/findings/offshore_scoring.md`
  - `hotspots/audit-2026-12-18/findings/offshore_text.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/angler_techniques_and_hotspots.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/gapfill_pelagics.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/ocean_science_and_scoring_methods.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/offshore_pelagics.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/release_and_regulations.md`
  - `hotspots/reports/Florida fish hot spot habitat rules.md`
  - `hotspots/science/BACKCHECK.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
