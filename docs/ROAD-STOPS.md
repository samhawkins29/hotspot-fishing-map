# The drive: gas, ice, stores and washdown (Plan my trip, step 2)

Two folds in My day. **Drive to the ramp** sits above your hours: when to leave home, the last gas, the last ice, a store search. **Wash down and drive home** sits under the miles.
Both need a ramp or marina picked under Leaving from. A town under "Driving in from" is typed once and kept; without one you get what is near the ramp.

Files: `js/drive.js` (screens), `js/drive-engine.js` (sums), `data/road-stops.json` (stops, facts, towns), `data/drive-net.json` + `.bin` (roads), `tools/road_stops/` (build).
Check: `node dev/drive-check.mjs` (`--data` skips the app, `--shots DIR` saves pictures, `--only upright` runs one size).

## What gets in the list

A place is in for what it is, never on a guess. The rules are in `tools/road_stops/stops.py`.

| Kind | In when | What the app says about room for a trailer |
|---|---|---|
| Truck stops | Love's, Pilot, Flying J, TA and Petro travel centers, Buc-ee's, the eight Turnpike plazas, or a gas station that calls itself a truck stop or travel center | What the chain says, with its source, else "not checked" |
| Big stations | Wawa, RaceTrac, Gate, Busy Bee, Thorntons | "Trailer room not checked": we found no source |
| Ice | Ice machines and ice houses by name; Publix and Walmart, whose own sites list bagged ice | |
| Wash | Truck, RV and self-serve car washes by name | "Call and ask if they take a boat" |
| Trailer shops | Trailer repair, parts, hitches, boat trailers; Tractor Supply. Lots that only sell cargo trailers are out | |
| Marine stores, tires, bait and tackle | Listed as that, and the map is at least 90% sure | |

Winn-Dixie is out of the ice list because we found no page that says it sells bagged ice. Facts, sources, grades, plazas and known wrong entries are kept by hand in `tools/road_stops/notes.json`.

**Washdowns at ramps** are not in any free list. Only an official page puts one in (`data/ramp-extras.json`): two so far, Port Canaveral and Sutherland Bayou (Palm Harbor). On Dec 29, 2026 we read about 30 county, city and state park pages and found no more. People can mark their own.

## How a stop is picked

- **Time off the road** is real: the way from your road to the stop and back to it. A stop counts as on the way under 8 minutes (big stations 5, washes going home 10, ice 15). Our choice.
- **Last truck stop:** fewest minutes from leaving your road to reaching the ramp. **Closer to the ramp:** a big station at least 5 minutes nearer.
- **Ice:** the same sum, within 45 minutes of the ramp, so the ice spends the least time on the road. If none is on your way, the nearest to the ramp. One of the three is an ice machine when there is one within 45 minutes, because stores can be shut before dawn and we don't have hours.
- **Washes:** within 15 miles of the ramp first (Samuel asked for 10 to 15), then on the way home.
- **Leave home by:** the time you leave the dock less the driving, in your town's own time zone. Stops, traffic and launching are not in it, and the app says so.
- Minutes use the posted limit, 65 mph at most, 87% of it on roads with lights. Those two numbers are our choice.

## Where it comes from, and licenses

[Overture Maps](https://docs.overturemaps.org/attribution): free, no key, a new map about once a month.

- **Places:** CDLA Permissive 2.0, Apache 2.0 (Foursquare) and CC0 (AllThePlaces, the chains' own store lists). Selling an app with them is fine. Keep the credits in `terms.html`, section 8. Grade C: merged from several lists, can be out of date.
- **Roads:** OpenStreetMap and others, **ODbL**. Credit "© OpenStreetMap contributors". `data/drive-net.*` is made from that map, so those two files stay under ODbL and anyone may ask for them. The rest of the app is not affected.
- **Never** copy Google, GasBuddy, iExit or Trucker Path. "Directions" only opens Google Maps with the stop's place when you tap it.

## Update

`.github/workflows/road-stops.yml` looks on the 3rd and 24th of each month and rebuilds when there is a new map. It is free and needs no account. The new list is **not** used, and an issue says why, when a known drive is off by more than 4%, a kind of stop falls by more than a fifth, too many ramps lose their road, or `dev/drive-check.mjs` fails.
A stop saved in a trip keeps its own name, address and phone, so an update can't empty a saved trip.

**By hand, twice a year:** read the sources in `notes.json` again, look for new Buc-ee's at buc-ees.com/locations, and change `checked`.

By hand: `python3 -I tools/road_stops/build.py` (about 15 minutes, 1 GB read).

## Limits

- No opening hours, prices, diesel or ethanol-free flags: no free source has them for every stop.
- Not turn-by-turn. No low bridges, closed roads, tolls or traffic.
- Checked by a second reader on Dec 29, 2026: about 20 stops looked up, one wrong name fixed, one wash taken out, and two truck washes on I-10 (Monticello, Midway) that no other page mentions. The rest of the list was not looked up one by one.
- Nobody has pulled a boat through these. Room is what the chain says.
- 33 ramps and marinas (islands, river camps, ramps down long unmapped tracks) are more than a mile from a road we have, so they show no drive.
- Drives from outside Florida start at Mobile, Dothan, Thomasville, Valdosta, Waycross or Brunswick.
