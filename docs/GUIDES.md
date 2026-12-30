# Guides (Plan > Guides)

Plain-language how-to guides kept as data, one file per guide. They open in a sheet beside the rail (Plan >
Guides), work offline once cached, and have no settings: just folded sections, "jump to" chips and a
couple of pickers (your area, your fish) that remember the last choice.

Code: `js/guides.js` (sheet, rendering; `openGuide(id)` opens a guide from anywhere, trip prep uses it),
`css/guides.css`. Data: `data/guides/index.json` (the list, in order) and `data/guides/<id>.json` (one guide each).
Check: `node dev/guides-check.mjs`.

**The list is grouped** (`groups` in `index.json`, in order; each guide names its `group`). The first group, Start here, is in view; the others are one line naming what is inside:
By fish, By area, Ways to fish. A guide with no group lands in the last one. Keep Start here to two or three.

| Guide | File | Thread |
|---|---|---|
| Live bait: catch it, keep it, use it | `data/guides/live-bait.json` | live bait guide (PR adding Guides) |
| Ways to fish (overview table of every style) | `data/guides/fishing-styles.json` | Rig Book thread (PR 62) |
| Destin offshore: wahoo, tuna and the oil rigs | `data/guides/destin-offshore.json` | written by `tools/destin_offshore_2026_12/build_guide.py` |
| Slow pitch jigging | `data/guides/slow-pitch.json` | Rig Book thread (PR 62) |
| Jigging styles compared (speed, flutter, slow pitch, casting, bucktails) | `data/guides/jigging-styles.json` | Rig Book thread (PR 62) |
| Bottom fishing: anchoring, drifting and rigs | `data/guides/bottom-fishing.json` | Rig Book thread (PR 62) |
| Deep dropping | `data/guides/deep-dropping.json` | Rig Book thread (PR 62) |
| Trolling and slow trolling | `data/guides/trolling.json` | Rig Book thread (PR 62) |
| Kite fishing | `data/guides/kite-fishing.json` | Rig Book thread (PR 62) |
| Sailfish; Blue and white marlin | `data/guides/sailfish.json`, `data/guides/marlin.json` | sailfish and marlin library |
| Grouper: every kind, where and how | `data/guides/grouper.json` | written by hand Dec 29, 2026; notes below |
| What each fish family shares | `data/guides/fish-families.json` | written by `tools/fish_families_2026_12/build_guide.py`; notes below |
| Swordfish: where, when, why and how | `data/guides/swordfish.json` | swordfish library ([SWORDFISH.md](SWORDFISH.md)) |

Plan my trip links each fish to the guides that fit it (`guidesFor()` in `js/tripprep-engine.js`, see docs/TRIP-PREP.md).
A fish with a guide of its own gets that one first (`FISH_GUIDES`).

## Format

```
{ "id", "title", "icon", "summary", "updated", "basis",
  "sources": { "<id>": { "title", "url", "type": agency|academic|magazine|guide|project|forum|video } },
  "sections": [ { "id", "title", "short" (chip label), "blocks": [ ... ] } ] }
```

Block types (any mix of keys in one block, rendered in this order):

| Key | What it shows |
|---|---|
| `h` | Sub-heading |
| `p` | Paragraph. `**bold**` is the only markup |
| `list`, `steps` | Bullet list, numbered list |
| `table` | `{ head: [...], rows: [[...]] }`; first column is the row header |
| `tip`, `warn` | Blue tip box, amber warning box |
| `verdict` | `{ title, text }` boxed bottom line |
| `fwc` | `true` or a lead-in sentence; shows the daily-rules disclaimer ("confirm in the FWC Fish Rules app or at MyFWC.com") |
| `rules` | Fish ids from `data/fish-rules.json`; shows today's size/bag/season block under each fish's name, for the area picked (or the trip prep area). Add `region` (such as `PAN`) in a guide about one place, so it never shows the other coast's rules |
| `rigs` | Rig ids from `data/tackle.json` or Samuel's Rig Book (`data/rigbook.json`, drawn as tappable diagrams by `js/rig-art.js`; trip prep rigs with sizes get the Size drop-down) |
| `pick` | `{ key, label, options: [{ id, label, blocks }] }` dropdown. Key `region` (NE, ECF, SE, KEYS, SW, BIGBEND, PAN) defaults to the trip prep area. Key `port` opens on the inlet picked in Leaving from: each option lists its inlet ids in `near`, and every inlet must be in exactly one |
| `guide` | `{ id, label }` button to another guide (hidden if that guide isn't in the index) |
| `src` | Source ids cited by this block, shown as small links |

**Rules for guide text:** never type size, bag or season limits (the check fails on limit-like text); use a `rules`
block instead, with an `fwc` block in the same guide. Gear rules (net sizes, hook types) are fine as a dated copy with
"confirm with FWC". Every fact needs a source in the block's `src`, or the words "typical" / "Typical, not tied to a
source yet" (common Florida practice). Facts only, in our own words; no paid or no-reuse sources (FishTrack,
Navionics, divespots).

## Grouper guide (`grouper.json`)

Built 2026-12-29 for Samuel. One guide for the whole family, opened from every grouper card (`FISH_GUIDES`). What is behind it:

- **What groupers share** comes from 373 grouper papers found through Consensus, read mostly as abstracts. The shared rules are only the ones that held in more than one place or species.
- **How often each is caught** is the share of boat trips with at least one reef fish that caught it, kept or let go, in NOAA's dock interviews (2015 to 2025, with 2005 to 2014 beside it). Closures and survey changes move it, so it never goes in a score.
- **Six kinds have no hot spots** (Warsaw, speckled hind, misty, yellowmouth, coney, Nassau): no entry in `data/hotspot-rules.json`, only rules (`tools/fishrules_map.py`) and this guide.
- **Rules:** sizes, bags and seasons only from the `rules` block under each fish. Three warnings repeat FWC's words "Harvest prohibited" (Nassau everywhere; Warsaw and speckled hind in Atlantic federal water) or its goliath
  permit rule. If the daily job reports a change to one of those four, change its warning too.
- **Checked by a second reader** (about 95 statements, 34 corrected before it shipped).

## Fish families guide (`fish-families.json`)

Built 2026-12-29 for Samuel, from the same method as the grouper guide. Edit the script, not the JSON.

- **Address or traveler** is the one idea it teaches. Each family lists its exceptions: a habit measured in one kind is never told as true for all.
- **Sources** are papers found through Consensus, read mostly as summaries, plus NOAA dock interviews for what is caught together (same area, distance from shore and kind of trip; months not matched, so those are rounded down).
- **Spawning places** are left out on purpose: some are closed to fishing.
- **Checked by a second reader** (about 150 statements in the longer write-up, 44 corrected first).

## Live bait guide (`live-bait.json`)

Built 2026-12-20 for Samuel. Sections: does it work (science verdict), when to use it and when not, finding bait
(birds, flickers, sounder, structure, times), where bait is by area and season (pick your area: what's there each
season and how far out to start), sabiki how-to, cast net how-to (net size by bait), traps and other ways, keeping
bait alive, which bait for which fish (pick a fish: baits, how to fish it, rigs; plus a bait table), hooking, and
rules for bait (license, cast net rules, unregulated-species limit, regulated baits keep their rules, circle hooks,
shrimp and mullet local rules, Keys sanctuary, live FWC rules for mullet, blue runner, croaker and spot).

**The science verdict (Samuel asked whether live bait is the most effective method):** partly true. Evidence found:
1987 Florida sailfish tournaments, live bait 0.082 vs dead bait 0.054 sailfish per hour (reversed in 1986) (NOAA
NMFS-SEFC-209); Texas inshore creel, live shrimp about 25% of landings, soft plastics 23%, live baitfish 22% (TPWD);
controlled Baltic cod study, same catch per hour on bait and lures (0.49) but lures caught bigger fish and four times
the keepers per hour, bait caught more undersized fish and bycatch (Weltersbach et al. 2019); Gulf billfish trolling
1993, lures 3.3 vs natural baits 1.1 per 100 h when trolled together (NOAA NMFS-SEFSC-374); release mortality higher
with natural bait in 19 paired comparisons vs 0 for lures (Bartholomew & Bohnsack 2005); FWRI snook deaths mostly
on live bait; gut-hooked Tampa Bay seatrout >25% vs <2% mortality (Murphy et al. 1995); non-offset circle hooks cut
red drum gut-hooking from 35-40% to 5-10% (SC DNR). Few true head-to-head tests exist for Florida saltwater fish;
update the verdict if better studies turn up.

**Destin (2026-12-29):** section `destin`, written by `tools/destin_live_bait_2026_12/add_section.py`: bait by month, where to catch it by East Pass and in the bay,
keeping it alive, 14 fish, when to skip it. Edit the script, not the JSON, for that section.

**Port by port (2026-12-29):** section `ports`, written by `tools/port_bait_2026_12/add_section.py`: 26 ports, how and where people catch bait at each, and what we could not find.
It opens on the port you leave from. Edit the script, not the JSON. Gaps and what was left out: [README](../tools/port_bait_2026_12/README.md).
Ten more ports, Orange Beach to South Padre (`tools/gulf_states_2026_12/add_bait_ports.py`), are in the file and stay hidden until one of the inlets in their `near` list is in `js/inlets.js`.

**Gaps:** Big Bend bait notes are typical practice only (no source found yet); ECF and Keys seasons partly typical;
no bait-catching spots on the map (the guide points to the Structures layer); Bonita Bullets (Samuel and Ben's bait
tube product) is not mentioned yet at Samuel's request; Keys sanctuary baitfish permits end in 2027, re-check then.
