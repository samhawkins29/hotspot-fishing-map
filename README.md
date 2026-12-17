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

Coming next: SST and chlorophyll with date picker (step 3), GPX waypoints and measure tool (step 3), hot spots, and draw-a-box offline download (step 4).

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
