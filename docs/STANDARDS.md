# Standards

The rules and preferences set for this project, with the reason for each. When a change would break one of these, ask Samuel first.
The short version, and what to do before calling a change done, is in [CLAUDE.md](../CLAUDE.md). What went wrong before is in [LESSONS.md](LESSONS.md).

## Purpose

**★ More fish, less time (Samuel, 2026-12-24).** The main point of the app is to put people on fish fast. The line at the top of
Settings says it: "More fish, less time. We use real data to put you on your best shot, fast." (wording still a draft). In practice:

- Judge a feature or a ranking by it: does it get someone on fish sooner? Check rankings against real catches where they exist.
- Catching fish comes before a short run (Samuel, 2026-12-24): the better score goes first. Only scores within 3 points, about equal on real catches, go by the shorter run ([SCORING.md](SCORING.md#which-spot-goes-first)).
- High scores are hard to earn (Samuel, 2026-12-24): the 90s are rare and need everything right at that exact spot, nothing scores over 95, and missing or weak data holds a score down ([SCORING.md](SCORING.md#how-high-a-score-can-go)).
- It is about time and fish, not fuel. Don't ask for fuel prices or burn. Two things a boat needs are asked for, and only for safety or timing: cruising speed
  and full-tank range (off until you turn it on, [DAY-PLAN.md](DAY-PLAN.md)). The [long trip](LONG-TRIPS.md) page adds up the range to plan for.

Help people catch fish and learn why fish are where they are, all over Florida: offshore, reef, nearshore and inshore.
The app educates (why a spot scores well, what the fish eat, how to fish it, how to release it) as much as it predicts.
It started as a Jacksonville/Mayport offshore map (out to about 80 nm) and now covers the whole state.

**Serve beginners and experienced anglers (Samuel, 2026-12-23).** Samuel started the app knowing nothing about fishing, so it
is full of what a new person wants to see. As he learns more, he adds what an experienced person wants to see. Both are goals:

- Keep the beginner help (plain words, why a spot is good, how to rig and fish it). Don't drop it as the app gets deeper.
- Add the expert depth too, but don't let it bury the simple view: put it one tap deeper (see [UI](#ui)).

## Safety and legal

- **"Fishing aid only. Not for navigation."** on the launch ("I agree") note, in Settings > Safety note, on the daily weather bar and the Weather and tides card, the terms, the route card, every hot spot card and every GPX export. No always-on footer on the map screen (Samuel asked, Dec 20).
- **Launch note is clickwrap**: "I agree" button plus a link to `terms.html`, acceptance stored on the device (`js/safety.js`).
  It shows once, then again only when the terms change (Samuel, Dec 25): raise `TERMS_VERSION` in `js/safety.js` when `terms.html`
  changes in a way people must agree to again.
- **Terms page** (`terms.html`) opens with the owner's line **"Please don't sue me."** in big bold text, with the full legal
  text intact below it. It is not legal advice; get a lawyer to review it if the app grows or makes money.
- **Size, bag and season limits are shown, always with the double-check line** (owner, 2026-12-19; this replaces the
  earlier "never show limits" rule). They come only from `data/fish-rules.json` (and, off Alabama, Mississippi, Louisiana and Texas, `data/state-rules.json`), rebuilt every morning from FWC and NOAA
  pages by `.github/workflows/fish-rules.yml` (see `docs/FISH-RULES.md`). Every place that shows them also says they are
  copied automatically, can be wrong or out of date, and must be confirmed in the FWC Fish Rules app or with FWC/NOAA.
  "Open" is shown only when the season text was read with confidence and the data is under 3 days old. A fish the dates say is closed still says closed on older data.
  Keep the rules reminder and links to FWC (state waters: 3 nm Atlantic, 9 nm Gulf) and NOAA Fisheries / SAFMC / GMFMC /
  HMS (federal waters). Rules change mid-season by emergency order.
- **Season values mean biology, not law.** "In season" in the app means the fish are around. Label it that way.
- **Protected and closed areas are information only.** Spawning aggregations, no-take zones, Madison-Swanson and
  Steamboat Lumps (closed to fishing year-round) and the like are never ranked as fishing spots.
- **Release tips** for every species, including descending devices for deep reef fish as best practice.
- **Weather lines say who issued them and when**, and the go / no-go call uses the roughest forecast zone on the whole run (Dec 25).
- Prohibited species (for example sandbar shark) are not targets.
- Privacy: exact GPS never leaves the device. No accounts, no tracking. The only thing sent to us is a trip report the angler agreed to and tapped Send on, with rounded spots ([TRIP-REPORTS.md](TRIP-REPORTS.md)). GPX files stay on the device.

## Data

- **Free public data only**: NOAA, FWC/FWRI, NPS, FL DEP, county reef programs, peer-reviewed papers. Credit each source.
- **Do not scrape or copy** FishTrack, Garmin/ActiveCaptain, Navionics, paid spot lists (floridagofishing and similar),
  or any site whose terms forbid republishing.
- **No divespots.com data.** Their terms forbid copying. Three entries were removed in structure database v2 and must
  not come back.
- The owner's own ActiveCaptain waypoints may be added as a built-in layer **only from a GPX file the owner exports and
  uploads**. The owner has said they can be public.
- Satellite images must line up exactly with the chart (georeferenced, reprojected to Web Mercator client-side).
- The app checks for newer satellite data every time it opens or comes back online, and replaces the cached copy.
- Every satellite layer shows its age on screen. Cloud gaps filled from older readings show their own age.
- Depth comes from NOAA BlueTopo and the 2023 Coastal Relief Model, set to NOAA chart soundings ([DEPTHS.md](DEPTHS.md)). Do not add a depth source that makes the grid disagree with
  the chart.

## Science and realism

- **`data/hotspot-rules.json` is the source of truth** for species rules. The project-files copy and its `build/*.py`
  scripts are stale; never regenerate over the app copy. `tools/science_2026_12/apply.py` already ran and refuses to re-run.
- **Never fill in anything without a cited source** (Samuel, Dec 23, 2026). No new estimates: leave the gap and say it is
  unknown. Older values marked as estimates (`season_basis`, `*_confidence`, `caveats`) stay until Samuel decides on them.
- **Every source is rated A to F and the rating counts in the score** ([SOURCE-RATINGS.md](SOURCE-RATINGS.md)). Source types:
  peer reviewed, agency, academic, magazine, forum.
- **Where a fish lives comes first** (Dec 25, after cobia showed far up the St. Johns). Before a scoring change ships, every fish it touches is
  compared with where it lives (fresh, brackish or salt water, depth, area, month) and with real catches. An entry marked as a guess or an
  inference is not proof. Samuel hears what will change before it goes live.
- **Check against the real world.** Compare output with FWC/NOAA data, tagging studies, MRIP catch where reachable,
  charter reports and forums (The Hull Truth, Florida Sportsman reader reports). Use an independent back-check for
  big rule changes. Save the evidence in project files.
- **Local captain knowledge is weighed, not obeyed blindly**: it gets checked against sources (see the wahoo check in
  [ROUTE.md](ROUTE.md)), and where it holds up it can override the generic model (the wahoo route band does).
- Scores are **relative habitat suitability**, not catch predictions. Say so.
- Hot spots must make sense to an angler: offshore pelagics on breaks, drop-offs and the shelf edge, not every deep cell;
  reef fish on reefs, wrecks and ledges; inshore fish on grass, oysters, docks, bridges and drop-offs; no inshore fish
  on 60 ft reefs; no hot spots in Bahamas or Georgia water.
- **Each fish has one knowledge file** in [species/](species/INDEX.md): what we've learned (with sources), live values,
  changes made and why, and where the data is stored. It is the index for that fish. All files have the same sections, and
  what is missing shows as a gap ([FISH-FILES.md](FISH-FILES.md)). Regenerate the live parts with
  `python3 -I tools/build_species_docs.py` after a rules change and add new findings by hand.
- Every hot spot explains itself: why here, what's holding it back, forage, technique, release tip, rules reminder.

## UI

- **Very simple and seamless.** Few knobs, good defaults, advanced options folded under "⋯" or "Adjust".
- **Calm first** (Samuel, 2026-12-24: "make sure we're not losing our simplicity"): the app opens on the chart with depth
  lines, reefs and your waypoints, and nothing else. New layers start off. A view shows only what decides where you fish.
  Closed areas, storm warnings and safety alerts are never hidden to tidy up. See [LAYERS.md](LAYERS.md#calm-when-it-opens).
- **No stretched pictures** (Samuel, 2026-12-24): while the right map piece loads, show something plain and clean.
- **Helpful notes can be turned off** (Samuel, 2026-12-23): Settings > Helpful notes hides the explanations and leaves a
  small "!" to tap. On by default, for newcomers. Every map layer says what it is for and why it is, or isn't, on marine
  charts. Safety, rules, closures and data age always show. How to write one: [HELP-NOTES.md](HELP-NOTES.md).
- **Essentials first** (Samuel, 2026-12-24): a card shows what matters and the rest is under **See more**. Nothing is deleted. Text and boxes fit and grow from a
  phone to a large screen. [CARDS.md](CARDS.md#essentials-first-see-more-for-the-rest), [UI-CHECK.md](UI-CHECK.md).
- **Samuel sees before and after pictures** before a change of look goes live.
- **Large touch targets** (44 px is the floor, `--touch` at 52 to 60 px the normal size), readable in direct sun, with three looks in Settings: Day (clean light), Night (dark, dimmed chart) and Sunlight (black on white, bold, for direct sun). **Auto Night** (from Samuel's Dec 21 list; off by default since the calm map change, because Night turns the chart black): with Day picked, Night after sunset and Day after sunrise at the map center; never replaces Sunlight; a manual pick holds until the next sunrise or sunset. Hot spot heat uses its own warm ramp (pale yellow to deep red); the blue-to-red rainbow is for water temperature only. Colors come only from the tokens in `css/theme.css` and map colors from `js/map-theme.js`; never hardcode a UI color, and keep `node dev/theme-contrast.mjs` passing. Sizes step up by
  screen: tablet landscape biggest (60 px buttons, 19 px text), tablet portrait next, phone smallest. All sizes are CSS
  variables (`--touch`, `--touch-sm`, `--touch-lg`, `--check`, `--rail-btn`, `--fs`) set at the end of `css/rail.css`;
  use them instead of fixed px for anything tappable.
- **Layout (Samuel, 2026-12-20):** a left icon rail like the Claude app: Search, Maps, Layers, Views, Plan, Tools, your pinned
  icons, "+" to pin more, and Me at the bottom. Each opens its panel beside the rail. Top right: settings gear and the
  blue position box. On phones held upright the rail becomes a bottom bar of five, with Maps, Layers and Views behind one Map button. No top bar. New controls go into one of the
  rail panels or the gear ([MENUS.md](MENUS.md)), never as loose buttons on the map. The one exception is Man overboard, on the map while GPS is on.
- **Each size of screen gets its own arrangement, and all of them look as good as the tablet** (Samuel, 2026-12-25, voice): phone, phone on its side, tablet, desktop. Same features on all. The desktop uses
  46 px buttons, because a mouse is steady. [UI-CHECK.md](UI-CHECK.md#one-arrangement-per-screen).
- One searchable panel for every layer and fish, with filter chips (Offshore blue water, Reef/bottom, Nearshore,
  Inshore and flats) and season dots (green peak, yellow fair, gray slow).
- Each layer has an on/off switch and a see-through slider. Sub-layers sit under their parent (trolling route under
  Wahoo, cobia beach run under Cobia).
- Temperatures in °F, depths in feet, distances in nautical miles, bearings in degrees true, coordinates in degrees
  and decimal minutes.
- Starts centered on Mayport (30.4 N, 81.4 W) with the view out to the Gulf Stream.
- Plain angler language everywhere: "kingfish", "the ledge", "breaks". No code names in the UI.
- Updates reach the tablet by themselves: the deploy adds a code made from the app files to `VERSION` in `sw.js`, so nobody bumps it by hand ([OFFLINE.md](OFFLINE.md#app-updates)).

## Platform

- Plain HTML, CSS and JavaScript (ES modules), MapLibre GL JS vendored in `vendor/`. No framework, no bundler, no backend.
- Hosted on GitHub Pages from the GitHub Actions workflow (Pages source = **GitHub Actions**).
- Offline: service worker plus Cache API / IndexedDB. Charts are cached as viewed, and Plan > Download this area saves an area on purpose ([OFFLINE.md](OFFLINE.md)).
- **Target: Samsung Galaxy Tab S11, Chrome.** Windows Chrome second. Not iPad-first.
- Heavy scoring runs in a Web Worker (`js/hotspot-worker.js`) so the map stays smooth.

## Working in the repo

- **GitHub account: `samhawkins29` only** for commits, pushes and PRs. Do not use any other account.
- Work on a branch and open a PR. It is merged only after Samuel's typed Ok or card tap in that PR's own thread. Something said on a call is not an Ok.
- Run the checks for what you changed ([CHECKS.md](CHECKS.md)); smoke-test in headless Chrome with no console errors.
- PR descriptions: what the person on the boat will see, the reason, what was tested, what is not done.
- Several pieces of work run at once. Keep PRs focused, add lines to lists rather than rewriting them, merge `main` before pushing, and don't rewrite other people's files
  without need.
- Update `terms.html` credits when a data source changes and its privacy section when data handling changes.
- **Every change adds an entry to [CHANGELOG.md](../CHANGELOG.md) in the same PR**: when it was made, what changed, and why.
  Keep [HISTORY.md](HISTORY.md) (in progress, known gaps) current when the big picture changes.
