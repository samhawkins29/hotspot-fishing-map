# Offshore scores tested on government catch data (December 2026)

Samuel, Dec 28 2026 (voice): "We need to get all of that information and use that. We need that in our data. For all species."

Every offshore, reef and coastal fish was held against every free catch record with a usable place or date. A setting changed only when it did better on
catches it was not set from, or when two separate sources agreed. **Fish by fish:** [FISH.md](FISH.md). **Every change with its evidence:** [changes.json](changes.json).

## What came out

- **On the same crew visits since 2021, old settings against new: rank 0.631 to 0.650** over 80 reef fish and areas (`dev/score-scale-check.mjs`). Places scoring
  90 or more caught fish at 2.0 times the usual rate, against 1.9 before. Small, and real for reefs. It does not cover trolled fish.
- **Trolled fish tested by exact spot for the first time**, with tagged fish (ICCAT files), against random water just as far from an inlet:

| Fish | Area | Tagged | Rank before | Now |
|---|---|---|---|---|
| Kingfish | all | 546 | 0.72 (0.67-0.76) | same |
| Sailfish | Keys, tagged 1997 on | 585 | 0.41 (0.37-0.46) | 0.59 (0.53-0.63) |
| Sailfish | Southeast, tagged 1997 on | 450 | 0.69 | 0.75 |
| Sailfish | East-central | 319 | 0.58 (0.55-0.61) | same |
| Blue marlin | Gulf | 485 | 0.64 (0.61-0.67) | same |
| White marlin | Gulf | 506 | 0.63 (0.60-0.66) | same |
| Blue and white marlin | Northeast | 350 | 0.50-0.51, a coin flip | same |
| Wahoo | all | 4 usable | can't be tested | same |

- **The sailfish miss:** a spot was hidden when any water within half a mile was under 70 ft. The Keys reef edge is that steep, so 45% of the
  tagged fish there sat on blank map. In the Keys and southeast only the spot itself now has to be 70 ft or deeper. Wahoo keeps the old rule and its scores are unchanged.
- **Survey catches in the score** off NE and east-central Florida now come from NOAA's own file: traps 2010-2023 at exact spots, plus what the camera on each trap saw.
  Gray snapper, mutton snapper and almaco jack use them there for the first time. Red porgy (NE) and margate (Keys) no longer use survey catches: the score does as well without.
- **Day to day water temperature, breaks and color did not help pick between spots** for wahoo, mahi, tuna or billfish on 19,407 longline sets, and other weights did no better. No weight was changed.
- **Months** mostly matched 370,000 boat parties NOAA interviewed. 28 fish and areas were off and are corrected.

## Limits

- **Many ideas were tried, about 250.** With that many, a few winners are luck. The rule was a 95% range above zero on held-back catches, or two sources.
- Tags show where people fished and tagged, not only where fish are. Random water is not water somebody fished without a bite.
- Camera sightings count fish of any size and are not proof they bite.
- Surveys run mostly April to October. Winter spots are untested.
- Interview months show what boats caught. They say nothing about which spot is better.
- Longline boats set deep hooks far out. They don't settle where to troll.
- The satellite pictures were not in the tag test for years before 2002. For 2002 on they made no difference.

## Looked good, left out

| Idea | Why not |
|---|---|
| Yellowfin in the Keys only past 1,000 ft (0.32 to 0.65 on longlines) | Samuel settled yellowfin on Dec 19 and 24, and east of 81.5 W the gain is unclear. His call |
| Mutton snapper 120-200 ft off east-central Florida | An outside check found the older cameras flat and anglers catching more close in |
| Panhandle wahoo lower in March and April | Almost no boat there caught one January to April, but among boats on offshore fishing trips of the same kind the change showed no gain (33 recent catches). Likely right, not proven |
| Bait nearby in the score | Another round tested 33 fish on held-back years: it added nothing once area, month and the fish's own past catch were known |
| Black grouper (Keys) and yellowtail (southeast) months | Set after seeing every year, so not a fair test |
| Lane snapper camera sightings | Made spots worse on lane snapper caught in traps, so only trap catches count |
| Greater amberjack survey catches, NE | The best fifth of spots caught no more |
| Red snapper best depth to 120 ft, NE | No gain once survey catches count, and deep sets did well too |
| Vermilion (east-central), bank sea bass, lionfish, lane snapper (Big Bend), spinner shark | Weak, or a second source disagreed |

## Data

| Source | What | Used for |
|---|---|---|
| NOAA SEFIS, [NCEI 0277676](https://www.ncei.noaa.gov/archive/accession/0277676) v2.2 | 6,372 trap sets, 5,665 with a camera, 2010-2023 | in the score, tests |
| [ICCAT tag files](https://www.iccat.int/en/accesingdb.html) | tagged billfish, kingfish, tuna | tests. No license is stated, so no positions are kept here |
| NOAA divers (NCRMP), Reef Visual Census | dives 1994-2024 | in the score (2014 on), depths |
| NOAA bottom longline [NCEI 0147683](https://www.ncei.noaa.gov/archive/accession/0147683), Gulf trawls (DisMAP) | 1995-2025 | depths, tests |
| University of Florida robot [NCEI 0276878](https://www.ncei.noaa.gov/archive/accession/0276878), DISL cameras [NCEI 0130920](https://www.ncei.noaa.gov/archive/accession/0130920) | Panhandle reefs | tests |
| NOAA shark nets [NCEI 0162100](https://www.ncei.noaa.gov/archive/accession/0162100) | Panhandle bays 1994-2016 | bluefish, sharks |
| NOAA longline logbooks and observers (OBIS) | 1992-2005 | tests |
| NOAA dock interviews (MRIP) | 1990-2025 | months |
| Stock assessment papers (SEDAR) | rates by month and depth | second source |

**Traps for the next person:** ICCAT sailfish dates are Excel day numbers, gear "UNCL" looks like commercial longline off NE Florida, and one position repeated on 20 or more dates is a placeholder.
MARMAP's own data has a license that forbids sharing, so none is here.

## Files

- `changes.json`, `sources.json`, `apply.py`: the changes and how they go in. `apply.py --undo` takes them out
- `build_sefis.py`: NOAA's trap and camera file to `dev/reef-survey/sefis.json.gz`. Then `node tools/food_web_2026_12/build_survey.mjs`
- `tests.json`, `fish_table.py`: every test result, and FISH.md made from it
- The test scripts and cleaned data are in the project files, `catch-data-2026-12-28/`
