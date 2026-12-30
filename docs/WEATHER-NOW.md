# Radar, lightning and storm warnings (Layers > Weather now)

Both layers are read by the tablet straight from the government's servers, not through our data job, which runs too
seldom for storms. Neither works without signal, and both say so.

## Rain radar and lightning (`js/radar.js`, off by default)

| | |
|---|---|
| Source | NOAA MRMS on Amazon S3, `noaa-mrms-pds.s3.amazonaws.com/CONUS/` (public, allows web pages: `Access-Control-Allow-Origin: *`) |
| Radar | `MergedReflectivityQCComposite_00.50`: the strongest echo at any height, 0.01° squares, a new file about every 2 min ([NOAA product guide](https://vlab.noaa.gov/web/wdtd/-/composite-reflectivity)) |
| Lightning | `NLDN_CG_030min_AvgDensity_00.00`: cloud-to-ground flashes in the last 30 min ([product guide](https://vlab.noaa.gov/web/wdtd/-/cloud-to-ground-lightning-densi-2)). Ground strikes only, no lightning inside clouds |
| Codes | radar -99 = no echo, -999 = radar can't see there; lightning -1 = none ([NOAA table](https://nssl.noaa.gov/projects/mrms/operational/tables.php)) |
| Words and colors | Light, moderate, heavy, hail limits, and no rain under 15 dBZ: [NWS JetStream](https://www.noaa.gov/jetstream/reflectivity) |
| Download | 1.5 MB (quiet August evening) to 3.7 MB (stormy December day) per picture, every 5 min while on and on screen. The replay loads three more |

`js/mrms.js` unzips the file, reads its GRIB2 header and its PNG row by row, and keeps only 23 to 32.5°N, 94 to 76.5°W, so
the tablet never holds the whole country. It refuses any layout it doesn't know. `dev/mrms-reference.py FILE` compares
it with a separate Python reader: every cell matched on three radar and three lightning files
(Aug 15, Dec 24 and Dec 29, 2026).

**No lightning anywhere.** NOAA then sends one value for the whole country and no picture (seen Dec 29, 2026). That reads as "None seen within 100 nm", not as a failure.

**Off Destin.** On Dec 29, 2026 every square from East Pass to the farthest rig on our map (Na Kika, 28.5°N 88.3°W) was in radar range. The Gulf south of about 26.5°N
and west of about 86°W was not. The loaded area reaches 94°W, past Louisiana.

**Old pictures.** The picture's own time is always on the map, top left under **Leaving from** (`js/map-chips.js`), where no card or weather line covers it. After 15 minutes it is marked OLD in red, after 60 it comes
off. Those two limits are our choice, not NOAA's. Play is hidden once the picture is old, so an old storm is never replayed as if it were now.
If the picture's time is more than 3 minutes ahead of the tablet's clock, the clock is wrong and the age can't be known: nothing is drawn and the map says so.

**Near the edge of the loaded area** a tap claims "none seen" only as far as the data reaches, and past it says there is no data.

**What it can miss.** Gray water is out of radar range; a gray frame marks the edge of what the app loads. Inside the range, the beam climbs with distance (about 11,600 ft
up at 98 miles in [this NWS example](https://www.noaa.gov/jetstream/radar-beams)), so it can pass over low showers far
offshore. NOAA's page doesn't say how many ground strikes are caught far offshore, so the app makes no claim.

Not used: `LightningProbabilityNext30minGrid`. NOAA's table calls it a percent, but the values in the file top out at
0.08 on a day with plenty of lightning, so what they mean isn't clear.

## Storm warnings (`js/warnings.js`, on by default)

- Source: `https://api.weather.gov/alerts/active?area=FL,AL,MS,LA,TX,AM,GM` (NWS; allows web pages), about 60 KB, every 5 min while on
  screen. The request is the same for everyone: your position is never in it.
- **Red:** special marine, severe thunderstorm, tornado and extreme wind warnings, in the exact outline NWS drew. Tsunami warnings count as red too, but they are for land zones, so they are named and not drawn.
- **Orange:** gale, storm, tropical storm, hurricane and heavy freezing spray warnings, which NWS gives by marine zone. Zone
  outlines come from `data/sat/forecast_latest.json`, so only the Florida zones in that file are drawn.
- **Later:** a warning that starts later is drawn too, with its start time on the map, in the row and in the banner.
- **No outline:** a warning we can't draw (Mobile Bay, Mississippi Sound, or when the zone file didn't load) is named under the row with its area. Texas, the Carolinas
  and Puerto Rico are left out of the row.
- **Tap card only:** small craft advisories, watches, tsunami, surf and storm surge notices, dense fog, marine and special weather statements. On Dec 24, 2026
  small craft advisories covered most of both coasts; coloring them in buried the map.
- What the words mean: [NWS marine definitions](https://www.weather.gov/marine/cwd) (gale 34 to 47 kt, storm 48 to 63 kt,
  special marine warning up to 2 hours).
- With GPS on, a banner shows when you are inside a red or an orange area (the worst one first), and when warnings haven't been checked for 15 minutes.
- The end time is the event's own (`ends`), not the bulletin's (`expires`), which is often later or earlier.
- **Past 60 nm** the zones are the National Hurricane Center's offshore ones. NWS alerts gave nothing for those when we looked (Dec 29, 2026), so a gale
  warning out there may not be colored in. The row and the tap card say so and point to the forecast text. Special marine warnings are drawn from their own outline.
- It never says "none" without a check in the last 15 minutes, and "No storm or wind warnings now, Louisiana to Florida" covers both colors. Texas is on the map but not in that line, nor in the radar picture (it ends at 94°W). After 15 minutes the last known warnings stay named.
- **Wrong clock on the tablet:** times go by the Weather Service's own `updated` time plus the time since the check, so a wrong clock can't hide a warning. Over 5 minutes off, the row says so.
- If warnings were never loaded, a tap says they could not be checked. The banner speaks up only with GPS on.

The Today card keeps its own alert list from the data job; that one works from the last saved copy offline.

## Checks

`node dev/radar-check.mjs` and `node dev/warnings-check.mjs` (made-up storms, old pictures, no signal, tablet and phone).
