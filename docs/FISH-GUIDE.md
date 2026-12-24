# Fish guide: where, when, water temperature, food and what to look for

`data/fish-guide.json`, shown on the fish card by `js/fishguide.js`. All 105 fish have an entry. It does not change any score.

- **In view on the card:** "June here" (up to two lines for the month and area) and "Look for" (one line).
- **Folded under "Season, food and how to fish":** the rest, the water temperature, what it wants, and the sources with
  their grades.
- **Gaps are shown.** "No good source found yet for the water temperature it likes." Do not fill one with a guess.

## Format

`why`, `catch`, `when`, `bigger` and `release` are filled where a source was found and left out where none was. As of Dec 24, 2026 the biggest gaps are `bigger` (80 of 105 fish), `when` (78), `catch` (63), `why` (57) and `temp` (55).
Size by depth comes from survey traps (`tools/trap_sizes_2026_12/build.py`) off northeast and east-central Florida, and from diver counts (`divers.py`, same folder) in the Keys and southeast Florida. Divers work in summer daylight down to about 100 ft and guess each length, so those lines compare depths; they don't say what you will catch. `year` lines from diver counts name the smallest fish counted.

Each fish has up to nine lists, the hows, whats and whys (Samuel, Dec 23). Every line has `text` and `src`.

| List | Meaning | Extra |
|---|---|---|
| `why` | Why it's there: what puts it on that spot or in that area | optional `regions` |
| `wants` | Food and shelter. Left off the card when the food web ([FOOD-WEB.md](FOOD-WEB.md)) already covers the fish | |
| `temp` | Water temperature it is found in | |
| `look` | What an angler should look for | optional `regions` |
| `catch` | How to catch it: bait, method, depth to fish. Replaces the older unrated line on the card | optional `months`, `regions` |
| `when` | Best time: light, tide, moon | optional `regions` |
| `bigger` | How to find bigger ones | optional `regions` |
| `release` | Letting it go in good shape | optional `regions` |
| `year` | Where it is | `months`, optional `regions` (none = all of Florida) |

`src` is an id from `data/source-reviews.json`, or `tip:` plus a captain or forum tip id. Only sources and tips graded C or
better are allowed. A tip is always worded as what a captain, club or crew says, not as fact. No size, bag or season limits.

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
