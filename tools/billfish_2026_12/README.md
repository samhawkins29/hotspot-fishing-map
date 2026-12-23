# Sailfish, blue marlin and white marlin: tested on NOAA observer sets (Dec 23, 2026)

NOAA observers rode US longline boats and wrote down everything on each set. We used the 1,173 sets off Florida from 1992 to 2005
(314 trips; sailfish on 258 sets, blue marlin on 218, white marlin on 186). Results: `observer.json`, areas only, no positions.

| File | What it does |
|---|---|
| `build.py` | Percent of sets with each fish by area, month, bottom depth and temperature, and a rank score for each condition |
| `fetch_water.py` | Gets the surface temperature (NOAA OISST) and current (AVISO, from sea height) for each set's day and place |
| `apply.py` | Sets the new values and sources. Safe to run again; `--check` |
| `rank_test.py` | Old seasons and depths against new ones on the same sets |

Data: Southeast Fisheries Science Center, NOAA. *NOAA SEFSC Commercial Pelagic Observer Program (POP) Data*, consulted on OBIS, dataset 7aee17f1.

## What it showed

Percent of sets with the fish. In brackets, the range 9 times in 10 when whole trips are drawn again at random. Left out: NE winter (12 sets, no billfish but blue marlin on 3) and Keys summer and fall (4 sets).

| Area | Season | Sailfish | Blue marlin | White marlin |
|---|---|---|---|---|
| NE | Jun-Aug | 67 [48-80] | 33 [19-52] | 17 [4-31] |
| NE | Sep-Nov | 14 [6-22] | 14 [5-25] | 6 [0-13] |
| NE | Mar-May | 36 [17-55] | 14 [4-28] | 18 [3-39] |
| ECF | Dec-Feb | 10 [2-20] | 31 [21-45] | 19 [10-26] |
| ECF | Mar-May | 21 [11-30] | 28 [18-37] | 30 [21-39] |
| ECF | Jun-Aug | 56 [47-65] | 31 [22-40] | 14 [6-22] |
| ECF | Sep-Nov | 27 [17-36] | 20 [8-33] | 27 [17-37] |
| SE | Dec-Feb | 15 [6-26] | 18 [3-36] | 9 [3-19] |
| SE | Mar-May | 27 [17-39] | 0 (41 sets) | 7 [2-15] |
| SE | Jun-Aug | 44 [33-54] | 4 [0-7] | 12 [6-20] |
| SE | Sep-Nov | 30 [22-42] | 11 [5-16] | 11 [3-19] |
| KEYS | Dec-Feb | 12 [4-19] | 17 [6-29] | 8 [0-17] |
| KEYS | Mar-May | 21 [9-35] | 8 [2-16] | 8 [2-15] |
| SW | Dec-Feb | 3 [0-8] | 9 [4-16] | 6 [1-12] |
| SW | Mar-May | 22 [9-37] | 11 [6-17] | 8 [1-16] |
| SW | Jun-Aug | 14 [6-25] | 29 [19-42] | 28 [16-40] |
| SW | Sep-Nov | 10 [6-16] | 18 [13-25] | 22 [16-30] |
| PAN | Dec-Feb | 0 (14 sets) | 0 | 7 [0-17] |
| PAN | Mar-May | 0 (16 sets) | 0 | 0 |
| PAN | Jun-Aug | 19 [0-38] | 26 [14-40] | 19 [7-31] |
| PAN | Sep-Nov | 10 [3-19] | 31 [19-44] | 14 [0-38] |

**Rank scores** compare sets only within the same area and season. 0.5 is no link, above is "more of it is better".

| | Bottom depth | Temperature | Temperature breaks | Current |
|---|---|---|---|---|
| Sailfish, Atlantic | **0.42** shallower | 0.53 | 0.55 | 0.47 |
| Sailfish, Gulf | 0.43 | 0.48 | 0.55 | **0.39** weaker |
| Blue marlin, Atlantic | 0.57 | 0.47 | 0.52 | 0.48 |
| Blue marlin, Gulf | **0.60** deeper | **0.61** warmer | 0.46 | 0.41 |
| White marlin, Atlantic | 0.53 | 0.45 | 0.53 | 0.47 |
| White marlin, Gulf | 0.46 | 0.55 | 0.43 | **0.36** weaker |

**Conflicts we left in view.** Panhandle sailfish in April to June rest on tags (Lam 2016): none on 16 spring sets. An independent check on Dec 23 found these and 11 wording mistakes, now fixed.

Bold: the 9 in 10 range leaves out 0.5.

- **Current:** no sign that strong current helps, so there is still no Gulf Stream bonus. The current data is too coarse (15 miles) to see the edge
  of the Florida Current, so this does not rule the edge out.
- **Temperature breaks:** weak for sailfish, nothing for marlin, at the same coarse scale. Tag studies (Luo 2015) show a strong link, so the
  weight stays.

## What changed in the score

| Fish | Change | Backed by |
|---|---|---|
| Sailfish | Best depth 90-400 -> 90-600 ft. Past 1,500 ft unchanged: the score drops by about a quarter, close to what the sets show | Sets: 42% in 300-600 ft (26 sets), 39% in 600-1,000, 24% in 2,500-4,000. Captains 90-250 ft, one tournament win at 600-700. Stopping at 600 is a judgment |
| Sailfish | Summer up in ECF (0.6), SE (May 0.8, then 0.6, fall 0.5) and NE (0.7), NE fall to December up (0.6, Dec 0.5). Winter peak kept | Sets; captains and tags for winter. NE fall and December rest on one 2014 article: none of 12 sets had one in December. SE July and August rest more on a captain and spawning work: 4 of 24 sets |
| Sailfish | Panhandle Jul-Oct 0.6; Southwest Apr-Sep 0.5 | Captains (Panhandle fall); sets |
| Blue marlin | ECF 0.5 all year; SE May 0.5; Southwest Jun-Oct 0.5. Depth unchanged, now sourced | Sets. SE May: one magazine article and spawning work, and the sets disagree (none on 41 in spring, 4% in summer). Southwest October: Marlin Magazine; sets 11% |
| White marlin | ECF Feb-Dec 0.5 (summer was already 0.5; the sets show only 14% then); Panhandle Oct 0.5; Southwest Jun-Oct 0.5 | Sets; captains (Panhandle) |
| All three | Shown in Southwest Florida (were hidden as rare) | Sets, Marlin Magazine |

`rank_test.py`, season and depth parts only (0.5 is a coin flip):

| | Old | New | 1992-98 old / new | 1999-2005 old / new |
|---|---|---|---|---|
| Sailfish | 0.58 | 0.61 | 0.57 / 0.61 | 0.60 / 0.63 |
| Blue marlin | 0.56 | 0.59 | 0.58 / 0.55 | 0.58 / 0.64 |
| White marlin | 0.51 | 0.58 | 0.51 / 0.54 | 0.56 / 0.66 |

**This is a fit, not a forecast.** The new values were picked with these sets in view. The gain is modest, and blue marlin got slightly worse on the older half.

## Limits

- Longline boats, almost none in water shallower than 300 ft. They say nothing about the 90-250 ft edge where most sailfish are caught by anglers.
- They were after swordfish and tuna, 20 to 30 years ago, often at night.
- Few sets in the Keys and the Panhandle, and none in the Big Bend.
- Sets where none of the listed fish were caught are missing, so the percentages run a little high.
- Water color could not be tested. No study we found gives a color these fish prefer.

## Black marlin

Not added. FishBase has it in the Pacific and Indian Oceans, with strays into the Atlantic around the Cape of Good Hope. Mather, Jones and
Beardsley (1972) could not tell whether Atlantic reports were misidentified, and list none off Florida. We found no confirmed Florida record.
