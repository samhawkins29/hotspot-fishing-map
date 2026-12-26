# Research papers found with Consensus (Dec 25, 2026)

Samuel asked to go through Consensus, a search engine for research papers, for the marine biology on our fish, their migration and their bait, with several agents, and to check it through.

**How.** About 60 searches, up to 100 papers each, covering the app's fish and the main baitfish. Eight readers pulled out 350 facts, each with the sentence behind it. Four others, who had not found them, went back to
the abstract or paper for each one: 150 stood, 168 needed a correction, 15 were already in our files, 14 were no use on the water and 3 were wrong. `facts.json` holds the 218 on the cards (76 fish), with the quote
and what the checker saw, and under `left_out` 123 that were not used, with the reason. A few more went into the bait notes. `apply.py` puts them in the data files.

**Before trusting a line.** Most rest on the paper's **abstract** (`read: "part"`, 10 points less in the grade): only 44 of the 218 were read in the paper itself. Consensus only finds papers; the paper is the source.
Some links open the paper's page on Consensus because that is the only link we have.

**No score moves.** No new source was put behind a temperature, depth, structure or season value, because that changes how much the value counts. Spawning months are words on file; no score reads them.

**Rebuild after a change:** `apply.py`, `tools/grade_sources.py`, `tools/build_fish_guide.py`, `tools/build_species_docs.py`, `tools/check_fish_files.py`, then `node dev/fish-guide-check.mjs` and `node dev/food-web-check.mjs`.

## Left out: from other waters

52 facts come from the Caribbean, Bahamas, Pacific, Brazil or the northern US coast. Each needs a record in `data/source-match.json` that compares that water with ours first. Most of what we could learn about rainbow
runner and silk, queen and blackfin snapper is in this pile.

## Where a paper and the score differ

Tested on real catches (NOAA dock interviews 2005-2025, reef traps, longline sets). **Samuel chose the first two on Dec 25 (pull request 172); the rest are not changed.**

| Fish | The app | The paper | Real catches | Verdict |
|---|---|---|---|---|
| White grunt, NE and ECF | Common | Rarely seen on reefs outside the Carolinas | NE 15 of 1,596 reef boats past 3 nm (0.9%), ECF 1.8%, traps 6 of 2,821 sets | **Changed** to "Uncommon here" (0.5 at most; months already lower stay) |
| Almaco jack, NE | "Uncommon here" | On 26% of reef videos, amberjack 18% | NE 9.0% of boats, amberjack 9.2% | **Changed** to common, NE only (0.5 to 0.8). ECF is weaker (5.6% of boats, 2 trap sets) and stays |
| Red porgy, NE and ECF | Best 150-300 ft | Best 200-330 ft | No gain on held-back traps | Cannot tell |
| Blacktip and bonnethead, NE winter; bull shark, Keys winter | Low | Higher | Too little to go on | Cannot tell |
| Bluefin tuna, NE winter | Best 71.6-80.6 °F, from 330 ft | 68-73 °F, in over the shelf (North Carolina) | Never shows here | No effect |
| Snook, SE | To 60 ft | To 120 ft on artificial reefs | Nothing by depth | Cannot tell |
| Amberjack NE, whiting NE, Keys jack crevalle | As is | Other months | Back the app | Keep |

Also found: lane snapper is on 17% of reef boats off east-central Florida but is capped as uncommon there. No paper; it needs its own check.
