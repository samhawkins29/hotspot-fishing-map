#!/bin/bash
# The Gulf west of Florida: the same satellite pictures, currents, buoys, tides and forecasts as Florida, into data/sat/w/ (docs/WEST.md).
# A run of its own with AREA=west, so Florida's data can't change or fail because of it. Started behind Florida's steps in pages.yml.
#   bash tools/west_sat.sh OUT SITE CACHE        such as data/sat/w https://.../ .sat_cache/w
# Every step may fail: the last one takes the product from the live site or the cache instead.
export AREA=west
out=$1 site=$2 cache=$3
mkdir -p "$out"
step() { local max=$1; shift; echo "== $*"; timeout "$max" python "$@" || echo "::warning::west: $1 failed or ran out of time"; }
step 660 tools/fetch_satellite.py --out "$out" --work /tmp/satwork-west --prev "${site%/}/data/sat/w/" --goes-hours 12 --budget-min 9
[ -f "$out/manifest.json" ] || { rm -rf "$out"; mkdir -p "$out"; }
step 300 tools/fetch_sargassum.py --out "$out"
step 300 tools/fetch_ocean.py --out "$out" --cache "$cache"
step 240 tools/fetch_wind.py --out "$out"
step 240 tools/fetch_tides.py --out "$out" --site "$site"
step 300 tools/fetch_forecast.py --out "$out" --cache "$cache" --site "$site"
step 120 tools/fetch_bottom_temp.py --out "$out"
step 300 tools/fetch_outlook.py --out "$out" --cache "$cache"
