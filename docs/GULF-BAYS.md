# Bays from Alabama to Texas

Samuel (Dec 29, 2026, voice): "the same stuff we have for Jacksonville. Throughout the whole Florida and Gulf Coast", saltwater and brackish fish only. This page is the bay part:
grass, oysters, marsh edges, docks, bridges, channels and drop-offs, in the format of `data/inshore/`, so bay fish can be scored there later. Fishing aid only. Not for navigation.

## What it does in the app

- **Layers > Grass, oysters and marsh** (`js/baybottom.js`), off until wanted. Four colors: grass, oyster reef, marsh edge, drop-off. Works in Florida too. It asks for a closer look when more than 16 tiles are in view.
- **On the card of a tapped spot:** up to four things within half a mile and how far, nearest first, with how old the maps are. Always in the four states. In Florida only while the layer is on.
- **No scores.** Bay fish west of 87.65 W stay blank until the score is tested on real catches there. The card says so.
- West of 88.5 W the files (8.5 MB) are read only after somebody looks there, then saved for no signal.

## Files

| | |
|---|---|
| `data/west/inshore/` | 22 tiles west of 88.5 W, format in `tools/build_inshore.py`. `places` in `index.json` holds the wording on the card: which maps, what year, what to doubt |
| `data/inshore/` | Florida's tiles. Alabama's squares (87.5 to 88.5 W) were rebuilt from Alabama's own maps |
| `tools/gulf_bays_2026_12/` | `fetch.sh` downloads, `habitat.py` and `tiles.py` are used by `AREA=west python3 -I tools/build_inshore.py RAW .` (30 s) |

**A full rebuild of Florida (`python3 -I tools/build_inshore.py`) writes Alabama from Florida's sources again.** Run the west build after it.

## Where it comes from

Every source is a state or federal agency's own map: grade B on the [scale](SOURCE-RATINGS.md) (agency 35, read 20, Gulf 15, link 5 = 75). The grade does not count age, so age is on the card.

| What | Source | Mapped |
|---|---|---|
| Depths, channels, docks, jetties, bridges, land | NOAA ENC Direct (harbour, approach, coastal) | current charts |
| Marsh, ponds inside it | NOAA C-CAP regional land cover | 2021 |
| Grass, Alabama | Mobile Bay National Estuary Program and Dauphin Island Sea Lab, from the [Geological Survey of Alabama](https://map.gsa.state.al.us/arcgis/rest/services/CAGDV/Biological_Resources/MapServer) | 2019 |
| Grass, Mississippi, Louisiana, Texas | [NOAA Seagrasses](https://coast.noaa.gov/arcgis/rest/services/MarineCadastre/Seagrasses/MapServer): USM, USGS, state | 2007; 2005; 2004-2012 |
| Grass, Texas | Texas Parks and Wildlife merged surveys; Aransas Bay | 1987-2015; 2023 |
| Oysters, Alabama | Geological Survey of Alabama: 12 reefs, Portersville Bay, planted shell and limestone; NOAA ESI | 1995; 2001; 2007-2015; 1996 |
| Oysters, Mississippi | Mississippi Marine Resources commercial beds, in NOAA ESI | 2004 |
| Oysters, Louisiana | Louisiana Wildlife and Fisheries side-scan sonar, in NOAA ESI; reefs and cultch from [CPRA](https://cimsgeo3.coastal.louisiana.gov/arcgis/rest/services/Oyster/Oyster_Layers/MapServer) | 2013; no date given |
| Oysters, Texas | Texas Parks and Wildlife bay by bay; Sabine Lake and Galveston Bay in NOAA ESI | 2004-2023 |
| Passes | 31, names from NOAA charts, some positions set by hand on the chart (`passes.json`) | |

## How good it is (Dec 29, 2026)

- **Florida:** not one of its squares changed, compared one by one with the live files.
- **Grass against a second survey:** 99% of Alabama's 2015 grass is within 400 m of the 2019 map, and 89% the other way. Texas: 100% of NOAA's and 94% of the state's agree.
- **Alabama's oysters:** 62% of the 1996 reefs are within 400 m of the state's maps, 82% the other way. Both are drawn, so some may be gone.
- **Known places** (Cedar Point Reef, Hannas Reef, Horn Island, the Chandeleurs, Laguna Madre, Barataria Bay) are there. Baton Rouge, Toledo Bend, Lake Livingston and downtown Houston are empty.
- **Scores that move:** the Panhandle's scoring box starts at 87.65 W, inside Alabama, so about 4,100 squares from there to Perdido Bay were already scored and now see Alabama's grass and marsh.
  Average scores rise by up to 8 points and the top score by 2 at most; squares at 60 or more go from 131 to 237 for seatrout in October, 223 to 379 for red drum. Not tested on catches: Florida's nets stop at the line.

## Gaps

- **Mississippi's newer oyster map.** The state's server (gis.dmr.ms.gov) was down on Dec 29. Its 2004 beds are from before Hurricane Katrina.
- **Grass in Louisiana** is only mapped at the Chandeleur Islands. Louisiana's oysters only on state grounds: private leases are not reefs, so they are left out.
- **Marsh in Louisiana washes away.** A pond from 2021 can be open bay.
- No tidal flats, no private docks NOAA doesn't chart, no water clarity or salinity.

## Traps

- **"Eastern oyster" in Louisiana's ESI is leases,** not reefs. Only its side-scan layer is used.
- **Two charts side by side show a false drop-off** where their depth steps differ. Only neighbors on one chart count (`same_chart`).
- **Fresh water is left out:** rivers above the marsh, lakes, Baton Rouge. Wide lakes stay in one piece, or the rule cuts them in half. Alabama's grass at the top of Mobile Bay is mostly freshwater kinds.
- **A picture layer drawn for the screen needs `follows: true`** in `LAYERS`, or switching it on shows the last place it drew.

Check: `node dev/baybottom-check.mjs` (browser).
