# Trip prep (Tools > Before you go > Trip prep)

Pick the day, the area and up to 4 fish. The app builds a rundown for the trip: what to focus on, rods and reels,
rigs to tie (hooks, leaders, weights, line), bait and lures, what else people use, release gear and gear rules, and
the daily FWC/NOAA rules block for each fish, then a pack list and a "night before" list. **Print or save as PDF**
gives a compact two-column sheet: 2 pages for 1-2 fish, about 3 for 3-4 fish. Works offline.

Code: `js/tripprep.js` (sheet, rundown HTML, print), `js/tripprep-engine.js` (no DOM; builds the rundown).
Data: `data/tackle.json` (knowledge base), plus `data/hotspot-rules.json` (season by region and month, water temp,
depth, forage, technique notes, release tip) and `data/fish-rules.json` (limits, via `js/fishrules.js`).
Check: `node dev/tackle-check.mjs`.

## The knowledge base (`data/tackle.json`)

Seeded once by `tools/tackle_2026_12/build_tackle.py` (2026-12-20). **The JSON is now the source of truth**: edit it
directly or with a reviewed patch script, then run the check. The seed script refuses to overwrite it.

| Key | What it holds |
|---|---|
| `setups` | Rod and reel outfits (15): rod, reel, line, leader, use, basis, sources |
| `rigs` | Rigs (38): parts to buy or tie, steps, when it shines, kind (bottom, live, troll, lure, float, surf, chum, bait), basis, sources |
| `profiles` | Shared tackle for fish that fish alike (reef_light, reef_heavy, deep, inshore, surf, shark, pelagic_troll) |
| `species` | One entry per fish in the hot spot rules (85). Names a profile and/or lists its own setups, rigs, baits, lures, focus, variations. Species fields replace the profile's |
| `release` | Release gear by fish group (reef fish: descending device and dehooker) |
| `gear_rules` | Hook and release-gear rules copied by hand from FWC (reef fish Atlantic/Gulf, sharks), with the date checked |
| `night_before` | Prep notes by kind of fishing (troll, live, bottom, deep, inshore, surf); picked from the rigs a trip uses |
| `kinds` | The four "kind of trip" buttons and which fish groups they show |
| `trolling` | Copy of the project trolling library (speed, bottom depth, water temp, timing, spread) by region and month |
| `sources` | Every source id with type (agency, academic, magazine, project) and link |

**Basis.** Every setup, rig and fish is `sourced` (numbers come from the sources listed, read 2026-12-20) or
`estimate` (common Florida practice not yet tied to a source). Estimates show a "typical" tag and a note on the
fish. 23 of 85 fish are estimate-only today, mostly rarely targeted fish (marlin, bluefin, permit, bonefish, rainbow
runner, cubera). Upgrade them by reading a source and changing `basis`.

**Never put limits here.** Size, bag and season come only from `data/fish-rules.json`; the check fails on limit-like
text. "Peak/fair/slow" in the rundown is when the fish are around (hot spot season), not legal seasons.

**Gear rules are dated.** `gear_rules` was copied from the FWC gear rules and shark pages on 2026-12-20 and is shown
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
knocker_heavy, grouper_slider, deep_drop_tandem, fishfinder, surf_dropper, live_flatline (18 sizes). The check
validates every size (fish, sources, default) and the picking order. Add sizes only from a source; never put limits
in them.

## Rig Book rigs (optional)

Samuel's [Rig Book](https://samhawkins29.github.io/Rig-Book/) (repo `samhawkins29/Rig-Book`, a rig diagram app for
Meta Ray-Ban Display glasses, phone and iPad) is the source of truth for these rigs. `tools/import_rigbook.py` copies
it into `data/rigbook.json` and wraps its drawing code (`js/symbols.js` + `js/diagram.js`) as `js/rigbook-diagram.js`.
Re-run it whenever the Rig Book changes:

```
python3 -I tools/import_rigbook.py /path/to/Rig-Book && node dev/tackle-check.mjs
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
  Book drawing (on a dark panel, the Rig Book's own part colors, `--rig-*` tokens in `css/theme.css`), the parts top to
  bottom with sizes ("not set" where the Rig Book has no value yet), the knots, who it's from, notes, where sources
  differ, sources, and a **Step through in Rig Book** link. Print gets one line per rig with the known sizes. The pack
  list includes them.
- **Trust:** Rig Book rigs are Samuel's own curated content, so they are not graded like community tips. Researched rigs
  keep their source links and "sources differ" notes; captains get the no-endorsement line.
- **Left out:** per-part notes and the Rig Book's fish photos (keeps the rundown short and offline). Sentences with
  size, bag or season limits are dropped on import (limits come only from `data/fish-rules.json`); the check also
  scans `data/rigbook.json` for limit text.

## How-to guides

Each fish gets up to 4 **How-to guides** buttons (`guidesFor()` in `js/tripprep-engine.js`) that open guides in
Tools > Guides (`openGuide(id)` from `js/guides.js`, data in `data/guides/<id>.json`, see docs/GUIDES.md): deep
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
`document` when it changes. The float plan (Tools > Before you go > Float plan) reads it for "Fishing for" and the
trip date. A saved trip older than today is ignored and the planner starts on tomorrow.

## Known gaps

- No weather or sea forecast in the rundown (no offline source); the night-before list says to check it.
- Knots are named but not illustrated here. The Rig Book has step-by-step knot drawings (`data/knots.json`
  there); "Step through in Rig Book" reaches them.
- Tackle is not yet split by region beyond the trolling library and technique notes (for example Panhandle vs Keys
  grouper leaders). Add `regions` notes on a fish when a source shows a real difference.
- Fish added later to the hot spot rules need a tackle entry (the check fails until they have one).
