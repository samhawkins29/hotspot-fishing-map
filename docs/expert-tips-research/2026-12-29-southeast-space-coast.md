# Southeast and Space Coast, December 29, 2026

Fishing aid only. Not for navigation. Samuel asked for "the same information we've got for our Northeast Florida area in all other areas of
Florida". This page covers Volusia to St. Lucie (ECF in the app) and Martin to Miami-Dade (SE).

## What was thin

Offshore fish were already well covered in the Southeast. Bays, beaches and reefs were not. Usable captain tips before this work:

| Fish | Northeast | Space Coast | Southeast |
|---|---|---|---|
| Redfish | 20 | 1 | 0 |
| Black drum | 8 | 0 | 0 |
| Seatrout | 11 | 2 | 0 |
| Sheepshead | 8 | 0 | 0 |
| Pompano | 2 | 0 | 0 |
| Tarpon | 2 | 2 | 0 |
| Snook | 0 | 1 | 6 |
| Cobia | 9 | 21 | 0 |

## What was added

22 articles from Florida Sportsman, Salt Water Sportsman, Sport Fishing and Game & Fish: 61 tips from 23 captains, 43 card lines, 5 slow-bite lines, and one
study of tagged redfish in the Indian River Lagoon. `tools/atlantic_areas_2026_12/` holds them all.

- Pages were read through a page reader that quotes the page, not as raw text. Each tip's sentence was asked for a second time before it was used. Where the advice is in the
  writer's words and not the captain's, the source note says so.
- Many articles are 10 to 20 years old, and the grader takes points off for that. 2026 weekly reports were used where there were any.
- None of these captains was checked for tournament wins. They are here because a magazine picked them.

## Does Miami belong with the Keys?

The map counts Biscayne Bay and Miami as Keys water, so they get Keys months. `miami_check.py` compares NOAA angler interviews in Miami-Dade (10,362) with
Broward to Martin (22,391) and Monroe (17,455). For 16 of 25 fish Miami's months are closer to the Keys, for 9 closer to the Southeast. **So nothing was moved.**

- Closer to the Keys: wahoo, sailfish, king mackerel, cero, mutton and mangrove snapper, blackfin, tarpon.
- Closer to the Southeast: yellowtail, big jacks, barracuda, skipjack.
- Limit: almost no Keys interviews are from inside the bays (4), so bonefish, seatrout and snook in Biscayne Bay are not really tested. Many of the matches are weak.

Miami captain tips are marked for both areas. Card lines for Miami show only on that water (`MIAMI` in [FISH-GUIDE.md](../FISH-GUIDE.md)).

**Round two, later the same day, filled part of this list:** [tools/east_coast_2026_12](../../tools/east_coast_2026_12/README.md).

## Still missing

- **Sheepshead**, both areas: no local captain found with a place, month and bait. Only general statewide advice.
- **Hogfish and mangrove snapper in the Southeast**: a passing mention each. The good hogfish article is about Marathon.
- **Permit on Southeast wrecks**, **bluefish**, **weakfish** and **flounder in the Southeast**: nothing local that names a place and method.
- **Wahoo and swordfish on the Space Coast**: a September report of wahoo from about 120 ft, and older notes on the 27-fathom ridge. Not enough for a card line.
- YouTube works from the cloud for a few searches, then blocks. Captain videos for these areas need the desktop app.

## Disagreements

| Fish | Captain says | The app or a study says |
|---|---|---|
| Tarpon, Miami, winter | shrimp at the bridges at night, January to April | tagging study: south Florida catches are lowest November to February (Hammerschlag 2012) |
| Mutton, Miami, fall | patch reefs in 10-30 ft after a cold front | best 30-120 ft |
| Seatrout, Mosquito Lagoon, winter | grass flats | FWC: deeper water in the coldest months |
