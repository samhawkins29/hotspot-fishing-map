# Alabama, Mississippi, Louisiana and Texas captains, December 2026

Samuel (Dec 29, 2026, voice) asked for captain information from the other Gulf states, offshore and salt or brackish water only, no freshwater. This is that part.
**Nothing here shows for those states until the map covers their water.** No score, season or limit changed.

## What went in

168 tips from 69 captains and anglers on 53 pages, 60 fish card lines, 9 slow-bite lines, 17 lines on why a dock, jetty or reef holds fish, and live bait at 10 ports.

| State | Tips that pass the grade (C or better) | Strongest on |
|---|---|---|
| Louisiana | 24 | Wahoo, yellowfin and swordfish around the rigs |
| Alabama | 13 | Yellowfin, cobia, triggerfish |
| Texas | 9 | Wahoo, trout and redfish |
| Mississippi | 6 | Cobia, tripletail |

52 pass. 11 more are within 5 points. The grader gives points when a tip fits the app's season and depth tables, and those four states have no tables yet, so re-run it when they do.

**Ten older Florida tips now pass too**, because a captain in another state independently says the same thing. 85 Florida tips scored higher, none lower.

## How it was checked

1. About 65 pages read, 53 kept.
2. Every kept page was opened a second time and compared with the tip, number by number. About 60 tips were corrected. Parts the page didn't support were taken out.
3. Home ports the page doesn't state are marked that way in `identity_note`.

**Limits.** The same Claude did both readings. Pages were read through a page reader that gives quotes, not whole pages. Tournament wins the articles mention (Platt, Cardwell) were not checked in results, so they earn no points.
A limit a captain states is never recorded.

## Sharing a tip between areas

`depends_on` says what the tip needs to be true elsewhere: `bait` (words) and `structure`, one or more of
rig, wreck, reef, jetty, dock, bridge, grass, oyster, buoy, pass, beach, marsh, mangrove, river, open_water. Months, `depth_ft`, `water_temp_f` and `troll_knots` count too.
`place_bound: true` (33 tips) means never share it: it is about one place, or leans on a local rule or a local hazard.

## Still missing

- Mississippi is thin, and most of it is from 2011 to 2017. Two Texas pages (wahoo, Freeport) carry no date.
- Flounder in Louisiana, Mississippi and Texas. King mackerel from Louisiana and Alabama boats.
- Where Biloxi and Gulfport boats net pogies, bait at Port Aransas, and most Louisiana ports outside Venice and Grand Isle.

Disagreements, pages and leads: [research notes](../../docs/expert-tips-research/2026-12-29-gulf-states.md).

## Files

- `tips.json`: people, pages and tips.
- `add_tips.py`: puts it all in. It only adds, so it is safe to run again.
- `add_bait_ports.py`: the 10 ports in the live bait guide. Run it after `tools/port_bait_2026_12/add_section.py`. Each port waits for one of its `near` inlets to be in `js/inlets.js`.

After a conflict: take main's data files, run both, then `grade_sources`, `grade_tips`, `build_fish_guide`, `build_slow_bite`, `build_species_docs`.
