# Fish advice checked at the source, Dec 25, 2026

Samuel asked for back checks on every process. A random 60 sourced card and tip lines were read against their pages:
47 matched, 7 were partly right, 6 were wrong. So the rest of the pages were opened too, starting with magazines, clubs
and captains, where the mistakes were. `fix_lines.py` holds every correction to `data/fish-guide.json` (applied once).

## How far it got

- The fish guide cites about 420 web pages. About 170 were opened and compared with the lines that cite them.
- 72 are YouTube talks that can't be opened from here. They were not checked in this round.
- The other 175 or so are not checked yet: Florida Museum profiles, several journal papers, some club newsletters,
  forum threads and older magazine pages. Lines from them are unchanged, and not proven either way.
- Lines counted from survey data (NOAA interviews, reef divers, longline logbooks, FWC lagoon nets) were only sampled.

**What it showed:** FWC, NOAA, stock assessment and journal lines nearly all matched. The mistakes are in lines taken from
magazines, clubs and captain reports. Forecast pages also get rewritten, so note the date and sentence when citing one.

## Why each group changed (in the order of `fix_lines.py`)

| Lines | Reason |
|---|---|
| Hooks: gray snapper, black sea bass, hogfish | FWC's reef fish rule calls for non-stainless circle hooks with natural bait in the Gulf (non-offset in state waters) and non-offset ones on the Atlantic north of 28° N. It doesn't mention jig heads, so the lines say to use a circle hook, the safe reading |
| Hogfish in the Keys | Added the chum-and-shrimp method from the same Florida Sportsman article; the "mostly speared" line is one forum diver's view and now says so |
| Vermilion, scamp, gag | "One bait halfway up" and the cut-bait advice were about red snapper. The winter plug advice was about grouper, not gag by name |
| Spanish mackerel, pompano, drum | A leader size came from another report; pompano were along the beaches; the oysters and sand fleas were for bridges and jetties |
| White marlin | Panhandle best months, spawning months and lure spread didn't match the pages cited |
| Sailfish, blue marlin | Old articles written as if they were now, a club from St. Augustine called Jacksonville, one captain's depths given to another, tagged-fish months misread |
| Mutton, yellowtail, tripletail, seatrout, triggerfish | Steps, baits or places the page doesn't give |
| Red grouper | The FWC page cited for the 2005 red tide names goliath grouper. SEDAR61-WP-06 gives a red grouper figure |
| Cobia, wahoo, queen snapper, swordfish, sheepshead | Dates, depths, months or "captains say" that the page gives for another place or fewer people |
| Red drum, seatrout, black drum, kingfish, wahoo (last group) | The Jacksonville reports cited don't name the fish, or are from another month, or say it differently |

Captain tips with the same faults were corrected in `data/expert-tips.json`; each one's `review.note` says what changed.
The `randall1967` link opened a different paper and now opens the right one.

## Known and left alone

- FWC's pompano research page is gone from its site. The lines citing it stay until a replacement is found.
- No score, season or depth setting was changed.
