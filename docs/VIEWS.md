# Map views (Views button on the left rail)

One tap sets the map up for a kind of fishing: base map, which layers are on, and which fish the hot spots show.
Users can also save their own views. Code: `js/views.js` (presets, saved views, sheet) and `viewState()` /
`applyViewState()` in `js/app.js`.

## How a view works

- A preset sets every layer in its managed list (`MANAGED` in `js/views.js`) on or off and picks the fish.
  It leaves alone: opacity sliders, waypoints, the cloud gaps layer, GPS, the Day/Night/Sunlight look, screen-on, route line settings
  and where the map is.
- Each card has its name and one line. **See more** at the bottom of the sheet says why each view is set up that way and what it turns on. Each view has at most
  one full-color picture ([LAYERS.md](LAYERS.md)).
- On a phone, Top spots and the route card start folded when you turn a view on, so you see the map.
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

Layer choices follow the sourced fish guide (`data/fish-guide.json`; source names in brackets are its ids) and the hot
spot rule weights. Checked again on Dec 24, 2026 when the bottom depth, bottom temperature, currents, sea height, 1963
grounds and shaded relief layers came in.

Each view shows only what decides where you fish (Dec 24, 2026, Samuel: keep the views simple). At most one color picture
and two or three other things; anything else is a tap away in Layers.

| Preset | Picture | Also on | Fish | Why |
|---|---|---|---|---|
| Troll for wahoo | Water temp | Depth lines, breaks, route | Wahoo | Water of about 68-86°F [iccatwah2021]. Steep bottom [safmc_dw_hapc]. Color changes near the Ledge [josfc_club_wahoo_ledge_depth_temp]. Weights: sst 0.30, front 0.20, slope 0.20. The magenta glow is where a break crosses the ledge ([ROUTE.md](ROUTE.md)). |
| Troll blue water for mahi | Water color | Depth lines, weed, route | Mahi | Clear blue water with weed lines on it; 73% of angler-caught mahi in one study came with weed [farrell2014]. |
| Kingfish nearshore | Water temp | Depth lines, reefs, route | King mackerel | 68°F is the line that moves them [gsmfc_kgm]. Ledges, wrecks and hard bottom in 25-100 ft [joe_palermo_kings_structure_depth]. They eat schooling bait [saloman1983]. |
| Bottom fish the reefs | Bottom depth | Depth lines, reefs | Top 3 reef fish in season here | Ledges and hard bottom [bacheler2016, wall2014], rough natural bottom [bacheler2025], tall broken bottom [gsmfc_scamp]. Weights: struct ~0.50-0.55, depth ~0.40, sst 0.05. |
| Inshore: sheepshead, flounder, trout | none (satellite photo, chart 40% on top) | Reefs (jetties, rubble) | Top 3 of sheepshead, southern/gulf flounder, seatrout, redfish in season here | Oyster bars and creeks [fwc_sheepshead, fwc_tampa_guide], docks and creek mouths [cockerham_flounder_falling_tide], seagrass [asmfc_trout_habitat2025]: the photo shows them. |
| Cobia run | Water temp | Reefs, cobia beach run | Cobia | Most Florida tag signals came at 68-86°F [perkinson2018]. Captains check rays, and wrecks too [josh_jorgensen_cobia_cobia_manta, joel_brandenburg_cobia_gulf_wrecks]. |
| Just the chart | none | Depth lines | none (hot spots off) | Clean reset. |

**Mahi under clouds.** Clouds can hide most of the water color (Dec 16 to 22, 2026: 0 to 82% of the water off Jacksonville
had a reading). When less than half the water on screen has one, the view shows water temp instead and says so
(`standIn`). Water temp has no gaps, because older readings fill them.

**Not in any view, on purpose:**

- Bottom temperature: it matters for red snapper and triggerfish [serfs], but the shape of the bottom is the picture reef
  fishing needs most. A tap shows the bottom temperature in any view.
- Currents and sea height: no fish guide line depends on them, and the current model was up to 1 kt off between the Keys
  and Miami ([CURRENTS.md](CURRENTS.md)).
- Shaded relief: over Bottom depth it made the reef view muddy, and it only covers surveyed bottom ([RELIEF.md](RELIEF.md)).
- Hard bottom and the Gulf Stream: still counted in the hot spot scores, one tap away in Layers.
- Fish havens (where reefs may be built, not where they are) and the 1963 grounds (rough boxes, history).

## Pinning views to the rail

Each view card has a small **+** in its corner that pins it to the left rail as its own button (📌 when pinned; tap
again to unpin). The rail's **+** button lists views and tools to pin and the pins you have. Pins live in
`localStorage` key `hotspot.rail.pins.v1` (`js/rail.js`), up to 8. Short rail labels for presets: `PRESET_SHORT`,
icons: `PRESET_ICONS` in `js/views.js`.

## Changing presets

Edit `PRESET_VIEWS` in `js/views.js`. Keep layer ids to the `MANAGED` list, keep `shows` and `why` to one or two short
sentences in angler language, with a source for every fact, and update the table above. Bump `VERSION` in `sw.js`.
