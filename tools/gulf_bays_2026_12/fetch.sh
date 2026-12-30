#!/bin/bash
# Download everything tools/build_inshore.py needs for Alabama to Texas (docs/GULF-BAYS.md). About 15 minutes, 700 MB.
# usage: tools/gulf_bays_2026_12/fetch.sh RAW_DIR      then: AREA=west python3 -I tools/build_inshore.py RAW_DIR .
set -euo pipefail
RAW=${1:?raw dir}; HERE=$(cd "$(dirname "$0")" && pwd); IN=$HERE/../inshore_fetch
mkdir -p "$RAW"/{enc,ccap,noaa,tx,esi,st}
layer() { python3 -I "$IN/fwc_fetch.py" "$1" "$RAW/$2.geojson" '*'; }
# NOAA charts
grep . "$IN/enc_jobs.txt" | xargs -P 4 -L 1 sh -c 'python3 -I "$0/enc_fetch.py" "$2" "$3" "$1/enc/$4.geojson" "$5"' "$HERE" "$RAW"
# marsh and its ponds; seagrass
python3 -I "$HERE/ccap_fetch.py" "$RAW" & python3 -I "$HERE/seagrass_fetch.py" "$RAW" & wait
# Texas Parks and Wildlife
T=https://services1.arcgis.com/1mtXwieMId59thmg/arcgis/rest/services
for n in Seagrass_Merged_Layer__TPWD_2021 TPWD_AransasBay_Habitat_Seagrass_2023 TPWD_AransasBay_Habitat_Oyster_2023 2007_NCRD_oysters Copano_OysterOnlyshp \
  Espiritu_Santo_Oyster2017_TPWD GLO_Oysters_East_Matagorda_2007_BioWest GalvestonBay_TPWDOysterHabitat_2008_2016 OysterHabitat_LavacaTP_Merge Texas_Oyster_Restorations_Final \
  WestGalvestonBay_OysterHabitatMap_TPWD2016_shp tx_ab04_oysters tx_cb04_oysters tx_ccb04_oysters tx_esb07_oysters tx_llm04_middle_oysters tx_llm04_north_oysters \
  tx_llm04_south_oysters tx_rb04_oysters tx_sab07_oysters tx_ulm04_oysters; do
  id=$(curl -s "$T/$n/FeatureServer?f=json" | python3 -I -c 'import json,sys; print(json.load(sys.stdin)["layers"][0]["id"])')
  layer "$T/$n/FeatureServer/$id" "tx/$n"
done
# Alabama (Geological Survey of Alabama) and Louisiana (CPRA)
A=https://map.gsa.state.al.us/arcgis/rest/services/CAGDV/Biological_Resources/MapServer
layer $A/37 st/al_sav19; layer $A/7 st/al_oy95; layer $A/13 st/al_oy01; layer $A/12 st/al_plant; layer $A/14 st/al_plant2
L=https://cimsgeo3.coastal.louisiana.gov/arcgis/rest/services/Oyster/Oyster_Layers/MapServer
layer $L/4 st/la_ldwf; layer $L/5 st/la_tnc
# NOAA ESI geodatabases: oysters only
for z in Alabama_2007_GDB Miss_2010_GDB Louisiana_2014_GDB TX_UpperCoast_2013_GDB; do
  curl -sfL -o "$RAW/esi/$z.zip" "https://response.restoration.noaa.gov/sites/default/files/esimaps/gisdata/$z.zip"
  mkdir -p "$RAW/esi/$z"; unzip -qo "$RAW/esi/$z.zip" -d "$RAW/esi/$z"
done
python3 -I "$HERE/esi_oysters.py" "$RAW"
