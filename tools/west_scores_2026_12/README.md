# Red snapper scores off Mississippi, Louisiana and Texas (Dec 30, 2026)

Samuel (Dec 29, 2026, voice) wants Texas, Louisiana, Mississippi and Alabama to have what Florida has. This is the first fish score there: red snapper only.

## What the map colors

Rigs, wrecks and reefs in water where red snapper live, and the water right around them. Open bottom stays blank, even where the fish are caught, because it scores under 40.

| Part of the score | Value | Tested here on real catches? |
|---|---|---|
| Depth, LA and TX | 40 to 500 ft, best 100 to 300 | **Yes** |
| Depth, MS | the Panhandle's: 40 to 450 ft, best 60 to 200 | **Yes**, on few sets |
| Rigs, wrecks and reefs | a rig counts like a steel reef | **No.** From research: Texas hook lines caught as many red snapper at standing rigs and artificial reefs as at natural banks (`streich2017size`) |
| Month | the same all year (0.7), so no hot or slow month shows | Caught in every season off LA. Off MS and TX nearly all sets are June to November |

## The test

Each survey set gets the score the app gives that spot. The number is the chance that a set with red snapper scores above one without: 0.5 is a coin flip, 1.0 is perfect. The range is 95%, drawn by blocks of about 15 miles.

| State | Survey | Sets with it | Score ranks it | Colored sets with it | Other sets in the best depths with it |
|---|---|---|---|---|---|
| LA | Longline | 118 of 806 | 0.82 (0.78 to 0.86) | 3 of 5 | 99 of 342 |
| TX | Longline | 108 of 551 | 0.81 (0.75 to 0.87) | 0 of 1 | 93 of 253 |
| MS | Trawl | 77 of 286 | 0.82 (0.66 to 0.90) | 7 of 10 | 36 of 55 |
| LA | Trawl | 2,555 of 6,910 | 0.65 (0.61 to 0.70) | 39 of 121 | 1,271 of 2,582 |
| TX | Trawl | 2,561 of 4,442 | 0.64 (0.61 to 0.69) | 18 of 27 | 1,346 of 1,990 |

Surveys: NOAA bottom longline 1995-2013, SEAMAP trawls 1987-2010. Trawls catch mostly small fish.

**Read the last two columns.** The good numbers in the middle come from depth, and mostly from water the map leaves blank. Nets and long lines stay off rigs and reefs, so few sets landed in color, and off Louisiana nets near them caught snapper less often than nets on open bottom at the same depth. So this test proves the depths. It does not prove the spots.

The sets also helped pick the depths off Louisiana and Texas, which flatters those rows a little. When they were picked, odd years were tried on even ones and the other way round, and they held ([how](../gulf_universities_2026_12/README.md)).

## Not known

- **Which rig, reef or wreck is best.** NOAA's Gulf vertical line survey fished them with hooks and could test it. Nobody has been asked for it.
- **Which month is best.** Water temperature, breaks and bait are not in the score either.
- **Anything after 2013.** No newer catches with positions were found.

## Left out, and why

- **Gray triggerfish and vermilion snapper, LA:** depth ranked them (0.66 and 0.80), but nets in the colored water caught them no more often than elsewhere (18 of 140 and 3 of 138), and vermilion months rest on 103 boats. A second reader found this; both were in the first draft.
- **Lane snapper, LA:** 0.69, but it would color nearly the whole shelf.
- **White trout, croaker, southern flounder, kingfish, spot, pinfish:** coin flips or worse.
- **Sharks, tilefish, yellowedge grouper:** rank well, but no months are known.
- **Redfish, Spanish mackerel, whiting:** rank well offshore, but most are caught in bays and off beaches, where nothing is tested.
- **Alabama** is inside Florida's grid and has the Panhandle's scores. Its own months and depths are not in yet.

## To redo it

`apply.py` writes the `west` block of `data/hotspot-rules.json` (`--check` tells if a run would change it). `sets.py` makes the list of survey sets from the downloads, `spot_test.mjs` scores them. The app side is `js/hotspots-west.js`; the check is `node dev/west-scores-check.mjs`.
