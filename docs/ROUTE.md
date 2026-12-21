# Trolling breaks and trolling route

Code: `js/breaks.js`, `js/route.js` (layers, card, GPX), `js/route-plan.js` (planner), `js/inlets.js` (Florida inlets).
Checks: `node dev/route-check.mjs`. Fishing aid only, not for navigation.

## Trolling breaks

Lines where water temperature changes **3 °F or more within about 5 nm**, built every 2 hours from the latest SST
(`tools/sst_breaks.py` → `data/sat/breaks_latest.json`). Every whole degree is drawn, so a tight break shows as bunched lines.
The 77 °F line is dashed white. Breaks show in shallow water too; only the route applies depth rules.

## Trolling route ("wahoo line")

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
| **Wahoo waypoints** | **120–300 ft**, spots in **150–250 ft** along the ledge rank higher | Jacksonville captain advice, checked against forums and magazines (high confidence for NE Florida). The old line sat at 80–107 ft and was too shallow. |
| **Wahoo legs and S-turns** | **Never under 110 ft**, no shallow graze allowance | Safety floor; the 10 ft margin matches the depth grid's error vs the chart (p90 ~12 ft). |
| Other trolled fish | Waypoints in the fish's core band (`depth_ft.opt_min`–`opt_max` from the rules); legs at least halfway between `min` and `opt_min` (kingfish: waypoints 30–150 ft, legs 20 ft+) | Each fish keeps its own band, also when fish are mixed. |
| Wahoo near the ledge | When the ledge (100–300 ft shelf-edge drop, `js/ledge.js`) is in view, wahoo stops must be on it or within ~2 nm | The band alone also matched mid-shelf humps 15–27 nm inside the ledge (captain back-check 2026-12-20). |
| Out-of-season fish | A picked fish whose season here is under 0.5 does not set the line depth | An out-of-season kingfish pulled every wahoo stop to 50–107 ft. |
| No good spot, no line | If none of the picked fish has a hot spot (55+) in view, no line is drawn, even when breaks are on screen | Breaks alone drew a 67 nm mahi/sailfish line in December when nothing scored 40+. |
| One direction | Stops are ordered along the line from first to last when that is no more than 15% longer | The old order could double back past water already trolled. |
| Solid deep water | A stop counts only if most samples 0.5 and 1 nm around it (10 of 16) are at the leg floor or deeper | No lone deep pixels inside shallow water. |
| What's in the GPX | The trolling line only, first stop to last stop, starting at the end nearest the inlet. The run out from the inlet is drawn dashed with distance and bearing, and is **not** in the GPX points. | The owner runs out, then trolls the line. |
| Close to port | Auto: within 60 nm of the nearest inlet, stretching to 100 nm only when nothing good is closer. Fixed 20–150 nm options. Closer water ranks higher. | Fuel and time. |
| S-turns | About 20° each side, optional; narrowed or dropped where they would cross the floor | Captain and forum consensus; straighten on a hookup. |
| Start from | Auto: Mayport when in view, else GPS position, else nearest inlet (changeable under Line settings). With Home port off, the line is the best water on screen with no run out (only which end it starts from looks at the port). | Home port first. |
| Export | GPX `<rte>` for Garmin chartplotters; Terms link next to Save/Share | |

### Three wahoo depth numbers, and why they differ

People comparing files see three ranges for wahoo off NE Florida. They answer different questions:

- **Route waypoints: 120-300 ft, prefer 150-250 ft** (`js/route.js`). Where to put the trolling line: the Jacksonville captain band on the ledge.
- **Trip prep trolling plan: bottom about 110-200 ft, core 120-140 ft** (`data/tackle.json`, NE wahoo entries). The bottom depth captains report when they hook up, from their own trip write-ups.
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
| Home port | On: plan from the inlet (Start near), closer water ranks higher, dashed run out shown. Off: just the line, the best water on screen within Max from port, no run out and no Start near | On |
| Start near | Auto, My position, any inlet | Auto |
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

Run `node dev/route-check.mjs` (random routes with the widest S-turns and tight length limits: no wahoo waypoint outside
120–300 ft, no leg sample under 110 ft at 0.03 nm spacing, nothing over the length limit, no inlet in the line, mixed fish).
Then check in headless Chrome off Mayport with live data. Bump the settings key in `js/route.js` if saved slider values
would no longer make sense.
