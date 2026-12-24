# Modern chart preview (test only)

`chart-preview.html` is a test page. The live map (`index.html`) still uses the classic NOAA chart.

## What it is
- The NOAA nautical chart redrawn from NOAA's own ENC vector data (ENC Direct to GIS, public, no key) with a cleaner style:
  depth shading (pale = shallow), labeled contours, soundings in feet (under 7 ft in red), modern buoy and wreck symbols.
- **Modern / Classic / Compare** switch. Compare lays the official NOAA chart (Chart Display Service) over the modern one with a slider,
  so you can see the lines line up.
- **Tap anything**: a card says what is under your finger and which zones you are inside (cable area, ship channel, anchorage,
  restricted area, danger zone, spoil area, right whale zones ...) in plain words, with a "For you" line for anglers.
- **Learn the chart** guide: depth colors, lines, zones, buoys, lights, wrecks, bottom codes.
- **Sun** mode: bolder lines and text for direct sunlight.
- Coverage: St. Augustine to Brunswick, out about 80 nm (29.0-31.2 N, 82.0-79.0 W).

## How the data is built
```
python3 -I tools/chart/fetch_enc.py RAW_DIR [west,south,east,north]        # ~1 min, ~100 MB GeoJSON
python3 -I tools/chart/build_chart_tiles.py RAW_DIR data/chart/ne-florida.pmtiles /path/to/tippecanoe
```
- tippecanoe: https://github.com/felt/tippecanoe (build from source; it writes .pmtiles directly).
- Geometry is never simplified at zoom 14+, so lines are the ENC's own vertices. Coarser NOAA bands (general, coastal,
  approach) are clipped away where a more detailed band exists, from the zoom where that band takes over (approach z8, harbour z10).
- Zones that NOAA cuts at cell edges are merged back into one shape so no false lines appear.
- Soundings and hazard depths are rounded down to the foot, like NOAA charts. Contours keep their charted values.
- The page reads the .pmtiles file with byte-range requests (vendor/pmtiles); the service worker lets those pass straight through.

## Back-checks (2026-12-18)
- Accuracy: modern vs classic screenshots at 7 spots (Mayport z14, St. Augustine inlet z14, St. Johns z15, St. Marys z13,
  Nassau Sound z12, JAX fish havens z11, offshore z10). Coastline, jetties, channels, contours, buoys, wrecks and fish havens
  line up within about 1 px (4 m or less at z14). Contour shapes differ at z10-13 only because NOAA's classic map shows a coarser
  chart band there. Found and fixed: false zone lines on cell edges, depths 1 ft too deep, a sounding gap at a band seam.
- Readability: tap cards shortened (zones fold, whale note once), card text errors fixed, guide now covers every map symbol,
  fish havens no longer look like land, big zones faint until zoomed in, 48 px zoom buttons, portrait card is a bottom sheet.

## Not done yet (if it goes live)
- All of Florida (needs a CI build; the NE Florida file is 33 MB).
- 3 nm state waters line and contiguous zone line (not in the layers fetched).
- Offline download of the modern chart.
