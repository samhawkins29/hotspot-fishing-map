# Red drum (redfish) (*Sciaenops ocellatus*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/red_drum.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Redfish live statewide in shallow estuaries on grass, oyster bars, marsh and mangrove edges and docks, and drop into deeper channels in the hottest and coldest weeks. Big adults leave the estuary to spawn near passes and nearshore from late summer to fall, with the best-documented aggregations between Tampa Bay and Charlotte Harbor.

### Habitat and depth
- Inshore near grass beds, oyster bars and dock pilings; deeper channels in the warmest and coolest months [fwc_tampa].
- Juveniles use marsh, seagrass, oyster reef and tidal creeks and favor where seagrass meets sand. Juveniles in winter use river channels 30-49 ft (9-15 m) deep. Subadults (about 8 in / 200 mm) move to the surf and inlets. Adults use the surf, artificial reefs, hard bottom, tide rips and river plumes; Essential Fish Habitat runs out to 164 ft (50 m) [asmfc_rd].
- Some Indian River Lagoon and Mosquito Lagoon adults stay in the lagoon year-round with small home ranges on shallow flats [reyier2011, not verified].
- No Florida telemetry depth range was found.

### Water temperature
- Juveniles tolerate 47-92°F (8.5-33.5°C). Adults on deep hard bottom occur at about 52-81°F (11-27°C) [asmfc_rd]. These are mostly non-Florida data.
- Florida cold kills are recorded historically (Storey & Gudger 1936, cited in blewett2014), with no threshold given.

### Structure and bottom type
- Grass-sand edges, oyster bars, docks and pilings inshore [fwc_tampa; asmfc_rd]; artificial reefs and hard bottom for adults offshore [asmfc_rd].
- The "edges are better" idea rests on agency text and angler experience, not direct predator data (inshore notes).

### Fronts, water color, current
- Adults use tide rips and river plumes [asmfc_rd]. Tide stage drives flooded-marsh vs low-tide-hole use (angler reports summarized in the inshore notes); the app has no tide input.
- Spawning fish were scarcer where bottom oxygen was under 2.5 mg/L [asmfc_rd].

### Where and when in Florida
- SW: nearshore Gulf aggregations Aug to mid-Nov between Tampa Bay and Charlotte Harbor, often as a surface "golden vortex"; about 60% of fish detected at the Tampa Bay site in 2012 came back in 2013 [fwc_rd_spawn].
- ECF/NE: spawning Jul-Oct, peak Aug-Sep near inlets; in the IRL, also deep inside the lagoon (larvae up to 56 mi / 90 km from an inlet) [asmfc_rd]. Tailing on flooded marsh in NE is an angler pattern.
- BIGBEND/PAN: fall move to passes and nearshore (UF/IFAS Franklin Co. post, not read in full).
- SE/KEYS: lower weights in the app (0.4 / 0.6); estimate.

### Spawning
- Aug-Nov in the app. Lab spawning 72-86°F (22-30°C), best 72-77°F (22-25°C), triggered by a drop from about 86°F; eggs float above 25 ppt [asmfc_rd].

### Forage
- Crabs, shrimp, small fish; mullet in fall (app list; not re-sourced).

### Fishing implications
- Hot or cold spells: work channel edges and holes next to flats [fwc_tampa].
- Late summer-fall: passes and nearshore for big schooling adults (SW Gulf, Atlantic inlets) [fwc_rd_spawn; asmfc_rd]. Handle big spawners carefully.


### Sources
- [asmfc_rd] ASMFC 2025. Atlantic Sciaenid Habitats: Red drum. https://asmfc.org/wp-content/uploads/2025/02/AtlanticSciaenidHabitat_RedDrum.pdf (agency; verified this round: no, verified 2026-12-17)
- [fwc_rd_spawn] FWC FWRI. Red drum spawning (SW Florida aggregations). https://myfwc.com/research/saltwater/fish/red-drum/red-drum-spawning/ (agency; verified this round: no)
- [fwc_tampa] FWC. Tampa Bay boating and angling guide, sport fish page. https://gis.myfwc.com/boating_guides/Tampa_Bay/pages/sport_fish.html (agency; verified this round: no)
- [blewett2014] Blewett DA, Stevens PW 2014. Temperature variability in a subtropical estuary and implications for common snook. Gulf of Mexico Science 32(1):44-54. https://core.ac.uk/download/301291618.pdf (peer_reviewed; verified this round: yes, citation only)
- [reyier2011] Reyier EA, Lowers RH, Scheidt DM, Adams DH 2011. Movement patterns of adult red drum in shallow Florida lagoons as observed through acoustic telemetry. Estuaries and Coasts 34. (peer_reviewed; verified this round: no, from memory)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Inshore and flats (zones: inshore, nearshore) |
| Overall confidence | medium; season basis: mixed |
| Depth ft (min / core / max) | 0 / 1-30 / 90; confidence medium |
| Water temp °F (min / best / max) | 48.2 / 60.8-84.2 / 92.3; cold kill 37.4; confidence medium |
| Weights | sst 0.4, front 0.05, depth 0.4, struct 0.1 |
| Structure | prefers reef_modules, concrete, rock, hardbottom_polygon, survey_hardbottom_station; reach 0.5 nm |
| Temperature breaks | weight 0.05, any side |
| Spawning | Aug, Sep, Oct, Nov |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Jig head and soft plastic, Weedless gold spoon, Popping cork rig, Cut bait on the bottom (drum); sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| common | common | occasional | common | common | common | common |

Sub-areas: Broward and Miami-Dade (SE): hidden (rare).

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.8 | 0.8 | 0.9 | 0.9 | 0.9 | 0.8 | 0.8 | 1 | 1 | 1 | 1 | 0.8 |
| ECF | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 1 | 1 | 1 | 1 | 0.8 | 0.8 |
| SE | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| KEYS | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |
| SW | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 1 | 1 | 1 | 1 | 0.8 |
| BIGBEND | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 1 | 1 | 1 | 0.8 |
| PAN | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 1 | 1 | 1 | 0.8 |

NE: peak all year; ECF: peak all year; SE: peak none; shown 12/12 months; KEYS: peak none; shown 12/12 months; SW: peak all year; BIGBEND: peak all year; PAN: peak all year.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:** no good source found yet.
- **What to look for:**
  - Grass edges, oyster bars and dock pilings. Deeper channels in the hottest and coldest months. ([FWC](https://gis.myfwc.com/boating_guides/Tampa_Bay/pages/sport_fish.html) A)
  - A captain looks for cleaner water over oyster shell, near mullet schools, on the incoming tide. ([Capt. Chris Cockerham](https://jax-media-ditm.squarespace.com/weekend-fishing-report/august-14-weekend-fishing-report) A)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - Aug, Sep: NE, ECF: Peak spawning near inlets. ([ASMFC](https://asmfc.org/wp-content/uploads/2025/02/AtlanticSciaenidHabitat_RedDrum.pdf) B)
  - Oct, Nov: NE: A captain starts at the inlet and works up the river, following shrimp and mullet. ([Capt. Chris Cockerham](https://jax-media-ditm.squarespace.com/weekend-fishing-report/october-23-weekend-fishing-report) C)
  - Jan, Feb, Mar, Apr: NE: A captain rates April among the best months and the cold months strong too, in the river. ([Capt. Dave Sipler](https://jax-media-ditm.squarespace.com/weekend-fishing-report/august-28-weekend-fishing-report) C)
  - Aug, Sep, Oct, Nov: SW: Big schools in the nearshore Gulf between Tampa Bay and Charlotte Harbor. ([FWC](https://myfwc.com/research/saltwater/fish/red-drum/red-drum-spawning/) A)
  - Jan, Feb, Dec: BIGBEND: A captain finds them piled up in deep pools on very low tides. ([Capt. Greg DeVault](https://www.floridasportfishing.com/inshore/guide-spotlight-captain-greg-devault-of-angling-adventures/article_61586b70-bd9d-4544-abd6-19a61fbde04a.html) B)
  - Nov: PAN: A captain finds menhaden schools first to find big ones. ([Capt. Gabrielle Barnes](https://www.floridasportsman.com/editorial/forecasts-panhandle/402037) C)
  - Jan, Dec: PAN: A captain catches them on the beach with large shrimp. ([Capt. Gabrielle Barnes](https://www.floridasportsman.com/editorial/forecasts-panhandle/402037) C)
  - Jan, Feb, Oct, Nov, Dec: ECF: In the Indian River Lagoon, FWC nets had them in 26 to 31% of hauls in these months, 17 to 19% in April to August. Sizes were not listed, so many may be young fish. ([Lagoon net hauls 1997-2017](https://doi.org/10.17882/70325) A)
- **Water temperature:**
  - Young fish live in about 47-92°F. Spawning starts as water falls from about 86°F. ([ASMFC](https://asmfc.org/wp-content/uploads/2025/02/AtlanticSciaenidHabitat_RedDrum.pdf) B)

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0.75, depth 0.85, structure 0.85, front 0.75, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Tough in cold or hot water (about 48-92°F); moves to deep channels in the coldest and hottest weather.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 1-30 ft of water.
- **structure:** Often feeds around artificial reef modules, concrete rubble and bridge spans, rock piles and hard bottom, so nearby structure adds a little.
- **season:** Year-round; big spawners school near passes and beaches in late summer and fall.

**Forage:**
- all year: crabs, shrimp, small fish
- Sep, Oct, Nov, Dec: mullet

### Techniques in the app

- Mar, Apr, May, NE (low): Sight-cast tailing redfish on flooded marsh and grass flats during spring tides.
- all year, all regions (medium): Fish grass-bed edges, oyster bars and dock pilings on the incoming tide with shrimp, cut bait or soft plastics.

**Release tip:** Wet your hands, support the fish horizontally under the belly, keep it in or near the water, and release it quickly. If the hook is deep, cut the line close to the hook.

**Caveats:** Temperature limits mostly come from studies outside Florida; spawning timing is well known for southwest Florida. Seagrass and oyster habitat are not mapped, so inshore spots are rough.

**Rules note:** Redfish rules differ by region, and some areas are catch-and-release only; check FWC before keeping one.

**Rules-file sources:** [asmfc_reddrum](https://asmfc.org/wp-content/uploads/2025/02/AtlanticSciaenidHabitat_RedDrum.pdf); [fwc_reddrum_spawn](https://myfwc.com/research/saltwater/fish/red-drum/red-drum-spawning/); [fwc_tampa_guide](https://gis.myfwc.com/boating_guides/Tampa_Bay/pages/sport_fish.html); [fwc_howtofish](https://myfwc.com/fishing/saltwater/recreational/how-to-fish/); [sfm_jax](https://www.sportfishingmag.com/travel/fishing-in-jacksonville-florida/); [procarione1993](https://pure.psu.edu/en/publications/upper-and-lower-temperature-tolerance-limits-for-juvenile-red-dru/)

### Inshore grid rules (`data/inshore-rules.json`)

- Habitat: oyster 1, marsh_edge 0.9, seagrass 0.8, docks 0.6, bridges 0.5, hard_structure 0.5, inlet 0.5, channel_edge 0.5
- Depth ft: 0 / 1-5 / 30; cold trigger 58 °F; confidence high
- Jan, Feb, Dec: In cold weather and very low winter tides, redfish gather in deeper holes, creek mouths, channel edges and around docks and oyster bars.
- Mar, Apr, May (NE, ECF, BIGBEND): On big spring tides redfish push into flooded marsh grass to tail for crabs.
- Jul, Aug, Sep, Oct (NE, ECF): Big spawning redfish school at inlets and along jetties in late summer and fall.
- Aug, Sep, Oct, Nov (SW, BIGBEND, PAN): From August into November big redfish gather near passes and the beach to spawn, while smaller fish school on flats and oyster bars.

## Changes made to this fish

- 2026-12-18 [#13](https://github.com/samhawkins29/hotspot-fishing-map/pull/13): Inshore grid scoring (~200 m cells, zoom 9+) on seagrass, oysters, marsh and mangrove edges, docks, bridges, drop-offs and chart depth, shifted by season and water temperature (data/inshore-rules.json).
- 2026-12-18 [#14](https://github.com/samhawkins29/hotspot-fishing-map/pull/14): Species audit PASS → PASS: fixed depth, why text, techniques, caveats, rules note, forage. Why: every fish must show heat-map water and Top spots wherever it is in season (all months: 72/72 before, 72/72 after).
- 2026-12-19 [#33](https://github.com/samhawkins29/hotspot-fishing-map/pull/33) **(PR open, not live yet)**: Cold-kill level 37.4F (3C) for winter-acclimated fish. Why: Procarione & King 1993.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "red_drum"` (source of truth)
- Inshore grid rules: `data/inshore-rules.json` → `species.red_drum`
- Science summary (project files): `hotspots/science/species/red_drum.md`
- Audit result (project files): `hotspots/audit-2026-12-18/species-pass-fail.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/inshore.md`
  - `hotspots/realism-2026-12-18/evidence_atl.md`
  - `hotspots/realism-2026-12-18/evidence_data.md`
  - `hotspots/realism-2026-12-18/evidence_gulf.md`
  - `hotspots/realism-2026-12-18/evidence_south.md`
  - `hotspots/audit-2026-12-18/findings/inshore_rules.md`
  - `hotspots/audit-2026-12-18/findings/inshore_scoring.md`
  - `hotspots/audit-2026-12-18/findings/inshore_text.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/angler_techniques_and_hotspots.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/gapfill_reef_inshore.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/inshore_flats_fish.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/regional_calendar_and_forage.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/release_and_regulations.md`
  - `hotspots/reports/Florida fish hot spot habitat rules.md`
  - `inshore/inshore-habitat-research-notes.md`
  - `hotspots/audit-2026-12-18/backcheck.md`
<!-- live:end -->
