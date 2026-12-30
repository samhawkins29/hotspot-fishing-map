# Depths

West of 88.5 W (Mississippi to Texas) the same tools fill a second set of files: [WEST.md](WEST.md).

Where the app's depths come from, how good they are, and what uses them. Fishing aid only. Not for navigation.

## Two sets of depths

| File | Cells | Covers | Used by |
|---|---|---|---|
| `data/depth.bin` + `depth.json` | 30 arc-seconds (~0.5 nm) | Whole map | Hot spot scoring, trolling route, ledge, satellite job, best ramp, low zooms |
| `data/bathy/` (57 `b_` tiles of averages, 59 `s_` tiles that hold them to NOAA's chart, 5.6 MB, in the offline pack) | 6 arc-seconds (~0.1 nm, 200 yd) | Out to 1,200 ft, US waters | Tapped depths, catch log, position box, Bottom depth layer, and the depths of reefs nobody measured |

`data/contours.json` is drawn by `tools/build_contours.py`: from the fine depths out to 600 ft, held to NOAA's chart (see
[Depth lines](#depth-lines)), and from the half-mile grid for 1000 and 1500 ft. The 100, 200, 600, 1000 and 1500 ft lines are
always on; thin 30, 60, 150, 300 and 400 ft lines show from zoom 11.

All depths are feet below mean lower low water (low tide), like the numbers on a NOAA chart.

## Sources

1. **NOAA BlueTopo** (Office of Coast Survey, public domain CC0): the sonar, lidar and chart surveys NOAA has, in 4 to 16 m cells.
2. **NCEI Coastal Relief Model 2023** (30 m): where BlueTopo is empty, and mixed in at the Dry Tortugas. There BlueTopo misses reefs
   (75 ft where divers have 15 to 30 ft) and the relief model fills in channels (5 ft where the chart has 67 ft), so each spot
   leans on the one that fits the chart soundings nearby.
3. **SRTM15+**: the northern Bahamas banks (BlueTopo only guesses there), Cuba and the far southwest corner.
4. **NOAA chart soundings** (177,000): used to move the depths to chart datum (1 to 7 ft, by area) and to correct deep water where
   BlueTopo itself says it is unsure.

Rebuild (about 10 minutes, plus 20 to 60 for NOAA's chart data; needs `rasterio numpy scipy contourpy shapely netCDF4`):

```
python3 tools/fetch_bathy.py WORKDIR
python3 -I tools/build_bathy.py WORKDIR            # --holdout reports the error on soundings left out
python3 tools/build_contours.py RAW                # depth lines; RAW comes from tools/chart/fetch_enc.py
python3 tools/cap_depths.py RAW                    # hold tapped depths to NOAA's chart
python3 tools/build_dangers.py RAW                 # charted wrecks, rocks and obstructions for the card
python3 tools/apply_fine_depths.py                 # reef and wreck depths
python3 tools/build_cobia_run.py                   # the cobia band is drawn on the depth grid
```

`tools/bathy.py` reads the finished files from Python.

## How good they are (2026-12-23)

Checked against depths other people measured. None went into the build.

| Checked against | Old depths | New, half-mile grid | New, fine depths |
|---|---|---|---|
| Keys survey divers | within 10 ft at 59% of spots, typically 8 ft off | 69%, 6 ft | **88%, 3 ft** |
| East Florida trap crews (SERFS) | 78%, 6 ft | 85%, 5 ft | **85%, 4 ft** |
| Artificial reefs with a reported depth | 88%, 4 ft | | **92%, 2 ft** |

The first two come from `node dev/bathy-check.mjs`.

146,000 harbor chart soundings, checked by a second reviewer with its own reader: the typical error halved, from 2 to 4 ft to 1 to 2 ft,
in every region from the Panhandle to Jacksonville. The Dry Tortugas are the weakest spot: typically 3 to 5 ft off against the chart and
5 to 8 ft against divers.

Chart soundings left out of the build: typically 1 ft off in under 100 ft, 2 ft at 100 to 300 ft, 4 ft at 300 to 1,000 ft, 13 ft past that.

What this does not mean:

- A cell is an average over 200 yards. A 5 ft ledge or a single wreck does not show. Finer cells were tried: 3 arc-seconds is three
  times the size and gains 0.2 ft against the divers.
- Large parts of the shelf still rest on old, widely spaced surveys that NOAA fills in between. Straight streaks in the shading are survey tracks, not bottom.

- The best ramp distances (`data/ramps-sea.bin`) were measured with the old half-mile grid and were not rebuilt.

## Depth lines

Until Dec 25, 2026 the lines came straight from the 200 yard squares, smoothed over about 500 yards. That rounds off channel
edges and shoals: the 30 ft line off Mayport ran through water NOAA's chart has at 22 ft. Source age and tide datum were not the cause:
the survey itself, unsmoothed, was wrong about half as often. Now each line starts from squares half that size and is
pulled to the shallow side wherever NOAA's most detailed chart is shallower, by its depth areas and its depth numbers. The chart never makes a line deeper.

Checked with 5,300 chart depths within 6 miles of the inlets, left out when the lines were drawn (`node dev/contours-check.mjs --inlets`).
How many shallower depths sat on the deep side of the line:

| Line | Before | Now |
|---|---|---|
| 30 ft | 9.1% | 0.9% |
| 60 ft | 6.9% | 1.5% |

What is left is mostly beside dredged channels and steep reef edges, narrower than one square (about 100 yards), and can still be 20 ft off. A shoal less than
about 1.2 miles around gets no ring of its own.

## Tapped depths

A tap, the position box and My spots show a depth that is never more than NOAA's chart shows there: not past the deep end of the
shallowest depth area touching the square, and not more than any depth number beside it (`tools/cap_depths.py`). Checked against all
226,000 chart depths out to 600 ft on the most detailed chart:

| | Says more water than the chart | By over 3 ft | By over 10 ft |
|---|---|---|---|
| Average, as before (0-30 ft) | 32% | 12.4% | 1.6% |
| Held to the chart (all depths) | 0 | 0 | 0 |
| Held to the chart, on one in five numbers left out (0-30 ft) | 15% | 3.1% | 0.1% |
| Same, 30-100 ft | 26% | 8.8% | 0.9% |

The last two rows are what to expect between the chart's numbers. These are depths of the bottom. Wrecks, rocks and obstructions can stand
far higher, so the card names the shallowest charted one within about 200 yards that rises more than 3 ft above the depth shown, or that
has no charted depth (`data/charted-dangers.json`, from `tools/build_dangers.py`). A fish haven counts when NOAA gives a minimum depth for it, worded as the minimum for the whole area. The position box names the same one,
in a yellow line under the depth ("Wreck 60 yd · 2 ft over it"; "near" without a distance when the GPS is off by more than 50 meters, and then it looks that much further). A mark with no charted depth comes before those with over 6 ft; the box and the card then name the shallowest one with a depth too. The depth lines do not count them.

The average is kept, because it is the better guess for fishing: against the Keys divers it is typically 3 ft off, the held depth 6 ft,
always on the shallow side. So the card shows the average beside the depth when they differ by more than 3 ft, and the catch log,
reef depths and Bottom depth colors go by the average. Scoring uses the half-mile grid and did not change.

Where shallow bottom (under 100 ft) changes by 10 ft or more within about 200 yards, the card says that the depth and the lines can be
10 to 20 ft off. Left out chart numbers there were over 10 ft off six times as often as elsewhere (1.3% against 0.2%).

With a weak signal the half-mile average can still answer first, not held to the chart; the card then says "rough, half-mile average".

## Every week

The depth lines, the tapped depths and the charted dangers are made again every Sunday from the same NOAA download as the sharp chart
(`chart.yml`), and go on the `chart-data` release and the site together with it. The averages (`b_` tiles) and the scores do not change.
The repository keeps a copy, used until there is a weekly set, or when the weekly one is damaged or was made for other averages.

**A bad download can't replace good depths.** The builders hold our depths to the download they get, so when that lacks something they come out too
deep without a sign. First every depth on the chart is checked against the new tapped depths, then `tools/chart/check_depths.py` compares with last week's. It
refuses when over 1% of the squares held to the chart now read 3 ft or more deeper (3% shallower), or half of those in any 10 mile block, when a depth line is over 10% shorter, or when
over 3% of a kind of danger, or half of them in a quarter degree, is gone. When it refuses, the sharp chart isn't published either, and last week's
of both stay. The way to accept a real change or go back a week is in [SHARP-CHART.md](SHARP-CHART.md#updating).

Tried on Dec 25, 2026 with NOAA's own download, damaged on purpose: close-up depth numbers missing, feet instead of meters, wrecks missing, close-up depths missing
in the Keys. All four were refused. With 1 in 100 depth numbers and dangers removed at random, like a normal week, it passed. Not noticed: a few missing marks, or a slow loss week after week.

Tapped depth tiles get a new name when they change. An app that was open during an update takes the new name from the site; one with no signal uses the
tile it saved last time (`js/bathy.js`). When there is none, the position box, the card and My spots say that the depth is an average, because it can be over the chart. Old tiles are dropped once all the new ones are saved.

## What changed in hot spot scoring

Scored sites from the survey catches in `dev/reef-survey/` (years held back), old depths against new, all reef fish with 30+ catch sites averaged:

| Survey | Rank, old > new | Catch sites the app scored 0, old > new |
|---|---|---|
| Keys divers (RVC) | 0.546 > 0.542 | 6.4% > 2.7% |
| Keys divers (NCRMP) | 0.522 > 0.515 | 4.5% > 2.2% |
| Southeast divers (NCRMP) | 0.543 > 0.544 | 18.0% > 7.5% |
| East-central traps | 0.541 > 0.546 | 0 > 0 |
| Northeast traps | 0.629 > 0.632 | 0 > 0 |

So the new depths stop hiding reefs where the fish are really caught, and barely change how well the spots are ranked: the average
rank changes are inside the noise (block bootstrap). The largest single drop is Keys gray triggerfish, 0.52 to 0.48 on 58 sites; lane snapper went from 0.58 to 0.56. Two other ideas were tested and left out:

- **Score a tapped spot on its exact fine depth.** Ranks Keys spots a little better (0.540 > 0.558 on average, mutton 0.58 > 0.62, black
  grouper 0.63 > 0.68), no change elsewhere. Left out because the card would then disagree with the map and Top spots at up to 1 in 6
  of the best Keys spots. Scoring the Keys on a finer grid would give both; that is the next step if Keys spots matter more.
- **Score each square on the depth of its best reef.** No gain anywhere.

For sharper shading where NOAA has a modern survey, see [RELIEF.md](RELIEF.md).

## The Bottom depth layer

`js/bathy.js` draws it on the device as map tiles (depth colors, with slopes lit from the north-west, cut to the shoreline), so it works offline.
The old Rainbow depth shading had the same colors on the half-mile grid; it keeps the id `depthshade`, so saved views still work.

## Highlight a depth range

`js/depthband.js`, a second layer drawn by `addBathyLayer()` in `js/bathy.js` with its own colors (green inside the range,
clear outside). The range is the fish's `opt_min` to `opt_max` in `data/hotspot-rules.json` (its regional band when there is
one), following the map's region and the fish that is on, until the angler sets their own. `depth_confidence: low` shows as
"(rough estimate)". Same accuracy as the depths above, so the edges can be off by a cell (about 200 yards) and more where the
survey is old. Test: `node dev/depthband-check.mjs` compares lit pixels with tapped depths on a grid of spots.
