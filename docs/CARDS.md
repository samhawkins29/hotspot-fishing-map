# Cards: which ones may share the screen

Samuel (Dec 21, 2026): "Don't allow cards to pile up on top of each other. Go through the cards and allow or not
allow them open together; only ones that are useful together should open together."

All the rules live in one file, `js/cards.js`. It watches each card's `hidden` attribute (plus a `cardopen` event that
Top spots and the route card send when you open them yourself), so the modules that own the cards only need two small
hooks: `topSpots.isOpen / setOpen(v)` and `route.isOpen / fold() / unfold()`.

## The cards

| Card | Where | What it is |
|---|---|---|
| Side sheets | beside the rail | Layers, Search, Views, Trip prep, Long trip, Fishing piers, Rigs, Guides, Boat checklist, Float plan, Best ramp, Fish to target now, My spots, Tides and solunar, Download this area, Install the app |
| Rules sheet | middle | Fishing rules: pick a fish, see if you can keep it, official pages |
| Fish on! | bottom | Catch log sheet |
| Today, Anchor alarm | bottom middle | Marine forecast card; anchor alarm settings. Same rules as the rules sheet |
| Tap card | bottom middle | What's at the spot you tapped (`#info-sheet`) |
| Top spots | bottom left | Best spots list for the fish on the map (folds to its title line, X closes it to a chip) |
| Route card | bottom right | Trolling route (folds to its one-line header) |

The ramp banner (after Best ramp > Show on map, or a tap on a fish in Fish to target now) and the Views undo bar sit at the bottom middle. Top spots and the route card are lifted above them when they share a column, and the ramp banner steps aside while a side sheet is open. On a phone or upright tablet, where the banner shares a column with Top spots, Top spots folds while the banner shows and opens again when you Clear it.

The Today card that opens by itself once a day stays shut when something else is already open. While the Go To or man
overboard bar is up, every sheet and side panel starts below it (`--goto-b`, set in js/goto.js), so the X and the top
rows stay in reach. Check: `node dev/cards-rigs-check.mjs`.

Menus (Maps, Tools, Me, Pin, Settings) already close when anything else is tapped. The measure box sits at the top and
isn't part of these rules.

## Which pairs may be open together

| | Side sheet | Rules / Fish on! | Tap card | Top spots | Route card |
|---|---|---|---|---|---|
| **Side sheet** | no, one at a time | no | only Layers or Search, and only with 560 px of map beside the panel (the tap card moves next to it); otherwise the one opened first closes | folds while the sheet is open | folds while the sheet is open |
| **Rules / Fish on!** | no | no | no (Fish on! from the tap card replaces it) | folds | folds |
| **Tap card** | see left | no | | folds while the tap card is open, hidden if still under it | folds while the tap card is open, hidden if still under it |
| **Top spots** | | | opening it yourself closes the tap card | | yes when side by side; when they would overlap (phone, upright tablet), opening one folds the other |

Why these pairs:

- **Layers or Search + tap card:** you switch a layer on and tap again to read it. On a tablet held sideways there is
  room, so both stay. Upright or on a phone there isn't, so the panel closes.
- **Top spots + route card:** you pick a spot and see the line through it. On the tablet held sideways they sit in
  opposite corners. In one column (phone, upright tablet), Top spots sits right above the route card so both title
  lines stay reachable, and only one is open at a time.
- **Everything else** covers the map or the same corner, so it's one at a time.

"Folds" means the card shrinks to its title line. Whatever the rules folded opens again on its own when the sheet or tap
card that covered it closes. A card you folded or closed yourself stays that way.

## Tap card size

The tap card is never taller than 60% of the screen; the rest scrolls inside it. If it would cover the spot you tapped
(or the top spot you jumped to), the map slides up so the spot sits above the card. This is checked again when the card grows as the fish text loads in, and after rotating.

## Tap card contents

The fish part of the tap card (offshore and inshore fish alike) leads with the score, "Why here" and "Holding it back". Warnings (cold stress, red tide,
closed area, closed season when planning another month, permit notes such as the HMS permit for wahoo) stay in view. Everything else folds:
**Season, food and how to fish** (nearest structure, season story, notes, forage, method, release, caveats, and what the
confidence level means) and **Rules: size, bag, season**, whose title still shows *Open now*, *Closed now: release only* or *State and federal waters differ* (same checks as the block inside, `rulesStatus` in js/fishrules.js).
The FWC/NOAA confirm line stays at the bottom of the card. Under clouds the water temp line says "cloudy here, last clear
reading 29 h ago" so it doesn't look like it disagrees with the top label.

## Water temp legend

The water temperature legend, the 7-day date chips, Single pass / Cloud-free and the color range (Adjust colors) sit
in the **Colors and dates** fold, right under the satellite picture that is on in Layers. The fold is closed by default. Tap its header to hide it;
the app remembers that on the device (`hotspot.layers.satfold.v1`). `js/panel.js` supports this with `item.attach`: a live
element kept under its row through every redraw.

## Water temp label

The label at the top of the map (`#sat-badge`, js/satellite.js) shows its full line on opening, slides in to a small
button after 6 seconds on screen, opens into a box when tapped, and folds with X. The button always keeps the picture's
age and turns amber at a day old or more; the refresh button (round arrow) is always beside it. On a phone, opening the box folds Top spots until you close it. When clouds hid at least half the water, the
button gives the typical age of the older readings, not the picture's. The box has the **Show cloud gaps and their age** switch (the
same layer as in Layers). An opened box folds when a card or sheet would cover it, and opening it closes a tap card it
would sit on (phone). Why: Samuel (Dec 23, voice). Test: `node dev/gaps-check.mjs`.

## Testing

A Playwright walk at 1280x800, 800x1280 and iPhone 15: pick wahoo, open the route card, jump to top spot 1, close the
tap card, open Layers and tap the map, open Trip prep, the rules and Fish on!, and check what's open after each step.
