# Bay and beach fish far offshore

Builds `data/fish-waters.json`. What it does to scores, the rule and its limits: docs/SCORING.md, "Bay and beach fish far offshore".

1. Put in one folder: `trips.csv.gz` and `catches.csv.gz` from `tools/angler_survey_2026_12/build.py`, and the state waters line as `state_waters.json`:
   `curl --compressed "https://coast.noaa.gov/arcgis/rest/services/Hosted/USStateSubmergedLands/FeatureServer/0/query?where=1%3D1&geometry=-88.5,23.5,-78.5,31.5&geometryType=esriGeometryEnvelope&inSR=4326&outSR=4326&maxAllowableOffset=0.001&f=geojson"`
2. `pip install numpy scipy pillow`
3. `python3 -I tools/fish_waters_2026_12/offshore.py FOLDER` counts catches past state waters, by boats and by trawl nets, into `offshore.json` here.
4. `python3 -I tools/fish_waters_2026_12/build.py FOLDER/state_waters.json`
5. `node dev/fish-waters-check.mjs --table`

What we learned building it (Dec 25, 2026):

- Trip counts from 2015-2020 alone picked too many fish: 30 of 87 pairs were caught more than 1 in 1,000 times in 2021-2025. So both halves must agree.
- The cleaned interviews hold no ocean trips from shore, so beach fish can't be judged inside the state line.
- In the Keys the interview asks "past 10 miles?" on both sides. With the 3 nm ocean line, bonefish lost water boats do fish.
- A second, independent count matched and found no pair to take off. It called spot in the southwest, sand seatrout in the Panhandle and bonefish in the Keys the
  weakest. Its caution: these boats weren't trying for bay fish, and winter is thin (174 private boat trips in the Panhandle, November to February).
