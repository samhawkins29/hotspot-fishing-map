# The left bar and its menus

Samuel (Dec 24, 2026, voice): check the whole interface against everything we have added, add a second tools button on
the side if it needs one, and "make sure that it's organized correctly and nicely and seamlessly".

By then Tools held 21 rows and was two screens tall on the tablet, and **Man overboard was below the fold**. So Tools was
split in two, and every row now has one home. The question each button answers:

| Button | It answers | What is in it |
|---|---|---|
| Search | Where is it? | Fish, layers, plan and tools rows, views, places, reefs, my spots, coordinates |
| Maps | What is under everything? | Sharp chart (with its three switches), NOAA chart, Satellite, Today, one switch for roads, towns and state lines |
| Layers | What is drawn on top? | Color the map; edges and currents; depth, reefs and waypoints; fish hot spots ([LAYERS.md](LAYERS.md)) |
| Views | Set it all up for me | One-tap setups per kind of fishing, my saved views |
| **Plan** | What do I do **before I go**? | **Plan my trip** on top (it says what is planned), then **My trip on the map** (on or off); Weather and tides, Fish to target now, Boat checklist, Float plan, Rigs, Fishing piers; under **More**: Tides and solunar, Best ramp, Long trip, Download this area, Guides |
| **Tools** | What do I use **on the water**? | Man overboard (always first), Boat trouble, Fish on!, How was the trip? (once it is switched on), Fishing rules (right after a catch is when you need them), Trolling route, Measure distance, Follow me, Anchor alarm |
| **Map** (phones only) | The three above behind one button | Layers, Views and Maps as three tabs over the bar; it opens the one used last |
| Pins and + | My own shortcuts | Up to 8 fish, layers, views or rows |
| Me | What have I saved? | My spots, My catches, My map views, Load waypoints, pins, Install the app |
| Settings (gear, top right; on a phone a row in Me) | How does the app look and work? | Day / Night / Sunlight, GPS, Keep screen on, Helpful notes, Safety note, tips, terms |

## Rules

- **One home each.** Don't list the same thing in two menus. Search finds a row wherever it is and says which menu it is in.
- **The one exception is the blue position box** (on a phone, the numbers in the top bar)**.** With GPS on, a tap opens **Where you are**: Save this spot, Follow me, Head in. Its Follow me presses the
  Tools row, so there is still one switch. Samuel picked it (Dec 25, 2026, card tap) because these are wanted while the boat moves. Keep it to three rows.
- **Leaving from is on the map itself** (top left), not in a menu: it decides what every plan and list is about, and Samuel asked for it to be easy to switch (Dec 27, 2026). See [LEAVING.md](LEAVING.md).
- **A map layer goes in Layers**, never in Plan or Tools. That is why Temperature breaks left Tools (it was in both).
- **Man overboard is the first row of Tools**, in sight without scrolling on every screen held upright and on the tablet.
- **Plan and Tools fit the tablet without scrolling**, sideways (1280 x 800) and upright. If a new row breaks that, regroup.
- **Plan shows eight rows**, the eighth being the trip's own switch (Dec 31, 2026: "we need to be able to toggle the plan on and off simply"). Samuel found it clunky at twelve (Dec 24, 2026). A new Plan row goes under More, unless most people need it on most trips.
- **The inlet you picked is where you are.** Weather, tides, piers and the map on opening use it (`pickedInlet()`), GPS first; each has a way back to the middle of the map.
- Every menu has its name and an X at the top. Tapping the map or the same button again also closes it.
- One icon per meaning (js/icons.js). No colored emoji in the menus.
- On a phone the bar runs along the bottom; "+ Pin" is in Me there, because the five buttons fill the bar: Search, Map, Plan, Tools, Me (`js/map-tabs.js`).
- In a browser check, open Maps, Layers or Views with `pressMap()` from `dev/map-button.mjs`; it works on every screen.

## Adding a row

Put a `<button id="..." class="tm-item">` in the right group in `index.html`, with `data-kw` for extra search words. Search
and "+ Pin" find it by its id (`railTools()` in js/app.js). If a row moves, keep its id, or old pins stop working. If it goes
away, add it to `MOVED` in js/rail.js so a saved pin turns into whatever replaced it.

What left Tools on Dec 24: Temperature breaks (it is in Layers) and Save route as GPX (the GPX button is on the route card).

Check: `node dev/menus-check.mjs`. That every menu, sheet and fold also closes: `node dev/folds-check.mjs`.
