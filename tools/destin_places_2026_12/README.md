# Destin places (Dec 29, 2026)

Puts 538 places off Destin into `data/structures.json`: 16 fish buoys, the SS United States and 521 reef camera spots.

```
python3 tools/destin_places_2026_12/build.py fl_regulated_areas.geojson   # fetches, writes places.json
python3 tools/destin_places_2026_12/apply.py            # puts them in (--check: is anything different, --undo: takes them out)
```

`fl_regulated_areas.geojson` is in the project files (`structures/`).

- **Fish buoys:** name and position from NOAA's chart data. Buoys break loose, and the chart entries for 1 to 8 are from January 2021. No score: we found no catch data for them.
- **SS United States:** position and depths from Okaloosa County's release of November 12, 2026.
- **Camera spots:** one per reef where a camera saw at least one of six reef fish. The survey gives no date or depth per camera and has records for six fish only. "Seen here" means seen once or more in 22 years, not that it is there today.
- **Left out:** 99 reefs in Madison-Swanson (closed), and reefs where none of the six fish was seen.

How the scores moved and how that was tested: [docs/FOOD-WEB.md](../../docs/FOOD-WEB.md), "Camera reefs as map points".
