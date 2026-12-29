# Fish files: the same sections for every fish

Samuel (Dec 23, 2026): "This should all be in a markdown file that we have matching for each fish species, so we're not missing data
that we have for one species and not for another." And for each fish: why it's there, what it's looking for, what to look for, how
to catch it. Nothing is filled in without a cited, graded source ([SOURCE-RATINGS.md](SOURCE-RATINGS.md)).

One file per fish in [species/](species/INDEX.md). **What is missing, fish by fish: [species/GAPS.md](species/GAPS.md).**

## The sections, in this order

| Question | Section | Filled from |
|---|---|---|
| Why it's there | Bottom and structure | `fish-guide.json` `why`; `food-web.json` `finds_its_rock`; the structure value, if `value-sources.json` backs it |
| | Depth | the depth values, if backed; captain and forum tips |
| | Water temperature | `fish-guide.json` `temp`; the temperature value, if backed |
| | Breaks, color and drop-offs | the front, chlorophyll and slope values, if backed |
| | Where it is by month and area | `fish-guide.json` `year`; tips. Lists the areas and months nothing covers |
| | Spawning | `hotspot-rules.json` `spawning`, if backed |
| What it's looking for | Food | `food-web.json` `diet`; `fish-guide.json` `wants`; else the `forage` value, if backed |
| | Stays put or follows | `food-web.json` `follows_food`; `fish-guide.json` `follows` |
| What to look for | Signs to look for | `fish-guide.json` `look` |
| How to catch it | Rigs and tackle | `tackle.json` rigs and setups; tips |
| | Bait and lures | `tackle.json` baits and lures; tips |
| | How to fish it | `fish-guide.json` `catch`; `slow-bite.json` `slow`; `tackle.json` `focus`; tips |
| | Best light, tide and moon | `fish-guide.json` `when`; tips that name a time of day, tide or moon |
| | Bigger fish | `fish-guide.json` `bigger` |
| | Letting it go | `fish-guide.json` `release`; tips |
| Checks | Studies from elsewhere | sources from outside the southeast, and how their water compares with ours (`source-match.json`) |
| | Size, bag and season rules | a link to the page the daily job reads. The limits themselves are never typed here |

After these come the hand-kept research notes and Notes, then the live values, changes and where the data is stored.

## What each mark means

- **✓** every line has a source graded C or better.
- **part**: some is sourced. The file says what is missing, such as "BIGBEND all year".
- **not rated**: there is a source, but it has no grade yet. Add it to `data/source-reviews.json`; a source in `tackle.json` is
  matched by id or by web address.
- **gap**: nothing usable. Our own notes don't count as a source, nor does text we marked as an estimate.
- A study from outside the southeast backs a scored value only once its water has been compared with ours and matches ([SOURCE-RATINGS.md](SOURCE-RATINGS.md)).
- **n/a**: a fish that is protected or can't be kept, so no advice on catching it.

A ✓ means there is a graded source, not that the section is finished. One tip from one area is enough for a ✓ under Bait. A food web
entry lists its sources for the whole entry, so its lines share them.

## Filling a gap

1. Read the source and add it to `data/source-reviews.json`. Then `python3 -I tools/grade_sources.py`.
2. Put the line in the data file in the table above, with its source. Never type into the sections in the fish file: the next build overwrites it.
3. `python3 -I tools/build_fish_guide.py` if the fish guide changed.
4. `python3 -I tools/build_species_docs.py --cards`, then `python3 -I tools/check_fish_files.py`. Add `--gaps` to list gaps by section.

The check fails if a fish has no file, if headings differ between fish, if a file no longer says what the data says, or if a line has
no graded source and doesn't say so. To add a section, add it to `SECTIONS` in `tools/fish_card.py`: every fish then gets it.

## Research notes

These are older and hand-kept. Many lines cite a source in brackets, but some cite nothing or say "unsourced". GAPS.md counts them per
fish. They never fill a section. On Dec 23, 2026 their headings were made the same in every file. The "What the app uses (new entry
this round)" lists were taken out of 46 files, because they were old copies of values that the live section shows.
