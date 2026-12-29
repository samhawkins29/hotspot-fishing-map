# East coast round two: Volusia to Miami-Dade, Dec 29, 2026

Samuel (Dec 29, voice): "the same stuff we have for Jacksonville. Throughout the whole Florida and Gulf Coast", and "go back and forth and fill all the gaps". Space Coast here means Volusia to
St. Lucie (ECF in the app), Southeast means Martin to Miami-Dade (SE). It follows [round one](../../docs/expert-tips-research/2026-12-29-southeast-space-coast.md).

## What went in

- **89 tips**, 37 pass the trust grade. 19 people new to the library, and two newspaper writers. **81 fish card lines** and 3 slow-bite lines.
- **67 score settings for 14 fish**, all of them months, from dock interviews (below).
- **Tournament wins** checked in published results: Nathaniel Lemmon (2014) and four people new here. Travis Tanner and Jon Lulay placed but didn't win.

| Fish | Before | Now |
|---|---|---|
| Sheepshead, Space Coast | nothing local | Ponce Inlet jetties, Volusia docks and bridges, bait, months |
| Wahoo, Space Coast | two month lines | depth by month from 80 to 260 ft, speed, wire, live bait |
| Swordfish, Space Coast | no how-to | one Sebastian crew's trip: 1,500 ft, about 40 miles out |
| Yellowfin, Space Coast | one month line | the run past the Gulf Stream: where, when, how to work birds |
| Hogfish, permit, mangrove snapper, black grouper, Southeast | no how-to | wrecks and reefs, depth, bait |
| Sheepshead, bluefish, black drum, Southeast | no how-to | Stuart bridges, Jupiter flats, Martin County surf |

## The months

**Hidden months.** A month under 0.4 shows nothing on the map. `like-with-like.json` (made by `tools/area_match_2026_12`, kept in the project files) compares each month with the fish's best months among like trips, in 2005-2014 and
2015-2025 apart. A month was only opened when anglers caught the fish in **both** decades. It goes to 0.4, the lowest value that shows, so its spots top out as "fair", or low "good" where survey catches or bait back them.

**Lane snapper, Space Coast** (`lane_snapper.py`). It was held at "Uncommon here", best 59. Leaving out red snapper trips, 12% of boats with reef fish had one in 2005-2014 and 24% in 2015-2025. In the Southeast, where the app
gave it 0.7, it is 10% and 12%. Winter is best in both decades, July and August worst. It now goes from 0.7 in the best months to 0.4 in summer. Its best spot on that coast goes from 59 to 72 in a test with 76°F water; in the app, off Sebastian in March, the top spots go from 56 to 63. On survey traps off this coast the score puts lane
snapper spots in the right order 66% of the time (50% is a coin flip), on 135 catches.

**Checked after:** `dev/score-scale-check.mjs` is unchanged at 0.650, and each score band still caught more than the one below.

## Left as they were

| Fish | Why |
|---|---|
| Tarpon in April, barracuda in March and April, Space Coast | Did not hold in 2005-2014 |
| Yellowtail and sand seatrout, Space Coast; red porgy, sand perch, spottail pinfish, Southeast | Too few boats (59 to 101 in 21 years) |
| Black sea bass, Southeast | 314 boats, but the share halved after 2015 and these fish are easy to mix up at the dock |
| Bluefish in September, bull shark in August, Southeast | Did not hold |

## Known problem, not fixed

**Lane snapper in the Southeast: the score does worse than a coin flip on survey dives** (39%, 148 catches, both before and after 2018). A deeper best depth, as in the Keys, did not fix it. Lanes feed on sand beside the reef, and the
score pulls to the reef itself. That may be the reason, but it is not tested.

## How tips were checked

1. Five readers went through newspapers, magazines and agency reports. Each tip's sentence was asked for twice.
2. A sixth reader, who wrote none of them, opened the pages again and judged 100 tips: 68 right, 25 corrected, 6 dropped, 1 page would not open (left out).
3. Six more were left out by us as thin or repeats. 14 of the science facts were re-read the same way, and the others used were looked up again on the page or in the saved abstract.

**Limits.** Pages were read through a page reader that gives short quotes, not whole pages. Several papers were read as abstracts. The Kennedy Space Center fish count is from the 1970s. The Sebastian flounder advice is from 1999 and most
of the tuna-run method from 2000. No spot, tip or new month was tried on the water.

## Not used, for Samuel to decide

Capt. Bob Bushholz (Stuart) and Capt. Charlie Conner (Port St. Lucie) post useful sheepshead, redfish and tripletail reports, but only on their own pages, and nothing independent was found about them. Samuel's rule is high quality
captains only. The same goes for Wayne Landry's Sebastian Inlet reports. The drafts are in the project files, `space-coast-southeast-2026-12-29/a_inshore.json`.

## Still missing

- **Space Coast:** wahoo off Ponce Inlet; swordfish off Ponce, Canaveral or Fort Pierce; blueline tilefish, snowy grouper, scamp, hogfish; Spanish mackerel beyond the jetties; sheepshead at Canaveral or in Mosquito Lagoon.
- **Southeast:** flounder and weakfish (nothing local at all); barracuda; tarpon how-to; summer cobia behind the bull sharks off Jupiter; permit by month; sheepshead at Port Everglades and Palm Beach Inlet; redfish at Jupiter.
- **Both:** wins were looked up for about 20 captains, with one search each for half of them. About 58 more have not been looked up.

## Where they disagree

| Fish | One says | Another says |
|---|---|---|
| Weakfish, Space Coast | dock interviews and the 2023 report: winter | a 1970s lagoon count: least in winter |
| Yellowfin, off Canaveral | captain, 2026: starts in March | captain, 2000: mid-July to mid-August for big ones; longline boats: September and October |
| Wahoo, Fort Pierce, August | captain: 80-120 ft | the app starts at 100 ft, and 110 ft for the trolling line |

## Files

`tips.json` the tips. `add.py` puts tips and card lines in, `apply.py` the months (`--check`, `--undo`): both safe to run again. `changes.py` and `changes.json` the months and why. `lane_snapper.py` the lane snapper count (needs the project files).
