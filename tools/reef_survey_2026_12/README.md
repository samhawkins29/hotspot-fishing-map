# Reef fish depths checked against survey catches (2026-12-22)

Samuel asked for the snapper, grouper and reef fish spots to be back-checked and made more accurate. This round scored
real survey sites with the app's own engine and asked: do sites where the fish was caught score better than sites where
it wasn't?

- `apply.py` sets the new depth ranges (safe to re-run), `sources.json` holds the sources it adds.
- `build_data.py` and `build_gulf.py` pack the survey sites into `dev/reef-survey/`.
- `node dev/reef-survey-check.mjs` runs the test (`--all` for every reef fish, `--rules FILE` for another rules file).

## Data

| Survey | Where | Used to set ranges | Held back for the test |
|---|---|---|---|
| SERFS chevron traps (SCDNR MARMAP, NOAA SEFIS), served by FWC | NE and east-central Florida, 50-300 ft, April-September | 2016, 2017, 2019 | 2021, 2022 |
| Reef Visual Census divers, good-sized fish only | Keys and Dry Tortugas, to about 108 ft | before 2010 | 2010-2018 |
| SEAMAP Gulf camera drops 1995-2017 (NOAA Gulf Data Atlas), average count per 10-minute square | Gulf side of Florida | no | all of it |
| MARMAP traps 1978-2000 (restricted license, so not in this repo) | NE and east-central Florida | only to loosen two east-central ranges (vermilion, bank sea bass) | second check |

SERFS counts fish of any size, and its positions are rounded to about half a mile. "Good-sized" is a fixed fork length per fish so juveniles don't count (examples: mutton 40 cm, lane 20 cm, gray triggerfish 28 cm; not legal limits).
Keys catch sites include repeat dives: 15,757 dives in the test years are at about 7,000 positions.

## Results on the held-back years

"Rank" is the chance that a site where the fish was caught outscores one where it wasn't: 0.50 is a coin flip, 1.00 is
perfect. "Best fifth" is the catch rate in the app's best fifth of sites.

| Fish | Area | Catch sites | Rank before | Rank after | Best fifth before | Best fifth after | Average |
|---|---|---|---|---|---|---|---|
| Black sea bass | NE | 78 | 0.57 | 0.87 | 11% | 50% | 14% |
| Tomtate | NE | 173 | 0.61 | 0.68 | 35% | 62% | 31% |
| Red porgy | NE | 49 | 0.57 | 0.69 | 18% | 17% | 9% |
| Sand perch | NE | 45 | 0.61 | 0.68 | 8% | 14% | 8% |
| Tomtate | East-central | 275 | 0.55 | 0.74 | 50% | 64% | 44% |
| Vermilion snapper | East-central | 88 | 0.42 | 0.55 | 8% | 14% | 14% |
| Gray triggerfish | East-central | 69 | 0.47 | 0.55 | 7% | 17% | 11% |
| Mutton snapper | Keys | 744 | 0.46 | 0.52 | 6% | 7% | 8% |
| Lane snapper | Keys | 144 | 0.54 | 0.60 | 2% | 2% | 2% |
| Rock hind | Keys | 129 | 0.65 | 0.67 | 2% | 2% | 1% |

Changed on thin evidence (under 10 catch sites, or a range fix the rank can't show): scamp NE and east-central (5 and 7
sites; Bacheler 2016 agrees it is a deeper fish), red porgy and bank sea bass east-central (5 and 7), snowy grouper NE
(2; traps catch some at 235-300 ft, which the app hid), gray triggerfish Keys (the app hid 57% of the sites where divers
saw good-sized ones, now 2%; its rank did not improve, 0.53 to 0.51).

Older MARMAP traps: better for red porgy (0.58 to 0.80), tomtate (0.70 to 0.85) and scamp (0.75 to 0.78) east-central and
sand perch NE (0.68 to 0.75); no real change for bank sea bass (0.58 to 0.60) and triggerfish (0.51 to 0.53, but its best-fifth
catch rate fell from 19% to 13%) east-central, scamp NE (0.84 to 0.85), black sea bass NE (0.47), red porgy NE (0.45) and tomtate NE (0.59); a little
**worse** for vermilion snapper east-central (0.66 to 0.61). Those trips covered fewer shallow sites.

## Gulf

Gulf red grouper was changed from a published survey model (SEDAR42-DW-04): adults most often at 66-197 ft, fewer at 262-328 ft,
very few past 328 ft. The app had 150-330 ft as best in February-June. The new 100-260 ft spring range is an estimate between
that and the spawning depth (about 230 ft).

The change was made first and then tested against NOAA's Gulf camera survey (3,710 drops, 1995-2017, in 57 squares off Florida;
`build_gulf.py`). "Match" is the rank correlation between the app's score and the fish count: 0 is no match, 1 is the same order.

| Fish | Squares with fish | Match before | Match after |
|---|---|---|---|
| Red grouper, May | 50 | 0.23 | 0.33 |
| Red grouper, August | 50 | 0.31 | 0.34 |
| Gag | 39 | 0.34 | 0.34 |
| Vermilion snapper | 47 | 0.34 | 0.34 |
| Red snapper | 43 | 0.26 | 0.26 |
| Gray triggerfish | 44 | 0.49 | 0.47 |
| Lane snapper | 13 | 0.18 | 0.15 |

Triggerfish and lane slipped a little because some squares near the Dry Tortugas use the new Keys ranges. No range was changed after seeing these numbers.

## What this does not show

- **The held-back years were looked at once before the ranges were final.** A first set of 27 ranges was tested. Then
  vermilion, bank sea bass and scamp east-central, scamp NE and both tomtate ranges were loosened toward the old value,
  and changes with no gain or too little data were dropped (red grouper NE and Keys, amberjack, almaco, red snapper east-central,
  lane NE and east-central, sand perch east-central, red hind, graysby, bluestriped grunt). So the table is a little
  kinder than a truly untouched test. The first-pass numbers were the same or better for the fish kept.
- Survey sites are all on known hard bottom, and many are already in the app as structure. The test ranks good bottom
  against good bottom. It says nothing about hard bottom against sand.
- December fishing is not really tested: no winter trips off east Florida and only 90 December dives in the Keys. No satellite
  water is used.
- Rank and best fifth don't always agree. East-central vermilion only went from worse than average to average, Keys mutton's
  best fifth is still below average, and NE red porgy's best fifth did not improve. East-central bank sea bass still ranks under 0.50.
- **Red snapper is not better.** Off NE Florida it is caught at every shelf depth, so depth can't rank its spots
  (0.46 NE, 0.44 east-central). Traps caught it on about half the sets at 60-90 ft (47%), and on 63% at 235-300 ft, which is nearly all one spot, so the survey does
  not support the 80 ft start in PR 22.
- No real test for gag, black grouper off the Atlantic, goliath grouper or amberjack: traps rarely catch them.
- Keys gains are small. The app's depth grid (about 0.5 nm) matches diver depths poorly on the steep reef (correlation
  about 0.3). Averaging NOAA's finer coastal relief grid to the same cells did not help; a finer grid would be needed.
- **Gulf: a coarser test.** NOAA publishes its camera counts only as averages per 10-minute square, so this shows whether the app
  likes the right part of the shelf, not the right spot. The published model behind the red grouper change may have used some of
  the same camera drops, so the two are not fully independent. No size, season or year is given, and few squares are shallower than 80 ft.
- **Southeast Florida: not tested.**
