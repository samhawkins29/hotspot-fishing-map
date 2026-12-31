# Day planner (Plan > Plan my trip, steps 1 and 2)

Why: Samuel (Dec 24, 2026) asked for "a timetable": wahoo first, then work back toward the dock for snapper, grouper, beeliners,
triggerfish or cobia, what to do when it's slow, a range check, and all of it sent with the float plan.

| Step | What you do |
|---|---|
| 1 Fish | Day, inlet, how far you'll run, kind of trip. The fish are picked for you; tap to swap, up to 4. Folded: boat speed, range and ramp; saved days |
| 2 My day | Forecast and call for that date, times, and one card per stop. **See more** on a stop: how to catch it, why this spot, "If it's slow", other good spots, **Pick on the map**, a trolling line, more or less time |
| 3 Get ready | Float plan, checklist, maps, pack list, gear per fish ([TRIP-PREP.md](TRIP-PREP.md)) |

Code: `js/box-limits.js` and `js/yourbox.js` (Your box), `js/dayplan-engine.js` (sums, no DOM), `js/dayplan.js` (step 2), `js/tripprep.js` (steps 1 and 3, saved days), `js/boat.js` (cruising
speed and range), `daySpots()` and `legs()` in `js/hotspot-worker.js`. Data: `data/slow-bite.json`. Check: `node dev/dayplan-check.mjs`. Works offline.

## How it decides

- **Spots** use the map's own scores and closed areas for that month. The best score in reach wins, and within 3 points (about equal) the shorter run does (`js/close-calls.js`).
  The map's zoom doesn't matter: it looks at all the water a boat can reach from the inlet. When our own pick scores under 75, the stop says nothing very good is in reach.
  The app's own pick changes when you change the inlet, month or range, and in the last week it follows the newest water ([below](#as-the-day-gets-closer)). Further out, if newer water data points elsewhere it says so and you choose.
- **How far will you run?** (step 1, any distance until you pick): miles one way from the inlet, with minutes once your cruising speed is set. It works with the range check: the shorter one
  counts. A fish with nothing in reach "isn't realistic", one whose best spot inside scores under 60 and at least 10 below the water past it "is a long shot", with how far the better water is and up to four open
  fish that do fit (`shortRun()`). The 60 and the 10 are our choice. The reason is under See more ([wrong water](SCORING.md#wrong-water-for-this-fish)).
- **Fish that fit one trip**: the fish we pick are the best scores that fit together: up to three, an hour or more at each, and at least as much
  fishing as running. On an offshore trip the big fish always stays; if it alone is mostly running, others join only when they add 15 minutes of
  running or less. The hour and the 15 minutes are our choice, no source gives one (`fitStops()`). Fish you pick are never dropped. A day
  that is mostly running says so.
- **Fish we don't pick say why**: a fish that is in season and in reach but closed, or open only with terms, is never picked for you. One you can
  keep after doing something first (Atlantic red snapper: declare the trip) is named on the row itself (**Fish we left out**), with the link and an Add button inside, and
  Get ready lists the step. The rest are in the same row, with the day they open if one is published (`leftOutHTML()`). Once such a fish is in your trip, what to do first is always in view (`firstHTML()`).
- **Go to**: every stop has its own button, and so do the numbered stops on the map. Both use the planned coordinates.
- **Order**: a minute in a fish's best hours counts for one, a minute of running counts against one. Orders within 15 minutes of the best are
  a tie, and then the farthest spot goes first. The 15 minutes is our choice, about as fine as these times are. Working back in from the
  farthest spot is how a Louisiana captain does it (FishingBooker, graded C). You can move any stop.
- **Hours**: leave at sunrise and back by 3 PM until you change them. Fishing time is split evenly, because no source says how long to give each fish.
- **Times need your cruising speed**, asked once. Without it you get the order and miles, never made-up times.
- **Miles** are rough distances by water on the depth grid, plus trolling at the top speed in our sourced trolling notes. Where no speed is
  sourced the card says those miles aren't counted. Ramp to inlet comes from the ramp file.
- **Forecast**: the NWS marine forecast for the inlet, every stop and every forecast area the run crosses on that date; the highest seas and strongest wind of them all make the call, and the line under it says who issued the forecast and when. A stop, or a stretch of the run, with no forecast of its own can't be a Go. The run is checked about every mile in straight lines, so a run around land can count an area it doesn't enter, and miss a corner of one it does.
  NOAA's model days show wind and seas but no call.
- **Closed fish**: today's rules for today, the closed-season calendar for other dates. The fish we pick leave out anything closed or unclear,
  swordfish, sharks and bait. You can still plan a closed fish; the card says catch and release.

## Every fish

Samuel (Dec 30, 2026): "We need to add all the fish to the planner. I can't do swords out of Destin."

- **Add any fish** (step 1) lists all the fish in the app, whatever the kind of trip, with **Find a fish** on top. Swordfish was only under Offshore trolling, and a fish of another kind couldn't be found at all.
- Fish that can be planned come first: this kind of trip, then **Other kinds of fish**. The rest are under **Can't be planned from here on this day**, and picking one says why: hardly ever caught there, not around that month (with its best months),
  too far for the run or the boat's range (with the miles), no water that scores right now, or a protected or bait fish with no spots (`noPlan()` in `js/tripprep.js`). You can still take its gear and rules and pick your own spot.
- **Long runs.** The usual search stops at 70 nm for offshore fish and 55 nm for bottom fish. That left out fish people do run for: swordfish from Marco Island to Clearwater (103 to 167 nm), golden tilefish off Mayport (89 nm). When a fish is caught in the
  area that month and nothing inside the usual run scores, the planner looks out to `LONG_RUN`, 170 nm (our choice), on the port's own coast and only at water scoring 55 or more. Poorer water that far out is not planned, and the page says so. The chip and the stop say how far, and to check the boat's range. Other tools keep the usual run, and these fish are never picked for you.
- A fifth fish still pushes out the first one, and now says so.
- Off Alabama to Texas every fish is listed too, but the spots are yours to pick.
- Check: `node dev/every-fish-check.mjs`.

## As the day gets closer

Samuel (Dec 29, 2026, voice): "if they plan it 4 days in advance, the weather changes ... as the day creeps closer, it should change dynamically to be better and better and more targeted to that day."

- **When it looks:** when the app opens, when it comes back on the screen or gets signal after an hour or more, and each time you open the trip. The trip being planned gets a full look (weather, rules, spots, fish) from 7 days
  out. Other saved trips in the coming week get their weather, and the rest when you open them.
- **What it does with news:** one line on the map (`js/tripbar.js`) opens the trip, and My day has **Changed since** the last look, right under the call. It stays there until you tap **Got it**, so nothing is missed by a glance. With two trips, closing one line brings up the next.
  The first look at a trip only takes the picture and moves nothing; if that first call is Stay in, the map says so.
- **What counts as a change** (`js/tripwatch.js`): a different call, seas by 2 ft, wind by 5 knots, water by 3 °F, a score by 10 points, a fish that closed or opened. Our choices, no source gives them. Model numbers are never held
  against forecaster numbers.
- **Our own spots move** to better water when it beats the old spot by more than 3 points and is 3 nm or more away. **Our own fish change** when one closes, has nothing good in reach any more, or another scores 10 points more. Both say so, with the old one a tap away.
- **Never moved:** a spot or fish you picked, a trolling line, the fish of a day where you picked a spot, and anything on the day itself, while a Go To runs, or with no satellite water loaded (then My day only offers the new spot). If your float plan was already opened to send, it says to send it again.
- **Waves and wind for the day** are in view: height, seconds between waves and wind, lowest to highest over the run, with a second line for any part that only the model covers. From NWS up to about 5 days out, then NOAA's model (marked, no call), then "no forecast for this day yet" with the day to look again.
- **Water temperature is a reading, never a forecast.** The page says how old it is and how many days off the trip is. NOAA's RTOFS ocean model does forecast it to 8 days, but nobody has tested here whether that beats the newest reading, so it isn't used.
- You change the day, inlet, fish or a spot: the comparison starts over from there (`lookKey()` in `js/dayplan.js`; the last look is `look` in the saved trip).
- Gap: it can only look while the app is open. There is no alert to a closed phone.

## Fill the box (step 1: "Fill the box", and "Your box" under your fish)

Samuel (Dec 29, 2026, voice): help people "maximize the amount of fish they can get in their box", with the fish they want most, inside the limits, and tell them to check FWC.

- **Your box** is one folded line for any trip: the most fish this crew may keep of the fish in the plan, in the order you fish them. Each stop in step 2 shows its own number and size.
- **It is the legal ceiling, not a forecast**, and says so. Beside it: how many boats after that fish kept one, and how many a boat kept on average (`data/most-wanted.json`, NOAA dock interviews).
- **Without a cruising speed** the day planner assumes a slow boat. If the trolling fish then fits with nothing else, fill the box drops it for the fish that do fit together, and says so.
- **Shared limits:** FWC's (all flounder, all sharks) are `STATE_BAG` and NOAA's are `FEDERAL_BAG`, both in `tools/fishrules_map.py`. With one stop in federal water, every fish on board counts toward the federal ones. A limit in pounds is never added up.
- **Fill the box** picks the fish by what people want, not by the best score: the one most boats in that area went for, then the other wanted ones by how many a boat brings home. Only fish with a spot scoring 60 or more, open to keep on that
  day, that add to the box (a third grouper adds nothing once two use up the shared limit) and fit in one trip (`fitStops()`). An offshore trip keeps one trolled fish. The six most wanted, the 1 in 20 and the 0.1 fish a boat are our choices.
- **A fish on board counts at every stop**, not only where it was caught (`aboard()` in `js/yourbox.js`). If it is closed in the water of another stop, it is not counted and the card says why; Fill the box won't pick the two together. Across a state line the smaller bag limit wins.
- **Limits come only from `data/fish-rules.json`** (and `data/state-rules.json` off Alabama to Texas). `js/box-limits.js` reads FWC's words. A line has to match a known pattern from start to end; if not, that fish is left out and the screen says so. The daily job lists new wordings in its issue.
- **Shared limits** (10 snapper, 3 or 4 grouper and tilefish) are counted once. In federal water the shared federal limits count too (`FEDERAL_BAG` in `tools/fishrules_map.py`, typed in by hand with the source). Where state and federal differ, or we
  can't tell whose water it is, the smaller one counts.
- **Never counted:** closed fish, fish with special terms (red snapper on the Atlantic side is shown apart, "if you declare the trip"), limits in pounds, rules older than three days, a season nobody could read.
- It plans for a **private boat**. Charter and headboat limits differ.
- Gaps: "kept" is the whole year and past rules, so a fish that was often closed looks harder than it is. Biscayne National Park and other park limits are not in the total. Nobody has tested whether the picks fill a box faster.

## Range check (off until you turn it on)

You type the **full-tank** range. The app plans on two thirds of it, so the reserve is taken off once, in `js/boat.js` and nowhere else. Source: the
Coast Guard Auxiliary one-third rule as given by the Pennsylvania Fish and Boat Commission. It compares the whole day (dock to spots, between them, trolling, home), says if it
fits and which stop to drop. While it is on, **Fish to target now** leaves out spots past half of the usable
miles too (Top spots and Best ramp's own spots do not). It is a check, not a guarantee. On a long day ([LONG-TRIPS.md](LONG-TRIPS.md)) the extra miles for
current and a slow run home are added first, through `setLongTrip()` and the `dayplan` event (see the top of `js/dayplan.js`).

## data/slow-bite.json (hand-kept)

`slow`: what to do when it's slow, per fish. `general`: the same for bottom and inshore fishing, shown only when a fish has no line of its own, and
labeled general. `hours`: best hours as clock times, from the same sources as the fish guide's `when` lines ("late afternoon" is read as the last two hours of light).
`moveMin`: minutes with no bite before the source moves; it must be in the line's own words. The same lines show on the fish card and in `docs/species/`.
After a change: `python3 -I tools/grade_sources.py`, `python3 -I tools/build_slow_bite.py`, `python3 -I tools/build_species_docs.py --cards`, then the check.

## Gaps

- Only 25 fish have their own slow-bite line, and 17 have best hours. Blue marlin and most others say no good source yet.
- Most slow-bite lines are magazine articles and captains (grade C), not tests.
- Times leave out no-wake zones, waiting at the ramp and finding the spot. Range leaves out wind, current, sea state and load.
- Best hours come from other days and places than yours. They have not been tested against catches.

## Storage (this device only)

`hotspot.tripprep.v1` (the trip; the day is its `day`, `goal` is 'box' when you asked to fill the box), `hotspot.crew.v1` (people fishing), `hotspot.days.v1` (up to 40 saved trips; when full it says so and drops nothing), `hotspot.boat.v1`, `hotspot.home.v1` (the town you drive from).

**Saved trips** sit at the top of step 1. Each has a name, which you can change. A trip opened from there remembers it (`trip.plan`), so step 2 offers **Save changes** and **Save as a new trip**; nothing changes the saved one until you tap. Opening an old one
moves it to tomorrow and works out weather, tides, rules and our own spots again; the place, fish, spots you chose, number of people, drive and stops stay. `save()` in `js/tripprep.js` lists every field a trip keeps: add new ones there.
A planned day that has passed is saved by itself, unless it came from a saved trip or the same fish from the same place is there already.

## The trip on the map

Samuel (Dec 31, 2026, voice): "we need to be able to toggle the plan on and off simply in the plan button".

**Plan > My trip on the map** is one switch: numbered stops in the order you fish them, and the trolling line if the day has one. The same
switch sits behind **See the stops on the map** (My day) and **Take them off** (the bar over the map).

- **Off hides, never deletes.** The trip is not touched. On again draws the same trip, and moves the map only when a stop is out of view.
- **Off undoes only what the trip turned on.** "Draw a trolling line here" turns on a fish and the Trolling route; off puts those back
  (`undoTripLine()` in `js/app.js`, `js/restore.js`). A route or fish you turned on yourself stays.
- **New trips start off**, so planning never fills the map by itself. The switch is remembered (`hotspot.tripmap.v1`) until the day has passed.
- **It draws from the saved trip record** (`drawTrip()` in `js/dayplan.js`), so it needs no signal and no scores, and it follows every change
  and every saved trip you open. A line drawn before Dec 31, 2026 has no saved path: its stop shows, its line doesn't.
- **There is no line between the stops.** We know the miles by water, not the path, and a straight line could cross land.
- With nothing planned the row says "Plan a trip first" and opens Plan my trip.

Check: `node dev/tripmap-check.mjs`.
