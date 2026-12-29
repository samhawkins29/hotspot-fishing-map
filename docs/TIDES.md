# Tides and solunar table

**Plan > Tides and solunar** (also from Weather and tides). High and low tides, a tide curve, solunar feeding times, sun and
moon for one day, and a table of the next two weeks. Works offline. The table and the solunar times change no score. The inshore score reads the same tide file by itself: a rising or falling tide moves it at most 15% ([SCORING.md](SCORING.md#inshore-dec-21)).

Code: `js/tidetable.js` (the sheet), `js/solunar.js` (sun, moon, solunar, tide and clock math, no DOM), `css/tides.css`.
Check: `node dev/tides-check.mjs` (`--shots DIR` saves screenshots).

## Tides

- **Data:** `data/sat/tides_latest.json`, NOAA CO-OPS high and low predictions for about 80 Florida stations, about 15 days ahead,
  built daily by `tools/fetch_tides.py`. The service worker keeps the last copy, so the table works with no signal until those days run out.
- **Place:** the station nearest your GPS spot (GPS on) or the map center, or one you pick (kept on the device in
  `hotspot.tides.place.v1`). Over 25 nm from a station the sheet says the tides are for the coast, not out there.
- **Heights** are feet above MLLW (average low tide), the same zero NOAA charts use, so chart depth + height = depth now.
- **Between the turns** the curve is a cosine from one NOAA turn to the next. It is close on most coasts and rough where the
  tide is lopsided. It is labeled "about".
- **Clock:** times are in the station's own time zone, whatever the tablet is set to. Central is west of the Apalachicola River,
  except the south end of Gulf County (Port St. Joe, Indian Pass). The rule is two lines in `floridaZone()`.
- The current in an inlet can keep running after high or low. The app has no current predictions yet (NOAA CO-OPS publishes them).

## Solunar times

John Alden Knight's rule of thumb (1926). There is no official table, and others differ by an hour or so. Ours:

| Period | Centered on | Length |
|---|---|---|
| Major | moon overhead, moon underfoot | 2 hours |
| Minor | moonrise, moonset | 1 hour |

Strength is **Strong** within 2 days of a new or full moon, **Weak** within 2 days of a quarter moon, otherwise **Medium**. The lengths and
the 2 days are our pick from common practice (an estimate, not science).

**Evidence, and why it stays out of the scores:**

- Quigley, Murcia and Kauwe 2023, *SN Applied Sciences* ([link](https://link.springer.com/article/10.1007/s42452-023-05379-8)): 7 solunar
  services against one angler's 361 trout trips in and around Utah. No daily rating predicted the catch. Fresh water, one angler.
- Lowry, Williams and Metti 2007, *Fisheries Research* 88 ([summary](https://ncseagrant.ncsu.edu/hooklinescience/does-the-moon-affect-offshore-tournament-catch-rates)):
  145 Australian gamefish tournaments. Moon **phase** mattered for 5 of 8 species, each differently: mahi, yellowfin and mako best at the
  first quarter (a "weak" solunar time), black marlin after the full moon. No trend for blue or striped marlin.
- Vinson and Angradi 2014, *PLoS ONE* ([link](https://pmc.ncbi.nlm.nih.gov/articles/PMC4037224)): 341,959 muskellunge catches, about 5% more
  around full and new moons. Fresh water, and the authors could not rule out that people fished more then.
- We found no test of solunar times on Florida saltwater fish. The sheet says "not proven" in plain view; keep it that way.

## Sun and moon math

Moon position is the short series from Montenbruck and Pfleger, worked out on the device. Against the astronomy-engine library
(`dev/samples/tides/sky-reference.json`: Mayport, Key West, Pensacola; December, March, July) every rise, set and moon pass is within a minute.
`js/moon.js` now uses the same position, so new and full moons are within about 5 minutes (the old average-month math could be off by over half a day),
and Weather and tides, Plan my trip, catch log and fish cards agree with this table.

## Not done

- Tidal **currents** at the inlets (when the water really goes slack).
- Tides further than about two weeks out. NOAA has them; the daily file would grow (`DAYS_AHEAD` in `tools/fetch_tides.py`).
