# Cards: which ones may share the screen

Samuel (Dec 21, 2026): "Don't allow cards to pile up on top of each other. Go through the cards and allow or not
allow them open together; only ones that are useful together should open together."

All the rules live in one file, `js/cards.js`. It watches each card's `hidden` attribute (plus a `cardopen` event that
Top spots and the route card send when you open them yourself), so the modules that own the cards only need two small
hooks: `topSpots.isOpen / setOpen(v)` and `route.isOpen / fold() / unfold()`.

## The cards

| Card | Where | What it is |
|---|---|---|
| Side sheets | beside the rail | Layers, Search, Views, Plan my trip, Long trip, Fishing piers, Rigs, Guides, Boat checklist, Float plan, Best ramp, Fish to target now, My spots, Tides and solunar, Download this area, Install the app, Leaving from |
| Rules sheet | middle | Fishing rules: pick a fish, see if you can keep it, official pages |
| Fish on! | bottom | Catch log sheet |
| Today, Anchor alarm | bottom middle | Marine forecast card; anchor alarm settings. Same rules as the rules sheet |
| Tap card | bottom middle | What's at the spot you tapped (`#info-sheet`) |
| Top spots | bottom left | Best spots list for the fish on the map (folds to its title line, X closes it to a chip) |
| Route card | bottom right | Trolling route (folds to its one-line header) |

The ramp banner (after Best ramp > Show on map, or a tap on a fish in Fish to target now) and the Views undo bar sit at the bottom middle. Top spots and the route card are lifted above them when they share a column, and the ramp banner steps aside while a side sheet is open. On a phone or upright tablet, where the banner shares a column with Top spots, Top spots folds while the banner shows and opens again when you Clear it.

A planned trip that changed gets its own line (`#trip-bar`, js/tripbar.js) on top of the weather line, under the same rules.

The weather line that shows once a day at the bottom of the map (`.td-bar`) steps aside while any sheet or the ramp banner is open. While the Go To or man
overboard bar is up, every sheet and side panel starts below it (`--goto-b`, set in js/goto.js), so the X and the top
rows stay in reach. Check: `node dev/cards-rigs-check.mjs`.

Menus (Maps, Tools, Me, Pin, Settings) already close when anything else is tapped. The measure box sits at the top and
isn't part of these rules.

**On a phone held upright** Top spots and the route card are folded into one line on the bottom bar and open from there, one at a time ([UI-CHECK.md](UI-CHECK.md#the-phone-screen)).

## Which pairs may be open together

| | Side sheet | Rules / Fish on! | Tap card | Top spots | Route card |
|---|---|---|---|---|---|
| **Side sheet** | no, one at a time | no | only Layers or Search, and only with 560 px of map beside the panel (the tap card moves next to it); otherwise the one opened first closes | folds while the sheet is open | folds while the sheet is open |
| **Rules / Fish on!** | no | no | no (Fish on! from the tap card replaces it) | folds | folds |
| **Tap card** | see left | no | | folds while the tap card is open, hidden if still under it | folds while the tap card is open, hidden if still under it |
| **Top spots** | | | opening it yourself closes the tap card | | yes when side by side; when they would overlap (phone, upright tablet), opening one folds the other |

**Desktop is roomier** ([UI-CHECK.md](UI-CHECK.md#one-arrangement-per-screen)): panels are down the left and the tap card down the right, so any sheet may stay open beside the tap card
when 320 px of map is left between them, and Top spots stays open beside it. The route card waits when there isn't room for all three.
When there is no room, the one you just opened stays. On a phone, Top spots and the route card are hidden while a sheet is open.

**No card touches the red Man overboard button**, on any screen: cards get shorter instead (`stack()`). Under an open sheet or menu the button moves clear of it: [UI-CHECK](UI-CHECK.md#one-arrangement-per-screen).

Why these pairs:

- **Layers or Search + tap card:** you switch a layer on and tap again to read it. On a tablet held sideways there is
  room, so both stay. Upright or on a phone there isn't, so the panel closes.
- **Top spots + route card:** you pick a spot and see the line through it. On the tablet held sideways they sit in
  opposite corners. In one column (upright tablet), Top spots sits right above the route card so both title
  lines stay reachable, and only one is open at a time.
- **Everything else** covers the map or the same corner, so it's one at a time.

Starting a Go To also folds Top spots, and cards stay below the Go To bar.

"Folds" means the card shrinks to its title line. Whatever the rules folded opens again on its own when the sheet or tap
card that covered it closes. A card you folded or closed yourself stays that way.

## Tap card size

The tap card is never taller than 60% of the screen; the rest scrolls inside it. On a phone it opens at 42% and grows to 76% with its handle or when you scroll. If it would cover the spot you tapped
(or the top spot you jumped to), the map slides up so the spot sits above the card (sideways on a desktop or a phone on its side, where the card is on the right). This is checked again when the card grows as the fish text loads in, and after rotating.

## Essentials first, "See more" for the rest

Samuel (Dec 24, 2026): keep it simple, show what matters, and put the rest behind **See more**. Nothing is deleted.
Every card and sheet uses the same fold, `moreHTML()` in `js/more.js` (styles: `.more` in css/app.css).

- **In view:** the title, up to three facts, about 40 words, and one main button.
- **Never folded:** warnings, closed areas and seasons, open or closed now, how old the data is, "not for navigation".
- **Under See more:** everything else, under short headings. One See more per card.
- **Sizes:** box widths in `em`, so they grow with the text. Lines stop at 70 characters. No text under .85rem. Look at
  1280x800, 800x1280, 393x852, 853x533 (tablet with text at 150%) and 262x568 (phone with text at 150%).

- **A row that opens** says what is inside in one small line under its title, so nobody has to open it to find out: `<summary><span>Title <small>line</small></span></summary>`.
- **Everything that opens also shuts**: X, Escape or Back, and a second tap on the row. Check: `node dev/folds-check.mjs`.

## Tap card contents

Built by `showInfo` in js/app.js; the fish part by `js/fishcard.js`, the same for offshore and inshore fish.

1. The place name or position, then depth, water temperature and bottom temperature. Under clouds the water
   temperature says how old the temp shown is.
2. Warnings for the spot, such as steep bottom where the depth can be well off, or the satellite map and the nearest buoy disagreeing on water temperature.
3. Each picked fish: score, season, closed or "Read NOAA's terms first" (red), confidence, warnings, then one line each
   for **Why here**, **Look for**, **How** (only when a sourced line is written for this area or month) and **Use** (rig
   and bait, with a button to the drawing). **Rules: size, bag, season** is its own row and its title shows open or closed.
4. **See more** under the fish: Why this spot, How to catch it, Season and where to look, What it eats.
5. **More about this spot:** the reef or wreck, tide, buoys and how the depth was made. With no fish picked, the reef
   part sits right on the card.
6. Buttons that stay at the bottom while the card scrolls: **Go to**, **Save spot**, **Log catch**, **Share**.

On a phone the fish, its score and any closure (3) come before the depth and temperatures (1), so they show without scrolling (`.sc-now`).
When the screen turns, or the map jumps to a spot, the map moves so the spot stays in sight. Drag the map yourself and it stays where you put it.

With several lines to choose from, one written for this area comes first, then one that names the month.

## Top spots contents

Name, run and score per spot; why number 1 beats the next one. Five spots, three on a phone. The other reasons, the color
scale and what the stripes mean are under See more. When a higher score sits lower in the list, one line says why (up to 3 points apart is a tie).
A fish with special rules says so above the list. **Take (fish) off the map** is the last line.

## Water temp legend

The water temperature legend, the 7-day date chips, Single pass / Cloud-free and the color range (Adjust colors) sit
in the **Colors and dates** fold, right under the satellite picture that is on in Layers. The fold is closed by default. Tap its header to hide it;
the app remembers that on the device (`hotspot.layers.satfold.v1`). `js/panel.js` supports this with `item.attach`: a live
element kept under its row through every redraw.

## Water temp label

On a phone and an upright tablet it sits under **Leaving from**; sideways, between that button and the position box.

The label at the top of the map (`#sat-badge`, js/satellite.js) shows its full line on opening, slides in to a small
button after 6 seconds on screen, opens into a box when tapped, and folds with X. The button always keeps the picture's
age and turns amber at a day old or more; the refresh button (round arrow) is always beside it. On a phone, opening the box folds Top spots until you close it. When clouds hid at least half the water, the
button gives the typical age of the older readings, not the picture's. The box has the **Show cloud gaps and their age** switch (the
same layer as in Layers). An opened box folds when a card or sheet would cover it, and opening it closes a tap card it
would sit on (phone). Why: Samuel (Dec 23, voice). Test: `node dev/gaps-check.mjs`.

## Testing

A Playwright walk at 1280x800, 800x1280 and iPhone 15: pick wahoo, open the route card, jump to top spot 1, close the
tap card, open Layers and tap the map, open Plan my trip, the rules and Fish on!, and check what's open after each step.
