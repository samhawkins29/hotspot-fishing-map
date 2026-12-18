# Hotspot Fishing Map

Offline-capable offshore fishing map for Florida, built as a Progressive Web App (plain HTML, CSS and JavaScript with MapLibre GL JS). No backend server.

**Fishing aid only. Not for navigation.**

Live app: https://samhawkins29.github.io/hotspot-fishing-map/

## What's in it (step 2: core map)

- NOAA nautical charts (NOAA Chart Display Service, WMS) as the base map
- Depth contours at 100, 200, 600, 1000 and 1500 ft, labeled
- Live GPS position with heading (course over ground) and speed in knots
- Tap anywhere for lat/long in degrees and decimal minutes, estimated depth, and details of the nearest reef or wreck
- 8,823 reefs, wrecks, obstructions and natural bottom sites for all of Florida (FWC artificial reefs, NOAA chart wrecks, sanctuary and park sites)
- Optional layers: FWC-FWRI mapped hard bottom and coral, charted fish havens
- Toggle and opacity slider for every layer, high-contrast "Sun" mode, keep-screen-on option
- Fishing rules reminder linking to FWC and NOAA Fisheries

## Step 3: fishing layers and tools

- Sea surface temperature: Latest (GOES-19 hourly composite), Single pass (ACSPO daily) and Cloud-free blend, past 7 days, °F legend with auto range and an "Adjust colors" fold, on-screen age badge
- Chlorophyll (NOAA-21 VIIRS, Sentinel-3A backup), same date chips
- Cloud gaps filled from the newest older clear reading, with a per-spot age and an optional "Cloud-filled areas" outline layer
- The app checks for newer data every time it opens or comes back online
- Fish hot spots: per-species habitat scores from `data/hotspot-rules.json` (59 species), with a tap-to-explain card (why here, what's holding it back, forage, technique, release tip, rules reminder)
- One searchable panel for every layer and species
- GPX waypoint import (saved on the device) and a measure tool (nm and true bearing, from your position or between taps)

## Trolling breaks and route

- **Trolling breaks**: lines where the water temperature changes 3 °F or more within about 5 nm, built every 2 hours from the latest SST by `tools/sst_breaks.py` (`data/sat/breaks_latest.json`). Every whole degree is drawn, so a tight break shows as bunched lines; the 77 °F line is dashed white. Tap a line for details.
- **Trolling route (wahoo line)**: an automatic run through the best hot spots and breaks on screen, from the nearest inlet (Mayport when it is in view, or your GPS position) to the nearest inlet at the end. Zoom in for a short run, zoom out for a longer one. Legs show distance and true bearing and are routed around land. Card controls: start, end, run length slider, S-turns (about 20° each side across the edge). Save or share it as a GPX route for a Garmin chartplotter. Fishing aid only, not for navigation.
- `node dev/route-check.mjs` checks the planner (stops, budget, S-turns, Mayport to Tampa stays in water).

Coming next: draw-a-box offline download and install steps (step 4).

## Install on your tablet or PC

Open https://samhawkins29.github.io/hotspot-fishing-map/ and use **Install on this device** in the Layers panel when it shows. If it doesn't show:

**Galaxy Tab (Chrome)**

1. Tap the **⋮** menu (top right).
2. Tap **Add to home screen**, then **Install**.
3. Open the app from its icon on the home screen.

Tip: open it once on Wi-Fi, open the Layers panel and let everything load before you head out.

**Windows PC (Chrome or Edge)**

1. Click the **install icon** at the right end of the address bar, then **Install**.
2. No icon? **Chrome:** **⋮** menu → **Cast, save, and share** → **Install page as app**. **Edge:** **…** menu → **Apps** → **Install this site as an app** (some versions: **More tools** → **Apps**).
3. Open **Hotspot Fishing Map** from the Start menu.

**Going offshore:** before you leave the dock, use **Save area for offline** in the Layers panel for the area you will fish. There is no signal offshore.

## Satellite data job

`.github/workflows/pages.yml` runs `tools/fetch_satellite.py` every 2 hours and on every push, then deploys the site with the fresh `data/sat/` files. Pages source must be set to **GitHub Actions**.

## Data

| File | Source |
|---|---|
| `data/contours.json`, `data/depth.bin` | Built by `tools/build_bathy.py` from SRTM15+ (NOAA CoastWatch ERDDAP `srtm15plus`). Will be rebuilt from the NCEI Coastal Relief Model when NCEI's server is back up. |
| `data/structures.json`, `data/hardbottom.json`, `data/reef_zones.json` | Florida structure database (FWC, FWRI, NOAA ENC, NOAA FKNMS, NPS, FL DEP) |
| `data/regulations.json` | Rules reminder text and links |

Chart tiles come live from NOAA and are cached as you view them.

## Rebuild the depth data

```
pip install numpy netCDF4 contourpy shapely
curl -o srtm.nc "https://coastwatch.pfeg.noaa.gov/erddap/griddap/srtm15plus.nc?z%5B(23.5):1:(31.5)%5D%5B(-88.5):1:(-78.5)%5D"
python tools/build_bathy.py srtm.nc
```

## Licenses

MapLibre GL JS (BSD-3-Clause, `vendor/maplibre/LICENSE.txt`). Noto Sans glyphs (SIL OFL 1.1, `vendor/fonts/OFL.txt`). Data are US government or Florida public records.
