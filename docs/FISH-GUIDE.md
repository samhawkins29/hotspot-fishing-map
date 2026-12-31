# Fish guide: where, when, water temperature, food and what to look for

`data/fish-guide.json`, shown on the fish card by `js/fishguide.js`. All 105 fish have an entry. It does not change any score.

- **In view on the card:** "Look for" (one line) and "How" (one line, only if a line names this area or month).
  Lines for the area come first, then lines that name the month. With none, a captain's line from a matching area, with the port ([SHARED-HOWTO.md](SHARED-HOWTO.md)).
- **Under "See more":** every line, the water temperature, what it wants, and the sources with their grades.
- **Gaps are shown.** "No good source found yet for the water temperature it likes." Do not fill one with a guess.

## Format

`why`, `catch`, `when`, `bigger` and `release` are filled where a source was found and left out where none was. See [species/GAPS.md](species/GAPS.md) for what is still missing.
Size by depth comes from survey traps (`tools/trap_sizes_2026_12/build.py`) off northeast and east-central Florida, and from diver counts (`divers.py`, same folder) in the Keys and southeast Florida. Divers work in summer daylight down to about 100 ft and guess each length, so those lines compare depths; they don't say what you will catch. `year` lines from diver counts name the smallest fish counted.

Each fish has up to ten lists, the hows, whats and whys (Samuel, Dec 23). Every line has `text` and `src`.

| List | Meaning | Extra |
|---|---|---|
| `why` | Why it's there: what puts it on that spot or in that area | optional `regions` |
| `wants` | Food and shelter. Left off the card when the food web ([FOOD-WEB.md](FOOD-WEB.md)) already covers the fish | |
| `temp` | Water temperature it is found in | |
| `look` | What an angler should look for | optional `months`, `regions` |
| `catch` | How to catch it: bait, method, depth to fish. Replaces the older unrated line on the card | optional `months`, `regions` |
| `when` | Best time: light, tide, moon | optional `regions` |
| `bigger` | How to find bigger ones | optional `regions` |
| `release` | Letting it go in good shape | optional `regions` |
| `year` | Where it is | `months`, optional `regions` (none = all of Florida) |
| `follows` | Whether it stays on one spot, travels, or goes where the bait goes | optional `regions` |

`src` is an id from `data/source-reviews.json`, or `tip:` plus a captain or forum tip id. Only sources and tips graded C or
better are allowed. A tip is always worded as what a captain, club or crew says, not as fact. No size, bag or season limits.

**Alabama, Mississippi, Louisiana and Texas** (`AL`, `MS`, `LA`, `TX`): a line with only these regions shows only there, food and temperature lines too.
Only red snapper has a score there ([WEST](WEST.md#scores)), so a tap opens a card without one (`stateCardHTML` in `js/fishcard.js`): the state's own lines first, general lines, and that state's rules. General lines that are about Florida's water stay off.
Off Alabama, where the Panhandle's scores reach, the area is `PAN+AL`: Alabama's lines take the place of the Panhandle's on where, when and what, and both show under how to catch it, Alabama's first. Research lines: [method](../tools/gulf_universities_2026_12/README.md).

**Miami and Biscayne Bay** lie across the map's Keys and Southeast areas. A line with the region `MIAMI` shows only there, on top of the lines for the area the map puts that spot in
(`guideRegion` in `js/fishguide.js`), so nobody in Key West or Stuart gets Biscayne Bay advice. Seasons and scores don't use it.

**The Florida Middle Grounds** work the same way: a line with the region `MIDGROUNDS` shows only in a box round the federal outline (50 CFR 622.74), on top of the Big Bend's lines. Seasons and scores there are still the Big Bend's.

After a change: `python3 -I tools/build_fish_guide.py` (fills in names, links and grades), then `node dev/fish-guide-check.mjs`.

## Two catch records used to fill gaps (Dec 23, 2026)

`tools/catch_records_2026_12/` (numbers in `catch-by-month.json`). Both ran all year and record sets without the fish, so they show season
fairly. No boat and no single position is kept.

| Record | Size | Fish | Limits |
|---|---|---|---|
| NOAA longline logbooks 1992-2005 | 34,498 sets | mahi, wahoo, tunas, swordfish | Far offshore. "NE" is mostly off Georgia, half of it in over 2,300 ft; "SW" and "PAN" reach well out into the Gulf, to 88°W. The boats target swordfish and tuna. Few sets after 2000 in SE, ECF and PAN. Sets that caught none of the 19 listed kinds are missing. Temperature is the monthly satellite average near a rounded position, so it is mixed up with season |
| FWC nets, Indian River Lagoon 1997-2017 | 12,843 hauls | inshore fish, east-central Florida only | No fish sizes, so young fish count the same as keepers |

**What they say about our seasons.** Agree: mahi everywhere, blackfin tuna in the Gulf, snook, gray snapper, permit, spadefish, ladyfish,
pigfish, hardhead catfish. **Disagree, and not changed yet:**

- **Wahoo.** Longliners caught them most in June to August everywhere: 11-17% of sets off Georgia, NE and east-central Florida against 2-9% in other
  months. The app hides them off NE Florida in July and August, because captains catch them at the Ledge in winter. Both can be true, since these boats
  set far past the Ledge.
- **Bigeye tuna, east-central.** On 39-51% of sets August to November. The app has them as rare then.
- **Sheepshead, black drum, croaker, southern kingfish and mullet in the lagoon.** The months differ from ours, but young fish may be why.

Two million other catch records (OBIS) were read and left out: nearly all are summer reef dives in the Keys, so they show where
and when people dive, not what the fish wants.

## Angler survey

`tools/angler_survey_2026_12/` reads NOAA's dockside interviews (MRIP) in Florida, 2015-2025: about 202,000 trips after dropping rows NOAA filled in from other years. A boat party counts as one trip, because NOAA books the whole group's kept fish on one member.
`build.py` works out how often each fish was caught by month, area and water, and how long the kept ones were. `apply.py` puts what holds up on the cards.

- **Months:** a month is "best" when it beats the year's average beyond chance and the yearly pattern shows up in odd and even years separately. These are plain shares of interviews, kept and released fish together, not NOAA's weighted catch estimates.
- **No months for fish with closed seasons** (gag, other groupers, red snapper, triggerfish, amberjack, hogfish, snook, flounder): the calendar of open days would show, not the fish.
- **Sizes** are kept fish only, so size limits push them up, and limits can differ between state and federal water. Read them as "farther out is bigger", not as what you will catch.
- **Water:** NOAA splits the ocean at 3 miles on the Atlantic side and 10 miles on the Gulf side and in the Keys.
- **Our seasons** were then corrected from it, below.

### Seasons from the angler survey

Samuel's call, Dec 24, 2026: fix the season values that were clearly off, then find and fix the smaller misses. `seasons.py` compares and works out the
smaller corrections (`season-changes.json`); `apply_seasons.py` sets the values and holds the 18 fish and areas checked by hand, plus cobia.
In all, 89 fish and areas changed in 317 months, 38 fish. `season-before.json` holds the values from before.

- **Panhandle:** ten fish were set again on Dec 29, 2026 from Panhandle and Alabama interviews together ([evidence](../tools/panhandle_2026_12/README.md)). Ten more the same day, two of them flounder ([evidence](../tools/destin_science_2026_12/README.md)).
- **Scale:** a month with a quarter of the catch rate of the fish's best months is worth 0.4 (slow), half is 0.6, 70% is about 0.75 (hot), times the fish's own best value. This mapping is our judgment.
- **When a month changes:** the app's value must fall outside the survey's 95% range counted three ways: out of trips not after a fish with a closed season (red snapper season swamps the Panhandle summer), out of trips for the same group of fish, and without the dock that saw the fish most. Odd and even years must agree too. The smallest correction wins, and a changed month can't pass an unchanged one with better catches.
- **Tested on years it never saw:** worked out from 2015-2019 only and checked on plain 2020-2025 catch shares, the ranking of the months (1 is perfect) went from 0.49 to 0.60 on average, better for 28 of 37 fish and areas and worse for 6. Lowered months are the surer half: 96% landed closer. Raised months did so 46% of the time, partly because the app's scale starts at 0.2 and catch shares start at 0, so treat them as less certain.
- **Never hides a fish by itself.** Two hand-checked cases do: Spanish mackerel in the Keys April to September (34 of 7,063 trips) and crevalle jack off Jacksonville in November (15 of 1,104).
- **Cobia** was also compared between areas, because the app leaned south in winter. November to January, anglers caught one on 3.9% of ocean trips in the northeast, 4.8% in east-central, 1.8% in the Keys and 0.7% in the southeast. The southeast is now "Uncommon here" and the northeast shows as slow in winter instead of hidden. The northeast winter figure rests on 11 trips with a cobia out of 285.
- **Left alone:** fish marked "Uncommon here", fish with a closed season there (it changes who goes fishing; snook is only ever raised), swordfish and billfish (set from longline and observer records), and areas with under 150 catches in the survey, except those checked by hand.
- **Dropped after checking:** lower summers for tomtate and vermilion snapper off east-central Florida (NOAA trap crews caught them as usual, and `dev/reef-survey-check.mjs` got worse), winter bonnethead in the Big Bend (one county, one year) and winter red drum in the Keys (one dock).
- **Dec 25, 2026:** seven fish were then changed again in one area each, from 2005-2025 interviews, where captains' months beat the app's ([method and test](../tools/captain_tests_2026_12/README.md#the-months-changed-samuels-pick-2026-12-25)). `apply_seasons.py` applies those last.
- **Dec 29, 2026:** months that were hidden (under 0.4) in the Southwest and Big Bend, where anglers do catch the fish, now show as slow or better: 20 fish. Yellowtail snapper, graysby and yellowfin
  went from "not here" to "Uncommon here" in the Southwest ([list, method and what stayed hidden](../tools/sw_bigbend_2026_12/README.md)).
- **Dec 30, 2026:** 22 local lines for fish that had none on how to catch them in the Southeast, Southwest or Big Bend, then 5 for the Space Coast and Panhandle. Southeast barracuda north of Miami is still a gap ([method and gaps](../tools/last_howto_2026_12/README.md)).
- **Dec 29, 2026:** 19 Northeast months for six fish, from 2005-2025 interviews. Weakfish turned around: best December to March, not summer ([method and limits](../tools/northeast_2026_12/README.md)).
- **Dec 29, 2026, Space Coast and Southeast:** 13 fish now show in months that were hidden, only where anglers caught them in both 2005-2014 and 2015-2025. Lane snapper on the Space Coast is no longer "Uncommon here"
  ([list and what stayed hidden](../tools/east_coast_2026_12/README.md)).
- **Limit:** it shows what anglers caught, not how many fish were there. Weather, bait and what people were after all play a part.
