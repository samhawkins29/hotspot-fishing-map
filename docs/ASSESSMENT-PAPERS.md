# Papers from the red snapper rulings

Samuel asked (Dec 23, 2026) for the data in the stock assessment papers behind the two federal rulings on South Atlantic red
snapper (*Slash Creek v. Raimondo*, 2025; *SFA v. Lutnick*, 2026). The rulings themselves hold no catch locations. They rest on NOAA's
SEDAR assessments 15, 24, 41 and 73 (with its 2024 update). SEDAR 90 is the newest one. All 412 files linked from those five pages on sedarweb.org were
downloaded and searched for places, depths, seasons, bait, hooks and temperature. About 30 are scans of old reports with no text; of those, only
Moe 1963 was read page by page. Working papers are drafts for reviewers, so where a journal paper or a state report says the same thing, that is what is cited.

## The find: a 1963 map of the fishing grounds

Moe, M.A. Jr. 1963, *A Survey of Offshore Fishing in Florida*, Florida State Board of Conservation Professional Papers Series No. 4
([SEDAR28-RD05](https://sedarweb.org/documents/s28rd05-a-survey-of-offshore-fishing-in-florida/), a state government report). A state biologist
interviewed party, charter and commercial captains in every port and tabled their grounds: name, position, depth, bottom, fish caught in order, best season
and how hard it was fished. It covers the Mayport party boats (Hammer Grounds, North East Grounds, Big Grounds, 15's and 16's, East Grounds, Main 14's and 15's, East South East and South East Grounds).

In the app: **Layers > Old fishing grounds (1963)**, off by default. `tools/old_grounds_1963/grounds.txt` is the hand transcription of 187 grounds;
`build.py` makes `data/old-grounds.json`. Left out: three with no fixed place (the whole 40 Fathom Edge, a trolling line off Fort Lauderdale, and "within 7 miles of shore"
from Miami to Palm Beach County). Names: his "Black Grouper" is the gag and his "Yellow Eye Snapper" is the silk snapper (from his species list).

**Back-check**

- Printed depth against today's depth grid: 179 of 187 agree. The other 8 say so on the card.
- Where the printed position and the report's own map disagree and the map is clear, the map is used, and the card says what was printed. Long slanted grounds were redrawn from the map.
- A second reader checked about 120 of the 187 rows against the page images. That found two grounds with their seasons swapped (Main 14's and 15's, 15 Mile Bank), now fixed.
- Headboats today (NOAA boat tracks, 2025, used only as a group): share of stops inside the 1963 party and commercial grounds, against random water at the same run and depth.

| Port | Stops inside | Random water |
|---|---:|---:|
| Port Canaveral (Canaveral Princess, 122 stops) | 83% | 49% |
| Panama City (2 boats, 130 stops) | 75% | 56% |
| Port Canaveral (Orlando Princess, 24 stops) | 38% | 38% |
| Fort Lauderdale, Tampa Bay area (4 boats, 308 stops) | 1-9% | 1-11% |

  Off Fort Lauderdale the report gives single points on a reef that runs the whole coast, so few stops land in one. No Mayport headboat broadcasts its position, so Mayport can't be tested this way.
- Survey catches: **no better inside the grounds than at the same depth and latitude outside.** East Florida trap crews caught red snapper on 31% of sets inside grounds listed for them and 33%
  outside, vermilion on 26% and 38%. Those crews only fish known hard bottom, so this compares reef with reef. Gulf cameras lean the right way for gag (15% and 9%) and red grouper (28% and 23%).

So the grounds show where boats go, not that a spot is better than the next reef. **They are a map layer and are not in the hot spot score.**

## Mapped reefs now fill in

The app draws reef and hard bottom areas from FWC's statewide map, but the score only knew about one point per 2 km of them. Headboat tracks off
Fort Lauderdale sit inside those mapped reefs 60% of the time against 13% for water a mile or two away. `tools/reef_fill_2026_12/build.py` puts one point in each half-mile square
of mapped reef or hard bottom (`data/reef-fill.json`, 8,336 points). They get no ring, no name and no "several reefs close together" bonus, and only bottom
reef fish use them: kingfish, sailfish, redfish and the rest score as before.

Points in Dry Tortugas National Park stay in. The park's no-take area is closed by its outline, so nothing scores there. Leaving the park out was tried, and it dropped mutton snapper
in the Keys from 0.60 to 0.48 on the 2010-2018 dives.

| Test (rank: 0.5 is a coin flip) | Before | After |
|---|---:|---:|
| Headboat stops off Palm Beach against water 1-3 nm away | 0.54 | 0.65 |
| Headboat stops off Fort Lauderdale | 0.76 | 0.82 |
| Same two, survey catches included | 0.53, 0.79 | 0.62, 0.84 |
| 2021 and later dives, habitat only: Keys, average of 21 fish | 0.497 | 0.517 |
| 2021 and later dives, habitat only: southeast, average of 21 fish | 0.532 | 0.542 |
| Canaveral, Tampa Bay, Panama City headboats | 0.74, 0.58, 0.53 | no change |

Better in the Keys: gray, mutton and yellowtail snapper, black grouper. A little worse there: scamp (0.65 to 0.60), white grunt (0.47 to 0.43) and red hind (0.46 to 0.42). Worse in the southeast on habitat alone: gray snapper (0.52 to 0.45), lane snapper (0.49 to 0.44) and mutton snapper (0.61 to 0.58);
with survey catches added, gray and lane end up the same as before. Red hind, rock hind and queen triggerfish in the southeast and jolthead porgy in the Keys no longer gain from survey catches, so they went back to habitat alone.

**Panama City is still a coin flip.** Its boats fish natural bottom that no free map shows.

## What the papers say, next to the app's settings

| Fish | Paper | App | Change |
|---|---|---|---|
| Red snapper depth, east Florida | Charter boats in the short federal seasons averaged 92-110 ft off NE Florida every year reported, 2017-2024, 17-25 miles out (FWC season reports, SEDAR90-RD03 to RD10). Survey video: most common near 130 ft, about 95% inside 250 ft (SEDAR 90 data report). | best 60-200 ft, shown 40-400 | none, agrees |
| Red snapper size and depth | Fish over 20 in were spread over all depths; small ones are shallower (Mitchell et al. 2014, SEDAR41-RD34) | not scored | none |
| Red snapper and bottom | None seen on stations with no structure (Bacheler et al. 2025, SEDAR90-RD35) | needs structure | none |
| Red snapper food | Generalist: shrimp, crabs, squid, grunts, herrings and bottom fish; more fish as they grow (SEDAR 90) | same in the food web | none |
| Red snapper in cold upwelling | Rise off the bottom into warmer water (Bacheler et al. 2021) | noted in the fish file | none |
| Gray triggerfish | Seen on under 20% of sets below 68 F bottom water, best near 81 F, rare past 300-330 ft (SEDAR41-DW11) | shown to 300-400 ft; the app has no bottom temperature | note only |
| Hooks | Offset J hooks caused a likely deadly hook wound 4.2 times as often as flat circle hooks in red snapper, 8.4 times in black sea bass (FWC charter survey, SEDAR73-RD12) | circle hooks advised | none |
| Spawning months | Sedberry et al. 2006 (SEDAR24-RD37) checked ripe females month by month | seven fish were off | fixed: red porgy (peaks November to February, not March-April), knobbed porgy, bank sea bass, tomtate, sand perch, snowy grouper, rock hind |

Sources disagree on two. Tomtate: April-May in an older study, May to July with none ready in April in Sedberry. Snowy grouper: Sedberry's ripe females were 615-990 ft deep, mostly May to August.

Spawning months are reference text in the fish files, not part of the score. Patch: `tools/assessment_papers_2026_12/apply.py`.

**Handle with care:** NOAA's own check of headboat logbooks (SEDAR24-DW06) found positions too shallow or too far out to be real, and
a Mayport headboat captain told SEDAR 41 that the logbooks were unreliable before about 2009 (SEDAR41-DW40). Headboat logbook positions are not used here.
