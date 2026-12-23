# Swordfish: where each number comes from

What the angler reads: **Tools > Guides > Swordfish** (`data/guides/swordfish.json`), the fish card and the [fish file](species/swordfish.md).
This page is for whoever changes the scoring. Built Dec 23, 2026 because Samuel asked for a full swordfish library: science and captains, all of
Florida, Jacksonville first, with the hows, whats and whys.

## The catch record

NOAA longline logbooks 1992-2005 (public domain, OBIS copy): 35,121 usable sets between 23.5 and 31.45 N, with hooks, so catch can be counted per hook.
Rules were set on 1992-1998. 1999-2005 was held back. Nothing in the app names a boat or a single position.

Limits: commercial night lines, drifting for miles, with rough positions. Many small fish. Most deep Gulf sets were tuna trips.
The region called SW or PAN here is the slope at the edge of the Gulf, a long way out.

```
python3 -I tools/swordfish_2026_12/build_catch_cells.py <file.parquet>     # data for the check
python3 -I tools/swordfish_2026_12/analysis.py <file.parquet> [MUR folder] # moon, slope, temperature breaks, Jacksonville
python3 -I tools/swordfish_2026_12/apply.py                                # sets the rules (safe to re-run)
node dev/swordfish-catch-check.mjs --train                                 # old score against new
```

## What was set, and why

| Value | Before | Now | From |
|---|---|---|---|
| Best bottom depth | 1,200-3,000 ft everywhere, good to 25,000 | Gulf 1,000-1,800 (fades out by 3,000-3,500); Keys 900-1,900; SE 900-2,100; east-central 900-1,800; NE 1,000-2,600 | Catch per hook by depth. Captains fish 1,200-1,800 by day, 1,000-1,800 at night |
| Months | flat | August to December best off NE, a smaller fall rise in the Keys and SE, nearly flat ECF, flat Gulf | 0.4 + 0.6 x (fish per 1,000 hooks / 45), smoothed over three months |
| Southwest Florida | hidden | shown, "occasional" | 31 fish per 1,000 hooks over 900-1,800 ft (283 sets, 275 of them before 1999), about as off Miami (33). No Florida captain found, so confidence is low |
| Temperature breaks | weight 0.26 | 0.10 | Strongest quarter against weakest: Keys x1.41 (1.16-1.71), NE to east-central x0.99 (0.85-1.15), Gulf slope x1.17 (0.81-1.68). 1,867 sets, 2002-2005 |
| Drop-offs | 0.16 | 0.10 | NOAA's young swordfish closures follow the slope, and every captain fishes structure. The logbooks show no clear gain (Panhandle x1.24, 0.80-1.90) |
| Water color | 0.105 | 0 | No source |
| Surface temperature | not scored | not scored | They live below it |

The 0.4 and 45 in the months formula are our own scale (0.4 is where the app starts to show a fish). The shape is the data.

## Does it work?

Match is -1 to 1, 0 = guessing. Held-back years 1999-2005, `dev/swordfish-catch-check.mjs`:

| Region | Squares | Match before | Now | Months now |
|---|---|---|---|---|
| Panhandle | 101 | -0.23 | **0.74** | flat |
| East-central | 109 | -0.38 | 0.11 | 0.21 |
| Southeast | 58 | 0.05 | 0.18 | 0.04 |
| Keys | 147 | -0.11 | 0.03 | 0.62 |
| Northeast | 21 | 0.21 | 0.12 | **0.95** (with south Georgia) |
| All | 436 | -0.08 | **0.45** | |

On 1992-1998, the years the rules were set on: Panhandle -0.17 to 0.76, southwest 0 to 0.66, SE 0.08 to 0.10, east-central -0.36 to 0.02, Keys -0.26 to -0.01,
NE -0.22 to -0.19.

**Fish to target now** ranks swordfish 15 points lower (`SPECIAL_TRIP`): it takes a long run and its own gear, so it shouldn't be a newcomer's first pick.

Read it honestly:

- **The Gulf is the real gain.** But deep Gulf sets were mostly for tuna. Using only sets with no tuna, 42 Panhandle squares are left, nearly all inside
  the good band, and the score does not rank them (-0.26).
- **On the Atlantic side depth barely matters** between 600 and 2,700 ft. The score shows the right water, not the right spot in it.
- **NE position: no better than guessing.** 21 squares held back, and -0.19 on the 96 squares from 1992-1998. Its months are the solid part. They
  come from about 6,900 sets, only 758 of them off Florida, the rest off south Georgia. Going past 70 nm did not raise the catch off Florida.
- SE, Keys and ECF months were clearer in 1992-1998 than after. August to December against the rest, 1999-2005: SE 32 against 28, Keys 32 against 26,
  ECF 16 against 18.
- The temperature-break weight was set on 2002-2005, inside the held-back years, and this test can't see it.
- Nothing here tests daytime rod and reel fishing, or whether a hump beats flat bottom.

## Not scored, on purpose

- **Moon.** Bright against dark nights: Panhandle x1.5, Keys and off Georgia x1.1, NE x1.2, SE and east-central no difference. Anglers' reports off south Florida show no
  pattern (Davis 2017). Shown as a note.
- **Currents.** Only captains' advice on how to drift. The Gulf Stream stays out of all scores (Samuel, Dec 2026).

## Studies from elsewhere

Compared with our water in the World Ocean Atlas 2023 (`data/source-match.json`). °F at 0 / 330 / 660 / 1,300 / 1,800 / 2,300 ft, then oxygen (µmol/kg) at 1,300 ft:

| Place | °F | Oxygen |
|---|---|---|
| Off Jacksonville | 79 / 75 / 68 / 61 / 57 / 51 | 182 |
| Straits of Florida | 81 / 76 / 67 / 57 / 50 / 46 | 150 |
| DeSoto Canyon slope | 77 / 68 / 59 / 50 / 46 / 44 | 119 |
| West Florida edge | 79 / 70 / 62 / 51 / 47 / 44 | 125 |
| Hawaii | 78 / 74 / 65 / 48 / 43 / 41 | 132 |
| Southern California | 62 / 50 / 48 / 45 / 43 / 41 | 31 |
| Northern Chile | 63 / 54 / 52 / 47 / 44 / 42 | 35 |
| East Tasmania | 61 / 58 / 55 / 50 / 48 / 46 | 222 |

Deep by day, up at night and deeper under the moon hold everywhere. How deep does not carry over: it depends on light and oxygen (Abecassis 2012).
Basking on top is common off California. Florida fish do it too (all of Lerner's fish did at some point), but on a median of 0.2% of days in Dewar 2011.

## Gaps

- No named humps off Jacksonville, St. Augustine or southwest Florida from a source we may use.
- No bottom-type map this deep, so "rock turning to mud" can't be shown.
- Water clarity here against Hawaii: the satellite files would not load.
- Winter as the season for giants is a magazine writer's claim. No size-by-month record found.
- Read in part only: Davis 2017, Taylor 1992, Heemsoth 2009, Abecassis 2012, DeMartini 2000, Sepulveda 2024.
