# Bottom temperature

West of 88.5 W (Mississippi to Texas) the same tools fill a second set of files: [WEST.md](WEST.md).

How warm the water is at the sea floor, 40 to 600 ft deep. On the tap card, on the reef card, and as its own layer (Layers >
Bottom temperature, off by default). Built 2026-12-23. **A model estimate, not a reading. It never changes a hot spot score.**

## Source

NOAA/NCEP Global RTOFS ocean model: 1/12 degree (about 5 nm), 40 depths, one run a day with forecasts. `tools/fetch_bottom_temp.py`
takes the snapshot closest to now, reads the temperature at the depth of the app's own depth grid, and writes
`data/sat/bottom_latest.json` (1/60 degree). Where the model's floor is shallower than ours, its deepest water is used.

- Shallower than 40 ft is left out because it wasn't tested; deeper than 600 ft because errors grow past the shelf edge.
- Over 3 days old it is marked old, over 7 days it is hidden. Bottom water off Cape Canaveral dropped 4 to 6 °C (7 to 11 °F) within
  3 to 5 days in summer 1970-71 ([Leming 1979](https://repository.library.noaa.gov/view/noaa/4764)).

## Checked against real thermometers

`python tools/bottom_temp_2026_12/check.py CACHE` compares it with 173 casts that reached the bottom, April 2024 to November 2026,
from [GTSPP](https://coastwatch.pfeg.noaa.gov/erddap/info/erdGtsppBest/index.html). Most are ship probes on a line out of Mayport. Each is
compared with what the app would have shown then, from a model run that started before the cast. °F:

| Where | Casts | Runs warm by | Average miss | 9 in 10 within | Average miss if you used the surface |
|---|---|---|---|---|---|
| Northeast, 40-200 ft | 142 | 0.4 | 1.5 | 3.2 | 2.8 |
| same, July to September | 59 | 1.1 | 1.6 | 4.1 | 4.2 |
| same, bottom 8 °F+ colder than the surface | 20 | 3.9 | 3.9 | 5.3 | 11.8 |
| Northeast, 200-600 ft | 15 | 1.0 | 3.3 | 8.9 | 12.8 |
| Southeast (south of 27.5 N) | 6 | 2.7 | 4.2 | 8.3 | 8.6 |
| Gulf | 10 | 3.7 | 3.7 | 8.2 | 9.3 |

- **It sees the summer cold water, but not all of it.** Aug 29, 2026: surface 83.5, bottom measured 72.6, model 75.5.
- **Cold water note.** When the model's own surface is 5 °F or more above its bottom, casts in 40-200 ft read 3.5 °F colder than the
  model on average, half of them 2.2 to 4.7 colder. That is only 21 casts on 6 days, all off northeast Florida, and in 200-600 ft it didn't
  hold (0.8 °F). So the tap card says it only there: north of 27.5 N on the Atlantic side, 40 to 200 ft.
- **Weak spots:** nearly all casts are on one line off northeast Florida, on 18 days. The Southeast, Keys and Gulf have 16
  casts on 6 days between them. Ten failed probes were left out (bottom over 2 °F warmer than the surface, or surface over 90.5 °F).

## Why it isn't in the score

`python tools/bottom_temp_2026_12/catch_test.py` predicts each year of survey trap catches off east Florida (2,774 sets: 2016, 2017, 2019, 2021, 2022)
from the other years, with and without the bottom temperature **the crews measured**, which is better than any model.
Chance that a set with the fish outranks one without, on the same day:

| Fish | Without | With |
|---|---|---|
| Red snapper | 0.601 | 0.600 |
| Vermilion snapper | 0.595 | 0.601 |
| Gray triggerfish | 0.533 | 0.499 |
| Red porgy | 0.677 | 0.668 |
| Black sea bass | 0.742 | 0.739 |
| Tomtate | 0.657 | 0.662 |

Differences this small are noise. Depth, place, day of year and the site's own record already carry it. What temperature does change is how readily a fish that is there
gets caught: [Bacheler and Shertzer 2020](https://int-res.com/abstracts/meps/v642/p179-190) found trap catchability rising with warmth for red
snapper, vermilion snapper, gray triggerfish and white grunt, falling for black sea bass, and highest in the middle for red porgy. That
is about traps in spring to fall, not hook and line. The reef card reports it as a trap result.

## Looked at and not used

- NOAA CEFI MOM6 monthly normals (2004-2023 average): a quick look at the nearest cell was about 6 °F too cold at the same casts.
- HYCOM/ESPC and Copernicus: not reachable from the build environment used, or need an account. RTOFS did well enough.
- NCEI Keys reef loggers (accession 0126994): the server was down on Dec 23, 2026. Worth a check of the Keys later.
