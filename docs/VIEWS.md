# Map views (Views button on the left rail)

One tap sets the map up for a kind of fishing: base map, which layers are on, and which fish the hot spots show.
Users can also save their own views. Code: `js/views.js` (presets, saved views, sheet) and `viewState()` /
`applyViewState()` in `js/app.js`.

## How a view works

- A preset sets every layer in its managed list on or off (depth lines, depth colors, reefs, hard bottom, reef zones,
  water temp, water color, weedlines, temp breaks, Gulf Stream, bottom temp, trolling route, cobia beach run) and picks the fish.
  It leaves alone: opacity sliders, waypoints, the cloud gaps layer, GPS, the Day/Night/Sunlight look, screen-on, route line settings
  and where the map is.
- Fish for "Bottom fish the reefs" and "Inshore" are picked when tapped: the top 3 for where the map is centered this
  month (season weight 0.75+ "peak", else 0.5+ "fair"), from `data/hotspot-rules.json` seasons. So the same preset
  picks different fish off Jacksonville and off the Keys. Season here means *when the fish are around*, not legal season.
- A saved view stores the base map, chart-on-top amount, every layer's on/off and opacity, the fish, and the map spot
  and zoom. Opening it goes to that spot. Saved in `localStorage` key `hotspot.views.v1` on the device (works offline,
  not synced between devices). Saving with a name that exists replaces that view.
- After any view is applied, a toast offers **Undo** (back to the map as it was) for 7 seconds.
- **Views turn off like a switch** (Dec 20). The view you used is marked "On · tap to turn off" on its card, and its pin
  on the rail lights up. Tap it again (card, pin or Search) and the map goes back to how it was before the view: only
  the layers, fish, base map and chart-on-top amount the view changed and that are still the way the view left them.
  Anything you changed yourself since stays. Switching straight from one view to another and then turning it off goes
  back to the map before the first one. The map does not move back. Which view is on (with the map before and after)
  is kept in `localStorage` key `hotspot.views.active.v1`, so it survives the app reloading. The put-back logic is
  `restoreState()` in `js/restore.js`, checked by `node dev/toggle-check.mjs`.

## Presets and why

Layer choices follow the hot spot rule weights (`weights` in `data/hotspot-rules.json`) and the trolling library.

| Preset | Base | Layers on | Fish | Why (rules weights) |
|---|---|---|---|---|
| Troll for wahoo | Chart | Depth lines, reefs, water temp, temp breaks, Gulf Stream, route | Wahoo | sst 0.30, front 0.20, slope 0.20, struct 0.10, chl 0.10. Ledge breaks in 120-300 ft are the Jax setup (ROUTE.md). |
| Troll blue water for mahi | Chart | Depth lines, water temp, water color, weedlines, temp breaks, Gulf Stream, route | Mahi | sst 0.35, chl 0.25, front 0.20, struct 0.00; weedlines hold mahi. |
| Kingfish nearshore | Chart | Depth lines, reefs, water temp, water color, temp breaks, route | King mackerel | sst 0.35, front 0.20, chl 0.20, struct 0.15; route band 30-150 ft. |
| Bottom fish the reefs | Chart | Depth lines, depth colors, reefs, hard bottom, reef zones | Top 3 reef fish in season here | Reef fish: struct ~0.50-0.55, depth ~0.40, sst 0.05, chl 0. |
| Inshore: sheepshead, flounder, trout | Satellite photo, chart 40% on top | Reefs (jetties, rubble) | Top 3 of sheepshead, southern/gulf flounder, seatrout, redfish in season here | Inshore: depth 0.40, sst 0.40, struct up to 0.35; chlorophyll is not used inside 66 ft. Photo shows oyster bars, channels and jetties. |
| Cobia run | Chart | Depth lines, reefs, water temp, cobia beach run | Cobia | struct 0.45, sst 0.40; beach-run band for sight fishing. |
| Just the chart | Chart | Depth lines, reefs | none (hot spots off) | Clean reset. |

## Pinning views to the rail

Each view card has a small **+** in its corner that pins it to the left rail as its own button (📌 when pinned; tap
again to unpin). The rail's **+** button lists views and tools to pin and the pins you have. Pins live in
`localStorage` key `hotspot.rail.pins.v1` (`js/rail.js`), up to 8. Short rail labels for presets: `PRESET_SHORT`,
icons: `PRESET_ICONS` in `js/views.js`.

## Changing presets

Edit `PRESET_VIEWS` in `js/views.js`. Keep layer ids to the `MANAGED` list, keep the `why` line to one or two short
sentences in angler language, and update the table above. Bump `VERSION` in `sw.js`.
