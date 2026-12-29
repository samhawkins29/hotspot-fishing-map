# Plan my trip (called Trip prep until Dec 2026)

Three steps: **1 Fish**, **2 My day**, **3 Get ready**. The first two are in [DAY-PLAN.md](DAY-PLAN.md). This page is about
step 3: float plan, boat checklist, saving the maps, one pack list for the trip, then each fish's gear folded under its name. For each fish the app builds a rundown for the trip: what to focus on, rods and reels,
rigs to tie (hooks, leaders, weights, line), bait and lures, what else people use, release gear and gear rules, and
the daily FWC/NOAA rules block for each fish, then a pack list and a "night before" list. **Print or save as PDF**
gives a compact two-column sheet: 2 pages for 1-2 fish, about 3 for 3-4 fish. Works offline.

Code: `js/tripprep.js` (sheet, rundown HTML, print), `js/tripprep-engine.js` (no DOM; builds the rundown).
Data: `data/tackle.json` (knowledge base), plus `data/hotspot-rules.json` (season by region and month, water temp,
depth, forage, technique notes, release tip) and `data/fish-rules.json` (limits, via `js/fishrules.js`).
Check: `node dev/tackle-check.mjs`.

## How it stays simple (Samuel, Dec 24, 2026: "it's clunky ... we need to be more streamlined")

- **Fish are picked for you** (`trip.auto`), and picked again when the inlet, month or kind of trip changes, until you tap a fish. Then they are yours.
- **Focus on** (`js/alsocaught.js`): what else boats after your first fish caught, and one way to try for both. Tap a fish to add it. [SCORING.md](SCORING.md#focus-on-what-else-one-trip-can-bring)
- **One inlet for the whole app** (`js/inlets.js`, `inletchange` event): the trip, Fish to target now, Best ramp and Long trip never ask twice.
- **Any screen can hand over a fish**: `new CustomEvent('plantrip', { detail: { fish: ['wahoo'], ramp } })`. It joins the fish you chose and replaces the ones we picked.
- **Folded, never gone.** "See more" is the shared fold (`js/more.js`). What you open stays open when the sheet is drawn again. Warnings, closed fish and the go / no-go call are never folded.
- **One line each until you open it** (Dec 29, 2026, after six additions in one day made step 1 more than three phone screens long). In view: where, when, what kind of trip, your fish, the go / no-go call,
  the stops. As a row that says what is inside: Add other fish, Focus on, Your box, Fish we left out, My boat, Drive to the ramp, Miles, Wash down, Save this trip, Pack list, each fish's gear.
  Miles opens by itself, and can't be shut, when the day is too long for your range or a long trip has more to say. **A new part of the plan starts as a row**: `<summary><span>Title <small>what is inside</small></span></summary>`.
- The checklist, float plan and offline sheet, opened from step 3, come back to step 3 when closed.

Check: `node dev/plan-check.mjs` (five screen sizes, also with 150% text).

## Plan > Rigs

The same rigs without a trip (`js/rigs.js`). Pick a fish, or **Every rig**, and open one to see its drawing, sizes, parts,
steps and sources; the knots are listed under them. It opens on the fish shown on the map, else the last one picked.
Nothing is stored in it: a rig added to `data/tackle.json` or the Rig Book shows up in both places. Sizes are shared.
Samuel asked for it on Dec 20: people should be able to "just pull up the app and go to rigs".

## The knowledge base (`data/tackle.json`)

Seeded once by `tools/tackle_2026_12/build_tackle.py` (2026-12-20). **The JSON is now the source of truth**: edit it
directly or with a reviewed patch script, then run the check. The seed script refuses to overwrite it.

| Key | What it holds |
|---|---|
| `setups` | Rod and reel outfits (15): rod, reel, line, leader, use, basis, sources |
| `rigs` | Rigs (60): parts to buy or tie, steps, when it shines, kind (bottom, live, troll, lure, float, surf, chum, bait), basis, sources |
| `profiles` | Shared tackle for fish that fish alike (reef_light, reef_heavy, deep, inshore, surf, shark, pelagic_troll) |
| `species` | One entry per fish in the hot spot rules (105). Names a profile and/or lists its own setups, rigs, baits, lures, focus, variations. Species fields replace the profile's |
| `release` | Release gear by fish group (reef fish: descending device and dehooker) |
| `gear_rules` | Hook and release-gear rules copied by hand from FWC (reef fish Atlantic/Gulf/Keys, sharks), with the date checked. The Keys text covers both coasts, because a Keys boat can fish either side |
| `night_before` | Prep notes by kind of fishing (troll, live, bottom, deep, inshore, surf); picked from the rigs a trip uses |
| `kinds` | The four "kind of trip" buttons and which fish groups they show |
| `compare` | Fish whose rigs get mixed up (kingfish and wahoo): a side-by-side table, and `rigs` (`tackle:<id>` or `book:<id>`) saying who each rig is for and what to change for the other fish. Depth and water temp rows are read live from `hotspot-rules.json`. A new kingfish or wahoo rig needs an entry here or the check fails |
| `trolling` | Copy of the project trolling library (speed, bottom depth, water temp, timing, spread) by region and month |
| `sources` | Every source id with type (agency, academic, magazine, project) and link |

**Basis.** Every setup, rig and fish is `sourced` (numbers come from the sources listed, read 2026-12-20) or
`estimate` (common Florida practice not yet tied to a source). Estimates show a "typical" tag and a note on the
fish. 27 of 105 fish are estimate-only today (bluefin, bigeye, mako, lionfish, rainbow runner, catfish and small bait
fish among them): no published rig was found for them, so none was drawn. Upgrade them by reading a source and changing `basis`.

**Every source is graded.** Each outside source id is also in `data/source-reviews.json` and gets an A to F grade from
`tools/grade_sources.py` ([SOURCE-RATINGS.md](SOURCE-RATINGS.md)). Trip prep shows the letter beside each link, under each rig and each fish.
A rig whose sources are all graded under C is tagged "thin source" and listed after the better sourced rigs (`gradedRig()` in the engine). Samuel's
Rig Book and our own research notes carry no letter. Not graded yet: the links inside `data/rigbook.json` and `data/rig-premium.json`.

**Dec 23, 2026 rig set.** `tools/rig_sets_2026_12/add_rigs.py` (applied once, refuses to re-run) added or rebuilt 20 rigs: `sword_rig` (4 setups),
`sword_night`, `ballyhoo_circle` (sailfish, white marlin, heavy), `pitch_spin`, `kite_bait`, `dredge`, `marlin_lure`, `marlin_pitch`, `marlin_live`,
`seabass_dropper`, `seabass_jig`, `cubera_lobster`, `spadefish_jelly`, `crab_freeline`, `flats_jig`, `tube_lure`, `tuna_live`, `african_chunk`,
`goliath_spin`, `jack_live`. A size or length its source doesn't give is left off the drawing. All the older sources were opened again the same day
(three would not open or are video). Leader sizes on four older lure rigs were not in their sources and were corrected or removed.

**Dec 24, 2026 seminar rigs.** `tools/genoun_seminars_2026_12/add_rigs.py` (applied once) added five of Capt. Mike Genoun's rigs from his filmed
seminars: `wahoo_plug`, `mutton_unclip`, `slow_pitch` (3 sizes), `grouper_weak_link`, `snowy_two_hook`. Lengths he doesn't give are left off.

**Never put limits here.** Size, bag and season come only from `data/fish-rules.json`; the check fails on limit-like
text. "Peak/fair/slow" in the rundown is when the fish are around (hot spot season), not legal seasons.

**Jig heads with bait.** FWC's reef fish hook rule doesn't mention jig heads. Where circle hooks are required, a reef fish rig or line with natural bait on a jig head says to use one with a circle hook, the safe reading.

**Season words match the map.** Hot month, Fair month, Slow month, Not around now and Uncommon here use the cut-offs in `js/hotspot-engine.js`.

**Gear rules are dated.** `gear_rules` was copied from the FWC gear rules and shark pages on 2026-12-20 (reef hooks read again 2026-12-25) and is shown
with "confirm with FWC". Re-check it when FWC changes reef fish gear rules, and update `checked`.

## Main sources

FWC gear rules, shark rules, fish handling and fishing basics pages; FWRI snook release study and Boca Grande tarpon
gear study; UF/IFAS descending device and tripletail notes; Florida Sportsman rigging articles (top 10 Florida rigs,
grouper rigs by the pros, high-speed wahoo, kite fishing, blackfin, Keys yellowtail, cobia jig, golden tilefish,
daytime swordfish, kingfish stingers, flounder, live bait rigging, Spanish mackerel, triggerfish, amberjack, redfish
baits, pompano jigs, mangrove snapper, tripletail, hogfish, black drum); In The Spread mahi tackle guide; and the
project's own NE Florida sheepshead, flounder and seatrout research and trolling library (project files). Only
facts (sizes, weights, methods) are used, in our own words; nothing is copied wholesale and no paid or no-reuse
source (FishTrack, Navionics, divespots) is used.

## Rig sizes

A rig in `data/tackle.json` can carry `sizes`: a list of `{ id, label, for, fish: [ids], parts: [...], basis, sources }`
plus `default_size`. Each size is a whole matched set (hook, leader, line, weight), not single knobs, so a choice
always makes sense. Trip prep shows the sizes as buttons above the parts; the starting size is the one whose `fish`
list has the fish, else `default_size` (`pickSize()` in `js/tripprep-engine.js`). A tap saves the pick for that
fish and rig in `localStorage['hotspot.tripprep.sizes.v1']` (`{ "fish:rig": sizeId }`, kept across trips, also copied
into the saved trip as `sizes`). Print and the pack list use the picked size. Rigs with sizes today: chicken,
knocker_heavy, grouper_slider, deep_drop_tandem, fishfinder, surf_dropper, live_flatline, kingfish_stinger, sword_rig, ballyhoo_circle, kite_bait, marlin_lure, marlin_pitch, crab_freeline, flats_jig, tuna_live, jack_live. The check
validates every size (fish, sources, default) and the picking order. Add sizes only from a source; never put limits
in them.

## Rig Book rigs (optional)

Samuel's [Rig Book](https://samhawkins29.github.io/Rig-Book/) (repo `samhawkins29/Rig-Book`, a rig diagram app for
Meta Ray-Ban Display glasses, phone and iPad) is the source of truth for these rigs. `tools/import_rigbook.py` copies
it into `data/rigbook.json` (with each part's "why" note and its source link) and copies its sourced swivel and
crimp-sleeve charts to `data/rig-sizing.json`. Re-run it whenever the Rig Book changes:

```
python3 -I tools/import_rigbook.py /path/to/Rig-Book && node dev/tackle-check.mjs && node dev/rig-art-check.mjs
```

- **Which rigs:** rigs whose Rig Book regions include `gulf`, `south-atlantic` or `florida-keys`, plus Samuel's own
  rigs (`origin: samuel`). Gulf rigs show in SW, Big Bend and Panhandle; South Atlantic rigs in NE, ECF, SE and Keys;
  Keys rigs in Keys and SE. Mid-Atlantic, Northeast, Pacific and Bahamas-only rigs are left out (38 of 61 come in).
- **Which fish:** the Rig Book's free-text targets map to our fish ids in `TARGETS` in the script; unmatched targets
  (barrelfish, blackbelly rosefish, "small reef fish") print when it runs. Samuel's Nomad DTX and slow pitch jig name
  no fish in the Rig Book, so `SAMUEL_TARGETS` holds what Samuel said (2026-12-20): DTX for wahoo and kings; the slow
  pitch jig is a blanket rig for almost any reef or bottom fish ("anything will hit it", a reaction strike), so it
  covers every `reef_bottom` fish except `SLOW_PITCH_SKIP` (goliath, lionfish, hogfish, spadefish, deep-drop fish),
  plus kings, blackfin and cobia. A rig still marked `guessed_fish` says so on its card.
- **What shows:** under each fish, "From the Rig Book" lists up to 3 rigs (`rigBookFor()` in the engine): Samuel's own
  first, then rigs where this fish is the main target, popular before captain before advanced. Each card has the Rig
  tappable drawing (see "Rig drawings you can tap" below) with each part's size beside it (blank where the Rig Book has
  no value yet), the knots, who it's from, notes, where sources
  differ, sources, and a **Step through in Rig Book** link. Print gets one line per rig with the known sizes. The pack
  list includes them.
- **Trust:** Rig Book rigs are Samuel's own curated content, so they are not graded like community tips. Researched rigs
  keep their source links and "sources differ" notes; captains get the no-endorsement line.
- **Left out:** the Rig Book's fish photos (keeps the rundown offline). Per-part notes show only in the tap card. Sentences with
  size, bag or season limits are dropped on import (limits come only from `data/fish-rules.json`); the check also
  scans `data/rigbook.json` for limit text.

## Rig drawings you can tap

Every rig, the trip prep rigs in `data/tackle.json` and the Rig Book rigs, is drawn by `js/rig-art.js` (styles
`css/rig-art.css`, colors `--ra-*` in `css/theme.css` for Day, Night and Sunlight). The line runs top (rod end) to
bottom with each part's name and size beside it; droppers hang off to the side. Hooks and weights are drawn bigger or
smaller with the size, and line gets thicker with its pound test, so changing the size changes the picture.

- **Tap a part or a knot** (the whole row is the tap target, 48 px or more): a card under the drawing (beside it on
  the tablet) says what it is, why it's used, a tip, how it's joined to the part above, and its sources. Rig Book
  parts also show the Rig Book's own "why it's on this rig" note with its source. Part above / Part below step
  through the rig; tap the part again or the X to close. Keyboard: Tab to a part, Enter.
- **Baits sit on their hooks.** A bait is drawn around the hooks that hold it, not below them: a baitfish runs from
  its nose hook down past each stinger (dorsal fin just ahead of the first stinger, tail below the last), a ballyhoo
  starts at its skirt or chin weight, and crabs, shrimp, chunks, squid, eels and soft plastics sit on the bend of the
  last hook or jig. A Rig Book rig that names its bait only in a hook's label ("Circle hook + live crab", or a
  live-bait stinger rig) gets that bait drawn too (`impliedBait()` in js/rig-art.js). Head assist hooks hang beside
  the jig below them. A lobster is drawn around both its hooks, a bait "hooked near the tail" hangs head down, and a hook that rides "just ahead of the bait"
  is drawn clear of it. `dev/rig-art-check.mjs` fails if a bait isn't drawn on its hook.
- **Joints read as joins.** A knot or crimp row is labeled by `jointWords()` ("attached with haywire twist",
  "crimped"); names that already say how the pieces join ("Hooked through the nose", "Threaded on") stay as written.
  The knot symbol sits at the bottom of its joint row and the part below is pulled up to touch it.
- **Cut list.** Under each drawing, `cutList()` lists every piece of line or wire below the main line: cut length =
  the finished `length` from the sources (data holds finished lengths only, as the source words them) plus the tag
  each end's knot guide gives (haywire, uni, palomar, non-slip loop, uni-to-uni, no-name 6 in; Albright, PR 10 in).
  Crimps, clinch, snell and others with no number say "a little". Threaded, sliding and clip joints add nothing.
  When only crimps or unmeasured knots are added, the line says "Cut a little longer than" the finished length.
  No source length: "Length not given by this rig's sources". Never fill a length without a source.
- **The text** lives in `data/rig-parts.json`: one entry per part type with variants picked from the part's label
  (an egg sinker, pyramid or bank sinker; a circle, J, treble or stinger hook; a jig head, bucktail or slow pitch jig;
  skirted lure, plug, tube...), plus knots, crimps, loops and clips and named knots (Bimini, FG, uni, Palomar,
  haywire...). Each cites FWC's fishing basics and gear pages, Florida Sportsman, In The Spread or the Rig Book's
  sizing charts. No limits ever go in it.
- **Size drop-down:** rigs with size options show "Size [Light ▾]" above the drawing. Each option is a whole matched
  set (`sizes[n].art`): main line, sinker, swivel, leader, hook and crimp together, in the order they sit on the line.
  Picking one saves it for that fish (as before) and redraws the rig.
- **Rig Book size sets:** a Rig Book rig can list `sizes` (in the Rig Book's rigs.json): each is a matched set
  named for its source ("combined" when it fills gaps from other sources), written as changes to the rig's parts and
  connections by index, with a `for` line saying whose setup it is. A changed part drops the rig's notes unless the
  set gives its own. `tools/import_rigbook.py` expands each into whole parts and connections in `data/rigbook.json`, with the rig
  as written first ("Full range (all sources)"). `bookRigSized()` in `js/tripprep-engine.js` picks the set (saved as
  `book:<rig id>` in `hotspot.tripprep.sizes.v1`, shared by every fish; Guides keep it for the visit). The check
  fails a size set whose numbers (with their unit) aren't in that rig's own Rig Book text, whose swivel has no
  rating or a chart example not rated above its line, whose crimp sleeve isn't charted for its leader, or whose parts
  are out of order. Everywhere, a chart example swivel must be rated above the line ("Rated above 80 lb, e.g. SPRO
  Power Swivel #5 (120 lb)"), per the sizing chart's rule.
- **Trip prep rigs' drawings** (`art` on each rig, or on each size) were added by
  `tools/rig_art_2026_12/add_rig_art.py` (applied once; edit `data/tackle.json` directly from now on). Every number
  in a drawing must appear in that rig's sourced parts text. Swivels with no rating in the source get the smallest
  swivel in the Rig Book's chart rated at or above the heaviest line tied to them, and crimps get the smallest
  charted sleeve for the leader; both are marked "matched from chart" on the card. Knots are only named where the
  source names them.
- **The check** `node dev/rig-art-check.mjs` draws every drawing and fails on: a part with no explanation, numbers
  not in the source, a swivel rated under the line tied to it, a crimp sleeve not charted for its leader, a crimp on
  single-strand wire, parts out of order (anything but bait or a stinger below a hook, a bank sinker or swivel not at
  the end, a sliding sinker with nothing below it, main line not at the top), a light-to-heavy size ladder that steps
  down in hook or leader, or limit text. Rig Book rigs are Samuel's curated copy, so a mismatch there is printed as
  "RIG BOOK ..." to fix in the Rig Book, not a failure. Dev page: `dev/rig-art.html` shows every drawing with a theme
  switch.
- **How to tie:** the card for a knot or crimp has a fold-out with the Rig Book's step-by-step knot drawings
  (`data/rig-knots.json`, 19 knots, copied from the Rig Book's `data/knots.json` by `tools/import_rigbook.py`; each
  knot lists its sources: Animated Knots, NetKnots, Take Me Fishing, AFTCO, Salt Water Sportsman...). The guide is
  picked the way the Rig Book picks it (`knotFor` in `js/rig-art.js`): a named knot (or its earliest match word, so
  "FG knot (or PR knot)" opens the FG knot), "tied in line" next to a dropper loop, and an unnamed crimp opens the
  crimp guide. Clips, snaps and split rings never get one. Where the rig doesn't name the knot, the card offers one
  that works there and says so. Single-strand wire to a hook, swivel, lure or jig eye gets a haywire twist, and cable
  (seven-strand, 49-strand, coated) gets a crimp. Line to an eye gets a uni knot, or a crimp on mono or fluorocarbon
  from 100 lb and any line from 150 lb (an unsized line takes the test of the same kind of line above it). Braid to a
  mono or fluoro leader gets an FG knot. Two lines get a uni-to-uni only up to 60 lb and no more than 2.5 times apart.
  Mono or fluoro to single-strand wire gets an Albright. Nothing is suggested at a dropper loop (the loop is the knot),
  for braid to wire, anything to cable, or across a big size jump (swivel, wind-on or Bimini territory). On cable the crimp card
  adds "brass or copper sleeves, never aluminum". Drawing colors
  use the `--ra-*` theme tokens (main line = mono color, tag end or leader = braid color). The check makes sure every
  step draws, every knot has https sources, clips never get a guide and no suggestion lands somewhere it doesn't fit.

## How-to guides

Each fish gets up to 4 **How-to guides** buttons (`guidesFor()` in `js/tripprep-engine.js`) that open guides in
Plan > Guides (`openGuide(id)` from `js/guides.js`, data in `data/guides/<id>.json`, see docs/GUIDES.md): deep
dropping for deep-drop fish, else bottom fishing for reef fish; slow pitch when the Rig Book slow pitch jig fits;
jigging styles for other jig rigs; trolling for trolled fish; kite fishing for kite rigs; live bait for live-bait
rigs. Screen only, not in print.

## Captain tips (optional)

If `data/expert-tips.json` (captain and expert tips library, PR 53, see `docs/EXPERT-TIPS.md`) is present, each fish
gets up to 4 "What the captains say" lines (2 in print): tips for that fish in that area and month, rig, tackle and
bait first, credited by name with a source link and a no-endorsement note. Tips marked `conflicts` or `retired` and
experts whose owner review is pending are left out, and when `data/tip-grades.json` is loaded only captain tips graded
C or better are shown, with their grade (zero trust, see [TIP-TRUST.md](TIP-TRUST.md)). Without the file the rundown works as before. Tips never change
tackle advice, limits or scores (`tipsFor()` in `js/tripprep-engine.js`, tested in `dev/tackle-check.mjs`).

Below that, up to 2 "What local anglers report" lines (not in print) come from `data/community-tips.json` (forum,
club and store posts). Only tips whose grade in `data/tip-grades.json` says use (40+ points, not disputed) are shown,
this area's tips first then best grade, with the grade letter and a source link (`anglerTipsFor()`). Method and
grades: [TIP-TRUST.md](TIP-TRUST.md).

## The saved trip

The planned trip is kept on the device in `localStorage['hotspot.tripprep.v1']`:
`{ date, region, regionName, fish: [ids], fishNames: [names], kind, saved }`, and a `tripprep` event fires on
`document` when it changes. The float plan (Plan > Float plan) reads it for "Fishing for" and the
trip date. A saved trip older than today is ignored and the planner starts on tomorrow.

## Known gaps

- The gear rundown has no weather in it; the forecast is in step 2, My day.
- Most rigs have one size only: 18 of the 60 trip prep rigs and 14 of the 38 Rig Book rigs have size sets with a source.
- Tackle is not yet split by region beyond the trolling library and technique notes (for example Panhandle vs Keys
  grouper leaders). Add `regions` notes on a fish when a source shows a real difference.
- Fish added later to the hot spot rules need a tackle entry (the check fails until they have one).

## Everyday and premium rigs (`data/rig-premium.json`)

Every rig drawing has an **Everyday / Premium** switch above it. One choice covers every rig and is kept on the device
(`hotspot.rigbuild.v1`). Premium is an overlay, not a second copy: `js/rig-premium.js` swaps parts by position on the
everyday drawing, so a fix to a rig reaches both. The tapped part says why it is a little better and which brands make
that size; the list under the drawing is the shopping list. The print sheet adds a "Premium:" line per rig.

- **Wording rule (Samuel, Dec 22, 2026):** premium is only "a little better". Never call the everyday rig cheap, basic,
  low grade or budget. The check fails on those words.
- **`upgrades`**: one entry per kind of better part: `better`, `tip`, `brands` (with the size range each makes) and
  `src`. A brand is only shown when it makes the size on the rig.
- **`rigs`**: `tackle:<id>` or `book:<id>`. `swap` lists parts (`"2"` = third part, `"1b0"` = first part of the second
  part's branch), `joints` lists knots and crimps, `sizes` overrides both for one size set. `same` = we found no sourced
  upgrade, with the reason shown to the angler. Adding, removing or reordering a rig's parts means updating its entry.
- **Titanium** (live-bait kingfish and wahoo, and the everyday drawing of `kingfish_titanium`): 4-turn clinch knot, Albright, or a small crimp with three strands in the sleeve, never a haywire twist
  (Florida Sport Fishing, Salt Water Sportsman, AFW). Trolled wahoo rigs stay on 49-strand cable or stiff steel wire.
- **Fluorocarbon is about stealth, not toughness**: On The Water's rub test had same-strength mono lasting as long or longer.
- Swivel makers disagree on black or shiny: many wahoo and kingfish rigs use black; Poveromo trolls
  shiny ones because black ones have broken on him.

After any change run `node dev/rig-premium-check.mjs`.
