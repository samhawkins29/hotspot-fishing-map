# Long trips (Tools > Long trip)

Fuel to plan for, gear, weather, permits and entry papers for the Dry Tortugas, the Bahamas (Bimini, West End) and other long
runs. Code: `js/longtrip.js` (page and card), `js/longtrip-engine.js` (fuel). Words, sources and boat tests: `data/long-trip.json`.
Check: `node dev/longtrip-check.mjs`.

## The fuel figure

The page gives the **full-tank range** to plan on. It adds up:

| Piece | Number | Where from |
|---|---|---|
| There and back | Straight line from the inlet, or the distance you type | |
| Coming home slowly, off plane, all the way | 2.1 times the fuel a mile, at 8 knots | Yamaha test sheets for 10 boats, 25 to 37 ft: worst mileage below 20 mph against best on plane. 1.17 to 2.05 times, average 1.56. We use the worst, rounded up |
| Current | 2.5 knots. Slows you when it is against or across you, never counted as help | Coast Pilot 4, chapter 3, paragraph 134: the average to allow for crossing at Jupiter or Fowey Rocks |
| Reserve | A third of the tank | US Coast Guard Auxiliary rule, as published by the Pennsylvania Fish and Boat Commission |

The current runs north off east Florida and east below the Keys. None is added on the Gulf side.

This is large on purpose: Samuel asked for "a large conservative number". Miami to Bimini is 45 nm and needs 218 nm of range; Palm Beach to
West End is 56 and needs 272; Key West to the Tortugas is 59 and needs 285.

**Not in it:**
- Head seas. One fishing site gives 20 to 35% more fuel, with no source for it, so it isn't used. Running home at twice the fuel stands in for it.
- A heavy load. The Yamaha tests were run light, with 2 people on most boats.
- A measured current for Key West to the Tortugas. Coast Pilot 5 only gives local figures there.

## One range check

The third in reserve and the "does it fit" answer belong to the day plan's boat setting (`js/boat.js`, built in its own pull request). This
page adds miles and never touches the range: `longTripExtra({ dayNm, farthestNm, points, cruiseKn })` returns `{ kind, addNm, why }`, or null on a
normal day. To join them, pass `getBoat` and `checkRange` to `initLongTrip()` in `js/app.js`. Until then the page only says what range is needed.
The day plan fires a `dayplan` event with an empty element, and the card fills it on a long day.

A day counts as long 70 nm out (our choice, a bit past the 63 miles Coast Pilot 5 gives from Key West to the Tortugas), or when a stop is in the Bahamas or
within 15 nm of Garden Key.

## Rules for the words

- Every line has a source graded C or better, or `"own": true` for our own plain advice and gaps. `python3 -I tools/grade_long_trip.py` fills in the grades.
- Sources disagree on guns in the Bahamas and on rescue phone numbers. The page says so and gives no number for the rescue services.
- No fish limits: Bahamas limits are linked, not typed.
- No Bahamas fishing spots, routes or stops.

**Read again** before each spring season and whenever someone reports a change, then set `checked`: Bahamas fees (new on April 1, 2026), Dry Tortugas rules
(the park reissues them each year), Coast Pilot (each edition has its date on the page), US Customs reporting.

Read on Dec 24, 2026 through a page reader, some from copies saved up to a few weeks before. Two US Customs pages, one on Florida reporting, did not open.

## Gaps

- Fuel in the Bahamas: one marina page only, so the plan never counts on it.
- No official list of spare parts was found. The three on the page come from one captain article.
- Boats under 25 ft and diesel boats are not in the tests.
- National Weather Service forecasts stop at Bahamian waters, and the app has no other forecast for that side.
