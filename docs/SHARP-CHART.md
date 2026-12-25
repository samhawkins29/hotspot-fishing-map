# The sharp chart (Maps > Sharp chart)

Samuel (Dec 24, 2026): "We need that nautical chart to be almost like a GIS chart that can open and close and expand and be
nice", and "No stretched pictures." So this chart is drawn from NOAA's own chart data, line by line, on the tablet itself.
There is no picture in it that could be stretched. Fishing aid only. Not for navigation.

It is a choice next to **NOAA chart**, which stays the default until Samuel says otherwise.

## What you see

- **More as you zoom in.** NOAA draws each place on up to six charts, from ocean to berth. Zooming in moves to the next one
  (zoom 0, 4, 7, 9, 11, 13), and each thing appears at the scale NOAA set for it (`SCAMIN`).
- **Water** is shaded as on NOAA's chart: darker blue = shallower, deep water nearly white, green dries at low tide. The ocean
  charts have one area for everything from 0 to 60 ft; it gets a middle blue.
- **Dangers, buoys and lights can't be switched off** and never give way to other marks or words. They sit on top of water temperature and
  hot spot colors. From far out (below zoom 7) they are left off, as they would only be a carpet of dots.
- **Nothing blinks out**: a danger, buoy or light on the wider chart stays until the detailed chart shows its own.
  Where the detailed chart covers the spot and has none within 500 m, it goes when the detailed chart takes over: NOAA left it out there.
- **Wrecks** get the danger mark unless NOAA calls them harmless and they stay under water. NOAA's service cuts words off at 30 letters, so
  the drawing never depends on a danger's exact wording.
- **Our own reef and wreck dots sit under NOAA's danger marks, lights and buoys**, so a dot never hides a mark; a wreck that is on both shows
  the NOAA mark with our color around it. The dots stay because about a quarter of our charted wrecks have no NOAA mark at that spot any more.
  Words such as "Charted obstruction" are not written on the map (tap the dot).
- **Text** keeps one size: depths and buoy numbers 12 to 14 px, a little bigger in Sunlight. Depth lines say "ft", so they can't pass for a depth number.
- **Night**: white and yellow marks are dimmed, red and green are not.
- **Depth numbers**: when two would collide the shallower one is kept. Under 7 ft is red.
- **Switches** (Maps menu): depth numbers, zones and rules, names and bottom type. With zones off, a tap still tells you what you are in.
- **Tap** anything: "On the chart here" says in plain words what it is, its least depth, and which zones you are inside.
- **Over a satellite photo** ("Chart on top") only its lines, marks and words show.

## Depths are rounded the safe way

Depths, least depths over wrecks and clearances under bridges go down to the whole foot. (NOAA stores meters cut to a
decimal: 3 ft is 0.9 m = 2.95 ft. Adding 0.1 ft before cutting gives the charted foot back and is never more than an inch deep.)
Contour lines keep their real name: NOAA's 3.6 m line is the 12 ft line.

## Where it comes from

NOAA Office of Coast Survey, [ENC Direct to GIS](https://nauticalcharts.noaa.gov/data/gis-data-and-services.html), public domain, refreshed weekly by NOAA.

| File | What it does |
|---|---|
| `tools/chart/fetch_enc.py` | Downloads every layer for Florida, all six chart scales |
| `tools/chart/enc_layers.py` | What is drawn, and what is not and why. A layer in neither list stops the build |
| `tools/chart/build_chart.py` | Shapes the data, cuts it into tiles, packs them into files |
| `tools/chart/check_chart.py` | Compares the finished files with NOAA's data: every danger, mark and depth number, and random spots for areas |
| `js/chart-tilefiles.js` | Reads the files |
| `js/chart-draw.js` | Colors, symbols, layers, Day / Night / Sunlight |
| `js/chart-sharp.js`, `js/chart-explain.js` | On, off, taps; the plain-word explanations |
| `.github/workflows/chart.yml` | Rebuilds it every Sunday from NOAA's fresh data |
| `dev/sharp-chart-check.mjs` | Tests it in the app, with a small chart of Mayport (`dev/sharp-chart/`) |

NOAA cuts its charts, and the zones on them, into boxes. Zones are joined back together (`join_zones()`), also when neighbouring
charts word the same note differently (`SAME_ZONE`). Zones made for ships (right whales, areas big ships must avoid, sewage) are
drawn faint and still explained when you tap. Zone outlines run under the land.

You may still see a box where the shading changes: a detailed harbor chart has more depth steps than the chart around it. Both are
NOAA's own, and NOAA's chart has the same edges.

## Size and speed

All of Florida is about 93 MB in 2,481 files (GitHub Pages allows 1 GB for the site). A file holds the zooms you are likely to need
next for one area; half are under 6 KB, the biggest, coasts full of marsh and mangrove creeks, are 1 to 1.7 MB. A first look at
Jacksonville downloads 2.3 to 3.6 MB. After that, zooming in and out there needs little or nothing new. None of it is
downloaded until somebody picks the sharp chart.

## Offline

What you look at is saved (`sharp-v1`, 500 files at most, oldest out first). **Download this area** saves the sharp chart for the box
instead of NOAA's pictures when that is the chart you use, at every zoom. Each file has its content in its name, so an update only downloads
what changed; saved areas update themselves when the app opens with signal, and the old piece keeps showing until the new one is there.
No signal and nothing saved: the NOAA chart shows instead, with a message.
**A place that isn't saved never looks like open water**: "Chart not saved for this spot and zoom" shows, on grey instead of blue, also when a
wider piece is stretched over the hole (`watchHoles()` in `js/chart-sharp.js`). It asks again after 5, 15, 30, then every 60 seconds, and at once
when signal returns. The Maps menu and the tap card say what day the chart was put together (`made` in `index.json`).

## Updating

A change to our own code uses that week's NOAA download again (kept 7 days), the Sunday run always asks NOAA.
`chart.yml` runs on Sundays: download, build, check against NOAA, and only if all of that passes, publish to the `chart-data`
release and redeploy the site. When NOAA adds a kind of thing we have no rule for, or a check fails, the last good chart stays. A
pull request that touches `tools/chart/` runs the same build without publishing.

**A bad download can't replace a good chart.** `check_chart.py` compares the chart with the download it was made from, so it can't see what NOAA's
service left out or renamed: tested Dec 25, 2026, a download without wrecks, or with feet instead of meters, passed it. So `check_last.py` also
compares with the last chart we published: how many of each kind of thing, their depths and details, and every area of about 20 miles.
Too different (over 10% of a kind gone, depths 15% off, an area half empty) and nothing is published. If NOAA really changed
that much, read the list in the failed run and start the workflow by hand with **accept** ticked. `fetch_enc.py` asks NOAA for a count as well as the
list of each layer. `whole.py` checks that every file arrived, before the chart goes on the release and on the site. The release keeps
the last three charts: delete the newest file there to go back one. The feed alarm opens an issue when the chart is over 10 days old.

What it can't catch: one harbor chart missing somewhere in Florida may be too small a change to notice, and so is a slow loss of under 10% a week. The limits are
our own judgment; adjust them if a normal Sunday is refused.

Zones are numbered by what they say, not in order. A phone can hold tiles from before an update and the zone list from after it, and with numbers in
order a tap then named the wrong zone, and one added zone made phones download up to 78 MB again.

By hand (needs shapely, numpy, scipy and tippecanoe; NOAA's server takes 20 to 60 minutes for all of Florida):

```
python3 -I tools/chart/fetch_enc.py raw                          # run again if it stops, it goes on where it was
python3 tools/chart/build_chart.py raw data/chart --work work    # about 4 minutes
python3 tools/chart/check_chart.py raw data/chart                # about a minute
python3 tools/chart/build_chart.py raw dev/sharp-chart --box=-81.43,30.37,-81.36,30.42   # the small test chart
```

## Checked (Dec 24, 2026)

- 28,945 buoys, beacons and lights, 25,516 dangers and 245,135 depth numbers on NOAA's best chart of each place: none missing, none
  moved more than 3 m, none deeper than NOAA says. Depth area, land and zones compared at 4,000 random spots.
- Zooming in from zoom 8 to 16 at the 15,178 dangers and 17,579 marks of the wider charts: none goes away and comes back. (The first
  version had 35 dangers that did; a second, separate check found it, and also wrecks above water drawn as harmless and
  channel-split buoys with the wrong shape. All three are fixed and tested now.)
- Not done yet: speed on a real phone and on the Tab S11.
