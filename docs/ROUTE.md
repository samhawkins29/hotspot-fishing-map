# Trolling breaks and trolling route

Code: `js/breaks.js`, `js/route.js` (layers, card, GPX), `js/route-plan.js` (planner), `js/inlets.js` (Florida inlets).
Checks: `node dev/route-check.mjs` (planner) and `node dev/route-app-check.mjs` (the whole route as the app runs it).
Fishing aid only, not for navigation.

**Your ramp first.** The line starts from the inlet your **Leaving from** place goes out of ([LEAVING.md](LEAVING.md)), whatever is on screen. The card gives the
run (dock to inlet plus the run out) and the length of the line as two numbers. Until 2026-12-28 it ignored the place: Vilano got a run from Mayport.

**Far end first (Samuel, 2026-12-28).** You run out to the end of the line farthest from the inlet, then troll back toward it; stop 1 is the first one you
reach. **Go first to: Far end / Near end** at the top of the open route card turns the same line around, and the choice is remembered. Numbers, dashed run,
miles, GPX, shared links, the float plan and a line added to Plan my trip all follow it. "Far" is measured by water from the inlet, never from the boat,
so the line doesn't turn around while you troll back. The line bends with the ledge, so a stop in the middle can be a little farther out than its far end.
A line already added to a day stays as it was; the day offers the one on the map again when it differs.

**Auto start, with nothing picked.** With Mayport on screen the line starts there. If all the good water is more than 60 nm from Mayport, it starts from the
inlet nearest the best of it (2026-12-25: yellowfin off Ponce Inlet drew a 93 nm run from Mayport).

## Trolling breaks

Lines where water temperature changes **3 °F or more within about 5 nm**, built on every data run from the latest SST
(`tools/sst_breaks.py` → `data/sat/breaks_latest.json`). Every whole degree is drawn, so a tight break shows as bunched lines.
The 77 °F line is dashed white. Breaks show in shallow water too; only the route applies depth rules.

## Trolling route ("wahoo line")

**Looks past the screen.** Turning the line on or picking a new fish sends it to the best-scoring water a boat can reach from the inlet, picked the same way as
Plan my trip (`daySpots`), within Max from port and your boat's range (`reachBox` in `js/route.js`). If that is off screen the card says so and offers
**Show the line**. **Re-plan for this view** and the refresh button plan only for what is on screen, and so does a line with Home port off.

An automatic trolling line through the best hot spots and breaks on screen. It is listed under Wahoo in the panel and
follows whichever trolled fish are picked. With no fish picked there is no line (owner's PR 7 rule; restored 2026-12-20).

Turning it on from **Tools > Trolling route** with no fish picked also turns on wahoo hot spots, so a line shows.
Turning it off (from Tools or the Layers panel) puts back what turning it on changed: wahoo comes off and hot spots go
back off, unless you changed the fish since (fish you added stay). Layers you had on before are never turned off. The
route's line settings (gear on the route card) are kept. What to put back is saved in `localStorage` key
`hotspot.routeUndo.v1`, so it still works after the app reloads (`setRouteTool()` in `js/app.js`, `js/restore.js`).

### Rules

| Rule | Value | Why |
|---|---|---|
| Which fish | Trolled fish only (wahoo, mahi, tunas, billfish, kingfish, Spanish mackerel, bluefish, little tunny, barracuda). Hidden when only bottom, reef or inshore fish are picked. | A trolling line makes no sense for snapper or trout. |
| **Wahoo waypoints** | **120–300 ft**, spots in **150–250 ft** along the ledge rank higher. This includes the TURN points a leg uses to stay in deep water. | Jacksonville captain advice, checked against forums and magazines (high confidence for NE Florida). The old line sat at 80–107 ft and was too shallow. |
| TURN points (detours) | Routed on a 0.04° grid that prefers cells in the band: runs into 300–400 ft cells cost 3×, deeper cells 10×; a TURN that still lands outside 120–300 ft moves to the nearest in-band spot within 3 nm that keeps both runs 110 ft+ | Until 2026-12-21 any 120 ft+ cell was a turn: 40 of 56 TURNs on long lines sat past 300 ft (deepest 1,496 ft). |
| **Wahoo legs and S-turns** | **Never under 110 ft**, no shallow graze allowance. Every run is checked every **0.01 nm**; each grid step a detour keeps is re-checked at that spacing and blocked if it dips | Safety floor; the 10 ft margin matches the depth grid's error vs the chart (p90 ~12 ft). At 0.03 nm (and ~0.3 nm on grid steps) a 108–109 ft sample slipped through. |
| Other trolled fish | Waypoints in the fish's core band (`depth_ft.opt_min`–`opt_max` from the rules); legs at least halfway between `min` and `opt_min` (kingfish: waypoints 30–150 ft, legs 20 ft+) | Each fish keeps its own band, also when fish are mixed. |
| Wahoo near the ledge | Wahoo stops must be on the ledge (100–300 ft shelf-edge drop, `js/ledge.js`, built over the whole map, none in the Bahamas boxes) or within ~2 nm. With none in view: no wahoo line, and the card says "No ledge water in view … Zoom out or move the map". A fixed Waypoint depth skips this rule. | The band alone also matched mid-shelf humps 15–27 nm inside the ledge (captain back-check 2026-12-20). Until 2026-12-21 the rule only applied when some ledge spot was on screen. |
| Out-of-season fish | A picked fish whose season here is under 0.5 does not set the line depth | An out-of-season kingfish pulled every wahoo stop to 50–107 ft. |
| No good spot, no line | If none of the picked fish has a hot spot (55+) in view, no line is drawn, even when breaks are on screen. The finished line always keeps at least one hot spot stop (the first stop picked is a hot spot, and trimming never drops the last one) | Breaks alone drew a 67 nm mahi/sailfish line in December when nothing scored 40+. A home-port-off line off Bimini was all break stops, 0 hot spots (2026-12-21). |
| Bahamas and closed areas | Breaks in the Bahamas boxes (`data/hotspot-rules.json` `region_assignment.exclude_boxes`) are never stops. Breaks, stops and S-turn points inside a federal or sanctuary closed area (`data/closed-areas.json`) that closes a picked fish this month are dropped (hot spots there already score 0) | A line of break stops on the Bahamas bank, and S-turns swinging into Steamboat Lumps, were possible. |
| One direction | Always: stops are ordered along the axis through the two farthest stops, starting at the end farthest from the inlet (or the nearest, see Far end first). If that order runs past the line length, the weakest stops are dropped (never below 2) | The old order was kept only when one-direction was at most 15% longer, so long lines could double back past water already trolled. |
| Never one stop | Trimming a line that runs long stops at 2 stops; it then drops the S-turns (and says so) rather than lose a stop | Trimming used to go down to 1 stop, which is not a line. |
| Solid deep water | A stop counts only if most samples 0.5 and 1 nm around it (10 of 16) are at the leg floor or deeper | No lone deep pixels inside shallow water. |
| What's in the GPX | The trolling line only, first stop to last stop, in the order you picked (far end first unless you changed it). The run out from the inlet is drawn dashed with distance and bearing, and is **not** in the GPX points. Positions in decimal degrees. The file, route and point names carry the local day and time (`hotspot-route-2026-12-21-0930.gpx`, route `HOTSPOT 12-21 0930`, points `HS10930`, `TURN20930`, 10 characters at most because older Garmin units cut names at 10) | The owner runs out, then trolls the line. Garmin units merge waypoints that share a name, so a second route the same day used to clash with the first. |
| Waypoint list | On the route card, **📍 Waypoints (degrees and minutes)** opens a list of the same points as `30° 24.000' N  080° 30.000' W`; folded away by default | For typing into a plotter by hand. |
| Close to port | Auto: within 60 nm of the inlet you leave from (the nearest inlet when none is picked), stretching to 100 nm only when nothing good is closer. Fixed 20–150 nm options. Inside that the best water wins, however long the run; only equal lines go by the run (2026-12-25, before that closer water ranked up to 35% higher). | Samuel: catching fish comes before a short run. |
| S-turns | About 20° each side, optional; narrowed or dropped where they would cross the floor. At least 2 zigs (3 points); when stops are close, the zigs get shorter and the swing narrower at the same angle so the pattern fits 80% of the gap (under ~0.1 nm swing it runs straight and says so). Length is set aside only at stops where the pattern fits. Two patterns never overlap; when two don't fit, the line runs straight with 2+ stops and says so. Wahoo (and any fish with a top to its band) swing **along the depth contour**, so the pattern stays on the ledge; the temperature edge sets the direction only off the ledge (no band top, or flat bottom) | Until 2026-12-21 a 1-zig pattern was allowed but never drawn, so S-turns silently vanished unless stops were ~5 nm apart, and length was still reserved for them. Swinging along the SST edge pointed patterns across the ledge. |
| Start from | The inlet of your **Leaving from** place, or you once GPS shows you out past it. Nothing picked: Mayport when in view, else GPS position, else nearest inlet. With Home port off, the line is the best water on screen with no run out (only which end it starts from looks at the port). | Home port first. |
| Run out water | 12 ft, or 6 ft within 3 nm of an inlet point (the ~0.5 nm depth grid reads dredged channels shallower than they are). Inlet points sit on water the grid reads as 7 ft+ (`js/inlets.js`; Marco's was on land) | |
| Dead-end inlets | When no stop can be reached from the start over that water (Key Largo, Crystal River, Cedar Key on the current grid): Auto with nothing picked tries the next 5 nearest inlets and says "<inlet> has no deep-water route out to this water, so the line starts from <other>"; a picked inlet or your position says "No deep-water route from <inlet> …" | The card used to say "Line length is too short for any stop", which sent people to the wrong slider. |
| Export | GPX `<rte>` for Garmin chartplotters; Terms link next to Save/Share | |

### Three wahoo depth numbers, and why they differ

People comparing files see three ranges for wahoo off NE Florida. They answer different questions:

- **Route waypoints: 120-300 ft, prefer 150-250 ft** (`js/route.js`). Where to put the trolling line: the Jacksonville captain band on the ledge.
- **Plan my trip, trolling plan: bottom about 110-200 ft, core 120-140 ft** (`data/tackle.json`, NE wahoo entries). The bottom depth captains report when they hook up, from their own trip write-ups.
- **Hot spot rules: best 150-600 ft, hard max 6,000 ft** (`data/hotspot-rules.json`). Where the habitat model says wahoo can be anywhere in the region, including past the ledge on the Gulf Stream edge.

High-speed troll speed for NE Florida is written as **about 12-18 knots** (hot spot text and the trolling library); other regions keep the numbers their own captains report (Southeast 14-20, Panhandle 14-18). Slow trolling with planers or rigged baits is about 6.5-9 knots.

### Line settings menu (PR #19, fixed 2026-12-20)

A **⚙** button on the route card's top row (next to GPX) opens the Line settings in one tap; the card body also has a
**⚙ Line settings** row. Closed by default, it holds every adjustment so the card stays simple. While a picker is open or
a slider is held, the card waits to redraw so the choice isn't lost when the map moves.
Defaults match the rules above; a "changed" tag shows on the button when anything differs, and **Reset to defaults** appears.
Settings are saved on the device.

| Setting | Options | Default |
|---|---|---|
| Pattern | Straight / S-turns | as saved (S-turns optional) |
| S-turn size | Tight 15°, 0.25 nm; Standard 20°, 0.5 nm; Wide 25°, 1 nm | Standard |
| Home port | On: plan from the inlet (Leaving from), dashed run out shown. Off: just the line, the best water on screen within Max from port, no run out | On |
| Count the run from | Port (the **Leaving from** button under it changes the ramp, marina or inlet for the whole app) or GPS (always from the boat) | Port |
| Waypoint depth | Auto (each fish's own band, wahoo 120–300 ft) or one fixed band for the whole line (60–120 up to 600–1500 ft); legs keep a safety margin like wahoo's 120 → 110 ft | Auto |
| Max from port | Auto (60 nm, stretch to 100) or 20–150 nm | Auto |
| Line length | auto (about a fifth of the view, 12–30 nm), or 5–100 nm (short lengths pull stops closer so there are still 2+) | auto |
| Stops | Auto or 2–10 (one stop is not a line) | Auto |

A fixed waypoint depth overrides the wahoo band for that line only; Auto always goes back to the rules above.

The wahoo band is a route override in `js/route.js` (`BAND_OVERRIDES`), separate from the wahoo depth values in
`data/hotspot-rules.json` that drive the heat map. Keep both in mind when changing either.

### The wahoo advice check (summary)

Advice from a Jacksonville captain: about 77 °F, 120–300 ft, near snapper structure, troll an S-pattern.
- 120–300 ft: holds for NE Florida (high). Keys shallower (90–150 ft reef edge), Panhandle deeper and FADs, SE Florida 80–400 ft.
- S-pattern: holds (high), about 20° swing within ~2 nm of the drop; one high-speed dissent prefers a straight track.
- Near snapper structure: holds (medium) in NE Florida and the Keys.
- 77 °F: warm edge for NE Florida; aim for 72–77 °F with a break over structure. The break matters more than the exact number.

Full library: project files `trolling/trolling-library.json` and its README.

### When changing the planner

Run both checks:

- `node dev/route-check.mjs`: the planner alone (`js/route-plan.js`) with the app's bilinear depth: random routes with the
  widest S-turns and tight length limits, no wahoo waypoint (TURN points too) outside 120–300 ft, no leg sample under
  110 ft at 0.01 nm spacing, nothing over the length limit, no inlet in the line, mixed fish, S-turns at close spacing,
  long lines with detours (one direction, a hot spot stop).
- `node dev/route-app-check.mjs` (`--verbose` for one line per view): the real `js/route.js` on a stub map with the app's
  `depthAt` and `buildLedge`, synthetic wahoo-like hot spots (45–95 in 100–1,200 ft) and synthetic breaks, over the
  Atlantic, Keys, SW Gulf, Big Bend, Panhandle and the Bahamas edge, straight and S-turns, home port on and off, long
  lines, closed areas and dead-end inlets. It fails on any waypoint outside 120–300 ft, any leg sample under 110 ft at
  0.01 nm, S-turns picked but neither drawn nor explained, a line with no hot spot stop, a stop in a Bahamas box or a
  closed area, fewer than 2 stops, doubling back, a line over its length, a dead-end inlet with no fallback or message,
  or an inlet point on land.

2026-12-21 numbers (before → after the back-check fixes): TURN points outside 120–300 ft 11 → 0 (8 → 0 past 400 ft),
S-turns picked but not drawn 21 of 56 → 0, lines with no hot spot stop 15 → 0, lines in a Bahamas box 5 → 0, stops in a
closed area 5 → 0, lines doubling back 2 → 0, dead-end inlets handled 1/9 → 9/9, inlet points on land 1 → 0.

Then check in headless Chrome off Mayport with live data. Bump the settings key in `js/route.js` if saved slider values
would no longer make sense.

## Refresh button and "Updated" line

The round arrow on the route card (and on Top spots, the top label and the Maps menu) is one shared action, `refreshAll()`
in `js/app.js`: ask the site for newer satellite data, reload breaks and the Gulf Stream, score the hot spots again, and
re-plan. On the route card and Top spots the tap also moves the line or list to the view on screen; from the label and
the Maps menu they stay where they were. The button is icon only with a tooltip. The card then says what happened (new data, nothing newer
yet, or no signal and recalculated from saved data). Under the title, "Updated 5:20 PM · temps 2 h old" gives when it was
last worked out and the age of the water temps used (the age of the cloud fill when that is most of the picture).
"Last refreshed" (opened label, Maps menu) is the last time the site itself answered, by a tap or the 10-minute check.

A refresh can only get what the data job has published. GitHub skips many of its runs, so gaps of several hours happen
(Dec 23, 2026: nothing between 1:16 AM and 9:01 AM Eastern). Check: `node dev/freshness-check.mjs --part buttons`.
