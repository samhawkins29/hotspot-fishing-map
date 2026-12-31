# Offline

How the app keeps working with no signal or weak signal offshore, what is saved, what still needs internet,
and how to test it. Code: `sw.js` (service worker) and `js/offline.js` (Download this area, offline pack,
Offline badge). Checks: `node dev/offline-check.mjs`.

## What is saved, and when

| What | When it's saved | Where |
|---|---|---|
| App code, styles, fonts, icons (`SHELL_FILES`) | On install and every app update | `shell-<VERSION>` cache |
| Core data (`CORE_DATA`: contours, land, reefs and wrecks, depth grid, rules, hot spot rules, ramps, tackle, Rig Book rigs, tips, guides, cobia band, satellite manifest, wind, tides) and the water outline | On install; after that only the files that changed (below) | `data-v1` |
| **Offline pack** (`PACK_STATIC` in `js/offline.js`): hard bottom, fish havens, ramp barriers, every guide in `data/guides/index.json`, every inshore tile in `data/inshore/index.json`, every fine depth tile in `data/bathy/index.json` (5.6 MB), the shaded relief pictures in `data/relief/index.json` except the closest-in level (15 MB) | A few seconds after the app opens with signal (also on a first visit, once the service worker takes over). Files already saved are skipped | `data-v1` |
| Newest satellite files: latest SST + age (also draws the cloud gaps), fronts, breaks, Gulf Stream, chlorophyll edge, newest chlorophyll, weedlines, last 4 daily SST blends (hot spots use them), red tide, wind, tides, bottom temperature | Same time, again only when the data job has made new ones (`manifest.generated` changed) | `sat-v1` |
| **The Gulf west of Florida** (`PACK_WEST`, `data/west/` and `data/sat/w/`): bay habitat, depths, lines, dangers, outline, relief, newest satellite files, forecast | Only once somebody looked west of 88.5 W, or when a downloaded area reaches it ([WEST.md](WEST.md)) | same caches |
| **Download this area**: NOAA chart tiles for the box, map zoom 5 to 12 (Normal) or 13 (Close-in) | When you press Download | `area-<id>` (one per area) |
| The **sharp chart** for the box, all its zooms, instead of those tiles when that is the chart in use ([SHARP-CHART.md](SHARP-CHART.md)) | When you press Download; updates itself later | `area-<id>` |
| Sharp chart pieces you look at | As you look | `sharp-v1` (500 max) |
| Closest-in shaded relief pictures (level 14) in the box, usually under 2 MB | When you press Download, or as you look | `data-v1` |
| All 7 days of every satellite product | When you press Download | `sat-v1` |
| Chart tiles and photo tiles you look at | As you look | `charts-v1` (4,000 max), `imagery-v1` (3,000 max), oldest dropped first |

The newest satellite files are always saved first, and if a newer set turns up while the rest is downloading, the rest
waits for it: they change every few hours, and someone may open the app at the dock and lose signal a minute later.

Satellite days the data job no longer lists (older than about a week) are deleted from `sat-v1` after each pack run.
The app asks the browser to keep its storage (`navigator.storage.persist()`), so Chrome doesn't clear it when the
tablet runs low on space (Chrome grants this to installed apps without a prompt).

### Chart zoom vs tile zoom

The NOAA chart is drawn from 256 px tiles on MapLibre's 512 px grid, so the map at zoom 12 shows tile zoom 13.
`DETAIL` in `js/offline.js` is in map zoom; tiles are saved to `DETAIL + 1`. Tile addresses use the exact
`{bbox-epsg-3857}` text MapLibre builds (`tileBBox()`, checked to the digit in `dev/offline-check.mjs`), so the
service worker finds a downloaded tile with a plain `caches.match()`.

Size: about 13 KB per plain chart tile (measured Dec 2026), about 31 KB for the sharp ones phones and tablets use. A
45 x 28 nm box off Mayport is about 435 tiles (5.4 MB plain, about 13 MB sharp) at Normal and about 1,700 tiles at Close-in. Boxes over 8,000 tiles are refused with a message.

## Only what changed

The site is published again about every hour for new satellite data, and GitHub Pages then marks **every** file as new, even
ones that are the same byte for byte. Until Dec 25 2026 the app asked the network first for all its data, so most opens
downloaded about 4.6 MB again and waited for it. Now:

- The deploy writes `data/files.json`, a short fingerprint of every data file (`tools/data_files.py`, last thing done to
  `_site/data`). Relief pictures and depth tiles are left out: their fingerprint is in their name.
- `dataFile()` in `sw.js`: a saved copy whose fingerprint matches the list is used at once, with no network. If it doesn't
  match, or the site has no list, it is network first as before.
- The list is looked at 3 seconds after the app asks for data, behind the map. Saved files that changed are downloaded then
  and used from the next open. An app update looks at the list first, so new code gets its new data.
- **Always asked for, never taken the short way:** closed areas and size, bag and season rules (`ALWAYS_ASK`), and the satellite, wind and
  forecast files.
- Satellite pictures: the app opens with the set saved on the device and its true age, and the live check that follows
  swaps in the newer one. Files in the new set that are the same as the saved ones are not downloaded again.
- The big background pack starts nothing new while the app is opening, or while the map is moving or was just touched
  (`calm()` in `js/offline.js`, held for a minute at most). Newest satellite files don't wait.

`node dev/speed-check.mjs` counts the downloads after an update with nothing changed (must be none) and with one file changed.

Measured Dec 25 2026, headless Chrome slowed to a quarter speed, 1 MB/s signal, 900 x 1280, satellite files unchanged.
Time until the fish list and hot spots are ready:

| | Before | After |
|---|---|---|
| First visit | 19.8 s | 9.2 s |
| Opening again | 20.8 s | 6.8 s |
| Opening after an hourly update | 21.3 s, 4.6 MB | 6.7 s, 0.3 MB |

A real hourly update also brings the satellite files that changed. No GPU in that test, so it says nothing about how smooth
the map moves on a tablet.

## App updates

An update is all or nothing (`saveShell()` in `sw.js`). If even one app file doesn't come after three tries of up to a minute each, the browser
throws the new version away and the tablet keeps the old one, which still works offline; the next open tries again and only
needs the files that were missing. Saved app files are never swapped one at a time, so old and new code can't mix, and
opening the app downloads none of them. Until Dec 24, 2026 a missing file was let through and the old copy was deleted: in a
test, an update on weak signal left an app that would not open offline.

`VERSION` gets a code made from the app files when the site is published (`tools/stamp_sw.py`), so an update reaches tablets
even if nobody changed `VERSION` by hand, and a data-only update doesn't. The deploy stops if a file in `SHELL_FILES` doesn't exist.
Check: `node dev/update-check.mjs`. On your own computer nothing adds the code: change `VERSION` or clear the site's data to see an edit.

## When a file is dropped

Now and then Chrome drops a saved app file while the app opens (`net::ERR_ABORTED`). The app is about 130 files and needs every one, so one drop
left a screen that never started. Found Dec 30, 2026 with no signal on GitHub's computers and then on a cloud computer: the file was saved and `sw.js` had
answered "200", but it never reached the page. A different file each time, twice in the first 650 or so opens and not at all in the next 1,200. **What sets Chrome off is
not known.** Starving Chrome of memory and closing the old tab late did not bring it on more often. It has not been seen on a real tablet.

So the app doesn't count on it. A small script at the top of `index.html`, in the page itself so that it can't go missing:

| What was dropped | What happens |
|---|---|
| A code file | The app opens again by itself, at most 3 times in 10 minutes. Then it says "The app did not open", with **Try again** |
| A style file | That file is asked for again, up to 3 times |
| The file that draws the map (`maplibre-gl-worker.mjs`), before its first drawing, or the hot spot scorer | Opens again by itself. Before, the chart stayed empty |
| A code file that is very slow or never comes (20 s) | "Still opening", with **Try again**. It goes away if the file comes. Starting over by itself would make a slow open slower |

It never opens again by itself once the screen or a key has been touched, or with Man overboard on (a button waits instead), or on a first visit with
nothing saved yet, where it would end on the browser's own error page. The first version of this script did all of those; a second reader found them.

Check: `node dev/open-check.mjs` drops files on purpose, one of each kind. It also runs on GitHub, next to `update-check.mjs`. Not covered: the radar reader and
the scores off Alabama to Texas start later and try again by themselves; if the sharp chart's code is dropped, the NOAA chart shows.

## Weak signal

This is for files that are asked for on the network first (see above). `networkFirst()` in `sw.js` waits up to `NET_WAIT_MS` (3.5 s) for the network. If it hasn't answered and a saved
copy exists, the saved copy is used and the download carries on in the background to refresh it. After one slow
answer, the next 30 seconds of requests use saved copies right away (still refreshing in the background), so a
screen that needs 20 files doesn't wait 3.5 s for each. A fast answer ends that.

Measured (Dec 21, headless Chrome, server that accepts connections but never answers): reefs, contours and depth
show in about 5 s and water temp in about 6.5 s. Before: nothing but the chart after 90 s.

Chart and photo tiles that aren't saved answer "not here" after `TILE_WAIT_MS` (5 s), while the request itself goes on
for up to a minute and is saved when it lands. After one tile times out, tiles that aren't saved answer at once for 30 s,
with one tile per wave still trying the network: MapLibre asks for tiles 16 at a time, so slow ones hold up the rest.
What happens next with a missing chart tile is under "Chart pictures" below.
A data file with no saved copy gives up after `NET_GIVE_UP_MS` (20 s) so the app can
say it isn't saved. The background refresh after serving a saved copy is kept alive with `event.waitUntil`.

Measured again after the back-check (Dec 21, no start-view tiles saved, nothing answering): map up in 5.7 s, reefs,
contours and depth at 6.5 s, water temp at 7.2 s.

The base map server check (`basemap.js` `firstThatLoads`) gives up after 5 s.

### Chart pictures

Code: `js/chart-tiles.js` and `chartTile()` in `sw.js`. Check: `node dev/chart-text-check.mjs`.

NOAA's chart is a picture with the numbers drawn into it, so text only has the right size when the picture was made for
the zoom on screen. On its own, MapLibre stretches a piece from a wider zoom over a missing one and never asks again.
On Dec 24, with NOAA's server taking 10 to 60 s a piece, that left Samuel's phone with depths about twice as big as
they should be, blurry, with a seam at the edge of the wider piece. Now:

- **Missing pieces are asked for again** (after 1, 5, 15, 30, 60, then every 120 s, 8 at a time) while they are on screen.
  That request carries `cache: 'reload'`, which tells `sw.js` to wait up to a minute for it.
- **A late piece is asked for again, not waited for** (`chartFromNet()` in `sw.js`). Measured on Dec 24: 15 of 36 requests
  hung for 42 s while the others were answered in a tenth of a second, and hanging ones block the browser's few connections
  to the server. Each try gets 2.5 s, 2.5, 2.5, 6, 15, then 60 s, so a server that is slow for every piece still gets
  through. At 30° 08.5' N 81° 33.9' W on a phone the screen filled in 10, 11 and 15 s, instead of over 75 s.
- **Asked for again without a freeze** (Dec 25). After `refreshTiles` MapLibre calls a failed piece `expired` and draws it as if it had its picture,
  which crashed every frame until the picture came. `ask()` in js/chart-tiles.js sets it back to `loading`. Test: `--part retry`. The sharp
  chart is not made of pictures and does not have this.
- **Still not there after 5 seconds: the sharp chart stands in** (Dec 28). See [SHARP-CHART.md](SHARP-CHART.md#when-the-chart-you-picked-doesnt-come).
- **No stretched pictures** (Samuel, Dec 24). A piece from a wider zoom is never blown up to fill a hole (`neverStretch`).
  Until the right piece comes you see plain land and water drawn from the app's own shoreline (`chart-under`), with depth
  lines and reefs on top, and "Chart loading…" at the top, clear of the fish cards and the Man overboard button, after 1.5 s. Offline it says "Chart not saved for this spot
  and zoom". The stand-in picture used
  before the first chart request (`BLANK_TILE`) must stay fully see-through, or it tints the map. `neverStretch` reaches into MapLibre, so test it again after a MapLibre update (the check above does).
- **Sharp screens** (pixel ratio 1.5 or more) ask for 512 px pieces with `DPI=192`, so NOAA draws text and lines at twice
  the size and they keep their size on screen. Checked against the plain piece for the same place; NOAA doesn't list `DPI`
  in the service description, so if text ever turns up half size, look there first.
- **Error pages and empty pictures are never saved.** Overloaded, the server also answers with a see-through empty picture
  (363 or 1,125 bytes) for places that do have a chart. Ones saved by an earlier version are ignored.
- **Areas downloaded before Dec 24** hold plain pieces. They still show when the sharp one can't be had.

Text still grows and shrinks a little between zoom steps (0.7 to 1.4 times), because the picture is made for whole zoom steps.

### Download on weak signal

Each tile or file gets 30 s (NOAA's server took over 10 s a tile on Dec 24); Stop aborts everything at once. The download stops by itself and says "the signal is
too weak" after 12 failures in a row, or if nothing at all came down in 45 s. It checks free space first, keeps only
real pictures (the chart server can answer 200 with an error page), and if the sheet is closed when it ends, a
short note pops up with the result. The box and detail are fixed when you press Download, so closing the sheet and
panning away doesn't change what is saved.

## What needs internet

Shown in the Download sheet ("What needs internet") and where each is used:

- Rain radar, lightning and new storm warnings ([WEATHER-NOW.md](WEATHER-NOW.md)). The map says how old they are.
- Satellite photo and Today base maps: only places viewed with signal. The Maps menu says so when offline.
- New water temp, water color, weed and Gulf Stream pictures. The last saved ones keep working; the badge shows their age.
- Sending the float plan or catch log: the float plan and Fish on! sheets say the email or text app sends it when signal comes back.
- Source links to websites.
- A layer whose file isn't saved yet (offline before the first pack run) says so and how to fix it.
- Water temp days that aren't saved are greyed out in the date picker when offline. If a day fails to load on weak
  signal, the app goes back to Latest and says why.

## Offline badge

`#offline-pill` (top right, warning colors) shows while the browser reports no connection (`navigator.onLine`).
Tap it to open the Download sheet, which lists what's saved. Weak signal still counts as online; the timeout above
covers it.

## Testing offline

Playwright's `setOffline()` / `offline: true` does not reliably stop the service worker's own requests. Use:

- **No signal:** stop the local server and launch with a dead proxy (`proxy: { server: 'http://127.0.0.1:9' }`)
  on a persistent profile, plus `setOffline(true)` so `navigator.onLine` is false.
- **Weak signal:** a proxy, and a local server, that accept connections and never answer.
- The service worker registers on `https:` and on `localhost` (for testing). Copy `data/sat/` from the live site
  for a local run (it's built in CI and gitignored).

## Install

**Me > Install the app** (`js/install.js`, hidden once the app runs installed: display-mode standalone, `navigator.standalone` on iOS, an `android-app://` referrer from the Google Play app, remembered in sessionStorage, or `navigator.getInstalledRelatedApps()` returning an entry, which uses the manifest's `related_applications` and works in Chrome/Edge 140+ on desktop). On Android and Windows/Mac Chrome or
Edge it is one tap: the app keeps the browser's `beforeinstallprompt` event and its button calls `prompt()`. Where the
browser offers no prompt (iPhone and iPad, Firefox, in-app browsers) the sheet shows the steps for the device it
detects first (iPadOS reports "Mac" with touch, so it counts as iPhone/iPad; Chrome on the Galaxy Tab in desktop-site mode reports "X11; Linux" with no "Android", so Linux with touch or an ARM chip counts as Android), other devices folded below, and says when
the browser can't install at all. After installing, storage is marked persistent. Plan > Download this area links to
it while the app isn't installed. The manifest is not touched here (the Google Play launch work owns it).

iPhone: Safari clears site data after 7 days unused unless the app is on the Home Screen, so the steps say to always
open it from the icon.

## Is there newer satellite data?

A saved copy looks exactly like "nothing new", so the check for newer data never accepts one: `js/satellite.js` `checkLive`
asks with `cache: 'no-store'`, which `sw.js` sends straight to the network. It downloads the whole new set, then saves it and
switches the map, so a dropped signal leaves the old picture with its own age. It runs on open, on wake, when signal
returns, and every 10 minutes; after a miss it retries at 15 s, 45 s, 2 min and 5 min. The **Refresh** button on the water
temp label is always there and runs the same check, then recalculates (docs/ROUTE.md). If a new list is ever paired with an
older saved picture on opening, the label keeps the old picture's own time (matched by `Last-Modified`).
Test: `node dev/freshness-check.mjs`.
