# Fresh, mixed and salty water

Builds `data/salinity-zones.json`. What it does to scores, and its limits: docs/SCORING.md, "Fresh and salt water".

1. From https://www.ncei.noaa.gov/data/oceans/archive/ download into one folder:
   - `arc0074/0127396/1.1/data/0-data/edited_shapefiles_Apr17_2015/edited_shapefiles/`: `south_atlantic_salinity_3_zones` and
     `gulf_of_mexico_salinity_3_zones` (.shp, .shx, .dbf), saved as `south_atlantic.*` and `gulf_of_mexico.*`
   - `arc0110/0163992/`: the Southeast CSV, saved as `elmr_southeast.csv`
   - `arc0110/0163993/`: the Gulf CSV, saved as `elmr_gulf.csv`
2. `pip install numpy pyshp shapely scipy pillow`
3. `python3 -I tools/salinity_2026_12/inland.py FOLDER` counts catches on bay and river trips into `inland.json` here. FOLDER holds the
   cleaned angler interviews (`trips.csv.gz`, `catches.csv.gz`) that `tools/angler_survey_2026_12/build.py` makes.
4. `python3 -I tools/salinity_2026_12/build.py FOLDER`
5. `node dev/fresh-water-check.mjs --table`

ELMR ranks each fish 0 (not present) to 5 (highly abundant) per month. We use the year's highest rank for adults and young.

Which record decides, in order:

1. Fresh water: NOAA's table for that bay if the fish is in it, otherwise any Florida bay with fresh water. No table at all: not scored.
2. Mixed water: the bay's table where NOAA had real data. Where it was marked "reasonable inference" (NOAA's guess), or there is no
   table, the interviews decide: out if fewer than 1 in 1,000 bay and river trips in that area caught it. Fish the survey can't
   speak for (sharks, often written down without the kind, and lionfish, which are speared) go by the tables, then by whether the rules call them inshore fish.
3. Salty water: out only if fewer than 1 in 3,000 interviewed bay and river trips in the area caught it. Not used where the "bay" is open Gulf.

Cobia in the St. Johns shows why. NOAA's table has 3 (common) in salty and mixed water, marked reasonable inference. Interviews:
0 of 14,570 bay and river trips in northeast Florida, 2015 to 2025. So they are out of the whole
river, and out of the creeks, sounds and Intracoastal from St. Marys to Flagler, which NOAA didn't outline (`creeks()` adds them).

The same back-check then found cobia still scored in the Halifax River at Daytona, the Loxahatchee and Lake Worth Lagoon, which NOAA
didn't outline either. `creeks()` now covers them with their own area's interviews (cobia: 2 of 20,689 trips in east central Florida,
1 of 8,887 in the southeast). The beach there is thinner than a grid square, so `inside()` finds the lagoons on the 50 m water outline.
