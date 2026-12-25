# Source ratings, and how they count in the score

Samuel's rules (Dec 23, 2026): **never fill in anything without a cited source**, and **every source is rated and the
rating counts in the algorithm**. Where no source says, the app leaves a gap and says it is unknown.

| File | What it is |
|---|---|
| `data/source-reviews.json` | Hand-kept. Every source: what kind it is, how much of it we read, where the work was done |
| `data/value-sources.json` | Hand-kept. Which sources back each scored value (depth, water temperature, structure...) of each fish |
| `data/source-match.json` | Hand-kept. For a study from outside our waters: how its water compares with ours |
| `data/florida-waters.json` | Built by `tools/florida_waters.py`. Our surface temperature by month and area, and bottom temperature by depth off east Florida |
| `data/source-grades.json` | Built. A grade per source, and how far each value of each fish can be trusted (0 to 1) |
| `tools/grade_sources.py` | Builds the grades. `--check` says if they are out of date, `--gaps` lists every scored value with no source |

## The grade

The cut-offs are the same as for captain and forum tips ([TIP-TRUST.md](TIP-TRUST.md)): A 80, B 60, C 40, D 20, F under 20.
**A source under C backs nothing.** Points add up:

| | Points |
|---|---|
| Kind | survey counts 55, peer-reviewed paper 50, technical report 45, agency page 35, university page 30, tackle maker 25, magazine or charter page 10, tackle store article 5, forum 5 |
| Did we read it | yes +20, only part (abstract, summary) +10, not checked again -15, never opened -40 |
| Where | Florida +20, southeast US or Gulf +15, a review of the fish everywhere it lives (or a how-to that names no place) 0, anywhere else 0 plus up to 15 for how well its water matches ours |
| Has a link | +5 |

So a Florida paper or Florida agency page read in full is an A, an agency page from elsewhere is a B or C, and a paper never
opened backs nothing until someone reads it. "Not checked again" means an earlier round read it but this one did not: about 100
sources are like that, mostly graded B or C. Two values rest only on them (bluefin tuna water color, little tunny depth).

**A source must be about the same thing as the value.** How deep a tagged wahoo swims says nothing about how deep the bottom is, so
swimming-depth studies do not back `depth`, which is bottom depth. Catch rates by season do not back water temperature.

## Studies from elsewhere: does it apply here?

Samuel, Dec 23, 2026: research can be worldwide, but it has to apply in our area, and we have to show how the waters are alike.

So a study from outside Florida and the Southeast backs nothing until it has a record in `data/source-match.json`, one per study
and fish. The record sets what the study reports next to what we have:

| Condition | How ours is known |
|---|---|
| `surface_temp_f` | Satellite averages by month, filled in by the tool from the regions and months listed |
| `bottom_temp_f`, `depth_ft` | A number range and where it comes from (`here_src`) |
| `bottom`, `season`, `currents`, `water_color` | Words, a yes / part / no, `how`, and `here_src` |

- **Number ranges are worked out, not judged:** three quarters or more of the study's range found here is a yes, a quarter or more is part, less is a no.
- **Leave out what the study doesn't report.** At least 2 conditions have to be compared.
- **The condition the value is about must be one of them, and can't be a no:** temperature for a temperature value, depth for depth, bottom for
  structure, water color for chlorophyll, temperature or currents for breaks, depth or bottom for the shelf edge.
- **Points:** 15 times the average (yes 1, part a half, no 0). So the best a study from elsewhere can do is the same as one from the Southeast.
- `stock` says in words whether it is the same group of fish. It is shown, not scored.

First pass, Dec 23: 7 studies have a record, all already in use. Wahoo off Baja, mutton snapper and red hind in the Virgin Islands and queen snapper off
Puerto Rico match well. Hawaii bigeye match on temperature but not on depth. Bahamas bonefish creeks get hotter and colder than our
monthly averages show, so they back depth but no longer back temperature. Two white marlin studies and a Texas snook study have no record yet and back nothing until they do.
Reading them again also found a mistake: the queen snapper study gives no depth for silk snapper, so silk snapper depth now has no source.

## How it counts

A value's trust is its best usable source, plus 5 points for each further usable one, up to 100. No usable source is 0.
In `js/hotspot-engine.js` each factor's weight is multiplied by `0.5 + 0.5 × trust`. The weights are averaged, so this
shifts a fish's score toward its better sourced factors. An unsourced factor still counts, at half weight.
Since 2026-12-25 it also limits how high the fish can score: 95 when all of its score rests on good sources, 90 at three quarters, 85 at half,
74 at none ([SCORING.md](SCORING.md#how-high-a-score-can-go)). Before that, weak sourcing only moved weight around and could even raise a score.

**Why half and not zero:** with zero, fish with no temperature study would lose temperature completely. Floors of 0.75,
0.5 and 0.25 were tried against the survey catches (`node dev/reef-survey-check.mjs --all`). Average rank of real catches
(0.5 is a coin flip, higher is better):

| Area | Before | Half (used) |
|---|---|---|
| Northeast | 0.602 | 0.603 |
| East-central | 0.558 | 0.559 |
| Keys | 0.543 | 0.545 |
| Gulf | 0.315 | 0.317 |

That is a very small gain and no fish got clearly worse. It is a fairness rule, not a big accuracy gain. The surveys can only
test depth and structure: they say nothing about water temperature, breaks or color, where most of the missing sources are.
Inshore scores (`data/inshore-rules.json`) do not use the ratings yet.

## Adding a source or a value

1. Read the source. Add it to `source-reviews.json` with `read: "yes"` only if you did.
2. List it under the fish and value in `value-sources.json`.
3. Run `python3 -I tools/grade_sources.py`, `python3 -I tools/build_fish_guide.py` and `node dev/fish-guide-check.mjs`.

## Still no usable source (Dec 23, 2026)

These older values are estimates. They still count, at half weight, until Samuel decides what to do with them. Seasons are
separate: `season_basis` in the rules file is "estimate" for 68 fish and part sourced for 37. The current list is always
`python3 -I tools/grade_sources.py --gaps`.

- **Depth** (29): Silk snapper, Wahoo, Blackfin tuna, Skipjack tuna, Bluefish, Tripletail, Spinner shark, Sheepshead, Gulf flounder, Weakfish, Southern kingfish (whiting), Ladyfish, Striped mullet, Blackfin snapper, African pompano, Banded rudderfish, Bigeye tuna, Rainbow runner, Bonnethead, Shortfin mako, Lemon shark, Blue runner, Atlantic croaker, Sand seatrout (white trout), Gulf kingfish (whiting), Spot, Gafftopsail catfish, Hardhead catfish, Silver perch.
- **Water color** (14): Wahoo, Sailfish, Blue marlin, White marlin, Swordfish, Yellowfin tuna, Blackfin tuna, Skipjack tuna, King mackerel (kingfish), Spanish mackerel, Cobia, Little tunny (false albacore, 'bonito'), Bigeye tuna, Rainbow runner.
- **Kind of structure** (30): Sailfish, Blackfin tuna, King mackerel (kingfish), Spanish mackerel, Bluefish, Crevalle jack, Bull shark, Spotted seatrout, Florida pompano, Weakfish, Southern kingfish (whiting), Ladyfish, Striped mullet, Rock hind, Silk snapper, Blackfin snapper, Queen triggerfish, African pompano, Banded rudderfish, Lionfish (invasive), Bigeye tuna, Rainbow runner, Lemon shark, Blue runner, Atlantic croaker, Northern kingfish, Spot, Horse-eye jack, Silver perch, Spottail pinfish.
- **Shelf edge** (5): Blackfin tuna, Skipjack tuna, Silk snapper, Queen snapper, Blackfin snapper.
- **Water temperature** (58): Yellowfin tuna, Cero, Tripletail, Great barracuda, Spinner shark, Yellowtail snapper, Lane snapper, Cubera snapper, Gag grouper, Red grouper, Black grouper, Goliath grouper, Greater amberjack, Almaco jack, Gray triggerfish, Hogfish, Black sea bass, Red porgy, Permit, Sheepshead, Southern flounder, Gulf flounder, Weakfish, Southern kingfish (whiting), Striped mullet, White grunt, Rock hind, Yellowfin grouper, Queen triggerfish, Atlantic spadefish, African pompano, Banded rudderfish, Rainbow runner, Bonnethead, Great hammerhead, Blue runner, Atlantic croaker, Sand seatrout (white trout), Gulf kingfish (whiting), Northern kingfish, Spot, Bank sea bass, Bluestriped grunt, French grunt, Gafftopsail catfish, Graysby, Hardhead catfish, Horse-eye jack, Jolthead porgy, Knobbed porgy, White margate, Nurse shark, Pinfish, Sand perch, Schoolmaster, Silver perch, Spottail pinfish, Whitebone porgy.
- **Temperature breaks** (56): Spanish mackerel, Cero, Bluefish, Tripletail, Great barracuda, Bull shark, Yellowtail snapper, Goliath grouper, Greater amberjack, Almaco jack, Spotted seatrout, Permit, Sheepshead, Gulf flounder, Weakfish, Southern kingfish (whiting), Ladyfish, Striped mullet, White grunt, Rock hind, Yellowfin grouper, Queen triggerfish, Atlantic spadefish, African pompano, Banded rudderfish, Bigeye tuna, Rainbow runner, Atlantic sharpnose shark, Bonnethead, Tiger shark, Shortfin mako, Great hammerhead, Lemon shark, Blue runner, Atlantic croaker, Sand seatrout (white trout), Gulf kingfish (whiting), Northern kingfish, Spot, Bank sea bass, Bluestriped grunt, French grunt, Gafftopsail catfish, Graysby, Horse-eye jack, Jolthead porgy, Knobbed porgy, White margate, Nurse shark, Pigfish, Pinfish, Sand perch, Schoolmaster, Spottail pinfish, Tomtate, Whitebone porgy.
