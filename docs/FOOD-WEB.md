# Food web and survey catches

Two things live here: **what survey crews caught on each reef** (now part of the reef fish score) and **the food web**
(what each fish eats, where that food is and when; shown on the cards, never scored). Built 2026-12-23 because Samuel
asked for another reef fish back-check, more science behind the scoring, and a food web by area and season.

## Do reef fish follow their food?

Mostly no. They stay on a home reef and eat what is there.

- **Their own reef's record is the best clue.** Reefs where the traps caught red snapper in every earlier year caught them
  again on 85% of later sets; reefs that never had, 26%. Vermilion 75% and 21%, black sea bass 72% and 3%, red porgy 48%
  and 1%.
- **Where the bait was in past years adds little** once you know that record. Food on the reef the same day does go with
  more snapper, but part of that is simply a trap that fished well. So no prey-following score was built.
- **Tagging agrees.** Red snapper stay within about 100 ft of their reef from spring to fall (Bohaboy 2022), red grouper
  stayed over a year on average (Friess 2021), and gag picked shelter over food in a Florida experiment (Lindberg 2006).
- **Exceptions.** About half of tagged gray triggerfish keep switching reefs. Vermilion feed up in the water at night, not
  on the rock. Amberjack and almaco hunt bait over the structure. Kingfish and wahoo travel; not tested yet.
- **Bottom temperature changes the bite.** Traps in 60-200 ft off east Florida caught red snapper on 8% of sets under 64 F,
  22% at 64-68 F and about 40% above 75 F. The app has no live bottom temperature, so this is card text only.

## Survey catches in the score

`data/reef-survey.json` holds 38,231 trap sets and dives in 0.01 degree cells. `js/survey.js` turns them into a score part:

1. Visits near the spot count by distance (bell curve, 1 nm wide, nothing past 3 nm), plus 5 "average" visits, so one lucky
   set can't make a spot.
2. The catch rate is marked against the area's best tenth. An average rate is worth the same as a typical good reef (0.8),
   so surveyed reefs and the many never surveyed stay on one scale.
3. Score = habitat^(1-c) x catches^c. `c` grows with visits to at most 0.75, and shrinks to 0 on open sand no crew worked.
4. Seasons, depth limits, closed areas and month caps are unchanged. No visits within 3 nm: nothing changes.

This is main evidence, not one of the "extra factors" capped at 30%, so it can move a score more than that.

### Test on catches the score had never seen

`node dev/survey-history-check.mjs` builds the catches from years before 2021 only and scores 2021 and later.
Rank = chance that a site where the fish was caught outscores one where it wasn't (0.50 = coin flip).
Best fifth = catch rate in the app's best fifth of sites.

| Fish | Area | Caught at | Rank before | Rank after | Best fifth before | Best fifth after | All sites |
|---|---|---|---|---|---|---|---|
| Red snapper | NE | 152 | 0.46 | 0.76 | 32% | 56% | 27% |
| Vermilion snapper | NE | 113 | 0.53 | 0.62 | 21% | 30% | 20% |
| Black sea bass | NE | 78 | 0.87 | 0.96 | 50% | 61% | 14% |
| Red porgy | NE | 49 | 0.69 | 0.80 | 17% | 26% | 9% |
| Red snapper | East-central | 219 | 0.44 | 0.66 | 28% | 53% | 35% |
| Vermilion snapper | East-central | 88 | 0.55 | 0.66 | 14% | 26% | 14% |
| Black sea bass | East-central | 80 | 0.55 | 0.80 | 17% | 36% | 13% |
| Lane snapper | East-central | 47 | 0.66 | 0.76 | 14% | 21% | 7% |
| Gray triggerfish | Southeast | 63 | 0.62 | 0.66 | 11% | 13% | 8% |
| Lane snapper | Southeast | 67 | 0.49 | 0.72 | 9% | 23% | 8% |
| Gray snapper | Southeast | 36 | 0.52 | 0.61 | 5% | 8% | 4% |
| Hogfish | Southeast | 44 | 0.52 | 0.61 | 5% | 9% | 5% |
| Mutton snapper | Southeast | 77 | 0.61 | 0.62 | 11% | 14% | 10% |
| Mutton snapper | Keys | 242 | 0.50 | 0.77 | 14% | 40% | 19% |
| Yellowtail snapper | Keys | 483 | 0.45 | 0.68 | 29% | 64% | 38% |
| Gray snapper | Keys | 141 | 0.30 | 0.67 | 2% | 18% | 11% |
| Red grouper | Keys | 114 | 0.53 | 0.71 | 4% | 25% | 9% |
| Black grouper | Keys | 32 | 0.51 | 0.73 | 0% | 5% | 3% |
| Hogfish | Keys | 170 | 0.35 | 0.66 | 5% | 25% | 14% |
| Scamp | Keys | 18 | 0.65 | 0.76 | 2% | 4% | 1% |

All 47 fish and areas that use it got better, by 0.15 in rank on average. The settings (1 nm, 5 visits, 0.75) were picked on
earlier years. With half the surveyed reefs hidden from the score, the average gain was 0.08.

### Limits

- Which fish use it (`USE` in `tools/food_web_2026_12/visits.mjs`) was decided on the same held-back years, so gains for the
  weakest ones are a little flattering. The 0.8 level and the "reef where a crew worked" rule were also set after seeing them.
- Crews go back to many of the same stations. The gain is for reefs with a survey nearby, not for new water.
- East Florida traps ran April to September only. Winter is untested.
- **Left out because it didn't help:** gray triggerfish NE (0.47 to 0.40, worse) and east-central (best fifth didn't improve),
  tomtate east-central, yellowtail, goliath, almaco and lionfish in the southeast.
- **Too few catches to test:** gag and amberjack everywhere; red, black and scamp grouper off NE and east-central Florida.
- The Gulf has no station-level public data we can reach, so Gulf scores did not change.
- Survey positions are rounded (traps about half a mile). Traps count any size; divers only good-sized snappers, red and
  black grouper, hogfish and gray triggerfish (sizes in `read_ncrmp.py`, not legal limits).

## The food web: `data/food-web.json`

Source of truth, edited by hand.

- `sources`: id to title and link.
- `prey`: name, bait that copies it, where it lives, `around` (12 digits per region, January first: 0 not around, 1 a few,
  2 around, 3 peak), `depth_ft` bands (with `months` when they move), `basis` (`measured`, `paper`, `estimate`), `src`, `note`.
- `fish`: `eats` (food, `main` / `some` / `little`, optional `ft` range), `diet`, `diet_basis` (where the stomachs came from),
  `moves` (`stays`, `moves`, `follows`), `follows_food`, `finds_its_rock`, `bottom_temp`, `feeds`, `src`.

27 reef fish are in, plus kingfish and wahoo as a start. To add a fish, add its entry and any new food, then run
`node dev/food-web-check.mjs`. No size, bag or season limits go in this file.

Weak spots: many month levels outside NE Florida are estimates (each food's `note` says which). Several diets come from
the Caribbean or the Carolinas. Wahoo stomachs are all from North Carolina.

## On the cards

- **Fish card** (under "Season, food and how to fish"): what it eats, food around at that depth this month, bait that copies
  it, whether it follows food, how it picks a spot, sources. "Why here" gives the survey count when it moved the score.
- **This reef in <month>: fish and bait** (tap any reef, wreck, hard bottom or surveyed spot): up to 5 reef fish, survey
  counts within 1 nm, bait for each, and bait schools usually around. Closed fish are tagged; fish closed by a no-take area are left out.

## Rebuild

```
python3 -I tools/food_web_2026_12/read_ncrmp.py FOLDER   # diver counts 2014-2024 -> dev/reef-survey/ncrmp.json.gz
node tools/food_web_2026_12/build_survey.mjs             # -> data/reef-survey.json
node dev/survey-history-check.mjs && node dev/food-web-check.mjs
```
