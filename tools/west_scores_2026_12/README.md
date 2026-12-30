# Fish scores off Mississippi, Louisiana and Texas (Dec 30, 2026)

Samuel (Dec 29, 2026, voice) wants Texas, Louisiana, Mississippi and Alabama to have what Florida has. This is the first fish scores there. Only fish that passed a test on real catches get one.

## Which fish

| Fish | Where | Months | Depths |
|---|---|---|---|
| Red snapper | MS, LA, TX | The same all year (0.7) | LA and TX: 40 to 500 ft, best 100 to 300. MS: the Panhandle's |
| Gray triggerfish | LA | The same all year (0.7) | The Panhandle's |
| Vermilion snapper | LA | Louisiana's own, from dock interviews (103 boats) | Florida's |

"The same all year" is used where survey crews caught the fish in every season they worked and nothing says which month is best. The app shows no hot or slow month for it.
Months and depths: [how they were tested](../gulf_universities_2026_12/README.md). A rig counts like a steel reef: Texas hook lines caught as many red snapper at rigs as at sunken rigs and natural banks (`streich2017size`).

## The test

Each survey set gets the score the app gives that spot. The number is the chance that a set with the fish scores above one without it: 0.5 is a coin flip, 1.0 is perfect. The range is 95%, drawn by blocks of about 15 miles.

| Fish | State | Survey | Sets with it | Score ranks it |
|---|---|---|---|---|
| Red snapper | LA | Longline | 118 of 806 | 0.82 (0.78 to 0.86) |
| Red snapper | TX | Longline | 108 of 551 | 0.81 (0.75 to 0.87) |
| Red snapper | MS | Trawl | 77 of 286 | 0.82 (0.66 to 0.90) |
| Red snapper | LA | Trawl | 2,555 of 6,910 | 0.65 (0.61 to 0.70) |
| Red snapper | TX | Trawl | 2,561 of 4,442 | 0.64 (0.61 to 0.69) |
| Vermilion snapper | LA | Trawl | 128 of 6,910 | 0.80 (0.76 to 0.85) |
| Gray triggerfish | LA | Trawl | 1,095 of 6,910 | 0.66 (0.61 to 0.71) |

Surveys: NOAA bottom longline 1995-2013, SEAMAP trawls 1987-2010. Trawls catch mostly small fish.

**These sets also helped pick the red snapper depths off Louisiana and Texas**, so those rows flatter the score a little. When the depths were picked, odd years were tried on even ones and the other way round, and they held. The other fish use depths picked in Florida, so their rows are a fair test.

## What this does not show

- **Which rig, reef or wreck is best.** Nets and long lines stay off them. The rings go by depth and kind of structure. NOAA's Gulf vertical line survey could test it; nobody has been asked for it.
- **Which month is best** for red snapper and triggerfish. Vermilion months rest on few boats.
- **Water temperature, breaks and bait.** They are not in these scores.
- **Anything after 2013.** No newer catches with positions were found.

## Left out, and why

- **Lane snapper, LA:** ranks 0.69, but it would color nearly the whole shelf, so it helps nobody pick a spot.
- **Triggerfish, TX:** 0.58, close to a coin flip. **Vermilion, TX:** ranks 0.78, but no months are known.
- **White trout, croaker, southern flounder, kingfish, spot, pinfish:** coin flips or worse.
- **Sharks, tilefish, yellowedge grouper:** rank well, but no months are known.
- **Redfish, Spanish mackerel, whiting:** rank well offshore, but most are caught in bays and off beaches, where nothing is tested.
- **Alabama** is inside Florida's grid and has the Panhandle's scores. Its own months and depths are not in yet.

## To redo it

`apply.py` writes the `west` block of `data/hotspot-rules.json` (`--check` tells if a run would change it). `sets.py` makes the list of survey sets from the downloads, `spot_test.mjs` scores them. The app side is `js/hotspots-west.js`; the check is `node dev/west-scores-check.mjs`.
