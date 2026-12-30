# The sharp chart (Maps > Sharp chart)

Samuel (Dec 24, 2026): "We need that nautical chart to be almost like a GIS chart that can open and close and expand and be
nice", and "No stretched pictures." So this chart is drawn from NOAA's own chart data, line by line, on the tablet itself.
There is no picture in it that could be stretched. Fishing aid only. Not for navigation.

**It is the chart the app opens on** (Dec 28, 2026). **NOAA chart** is the second choice in the Maps menu. Every device had the old choice saved, so
the switch is made once for everybody (`sharpFirst` in js/app.js); whoever then picks the NOAA chart keeps it.

## When the chart you picked doesn't come

Samuel (Dec 27, 2026, from the phone): "Map taking forever to load on phone and never loading." NOAA's chart server took every call and answered
none, and the app opened on that server's pictures. So now one chart stands in for the other (`js/chart-backup.js`):

- **NOAA chart picked, not complete after 5 seconds:** the sharp chart takes over, with a note for 8 seconds. The clock starts again with each new view while
  pieces keep coming, and runs on while the server is silent.
- **Sharp chart picked, a hole for 3 seconds, and the NOAA chart is saved for that spot** (an area downloaded before Dec 28): the NOAA chart takes over.
- Only when the other one is really to be had for the spot on screen (it is read first), so one hole is never swapped for another.
- It stays until you pick a chart, open the app again, or it has a hole itself. The sharp chart, when that is the one you picked, comes back by itself once there is signal. The Maps menu keeps your choice and says why the other one shows.
- The list of files opens from the saved copy, and a newer one is looked for 8 seconds later; if there is one the chart is drawn again.

Check: `node dev/chart-backup-check.mjs`.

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

**Military and Coast Guard zones around Destin and Key West** (`ZONE_RULES` in `js/chart-explain.js`) say in plain words when a boat may enter, read in 33 CFR 334.700 to 334.746 on Dec 29, 2026, and 334.610 and 165.764 on Dec 30, 2026. Read them again when a rule changes.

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
| `js/chart-backup.js` | Which chart shows when the one you picked doesn't come |
| `js/chart-sharp.js`, `js/chart-explain.js` | On, off, taps; the plain-word explanations |
| `.github/workflows/chart.yml` | Rebuilds it every Sunday from NOAA's fresh data |
| `dev/sharp-chart-check.mjs` | Tests it in the app, with a small chart of Mayport (`dev/sharp-chart/`) |

NOAA cuts its charts, and the zones on them, into boxes. Zones are joined back together (`join_zones()`), also when neighbouring
charts word the same note differently (`SAME_ZONE`). Zones made for ships (right whales, areas big ships must avoid, sewage) are
drawn faint and still explained when you tap. Zone outlines run under the land.

You may still see a box where the shading changes: a detailed harbor chart has more depth steps than the chart around it. Both are
NOAA's own, and NOAA's chart has the same edges.

## Size and speed

From Florida to the Mexican border it is about 149 MB in 3,518 files (Florida alone was 93 MB) (GitHub Pages allows 1 GB for the site). A file holds the zooms you are likely to need
next for one area; half are under 6 KB, the biggest, coasts full of marsh and mangrove creeks, are 1 to 1.7 MB. Only what is on screen is downloaded.

A phone screen needs about a tenth of the big files it touches. So for files over 48 KB `js/chart-tilefiles.js` reads the pieces on screen
first, straight out of the middle of the file (HTTP Range). Once the map has been quiet for 1.5 seconds it fetches the whole files, one by
one, and `sw.js` saves them for offline. The first pieces are downloaded twice, which adds about a fifth. An answer that can't be right
(cut off, not chart data) is thrown away and the whole file is asked for instead; no answer is an error, never an empty tile. GitHub Pages answers Range
requests with the plain bytes (checked in Chrome on the live site, Dec 25, 2026).

Time until the chart on screen is complete, new place, nothing saved. **Simulated phone** (360 x 780 at 3x, processor slowed to a
quarter, 1.6 Mbit/s signal), Dec 25, 2026. The cloud machine has no graphics chip, so the drawing itself is not in these numbers:

| Place | Whole files | Pieces first | Download before it is complete |
|---|---|---|---|
| St. Johns River, 0.3 nm scale | 3.1 s | 1.7 s | 467 to 92 KB |
| Mayport inlet | 8.9 s | 2.9 s | 1,622 to 305 KB |
| Marshes north of Mayport | 10.9 s | 3.2 s | 1,998 to 369 KB |
| Miami | 6.1 s | 3.0 s | 1,029 to 290 KB |
| Key West | 5.1 s | 2.4 s | 897 to 161 KB |
| Jacksonville, wide | 3.0 s | 2.3 s | 476 to 209 KB |

**The pieces stay out of the browser's own store** (`cache: 'no-store'`). There Chrome joins them with the whole file that follows, which GitHub sends compressed. That can't be joined, the request fails, and the place stayed gray for a while (found Dec 29, 2026). `node dev/chart-gzip-check.mjs` has a server that answers like GitHub's.

`node dev/sharp-pieces-check.mjs` tests the reading (`--chart data/chart` compares every tile of a full build, about a minute).

## Offline

What you look at is saved (`sharp-v1`, 500 files at most, oldest out first). **Download this area** saves the sharp chart for the box
instead of NOAA's pictures when that is the chart you use, at every zoom. Each file has its content in its name, so an update only downloads
what changed; saved areas update themselves when the app opens with signal, and the old piece keeps showing until the new one is there.
No signal and its list of files isn't saved: the NOAA chart shows instead.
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

The depth lines, tapped depths and charted dangers are built in the same run, with their own comparison ([DEPTHS.md](DEPTHS.md#every-week)).
If either is refused, neither is published. The failed step says which one.

What it can't catch: one harbor chart missing somewhere in Florida may be too small a change to notice, and so is a slow loss of under 10% a week. The limits are
our own judgment; adjust them if a normal Sunday is refused.

Zones are numbered by what they say, not in order. A phone can hold tiles from before an update and the zone list from after it, and with numbers in
order a tap then named the wrong zone, and one added zone made phones download up to 78 MB again.

By hand (needs shapely, numpy, scipy and tippecanoe; NOAA's server takes 20 to 90 minutes):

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
