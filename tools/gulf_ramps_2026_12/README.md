# Boat ramps, marinas and passes for Alabama, Mississippi, Louisiana and Texas

Not in the app yet. West of 88.5 W they need the western shoreline map (`docs/WEST.md` when it is in), and a pass also drives the fish lists, the box and the weather zone.

| File | What it is |
|---|---|
| `passes.json` | 27 passes: a point outside each mouth on water our depth map reads as deep enough, with NOAA Coast Pilot 5's own warning. `use: false` = not to be offered |
| `alabama.py`, `alabama.json` | 35 Alabama ramps from the state's list (Feb 2023): lanes, parking, dock, lights, fee |
| `collect.py`, `launches.json` | 470 ramps and marinas in the four states, with the run by water to up to three passes |

## What to know

- **Louisiana's ramps were visited in 1999 to 2002**, before Katrina, Rita, Laura and Ida. Mississippi's list is older than Katrina in part. Say the year on the card and call before you go. Never call one open.
- Texas is the state's list, last edited July 2025. It gives a place and the water, not lanes or parking.
- NOAA's list has contact names and phone numbers. They are left out on purpose.
- Fresh water drops out by itself: a place is kept when a pass is within 40 nm by water.
- **Left out on purpose:** Little Lagoon Pass (1.5 ft reported, bridges 7.5 ft up), Petit Bois Pass, San Luis Pass, Pass Cavallo, and Packery Channel, which the Coast Pilot doesn't describe.
- The map knows no bridge heights, locks or channel depths.
- Coast Pilot chapters 6 to 11, edition of Dec 27, 2026: `nauticalcharts.noaa.gov/publications/coast-pilot/files/cp5/CPB5_C07_WEB.pdf`.
