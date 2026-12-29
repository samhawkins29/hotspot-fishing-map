# Bait fish: where and when, who eats them, and whether bait helps find fish (Dec 28, 2026)

Samuel asked (voice, Dec 28) for the catch data to be used for the bait fish too, and for a food web for every fish.

## Does knowing the bait help? No, not on any catch data we have
"Rank" is the chance that a spot or trip with the fish outranks one without it (0.5 is a coin flip). Everything was fitted on
earlier years and tested on later ones, on top of area, month and the fish's own past catches. The bar, set first: rank up by 0.02 or more,
error range above zero, better than shuffled bait, and the same way in both halves of the test years.

| Catches | Fish | Result |
|---|---|---|
| NOAA angler interviews, 492,490 boat parties, 2004-2025 | 33 | Middle gain 0.000. One of 1,744 tests passed (southwest amberjack), backwards: more bait, fewer fish. Not used |
| FWC nets and SEAMAP trawls, 142 tests | about 30 | Middle gain -0.001, none passed. Jacksonville rivers: 9 fish, none |
| NOAA longlines 1992-2005, small tunas nearby in the 4 weeks before | 7 | Wahoo, mahi, yellowfin, swordfish: 0.002 or less. Billfish: too few to tell |
| FWC big seines, on top of the catch map in PR 179 | 13 | None passed |

So **no score uses bait**. What does help is the fish's own recent or past catch nearby (wahoo on longlines: 0.556 to 0.617).
Limits: this is about where bait was caught in past weeks or years, by county, river or survey. Nobody has tested bait seen today on one reef.
Interviews never record shrimp, squid or crabs. St. Augustine has almost no nets. Small effects could be missed.

## What went into the app (words on the cards, no scores)
- **Food web:** 68 new fish and better entries for king mackerel and wahoo: 101 of 105. No diet study found for cero, jolthead porgy, blackfin snapper and yellowedge grouper.
  `diets/*.json` holds the sentence or table row behind each line; `diets/check_*.json` is a second reader's corrections, which win.
  Most papers were read as abstracts or through a page reader, not as scans. Few stomachs are from northeast Florida: each fish's `diet_basis` says where they came from.
- **Bait months:** 12 area patterns from NOAA angler interviews, mullet also from FWC nets. Rule and exceptions: `months.py`. The mullet and Panhandle menhaden exceptions were added after
  a second reader compared the interviews with the nets.
- **Foods nobody counted by month** have no months. They are listed under what a fish eats, never as around now.

## Rebuild
`python3 -I tools/bait_2026_12/months.py FOLDER` then `build.py`, then `tools/grade_sources.py`, `tools/build_species_docs.py --cards`, `tools/check_fish_files.py`, `node dev/food-web-check.mjs`.
Cleaned tables (11,000+ trawl tows, 212,341 net sets, 1.26 million interviews) and full test reports are in project files `bait-2026-12-28/`, not here. NOAA's MARMAP trawls are restricted and are not used in the app.
