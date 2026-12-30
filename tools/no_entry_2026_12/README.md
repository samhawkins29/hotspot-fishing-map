# Water nobody may enter, outside the Keys, Dec 30, 2026

Samuel (voice, Dec 29) wants the same information in every area. The Keys part ([keys_2026_12](../keys_2026_12/README.md)) found that the app sent people into closed water. This is the same look for the rest of Florida.

`closed_areas.py` writes 77 outlines into `data/closed-areas.json` (ids `fwc_` and `fed_`) and only replaces its own. Needs shapely and the internet. `node dev/no-entry-check.mjs` tests it.

| Kind | Source | How it was read |
|---|---|---|
| Manatee zones: no entry, or no motorboats (27) | FWC, State Manatee Protection Zones | Every zone FWC marks NE or MP. The rule text was read for Brevard, Broward, Miami-Dade and Sarasota; the other counties rest on FWC's layer alone |
| Bird closures that cover water | FWC, Critical Wildlife Areas | FWC's "Closure" outlines. Where FWC says "may be posted closed" the card says so |
| Bases, ports, power plants closed at all times | 33 CFR 334 and 165, read on ecfr.gov (current to Dec 28, 2026); outlines from NOAA's chart data | Only rules that close the water day and night |

## What it changed

Before, 31 of these places showed a bay hot spot of 40 or more for some fish while closed. With Pensacola Bay on a phone screen, the No. 1 December redfish spot was inside the Navy's closed water.

## Choices

- Months are whole months. A zone closed from November 15 counts as closed all November. The real dates are in the card.
- No-motorboat zones show no hot spots, because the app plans trips for motor boats.
- The app stored the closed area of a square in a number that only goes to 127. With 178 areas the last ones would have been ignored, so that is now a bigger number.

## Left out on purpose

- Closed only at times: rocket launch areas and the Kennedy Space Center zone (33 CFR 165.701, 165.775, 334.525, 334.540, 334.595), the President's zone at Palm Beach (165.785), cruise ship zones at Miami and Port Everglades (165.760),
  Blount Island ship zones (165.729), Tyndall, Eglin and Panama City test areas (334.660 to 334.763), part of Pensacola Bay (334.775). **The app does not say when these are switched on.**
- Sunshine Skyway: boats may pass but not stop.
- Bird areas that are mostly beach or a wide outline with only small posted parts: Alligator Point, Amelia Island, Second Chance, Little Estero Island, Matanzas Inlet, St. George Causeway, Tyndall, and the outer boundaries of Flag Island, Rookery Islands and Nassau Sound.
  Deerfield Island (tortoises), Withlacoochee Caves (bats) and Stick Marsh (fresh water).
- Key West bases and Pelican Shoal: the Keys part.

## Still missing: no free outline found

- Federal manatee sanctuaries at Crystal River and Homosassa (50 CFR 17.108, November 15 to March 31). The rule describes them in words.
- Merritt Island refuge: the no-motor zone in the Banana River and two pole-and-troll zones in Mosquito Lagoon ([refuge rules, July 2026](https://www.fws.gov/sites/default/files/documents/2026-07/merritt-island-nwr-boating-fishing-regs.pdf)).

Not tested: any line on the water. Signs on the water win.
