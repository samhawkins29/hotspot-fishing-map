# Winter water temperature for Panhandle fish (December 2026)

What the Panhandle still lacked: no source gave a water temperature next to actual catches there. This puts 13,011 Panhandle trips (NOAA dock interviews, November to April, 2005-2025) next to
NOAA's satellite sea temperature for that day off that county. It adds 11 card lines. **It changes no score.**

- `water_temp.py`: the test. `water-temp.json`: its answer, with both halves (2005-2014, 2015-2025) and warm against cold days inside the same month.
- `apply.py`: the card lines. Every number in them is a row of `water-temp.json`. `--check` says if a run would change anything.

A line went on a card only when warm against cold days inside the same month pointed the same way in both halves. Vermilion snapper and triggerfish are there because they did **not** move with it.

**Left out:** cobia (inside one month, warm and cold days came out about the same: it is spring, not the temperature), pompano (62 trips had one, too few), ladyfish (about 1% of trips even when warm),
bluefish (0.1% to 3.9% of trips depending on the years).

**The score's own temperatures agree** for kings (starts at 68°F) and Spanish mackerel (64.4°F). False albacore start at 68°F in the score, yet anglers had one on 3% of trips at 64-70°F. That was **not** changed: boats run to
warmer water than the cell off their county, so this test can't say how cold the water was where the fish bit.

**Limits:** county and day, not the spot. A bay trip gets the Gulf's temperature, so the bay lines say "when the Gulf off the beach is". Surface only, not the bottom. Trips are counted as they came, not weighted to all of Florida's
fishing. Few boats were asked in January (840 trips). It can't say which spot is best.
