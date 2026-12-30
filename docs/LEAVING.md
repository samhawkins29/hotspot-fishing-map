# Leaving from

Samuel (Dec 27, 2026): "We need to make it easier to toggle what dock you are leaving boat ramp marina inlet."

The button at the **top left of the map** says where the trip starts. On a phone it is the bar across the top. Tap it to switch to another boat ramp, marina or inlet. The last
five places are at the top as one-tap buttons. The same list opens from **Leaving from** in Plan my trip, Fish to target now and Best ramp.

Code: `js/leaving.js` (button, list), `js/inlets.js` (the choice). Data: `data/launches.json`, built by `tools/build_launches.py`.
Check: `node dev/leaving-check.mjs`.

## One choice for the whole app

| What | How it uses it |
|---|---|
| Top spots, Fish to target now, Best ramp | Runs count from the inlet the place goes out of (Top spots counts from you once GPS shows you out past the inlet) |
| Trolling route | Starts at the inlet the place goes out of, also when Mayport is on screen. The card's run is dock to inlet plus the run out, and Max from port counts from your inlet. From you once GPS shows you out past the inlet |
| Plan my trip, boat range check, float plan | Leaves from the ramp or marina by name, and its run to the inlet is added to the day |
| Weather, tides, piers, Head in, where the map opens | The inlet |
| Long trip | The inlet, when that trip can start there |

A change fires `inletchange`. If the new inlet is off the screen the map moves to it, so the map, the list and the weather are about the
same water. Nothing picked = the inlet nearest the middle of the map, as before.

**GPS on at home or at the dock** does not change where the trip starts (Dec 28, 2026). `outAtSea()` in `js/inlets.js` says when you are out: over 1 nm
seaward of the nearest inlet, on water. Rivers and bays don't count as out.

## The places

- **Boat ramps:** the 528 open ramps in `data/ramps.json` that reach an inlet by water ([RAMPS.md](RAMPS.md)).
- **Marinas:** 836 from the state's marina inventory (FWC, `Marinas_Florida`): recreational, public or private, in use, and within 40 nm by water
  of an inlet. Left out: condo, restaurant and home docks, military, commercial, sales and repair yards.
- **Inlets:** the ones in `js/inlets.js`. Someone at a dock that isn't listed picks the inlet they go out of.

FWC gives no guarantee that its list is complete or accurate, and last checked most marinas from 2014 to 2018. The list says to call ahead.
`seen` is the year for each one. We show gas only when FWC lists a public fuel dock with gas.

## The run from the dock to the inlet

By water on the same ~100 m grid as Best ramp, rough on purpose: it knows no bridge heights and no shoals. Before this, Plan my trip put a ramp with
the nearest inlet in a straight line; for 57 ramps that is not the nearest one by water (Bing's Landing got Matanzas, which is closed to boats).

- With nothing picked the button says **Nearest inlet**, because that is what the app uses.
- **Matanzas Inlet** is never offered for a ramp or marina, never used as the nearest inlet, and Head in never suggests it. **Nassau Sound** is offered last and shows its warning (`go_last` in `data/ramp-barriers.json`). **East Pass (Destin)** shows its warning but keeps its place: most Destin docks have no other way out.
- A ramp closed for work (`closedUntil` in `data/ramps.json`) stays in the list and says until about when.
- A place with more than one way out has **Going out** buttons, to choose another inlet.
- `open` in `data/ramp-barriers.json` holds four real channels the water outline leaves out (Canaveral Barge Canal, two at Key Largo and the end of
  the Port Largo canal), each with its source. Without them Titusville went around Merritt Island and Pennekamp went out Islamorada.
  Best ramp gets them the next time `tools/build_ramps.py` runs; its distances have not been rebuilt.

**Not checked:** each marina one by one. The ones with the longest detours were looked at. A wrong one shows as a run that is far too long.

## Alabama to Texas

Since 2026-12-30: 21 passes (`GULF_INLETS` in `js/inlets.js`), 274 ramps and 137 marinas (`data/gulf-launches.json`, built by `tools/gulf_ramps_2026_12/build_app.py`).
Check: `node dev/gulf-ports-check.mjs`. What was collected, from where, and what was left out: `tools/gulf_ramps_2026_12/README.md`.

- **Each side sees its own.** The line is 87.52 W. Out of Florida the lists offer Florida's places only, and out of the other states only theirs. Typing a name finds either. **Head in** is the one exception: it offers the closest
  pass on either side, because it is about getting back.
- **`INLETS` stays Florida only.** Scores, the trolling route and Long trip use it. Use `PORTS` or `portById` only where a place in another state is right.
- **No fish scores there yet**, and the screens say so ([WEST](WEST.md)).
- **The pass's warning is NOAA's Coast Pilot** (edition of Dec 27, 2026) in short. It shows when you pick the pass or a ramp behind it. Depths in passes change with every storm.
- **Every place says who listed it and when.** Louisiana and Mississippi ramps are from NOAA's current register; Alabama's are the state's (2023); Texas is the state's list (2025), without lanes or parking.
  The marinas come from older NOAA lists, some from before Hurricane Katrina, so their card says the list has no date and to call first.
- The run to the pass is by water on our own outline. It knows no bridges, locks or shoals.

**Not checked:** any ramp or marina one by one, or that it is open today.
