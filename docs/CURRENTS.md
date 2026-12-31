# Currents and Sea surface height

West of 88.5 W (Mississippi to Texas) the same tools fill a second set of files: [WEST.md](WEST.md).

Two separate layers (`js/ocean.js`), both off until switched on: **Currents** in Layers > Most used, in view as soon as Layers opens
(Samuel, Dec 31, 2026: "it should be easy to find"), **Sea surface height** in Layers > More about the water. Display only: they do not change hot
spot scores (Samuel's earlier call on the Gulf Stream, Dec 19, kept here).

## Where the numbers come from

NOAA's **Global RTOFS** ocean model: 1/12 degree (about 5 nm), run once a day, forecast to 8 days, started from satellite
sea height, satellite water temperature and temperature/salinity profiles
([NCEP](https://polar.ncep.noaa.gov/global/about/?text)). Public copy: S3 bucket `noaa-nws-rtofs-pds`.

- `tools/rtofs.py` reads only the pieces of each file that cover Florida (about 4 MB instead of 140-270 MB).
- `tools/fetch_ocean.py` averages four snapshots a day (06, 12, 18, 24 UTC: about 1 AM to 7 PM Eastern) for today and
  the next two days. Averaging takes out most of the back-and-forth from tides and wind swirls.
- Blank on purpose: currents in under 40 ft, sea height in under 100 ft, arrows under 0.3 kt. These cut-offs are our own estimates.
  Off Destin the current is often that weak, so when a screen has no arrows the switch says why (`noArrows()`).
- Heights are inches above or below the model's level surface, not a difference from the long-term average, which is
  what most altimetry fishing charts show. HIGH / LOW = a peak or dip with a closed 4-inch line around at least 500 square nm.
- The files stay up to date for three days without signal; after that the panel and the tap card say "out of date".

Why the model and not satellite altimetry (`noaacwBLENDEDsshDaily`, `noaacwBLENDEDNRTcurrentsDaily`): altimetry is
0.25 degree, runs about 2 days behind and has no forecast, and that server was down when this was built (Dec 23, 2026).
The Gulf Stream layer still uses it, so its edge and these arrows can differ by a few miles. While Currents is on, the
Gulf Stream layer hides its arrows.

## How close is it?

**Currents, against shore radar** (HF radar, ERDDAP `ucsdHfrE6`, 6 km). One-day-ahead forecasts, `python3 dev/ocean-radar-check.py --day YYYY-MM-DD`:

| Day | Off Cape Canaveral: typical miss | Keys to Miami: typical miss | West Florida shelf: typical miss |
|---|---|---|---|
| Oct 20, 2026 | 0.38 kt (radar mean 0.42) | 0.75 kt (0.98) | 0.16 kt (0.33) |
| Nov 15, 2026 | 0.49 kt (0.52) | 0.64 kt (0.52) | 0.08 kt (0.23) |
| Dec 21, 2026 | 0.20 kt (1.31) | 0.97 kt (1.89) | 0.10 kt (0.21) |
| Dec 22, 2026 | 0.23 kt (1.24) | 0.93 kt (2.03) | 0.13 kt (0.18) |

- Off Cape Canaveral the pattern matched well on three of four days (r 0.96-0.99; 0.46 on Oct 20) and direction was within 4-15 degrees.
- From the Keys to Miami the average speed was close in December, but the model did not place the fast and slow water correctly. Use it as a rough guide there.
- On the west Florida shelf the current is weak and the model does not get its pattern right.
- **Not tested:** off Jacksonville and Mayport. There was no radar coverage there to compare with.

**Sea height, against NOAA satellite altimetry** (`nesdisSSH1day`, change between two dates, water over 600 ft): r 0.74
(Oct 25 to Dec 1), 0.71 (Nov 10 to Dec 1), 0.85 (Oct 10 to Nov 10). Typical difference 4 to 6.5 inches. The model takes in
satellite sea height, so this is not a fully independent test.

## Sources for the notes in the app

| What the note says | Source |
|---|---|
| Current shows which side of structure to fish; fish where high and low water meet; use height to back up a temperature or color edge; it works under clouds; less useful within 20-30 miles of shore | [Marlin Magazine](https://www.marlinmag.com/howto/how-to-use-satellite-based-technology-in-offshore-fishing) |
| Anchor up-current and drop back on the reef | [Florida Sportsman](https://www.floridasportsman.com/editorial/offshore-reef-anchoring/396506) |
| Edges of the Stream and its eddies gather weed, bait and gamefish | [Salt Water Sportsman](https://www.saltwatersportsman.com/howto/10-strategies-for-locating-and-scoring-offshore-gamefish) |
| Nautical charts mark strong currents to warn boats; the guide covers depths, tides and currents, not sea height | [NOAA nautical chart tutorial](https://oceanservice.noaa.gov/education/tutorial_nautical_charts/nautical_charts07_hydrography.html) |
| Current forecasts help ships travel safely | [NOAA Ocean Service](https://oceanservice.noaa.gov/facts/currentdata.html) |
| Higher water tends to be warmer | [NOAA Science On a Sphere](https://sos.noaa.gov/datasets/sea-surface-height-anomaly/) |
| The steepest slopes have the strongest current | [NASA](https://mynasadata.larc.nasa.gov/lesson-plans/graphing-sea-level-slopes-and-surface-currents) |
| Counterclockwise eddies bring up cold, food-rich water; clockwise ones hold warm water; both can be productive | [NOAA Fisheries](https://www.fisheries.noaa.gov/gallery/sampling-open-ocean-eddies-central-north-pacific-ocean) |
| Warm eddies sit higher than the water around them | [NASA Earth Observatory](https://science.nasa.gov/earth/earth-observatory/tracking-eddies-that-feed-the-sea/) |

Checks: `node dev/ocean-check.mjs`.
