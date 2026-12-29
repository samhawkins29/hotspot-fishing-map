# Panhandle fish, December 2026

Samuel (Dec 29, 2026, voice) saw no tuna off Destin and asked whether the Panhandle had been worked at all. This is the check of every
Panhandle fish, what changed, and what is still unknown. The rest of the Gulf is a separate piece of work.

## Why yellowfin was missing

1. The Panhandle months said 0.3 for December to February, under the 0.4 line where a fish is hidden. That was a cut from December 18, made because
   the color covered so much deep water, not because of catches.
2. The Panhandle area stopped at 87.65° W, so most of the deep rigs were not scored at all.
3. Depth counted as good from 600 ft and temperature as good only from 75°F. Neither fits this water.
4. No rig was on the map.

## Yellowfin: the test

NOAA longline logbooks, 1992-2005, north of 28.3° N. Settings were picked on 1992-1998. 1999-2005 was held back.

| Water depth | Sets with a yellowfin, 1992-1998 | 1999-2005 |
|---|---|---|
| 600-1,000 ft | 18% | 23% |
| 1,000-1,500 ft | 9% | 19% |
| 1,500-2,000 ft | 43% | 54% |
| 2,000-2,500 ft | 79% | 90% |
| past 2,500 ft | 82-97% | 82-97% |

Averaging the whole area first made winter look poor, because winter boats fished the shallower eastern side. Past 2,000 ft it is 79-97% in every month.

With the new settings, held-back sets (`dev/panhandle-check.mjs`): December to February a yellowfin on **74% of 113 sets in colored water, 7% of 70 in
blank water**. March to November 90% of 799 against 21% of 313.

This shows which water holds them. It does not rank one deep spot against another. "Had a yellowfin" is a longline set with hundreds of hooks: anglers aiming
for yellowfin got one on about 12% of 358 trips.

## Other months

NOAA dock interviews, 2015-2025, Florida Panhandle and Alabama, 85,149 trips. `season_test.py` counts only 2021-2025 trips. Rank value: 0.5 is luck.

| Fish | Before | After | Catches in a hidden month, before and after |
|---|---|---|---|
| Whiting (Gulf kingfish) | 0.31 | 0.72 | 34% to 0% |
| Blackfin tuna | 0.45 | 0.62 | 37% to 0% |
| Pompano | 0.62 | 0.62 | 8% to 0% |
| Spanish mackerel | 0.58 | 0.58 | 8% to 2% |
| Mangrove snapper | 0.57 | 0.57 | 2% to 1% |
| Barracuda, lane snapper, wahoo | about the same | | a little fewer |

Only whiting and blackfin are proven better. The others stop hiding months when people do catch them.

Every fish caught on 25 or more interview days was checked month by month. Those with a wrongly hidden month were changed, except pigfish (a bait fish) and rainbow runner (5 days). **Honest limits:** the new months were chosen looking at all years,
so the 2021-2025 test is not fully blind. Months worked out from 2015-2020 alone give nearly the same: whiting 0.68, blackfin 0.59.

Whiting is no longer scored inside St. Andrew, Choctawhatchee, Pensacola and Perdido bays: beach anglers caught them on 3.9% of trips, bay anglers on 0.3%.

## Rigs

Nine platforms in 1,000 ft or more from NOAA's chart (`platforms.json`). Yellowfin score up to 10% more within about 3 nm. Tagged fish off the Mississippi delta gathered at deep
rigs (Price and others, 2022). **How much more is our judgment**: no public catches by exact spot exist. A platform on the chart can be gone. About 45 shelf platforms were left
out because most of their chart entries are from 2002.

## Captain tips

`add_tips.py`: 13 people, 26 tips, 43 card lines. Mostly Great Days Outdoors' weekly reports. 12 tips pass the grade, the rest are kept but not shown as tips.
In November 2026 yellowfin and blackfin were caught within sight of Pensacola Beach, far shallower than the score allows. That is on the cards, not in the score.

## Not known

- Wahoo in winter: longline boats had them as often as in summer, anglers almost never. Shown as a slow month.
- Wahoo in April and November and jacks in April and May may be rated too high. Not changed.
- Bigeye in October rests on tournament winners.
- Longline records are 20 to 34 years old. Boats did not fish everywhere evenly.
- Still no Panhandle card line for goliath grouper, African pompano, hogfish and others: [GAPS](../../docs/species/GAPS.md).

## Files

The pompano and Spanish mackerel months set here were set again the same day by `tools/destin_science_2026_12`, so `apply.py` here now stops on purpose.


`changes.json` every setting with its evidence, `apply.py` puts them in (`--check`, `--undo`), `add_tips.py`, `season_test.py`, `build_cells.py` and
`catch-cells.json` for the check.
