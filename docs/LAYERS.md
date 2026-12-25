# Map layers: drawing order, one picture at a time, the Layers list

Samuel (Dec 24, 2026): "Make sure we have layering proper so we can toggle these things on and off. We want to make it
simple for everybody." Every layer keeps its own switch. The app takes care of what goes on top of what.

## Drawing order

One list, `STACK` in `js/stack.js`, bottom to top:

| Group | What is in it |
|---|---|
| base | photo, chart (or the sharp chart's shading, land and zones, `enc-*`), roads |
| pictures | Bottom depth, water color, water temperature, bottom temperature, cloud gaps |
| relief | Shaded relief, depth highlight: no full color of their own, so they can lie over any picture |
| areas | hard bottom, fish havens, 1963 grounds, Gulf Stream tint, closed areas |
| fish | hot spot colors, cobia band, weed |
| weather | radar |
| (sharp chart) | its lines, dangers, buoys and words, `encm-*`, just below the depth lines, so no color hides them |
| lines | depth lines, area outlines, sea height, Gulf Stream edge, breaks, trolling route, warning outlines |
| labels | names, depths, arrows (when two collide the higher one in the list is kept; towns give way first) |
| marks | reef dots, hot spot rings, catches, waypoints, route stops, Top spots numbers |
| tools | ramp pick, shared spots, day plan stops, download box, measure, the tapped spot |
| boat | anchor circle, Go To line, your boat, man overboard mark |

`keepStack()` moves any layer that is out of place, so it does not matter which file adds a layer, or when.
Before this, hot spot colors covered the depth lines, and reef dots and Top spots numbers could cover your boat.

## One picture at a time

Water temperature, water color, bottom temperature and Bottom depth each color the whole map, so two at once only make
mud. Turning one on turns the others off (`PICTURES`, `switchPicture()`). Turning it off brings back the picture you had
before the first switch; turn that one off too and there is none. This is remembered after a restart. Shaded relief,
lines, areas and dots can be on with any of them. While fish hot spots show, the picture fades to 45% (Bottom depth to 75%).

A saved view or old setting with two pictures on keeps one: the first that is on of bottom temperature, Bottom depth,
water color, water temperature (water temperature is on by default, so any other was picked on purpose).

A tap still reads the water temperature and the bottom temperature, whichever picture is showing.

## The Layers list

`PANEL_GROUPS` in `js/app.js`: **Color the map** (the four pictures, one at a time), **Edges and currents**,
**Depth, reefs and waypoints**, **Fish hot spots**. Rows stay where they are when you switch them. Fish havens and the
1963 grounds wait behind **More** (`PANEL_RARE`) until they are on or you search for them. A picture that is on shows its
color key under its row; satellite dates and colors are in the **Colors and dates** fold.

## Adding a layer

1. Put its map layer id in the right group of `STACK`. Until you do, it is drawn on top of everything but your boat.
2. If it colors the whole map, add its row id to `PICTURES` too.
3. Put its row id in `PANEL_GROUPS`, and in `PANEL_RARE` if few people need it.
4. If a map view should use it, or should turn it off, add it to `MANAGED` and `LABELS` in `js/views.js` ([VIEWS.md](VIEWS.md)).
5. `node dev/layers-check.mjs` turns every layer on and fails if one has no place.
