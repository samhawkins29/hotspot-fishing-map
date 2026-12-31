# Map layers: drawing order, one picture at a time, the Layers list

Samuel (Dec 24, 2026): "Make sure we have layering proper so we can toggle these things on and off. We want to make it
simple for everybody." Every layer keeps its own switch. The app takes care of what goes on top of what.

## Calm when it opens

Samuel (Dec 24, 2026): "make sure we're not losing our simplicity." The app opens on the sharp chart with three things on
it: depth lines, reefs and wrecks, and your own waypoints. Water temperature, breaks, the Gulf Stream and everything else
are one tap away, off until you want them. What you turn on stays on the next time.

**The same day comes back.** Reopen the app and the fish, the piece of map and Follow me are as you left them (`js/resume.js`, key `hotspot.resume.v1`),
because Android closes web apps to free memory. A new day opens calm on your inlet, unless you were away under 6 hours (a night trip). The 6 hours is our
choice. A shared link or a newly picked inlet wins over the saved map.

- **A new layer is off by default**, and goes in a folded group unless most people need it on most trips.
- **Never turn off or fold away** closed areas, storm warnings or safety alerts to tidy up. The amber no-motor and pole-only water in Florida Bay
  and the Keys is one of these: a tint from zoom 9.5, outlines and words from 11 (`js/motor-zones.js`).
- People who already had the app get this once (`js/calm.js`, key `hotspot.calm.v1`): layers they had on go off. Their
  waypoints, saved views, fish, see-through settings and catches stay.
- **A switch that is on always shows something.** Reef and wreck dots thin out as you zoom out, they never all vanish
  (`js/dots.js`): each dot needs about 24 px of its own, named reefs and wrecks go first, and all of them show from zoom 9.
  Off Alabama, Mississippi, Louisiana and Texas they keep thinning to zoom 11 (about 14 px each): Alabama has 1,700 reefs side by side.
  From Dec 19 to 25 none showed below zoom 9, and the app opens at about 7 to 8, so the switch looked broken.
- Lines and dots thin out when you zoom out: the thin in-between depth lines start at zoom 11, small obstructions at 11,
  state roads at 9.5. Slope shading in Bottom depth is softer the farther out you are.

## Drawing order

One list, `STACK` in `js/stack.js`, bottom to top:

| Group | What is in it |
|---|---|
| base | photo, plain land and water (`chart-under`, seen only where a chart piece is late), chart (or the sharp chart's shading, land and zones, `enc-*`), roads, state lines |
| pictures | Bottom depth, water color, water temperature, bottom temperature, cloud gaps |
| relief | Shaded relief, depth highlight: no full color of their own, so they can lie over any picture |
| areas | hard bottom, fish havens, 1963 grounds, Gulf Stream tint, closed areas |
| fish | hot spot colors, cobia band, weed |
| weather | rain radar |
| (sharp chart) | its lines, danger outlines and words, `encm-*`, just below the depth lines, so no color hides them |
| lines | depth lines, area outlines (closed areas red; banks where you may not anchor amber, only off Alabama to Texas), sea height, Gulf Stream edge, breaks, trolling route, storm warning areas, lightning bolts |
| labels | names, depths, arrows (when two collide the higher one in the list is kept; roads and towns give way first, then state names) |
| marks | reef and pier dots, the sharp chart's dangers, lights and buoys (nothing of ours may cover them), hot spot rings, catches, waypoints, route stops, Top spots numbers |
| tools | ramp pick, shared spots, day plan stops, download box, measure, the tapped spot |
| boat | anchor circle, Go To line, your boat, man overboard mark |

`keepStack()` moves any layer that is out of place, so it does not matter which file adds a layer, or when.
Before this, hot spot colors covered the depth lines, and reef dots and Top spots numbers could cover your boat.

## One picture at a time

Water temperature, water color, bottom temperature and Bottom depth each color the whole map, so two at once only make
mud. Turning one on turns the others off (`PICTURES`, `switchPicture()`). Turning it off brings back the picture you had
before the first switch; turn that one off too and there is none. This is remembered after a restart. Shaded relief,
lines, areas and dots can be on with any of them. While fish hot spots show, water temperature and water color
fade to 45%.

A saved view or old setting with two pictures on keeps one: the first that is on of bottom temperature, Bottom depth,
water color, water temperature (it used to be on by default, so any other was picked on purpose).

A tap still reads the water temperature and the bottom temperature, whichever picture is showing.

## The Layers list

`PANEL_GROUPS` in `js/app.js`. Currents sits in the open group because Samuel could not find it in the folded one (Dec 31, 2026). First, always: **Weather now** (rain radar and storm warnings). Open: **Most used** (water temperature, currents, depth lines, reefs and wrecks, waypoints) and
**Fish hot spots** (the first five fish, the rest behind a button). Folded: **More about the water** (water color, breaks,
Gulf Stream, weed, bottom temperature, sea height) and **More about the bottom, and piers** (Bottom depth, shaded
relief, highlight a depth range, grass, oysters and marsh, hard bottom, piers, fish havens, 1963 grounds). Search finds a layer in any group. Rows stay where they are when
you switch them, and a group you opened stays open. A row's explanation is behind its ⋯. A picture that is on shows its
color key under its row; satellite dates and colors are in the **Colors and dates** fold.

## Adding a layer

1. Put its map layer id in the right group of `STACK`. Until you do, it is drawn on top of everything but your boat.
2. If it colors the whole map, add its row id to `PICTURES` too.
   If it is drawn for what is on screen, not as map tiles, give it `follows: true`, or switching it on shows the last place it drew.
3. Leave it off by default and put its row id in one of the two folded `PANEL_GROUPS`.
4. If a map view should use it, or should turn it off, add it to `MANAGED` and `LABELS` in `js/views.js` ([VIEWS.md](VIEWS.md)).
5. `node dev/layers-check.mjs` turns every layer on and fails if one has no place.
