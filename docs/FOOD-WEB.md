# Food web and survey catches

Two things live here: **what survey crews caught on each reef** (now part of the reef fish score) and **the food web**
(what each fish eats, where that food is and when; shown on the cards, never scored). Built 2026-12-23 because Samuel
asked for another reef fish back-check, more science behind the scoring, and a food web by area and season.

**Gulf trawls (Dec 23, 2026).** 297 NOAA tows off west Florida (NCEI 0150631, July, August and October 2008-09) now back the Gulf
months July to October for round scad, squid, pinfish and shrimp. No tows there cover November to June, so those months are
still older estimates. Wahoo food now also counts 127 northern Gulf stomachs.

**Every fish (Dec 28, 2026).** 101 of 105 fish now have an entry. Bait was then tested on held-back catches of 33 more fish (angler trips, nets, trawls,
longlines): it helped none of them, so it stays words on the card. Results, limits, sources: `tools/bait_2026_12/README.md`.

## Do reef fish follow their food?

Mostly no. A good reef keeps producing, and fish eat what is there.

- **The reef's own record is the best clue.** Where half or more of the earlier trap sets caught red snapper, 50% of sets in
  2021-22 did too; where none had, 14%. Vermilion 27% and 11%, black sea bass 39% and 1%, red porgy 24% and 1%. Keys mutton on
  dives 48% and 15% (0.01 degree cells with 2 or more earlier visits; printed by `dev/survey-history-check.mjs`).
- **Where the bait was in past years adds little** once you know that record. Food on the reef the same day does go with
  more snapper, but part of that is simply a trap that fished well. So no prey-following score was built.
- **Tagging mostly agrees, but it is the reef that is steady, not each fish.** While on a reef, red snapper stay within about
  100 ft of it from spring to fall, yet half had left their first reef within about 6 weeks (Bohaboy 2022). Red grouper stayed
  over a year on average (Friess 2021). Gag picked shelter over food in a Florida experiment (Lindberg 2006), though 23% of
  fish caught again in an Atlantic study had moved over 100 nm (McGovern 2005).
- **Exceptions.** Gray triggerfish: 8 of 15 tagged fish kept switching reefs in one study, 64% stayed a year in another, and their
  survey record is a weak clue (15% and 10%). Vermilion feed up in the water at night, not on the rock. Amberjack and almaco
  hunt bait over the structure. Kingfish and wahoo travel, and bait didn't help find them on past catches.
- **Bottom temperature changes the bite.** Traps in 60-200 ft off east Florida caught red snapper on 8% of sets under 64 F,
  22% at 64-68 F and about 40% above 75 F (`tools/food_web_2026_12/bottom_temp.py`). Live bottom temperature is on the map and the cards since Dec 2026, but not in the score: it didn't help pick reefs (docs/BOTTOM-TEMP.md).

## Survey catches in the score

`data/reef-survey.json` holds 15,522 trap sets (2010-2023, with what the camera on each trap saw) and dives (2014-2024), and 3,717 Gulf camera stations (1995-2017), in 0.01 degree cells. `js/survey.js` turns them into a score part:

1. Visits near the spot count by distance (bell curve, 1 nm wide, nothing past 3 nm), plus 5 "average" visits, so one lucky
   set can't make a spot. Visits at half the spot's depth or less, or twice or more, don't count, and spots under 10 ft get none.
2. The catch rate is marked against the area's best tenth. An average rate is worth the same as a typical good reef (0.8),
   so surveyed reefs and the many never surveyed stay on one scale.
3. Score = habitat^(1-c) x catches^c. `c` grows with visits to at most 0.75, and shrinks to 0 on open sand no crew worked.
4. Seasons, depth limits, closed areas and month caps are unchanged. No visits within 3 nm: nothing changes.

This is main evidence, not one of the "extra factors" capped at 30%, so it can move a score more than that.

### Test on catches the score had never seen

`node dev/survey-history-check.mjs` builds the catches from years before 2021 only and scores 2021 and later.
Rank = chance that a site where the fish was caught outscores one where it wasn't (0.50 = coin flip).
Best fifth = catch rate in the app's best fifth of sites.

| Fish | Area | Caught at | Rank before | Rank after | Best fifth before | Best fifth after | All sites | Rank, nearby surveys hidden |
|---|---|---|---|---|---|---|---|---|
| Red snapper | NE | 152 | 0.53 | 0.76 | 41% | 58% | 27% | 0.57 |
| Vermilion snapper | NE | 113 | 0.48 | 0.62 | 19% | 28% | 20% | 0.50 |
| Black sea bass | NE | 78 | 0.83 | 0.95 | 52% | 61% | 14% | 0.80 |
| Red porgy | NE | 49 | 0.72 | 0.85 | 15% | 26% | 9% | 0.74 |
| Red snapper | East-central | 219 | 0.43 | 0.66 | 30% | 53% | 35% | 0.46 |
| Vermilion snapper | East-central | 88 | 0.51 | 0.62 | 14% | 25% | 14% | 0.51 |
| Black sea bass | East-central | 80 | 0.51 | 0.77 | 10% | 33% | 13% | 0.62 |
| Lane snapper | East-central | 47 | 0.60 | 0.73 | 11% | 20% | 7% | 0.73 |
| Gray triggerfish | Southeast | 63 | 0.62 | 0.67 | 11% | 12% | 8% | 0.60 |
| Lane snapper | Southeast | 67 | 0.49 | 0.70 | 9% | 22% | 8% | 0.57 |
| Gray snapper | Southeast | 36 | 0.52 | 0.62 | 5% | 9% | 4% | 0.53 |
| Hogfish | Southeast | 44 | 0.52 | 0.58 | 5% | 9% | 5% | 0.57 |
| Mutton snapper | Keys | 242 | 0.50 | 0.71 | 14% | 32% | 19% | 0.55 |
| Yellowtail snapper | Keys | 483 | 0.45 | 0.63 | 29% | 56% | 38% | 0.49 |
| Gray snapper | Keys | 141 | 0.30 | 0.58 | 2% | 14% | 11% | 0.38 |
| Red grouper | Keys | 114 | 0.53 | 0.68 | 4% | 20% | 9% | 0.55 |
| Black grouper | Keys | 32 | 0.51 | 0.62 | 0% | 2% | 3% | 0.51 |
| Hogfish | Keys | 170 | 0.35 | 0.54 | 5% | 18% | 14% | 0.37 |
| Scamp | Keys | 18 | 0.65 | 0.73 | 2% | 4% | 1% | 0.67 |

**Update, 2026-12-23:** mapped reefs now fill in the habitat score (docs/ASSESSMENT-PAPERS.md), so the southeast and Keys numbers moved. Now 42 fish and areas use survey catches,
all get better, by 0.14 on average (0.05 with the block hidden, 7 of 42 worse). Red hind, rock hind and queen triggerfish in the southeast and jolthead porgy in the Keys came out: habitat alone does as well or better. The table above and the text below are from the first test.

**Update, 2026-12-28:** NOAA's own trap file replaced the rounded one, with two more years of traps past 2021 and the cameras on them ([catch tests](../tools/catch_tests_2026_12/README.md)). Now 46 fish and areas
use survey catches, all get better, by 0.15 on average (0.05 with the block hidden). Gray snapper, mutton snapper and almaco jack joined off NE and east-central Florida; red porgy (NE) and margate (Keys) came out.

All 46 fish and areas that use it got better, by 0.13 in rank on average. The settings (1 nm, 5 visits, 0.75) were picked on
earlier years.

**The gain is for reefs crews have worked, not new water.** About 9 in 10 test visits are at spots with earlier visits. The
last column hides every survey in the spot's own 0.1 degree block (about 6 nm): the average gain falls to 0.03, 11 of 46 get
worse, and red snapper go back to near a coin flip. Exact trap spots worked only in 2021-22 are left out of this test, because they are on the map for what was caught there. Mutton snapper in the Keys and black sea bass off east-central Florida keep part
of theirs.

### Limits

- Which fish use it (`USE` in `tools/food_web_2026_12/visits.mjs`) was decided on the same held-back years, so gains for the
  weakest ones are a little flattering. The 0.8 level, the "reef where a crew worked" rule and the depth rule were also set after seeing them.
- East Florida traps ran April to September only. Winter is untested.
- **Left out because it didn't help:** gray triggerfish NE (0.47 to 0.40, worse) and east-central (best fifth didn't improve),
  tomtate east-central, and mutton, yellowtail, goliath, almaco and lionfish in the southeast.
- **Too few catches to test:** gag and amberjack everywhere; red, black and scamp grouper off NE and east-central Florida.
- Older Keys dives (1994-2013) are not used: that file splits each dive over two rows and sizes fish differently.
- The Gulf uses NOAA camera stations, tested another way because they have no dates: see "Gulf cameras" below.
- Survey positions are rounded (traps about half a mile). Traps count any size; divers only good-sized snappers, red and
  black grouper, hogfish and gray triggerfish (sizes in `read_ncrmp.py`, not legal limits).

### Gulf cameras (2026-12-23)

The Panhandle, Big Bend and southwest Florida scores now use 3,717 SEAMAP reef fish camera stations (1995-2017) from NOAA's
Gulf of Mexico Data Atlas. They list only red, vermilion and lane snapper, gag and red grouper, with no date or depth per
station. `node dev/gulf-stations-check.mjs` hides a fifth of the stations at a time and scores them from the rest.

| Area | Fish | Rank, habitat only | Rank, with cameras | Rank, own block hidden | Best fifth before | Best fifth after | Average |
|---|---|---|---|---|---|---|---|
| Panhandle | Red snapper | 0.58 | 0.68 | 0.52 | 30% | 44% | 28% |
| Panhandle | Vermilion snapper | 0.50 | 0.64 | 0.48 | 24% | 33% | 25% |
| Panhandle | Red grouper | 0.66 | 0.81 | 0.72 | 17% | 37% | 14% |
| Panhandle | Gag | 0.52 | 0.60 | 0.50 | 14% | 19% | 11% |
| Big Bend | Red snapper | 0.59 | 0.66 | 0.58 | 4% | 15% | 8% |
| Big Bend | Vermilion snapper | 0.47 | 0.59 | 0.44 | 5% | 25% | 14% |
| Big Bend | Lane snapper | 0.49 | 0.91 | 0.66 | 2% | 16% | 3% |
| Big Bend | Red grouper | 0.58 | 0.66 | 0.60 | 50% | 47% | 43% |
| Big Bend | Gag | 0.48 | 0.60 | 0.52 | 5% | 8% | 5% |
| Southwest | Red grouper | 0.48 | 0.64 | 0.49 | 21% | 36% | 20% |

Same story as the Atlantic: the gain (0.14 on average) is on reefs a camera has visited. With the cameras in the spot's own 0.1
degree block (about 6 nm) hidden, it falls to 0.015, nearly all of it Big Bend lane snapper, and five of the ten get slightly worse. Most
stations still have a camera in the next block, so that is not a test of new water: more than 3 nm from any camera, scores don't change at all. Red snapper have spread in the eastern Gulf since the
early years of this survey, so it likely understates them. Southwest red and vermilion snapper got worse with the cameras and
do not use them. New depth ranges for the Gulf and their evidence: `tools/gulf_reef_2026_12/README.md`.

**Camera reefs as map points (2026-12-29).** 521 of these reefs off the Panhandle are now also points on the map (`survey_reef_camera`). The check takes every point within reach of a hidden station
off the map first (`--no-spots` leaves them all out). Panhandle rank without and with them: red snapper 0.68, 0.69; vermilion 0.64, 0.65; gag 0.64, 0.66; gray triggerfish 0.66, 0.68 (a one-time test).
With the station's own block of cameras hidden it is about the same or slightly lower (gag 0.51, 0.50). Red grouper fell in the square-by-square check (0.34 to 0.29 in May), because cameras off the
Panhandle saw few of them on these reefs, so `survey_reef_camera` is in its `avoid_types`. In that check gray triggerfish also fell, 0.41 to 0.35. The other fish rose there, but that is
no proof: the squares and the points come from the same cameras.

## The food web: `data/food-web.json`

Source of truth, edited by hand.

- `sources`: id to title and link.
- `prey`: name, bait that copies it, where it lives, `around` (12 digits per region, January first: 0 not around, 1 a few,
  2 around, 3 peak), `depth_ft` bands (with `months` when they move), `basis` (`measured`, `paper`, `estimate`), `src`, `note`.
- `fish`: `eats` (food, `main` / `some` / `little`, optional `ft` range), `diet`, `diet_basis` (where the stomachs came from),
  `moves` (`stays`, `moves`, `follows`), `follows_food`, `finds_its_rock`, `bottom_temp`, `feeds`, `src`.

A family of baits a study couldn't split ("sardines and herrings") has `of` (its kinds) instead of months. A food nobody has counted by month has no `around`: it shows under
"Eats", never as around now. `moves`, `follows_food` and `finds_its_rock` are null when no source says; the card then says so or leaves the line out. `bait: null` on a food line means don't suggest it as bait.
`src_for` says which source backs which text (the fish files cite it).
`measured_in` lists the areas whose months come from NOAA angler interviews.

Missing, because no diet study was found: cero, jolthead porgy, blackfin snapper, yellowedge grouper. To add a fish, add its entry and any new food, then run
`node dev/food-web-check.mjs`. No size, bag or season limits go in this file.

Weak spots: many month levels outside NE Florida are estimates (each food's `note` says which). Several diets come from
the Caribbean or the Carolinas. Wahoo stomachs are all from North Carolina.

## On the cards

- **Fish card** (See more > What it eats): what it eats, food around at that depth this month, bait that copies
  it, whether it follows food, how it picks a spot, sources. "Why here" gives the survey count when it moved the score, or says survey crews did well or poorly within 3 nm.
- **This reef in <month>: fish and bait** (tap any reef, wreck, hard bottom or surveyed spot): up to 5 reef fish, survey
  counts within 1.5 nm, bait for each, and bait schools usually around. Closed fish are tagged; fish closed by a no-take area are left out.

## Rebuild

```
python3 -I tools/food_web_2026_12/read_ncrmp.py FOLDER   # diver counts 2014-2024 -> dev/reef-survey/ncrmp.json.gz
python3 -I tools/gulf_reef_2026_12/build_stations.py     # Gulf cameras -> dev/reef-survey/gulf-stations.json.gz
node tools/food_web_2026_12/build_survey.mjs             # -> data/reef-survey.json
node dev/survey-history-check.mjs && node dev/gulf-stations-check.mjs && node dev/food-web-check.mjs
```
