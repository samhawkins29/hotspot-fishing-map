# Gray triggerfish (*Balistes capriscus*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/gray_triggerfish.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Triggerfish stay right on natural and artificial reefs deeper than about 33 ft [gsmfc_gtf], and deeper than 80 ft per FWC [fwc_gtf]. Tagged fish stayed within about 150 ft of their reef [herbig2014]. In late spring and summer, they guard nests in the sand at the base of reefs [gsmfc_gtf].

- Food web, 2026-12-23: Barnacles, clams, snails and crabs. More barnacles in spring and summer, more snails and fish in fall. Off north-central Florida, mostly crabs and shrimp. (North Carolina to Florida stomachs.) Follows its food? Mixed. In one small tagging study about half kept switching reefs; in another most stayed a year. In survey traps, last year's good trigger reef was a weak clue. [docs/FOOD-WEB.md]

### Habitat and depth
- Survey check, 2026-12-22: SERFS traps; Keys divers saw good-sized fish on shallow reefs the app hid. [tools/reef_survey_2026_12/README.md]
- Adults on natural and artificial shelf reefs deeper than 33 ft (10 m) in the Gulf [gsmfc_gtf]. Hard bottom, reefs and ledges deeper than 80 ft (24 m) [fwc_gtf].
- SE US video: seen on 31% of videos, "spread across depths". Substrate and depth are both highly significant [bacheler2016].
- The upper depth bound and the core band are estimates [current_values, reef_depth_review].

### Water temperature
- No source. The app's 53.6-91.4 °F band is an estimate [current_values].
- Fish moved more and used bigger home ranges in warmer water [herbig2014]. That shows activity, not presence.

### Structure and bottom type
- Heavy use of artificial reefs [gsmfc_gtf]. Mean distance from the release reef was 152 ft (46.3 m), and 79% of fish were still present after 100 days [herbig2014].

### Fronts, water color, current
- No evidence.

### Where and when in Florida (by region)
- **PAN / BIGBEND / NE:** core regions. Weights are estimates [current_values].
- **SE / KEYS:** fewer fish (estimate).
- MRIP: NE Nov-Dec catch is about 0.16 times the peak, but effort confounds this. A mild December cut is suggested (low confidence) [snapper_jack_evidence].

### Spawning
- Late spring to summer. Eggs are laid in a nest in sand next to a natural or artificial reef head [gsmfc_gtf].
- Alabama reefs: nesting about May-Aug, with males guarding harems. This is from memory of simmons2012, not read [snapper_jack_evidence].

### Forage
- Mostly bivalves on natural reefs and barnacles on artificial reefs, plus polychaete worms, crabs, snails, urchins and sand dollars [gsmfc_gtf]. Crabs, sea urchins, shrimp, sand dollars and mollusks [fwc_gtf].

### Fishing implications
- Fish tight to the reef. Fish rarely stray more than about 150 ft from it [herbig2014].
- In summer, the sand edge at the base of reef heads holds nesting fish [gsmfc_gtf].


### Sources
- [gsmfc_gtf] GSMFC. Summary table of gray triggerfish life history for the Gulf of Mexico. https://www.gsmfc.org/pubs/habitat/tables/graytriggerfish.pdf (agency; verified this round: yes)
- [herbig2014] Herbig JL. 2014. Movement patterns of gray triggerfish around artificial reefs in the northern Gulf of Mexico. MS thesis, Auburn Univ. (SEDAR82-RD20). https://etd.auburn.edu/handle/10415/4155 (academic_other; verified this round: yes)
- [bacheler2016] Bacheler NM et al. 2016. PLoS ONE 11(9):e0162653. https://pmc.ncbi.nlm.nih.gov/articles/PMC5031447 (peer_reviewed; verified this round: yes)
- [fwc_gtf] FWC. Species profile: Gray triggerfish. https://myfwc.com/wildlifehabitats/profiles/saltwater/gray-triggerfish/ (agency; verified this round: no, round 1)
- [simmons2012] Simmons CM, Szedlmayer ST. Territoriality, reproductive behavior and parental care in gray triggerfish from the northern Gulf of Mexico (SEDAR43-RD02). https://sedarweb.org/documents/sedar-43-rd02-territoriality-reproductive-behavior-and-parental-care-in-gray-triggerfish-balistes-capriscus-from-the-northern-gulf-of-mexico (peer_reviewed; verified this round: no, title only)
- [snapper_jack_evidence], [reef_depth_review], [reef_weights_review], [current_values]: internal project files.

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
| Depth ft (min / core / max) | 40 / 70-220 / 400; confidence medium |
| Depth in ECF | 40 / 60-135 / 300 |
| Depth in KEYS | 5 / 30-220 / 400 |
| Water temp °F (min / best / max) | 53.6 / 60.8-86 / 91.4; cold kill -; confidence low |
| Weights | sst 0.05, depth 0.4, struct 0.55 |
| Structure | prefers reef_modules, ledge, hardbottom_polygon, survey_hardbottom_station, rock, concrete, vessel, metal, charted_wreck, unverified_reef_site; reach 0.5 nm; relief moderate |
| Temperature breaks | weight 0.05, any side |
| Spawning | May, Jun, Jul, Aug |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Knocker rig (light), Chicken (two-hook dropper) rig; sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| common | common | occasional | occasional | occasional | common | common |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 |
| ECF | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 | 0.7 |
| SE | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| KEYS | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |
| SW | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |
| BIGBEND | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 | 0.8 |
| PAN | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |

NE: peak all year; ECF: peak none; shown 12/12 months; SE: peak none; shown 12/12 months; KEYS: peak none; shown 12/12 months; SW: peak none; shown 12/12 months; BIGBEND: peak all year; PAN: peak all year.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:**
  - NE: Spread over the whole shelf: survey traps caught them on about 1 set in 5 at every depth from 60 to 200 ft. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - ECF: More often on the inner shelf: survey traps caught them on 21% of sets in 60-80 ft and 11% in 120-200 ft. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
- **What it's looking for:**
  - Hard bottom with growth on it: barnacles, clams, snails and crabs to crush. ([Goldman 2016](https://spo.nmfs.noaa.gov/sites/default/files/goldman.pdf) A)
- **What to look for:**
  - Fish tight to the reef. Tagged fish averaged about 150 ft from theirs. (Herbig 2016 A; [Herbig 2014](https://etd.auburn.edu/handle/10415/4155) A)
- **How to catch it:**
  - NE: Small baits and small hooks: squid, and rigs with 2/0 to 4/0 hooks. ([Capt. Roger Bump](https://www.floridasportsman.com/editorial/forecasts-northeast/402043) A; [Reel Hazardous](https://www.youtube.com/watch?v=JM3TvXGYZMk) C)
  - ECF: Small squid and cut bait, a captain says. ([Capt. Chris Cameron](https://coastalanglermag.com/?p=236045) A)
  - PAN: Frozen cigar minnows on the near reefs, from a forum report. Shrimp also works. ([dat yat, TigerDroppings Outdoor Board](https://www.tigerdroppings.com/rant/outdoor/kayak-fishing-off-the-beach-30a/97166948/) C; [Josh Jorgensen](https://www.youtube.com/watch?v=GtjAUwKm_Ps) C)
  - SE: Cast up-drift and ease the engine into reverse to slow the drift. Small chunks for triggers. ([Rich (FishAholic Fishing)](https://www.youtube.com/watch?v=zd8G-IqA890) B)
- **Best time:** no good source found yet.
- **Bigger ones:**
  - NE: Go deeper: 2.1 lb on average in 120-200 ft against 1.1 to 1.8 lb in 60-120 ft, in survey traps. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - ECF: Go deeper: 2.4 lb on average in 120-200 ft against 1.5 lb in 60-80 ft, in survey traps. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
- **Letting it go:** no good source found yet.
- **Where by month:**
  - May, Jun, Jul, Aug: Nesting. They lay eggs in the sand right beside a reef head, so fish the sand edge too. ([GSMFC](https://www.gsmfc.org/pubs/habitat/tables/graytriggerfish.pdf) B)
  - Jun, Jul: NE, ECF: Nesting peak off the Southeast, on flat sand and hard bottom near the shelf edge, about 160-255 ft. ([Farmer 2017](https://doi.org/10.1371/journal.pone.0172968) A)
  - Sep, Oct: NE: A captain rates these good trigger months. ([Capt. Brian Spencer Middleton](https://www.floridasportfishing.com/offshore/guide-spotlight-captain-brian-spencer-middleton-of-the-legend-fishing-adventures/article_29ef2b78-e7c5-11ee-af16-0353fd51bcb2.html) B)
  - Apr, May, Aug, Sep: NE, ECF: Reefs of about 60-160 ft. Survey traps caught them on about 1 set in 5 there, half as often deeper. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - May, Jun, Jul, Aug, Sep, Oct, Nov: SE: Deeper reef is better: survey divers saw them on 16-20% of dives past 60 ft and 3% inside 20 ft. ([Diver counts 2014-2024](https://www.ncei.noaa.gov/archive/accession/NCRMP-Fish-Florida) A)
- **Water temperature:**
  - Warm bottom water. Survey traps off east Florida caught them on 4% of sets below 64°F on the bottom, 12% at 68-72°F and 33% above 78°F. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 1.0, structure 0.9, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Surface water of about 61-86°F suits them; surface temperature says little about the bottom, so it counts only a little.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 80-200 ft of water.
- **structure:** Sticks close to artificial reefs, ledges, hard bottom, rock piles, sunken ships and steel reefs; spots near mapped structure score higher.
- **season:** On offshore hard bottom year-round.

**Forage:**
- all year: bivalves (natural reefs), barnacles (artificial reefs), crabs, sea urchins, sand dollars, shrimp, worms, snails

### Techniques in the app

- all year, NE, ECF, SE, SW, BIGBEND, PAN (low): Small, strong hooks with squid or cut bait right on the bottom over reefs and hard bottom; keep baits small, they are expert bait stealers.

**Release tip:** Fish from deep water often come up with a swollen belly or bulging eyes. Send it back down quickly with a descending device (best practice; check current rules), and use circle hooks and a dehooker.

**Caveats:** Only the shallow depth limit is documented; the rest are best guesses. Water temperature counts only a little: no good source gives a range for this fish, and surface temperature says little about the bottom.

**Rules-file sources:** [fwc_triggerfish](https://myfwc.com/wildlifehabitats/profiles/saltwater/gray-triggerfish/); [gsmfc_gtf](https://www.gsmfc.org/pubs/habitat/tables/graytriggerfish.pdf); [farmer2017](https://doi.org/10.1371/journal.pone.0172968); [bacheler2019_biodiv](https://repository.library.noaa.gov/view/noaa/52521); [seamapsa_serfs](https://gis.myfwc.com/hosting/rest/services/SEAMAP); [rvc_keys](https://obis-open-data.s3.amazonaws.com/index.html)

## Changes made to this fish

- 2026-12-18 [#14](https://github.com/samhawkins29/hotspot-fishing-map/pull/14): Species audit FAIL → PASS: fixed structure, why text, techniques, caveats. Why: every fish must show heat-map water and Top spots wherever it is in season (all months: 48/60 before, 60/60 after).
- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Science round (rules v1.1): spawning filled May-Aug, sand nests by reef heads; forage adds bivalves and barnacles, polychaetes, gastropods (gsmfc_gtf). weights {'sst': 0.1, 'front': 0.05, 'chl': 0.0, 'depth': 0.35, 'struct': 0.4} -> {'sst': 0.05, 'front': 0.0, 'chl': 0.0, 'depth': 0.4, 'struct': 0.55}; depth {'min': 40, 'opt_min': 80, 'opt_max': 200, 'max': 350} -> {'min': 40, 'opt_min': 70, 'opt_max': 220, 'max': 400}
- 2026-12-19 [#33](https://github.com/samhawkins29/hotspot-fishing-map/pull/33) **(PR open, not live yet)**: Atlantic spawning text (Jun-Jul, 160-255 ft). Why: Farmer 2017.
- 2026-12-22 [#88](https://github.com/samhawkins29/hotspot-fishing-map/pull/88): ECF best 70-220 -> 60-135 ft; Keys from 5 ft, best from 30 ft (was hidden under 40 ft). Why: SERFS traps; Keys divers saw good-sized fish on shallow reefs the app hid.
- 2026-12-23 [#92](https://github.com/samhawkins29/hotspot-fishing-map/pull/92): Score now uses survey catches near the spot. Held-back rank: Southeast 0.62 -> 0.67. Helps only on reefs with a survey close by. Depth, season and other values unchanged. Not used off NE (it got worse, 0.47 -> 0.40) or east-central Florida: tagged triggerfish often switch reefs.
- 2026-12-23 [#95](https://github.com/samhawkins29/hotspot-fishing-map/pull/95): No change. Note: traps rarely caught them in bottom water under 68 F, best near 81 F (SEDAR41-DW11). The app has no bottom temperature.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "gray_triggerfish"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `gray_triggerfish`
- Science summary (project files): `hotspots/science/species/gray_triggerfish.md`
- Audit result (project files): `hotspots/audit-2026-12-18/species-pass-fail.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/reef_snapper_jack.md`
  - `hotspots/science/offshore-review/reef_weights_structure.md`
  - `hotspots/realism-2026-12-18/evidence_atl.md`
  - `hotspots/realism-2026-12-18/evidence_data.md`
  - `hotspots/audit-2026-12-18/findings/reef_scoring.md`
  - `hotspots/audit-2026-12-18/findings/reef_text.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/reef_bottom_fish.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/regional_calendar_and_forage.md`
  - `hotspots/reports/Florida fish hot spot habitat rules.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
