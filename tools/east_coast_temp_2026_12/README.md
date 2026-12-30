# Winter water temperature for Space Coast and Southeast fish (December 2026)

64,616 trips between Volusia and Miami-Dade (NOAA dock interviews, November to April, 2005-2025) next to NOAA's satellite sea temperature for that day off that county. It adds 19 card lines for 16 fish. **It changes no score.**

- `water_temp.py`: the test. `water-temp.json`: its answer. `apply.py`: the card lines (`--check` says if a run would change anything).

**When a line went on a card.** Warm and cold days were compared inside the same month, county, kind of trip and water. The answer had to hold up when whole dock-days were redrawn 1,000 times, point the same way in 2005-2014 and 2015-2025,
and point the same way at the next temperature up or down. This is stricter than the [Panhandle test](../panhandle_temp_2026_12/README.md), because 80 fish-and-water pairs were tried and some would pass by luck.
The percentages on the cards are plain counts over all six months, so part of each gap is season. The same-month gaps are smaller (`splits` in the file).

**No difference found, and the card says so:** Southeast kings and sailfish, Space Coast redfish. **No difference, no line:** Southeast mahi and little tunny (they are caught in water farther out than the cell), and Space Coast sheepshead: fewer
come in on warm days, but inside one month the gap is too small to be sure.

**Passed, left off the card:** young lane and mutton snapper in the Space Coast lagoon (about 1% of trips), almaco jack (under 1%), Southeast mangrove snapper offshore (3% against 4%), and Space Coast Spanish mackerel, black drum and
blue runner and Southeast snook, which passed at one temperature only and with little behind it.

**Next to the score's own temperatures:** kings start at 68°F there, the same as here. Bluefish are best at 61-72°F there, also the same. Nothing was changed.

**Limits:** county and day, not the spot. Trips inside the inlets get the ocean's temperature, not the river's, and the lagoon can be much colder after a front. Off the Space Coast the water gets much warmer toward the Gulf
Stream (62°F to 78°F off Volusia on January 25, 2020), so ocean trips often fished warmer water than this. Surface only. Trips are counted as they came, not weighted. It can't say which spot is best.
