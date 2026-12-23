# Black sea bass (*Centropristis striata*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/black_sea_bass.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** In Florida, black sea bass are mainly a northeast Atlantic fish of small live-bottom patches, rock and ledges. On SE US video they are a mostly shallower, strongly hard-bottom species [bacheler2016]. The southern stock does not migrate seasonally [vecchio2025]. Florida-specific depth is still unsourced.

- Food web, 2026-12-23: Whatever is around, mostly crabs, shrimp, worms, small fish and clams. (NOAA profile.) Follows its food? The reef keeps producing. The southern stock does not migrate far. Reefs where the traps never caught them almost never produced later. [docs/FOOD-WEB.md]

### Habitat and depth
- Survey check, 2026-12-22: SERFS traps caught them on most sets at 60-75 ft but under 10% of sets at 135-180 ft; on held-back 2021-22 sites the rank went 0.57 -> 0.87. [tools/reef_survey_2026_12/README.md]
- SERFS traps sample hard bottom at 49-377 ft (15-115 m), from Cape Hatteras to St. Lucie Inlet. Those are survey bounds, not a preference [vecchio2025].
- Young-of-year are found at 15-30 ft (4.6-9.1 m) near shore on pavement and sponge bottom [vecchio2025].
- SE US video: "mainly shallower". Substrate highly significant and 33% of deviance explained [bacheler2016].
- Size may rise with depth and latitude (bacheler2015bsb, citation confirmed; content not read).

### Water temperature
- No thermal tolerance study exists for the southern stock. Bottom water warmed about 1.8 °F (1 °C) over the series. Warmer years gave weaker year classes and a smaller occupied area [vecchio2025].
- Trap catch rates change with temperature [bacheler2020].

### Structure and bottom type
- Hard-bottom structured habitat [vecchio2025, bacheler2016]. Spawning females mostly on live bottom and sponge-coral patch reefs [safmc_spawn].

### Fronts, water color, current
- No evidence.

### Where and when in Florida (by region)
- **NE:** the Florida core. **ECF:** moderate. Both are flat year-round, since the stock does not migrate [vecchio2025].
- **SE / KEYS:** rare, at the southern survey edge (St. Lucie Inlet) [vecchio2025].
- **Gulf (PAN / BIGBEND / SW):** a separate small subspecies of little angler interest [grouper_evidence].
- The SAFMC spawning model fits less well south of 31.5°N, near the FL-GA line [safmc_spawn].

### Spawning
- Southern stock: Feb-May, peak near the end of March [vecchio2025]. SAFMC predicts a Mar-Apr peak [safmc_spawn].

### Forage
- Not sourced.

### Fishing implications
- Off NE Florida, small live-bottom patches and ledges are the targets. Bigger fish may be deeper, but that is unconfirmed [bacheler2015bsb].


### Sources
- [vecchio2025] Vecchio JL, Finch MW, Spanik KR, Zimney A, Smart TI. 2025. Black sea bass year class strength and spatial extent from two long-term surveys off the SE U.S. Atlantic coast. Fishes 10(2):53. https://doi.org/10.3390/fishes10020053 (peer_reviewed; verified this round: yes)
- [bacheler2016] Bacheler NM et al. 2016. PLoS ONE 11(9):e0162653. https://pmc.ncbi.nlm.nih.gov/articles/PMC5031447 (peer_reviewed; verified this round: yes)
- [bacheler2020] Bacheler NM, Shertzer KW. 2020. MEPS 642:179-190. https://doi.org/10.3354/meps13337 (peer_reviewed; verified this round: yes, abstract)
- [bacheler2015bsb] Bacheler NM, Ballenger JC. 2015. Spatial and temporal patterns of black sea bass sizes and catches in the southeastern United States. Marine and Coastal Fisheries 7:523-536. https://doi.org/10.1080/19425120.2015.1095826 (peer_reviewed; verified this round: existence only)
- [safmc_spawn] SAFMC. Timing and location of reef fish spawning activity. https://safmc.net/documents/timing-and-location-of-reef-fish-spawning-activity-safmc-meeting-pdf (agency; verified this round: no, round 1)
- [grouper_evidence], [reef_depth_review], [reef_weights_review], [current_values]: internal project files.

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
| Depth ft (min / core / max) | 15 / 45-160 / 350; confidence low |
| Depth in SW | 4 / 8-60 / 150 |
| Depth in BIGBEND | 4 / 8-60 / 150 |
| Depth in PAN | 10 / 20-120 / 250 |
| Depth in NE | 15 / 45-70 / 300 |
| Water temp °F (min / best / max) | 53.6 / 60.8-86 / 91.4; cold kill -; confidence low |
| Weights | sst 0.05, depth 0.4, struct 0.55 |
| Structure | prefers rock, reef_modules, ledge, hardbottom_polygon, survey_hardbottom_station, concrete, patch_reef, charted_wreck, unverified_reef_site; reach 0.5 nm; relief none |
| Temperature breaks | weight 0.05, any side |
| Spawning | Feb, Mar, Apr, May |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Sea bass dropper rig (Rick Ryals), Sea bass jig and strip, Chicken (two-hook dropper) rig; sourced (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| common | common | hidden (rare) | hidden (rare) | occasional | common | occasional |

Sub-areas: Treasure Coast (Sebastian Inlet to St. Lucie) (ECF): occasional.

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 | 1 |
| ECF | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |
| SE | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| KEYS | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| SW | 0.6 | 0.6 | 0.6 | 0.5 | 0.5 | 0.4 | 0.4 | 0.4 | 0.5 | 0.5 | 0.6 | 0.6 |
| BIGBEND | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 | 0.6 |
| PAN | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 | 0.5 |

NE: peak all year; ECF: peak none; shown 12/12 months; SE: not shown; KEYS: not shown; SW: peak none; shown 7/12 months; BIGBEND: peak none; shown 12/12 months; PAN: peak none; shown 12/12 months.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:**
  - A reef fish: grown ones live around hard bottom, reefs and wrecks, not open sand. ([NOAA](https://www.fisheries.noaa.gov/species/black-sea-bass) B; [SC DNR](https://www.dnr.sc.gov/marine/species/blackseabass.html) B)
  - Our southern fish stay all year. They don't make the long winter move the northern ones do. ([SC DNR](https://www.dnr.sc.gov/marine/species/blackseabass.html) B)
  - NE: Hard bottom inside 100 ft is the heart of it: 81% of survey traps in 60-80 ft caught them, 3% in 120-200 ft. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - ECF: Numbers thin out south of St. Augustine: 29% of survey traps in 60-80 ft caught them, against 81% farther north. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - SE: Some move down to south Florida in cold winters. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/sea-bass/black-sea-bass/) A)
- **What it's looking for:**
  - Whatever is there: crabs, shrimp, worms, small fish and clams. ([NOAA](https://www.fisheries.noaa.gov/species/black-sea-bass) B)
  - They also pick food off the growth on the reef. ([SC DNR](https://www.dnr.sc.gov/marine/species/blackseabass.html) B)
- **What to look for:**
  - Hard bottom on the shallower part of the shelf. ([Vecchio 2025](https://doi.org/10.3390/fishes10020053) A; [Bacheler 2016](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5031447/) A)
  - NE: Survey traps did best off Nassau and Duval in 60-75 ft, and off Matanzas around 90 ft. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - ECF: Survey traps did best between New Smyrna and Cape Canaveral around 65 ft, and off Fort Pierce around 80 ft. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - Spawning males turn bright blue with a hump on the head. ([NOAA](https://www.fisheries.noaa.gov/species/black-sea-bass) B)
- **How to catch it:**
  - Drop squid, shrimp or cut bait to the bottom, or a jig tipped with squid. Light to medium tackle is enough. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/sea-bass/black-sea-bass/) A)
  - Jan, Feb, Dec: NE: A Jacksonville captain did well about 11 miles out on squid and frozen sardines. ([Capt 2017](https://www.cyberangler.com/fishing-reports/florida/jacksonville/bottom-bite-snappe-grouper-35220.htm) C)
  - NE: Another uses pinfish, live or cut in chunks, and one bait can catch several. ([Capt 2016](https://fishingbooker.com/reports/view/6400) C)
  - Jan, Feb, Mar, Dec: In winter they are extra aggressive and may follow or hold the lead all the way up. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/sea-bass/black-sea-bass/) A)
- **Best time:**
  - Daytime. They feed mostly in daylight. ([SC DNR](https://www.dnr.sc.gov/marine/species/blackseabass.html) B)
  - Tagged fish off the mid-Atlantic coast rose off the bottom by day and stayed tight to it at night. ([Secor 2021](https://tethys.pnnl.gov/sites/default/files/publications/Secor_etal_2021.pdf) B)
- **Bigger ones:**
  - NE: Go deeper. The average trapped fish was 0.4 lb in 60-80 ft, 0.6 lb in 80-100 ft and 0.7 lb in 100-120 ft. You catch fewer, but bigger. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - ECF: Past 80 ft helps a little: 0.7 lb on average in 80-100 ft against 0.5 lb in 60-80 ft. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - The biggest are mostly males. They start as females and change at about 8 to 13 inches. ([SC DNR](https://www.dnr.sc.gov/marine/species/blackseabass.html) B; [NOAA](https://www.fisheries.noaa.gov/species/black-sea-bass) B)
  - PAN: Florida's record, 5 lb 1 oz, came from near Panama City. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/sea-bass/black-sea-bass/) A)
- **Letting it go:**
  - From about 50 ft and deeper they can bloat. If one has a swollen belly, bulging eyes or can't swim down, send it back with a descending device. ([FWC](https://myfwc.com/fishing/saltwater/outreach/barotrauma/) A)
  - Have the descending device rigged before you drop. ([Nick Haddad](https://www.saltwatersportsman.com/howto/when-to-descend-bottom-fish/) A)
- **Where by month:**
  - Jan, Feb, Mar, Dec: NE: A captain's best season. Most of their spots are in 65-90 ft. ([Rick Ryals](https://www.floridasportsman.com/editorial/black-sea-bass-fishing/538977) B; [Rick Ryals](https://www.floridasportsman.com/editorial/black-sea-bass-fishing/538977) A)
  - Apr, May, Jun, Jul, Aug, Sep: NE, ECF: Shallow reefs hold most: 53% of trap sets inside 70 ft caught them, 20% at 90-110 ft. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)
  - Oct: SW: A captain finds them in 10-20 ft. ([Capt. Ray Markham](https://www.floridasportsman.com/editorial/west-central-weekend-fishing-forecast/402040) C)
  - Jan, Feb, Mar, Apr, May: NE, ECF: They gather to spawn from about January to May. ([FWC](https://myfwc.com/wildlifehabitats/profiles/saltwater/sea-bass/black-sea-bass/) A; [SC DNR](https://www.dnr.sc.gov/marine/species/blackseabass.html) B)
  - all year: NE, ECF: Fewer than there used to be: 26% of survey traps caught them in 2016-17, 13% in 2021-22. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A; [Vecchio 2025](https://doi.org/10.3390/fishes10020053) A)
- **Water temperature:**
  - Colder bottom water, better bite: in a Carolinas to Florida trap study, how readily they went in the trap fell by about four fifths from the coldest to the warmest water. ([Bacheler 2020](https://int-res.com/abstracts/meps/v642/p179-190) A)
  - A captain finds the best bite off northeast Florida with water around 60°F. ([Rick Ryals](https://www.floridasportsman.com/editorial/black-sea-bass-fishing/538977) B)
  - The southern stock does better in cooler years. ([Vecchio 2025](https://doi.org/10.3390/fishes10020053) A)
  - Mixed evidence: survey traps off east Florida caught them most in the warmest, shallowest water. ([Trap survey 2016-2022](https://gis.myfwc.com/hosting/rest/services/SEAMAP) A)

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0, depth 1.0, structure 1.0, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Best in about 61-86°F water; below about 54°F they thin out or move on.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Most often found in about 30-150 ft of water.
- **structure:** Sticks close to bottom structure such as rock piles, artificial reef modules, ledges and hard bottom; spots near mapped structure score higher.
- **season:** Year-round; most common off NE Florida.

### Techniques in the app

- all year, NE, ECF, BIGBEND, PAN (low): Two-hook bottom rig with cut squid or fish over rock piles, reef sites and hard bottom.

**Release tip:** Fish from deep water often come up with a swollen belly or bulging eyes. Send it back down quickly with a descending device (best practice; check current rules), and use circle hooks and a dehooker.

**Caveats:** Depth for Florida is a best guess. On the Gulf side (SW, Big Bend) sea bass run small and shallow, best 8-60 ft, after Gulf captains' reports of sea bass in 6-20 ft off Homosassa and Tampa Bay; Panhandle best 20-120 ft (estimates, Dec 2026 back-check). Water temperature counts only a little: no good source gives a range for this fish, and surface temperature says little about the bottom.

**Rules-file sources:** [safmc_spawning](https://safmc.net/documents/timing-and-location-of-reef-fish-spawning-activity-safmc-meeting-pdf); [vecchio2025](https://doi.org/10.3390/fishes10020053); [fs_bigbend_forecast_seabass](https://floridasportsman.com/editorial/forecasts-big-bend/402038); [fs_westcentral_forecast_seabass](https://www.floridasportsman.com/editorial/west-central-weekend-fishing-forecast/402040); [seamapsa_serfs](https://gis.myfwc.com/hosting/rest/services/SEAMAP); [bacheler2016](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC5031447/)

## Changes made to this fish

- 2026-12-18 [#14](https://github.com/samhawkins29/hotspot-fishing-map/pull/14): Species audit PASS → PASS: fixed structure, why text, techniques, caveats, forage. Why: every fish must show heat-map water and Top spots wherever it is in season (all months: 24/24 before, 24/24 after).
- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Science round (rules v1.1): spawning Mar-Apr -> Feb-May, peak late Mar (vecchio2025). weights {'sst': 0.1, 'front': 0.05, 'chl': 0.0, 'depth': 0.35, 'struct': 0.4} -> {'sst': 0.05, 'front': 0.0, 'chl': 0.0, 'depth': 0.4, 'struct': 0.55}; depth {'min': 10, 'opt_min': 30, 'opt_max': 150, 'max': 300} -> {'min': 15, 'opt_min': 45, 'opt_max': 160, 'max': 350}
- 2026-12-21 [#gaps-2026-12-21](https://github.com/samhawkins29/hotspot-fishing-map/pull/gaps-2026-12-21) **(PR open, not live yet)**: Gulf depths: SW and Big Bend best 8-60 ft (4-150), Panhandle best 20-120 ft (10-250). Why: Gulf sea bass run small and shallow; captains report them in 6-20 ft off Homosassa and Tampa Bay. Estimates.
- 2026-12-22 [#88](https://github.com/samhawkins29/hotspot-fishing-map/pull/88): NE best depth 45-160 -> 45-70 ft (15-300). Why: SERFS traps caught them on most sets at 60-75 ft but under 10% of sets at 135-180 ft; on held-back 2021-22 sites the rank went 0.57 -> 0.87.
- 2026-12-23 [#92](https://github.com/samhawkins29/hotspot-fishing-map/pull/92): Score now uses survey catches near the spot. Held-back rank: NE 0.87 -> 0.96; East-central 0.55 -> 0.80. Helps only on reefs with a survey close by. Depth, season and other values unchanged.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "black_sea_bass"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `black_sea_bass`
- Science summary (project files): `hotspots/science/species/black_sea_bass.md`
- Audit result (project files): `hotspots/audit-2026-12-18/species-pass-fail.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/reef_grouper_deep.md`
  - `hotspots/science/offshore-review/reef_depth_location.md`
  - `hotspots/science/offshore-review/reef_weights_structure.md`
  - `hotspots/realism-2026-12-18/evidence_atl.md`
  - `hotspots/realism-2026-12-18/evidence_data.md`
  - `hotspots/audit-2026-12-18/findings/reef_rules.md`
  - `hotspots/audit-2026-12-18/findings/reef_scoring.md`
  - `hotspots/audit-2026-12-18/findings/reef_text.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/gapfill_reef_inshore.md`
  - `hotspots/research_notes/Florida fish hot spot habitat rules/reef_bottom_fish.md`
  - `hotspots/reports/Florida fish hot spot habitat rules.md`
  - `hotspots/science/BACKCHECK.md`
  - `hotspots/science/CHANGES.md`
  - `hotspots/audit-2026-12-18/backcheck.md`
<!-- live:end -->
