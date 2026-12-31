# Data sources

Every source is free and public. Endpoints were verified on 2026-12-17 and 2026-12-18; check them again before relying on them,
because NOAA moves and drops services without notice. Region covered: Florida plus about 80 nm, roughly 23.5–31.5 N, 88.5–78.5 W, and the Gulf
west of it to Texas (98.5 W) from the same NOAA sources ([WEST.md](WEST.md)).

## What the app uses

| Layer | Source | Endpoint | CORS | How it reaches the app |
|---|---|---|---|---|
| Nautical charts | NOAA Chart Display Service (WMS) | `gis.charttools.noaa.gov/arcgis/rest/services/MCS/NOAAChartDisplay/MapServer/exts/MaritimeChartService/WMSServer` | OK | Live from the browser, cached as viewed. Often slow; see "Chart pictures" in [OFFLINE.md](OFFLINE.md). The old `tileservice.charts.noaa.gov` is shut down. |
| Sharp chart (drawn by the app) | NOAA ENC Direct to GIS, all six chart scales | `gis.charttools.noaa.gov/arcgis/rest/services/encdirect/enc_*/MapServer` | Built in CI | Weekly, `chart.yml` to the `chart-data` release; [SHARP-CHART.md](SHARP-CHART.md) |
| Depths: grid, fine tiles, contours | NOAA BlueTopo (4-16 m, CC0), NCEI Coastal Relief Model 2023 where BlueTopo is empty or wrong, SRTM15+ over the Bahamas and the far southwest corner, all set to NOAA ENC chart soundings | BlueTopo `noaa-ocs-nationalbathymetry-pds.s3.amazonaws.com/BlueTopo/`; relief model `gis.ngdc.noaa.gov/arcgis/rest/services/DEM_mosaics/DEM_all/ImageServer` (`Name LIKE 'crm_vol%_2023'`); soundings from ENC Direct (general, coastal, approach); SRTM15+ `coastwatch.pfeg.noaa.gov/erddap/griddap/srtm15plus` | n/a | Prebuilt by `tools/fetch_bathy.py`, `tools/build_bathy.py`, `tools/apply_fine_depths.py`. See [DEPTHS.md](DEPTHS.md). |
| Shaded relief | NOAA BlueTopo surveys that ended in 2000 or later (CC0, some CC BY 4.0), NOAA NCEI multibeam mosaic (3 arc-seconds) | BlueTopo as above; mosaic `gis.ngdc.noaa.gov/arcgis/rest/services/multibeam_mosaic/ImageServer` | n/a | Prebuilt by `tools/fetch_relief.py` and `tools/build_relief.py`. See [RELIEF.md](RELIEF.md). |
| SST, latest | GOES-19 ABI-L2-SSTF (hourly, ~1 h lag) | `noaa-goes19.s3.amazonaws.com` | n/a | CI job |
| SST, blend (cloud-free) | NOAA CoastWatch `noaacwBLENDEDsstDNDaily` (~2 day lag); when that can't be reached, NASA JPL MUR SST `jplMURSST41` (1 km, ~1 day lag) | `coastwatch.noaa.gov/erddap/griddap`; MUR on `coastwatch.pfeg.noaa.gov/erddap/griddap` | **No CORS** | CI job. Every ERDDAP dataset is tried on `coastwatch.noaa.gov` first, then on `coastwatch.pfeg.noaa.gov`. |
| SST, latest: last gap-fill layer | The previous build's filled latest SST (live site `data/sat/sst_latest.bin` + `_age.bin`), cells up to 7 days old | `samhawkins29.github.io/hotspot-fishing-map/data/sat/` | n/a | CI job (`--prev`). Keeps the newest older clear readings, with their real age, when no NOAA gap-fill product is reachable. |
| SST, single pass | `noaacwLEOACSPOSSTL3SnrtCDaily` | same | No CORS | Dataset gone since S-NPP retired (2026-11); kept as a fallback in code |
| Chlorophyll | NOAA-21 VIIRS 750 m `noaacwN21VIIRSchlaNSWUSDaily`, else NOAA-20 4 km `noaacwN20VIIRSchlaDaily`; when ERDDAP has neither (or is a day behind), the same NOAA-20 chlorophyll (OCI) from NOAA STAR THREDDS over OPeNDAP; gaps from Sentinel-3A/B OLCI (`noaacwS3AOLCIchlaDaily`, `noaacwS3BOLCIchlaDaily`) | ERDDAP as above; THREDDS `coastwatch.noaa.gov/thredds/dodsC/CoastWatch/VIIRS/n20/chloci/DailyGlobal/WW00` (var `chl_oci`) | No CORS | CI job picks the freshest that answers. NASA Aqua MODIS (`erdMH1chla1day_R2022NRT` on pfeg) was tested Dec 21 2026 and had almost no Florida coverage, so it is not used. |
| Gulf Stream / Loop Current | NOAA CoastWatch near-real-time geostrophic currents from altimetry `noaacwBLENDEDNRTcurrentsDaily` (0.25°, ~2 day lag); when that can't be reached, NOAA AOML's own copy `miamicurrents` (0.2°); edge snapped to the latest SST. Off SE Florida (25.0-27.8 N), per row, slack or southward altimetry cells just west of the strongest northward cell are replaced by the westernmost good cell (1 coarse cell shoreward), and slower northward water (0.3 m/s+) over 100 ft+ counts as stream unless SST shows cooler shelf water (all estimates), because the coarse cells put the west wall ~10-15 nm too far out. When the band stops short of 30.5 N it is redrawn from the RTOFS model currents (`tools/gulf_stream_gap.py`), and the tap card says so | `coastwatch.noaa.gov/erddap/griddap`; `cwcgom.aoml.noaa.gov/erddap/griddap/miamicurrents` (pfeg redirects there) | No CORS | CI job (`tools/gulf_stream.py`). The Navy (NAVOCEANO) north wall text at `ocean.weather.gov/gulf_stream_latest.txt` was not used: it comes out only about 3 weekdays a week and was 12 days old when checked on 2026-12-19. |
| Bottom temperature | NOAA/NCEP Global RTOFS ocean model, 1/12 degree, 40 depths, one run a day (out about 14 UTC, forecasts 24 h ahead) | `noaa-nws-rtofs-pds.s3.amazonaws.com/rtofs.YYYYMMDD/rtofs_glo_3dz_*_US_east.nc` (270 MB each; the job reads about 4 MB of it) | n/a (server side) | CI job `tools/fetch_bottom_temp.py` → `data/sat/bottom_latest.json` (about 40 KB zipped). Keeps the last good file when NOAA fails. How good it is: docs/BOTTOM-TEMP.md. Not used: MOM6 (NOAA CEFI) monthly normals, about 6 F too cold here. |
| Structures | FWC artificial reefs, NOAA ENC wrecks/obstructions/seabed notes, FKNMS, NPS, FL DEP, FWC CREMP, county programs, SEAMAP-SA stations | e.g. FWC `gis.myfwc.com/mapping/rest/services/Open_Data/Artificial_Reef_Locations_in_Florida/MapServer/12` | OK | Prebuilt `data/structures.json`, `hardbottom.json`, `reef_zones.json`. West Florida Shelf live bottom (FWC-FWRI / NSU West Florida Shelf Benthic Habitats, pavement classes, `gis.myfwc.com/hosting/rest/services/Open_Data/West_Florida_Shelf_Benthic_Habitats/MapServer/13`) added by `tools/add_wfs_hardbottom.py` |
| Reef fish survey catches (in the reef fish score since 2026-12-23, `data/reef-survey.json`) | NOAA SEFIS trap catches 2010-2023 and the camera on each trap 2011-2023 (NCEI 0277676 v2.2; in the score since 2026-12-28), SERFS trap catches 2016-2022 (SCDNR, NOAA; checks only); Reef Visual Census and NCRMP diver counts 1994-2024 (NOAA, FWC, NPS; the score uses 2014 on, from NCEI accessions 0156445, 0169400, 0208321, 0253454, 0282183, 0306184); SEAMAP Gulf reef fish camera stations 1995-2017 (NOAA Gulf Data Atlas, `Occurrence_of_<Fish>_in_the_Gulf_of_Mexico_2019`); NMFS bottom longline 1995-2018 for checks and deep fish depths (Data Atlas, and NCEI 0147683, the copy NOAA gave the Deepwater Horizon damage case) | FWC `gis.myfwc.com/hosting/rest/services/SEAMAP/`; OBIS open data `obis-open-data.s3.amazonaws.com`; NOAA `services2.arcgis.com/C8EMgrsFcRFL6LrL` (`seamap.gsmfc.org` data pages are gone, Dec 2026) | n/a (offline) | Packed in `dev/reef-survey/`, used by `dev/reef-survey-check.mjs` |
| How often boats caught the fish they were after (since 2026-12-24, `data/angler-odds.json`), and what else they caught (`data/also-caught.json`) | NOAA Fisheries MRIP dockside angler interviews (public-use survey files), Florida, 2015 to 2025 | https://apps-st.fisheries.noaa.gov/st1/recreational/MRIP_Survey_Data/CSV/ ; docs/SCORING.md | n/a, built once: `tools/angler_odds_2026_12/build.py`, `tools/also_caught_2026_12/build.py` |
| Which fish boats go for and how many they keep (since 2026-12-29, `data/most-wanted.json`) | The same NOAA MRIP interviews | https://apps-st.fisheries.noaa.gov/st1/recreational/MRIP_Survey_Data/CSV/ ; docs/DAY-PLAN.md | n/a, built once: `tools/most_wanted_2026_12/build.py` |
| Winter water temperature for Southwest and Big Bend fish (since 2026-12-29) | NOAA OISST daily surface temperature (AWS) next to MRIP dock interviews 2005-2025, by county and day | Not in the browser: `tools/sw_bigbend_2026_12/water_temp.py`, run once. No positions, so it is the county's water, not the boat's |
| Winter water temperature for Panhandle fish (since 2026-12-29) | The same NOAA OISST temperature and MRIP interviews 2005-2025, by county and day, November to April | Not in the browser: `tools/panhandle_temp_2026_12/water_temp.py`, run once. Card lines only, no score. [README](../tools/panhandle_temp_2026_12/README.md) |
| Winter water temperature for Space Coast and Southeast fish (since 2026-12-30) | The same NOAA OISST temperature and MRIP interviews 2005-2025, by county and day, November to April | Not in the browser: `tools/east_coast_temp_2026_12/water_temp.py`, run once. Card lines only, no score. [README](../tools/east_coast_temp_2026_12/README.md) |
| Panhandle fish and deep rigs (since 2026-12-29) | MRIP interviews 2015-2025 for the Panhandle and Alabama, NOAA longlines 1992-2005 matched to NOAA's daily surface temperature (OISST v2.1, public Amazon bucket `noaa-cdr-sea-surface-temp-optimum-interpolation-pds`), platforms from NOAA ENC Direct (`enc_general/37`, `enc_coastal/43`), rig names from BSEE reports, Great Days Outdoors weekly reports for captain tips. `data.boem.gov` is blocked from the cloud. [README](../tools/panhandle_2026_12/README.md) |
| Destin fish facts (since 2026-12-29) | SEDAR papers and NOAA Panama City camera and trap reports, FWC net survey 1996-2023, FSU longline sets in De Soto Canyon (NCEI 0171494), NOAA shark nets (NCEI 0162100), NOAA bottom longline (NCEI 0147683), ICCAT tag totals, MRIP interviews for Okaloosa County 2005-2025, journal papers | tools/destin_science_2026_12/README.md | n/a, built once: `tools/destin_science_2026_12/` |
| Alabama to Texas fish research (since 2026-12-29) | MRIP interviews 2000-2025 (Louisiana to 2013, Texas none), NOAA bottom longline 1995-2013 (NCEI 0147683), SEAMAP trawls 1987-2010 (NCEI 0150631), NOAA Hypoxia Watch, World Ocean Atlas 2023, Texas Parks and Wildlife bay nets 1976-2008 (OBIS) | tools/gulf_universities_2026_12/README.md | n/a, built once |
| Offshore catch tests (since 2026-12-28) | ICCAT tag files, NOAA longlines, trawls and shark nets, University of Florida and DISL reef counts, MRIP interviews 1990-2025, SEDAR papers. Tests and depths only; ICCAT states no license, so no tag positions are kept | tools/catch_tests_2026_12/README.md | n/a, built once: `tools/catch_tests_2026_12/` |
| Swordfish depths, months and check (since 2026-12-23) | The same NOAA longline logbooks 1992-2005 (OBIS); NASA JPL MUR daily temperature from `coastwatch.pfeg.noaa.gov` (`jplMURSST41`) and the World Ocean Atlas 2023 (NCEI) for comparing only | docs/SWORDFISH.md | n/a, built once: `tools/swordfish_2026_12/` |
| Fish guide: catches by month | NOAA longline logbooks 1992-2005 and FWC Indian River Lagoon net hauls 1997-2017, both from OBIS (`obis-open-data.s3.amazonaws.com`); NOAA Coral Reef Watch monthly SST | docs/FISH-GUIDE.md | n/a, built once: `tools/catch_records_2026_12/` |
| Sailfish and marlin seasons and depths | NOAA SEFSC Pelagic Observer Program 1992-2005, from OBIS (dataset 7aee17f1); NOAA OISST daily temperature (AWS) and AVISO currents (CoastWatch) for the test | tools/billfish_2026_12/README.md | n/a, built once: `tools/billfish_2026_12/` |
| Food web | Published stomach studies, tagging papers and bait surveys, listed in `data/food-web.json` | docs/FOOD-WEB.md | n/a |
| Bait by month | NOAA angler interviews (MRIP) and FWC Fisheries-Independent Monitoring nets, both public | tools/bait_2026_12/README.md | n/a |
| Fish biology papers | Papers found with Consensus (Dec 25, 2026), mostly abstracts, each listed in `data/source-reviews.json` | tools/consensus_2026_12/README.md | n/a |
| Grouper guide | 373 grouper papers found with Consensus, NOAA MRIP dock interviews 2005-2025, FWC grouper and goliath pages, magazine articles, each linked on its line in `data/guides/grouper.json` | docs/GUIDES.md | n/a |
| Fish families guide | 47 papers found with Consensus and NOAA MRIP dock interviews 2015-2025, each linked on its line in `data/guides/fish-families.json` | docs/GUIDES.md | n/a |
| Inshore habitat | FWC-FWRI Seagrass, Oyster Beds, Mangroves, Salt Marsh, Tidal Flats, Inlets and Passes; NOAA ENC Direct depth areas, dredged areas, shoreline construction, bridges | `gis.myfwc.com/hosting/rest/services/Open_Data/...`; `gis.charttools.noaa.gov/.../encdirect/enc_harbour|enc_approach|enc_coastal` | n/a | Prebuilt `data/inshore/` tiles by `tools/build_inshore.py` (credit FWC-FWRI) |
| Fresh, mixed and salty water | NOAA estuarine salinity zones (NCEI 0127396) and NOAA ELMR fish tables (NCEI 0163992 Southeast, 0163993 Gulf), plus NOAA angler interviews (MRIP) | `www.ncei.noaa.gov/data/oceans/archive/arc0074/0127396/`, `.../arc0110/0163992/`, `.../arc0110/0163993/` | n/a | `tools/salinity_2026_12/build.py` → `data/salinity-zones.json` (34 KB). Applied once; the sources don't change |
| Bay and beach fish far offshore, and the wrong water line (`data/fish-best-water.json`) | NOAA angler interviews (MRIP, 2015-2025), NOAA bottom trawl surveys (DisMAP), NOAA U.S. State Submerged Lands (state waters line), GSMFC No. 83 | `services2.arcgis.com/C8EMgrsFcRFL6LrL/.../{GMEX,SEUS_FAL,SEUS_SPR,SEUS_SUM}_Sample_Locations_CURRENT`, `coast.noaa.gov/arcgis/rest/services/Hosted/USStateSubmergedLands` | n/a | `tools/fish_waters_2026_12/` → `data/fish-waters.json` (12 KB) |
| Federal closed areas | 50 CFR 622.183 (South Atlantic MPAs and spawning SMZs), 622.224 (Oculina Bank experimental closed area), 622.34 (Madison-Swanson, Steamboat Lumps, The Edges), read on eCFR 2026-12-20. Madison-Swanson and Steamboat Lumps: no summer trolling window since Aug 20, 2021 (86 FR 38418; NOAA Fisheries bulletin FB21-048, read 2026-12-21) | typed coordinates | n/a | Prebuilt `data/closed-areas.json`; outlines drawn and hot spots zeroed inside for the fish each area closes. |
| FWC seasonal closed areas | FWC pages for [Western Dry Rocks](https://myfwc.com/fishing/saltwater/recreational/wdr) (Apr 1-Jul 31, rule 68B-6.004, sunsets March 31, 2028 unless renewed) and [Biscayne National Park](https://myfwc.com/fishing/saltwater/recreational/bnp/) (bonefish area, Mar 1-May 31, rule 68B-7.008, 5-year sunset), read 2026-12-22. `until` is left empty on purpose: the area stays closed in the app until someone checks whether FWC renewed it | typed corner points | n/a | In `data/closed-areas.json`, rule `all_fish_seasonal` |
| Florida Keys sanctuary no-take zones | NOAA Office of National Marine Sanctuaries, `services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/FKNMS_Zone_Boundaries_With_Attributes_04282026/FeatureServer/1` (data edited 2026-04-28; zones in effect per floridakeys.noaa.gov/zones) | ArcGIS REST query `Fishing_Allowed='No' AND ZoneType_1 NOT LIKE 'Wildlife%'`, `outSR=4326`, `maxAllowableOffset=0.0004` (~50 m) | OK | Added once to `data/closed-areas.json` on 2026-12-21 as 35 `fknms_*` areas, rule `all_fish` (every fish, all year): SPAs, Western Sambo and Tortugas North/South ecological reserves, conservation, restoration and special use areas. Sand Key allows catch-and-release trolling but is shown closed. Wildlife Management Areas (bird and turtle islands, some seasonal) are left out. Reefs inside are dropped from structure scoring (`js/hotspot-worker.js`). Re-download if NOAA changes the zones. |
| Everglades and Keys waters nobody may enter | National Park Service, `services1.arcgis.com/fBc8EJBxQRMcHlei/.../EVER_MAR_marinemanagementzones/FeatureServer/0` (2015 plan), closures confirmed in the [Superintendent's Compendium 2026](https://www.nps.gov/ever/learn/management/compendium.htm); sanctuary wildlife areas marked No Access or Closed in the NOAA layer above | ArcGIS REST query, simplified to 10-20 m | OK | `tools/keys_2026_12/closed_areas.py` → 55 outlines in `data/closed-areas.json`, rules `no_entry` and `paddle_only` (Joe Bay, Snag Bay). Read 2026-12-29. Re-read the compendium each autumn. Anchoring ban from January 19, 2027: [NOAA FAQ](https://floridakeys.noaa.gov/regs/faqs.html) |
| Where the motor stays off, Florida Bay and the Keys | Same two layers as the rows above, plus the park's `EVER_MAR_marinemanagementcorridors` (marked channels). Rules: [Superintendent's Compendium 2026](https://www.nps.gov/ever/learn/management/compendium.htm), [boater rules](https://www.nps.gov/ever/planyourvisit/boatingrulesregs.htm), 15 CFR 922.162 and Appendix III. Built by `tools/keys_2026_12/motor_zones.py`; read again when the park's yearly compendium changes. |
| Navy and Coast Guard waters at Key West and Boca Chica | [33 CFR 334.610](https://www.ecfr.gov/current/title-33/section-334.610) and [165.764](https://www.ecfr.gov/current/title-33/section-165.764); NOAA chart outlines (`enc_harbour` layers 162, 197 and 237) | ArcGIS REST query, simplified to about 10 m | n/a | `tools/keys_2026_12/key_west_bases.py` → 6 outlines in `data/closed-areas.json` (ids `navy_`), rule `no_entry`. Read 2026-12-30. Run again once a year |
| Waters nobody may enter outside the Keys | FWC [State Manatee Protection Zones](https://gis.myfwc.com/hosting/rest/services/Open_Data/State_Manatee_Protection_Zones_in_Florida/MapServer/9) and [Critical Wildlife Areas](https://gis.myfwc.com/hosting/rest/services/Open_Data/Critical_Wildlife_Areas_in_Florida/MapServer/7); 33 CFR 334 and 165 on [eCFR](https://www.ecfr.gov/current/title-33) with NOAA chart outlines (`enc_harbour` layer 197, `enc_approach` layer 202) | ArcGIS REST query, simplified to about 10 m | n/a | `tools/no_entry_2026_12/closed_areas.py` → 85 outlines in `data/closed-areas.json`, rules `no_entry` and `no_motorboats`. Read 2026-12-30. Run again once a year, before November |
| Dry Tortugas Research Natural Area | NOAA Marine Protected Areas Inventory 2023, `services2.arcgis.com/C8EMgrsFcRFL6LrL/arcgis/rest/services/NOAA_MPA_Inventory_2023/FeatureServer/0` (FID 892, site FLNMS17, managed by NPS, No Take, 119.97 sq km; rule 36 CFR 7.27, NPS final rule Dec 20, 2006) | ArcGIS REST query `FID=892`, `outSR=4326`, simplified to ~50 m (Douglas-Peucker) | OK | Added once to `data/closed-areas.json` on 2026-12-21 as `drto_research_natural_area`, rule `all_fish`. The official outline has a hole (the 1 nm circle around Garden Key / Fort Jefferson, where fishing is allowed); it is stored as the area's `holes` (js/closed-areas.js leaves points inside a hole open; the map draws it as a hole). The older NPS/NCCOS layers checked (NPS services1 boundaries, NCCOS FKNMS dataviewer, charttools MPA inventory 2014) have only the whole park, not the RNA. |
| French Reef (not in the file) | Restoration Blueprint final rule, 90 FR (doc 2025-00496, Jan 17, 2025): the 17 SPAs listed do not include French Reef; floridakeys.noaa.gov/zones/spas lists 16 SPAs without it; NOAA's 2026 zone layer puts the reef inside the Key Largo Management Area (Fishing_Allowed = Yes). Older layers (NCCOS FKNMS dataviewer layer 52, NOAA MPA Inventory 2023) still show the pre-2025 French Reef SPA. | n/a | n/a | Left out on purpose. Turtle Rocks and Turtle Shoal are named as new SPAs in the final rule text but are not in NOAA's 2026 zone layer or the SPA page; not added (open question). |
| Turtle Rocks and Turtle Shoal SPAs (not in the file) | 2025 Restoration Blueprint final rule (doc 2025-00496) creates both as new SPAs (Turtle Rocks about 2.5 sq mi, sized to the John Pennekamp state park marine zone; Turtle Shoal about 1.4 sq mi of Hawk Channel patch reefs; FEIS vol. II, appendix B). Governor DeSantis rejected the rule in Florida state waters in March 2025, so it applies only in federal waters (Keys Weekly, Mar 12 2026; Key West Citizen). Both zones are missing from NOAA's April 2026 zone layer, which does carry the new federal-water zones, so they are treated as not in effect. Re-check when NOAA publishes a new zone layer or a state-waters rule. |  |  |  |
| Bay habitat, Alabama to Texas | NOAA ENC Direct, C-CAP 2021, Seagrasses and ESI; Geological Survey of Alabama; Louisiana CPRA and LDWF; Texas Parks and Wildlife ([years and gaps](GULF-BAYS.md)) | `coast.noaa.gov/arcgis/...`; `map.gsa.state.al.us/arcgis/...`; `cimsgeo3.coastal.louisiana.gov/arcgis/...`; `services1.arcgis.com/1mtXwieMId59thmg/...` | n/a | Prebuilt `data/west/inshore/` and Alabama's part of `data/inshore/` by `AREA=west tools/build_inshore.py` |
| Inshore survey catches | FWC-FWRI Fisheries-Independent Monitoring, inshore stratified random sampling, 1996-2023 (public domain, unrestricted) | `gis.myfwc.com/hosting/rest/services/Open_Data/Inshore_Saltwater_FIM_Stratified_Random_Sampling/MapServer/1` | n/a | Prebuilt `data/inshore-survey.json` by `tools/inshore_catch_2026_12/build.py` (credit FWC-FWRI) |
| Water outline (clips color layers to water) | NOAA ENC Direct land, depth, dredged, river, lake and canal areas, coverage areas (general, coastal, approach, harbour) | `gis.charttools.noaa.gov/arcgis/rest/services/encdirect/enc_{general,coastal,approach,harbour}` | n/a | Prebuilt `data/water/` (1° tiles ~50 m, Web Mercator rows, plus `coarse.png`) by `tools/build_water_mask.py`; download with `tools/inshore_fetch/enc_fetch.py` via `tools/water_fetch.sh`. Pre-cached by the service worker. |
| Roads and towns on land | FDOT Transportation Data and Analytics open data (`Interstates_TDA`, `US_Routes_TDA`, `State_Roads_TDA`, `Toll_Roads_TDA`, `2020_and_2021_Population_Estimates_by_City`); USGS GNIS Florida names (census-designated places and populated places) | `services1.arcgis.com/O1JpcwDW8sjYuddV/ArcGIS/rest/services/<name>/FeatureServer/0`; `prd-tnm.s3.amazonaws.com/StagedProducts/GeographicNames/DomesticNames/DomesticNames_FL_Text.zip` | n/a | Prebuilt `data/land.json` (~1.2 MB, ~180 KB gzipped) by `python3 -I tools/build_land.py`; re-run once or twice a year. Census TIGER (`www2.census.gov`, `tigerweb.geo.census.gov`), USGS `carto.nationalmap.gov` and OpenFreeMap were blocked from the build environment; FDOT is the state's own road record anyway. OpenStreetMap tiles were skipped to keep to government data. |
| State lines, and roads and towns from Georgia to Texas (since 2026-12-30) | USGS The National Map, public domain: roads with route numbers and state outlines (US Census Bureau TIGER/Line; outlines and cities 2025, 2020 count of people), the Mexican border (International Boundary and Water Commission), GNIS place names. Grade A | `prd-tnm.s3.amazonaws.com/StagedProducts/Tran/Shape/TRAN_<State>_State_Shape.zip`, `.../GovtUnit/Shape/GOVTUNIT_<State>_State_Shape.zip`, `.../GeographicNames/DomesticNames/DomesticNames_<ST>_Text.zip` | not needed (built once) | `data/land-near.json` (0.7 MB, 0.15 MB zipped, read at the start) and `data/west/land.json` (1.3 MB, 0.27 MB zipped, read once the map goes there) by `python3 tools/build_land_states.py RAW_DIR`; again once or twice a year. Lines stop at the coast: Census draws them on to 3 miles out, but only for counting people, so they are no guide to whose rules count on the water |
| Boat ramps (Plan > Best ramp) | FWC Florida Boat Ramp Inventory (public ramps, FWC inspections); washdown only from official park pages (`data/ramp-extras.json`); routing over the NOAA ENC water outline | `gis.myfwc.com/mapping/rest/services/Open_Data/FWC_Florida_Boat_Ramp_Inventory/MapServer/4` (the `hosting` copy needs a token) | OK | Prebuilt `data/ramps.json` + `data/ramps-sea.bin` by `python3 -I tools/build_ramps.py .` (needs scipy, scikit-image). No washdown field exists in any free statewide data; no ramp ratings source allows reuse. See `docs/RAMPS.md`. |
| Boat trouble (Tools > Boat trouble) | Engine and boat owner's manuals, Coast Guard Auxiliary and state agency sheets, boating groups and magazines; each linked and graded in `data/boat-help.json`. Our own words, no manual text or drawings copied | read by hand, see [BOAT-HELP](BOAT-HELP.md) | n/a | n/a |
| Marinas (Leaving from, since 2026-12-27, `data/launches.json`) | FWC marina inventory (`Marinas_Florida`), grade B: a state list, but FWC gives no guarantee and last checked most entries 2014-2018; routing over the NOAA ENC water outline, missing channels from Coast Pilot 4 | `gis.myfwc.com/hosting/rest/services/Open_Data/Marinas_Florida/MapServer/6` | not needed (built once) | `tools/build_launches.py` |
| Ramps, marinas and passes, Alabama to Texas (since 2026-12-30, `data/gulf-launches.json`) | Alabama: the state's boating access map, 2023, grade B. Mississippi and Louisiana ramps: NOAA's register of public fishing sites, 2026, grade B. Texas ramps: Texas Parks and Wildlife, 2025, grade B. Marinas: NOAA's older recreational facilities lists, grade C. Pass warnings: NOAA Coast Pilot 5, Dec 27, 2026, grade A | see `tools/gulf_ramps_2026_12/README.md` | not needed (built once) | `tools/gulf_ramps_2026_12/` |
| Drive to the ramp: gas, ice, stores, washes and roads (Plan my trip, since 2026-12-29, `data/road-stops.json`, `data/drive-net.*`) | Overture Maps places and roads, grade C: many lists merged, can be out of date. Licenses and rules: [ROAD-STOPS](ROAD-STOPS.md) | S3 `overturemaps-us-west-2` (no key) | n/a | Built by `tools/road_stops/`, twice-monthly look for a new map |
| Fishing piers (Plan > Fishing piers, since 2026-12-24, `data/piers.json`) | FWC Florida Fishing Pier Finder (640 public piers, jetties and bridges); status, prices and hours from city, county, state park and local pages; what anglers catch from NOAA MRIP interviews 2015-2025 | `services2.arcgis.com/z6TmTIyYXEYhuNM0/arcgis/rest/services/Fishing_Piers_Jetties_and_Bridges_Public/FeatureServer/0` | OK | Built by `tools/piers/build.py`, see [PIERS.md](PIERS.md) |
| Fishing piers, Alabama to Texas (since 2026-12-30, `data/gulf-piers.json`) | NOAA's register of public fishing sites, 2026, grade B; others from city, town, visitor or state pages, placed with NOAA's chart or Overture Maps (grade C, pier outlines from OpenStreetMap, ODbL); open or closed from the park, city, parish or local news page on each card (B or C). Catches in Alabama and Mississippi: NOAA MRIP interviews 2015-2025, grade A | see `tools/gulf_ramps_2026_12/README.md` | not needed (built once) | `tools/gulf_ramps_2026_12/build_piers.py`, [PIERS.md](PIERS.md) |
| Currents, sea surface height | NOAA Global RTOFS ocean model (1/12°, one run a day, 8-day forecast), read in small pieces | S3 `noaa-nws-rtofs-pds`: `rtofs_glo_3dz_fHHH_6hrly_hvr_US_east.nc` (u, v at the surface) and `rtofs_glo_2ds_fHHH_diag.nc` (ssh). See [CURRENTS.md](CURRENTS.md) |
| Weedlines (Sargassum) | USF Alternative Floating Algae Index (AFAI) 1-day, 0.015°, on NOAA AOML Atlantic OceanWatch ERDDAP (`noaa_aoml_atlantic_oceanwatch_AFAI_1D`; 3- and 7-day composites only as fallbacks) | `cwcgom.aoml.noaa.gov/erddap/griddap` | n/a (server side) | CI job `tools/fetch_sargassum.py`. Cloud gaps filled from up to 2 earlier days; if the newest day is still under 25% readable it walks back (up to 10 days) to the newest clear day, writes that day's image with `from_date`, and notes the cloudy newest day as `newest` so the app says "old image, too cloudy". The host is not on the Claude cloud session's network allowlist; check it through the Actions log. |
| Rain radar and lightning (live) | NOAA MRMS composite reflectivity and NLDN ground strike density | `noaa-mrms-pds.s3.amazonaws.com/CONUS/` | yes (`*`) | Read by the tablet, `js/mrms.js`. See [WEATHER-NOW.md](WEATHER-NOW.md) |
| Storm warnings on the map (live) | NWS active alerts | `api.weather.gov/alerts/active?area=FL,AL,MS,LA,TX,AM,GM` | yes (`*`) | Read by the tablet, `js/warnings.js`. See [WEATHER-NOW.md](WEATHER-NOW.md) |
| Wind and seas after day 5 (Plan > Weather and tides, "More days") | NOAA GFS-Wave model, Atlantic 0.16 degree grid, 3-hourly to 384 h, 4 runs a day | `noaa-gfs-bdp-pds.s3.amazonaws.com/gfs.YYYYMMDD/HH/wave/gridded/gfswave.tHHz.atlocn.0p16.fNNN.grib2` + `.idx` (byte ranges) | not needed (CI) | CI job `tools/fetch_outlook.py` → `data/sat/outlook_latest.json`; keeps the last good file. Computer model, not a forecaster's forecast. See `docs/ON-THE-WATER.md`. |
| Marine forecast and alerts (Plan > Weather and tides) | NOAA National Weather Service zone forecasts for every Florida coastal and offshore marine zone (AMZ/GMZ), the National Hurricane Center's offshore text past 60 nm (`/products/types/OFF`), zone outlines, active marine alerts | `api.weather.gov/zones/forecast/{zone}/forecast`, `/zones/coastal/{zone}`, `/zones?type=coastal&area=AM\|GM`, `/alerts/active?zone=...` | OK (but needs a User-Agent) | CI job `tools/fetch_forecast.py` → `data/sat/forecast_latest.json` on every data run; generic User-Agent; keeps the last good file when NWS fails. Parsed in the app by `js/forecast.js`. See `docs/ON-THE-WATER.md`. |
| Rules reminder | FWC, NOAA Fisheries, SAFMC, GMFMC, HMS links | — | — | `data/regulations.json` and `regulations_reminder` in `data/hotspot-rules.json` |
| Size, bag and season rules | FWC species pages (`myfwc.com/fishing/saltwater/recreational/<page>/`), NOAA South Atlantic and Gulf seasonal-closure tables, FWC executive orders, NOAA Fishery Bulletins; watched only: eCFR 50 CFR 622/635 change dates, Federal Register, NOAA HMS compliance guide | see `docs/FISH-RULES.md` | n/a (server side) | Daily job `.github/workflows/fish-rules.yml` → `data/fish-rules.json` |

## Buoy water temperature

`tools/fetch_wind.py` also keeps each NDBC station's newest water temperature (`WTMP`, stored as `wtmp_f` with
`t_wtmp`) in `data/sat/wind_latest.json`. The tap card shows the nearest fresh one (within 30 nm, under 6 h old) and
warns when the satellite map differs from it by 2 °F or more, but only in open water (40 ft+) or within 10 nm of the buoy, since bays run colder than the ocean in winter. In water under about 6 ft the card says satellite temps
can be well off (Florida Bay read 7-12 °F warm in the Dec 21 2026 check). Weedline "% of the water seen" counts open water 66 ft+ only (land and shallows used to count as cloud), so it reads higher than before for the same sky; the 25% cut-off is unchanged.

## Satellite data job (why there is no proxy)

**State fishing rules, Alabama to Texas** ([FISH-RULES](FISH-RULES.md#alabama-mississippi-louisiana-and-texas)): outdooralabama.com, dmr.ms.gov and tpwd.texas.gov, read once a day by the rules job with an honest name (their robots.txt allows it).
www.wlf.louisiana.gov answers 403 to it, so it is not fetched. Water lines: Gulf Council boundary layers (`portal.gulfcouncil.org`), 50 CFR 622.2 and Census state outlines (npm `us-atlas`).

CoastWatch ERDDAP at `coastwatch.noaa.gov` sends no CORS header (`coastwatch.pfeg` passes many datasets through to it), so the browser can't
read it directly. Instead of a proxy server:

1. `.github/workflows/pages.yml` asks for a run at :07, :22, :37 and :52 every hour and runs on every push to `main`. GitHub skips most scheduled runs (Dec 22, 2026: asked hourly, 4 ran in 22 hours, up to 8 hours apart), so asking more often raises the odds but guarantees nothing. `tools/needs_update.py` ends a scheduled run early unless NOAA has a newer satellite hour than the live site, the live data is over 100 minutes old, or the live `build.txt` is not the current commit. The data clock (below) is what keeps updates on time.
   The app asks the live site for a newer manifest when it opens, wakes up or gets signal back, then every 10 minutes (sooner after a miss). See `checkLive` in `js/satellite.js` and [OFFLINE.md](OFFLINE.md).
2. `tools/fetch_satellite.py --out data/sat` downloads the raw grids, fills cloud gaps from the newest older clear reading
   (earlier hours, then earlier days) with a per-pixel age, writes `manifest.json`.
3. The same script (using `tools/sst_breaks.py`) writes `data/sat/breaks_latest.json` (trolling breaks), and (using
   `tools/gulf_stream.py`) `data/sat/gulfstream_latest.json` (Gulf Stream band, edges and flow arrows).
   Each break line carries `age_h` (median reading age in hours along the line, from `sst_latest_age.bin`) and, where
   it came from the soft rule, `soft: true`. The soft rule (2 °F over a 9-cell, ~10 nm window, on the steepest stretch
   of the local gradient, at least 4 nm long) runs only where readings are more than 24 h old and the bottom is 100 ft
   or deeper, because the MUR blend that fills cloudy days smooths edges below the plain 3 °F / 5 nm rule. The manifest
   `breaks` item adds `soft_segments` and `median_age_h`. Files without `age_h` (built before Dec 21, 2026) draw as before.
   The app adds the hours since the manifest time to `age_h`, dashes and fades lines over 24 h old, and leaves ledge-break
   pieces over 36 h old out of the wahoo hot spot boost (`js/ledge.js` `ledgeBreaksForScoring`). Run it alone with
   `python3 -I tools/sst_breaks.py sst_latest.bin --age sst_latest_age.bin --manifest manifest.json --depth .`
   Then `tools/fetch_ocean.py` adds `currents_*.json` and `height_*.json` for today and the next two days ([CURRENTS.md](CURRENTS.md)). NOAA runs that model once a day, so other builds reuse the last build's files.
4. If a product fails, `tools/pull_previous_sat.py` restores it from the live site, or from the copy of the last build kept in the GitHub Actions cache (`.sat_cache`), so the app never loses a layer. The app labels old images "out of date" with their date.
5. `tools/data_files.py` lists a fingerprint of every data file in `data/files.json`, so devices download only what changed ([OFFLINE.md](OFFLINE.md), "Only what changed"). It must run after everything that writes to `_site/data`. The site is deployed to GitHub Pages. `data/sat/` is gitignored and only exists in the deployed site.
6. The app reads `manifest.json` on open and when it comes back online, colorizes grids in the browser and reprojects them
   to Web Mercator so they line up with the chart.

Pages source must be set to **GitHub Actions** in the repo settings.

## Structure database

Built outside the app (project files `structures/`, scripts included) and copied in as `data/structures.json`.
v2 (2026-12-18), 11,484 points since the exact survey spots below were added (artificial reef, wreck, obstruction, natural bottom) with `structure_type`, `depth_ft`,
confidence, material, history, and `regulated_areas` / `regulation_note` for points inside one of 103 official closed or
regulated areas. 20,096 hard bottom polygons. Survey station positions are rounded to ~1 km by the publisher.

**Exact reef survey spots (2026-12-23).** NOAA's own copy of the SEFIS trap positions (NCEI Accession 0277676, 2010-2022) is not
rounded. `tools/exact_reefs_2026_12/add_exact_reefs.py` matched it to the catches on FWC's server and added 884
`survey_reef_exact` points from the Georgia line to St. Lucie Inlet. 715 list what was caught (2016, 2017, 2019, 2021 and 2022 catches are published), 96 had no reef fish in a published set, and 73 have no published catch. They replaced 457 of the 486 rounded points.

**Destin places (2026-12-29).** `tools/destin_places_2026_12/` added 538 points: 16 Okaloosa County fish buoys (NOAA chart data, type `fish_buoy`, not scored: no catch data
found), the SS United States (Okaloosa County release, Nov 12, 2026) and 521 `survey_reef_camera` points, one per natural reef where a SEAMAP camera saw one of six reef fish (Gulf of Mexico Data Atlas,
`Occurrence_of_*` layers). Madison-Swanson is left out. FWC's reef list was compared with ours the same day: nothing missing off the Panhandle.

**Alabama, Mississippi, Louisiana and Texas (2026-12-29).** `data/gulf-places.json`: 6,528 places from the Alabama, Mississippi and Texas reef lists, NOAA's national reef list (Louisiana, last edited 2022),
the BOEM platform list of Dec 1, 2026, NOAA chart wrecks and SEAMAP reef cameras. Its own file, read when the map shows that water or on a search. **Not scored**: the hot spot math never gets it.
Method, traps and gaps: `tools/gulf_places_2026_12/README.md`.

**1963 fishing grounds (2026-12-23).** `data/old-grounds.json`: 187 grounds from Moe 1963, a Florida State Board of Conservation report (sedarweb.org, SEDAR28-RD05), typed by hand
in `tools/old_grounds_1963/`. Map layer only, not scored. **Reef fill:** `data/reef-fill.json`, points spread over the FWC reef and hard bottom map for scoring. Both: [ASSESSMENT-PAPERS.md](ASSESSMENT-PAPERS.md).

**Looked at, not used in the app (2026-12-23).** NOAA AIS boat tracks (`noaaocm.blob.core.windows.net/ais/csv2/`) show where
headboats stop; used only as a group to test scores, never to publish a captain's spots. The Jacksonville Offshore Sport Fishing Club reef list is
copyrighted, so it was only compared with FWC's list. Headboat logbooks are confidential by boat. Red snapper court rulings (*Slash Creek v. Raimondo* 2025,
*Southeastern Fisheries Association v. Lutnick* 2026) contain no catch locations.

## Captain and expert tips

`data/expert-tips.json` holds paraphrased tips from named captains and creators, each linked to a public source
(captains' sites and reports, magazine articles, podcast pages, video descriptions). Not used for scoring. YouTube pages
and captions are blocked from the build environment (captcha). Rules for credit, permission and back-checks:
[EXPERT-TIPS.md](EXPERT-TIPS.md).

**Live bait by port (2026-12-29).** About 90 pages opened: captains, shops, magazines, forums. Which ones, and what was left out: [README](../tools/port_bait_2026_12/README.md).

**Space Coast and Southeast, round two (2026-12-29).** About 40 pages: Coastal Angler Magazine, Treasure Coast and Daytona Beach newspaper columns, Florida Sportsman, Salt Water Sportsman, Sport Fishing, and
federal, state and university reports ([method](../tools/east_coast_2026_12/README.md)).

**Destin (2026-12-29).** 59 pages, mostly Great Days Outdoors, Florida Sportsman and captains' own reports. Which ones, and what was left out:
[2026-12-29-destin.md](expert-tips-research/2026-12-29-destin.md).

**Alabama to Texas (2026-12-29).** 53 pages: Great Days Outdoors, Louisiana Sportsman, Mississippi Sportsman, Texas Saltwater Fishing Magazine, Salt Water Sportsman, Sport Fishing, InTheBite. The list:
[2026-12-29-gulf-states.md](expert-tips-research/2026-12-29-gulf-states.md).

## Forum, club and store tips

`data/community-tips.json` holds paraphrased tips from fishing clubs (JOSFC newsletters, West Palm Beach Fishing Club),
tackle-store how-to pages (Strike-Zone Fishing, Kingfish Zone) and public forums whose robots.txt and terms allow it
(TigerDroppings). Every site checked is listed with what its robots.txt and terms say; The Hull Truth, CyberAngler,
CharlestonFishing, StripersOnline, TollBit-gated forums and Facebook groups are blocked and never read. Tips start at
zero trust and are graded by `tools/grade_tips.py` into `data/tip-grades.json`. Not used for scoring. Method:
[TIP-TRUST.md](TIP-TRUST.md).

## Off limits

- FishTrack, Garmin/ActiveCaptain servers, Navionics, any paid service or paid spot list: never scraped or copied.
- divespots.com: their terms forbid republishing; removed in v2, do not re-add.
- The owner's own ActiveCaptain waypoints are fine once exported to GPX and uploaded by the owner.

## Blocked or missing

- NCEI Coastal Relief Model THREDDS timed out in December; the same model is read from the `DEM_all` image service instead (Depths row above).
- AWOIS wreck names/history: service stopped, no working download found.
- NOAA angler survey (MRIP) interviews: open since 2026-12-24 at `apps-st.fisheries.noaa.gov/st1/recreational/MRIP_Survey_Data/CSV/` (public domain, no key). Built by `tools/angler_survey_2026_12/build.py`; used for text on the fish cards and, since 2026-12-24, to correct season values that feed the score ([FISH-GUIDE.md](FISH-GUIDE.md#seasons-from-the-angler-survey)). The query tool itself was not used.
- `geodata.myfwc.com` and `www.arcgis.com`: blocked from the build environment; use `gis.myfwc.com` services.
- CoastWatch drops datasets intermittently; the job tries alternates and keeps the last good copy.
- Dec 18-21 2026: `coastwatch.noaa.gov/erddap` was up but listed **no datasets** (every ID 404). The STAR THREDDS
  server on the same host kept serving NOAA-20 chlorophyll; AOML's ERDDAP kept the altimetry currents; MUR on pfeg
  covered SST. `fetch_satellite.py` now gives each "does this server have it?" check 2 tries of 25 s, stops retrying
  on 4xx, marks a server that times out or answers 502/503/504 as down for the rest of the run, opens THREDDS only when
  ERDDAP chlorophyll is missing or over 36 h old (90 s / 120 s limits per open / day), and stops starting new
  downloads and caps every wait at `--budget-min` (20 in the workflow; the step's hard stop is 30) so restore and deploy always run.
- Buoy water temperatures for back-checks: `coastwatch.pfeg.noaa.gov/erddap/tabledap/cwwcNDBCMet` (variable `WTMP`, °C);
  `www.ndbc.noaa.gov` is not reachable from the Claude cloud session.

## Trip prep tackle notes

`data/tackle.json` (Plan > Plan my trip) cites its sources per rig, setup and fish: FWC gear rules, shark, fish
handling and fishing basics pages; FWC-FWRI snook release and Boca Grande tarpon gear notes; UF/IFAS notes;
Florida Sportsman and In The Spread how-to articles (read 2026-12-20); project research files. Facts only, in our own
words. No FishTrack, Navionics or divespots content. Details: [TRIP-PREP.md](TRIP-PREP.md).

Rig drawings and rig specs in trip prep come from Samuel's own Rig Book app (github.com/samhawkins29/Rig-Book), copied
into `data/rigbook.json` by `tools/import_rigbook.py`. Its researched rigs carry their own source links (Florida
Sportsman, Sport Fishing, Salt Strong and captain articles), shown with each rig. The Rig Book's fish photos are not
copied. Its swivel and crimp-sleeve charts (each row cites a maker or Saltwater Sportsman page) are copied to
`data/rig-sizing.json` and used to match hardware to the line in trip prep rig sizes. The tap-a-part explanations in
`data/rig-parts.json` cite FWC's fishing basics, gear rules and shark pages, FWRI, Florida Sportsman and In The Spread.
The Rig Book's knot guides (`data/knots.json`: steps drawn as simple vector pieces, each knot with its own source links
to public knot guides) are copied to `data/rig-knots.json` for the "How to tie" fold-out.

## Credits

If a source is added or removed, update section 8 of `terms.html` and the Data table in `README.md`.

**Chlorophyll gap fill for scoring (Dec 21):** hot spot scoring also reads the older chlorophyll dailies listed in `manifest.products.chl.items` (up to 7 days before the newest; value `.bin` plus `_age.bin` hours) to fill cloud gaps in the newest image. A day whose files are missing (offline, not cached) is skipped; a day without `_age.bin` is skipped too. On Dec 21 2026 the newest image (Dec 18) had gaps over about 57% of the water; the older dailies filled them with readings from Dec 8–10.

## The data clock

`.github/workflows/data-clock.yml` starts site updates on time, because GitHub skips most scheduled runs (Dec 21-24, 2026: gaps of
5.5 to 7.8 hours) but not runs started by another run. Each round waits 20 minutes on the `data-clock` environment's wait timer, which uses no
machine, runs `tools/data_clock.py` (update the site if `needs_update.py` finds something new and no update is running), then starts the next
round. NOAA's hour should be live roughly 10 to 30 minutes after it is posted. The hourly schedule in the file only restarts the clock if it stops.

- **Set up once** (repository owner, a GitHub setting): Settings > Environments > New environment, name `data-clock`, tick **Wait timer**, 20
  minutes, **Save protection rules**. Then Actions > Data clock > Run workflow. Without the timer a round stops after one go, so it can't spin.
- **Stop it:** Actions > Data clock > "..." > Disable workflow, and cancel the waiting round.
- **Check:** `python3 dev/data-clock-check.py`. The real wait and restart can only be checked on GitHub.
- Sources: GitHub Docs on [wait timers](https://docs.github.com/en/actions/reference/workflows-and-actions/deployments-and-environments#wait-timer)
  (free for public repositories, waiting isn't billed) and on the
  [GITHUB_TOKEN](https://docs.github.com/en/actions/concepts/security/github_token) (it may start `workflow_dispatch` runs).
