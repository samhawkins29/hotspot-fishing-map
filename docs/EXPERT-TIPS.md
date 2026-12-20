# Captain and expert tips library

Everything the app knows from named local captains, seminar speakers and trusted fishing creators lives in one
editable file: **[`data/expert-tips.json`](../data/expert-tips.json)**. This page explains what is in it, how to add to it,
how other features should use it, and how it gets back-checked over time.

Fishing aid only. Not for navigation. Tips are what experts have said in public, written in our own words. They are not
rules. Size, bag and season limits come only from `data/fish-rules.json`.

## What's in it (2026-12-20)

| | Count |
|---|---|
| Experts | 73 (18 Jacksonville / NE Florida; every Florida city now has at least two) |
| Sources | 132, each with a link |
| Tips | 465 |

Main groups:

- **Josh Jorgensen (BlacktipH)**, Palm Beach: shark, goliath, tarpon, kingfish, amberjack and general big-fish tackle.
  Most rig numbers come from his own gear lists in video descriptions, reposted on Angler HQ.
- **Swordfish captains**: Capt. Blake Rigby (Tripletail Charters, Venice, Louisiana: swordfish and big yellowfin),
  Capt. Nick Stanczyk (Islamorada), Capt. RJ Boyle (Hillsboro Inlet), Capt. Dean Panos, Capt. Pat Price (Stuart),
  Capt. Bob Taute (Marathon), Capt. Bouncer Smith (Miami).
- **Jacksonville captains**: Dave Sipler, Chris Cockerham, John Eggers, Chad Starling, Don Dingman, Roger Bump
  (Florida Sportsman NE forecasts), Nathan Stuart, plus Kirk Waltz and Kevin Faver (The Outdoors Show, 1010XL; no text
  tips found yet) and several Jacksonville wahoo and cobia anglers quoted in articles.
- **Capt. Mike Genoun** (Marathon): Samuel's "Captain Mike", founder of Florida Sport Fishing magazine and host of
  Florida Sport Fishing TV and Capt. Mike's Rigging Station. Yellowtail chum and rigs, Ponce Inlet mangrove snapper,
  party-boat basics. His filmed seminars (terminal tackle, queen snapper and snowy grouper) are listed but not watched yet.
- **Seminar speakers statewide**: George Poveromo, Harry Vernon III, Jimbo Thomas, Capt. Mike Anderson (Tampa,
  Reel Animals), John Lloyd (Ponce Inlet).
- **Magazine captains statewide (added 2026-12-20)**: captains who write for or are profiled in Florida Sport Fishing
  magazine, plus Florida Sportsman regional forecast captains, Keys Weekly and Coastal Angler columns: Tim Altman
  (Amelia Island wahoo and cobia), Rick Ryals (NE sea bass), Laidler and Middleton (St. Augustine), 11 Space Coast
  captains (kings, cobia, tripletail, sailfish), Fawcett, Lamb, Labonte, Dudas, Dana, Doll (SE sailfish and kites),
  Joel Brandenburg and Jamie Connell (Keys), Shannon Attales (Islamorada blackfin), Stamper, Drogue, Sklorenko
  (Naples/Fort Myers), Ray Markham (Tampa Bay), William Toney and Greg DeVault (Big Bend), Lanier, Mitchell, Barnes,
  Hotza, Nguyen (Panhandle). Research notes per coast: [expert-tips-research/](expert-tips-research/).
- **Release**: Nick Haddad (Florida Sea Grant, Return 'Em Right) on descending devices.

### Why there are no video transcripts

YouTube blocks video pages and captions from the cloud machines Claude works on (it bounces to a captcha). So tips
come from text: captains' own websites and reports, magazine articles that quote them, podcast pages, and video
descriptions reposted elsewhere. Each source says how it was read (`full`, `summary` or `title_only`).
Next step (2026-12-20): pull auto-captions with yt-dlp on Samuel's own computer, region by region, and paraphrase
them into tips with timestamps. Until then, to add a video, copy its transcript from the YouTube app ("Show transcript") into a chat with Claude and ask
for tips from it; the source then gets `type: youtube` with the video URL and timestamps.

## Trust grades and forum/club tips

Every tip here, and every captain, also gets a zero-trust grade in `data/tip-grades.json`, built by
`python3 -I tools/grade_tips.py` together with the forum, club and store tips in `data/community-tips.json`.
Method, numbers and sources: [TIP-TRUST.md](TIP-TRUST.md). Zero trust applies here too: Trip prep shows a captain tip only when its grade is C or better (Samuel, Dec 20),
so set `review.status` after back-checking and re-run the grader.

## The file

Top level: `policy`, `enums`, `experts[]`, `sources[]`, `tips[]`.

**Expert**: `id`, `name`, `role`, `home_port`, `city` (roster group, see `enums.city`), `known_for` (species ids),
`region_ids`, `links`, `identity_confidence` and `identity_note` (how we know who this is), `permission`
(`status`: not_asked / asked / granted / declined), and `owner_review` (something Samuel should decide before the
expert is featured by name; `owner_review_status` pending/done).

**Source**: `id`, `expert_ids`, `type` (youtube, article, seminar, website, podcast, interview), `title`, `url`,
`publisher`, `date`, `read` (full, summary, title_only), `note`.

**Tip**:

| Field | Meaning |
|---|---|
| `id`, `expert_id`, `source_ids` | who said it and where |
| `species` | species ids from `data/hotspot-rules.json` (`[]` = general) |
| `regions`, `where_note`, `months` | app region ids (NE, ECF, SE, KEYS, SW, BIGBEND, PAN), place in words, months 1-12 |
| `category` | tackle, rig, bait, depth, location, timing, technique, fight, release, safety, boat_handling |
| `summary` | one-line headline in angler language |
| `claim` | the tip, paraphrased, numbers kept |
| `quote` | optional, 20 words or fewer, only the expert's own words |
| `timestamp` | mm:ss in a video, when known |
| `gear` | rod, reel, main_line, leader, hook, weight, lure_or_bait, other (null when not given) |
| `depth_ft` | `{min, max, of: "bottom" or "bait"}` |
| `evidence` | first_hand (their own words) or reported (a writer's paraphrase) |
| `verification` | optional, same as forum tips: `supported_by` (tip ids from a different person and source saying the same thing), `science_support` (`{kind, url, note}`, agency or peer-reviewed page actually opened), `contradicted_by`. Read by `tools/grade_tips.py` ([TIP-TRUST.md](TIP-TRUST.md)) |
| `review` | `status` (unchecked, agrees, differs, conflicts, new_info, retired), `note`, `last_checked` |

## How other features should use it

The trip prep planner and how-to guides read this file. Suggested rules:

1. Pick tips by `species` and `category` (rig, tackle, bait for the gear list; technique, depth, timing for the plan),
   then prefer the fish's `regions` and the trip's month.
2. Show each as **"What Capt. X says"** with the paraphrased `claim`, an optional short `quote`, and a link to the
   source. Never imply the captain endorses the app.
3. Don't show tips with `review.status` `conflicts` or `retired` by default. If shown, label them "one captain's view".
4. Skip experts whose `owner_review_status` is `pending` until Samuel decides.
5. Tips never override `data/hotspot-rules.json` scoring or `data/fish-rules.json` limits.

## Credit and permission

- Paraphrase in our own words. Short quotes only (20 words or fewer) with a link. No copied transcripts or articles.
- Credit by name with a link to the public source. Naming a person as the source of their public advice is fine.
- Ask the expert first before using their photos or video clips, long quotes, or their name in marketing or
  anything that looks like an endorsement. Track that in `experts[].permission`.
- If an expert asks to be removed, remove their tips and sources and say so in the changelog.

## Back-check process (ongoing)

The file is checked every time it changes and on a regular schedule. Expert advice is weighed below agency and
peer-reviewed data but above guesswork; a disagreement is a reason to look, not to change the app on its own.

**Every change to the file**

1. Run `python3 -I tools/check_expert_tips.py`. It must print `OK` (no errors). It checks ids, links, enums, species
   and region ids, quote length, and that no tip states regulation limits.
2. Read its `CHECK` lines: tips whose depth sits outside the app's range for that fish, tips that name months when the
   app says the fish is scarce in that region, unchecked depth/timing/location tips, title-only sources and open owner
   reviews.
3. For each new tip, set `review.status`:
   - `agrees`: fits `data/hotspot-rules.json`, the trolling library or the fish's file in `docs/species/`.
   - `new_info`: something the app doesn't cover yet (a rig, a technique); good material for trip prep.
   - `differs`: a different but reasonable number (another region, another style). Explain in `note`.
   - `conflicts`: goes against agency or peer-reviewed data, or looks like a mistake. Explain in `note`.
4. Add a CHANGELOG entry (every change, no exceptions).

**Monthly (first week of each month)**

1. Run the checker with `--all` and work the queue: oldest sources first for timing and location tips (fishing patterns
   shift; a 2012 report may not hold now).
2. Back-check at least 10 `unchecked` tips, starting with the fish in season next month. Check them against agency
   data, peer-reviewed work, current charter reports and forums, the same way the hot spot rules are checked
   (see [SCORING.md](SCORING.md)). Write what you find in `review.note` and set `last_checked`.
3. When two or more independent experts agree on something the app scores differently, open a proposal to change
   `data/hotspot-rules.json`. That goes through the normal rules back-check, the fish's file in `docs/species/` and
   Samuel's typed "Ok". The tips file never changes scoring by itself.
4. Look for new posts from the roster (fishing reports, articles, seminars) and add tips. Fill empty cities.
5. Re-check that every source link still works; mark dead links in the source `note` and look for a new copy.

**Yearly**: re-check each expert's identity, home port and permission status, and retire tips the expert has said they
no longer use (`review.status: retired`).

## Captain roster by city

Goal: the top socially active, teaching captains in each major Florida fishing city, Jacksonville first.
`python3 -I tools/check_expert_tips.py` prints the live roster. Status on 2026-12-20:

| City | Captains in the file | Status |
|---|---|---|
| Jacksonville / Mayport | Sipler, Cockerham, Eggers, Starling, Dingman, Bump, Stuart, Altman, Ryals, Waltz, Faver (+ quoted anglers) | Good; Waltz and Faver need tips |
| St. Augustine | Laidler, Middleton | Thin: season calendars only |
| Daytona / Ponce Inlet | John Lloyd, Bob Stone, John Ellis | Thin |
| Space Coast | Cameron, Le, Spoerle, Kosiba, Tanner, Austin, Van Horn, Lum, Palermo, Corr, Gorichky | Good on kings, cobia, tripletail |
| Stuart / Treasure Coast | Pat Price, Mike Holliday, Scott Fawcett | Thin |
| Palm Beach / Jupiter | Josh Jorgensen, Mark Lamb, George Labonte | Thin outside BlacktipH |
| Fort Lauderdale / Miami | Boyle, Panos, Bouncer Smith, Poveromo, Vernon, Jimbo Thomas, Dudas, Dana, Doll | Good on swordfish, kites, trolling |
| Florida Keys | Stanczyk, Taute, Mike Genoun, Brandenburg, Connell, Attales | Good |
| Naples / Fort Myers | Stamper, Drogue, Sklorenko | Started; offshore thin |
| Tampa Bay | Mike Anderson, Ray Markham | Thin |
| Big Bend | William Toney, Greg DeVault | Started; no offshore captain |
| Panhandle | Lanier, Mitchell, Barnes, Hotza, Nguyen | Started; no Pensacola captain |
| Outside Florida | Blake Rigby (Venice, Louisiana) | Shown (Samuel decided 2026-12-20) |

## Known gaps

- No YouTube transcripts (see above). BlacktipH swordfish, sailfish and wahoo detail is thin for that reason.
- Black sea bass and blackfin tuna are still thin; St. Augustine and Daytona have no tackle or depth detail yet.
- The magazine batch (2026-12-20) was read through page summaries (`read: summary`). 19 of its tips differ from the
  app's depth or season numbers (marked `differs` with a note: shallow Gulf sea bass and red grouper, Keys yellowtail
  on the patch reefs, winter cobia in February off Jacksonville); they wait for the monthly back-check. A shared
  web-reading limit stopped the batch before about 25 more articles (listed in the research notes).
- Some Space Coast and Florida Sport Fishing sources are 2010-2017; re-check their timing and location tips first.
- All of Rigby's tips come from one podcast, read through a summary, with speakers not labeled.
- Capt. Mike Genoun's seminars and TV episodes are video only. His tips so far come from his Florida Sport Fishing
  articles; pasted transcripts of the Terminal Tackle and Queen Snapper / Snowy Grouper seminars would add a lot.
  Many Florida Sport Fishing articles carry no byline and are not credited to him.
