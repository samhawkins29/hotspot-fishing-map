# King mackerel (kingfish) (*Scomberomorus cavalla*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/king_mackerel.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Kings follow 68 °F water, so temperature tells you where they are by season. In winter look in south Florida and the Keys. They move up the west coast in Apr-May and back down in Oct-Nov, and spend summer in the north. Once you are in warm enough water, find the bait schools (threadfin herring, sardines, menhaden, cigar minnows) on reefs, wrecks and ledges.

- Food web, 2026-12-23: Schooling bait. Sardines off east-central Florida, ballyhoo in south Florida, cigar minnows in the Panhandle, menhaden farther north. (Southeast US and Gulf stomachs.) Follows its food? Travels. It follows water temperature and bait along the coast, so bait schools are a real clue. Not tested with catches yet. [docs/FOOD-WEB.md]

### Habitat and depth
- Most common shallower than 262 ft (80 m), out to the shelf edge at ~656 ft (200 m) [gsmfc_kgm].
- Winter fish on the outer shelf / reef edge is a plausible idea but has no depth data behind it (estimate) [pdl_review].

### Water temperature
- 68 °F (20 °C) is the main trigger for seasonal migration [gsmfc_kgm].
- Off west-central Florida, migrating fish stay in about 68-79 °F (20-26 °C) [iccat_kgm].
- East-coast summer upwelling can drop the beach from the high 70s-low 80s °F to the 50s °F within hours, and last weeks; it may affect east-coast catches, but the report gives no correlation values [barile2013].

### Structure and bottom type
- Nothing new this round. The app's preference for wrecks, artificial reefs, ledges and hard bottom is based on fishing practice and bait-holding structure.

### Fronts, water color, current
- No front study. Upwelling edges on the east coast are the main water-mass event noted [barile2013].

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- Annual cycle from tags (2,731 tagged, 59 recaptured): south Florida in spring, north to the NE Gulf and west to Texas, back to south Florida in fall [sutherland1980].
- KEYS: the winter mixing zone is "primarily ... waters off of the Florida Keys" [noaa_mackerel].
- ECF/SE: in winter, Gulf fish mixed with Atlantic fish as far north as Ft. Pierce [sutherland1980].
- SW: northbound pass Apr-May, southbound Oct-Nov [iccat_kgm].
- BIGBEND/PAN: summer grounds [sutherland1980]. NE: Apr-Nov in the app (estimate).

### Spawning
- Gulf: May-Oct, on the outer shelf at 115-590 ft (35-180 m), in water above 68 °F [gsmfc_kgm]. The app's Atlantic peak (~Sep) comes from the SAFMC document (not re-read).

### Forage
- Mainly clupeids (threadfin herring, scaled sardine, menhaden, Spanish sardine) and carangids (cigar minnows), plus squid and shrimp [gsmfc_kgm, iccat_kgm].

### Fishing implications
- Check the 68 °F line first; then find bait.
- On the east coast in summer, a sudden upwelling cold-water event can push fish off the beach; move offshore or wait (inference from [barile2013]).


### Sources
- [sutherland1980] Sutherland DF, Fable WA. 1980. Results of a king mackerel and Atlantic Spanish mackerel migration study, 1975-79. NOAA Tech Memo NMFS-SEFC-12. https://repository.library.noaa.gov/view/noaa/5385 (agency; verified this round: yes)
- [barile2013] Barile PJ. 2013. Analysis of environmental factors affecting king mackerel landings along the east coast of Florida. SEDAR38-DW-07. https://sedarweb.org/documents/s38dw07-analysis-of-environmental-factors-affecting-king-mackerel-landings-along-the-east-coast-of-florida (agency; verified this round: yes, text only)
- [iccat_kgm] ICCAT Manual 2.1.10.4 King mackerel. https://www.iccat.int/Documents/SCRS/Manual/CH2/2_1_10_4_KGM_ENG.pdf (agency; verified this round: no)
- [gsmfc_kgm] GSMFC king mackerel habitat table. https://www.gsmfc.org/pubs/Habitat/tables/kingmackerel.pdf (agency; verified this round: no, confirmed 2026-12-17)
- [noaa_mackerel] NOAA Fisheries. Making Sense of Mackerel. https://www.fisheries.noaa.gov/southeast/rules-regulations/making-sense-mackerel (agency; verified this round: no)
- [pdl_review] / [pw_review] / [backcheck] Project reviews, 2026-12-18. (academic_other; internal)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- Kingfish rig vs wahoo rig (2026-12-22): Tim Altman (Florida Sport Fishing) builds them the same way with different strength: 30 lb wire and two No. 6 or No. 4 trebles for kings, 50 lb wire at the least and two No. 1 trebles for wahoo, which usually hit the middle of the bait. Capt. Mike Genoun fishes 45 lb titanium for both. Side-by-side table in Trip prep (`compare` in `data/tackle.json`).
- Tournament titanium rig (2026-12-22): Capt. Mike Genoun ([Florida Sport Fishing TV](https://www.youtube.com/watch?v=y1yDHxn5QVE), 2013) ties 30 lb mono, a 6 ft double, 6-8 ft of 40 lb fluorocarbon, a tiny swivel (seen on screen, not mentioned), 18-24 in of 45 lb titanium (35 lb at the lightest), a 7/0 live-bait hook and a short stinger to a No. 2 4X treble. Every titanium joint is a tiny crimp with a small loop. The magazine's [article on the same rig](https://floridasportfishing.com/snakes-smokers/) gives 3-6 in for the stinger and #1 crimps with three strands in the sleeve. In the app as `kingfish_titanium`. Differs from `kingfish_stinger` (Florida Sportsman: about 3 ft of wire, 2/0-3/0 nose hook, No. 4 treble).

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Nearshore (coastal pelagic) (zones: nearshore, offshore) |
| Overall confidence | medium; season basis: mixed |
| Depth ft (min / core / max) | 10 / 30-150 / 650; confidence medium |
| Seasonal depth (Jan, Feb, Mar, Dec) | core 50-200 ft: Winter: outer shelf / reef edge where water stays >= 68 F (estimate; SST does most of the work). |
| Water temp °F (min / best / max) | 68 / 70-82.4 / 91.4; cold kill -; confidence medium |
| Weights | sst 0.35, front 0.2, chl 0.2, depth 0.1, struct 0.15 |
| Structure | prefers vessel, concrete, metal, reef_modules, ledge, charted_wreck, hardbottom_polygon, coral_reef, survey_hardbottom_station; reach 2 nm |
| Temperature breaks | weight 0.2, any side |
| Water color (chlorophyll) | prefers [0.2, 2.0] mg/m³, edge weight 0.5 |
| Spawning | May, Jun, Jul, Aug, Sep, Oct |
| Trolling route | yes: listed for the trolling route |
| Trip prep tackle | Kingfish stinger rig, Tournament titanium kingfish rig (Capt. Mike Genoun), Short wire drift rig, Sabiki (catch your own bait); sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| common | common | common | common | common | common | common |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.1 | 0.1 | 0.1 | 0.8 | 0.9 | 0.9 | 0.9 | 0.9 | 0.8 | 0.8 | 0.8 | 0.1 |
| ECF | 0.5 | 0.5 | 0.6 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.7 |
| SE | 1 | 1 | 1 | 1 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 1 | 1 |
| KEYS | 1 | 1 | 1 | 0.7 | 0.4 | 0.4 | 0.4 | 0.4 | 0.4 | 0.4 | 1 | 1 |
| SW | 0.6 | 0.6 | 0.6 | 1 | 1 | 0.5 | 0.5 | 0.5 | 0.5 | 1 | 1 | 0.6 |
| BIGBEND | 0.1 | 0.1 | 0.1 | 0.4 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.4 | 0.1 |
| PAN | 0.1 | 0.1 | 0.1 | 0.5 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.9 | 0.5 | 0.1 |

NE: peak Apr, May, Jun, Jul, Aug, Sep, Oct, Nov; shown 8/12 months; ECF: peak Apr, May, Jun, Jul, Aug, Sep, Oct, Nov; shown 12/12 months; SE: peak Jan, Feb, Mar, Apr, Nov, Dec; shown 12/12 months; KEYS: peak Jan, Feb, Mar, Nov, Dec; shown 6/12 months; SW: peak Apr, May, Oct, Nov; shown 12/12 months; BIGBEND: peak none; shown 6/12 months; PAN: peak May, Jun, Jul, Aug, Sep, Oct; shown 8/12 months.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:**
  - Schooling bait 4-6 in long. The top fish changes by coast: sardines off the east-central coast, ballyhoo in south Florida, cigar minnows in northwest Florida. (Saloman 1983 A)
- **What to look for:**
  - A captain works ledges, wrecks and hard bottom in 25-100 ft. ([Capt. Joe Palermo](https://spacecoastdaily.com/2017/06/king-mackerel-fight-tenacity-legendary) A)
  - A captain watches for birds and bait jumping along the reef line. ([Capt. Jamie Connell](https://www.floridasportsman.com/editorial/keys-fishing-forecast/402041) C)
  - In summer, check for cold upwelling: it can drop beach water into the 50s°F within hours. ([Barile 2013](https://sedarweb.org/documents/s38dw07-analysis-of-environmental-factors-affecting-king-mackerel-landings-along-the-east-coast-of-florida) A)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - Jun: NE: Captains find them off the beach and on nearshore structure in June. ([Capt. John Eggers](https://jax-media-ditm.squarespace.com/weekend-fishing-report/june-12-weekend-fishing-report) B; [Capt. Chad Starling](https://jax-media-ditm.squarespace.com/weekend-fishing-report/june-26-weekend-fishing-report) A)
  - Jul, Aug, Sep: NE: A captain calls these the prime months. ([Capt. Tim Altman](https://www.floridasportfishing.com/offshore/guide-spotlight-captain-tim-altman-of-hoodoo-charters/article_202b9086-001f-11f0-ba18-935bb60f74ff.html) C)
  - Jan, Feb, Mar: ECF: A captain finds them on nearshore reefs as long as the water stays above 68°F. ([Capt. Tom Van Horn](https://floridasportfishing.com/mosquito-coast-fishing) B)
  - Jun, Jul, Aug: ECF: A captain finds big females near the beach in about 10-45 ft. ([Capt. Joe Palermo](https://spacecoastdaily.com/2017/06/king-mackerel-fight-tenacity-legendary) A)
  - Apr, May: SW: Passing north. ([ICCAT manual](https://www.iccat.int/Documents/SCRS/Manual/CH2/2_1_10_4_KGM_ENG.pdf) B)
  - Oct, Nov: SW: Passing south. ([ICCAT manual](https://www.iccat.int/Documents/SCRS/Manual/CH2/2_1_10_4_KGM_ENG.pdf) B)
  - Jan, Feb, Mar, Dec: KEYS: Winter grounds, where Gulf and Atlantic fish mix. ([NOAA](https://www.fisheries.noaa.gov/southeast/rules-and-regulations/making-sense-mackerel) B)
  - Jan, Feb, Mar, Dec: SE: Winter grounds. Tagged Gulf fish came as far north as Fort Pierce. ([Sutherland 1980](https://repository.library.noaa.gov/view/noaa/5385) B)
  - Jun, Jul, Aug: SE: A captain says fish of 5-50 lb are common, and they like goggle-eyes. ([Capt. Carl Torsen](https://www.youtube.com/watch?v=IoHg9IheqLk) C)
  - Jun: PAN: A captain trolls cigar minnows around offshore structure. ([Capt. Kevin Lanier](https://www.floridasportsman.com/editorial/northwest-weekend-fishing-4cast/402039) C)
  - Oct: PAN: A captain keeps a bait out for them while bottom fishing. ([Capt. Mark Hotza](https://www.floridasportsman.com/editorial/forecasts-panhandle/402037) B)
- **Water temperature:**
  - 68°F is the line. It is the main trigger for their move north or south. ([GSMFC](https://www.gsmfc.org/pubs/Habitat/tables/kingmackerel.pdf) B)
  - Off west-central Florida, moving fish stay in about 68-79°F. ([ICCAT manual](https://www.iccat.int/Documents/SCRS/Manual/CH2/2_1_10_4_KGM_ENG.pdf) B)

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 1.0, depth 0.75, structure 0, front 0.9, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Seldom found in water below 68°F; best around 70-82°F.
- **front:** Temperature breaks help a little because they gather bait.
- **chlorophyll:** Water color counts a little: edges between clear and green water often hold bait.
- **depth:** Most often found in about 30-150 ft of water.
- **structure:** Often hunts bait over wrecks, artificial reefs and reef edges; spots near mapped structure score higher.
- **season:** Winter in SE Florida and the Keys; spring and fall runs on the west coast; summer up north.

**Forage:**
- all year: threadfin herring, scaled sardines, menhaden, Spanish sardines, cigar minnows, squid

### Techniques in the app

- Apr, May, Jun, Jul, Aug, Sep, Oct, Nov, NE, ECF, SE, KEYS, PAN, BIGBEND, SW (medium): Slow-troll live bait (pogies, threadfins, blue runners) or troll spoons and rigged cigar minnows around nearshore wrecks and reefs.
- Jan, Feb, Mar, Apr, Nov, Dec, SE, KEYS, ECF, SW (medium): Slow-troll or drift live baits (goggle-eyes, blue runners, pilchards) or troll spoons and rigged ballyhoo along the reef edge and over wrecks.

**Release tip:** Use circle hooks with bait, fight the fish quickly, and if you release it keep it in the water and revive it headfirst into the current until it swims off.

**Caveats:** The 68°F lower limit is well supported; the best range and the regional how common it is by month are estimates.

**Rules-file sources:** [safmc_kgm2018](https://safmc.net/documents/a5a_mcap_kingmack_fprinfo-pdf/); [iccat_kgm](https://www.iccat.int/Documents/SCRS/Manual/CH2/2_1_10_4_KGM_ENG.pdf); [gsmfc_kgm](https://www.gsmfc.org/pubs/Habitat/tables/kingmackerel.pdf); [noaa_mackerel](https://www.fisheries.noaa.gov/southeast/rules-and-regulations/making-sense-mackerel); [fwc_howtofish](https://myfwc.com/fishing/saltwater/recreational/how-to-fish/); [ifas_charlotte_bait](https://blogs.ifas.ufl.edu/charlotteco/2016/06/01/southwest-florida-baitfish-species-profiles); [crosscheck_r1](file:///mnt/project-files/hotspots/research_notes/Florida%20fish%20hot%20spot%20habitat%20rules/crosscheck_round1.md); [sutherland1980](https://repository.library.noaa.gov/view/noaa/5385)

### Trolling library (project files `trolling/trolling-library.json`)

- **NE live bait slow troll** (May, Jun, Jul, Aug, Sep, Oct, confidence medium): --- kn, bottom --- ft, water --- °F, pattern []
- **ECF lure and planer troll** (Mar, Apr, May, confidence medium): 6-8 kn, bottom 60-150 ft, water --- °F, pattern []
- **SE live bait slow troll** (Jan, Feb, Mar, Nov, Dec, confidence medium): --- kn, bottom 25-150 ft, water --- °F, pattern []
- **SW live bait slow troll** (Mar, Apr, May, Oct, Nov, confidence medium): 0.9-1.7 kn, bottom --- ft, water --- °F, pattern []
- **PAN live bait slow troll** (May, Jun, Jul, Aug, Sep, Oct, confidence low): --- kn, bottom --- ft, water --- °F, pattern []

## Changes made to this fish

- 2026-12-18 [#14](https://github.com/samhawkins29/hotspot-fishing-map/pull/14): Species audit FAIL → PASS: fixed seasons, water temp, why text, techniques, caveats. Why: every fish must show heat-map water and Top spots wherever it is in season (all months: 50/56 before, 61/61 after).
- 2026-12-18 [#17](https://github.com/samhawkins29/hotspot-fishing-map/pull/17): Trolled fish: the trolling route puts waypoints in this fish's core band (depth_ft opt_min-opt_max) and keeps legs at least halfway between min and opt_min.
- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Science round (rules v1.1): ECF Jan-Mar 0.4 -> 0.5/0.5/0.55 (tagged Gulf kings winter as far north as Ft. Pierce, sutherland1980). Proposed ECF summer upwelling dip not adopted (barile2013 gives no catch values). weights {'sst': 0.35, 'front': 0.2, 'chl': 0.15, 'depth': 0.2, 'struct': 0.3} -> {'sst': 0.35, 'front': 0.2, 'chl': 0.2, 'depth': 0.1, 'struct': 0.15}; seasonal_depth set

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "king_mackerel"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `king_mackerel`
- Science summary (project files): `hotspots/science/species/king_mackerel.md`
- Trolling techniques (project files): `trolling/trolling-library.json` → `techniques[]` where `species` is `king_mackerel`
- Audit result (project files): `hotspots/audit-2026-12-18/species-pass-fail.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/coastal_pelagic.md`
  - `hotspots/science/evidence/inshore.md`
  - `hotspots/science/evidence/new_reef_offshore.md`
  - `hotspots/science/evidence/new_sharks_inshore.md`
  - `hotspots/science/offshore-review/pelagic_weights.md`
  - `hotspots/realism-2026-12-18/backcheck.md`
  - `hotspots/realism-2026-12-18/evidence_atl.md`
  - `hotspots/realism-2026-12-18/evidence_data.md`
  - `hotspots/realism-2026-12-18/evidence_south.md`
  - `hotspots/audit-2026-12-18/findings/coastal_text.md`
  - `hotspots/audit-2026-12-18/findings/inshore_rules.md`
  - `hotspots/audit-2026-12-18/findings/inshore_scoring.md`
  - `hotspots/audit-2026-12-18/findings/inshore_text.md`
  - `hotspots/audit-2026-12-18/findings/offshore_rules.md`
  - `hotspots/audit-2026-12-18/findings/offshore_text.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/angler_techniques_and_hotspots.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/coastal_pelagics.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/crosscheck_round1.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/gapfill_pelagics.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/gapfill_reef_inshore.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/inshore_flats_fish.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/ocean_science_and_scoring_methods.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/regional_calendar_and_forage.md`
  - `hotspots/reports/Florida fish hot spot habitat rules.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
