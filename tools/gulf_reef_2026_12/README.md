# Gulf reef fish depths and camera catches (2026-12-23)

Samuel asked for the survey-based reef scores all over Florida, starting with snapper and grouper.

| File | What it does |
|---|---|
| `build_stations.py` | NOAA Gulf Data Atlas stations -> `dev/reef-survey/gulf-stations.json.gz` (cameras for the score, longline for testing) |
| `apply.py` | Sets the depth ranges below in `data/hotspot-rules.json` (safe to re-run) |
| `deep_check.py` | Compares the tilefish and yellowedge ranges with NOAA longline catches |

`node dev/gulf-stations-check.mjs` tests the camera catches at hidden stations. Results: docs/FOOD-WEB.md, "Gulf cameras".

## Depth ranges

| Fish | Area | Best depth before | After | Rank before | Rank after |
|---|---|---|---|---|---|
| Red snapper | Big Bend | 90-250 ft | 150-300 ft | 0.46 | 0.59 |
| Red snapper | Southwest | 110-280 ft | 170-330 ft | 0.29 | 0.66 (only 19 sightings) |
| Vermilion snapper | Big Bend | 90-250 ft | 130-300 ft | 0.43 | 0.47 |
| Vermilion snapper | Southwest | 90-250 ft | 170-330 ft | 0.40 | 0.56 |

Rank is the chance that a station with the fish outscores one without it (0.50 is a coin flip), on camera stations with the
habitat score only.

Deep fish, NOAA longline sets past 300 ft, depth only (`deep_check.py`):

| Fish | Area | Best depth before | After | Rank 1995-2003 | Rank 2004-2013 |
|---|---|---|---|---|---|
| Golden tilefish | Panhandle, Big Bend | 490-950 ft | 680-1,250 ft | 0.62 to 0.70 | 0.55 to 0.86 |
| Yellowedge grouper | Panhandle, Southwest | 525-1,000 ft | 550-900 ft | 0.59 to 0.63 | 0.69 to 0.76 |
| Blueline tilefish | Southwest | 250-700 ft | 400-900 ft | 0.58 to 0.72 | 0.49 to 0.68 |

The early years are weaker and rest on 12 to 23 catches. Left alone: golden tilefish in the Southwest (1 catch in 24 deep sets), blueline
tilefish in the Panhandle and Big Bend (5 catches, all past 900 ft), and yellowedge in the Big Bend (4 catches).

**These are fits, not blind tests.** The ranges were set after looking at the same data. What backs them up: both halves of a
12 nm checkerboard (snapper) and both periods (deep fish) improve; SEDAR45-RD10, a commercial catch study,
puts the west Florida peak for red and vermilion snapper at about 200-330 ft; and the separate longline survey ranks red snapper
the same as before. Red snapper have spread in the Big Bend since about 2009 (SEDAR31-DW28), so the range still starts at 50 ft.

Stations inside areas closed to fishing (Madison-Swanson and others) score 0 on purpose and are left out of every number.

## Test against headboat stops

NOAA's public boat tracks for 27 days of 2025 show where eight Florida headboats stopped (584 stops). Each stop was compared with
15 random points at a similar depth and distance from port, using the best reef fish score. Overall rank 0.64: Canaveral 0.80 and
0.66, Tampa Bay area 0.53 and 0.69 (11 stops), **Panama City 0.48 and 0.49, Fort Lauderdale 0.48, Palm Beach 0.33**. So the app does
not yet tell a good headboat spot from the water around it in those last ports. No Mayport headboat shows up in the tracks. Stops
were used only as a group and are not in this repo.
