# Inshore scores tested on real catches (Dec 28, 2026)

Samuel (Dec 28, voice): "We need to get all of that information and use that ... For all species."

## What was found
| Data | Size | Use | Our grade |
|---|---|---|---|
| FWC-FWRI Fisheries-Independent Monitoring, inshore: random net sets with exact position, fish sizes, empty nets | 213,612 sets, 1996-2023 | The test and the catch map | A |
| NOAA dockside interviews (MRIP), bays and rivers | 276,352 parties, 2005-2025 | Months only: no positions | A |
| iNaturalist photos with position within 200 m | about 6,900 of our inshore fish | Second opinion on spots | C: shows where people are, about 57% are catches |

Raw files, readme files with traps, and every test script: project files `inshore-catch-2026-12-28/`. FWC's layer says the data are public domain and unrestricted.

## What the test said
Nets of 2015-2023, 183 m haul seine, fish of 250 mm (10 in) or more. Compared only inside one bay and one month. 0.5 = coin flip.
- **Before:** the score told nets with fish from nets without no better than chance (0.49 to 0.54; permit 0.62).
- **Retuning the habitat rules doesn't carry over.** Fitted on all bays but one, then tried on that one, results went up and down at random. Habitat rules unchanged.
- **Where nets caught the fish before does carry over.** A map from 1996-2014 nets lifts 10 fish to 0.55-0.66. `node dev/inshore-catch-check.mjs` prints the table.

## How the catch map works (`build.py`, `water.py`)
1. Each net is compared with the usual for that kind of net, that month and that app area. All net types count; fish under 250 mm don't.
2. That is spread 2 km along the water, never across land. 2 km was picked on 2009-2014 nets from a 1996-2008 map.
3. The area's best tenth of surveyed water is 1. No map where: under 3 long nets nearby, no long net within 3 km by water, under 2 expected catches, or under 60 nets with the fish in the area.
4. In the score (`js/inshore-survey.js`) it takes up to half of the habitat share. Not used within 200 m of a bridge or past 12 ft of chart depth: nets hardly work there.
5. No nets nearby: the score tops out at 84, as for reefs nobody surveyed.

**Fish on it:** spotted seatrout, red drum, black drum, snook, southern and gulf flounder, permit, pompano, mangrove snapper, ladyfish.
**Left off:** sheepshead (better in nets, clearly worse on photos: anglers catch them on docks and bridges), jack crevalle (a little worse on photos), tarpon and tripletail (too few), bonefish (66 nets), weakfish (FWC books it as a mix with sand seatrout).

## Months (`months.py`, `months.json`)
Changed only where interviews in three blocks of years and nets in both halves disagree with the app the same way. The interviews set how far. 11 of 47 candidates:
- Seatrout, northeast, June-September: slower (0.9 to 0.62-0.69).
- Mangrove snapper, southwest, November-April: a little slower (0.9 to 0.72-0.79).
- Sheepshead, Big Bend, November: better (0.6 to 0.95).

**Second look, not used to set anything:** one Amelia Island guide's public trip log, 245 dated days, 2010-2019 (The Anglers Mark, our grade C). Seatrout were caught on 63 of
82 days in June-August (77%), 139 of 151 in the other months but September (92%), and 12 of 12 in September. So it backs the slower summer, but not the slower September,
which rests on the interviews and nets. One guide, and blank days are rarely published.

## Independent check
A second reader wrote their own tests from the raw data. The gain held for all ten fish; ignoring nets within 2 km, nine of ten still gained, some by half as much. They found bridges got worse, thin spots counted in full, and weak month changes. All fixed here.

## Limits
- Nets, not hooks, in about 10 ft or less. Bridges, channels, docks and inlets are barely tested.
- One map for all months. It says where in a bay, not which tide or day.
- The ten fish were picked partly on the same later years, so the gains are a little flattering.
- Black drum and pompano fit the photos no better than before.
- NOAA's launch-site positions need a person to export them, so interviews can't test spots.

## Rebuild
```
DATA=/mnt/project-files/inshore-catch-2026-12-28
python3 -I -c "import pandas as pd; h=pd.read_csv('$DATA/fim-reports/fim_hauls.csv.gz'); h=h[~h.noset & h.lat.notna() & h.pos_flag.isna()]; h[['Reference','lon','lat']].to_csv('/tmp/points.csv',index=False)"
node tools/inshore_catch_2026_12/cells.mjs /tmp/points.csv /tmp/inshore-cells.csv
python3 -I tools/inshore_catch_2026_12/build.py $DATA                  # data/inshore-survey.json
python3 -I tools/inshore_catch_2026_12/months.py $DATA out.json        # month candidates
```
