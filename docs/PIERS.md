# Fishing piers (Plan > Fishing piers)

Samuel, Dec 24, 2026: "Add a pier section to the app", "with all florida piers", with a pier fishing video to learn from.

Every public fishing pier, jetty and fishing bridge on the state's list (640), as a list, a map layer (Layers > Fishing piers, off
until you turn it on) and in Search. A pier card says if it is really open, what it costs, hours, whether you need your own
license, what anglers catch there this month, how to fish it, and the pier rules that matter (license, sharks, birds).

## Files

| File | What |
|---|---|
| `js/piers.js`, `css/piers.css` | The sheet, the dots, the search hits |
| `data/piers.json` | Built. Do not edit |
| `tools/piers/notes.json` | **Hand-kept.** Checked status, prices, hours, how-to lines, rules, sources, small fixes to FWC's list |
| `tools/piers/catches.py` + `catches.json` | What anglers caught on piers, jetties and bridges, from NOAA interviews |
| `tools/piers/build.py` | Puts them together. `--check` says if `data/piers.json` is out of date |
| `dev/piers-check.mjs` | The checks |

## Is it open?

FWC's list says "Open" for **every** pier, including ones that storms took away years ago. So the app never repeats that. A pier says:

- **Open, Partly open, Closed, No fishing:** we read a page about that pier. The card links it and gives the date we read it (`checked`).
- **Call first:** we looked and could not tell, or FWC's own notes mention a closure that may be years old.
- **Not checked:** nobody has looked. The card says so and tells you to call.
- **Not public, Permit needed:** from FWC's notes. Private and military piers only show when you search for them.

The big ocean and Gulf piers were read on Dec 24, 2026. **This goes stale.** Read them again after every hurricane and at least every
few months: change `text`, `status` and `checked` in `notes.json`, then run `build.py`. `checked` is one date for the whole file, so
go through all of them when you change it.

Still open: Cocoa Beach, Lake Worth, Dania Beach, White Street and Keaton Beach have no official page that says whether they are open.
Two piers share Placida's Pier Road and the county's page does not say which one is closed. The Mexico Beach pier is gone and not on
FWC's list. Anglins says closed from a headline only (graded D, and the card says so): a warning is worth showing from a weak source, a price is not.

## What anglers catch

NOAA's dockside interviewers met 52,422 anglers on Florida piers, jetties and bridges in 2015 to 2025. "1 in 9 anglers" is the share
who caught at least one, kept or let go. It uses the closest match with 60 anglers on 15 different days, each month pooled with its neighbors:

1. same area, same water (ocean or Gulf, or bay and river), same kind (pier, jetty, bridge)
2. same area and water
3. same area

The card names which one it used. These are averages for piers like it, **not a reading for that pier**. Some anglers were still fishing
when asked, so the numbers run low. Closed seasons do not hide a fish: it shows with "Release only now" from `data/fish-rules.json`.

Test (`catches.py FOLDER --test`): the ranking in 2015-2019 against 2020-2025, in 44 area-seasons. Median rank correlation 0.84, lowest 0.53.
On average 3.7 of the top 5 fish were the same, never fewer than 3.

Not covered: fresh water piers, and piers on the river in Clay, Putnam and DeSoto counties, which NOAA's survey does not visit.

## Salt or fresh

FWC's list does not say. A pier counts as salt when it sits within 250 m of NOAA charted water and FWC files the nearest boat ramp as salt
or brackish. Where that is clearly wrong, `fix.salt` in `notes.json` sets it by hand. Rivers in between (the St. Johns above Jacksonville) follow the ramp.

## How to fish it

From Capt. Mike Genoun's seminars on Florida Sport Fishing TV, in our own words and linked: the pier, bridge and surf one, and the snook one for big snook at
Juno and Sebastian. One captain's word, graded C. His prices and limits are out of date and were left out. Limits come only from
`data/fish-rules.json`. Bird, shark and license lines are from FWC.

## Rebuild

```
python3 -I tools/piers/catches.py FOLDER     # only for new NOAA files, see the top of the script
python3 -I tools/piers/build.py              # downloads FWC's list and ramps
node dev/piers-check.mjs
```

FWC could renumber its list. `build.py` compares names and stops if a note no longer matches its pier.
