# Fish advice checked at the source, Dec 25, 2026

Samuel asked for back checks on every process. A random 60 sourced card and tip lines were read against their pages:
47 matched, 7 were partly right, 6 were wrong. So the rest of the pages were opened too, starting with magazines, clubs
and captains, where the mistakes were. `fix_lines.py` holds every correction to `data/fish-guide.json` (applied once).

## How far it got

- Round 1 (`fix_lines.py`): the fish guide cites about 420 web pages. About 175 were opened and compared with the lines that cite them.
- Round 2 (`fix_lines_2.py`): the 228 pages with no proof of being read the first time. 205 were opened, 19 would not open and 4 are
  data sets that scripts count. 21 lines were corrected. The list, page by page: `pages_round_2.json`.
- The 19 that would not open (17 journal or agency papers, 2 Florida Sport Fishing articles) stay as they were. Our source notes say they were read when the
  lines were written, but not checked again. 4 more opened only in part, and the file says what could not be confirmed.
- 72 are YouTube talks that can't be opened from here. They were not checked.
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

## Why each line changed in round 2 (`fix_lines_2.py`)

| Lines | Reason |
|---|---|
| Sharpnose shark | Said most were caught past 98 ft. The survey caught more in 33-98 ft |
| Golden tilefish, permit, tarpon, snook, false albacore, blue marlin | Depth, hour, place or "a captain says" a little off from the page |
| Black drum | The club column says "big drum", not which kind |
| Swordfish | 73% squid, not 72%, and the rest of the sentence was not in the abstract. All are female past about 90 in, not 93 |
| Queen snapper, wahoo, sailfish | Main foods left out: squid and shrimp, small mahi, ballyhoo |
| Bonefish, mutton snapper, cubera snapper | Water temperature and moon days now as the page gives them |
| Bluefin tuna, sailfish in winter | What the tagging and longline papers counted |

Captain tips with the same faults were corrected in `data/expert-tips.json`; each one's `review.note` says what changed.
The `randall1967` link opened a different paper and now opens the right one.

## Known and left alone

- FWC's pompano research page is gone from its site. The lines citing it stay until a replacement is found.
- No score, season or depth setting was changed.
