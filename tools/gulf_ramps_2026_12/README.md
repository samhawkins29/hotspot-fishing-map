# Boat ramps, marinas and passes for Alabama, Mississippi, Louisiana and Texas

In the app since 2026-12-30, except the beaches and parks to fish from shore ([docs/LEAVING.md](../../docs/LEAVING.md), "Alabama to Texas").

| File | What it is |
|---|---|
| `passes.json` | 27 passes: a point outside each mouth on water our depth map reads as deep enough, with NOAA Coast Pilot 5's own warning. `use: false` = not to be offered |
| `alabama.py`, `alabama.json` | 35 Alabama ramps from the state's list (Feb 2023): lanes, parking, dock, lights, fee |
| `register.py`, `shore.json`, `ramps_register.json` | NOAA's current register of public fishing sites (Alabama, Mississippi, Louisiana): places to fish from shore, and ramps with lanes, trailer spaces, fee, lights |
| `build_app.py` (`--check`) | Writes `data/gulf-launches.json`, what the app reads, from `launches.json` and `passes.json`. The passes themselves are typed in `js/inlets.js` (`GULF_INLETS`) |
| `build_piers.py` (`--check`), `pier_notes.json`, `texas_piers.json` | Writes `data/gulf-piers.json`. The notes say which piers a page calls open or closed, and which piers are still missing |
| `collect.py`, `launches.json` | 412 ramps and marinas in the four states, with the run by water to up to three passes |

## What to know

- **Mississippi and Louisiana ramps** come from NOAA's register, active sites only. NOAA's older lists (Louisiana visited 1999 to 2002, before Katrina) are not used for ramps: only about half of theirs are near an active site.
- The marinas do come from those older lists. Say so on the card, and call first.
- "Active" means NOAA's interviewers still work there. It is not proof that it is open today. A storm can close one overnight.
- Places marked `rough` have a position good to about half a mile only.
- **Texas piers** are not in the register. `texas_piers.json` is hand-kept: 10 piers with prices and hours from their own, visitor or state pages (Dec 29, 2026), 7 placed from the NOAA chart and 3 only near their address. More are named there without a position. The state's guide (txcoasts.com) and Mississippi's map (gis.dmr.ms.gov) did not load from here. No current page was found for Port Lavaca or Sylvan Beach. Only Bob Hall has a dated page saying it is open.
- Texas is the state's list, last edited July 2025. It gives a place and the water, not lanes or parking.
- NOAA's list has contact names and phone numbers. They are left out on purpose.
- Fresh water drops out by itself: a place is kept when a pass is within 40 nm by water.
- **Left out on purpose:** South Pass (NOAA: hard for strangers, a sunken jetty), Little Lagoon Pass (1.5 ft reported, bridges 7.5 ft up), Petit Bois Pass, San Luis Pass, Pass Cavallo, and Packery Channel, which the Coast Pilot doesn't describe.
- The map knows no bridge heights, locks or channel depths.
- **Pass warnings were read a second time** by someone who didn't write them (Dec 30, 2026). No number was wrong, but nine left out the worst danger and Horn Island Pass and Belle Pass had none. All now lead with it.
- Coast Pilot chapters 6 to 11, edition of Dec 27, 2026: `nauticalcharts.noaa.gov/publications/coast-pilot/files/cp5/CPB5_C07_WEB.pdf`.
