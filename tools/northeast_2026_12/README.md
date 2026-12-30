# Northeast Florida's own gaps, Dec 29, 2026

Samuel (voice, Dec 29) wants the same information in every area, looked for both ways. Jacksonville was the model, but it had gaps of its own.

| File | What it does |
|---|---|
| `months.json` | 19 season values: old, new, boats that caught one that month (2005-2025), and how the month compares with the fish's best three |
| `changes.py` | Puts in the values, seven captain tips and the card lines. Safe to run again. `--check`, `--undo` |
| `water-temp.json` | How warm the ocean off each county was when anglers caught each fish, December to February. Made with `tools/sw_bigbend_2026_12/water_temp.py`, its `CELLS` set to Nassau (30.625, -81.125), Duval (30.375, -81.125), St. Johns (29.875, -81.125) and Flagler (29.375, -80.875) |

## How a month was set

- NOAA dock interviews, Fernandina to Flagler, 2005 to 2025: 33,074 boats and shore trips. Like trips compared with like trips, no smoothing between months
  (`tools/area_match_2026_12/like_with_like.py`). A month had to hold in 2005-2014 and again in 2015-2025.
- 0.2 + 0.8 x (that month against the fish's best three), times the fish's best value. Never under 0.4, the lowest that shows.
- **Weakfish were upside down.** The app had April to October. Interviews: 1.7% of bay trips December to March (131 catches), 0.5% the rest of the year (92). Just off
  the beach 4.3% (13) against 1.5% (25). May to October goes down to 0.4, so it still shows.
  December to March all get the fish's best value, 0.6, so the map doesn't say "Slow month" in its best stretch. The old card line "Offshore and south for the cold months" was
  a general FWC one and was taken off here.

## Limits

- Interviews have no positions. They say the fish is caught here that month, not on which spot.
- Weakfish and sand seatrout cross-breed around the St. Johns, so some fish named weakfish are a mix.
- Barracuda in May rests on 27 catches, all but one more than 3 miles out. Pigfish in winter on 49, mangrove snapper in December on 54.
- Crevalle jack in November was looked at and left hidden: it did not hold in both halves.
- Capt. Ottlein's snook advice is from 2007. The croaker line is one captain's. Capt. Bump says grouper, not which kind.
- Water temperature lines: only bluefish, mangrove snapper and croaker, where December to February on its own and both halves of 2005 to 2025 agree. The temperature is the
  ocean's, off the county, on that day, not the river's. Mangrove snapper at 68F or more rests on 20 catches on 10 dock days, croaker on 84. Weakfish and trout showed no steady pattern.
- Gulf whiting's top spots by Mayport are marsh creeks and river edges as well as the beach. Interviews don't rule that out (most catches here were in bays and rivers), but it is a surf fish. The
  same spots came up in summer before this change, so it was left alone.
- Pigfish in December scores under 40 near Mayport, so nothing shows there yet.
