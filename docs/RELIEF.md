# Shaded relief

West of 88.5 W (Mississippi to Texas) the same tools fill a second set of files: [WEST.md](WEST.md).

**Layers > Shaded relief**: light and shadow that show ledges, humps, holes and patch reefs. Its own switch, off to start with.
Fishing aid only. Not for navigation. Display only: hot spot scoring doesn't use it.

## Where the detail is, and where it isn't

Only real surveys are shaded: sonar or lidar (laser from a plane) that ended in 2000 or later. That is about 47,000 square km:
a big patch off Mayport and up to Georgia, the Keys, the southeast Florida reef line, a patch off Canaveral, the Big Bend and
Tampa coast, the shelf off Apalachicola, and bands along the Panhandle shelf edge. Ship sonar passes add most of the shelf edge and deeper.

**Most of the open shelf has no such survey**, including much of the Jacksonville ledge outside the closed area: NOAA only has soundings from the 1940s
to 1990s there, with a smooth surface drawn in between. Shading that shows ledges that don't exist, so the layer leaves it blank.
The layer row says so in a line that Helpful notes can't hide, surveyed flat bottom gets a faint gray wash (so flat and unknown look
different), and a tap says which: "Surveyed 2021 (squares about 28 ft)", "Ship sonar passes" or "No detailed survey here".

## Sources

| Source | Detail | Reuse | Used for |
|---|---|---|---|
| [NOAA BlueTopo](https://nauticalcharts.noaa.gov/data/bluetopo.html), Office of Coast Survey | 4, 8 or 16 m cells, drawn at about 28 or 55 ft | Public domain (CC0); some surveys in it are CC BY 4.0 (mostly USGS), credited on the map and in the terms | Everything it surveyed since 2000 |
| [NOAA NCEI multibeam mosaic](https://www.ncei.noaa.gov/maps/bathymetry/) | 3 arc-seconds, about 300 ft | US government work | Where BlueTopo has nothing new: ship tracks, shelf edge, deep water |

BlueTopo says cell by cell which survey a depth came from, when, and whether it was measured or filled in. `tools/fetch_relief.py` keeps
measured cells and drops "interpolated", "Generalization" and the GMRT background (a coarse world grid).
Looked at and not used: GEBCO (about 450 m), the Coastal Relief Model (old soundings smoothed together). Nothing from Garmin, Navionics or C-MAP.

## Files

`data/relief/`: 2,346 gray WebP pictures (40 MB), 1024 px each, at tile levels 9 and 11 (4 MB), 13 (11 MB) and 14 (25 MB, only where cells are 8 m
or finer), `index.json`, and `survey_*.bin` (survey year for the tapped card). Gray 128 is flat, darker is in shadow or low, lighter faces
the light or is high, see-through is not surveyed. Slopes are exaggerated, less so in deep water.

`js/relief.js` cuts map tiles from the pictures on the device and turns gray into black or white shading with no color, so it lies over the chart,
Bottom depth or water temperature. On the night chart the wash is light and shadows cut into it.

Offline: levels 9 to 13 for the whole state are in the offline pack (15 MB). Level 14 is saved as you look at it, or for a box with
Download this area. Without it the layer shows level 13.

Rebuild (10 minutes to download, 15 to draw, 6 GB of memory; needs `rasterio numpy scipy pillow shapely`):

```
python3 tools/fetch_relief.py WORKDIR
python3 -I tools/build_relief.py WORKDIR      # --coarse redraws only the zoomed-out levels
node dev/relief-check.mjs
```

## Does it show structure? (2026-12-24)

Known spots in `data/structures.json` against surveyed bottom 300 to 800 yards away. "Stands out" = strong shading (25 or more gray steps
from flat) within about 60 yards.

| Known spot | Spots | Stands out | Nearby bottom |
|---|---|---|---|
| Artificial reef | 1,296 | 63% | 43% |
| Natural bottom | 1,281 | 59% | 47% |
| Charted obstruction | 998 | 52% | 35% |
| Wreck | 770 | 48% | 35% |

So it does pick out structure, but rough bottom is common and about half of wrecks don't show at this detail. Use it to choose where to look, then the sounder.
This has not been tested against catches.

Straight stripes and seams are survey tracks and the joins between surveys, not bottom.
