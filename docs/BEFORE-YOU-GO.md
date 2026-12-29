# Before you go: boat checklist and float plan

Two rows in **Plan**, also step 3 of Plan my trip (closing them there goes back to the trip). In the float plan, your contact and the trip fold to one line once they are filled in.
Both open as sheets beside the rail, save on the device and work offline.

Code: `js/checklist.js`, `js/floatplan.js`, `css/trip.css`, wired in `js/app.js` (search "Before you go").
Check: `node dev/trip-check.mjs`.

## Boat checklist (`js/checklist.js`)

- Two lists, one tap to switch: **Quick list** (15 main items, one screen) and **Step by step** (32 steps in order:
  At home, Trailer, At the ramp (staging area), Launch, Before you run out, Coming home).
- Tap a row to tick it. "Start fresh" clears the ticks; ticks older than 14 hours clear themselves (last trip).
- **Edit this list**: take items off (✕), move them (▲▼; at a stage edge an item first moves into the next stage),
  add your own (step by step asks which stage). "Put back the standard list" needs two taps because it drops your items.
  Each list is edited on its own.
- "Required" badge: gear the USCG or FWC require on most 16–26 ft boats in Florida coastal water (life jackets plus a
  throwable, fire extinguisher, day and night signals, horn or whistle, nav lights, engine cut-off lanyard, registration
  and Florida boating ID card, blower for enclosed gas engines). The sheet says bigger boats need more and to confirm with
  FWC and the Coast Guard.
- Storage: `localStorage['hotspot.checklist.v1']` = `{ mode, lists: { quick, steps } (null = standard), checked: {id: true}, touched }`.
- Sources (checked 2026-12-20): [FWC equipment for 16–26 ft](https://myfwc.com/boating/safety-education/equipment/vessels-16-to-259-feet/),
  [USCG fire extinguisher rules (2022: disposables out of service 12 years after the date stamp; gauge, pin, nozzle, body checks)](https://www.uscg.mil/Portals/0/BoatingSafety/DOCS/Fire-Extinguishers-for-Rec-Boaters.pdf),
  federal engine cut-off switch rule (April 2021, boats under 26 ft on plane), Florida boating ID card (born on or after Jan 1, 1988).
  Trim down before starting, a third/third/third fuel and the launch order are common boating-course practice, not law.

## Float plan (`js/floatplan.js`)

- Fill in once: who gets it (name, email, mobile), boat (name, description, registration, engines, radio and safety
  gear, truck and trailer), people aboard. These are remembered. The trip part (leaving, back by, from, where, fish) is
  kept until the back-by day has passed, so you can fill it in the night before.
- Defaults: leave at the next quarter hour, back 9 hours later; when Trip prep has a trip saved for a later day
  (`localStorage['hotspot.tripprep.v1'].date`), 6:00 AM to 3:00 PM that day, once. Fish come from Trip prep's `fishNames`.
- **A day planned in Trip prep** ([DAY-PLAN.md](DAY-PLAN.md)) fills in the times, where you leave from, the fish and the hour by hour plan. Later changes come through
  until you type over the plan or send it; after that the sheet says the day changed. The message is shown in full, because it holds your spots.
- "Where" with no day planned: the trolling route (every stop with lat/long in degrees and decimal minutes) when the route is on, otherwise the
  middle of the map with the nearest inlet. If the map is more than 120 nm from where you leave from, "Where" stays empty for you to fill in.
- "Leaving from": the place picked in [Leaving from](LEAVING.md), else the inlet nearest your GPS fix, the route start or the middle of the map.
- **Times name their clock** ("Central time" out of Destin, "Eastern time" out of Mayport), taken from where you leave from, not from the tablet.
- What the app filled in follows when you pick another place. What you typed, or already sent, stays.
- **Send**: there is no server. **Email it** opens `mailto:` with subject and body, **Text it** opens `sms:`; "Share another
  way" uses the Android share list; "Copy the text" and "Preview" are there too. You press Send in your own app.
- The message follows the USCG float plan form: when and where, people aboard with the captain's cell, boat description,
  safety gear, and **if we're late**: an hour after back-by, try the captain's cell, then call the Coast Guard (or 911 and
  ask for the Coast Guard) and read them the message. No phone number for a Coast Guard station is typed in, on purpose.
- **We're back safe** (shows after a plan was opened) sends the all-clear the same way.
- The app does not watch the clock or alert anyone. The contact does. The sheet says so.
- Storage: `localStorage['hotspot.floatplan.v1']`. Nothing leaves the device unless the user sends it (terms section 7).

## Not done / ideas

- No automatic overdue alert (needs a server; the app has none by design).
- The checklist does not change by boat size (bigger boats need more gear); one list fits a typical 18–30 ft center console.

**Position and times (Dec 25).** The message gives your position only if the app has one. If that fix is more than 10 minutes
old it says the time it was taken, not "when I sent this". The sheet warns when Back by is missing, already past, or before
Leaving, because that time tells the person ashore when to call the Coast Guard.
