#!/bin/bash
# Download the raw inshore habitat data used by tools/build_inshore.py.
# usage: tools/inshore_fetch/fetch_all.sh RAW_DIR      (then: python3 -I tools/build_inshore.py RAW_DIR .)
# Sources: FWC-FWRI open data (gis.myfwc.com/hosting) and NOAA ENC Direct (gis.charttools.noaa.gov).
set -euo pipefail
RAW=${1:?raw dir}; HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$RAW/fwc" "$RAW/enc"
F=https://gis.myfwc.com/hosting/rest/services/Open_Data
python3 -I "$HERE/fwc_fetch.py" "$F/Seagrass_Statewide/MapServer/15" "$RAW/fwc/seagrass.geojson" SEAGRASS,SOURCEDATE,METADATA
python3 -I "$HERE/fwc_fetch.py" "$F/Oyster_Beds_Statewide/MapServer/17" "$RAW/fwc/oyster.geojson" OYSTER,COMMENTS,SOURCEDATE,METADATA
python3 -I "$HERE/fwc_fetch.py" "$F/Mangroves/MapServer/19" "$RAW/fwc/mangroves.geojson" SOURCEDATE,METADATA
python3 -I "$HERE/fwc_fetch.py" "$F/Salt_Marshes/MapServer/20" "$RAW/fwc/salt_marsh.geojson" SOURCEDATE,METADATA
curl -s -m 120 "$F/Inlets_and_Passes_Florida/MapServer/1/query?where=1%3D1&outFields=NAME&outSR=4326&f=geojson&resultRecordCount=2000" -o "$RAW/fwc/inlets.geojson"
while read -r svc layer name simp; do
  [ -n "$svc" ] && python3 -I "$HERE/enc_fetch.py" "$svc" "$layer" "$RAW/enc/$name.geojson" "$simp"
done < "$HERE/enc_jobs.txt"
