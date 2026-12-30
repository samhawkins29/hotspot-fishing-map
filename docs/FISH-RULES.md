# Fishing rules job (FWC + NOAA, daily)

Size limits, bag limits and seasons on the fish cards come from `data/fish-rules.json`. A GitHub Actions job rebuilds
that file every morning. Nothing in the app types in a limit by hand, except the federal HMS limits explained below.

**Every place that shows rules must also say they are copied automatically and must be confirmed in the FWC Fish Rules
app or with FWC/NOAA** (owner's rule, 2026-12-19). `js/fishrules.js` adds that line to every rules block.

## How it runs

- Workflow: `.github/workflows/fish-rules.yml`, daily at 10:23 UTC (5:23 AM Eastern), or by hand from the Actions tab.
- Script: `tools/fetch_fish_rules.py` (+ `fishrules_fwc.py` page parser, `fishrules_season.py` open/closed reader,
  `fishrules_map.py` which FWC block belongs to which fish).
- It commits `data/fish-rules.json` to `main` when anything changed, then starts the Pages deploy.
- It posts to one open GitHub issue labeled `fish-rules` when rule text changed, a new FWC executive order or NOAA
  bulletin appeared, a watched source changed, or the list of things it could not read changed.
- It compares the hand-kept `data/closed-seasons.json` (closed-season note on hot spot cards) with what FWC says today
  and lists every disagreement in the issue, so a person fixes the hand file.
- If a page fails, that fish keeps its last good values (marked `stale`) and the problem is listed in the issue.
- **Dates ahead.** GitHub often starts the job hours late (Dec 20 to 24, 2026: between 10:43 AM and 2:51 PM Eastern) and a
  tablet offshore can't fetch it, so every place and NOAA row also carries `ahead`: the dates it opens or closes through the
  end of next year, from the same season text. `js/fishrules.js` applies them on the day, and the day planner uses them for
  a later date. `unset` = the season for that date has not been announced (red snapper, gag, Gulf amberjack are set each
  year): closed when the day comes, "not announced yet" when planning. Check: `node dev/season-dates-check.mjs`.
- When the file is more than 3 days old the app never says open. A fish the dates say is closed still says closed.
- **Terms.** Where a fish may be kept only with something in hand (Atlantic red snapper: a declared trip and the Exempted
  Fishing Permit; goliath: a permit and tag), `terms` in `tools/fishrules_map.py` replaces "Open now" with those words. When it is something
  you can do yourself, `terms` also has one short line and links, what to do first on top (red snapper: FWC's page to declare
  the trip). The app shows them on the fish card, in Fishing rules and in Plan my trip, only on days the season is open.
  They are read by hand (red snapper: 2026-12-24): read FWC's page again when it announces the next season.

Run it locally (needs `beautifulsoup4`):

```
python3 tools/fetch_fish_rules.py --out data/fish-rules.json --report /tmp/report.md --cache /tmp/frcache
python3 tools/fetch_fish_rules.py --out data/fish-rules.json --report /tmp/report.md --cache /tmp/frcache --offline   # re-parse cached pages
```

- **Shared federal limits** (`FEDERAL_BAG` in `tools/fishrules_map.py`, read by hand 2026-12-29) are the ones FWC's pages leave out: 20 other reef fish in Gulf federal water, 20 triggerfish, grunts, porgies and jacks (10 of any one) on the
  Atlantic side, and **1 scamp or yellowmouth grouper** in Atlantic federal water since July 6, 2026 (NOAA bulletin FB26-031), where FWC's page still says 3. Shown on the fish card and counted in Your box ([DAY-PLAN.md](DAY-PLAN.md)). Read
  them again when the job reports a change to 50 CFR part 622.
- **Gulf red snapper** counts as open when FWC's private boat season is open. NOAA's table row is about charter boats.

## What it reads

| Source | What we take | Allowed? |
|---|---|---|
| FWC species pages, `myfwc.com/fishing/saltwater/recreational/<page>/` (about 33 pages) | Size, bag/vessel limit and season text for each fish, per coast or management region, in FWC's own words; alert banners | robots.txt allows `/` for all agents with `Content-Signal: search=yes, ai-train=no, use=reference`; we fetch once a day, one page every 3 s, honest User-Agent, and link back. No images copied. |
| NOAA South Atlantic seasonal closures table | Recreational closure text per species | US government, public domain; robots.txt does not block it |
| NOAA Gulf regulations and seasonal closures table | Recreational closure text and "currently CLOSED" notes | same |
| FWC executive orders page | Saltwater orders from the last ~13 months (title + PDF link) | same as FWC above |
| NOAA Fishery Bulletins (Gulf, South Atlantic, HMS) | Title, date, link | public domain |
| eCFR 50 CFR 622 and 635 (versions API), Federal Register API | Change dates only, to flag a re-check | public APIs |
| NOAA Atlantic HMS compliance guide page | The PDF link, to notice a new guide | public domain |

Not used: the Fish Rules app (Fish Rules LLC / Fishbrain). Its regulation API is a paid business product, so the app only
links to it. No other paid or third-party rule sites (e.g. eRegulations) are read.

## What it cannot read reliably (shown as text or links, never as a badge)

1. **Federal HMS limits (tunas, billfish, swordfish, sharks)** are only in NOAA's PDF compliance guide. They are typed into
   `HMS_CURATED` in `tools/fishrules_map.py` with the guide date. The job flags when the guide link changes; re-check by hand then.
2. **Bluefin tuna** limits change during the season (hmspermits.noaa.gov). The card says so and links out.
3. **Emergency orders** are PDFs. The job lists their titles on the fish card and the rules sheet but does not read them.
   FWC species pages can lag behind an order (on 2026-12-19, EO 26-54 closing Atlantic red snapper Jan 1 - May 31, 2027
   was not yet on the snapper page).
4. **Temporary federal quota closures** appear only in Fishery Bulletins and the Federal Register. Bulletin titles are listed
   for the matching fish; the closure dates inside are not read.
5. **eCFR and Federal Register** are watched for change dates only. They could not be tested from the build environment;
   the first Actions run shows whether they answer.
6. **Fish with no season line on the FWC page** (dolphin, cobia, black sea bass, weakfish, some tilefish entries) get no
   open/closed badge, only the size and bag text.
7. **Regions.** For redfish, snook and trout a tapped spot or pier gets the one FWC management region it is in (`fwcRegion` in
   `js/fishrules.js`, the lines on FWC's pages, good to about a mile; rivers that belong to a neighbor region are not split
   out). Trip prep and the guides only know the app region, so they show every FWC region it touches (`REGION_COAST`) and
   say "Depends on the area" when those differ. Monroe County exceptions are not modeled. The card lists every other region
   under "Other areas and federal closures".
8. **State vs federal**: when FWC gives one value for both, the badge covers both. Where NOAA's table says closed and FWC
   doesn't, the card adds a separate "Closed now in federal waters (NOAA)" badge.
9. **"Unregulated" fish** (almaco jack, queen triggerfish, white grunt, spadefish, whiting, jacks, ladyfish) show the default
   Florida bag limit; federal limits can still apply offshore and the card says so where known.
10. **Season wording FWC hasn't used before** makes the reader return "unknown" (no badge) and the issue lists it. Fix by
    adding a test to `fishrules_season.py`, never by typing the season in.

## Alabama, Mississippi, Louisiana and Texas

Samuel (Dec 29, 2026): each state has its own agency, so show that state's rules in its own water, and nothing from there while you look at Florida.

**Files.** `tools/staterules_map.py` holds each state's limits, written from its page, with the exact words that say so. `tools/fetch_state_rules.py` looks for those
words every day and writes `data/state-rules.json`. `data/gulf-waters.json` has the water lines. `js/staterules.js` says whose water a spot is in and
`js/fishrules.js` builds the card. Both data files load only when someone looks west of the Florida line, and are saved for offline use in the background.

**When a page changes**, our copy comes down that day: the card shows the page's new words, says to read them, and never says open. The issue gets a comment.
Read the page, then fix `staterules_map.py`. New season news on Alabama's and Mississippi's news pages is listed there too.

**Whose rules count**

| Spot | Rules |
|---|---|
| In a state's water | That state's, and the state you land in when that is another one |
| In federal water | NOAA's, and the state you land in. Red snapper on a private boat goes by the season of the state where you land it (NOAA bulletin FB20-006) |
| Within a mile of a line | Both sides |

- "The state you land in" is the inlet picked in Leaving from, up to 200 nm away. Nothing picked: the state the spot is off.
- State water reaches 9 nm for Gulf reef fish in every state, and 3 nm for all other fish off Alabama, Mississippi and Louisiana (9 off Texas). At sea the states are split where 50 CFR 622.2 splits them.
- **Red snapper past Alabama.** While Alabama is closed, no boat may have one on board in its state water, not even passing through. The card says so for any spot west of the line, also on the way home to Destin.
- Never "open": a fish the state doesn't list, a season the page doesn't settle (Texas state water: gag, amberjack, black grouper, triggerfish), Mississippi mako and great hammerhead (NOAA is stricter), and anything not re-checked for 3 days.

**Louisiana is different.** Its site turns our daily reader away and we don't get around that. Its limits were copied by AI on Dec 29, 2026 from stored copies of its page and its
2026 booklet, and nobody has re-checked them. The card says that, never says open, and still shows closed dates. Someone should read
the [page](https://www.wlf.louisiana.gov/page/recreational-saltwater-finfish) and the job reminds us every 30 days. Its pages don't say whether red snapper caught under another state's season may cross its water.

**Adding up a crew's limits** (Your box, Fill the box): `readStateLine()` in `js/box-limits.js` reads our own short bag words, start to end or not at all. Every state that counts (where you fish, where you land) and NOAA's limit all count, and the smaller number wins.
A fish the state doesn't list, a page that changed, a copy over three days old, or federal water with no federal limit written down is left out, with the reason. Louisiana is never counted, because it never says open. Tag fish (Texas) are left out of the number.

**Closed areas:** we looked on 2026-12-29 and found none off these states where rod and reel is closed: not in 50 CFR 622.34 or 622.74, 15 CFR 922.122 (Flower Garden Banks), or the state pages we could read. Louisiana's own pages were not read.
What is there is **no anchoring**: 33 outlines in `data/no-anchor.json`, drawn amber, with a line on the card. Small places closed to fishing that are not on the map: the Ship Island pier, the Davis Bayou ramp piers and lifeguarded beaches in Gulf Islands National Seashore (NPS).

**Lines rebuilt with** `tools/gulf_states_2026_12/build_waters.py`. In Perdido Bay the border is only known by whose shore is nearer, so both states show within a mile and a half of it.

## When FWC changes a page

- "nothing found on ... (block ...)" in the issue: FWC renamed a block. Fix the `match` regex in `tools/fishrules_map.py`.
- Many fish failing on one page: the page layout changed. Look at `parse_page()` in `tools/fishrules_fwc.py`.
- "NOAA closure table failed ... only N rows": NOAA changed the table. Check `parse_closure_table()`.

## Data file

`data/fish-rules.json`: `checked_date`, `disclaimer`, `fish_rules_app` links, `region_coast`, `species[id]` with
`places[]` (coasts, label, size, bag, season, notes, `status_state`/`status_federal` = open|closed|unknown),
`federal` (NOAA closure rows), `hms`, `notices`, plus `closed_now` (every fish closed today and where), `notices`,
`monitors` and `problems`.

## Groupers with rules but no hot spots

Warsaw, speckled hind, misty, yellowmouth, coney and Nassau grouper are read every day like the rest, but have no entry in `data/hotspot-rules.json`. Only the grouper guide shows them. Nassau's block on
FWC's page holds nothing but "Harvest Prohibited", so it is marked `prohibited` in `tools/fishrules_map.py`.
