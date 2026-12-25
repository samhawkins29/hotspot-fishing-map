# Catch log ("Fish on!")

Log a fish in one tap, with the conditions at that moment, so we can check later whether the hot spots put fish where
fish actually get caught. Asked for by Samuel (voice, 2026-12-20).

Code: `js/catchlog.js` (sheet, storage, exports), wiring in `js/app.js` (`catchContext`, `initCatchLogUI`),
styles in `css/catchlog.css`, `hotspots.scoreAt()` in `js/hotspots.js`, `conditionsFor()` in `js/conditions.js`.
Merge and check tool: `tools/merge_catches.py`. Checks: `node dev/catchlog-check.mjs`.

## On the boat

- **Tools > Fish on! Log a catch** logs at your GPS spot. If GPS is off it asks for one fix; if there's no fix you can
  log at the middle of the map instead.
- **Log catch** on a tap card logs at the spot you tapped. If you tapped a reef, wreck or your own waypoint, its
  name is saved as the mark.
- The sheet shows up to 9 big fish buttons: the fish you've logged lately, then the fish picked on the map, then the fish
  in season at that spot. "Other fish" takes any name (a fish the app doesn't know is saved as `other:<name>`).
- One tap on a fish saves it right away. Kept or released, how many, length and notes are optional and save as you
  change them. "Undo (not a catch)" removes a mis-tap; a removed catch can be brought back from the toast.
- Catches are yellow dots on the map. Tap one to see it, or edit it from the tap card or **My catches**.
- Everything is stored on the device (IndexedDB `hotspot-catches`) and works with no signal.

## What gets saved (record format `hotspot-catch/1`)

Keep this stable: the shared log merges files by `id`, and old files must keep working. Add fields; don't rename them.

| Field | Meaning |
|---|---|
| `id` | Random id for the catch (UUID) |
| `angler`, `device` | Name typed in My catches (filled in at export for catches logged before it was typed); random 8-character id per device |
| `time_utc`, `time_local`, `tz_offset_min` | When it was logged |
| `lat`, `lon`, `lat_dm`, `lon_dm` | Position, decimal degrees (6 places) and degrees decimal minutes |
| `position_source`, `mark_name`, `gps_accuracy_m` | `gps`, `mark` (a named reef, wreck or waypoint) or `map`; mark name; GPS accuracy |
| `species_id`, `species_name` | Id from `data/hotspot-rules.json`, or `other:<name>` |
| `count`, `kept`, `length_in`, `notes` | Optional details (`kept`: true, false or null) |
| `conditions.depth_ft`, `depth_source` | NOAA depth surveys (~200 yd grid), the half-mile grid in deep water, or chart depth at low tide in bays and rivers. An estimate, not your sounder |
| `conditions.sst_f`, `sst_source`, `sst_age_h`, `chl_mg_m3` | Satellite water temp and chlorophyll at the spot (from the hot spot inputs when the SST layer is off) |
| `conditions.moon_phase`, `moon_lit_pct` | Worked out on the device |
| `conditions.tide_stage`, `tide`, `wind` | Nearest NOAA tide station within 25 nm and buoy within 60 nm, from the site's tide and buoy files |
| `structure` | Nearest mapped reef, wreck or hard bottom point within 1 nm: `name`, `type`, `dist_nm` |
| `hotspot` | `score` (0-100) the hot spot engine gives *that fish* at that spot this month, whether or not it was picked on the map; `region`, `month`, `fish_on_map` (fish picked at the time), `struct_match` |
| `updated_utc` | Last edit; the newest edit wins when files are merged |
| `deleted` | Present and true on a removed catch (kept so the shared log drops it too) |

Conditions fill in a second or two after the tap. If the app is offline with no cached data files, the catch still
saves with what is known (position, time, moon).

## Getting catches into our shared log (Samuel and Ben)

Decided 2026-12-20: a **shared Google Drive folder**, private to Samuel and Ben, free, no backend.

1. In the app: **Me > My catches** (or My catches in the Fish on! sheet), type your name once, tap **Send to our catch log**.
2. In the Android share list pick **Drive**, then the shared catch log folder. (On a computer the button saves the file
   to Downloads; drag it into the Drive folder.)
3. Each file holds every catch on that device, so sending again later is safe: the merge keeps one copy of each.
4. To check the hot spots, ask Claude to read the folder (Google Drive connector) or download it, then run:

```
python3 -I tools/merge_catches.py <folder with the files> --out <output folder>
```

It writes `catches.json`, `catches.csv` (one row per catch, same columns as the app's CSV) and `report.md`: for each
fish, the number of catches, the median hot spot score at those spots, and the share of catches in cells scoring 40+
(on the map), 60+ (good) and 75+ (very good), plus a list of catches where the map scored under 40.

Do **not** commit catch files to this repo: it is public, and the files hold exact spots and times.

How to read the report: a handful of catches proves little. Treat a pattern (the same fish caught again and again where
the map scores low) as a lead for a back-check, as in [SCORING.md](SCORING.md), not as a reason to change a rule on its own.
Catches also only happen where someone fished, so high-scoring water with no catches may just be water nobody tried.

## Open item: catches from other users (before a public launch)

Not built. Today the log only leaves a device when its owner sends a file. Collecting catches from the public would
need decisions on:

- **Consent.** Opt-in only, off by default, with a plain explanation before the first send, and a way to stop.
- **Spot privacy.** Anglers guard their spots. Options: round positions (for example to 1 nm), delay uploads (days or
  weeks), never show other people's catches as points, use them only for scoring checks.
- **Personal data.** A position plus a time can identify a person and their boat. Decide what is kept (no names, a
  random device id only?), for how long, and how someone deletes their data. Update the privacy section of `terms.html`.
- **Where it lives and who pays.** GitHub Pages has no backend. Options: a free form or sheet endpoint, a small
  serverless function, or a free-tier database. Each needs an owner, abuse protection and a privacy policy that matches.
- **Data quality.** Wrong species, fake entries, duplicates and the "people fish where the map says" bias all need
  handling before the data can tune scores.
- **Rules.** Never encourage logging or keeping protected fish (goliath, closed seasons); the existing "check FWC" line stays.
- **Who decides.** Samuel and Ben, before any public launch.
