# On the water: Today, Go To, man overboard, anchor alarm, share by link, first-run tips

Tools for the day on the boat. All of them are display and math on the device; nothing here changes a hot spot
score. **Fishing aid only. Not for navigation.** The Go To bar, the shared route card and every shared link and
GPX file carry that line.

| Tool | Where | Works offline? |
|---|---|---|
| Weather and tides (was "Today card") | Plan > Weather and tides; the first time you open the app each day, a one-line bar on the map gives the call and opens it | Yes, from the last forecast saved on the device, with its age ("Forecast from 6 h ago, no signal"). With nothing saved yet it says "This needs a signal; it doesn't work offline." |
| My spots | **Me > My spots**, "Save spot" on any tap card, or type coordinates in Search | Yes (saved on the device) |
| Go To | "Go to" on any tap card (hot spot, top spot, reef or wreck, your GPX waypoint), and on a shared route or spot | Yes (GPS and math) |
| Man overboard | Red button on the map while GPS is on; also Tools > Man overboard (big red row; pin it to the bar from "+") | Yes |
| Anchor alarm | Tools > Anchor alarm | Yes |
| Share by link | "Share" on tap cards and on the trolling route card | Making a link: yes (it is built on the device). Sending it needs a signal for the text or email app. Opening a link: yes once the app is installed and cached. |
| First-run tips | After "I agree" on the very first run; Settings (gear) > Show tips again | Yes |

Code: `js/onwater.js` (glue), `js/forecast.js` (forecast parsing and the call), `js/today.js`, `js/goto.js`,
`js/mob.js` (man overboard + anchor), `js/share.js`, `js/tour.js`, `js/beep.js`, `css/onwater.css`.
Checks: `node dev/onwater-check.mjs`.

## Weather and tides (was "Today card")

It used to open by itself over the map once a day. Now that is one line (`dailyBar()` in js/today.js): the call, the reason and where it is for. A tap
opens the rest, ✕ puts it away until tomorrow. It is skipped the very first time, when the tips show, and when there is no forecast or buoy to go by.
The card shows the call, warnings, the next three forecast periods, buoy, tide and water temp; later days, the full NWS text and the go numbers are under See more.

- **The call**: "Go", "Think twice" or "Stay in" with the reason, from the first two forecast periods (today and
  tonight), active marine alerts and the nearest buoy right now (whichever is worst wins). It is labeled a rough
  small-boat guide, not a safety decision.
With no boat added, the call uses the same numbers for everyone (next lines). With your boat added, see [The call for your boat](#the-call-for-your-boat).
  - **Go**: seas 3 ft or less and wind 15 kt or less (both numbers can be changed under **See more > Your boat**; kept on the device).
  - **Stay in**: seas 6 ft or more, wind 25 kt or more (gusts 30+), or a Small Craft Advisory, Gale, Storm, Tropical
    Storm or Hurricane Warning, Special Marine Warning or Hazardous Seas Warning in effect or written in the forecast.
    If you raise the go numbers for a bigger boat, the stay-in numbers stay at least 2 ft / 5 kt above them.
  - **Think twice**: anything in between, any other marine alert (for example dense fog), or "small craft should
    exercise caution" in the forecast.
  - **Storms and fog** in the forecast text: thunderstorms that are likely, numerous or severe, waterspouts, dense fog, or visibility of a mile or less
    make it at most Think twice. A chance of storms, or patchy fog, leaves the call alone and is said in the reason.
  - Seas use the highest number of feet in any sentence about seas or waves, however it is worded ("2 to 3 feet, then 5 to
    7 feet after midnight", "except 4 to 6 ft in the Gulf Stream"), including "occasionally to N ft". Bay zones give "light chop",
    "choppy" and so on instead of feet; those count as about 1, 3 ft and so on for the call.

### The call for your boat

Asked for and approved by Samuel on Dec 25, 2026. Typed in under **Weather and tides > Add your boat** (length, lowest side, engines), kept on the device
in `hotspot.boat.v1`, used by the card, the daily line and Plan my trip. It needs both the length and the side. We never guess a side height from a boat's name or type.

**The boat's number** = length / 10 + lowest side above the water, in feet (`boatLine()` in js/forecast.js).

| Call | Rule |
|---|---|
| **Stay in** | Normal seas reach the number; or the odd big waves ("occasionally to") reach it in a period with steep waves; or wind over 20 kt (under 25 ft) or 25 kt (25 ft and up); or gusts 5 kt above that; or any advisory or warning that already meant Stay in |
| **Go** | Normal seas no more than 3 ft (under 25 ft), 4 ft (25 to under 30) or 5 ft (30 and up), odd big waves under the number, no steep waves, wind 15 kt or less, and every other check (storms, fog, age, alerts read) passes |
| **Think twice** | Everything between |

Steep = a set of waves with no more seconds between them than feet of height. A buoy reading counts as normal seas. Bay waters come as a word and not in feet, so there the usual numbers apply too: "rough" is never a Go and "very rough"
is Stay in, for any boat. Gusts "to gale force" mean Stay in. Smaller gusts don't change a Go, but the reason names them. Go numbers set by hand can only make a boat's call stricter.

| Part | Where it comes from | Grade |
|---|---|---|
| length / 10 + side | US Coast Guard, [33 CFR 165.1325](https://www.law.cornell.edu/cfr/text/33/165.1325): "unsafe condition" on Oregon and Washington bars. Also 165.1196, northern California | B |
| 3 ft and 20 kt under 25 ft; 5 ft and 25 kt from 25 ft | Coast Guard Sector Delaware Bay, [limits for Auxiliary boats, 2022](https://5nr.org/downloads/operations/OP%20COM%20and%20OIA%20Guidance%202022.pdf) | B |
| 4 ft from 25 to under 30 ft (stricter than Delaware Bay) | Coast Guard Station Cortez, Florida: [29-foot boat, 4 ft](https://wow.uscgaux.info/Uploads_wowII/070-08-01/USCG_Cortez_Nav_Standards_5_2_16_2.pdf); Auxiliary Division 11: [under 30 ft, 4 ft](https://wow.uscgaux.info/Uploads_wowII/070-11/2017_Division_11_Operations_Manual_and_Navigation_Standards_v1_s_.pdf) | A, B |
| Wind 15 kt | NWS Jacksonville [caution starts at 15 kt](https://www.weather.gov/jax/marine_glossary) | A |
| Steep waves | NWS Eureka: [steep when the period is no more than the height](https://www.weather.gov/media/eka/northcoasthazards.pdf) | B |

**Our judgment, not from a source:** using a rule for rough inlets on open Florida water; not rounding the number up as the regulation does (stricter); odd big waves with
good spacing being Think twice and not Stay in. In 2009 [people told the Coast Guard](https://www.govinfo.gov/content/pkg/FR-2009-11-17/pdf/E9-27516.pdf) the formula was too strict and left out wave spacing; it kept it.

**Not used:** engines, horsepower and hull type. We found no source that ties them to a safe wave height. (The federal horsepower formula, 33 CFR 183.53, only sets the biggest outboard for boats under
20 ft.) One engine shows a "no backup" note. **Not in the app:** FishTrack's wave numbers, because it doesn't say where they come from.

- **Marine forecast**: the NWS zone the map center is in (point-in-outline), or the nearest zone within 80 nm, measured to its edge. More than 10 nm outside every zone the call is never a Go (`BORROW_NM`, our own number): the forecast is a neighbor's.
  Every period NWS writes (through about day 5) as one line each with its date (wind, gusts, seas, wave period), and
  the full NWS text word for word in a fold. Periods already over are dropped, so a forecast saved at the dock starts
  at the right day when it is opened offline later, and the call uses that day.
- **More days (computer model)**: folded under the forecast, the days after NWS stops, out to about 16 days, from
  NOAA's GFS-Wave model. Never used for the call. The card says no forecaster has checked them and that the model
  often reads lower than NWS: on Dec 23 2026, over all zones, its top wind for Friday Dec 25 averaged 5.6 kt lower
  than the NWS text and its top seas 2 ft lower.
- **Buoy now**, **Tide** (next high and low) and **Moon**: same data as the tap cards (`js/conditions.js`, `js/moon.js`).
- **Water temp**: how old the newest satellite reading is (from `data/sat/manifest.json`).
- Moves with the map: pan to the water you plan to fish and the card updates.
- Shown once a day: on the first open of the day, after the first-run tips on
  the very first run. Not shown when the app was opened from a shared link or a Go To was running.
  It carries "Fishing aid only. Not for navigation.", because the "I agree" note shows only once. With no forecast saved it says
  so and still shows.

### Data: `data/sat/forecast_latest.json`

`tools/fetch_forecast.py` runs in the satellite data job (one step in `.github/workflows/pages.yml`, after the buoy and
tide steps, `continue-on-error`, 5 minute limit). It asks api.weather.gov for:

- `GET /zones/forecast/{zoneId}/forecast` (falls back to `/zones/coastal/{zoneId}/forecast`) for every Florida
  coastal and offshore zone: Jacksonville AMZ450-474, Melbourne AMZ550-575, Miami AMZ630-671 and GMZ656/657/676,
  Key West GMZ031-075, Tampa Bay GMZ830-876, Tallahassee GMZ730-775, Mobile GMZ634-675. The seed list is in the script (GMZ750 was dropped: NWS answers 404, GMZ765 covers that water);
  any AM/GM coastal zone whose NWS name says FL is added from `/zones?type=coastal&area=AM|GM`, so renamed or new
  zones are picked up. A zone a Florida office writes is taken too, whatever its name says: going by the name alone left out Walton County,
  west Choctawhatchee Bay, St. Andrew Bay and four Keys zones until Dec 29 2026.
- `GET /products/types/OFF/locations/NT4` (Gulf) and `NT5` (Atlantic): the National Hurricane Center's offshore text. Past 60 nm there is no
  coastal zone, and this is the forecast for GMZ056, GMZ057, GMZ047, AMZ063, AMZ069, AMZ075 and AMZ080 (the deep rigs off Destin are in GMZ056). A warning line
  is kept with the day it names. NWS lists no marine alerts we could confirm for these zones, so the call there rests on the text.
- `GET /zones/coastal/{zoneId}` once for each zone's outline (thinned to stay within about 0.3 nm, at most 120 points; kept from the previous file),
  so the app can pick the zone offline.
- `GET /alerts/active?zone=...` for active marine alerts (event, headline, zones, onset, ends).

Generic User-Agent (no personal contact). Fail soft: zones that fail keep their previous forecast (marked `stale`,
age shown from its own issue time); if NWS can't be reached at all the last good file is kept (from `data/sat`,
the build cache, then the live site) and the step only warns. The checks use saved replies in
`dev/samples/forecast/` (`python3 -I tools/fetch_forecast.py --out /tmp/x --from-dir dev/samples/forecast`); the
result is `dev/samples/forecast_latest.json`. **Check the first live Actions run** for zones that 404 (the log
lists them) and fix the seed ids if any are wrong.

The service worker caches `forecast_latest.json` like the other `data/sat` files (network first, cached copy when
offline) and pre-caches it at install.

### Data: `data/sat/outlook_latest.json`

`tools/fetch_outlook.py` runs right after the forecast step. It reads NOAA's GFS-Wave model (Atlantic 0.16 degree grid,
every 3 h to 384 h, run 4 times a day) from NOAA Open Data on AWS (`noaa-gfs-bdp-pds`): only the wind speed, wind
direction, wave height and peak period parts of each file, about 21 MB and 20 s, and only when there is a new model run.
One sea cell near the middle of each zone, summed up for 6 am to 6 pm local each day. Bays, Florida Bay and Hawk Channel
get wind only (cells about 10 miles wide can't see sheltered water). Needs `eccodes` (tools/requirements.txt). Fail
soft: the last good file is kept. Check: `python3 dev/outlook-check.py`.

Looked at and not used: the NWS forecaster grids (NDFD, `noaa-ndfd-pds`). On Dec 23 2026 they ran about 5 days for
seas and 6 for wind, no further than the text for seas, and were blank on days 4 and up for many zones, Jacksonville
and Tampa Bay among them. NOAA has no forecaster-written marine forecast past day 5 (NWS directive 10-310).

## Go To

A big bar across the top (under the position box on upright screens): **distance** (nm), **bearing** (°T),
**ETA** at your current speed over ground, and **off line**: how far you are right (R) or left (L) of the straight
line from where you started to the spot. Within 0.1 nm it beeps and turns green ("Arrived"); the alarm arms only
after you've been more than 0.2 nm away, and re-arms if you leave again. Big red **Stop**.

When it starts, the map shows both you and the spot, clear of the bars. With Follow me on, the map stays with the boat.

While it runs it keeps the screen on and turns GPS on if it was off; Stop puts both back the way they were (GPS
goes back off only if Go To turned it on). If no new position comes for 20 seconds it beeps, fades the numbers and says
how long GPS has been gone and not to steer by them; it clears itself on the next position. A Go To in progress survives a reload. Math: great-circle distance and
initial bearing from `js/geo.js` (same as Measure), cross-track from the standard spherical formula.

While it runs, Top spots folds to its title line, because the bar used to cover the top of the list.

## The blue position box

On a phone the box is the right half of the top bar and shows only with GPS on; the round **Find me** button starts GPS.
Elsewhere, with GPS off, a tap starts GPS. With GPS on, it opens **Where you are** (Samuel's pick, Dec 25, 2026):

- **Save this spot** saves the boat's position at once under the next free name; **Name it** on the message opens the form. It took five taps through
  Me > My spots. When GPS is worse than about 150 ft, the message says so.
- **Follow me** is the same switch as Tools > Follow me.
- **Head in** starts Go To to your inlet. It never guesses: off Mayport the nearest inlet is St. Augustine. The first time it shows the three nearest and
  remembers your pick as the inlet for the whole app. **Another inlet** changes it, and it asks again more than 100 nm from the pick. An inlet behind
  a reef or a long channel gives the outer end of its way in. It is a straight line, so land and shoals can be in the way, and the app says so.

Code: `wayIn()` in `js/inlets.js`, `saveHere()` in `js/spots.js`. Check: `node dev/pickup-check.mjs`.

## Man overboard

One tap on the red Tools row (pinnable to the bar): beeps, saves your position and the time on the device (last 20
kept), drops a red mark and starts Go To back to it (no off-line number: just steer back). If GPS was off it waits
up to 10 s for a new fix and never uses an old one; with no fix it says so and tells you to note the time, throw a
flotation device and call on VHF 16. Stopping asks first.
On the red map button a finger press counts when it lifts close to where it came down, even if a sheet opened and moved the button meanwhile, or the hand shook. Slide well away to call it off.
What to do shows from the first second, before GPS answers. After **OK** the time and place stay in a small strip, for
the radio call. A second tap never moves the first mark: it saves the new spot and asks **Same person** or **Someone else**
(then both marks stay on the map). A reload brings it all back. The anchor alarm waits until you stop.

## Anchor alarm

Tools > Anchor alarm opens a sheet (GPS turns on). Set the radius (150 ft unless you change it, 50-1000 ft in 25 ft
steps, remembered) and tap **Set anchor here**. Two GPS fixes in a row outside the circle sound the alarm (one jumpy
fix doesn't): beeps every 2.5 s, vibration and a flashing red banner with **Silence** and **Stop alarm**. Back inside,
it goes quiet and re-arms. The screen is kept on while it runs; the sheet says plainly that a web app loses GPS when
the screen sleeps or you switch apps, so keep the app open and the tablet plugged in. The anchor spot survives a reload.
The sound does not: a browser keeps a page silent until someone touches it. So when the app opens again with an anchor set, a banner says
"no sound yet" and asks for one tap. It then beeps once, so you know it works.
While an alarm or the man overboard banner is up, small messages ("Link copied", the East Pass caution) don't show, because they sat on top of it.

## Share by link

"Share" on a tap card shares that one spot; on the trolling route card it shares the route's waypoints. The
points are packed into the link after `#` (1/100000 degree, about 1 m; names and a title as UTF-8), so there is no
server and nothing is uploaded: the link holds only what you chose to share, never your GPS track. Android's share
sheet opens when the browser has one (`navigator.share`); otherwise the link is copied ("Link copied"). The shared
text carries "Fishing aid only. Not for navigation."

Opening a link shows the points as their own magenta layer with a **Shared route** (or Shared spot) card: legs with
distance and bearing, **Save as GPX** (route or waypoints, with the not-for-navigation line), **Go to the first
point** and **Remove from map** (which also clears the link from the address bar). Up to 250 points per link.

## Keep screen on with GPS

While GPS (or Follow me, which turns GPS on) is on, the screen is kept on automatically, because a web app loses GPS
when the screen sleeps. When GPS stops it goes back to what Settings > Keep screen on says. Tapping Keep screen on
while it is lit turns it off for now (even if GPS lit it); tapping it while off turns it on for good.

## First-run tips

Two short cards after "I agree" on the very first run: pick a fish, tap a spot. Next / Skip; never
shown again (`hotspot.tour.v1` in local storage). Settings (gear) > **Show tips again** brings them back.

## Stored on the device

`hotspot.today.seen`, `hotspot.today.limits.v1`, `hotspot.goto.v1`, `hotspot.mob.v1`, `hotspot.anchor.v1`,
`hotspot.anchor.radius`, `hotspot.tour.v1`, `hotspot.resume.v1` (local storage). Nothing is sent anywhere.

## Not done / ideas

- Background alarms: a web app can't keep GPS or sound alarms with the screen off. A native wrapper would be needed.
- Forecast for the whole route (zones along the trolling line), and hourly wind from the NWS gridpoint forecast.
- MOB history list (the last 20 are saved but not shown).

## My spots

**Purple pins.** Every spot of your own, saved in the app or loaded from a GPX file, is a purple pin with a small picture for its
kind. What the app knows about (reefs, wrecks, piers, catches) is a round dot. Samuel (Dec 25, 2026) first said gold, then "if
there's a better color, let's pick that". Gold is almost the same as the reef orange and the hot spot colors, and the same to
color-blind eyes. Of 12 colors compared with the 16 dot colors on the map, for normal and color-blind sight, only black, white and purple
stayed clear of them all, and purple is the one that catches the eye. The
600 ft depth line is purple too, but it is a line. Before, spots marked Wreck were red and Fish blue, like the app's own dots.

Code: `js/spots.js` (list, form, reading coordinates, GPX file) and `js/gpx.js` (storage and the map layer). Test:
`node dev/spots-check.mjs`.

- One list: spots saved in the app and waypoints loaded from a GPX file sit together in IndexedDB (`hotspot-gpx`), each with
  a lasting `uid`. `own: true` marks the ones saved in the app, which have no file behind them.
- Positions are read as decimal degrees, degrees and minutes, or degrees, minutes and seconds, with or without N and W. No
  letter and no minus sign means west. Anything that could be read two ways, or half a position, is refused.
- The form shows the depth at the typed position and warns outside Florida waters, to catch a wrong digit.
- Changes run one at a time after the saved list has loaded. If the device won't store a spot, the app says so.
- Nothing is uploaded and there is no backup, so the list offers a GPX file to keep a copy.
