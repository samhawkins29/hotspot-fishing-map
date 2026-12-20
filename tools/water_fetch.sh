#!/bin/bash
# Download the NOAA ENC Direct polygons used by tools/build_water_mask.py.
# usage: tools/water_fetch.sh RAW_DIR      (then: python3 -I tools/build_water_mask.py RAW_DIR .)
set -euo pipefail
RAW=${1:?raw dir}; HERE=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$RAW"
while read -r svc layer name; do
  [ -n "$svc" ] && python3 -I "$HERE/inshore_fetch/enc_fetch.py" "$svc" "$layer" "$RAW/$name.geojson" 1
done <<'JOBS'
enc_general 112 general_cov
enc_general 117 general_depare
enc_general 121 general_lndare
enc_general 123 general_river
enc_general 120 general_lake
enc_general 91 general_canal
enc_coastal 158 coastal_cov
enc_coastal 166 coastal_depare
enc_coastal 167 coastal_drgare
enc_coastal 171 coastal_lndare
enc_coastal 174 coastal_river
enc_coastal 170 coastal_lake
enc_coastal 129 coastal_canal
enc_approach 224 approach_cov
enc_approach 232 approach_depare
enc_approach 233 approach_drgare
enc_approach 238 approach_lndare
enc_approach 241 approach_river
enc_approach 237 approach_lake
enc_approach 175 approach_canal
enc_harbour 219 harbour_cov
enc_harbour 227 harbour_depare
enc_harbour 228 harbour_drgare
enc_harbour 233 harbour_lndare
enc_harbour 236 harbour_river
enc_harbour 232 harbour_lake
enc_harbour 170 harbour_canal
JOBS
