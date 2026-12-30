# Captain and expert tips library

Everything the app knows from named local captains, seminar speakers and trusted fishing creators lives in one
editable file: **[`data/expert-tips.json`](../data/expert-tips.json)**. This page explains what is in it, how to add to it,
how other features should use it, and how it gets back-checked over time.

Fishing aid only. Not for navigation. Tips are what experts have said in public, written in our own words. They are not
rules. Size, bag and season limits come only from `data/fish-rules.json`.

## What's in it (2026-12-29)

| | Count |
|---|---|
| Experts | 389 (every Florida city has at least four) |
| Sources | 559, each with a link (145 YouTube videos) |
| Tips | 2076 (878 pass the zero-trust grade) |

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
  party-boat basics. His filmed seminars (terminal tackle, wahoo, kite fishing, dolphin, deep dropping, wreck and reef fishing, mutton, snook, grouper, slow-pitch jigging) are in from their transcripts.
- **Seminar speakers statewide**: George Poveromo, Harry Vernon III, Jimbo Thomas, Capt. Mike Anderson (Tampa,
  Reel Animals), John Lloyd (Ponce Inlet).
- **Magazine captains statewide (added 2026-12-20)**: captains who write for or are profiled in Florida Sport Fishing
  magazine, plus Florida Sportsman regional forecast captains, Keys Weekly and Coastal Angler columns: Tim Altman
  (Amelia Island wahoo and cobia), Rick Ryals (NE sea bass), Laidler and Middleton (St. Augustine), 11 Space Coast
  captains (kings, cobia, tripletail, sailfish), Fawcett, Lamb, Labonte, Dudas, Dana, Doll (SE sailfish and kites),
  Joel Brandenburg and Jamie Connell (Keys), Shannon Attales (Islamorada blackfin), Stamper, Drogue, Sklorenko
  (Naples/Fort Myers), Ray Markham (Tampa Bay), William Toney and Greg DeVault (Big Bend), Lanier, Mitchell, Barnes,
  Hotza, Nguyen (Panhandle). Research notes per coast: [expert-tips-research/](expert-tips-research/).
- **Southeast and Space Coast bays, beaches and reefs (added 2026-12-29)**: 23 captains from magazine articles, by `tools/atlantic_areas_2026_12/`: 61 tips and
  48 card and slow-bite lines. Sebastian to New Smyrna reds, trout, black drum and snook; Stuart pompano and mackerel; Miami bonefish, tarpon and trout.
  Sources, the Miami test and what is still missing: [expert-tips-research/2026-12-29-southeast-space-coast.md](expert-tips-research/2026-12-29-southeast-space-coast.md).
- **Release**: Nick Haddad (Florida Sea Grant, Return 'Em Right) on descending devices.

### Video transcripts (added 2026-12-21)

YouTube blocks video pages and captions from the cloud machines Claude works on, so on Dec 21 a Remote Control session
on Samuel's PC pulled English auto-captions with yt-dlp for 72 Florida videos (local captains, Capt. Mike Genoun's
seminars, BlacktipH, Blair Wiggins, Hubbard's Marina, Keys party boats and regional channels) and drafted 542 tips with
timestamps. 541 are in the library (one had an unclear speaker), each source `type: youtube`, `read: full`, with the
moment in the video in the tip's `timestamp`. They were cross-checked like every other tip; 130 pass the trust grade.
Videos, numbers, rule conflicts and leads: [expert-tips-research/2026-12-21-youtube.md](expert-tips-research/2026-12-21-youtube.md).
On Dec 24 Samuel sent nine more of Capt. Mike Genoun's seminars. They were read in the built-in browser of the Claude app on his PC
("Show transcript" on the video page) and added by `tools/genoun_seminars_2026_12/`: 80 tips (46 pass), five rigs, and lines on the fish cards.
The same day `tools/captain_videos_2026_12/` added 18 more Florida videos from Genoun and six other captains and hosts: 76 tips (27 pass) and 28 card and slow-bite
lines ([notes](expert-tips-research/2026-12-24-youtube-more-captains.md)).
Later on Dec 24 `tools/captain_seminars_2026_12/` added 22 recorded seminars: 15 more of Genoun's, and talks from Jacksonville, Orlando and Tampa Bay. 91 tips (38 pass) and
48 card and slow-bite lines. The list of seminars, done and not done: [expert-tips-research/2026-12-25-seminars.md](expert-tips-research/2026-12-25-seminars.md).
The same evening `tools/podcast_winners_2026_12/` added tournament winners and podcasts: 42 tips (21 pass) and 12 card and slow-bite lines, from Capts. Kris Nowicki,
Art Sapp, Ray Rosher and Nathan Stuart, Frank Vining, Clayton Kirby and others. Which wins were checked, and where they disagree:
[expert-tips-research/2026-12-24-podcast-winners.md](expert-tips-research/2026-12-24-podcast-winners.md).
On Dec 29 `tools/destin_tips_2026_12/` added Destin and the rest of the Panhandle: 148 captain tips here and 16 writer and shop tips in `data/community-tips.json`, 69 card lines and 12 slow-bite lines, every tip checked on its page a second time
by another reader ([notes](expert-tips-research/2026-12-29-destin.md)).
On Dec 29 `tools/east_coast_2026_12/` added a second round for the Space Coast and Southeast: 89 tips (37 pass), 81 card lines and 3 slow-bite lines, checked by a second reader
([method, gaps](../tools/east_coast_2026_12/README.md)).
On Dec 29 `tools/sw_bigbend_2026_12/` added the Big Bend and Southwest: 50 tips (37 pass) from 20 captains new to the library, 52 card lines and 4 slow-bite lines
([notes](expert-tips-research/2026-12-29-southwest-big-bend.md)).
On Dec 29 `tools/gulf_states_2026_12/` added Alabama, Mississippi, Louisiana and Texas: 168 tips (52 pass) from 69 captains and anglers, hidden until the map covers their water
([notes](expert-tips-research/2026-12-29-gulf-states.md)).
The same day `tools/northeast_2026_12/` added seven for Northeast Florida, one captain new to the library (Flagler Beach) ([method](../tools/northeast_2026_12/README.md)).
On Dec 29 `tools/keys_2026_12/` added the Keys, Florida Bay and Biscayne Bay: 174 tips (53 pass) from 67 captains and guides, 147 card lines and 23 slow-bite lines
([method, limits, gaps](../tools/keys_2026_12/README.md)).
A second round for the Southwest and Big Bend the same day: 66 tips, 30 usable, and what has no good source
([notes](expert-tips-research/2026-12-29-southwest-big-bend-gaps.md)).
Notes, disagreements and leads: [expert-tips-research/2026-12-24-youtube.md](expert-tips-research/2026-12-24-youtube.md).
To add more videos: read them the same way in the desktop app's browser, run yt-dlp on Samuel's computer again (about 30 videos were rate-limited, mostly Big Bend and
St. Augustine), or paste a transcript from the YouTube app ("Show transcript") into a chat with Claude.

## Trust grades and forum/club tips

Every tip here, and every captain, also gets a zero-trust grade in `data/tip-grades.json`, built by
`python3 -I tools/grade_tips.py` together with the forum, club and store tips in `data/community-tips.json`.
Method, numbers and sources: [TIP-TRUST.md](TIP-TRUST.md). Zero trust applies here too: Plan my trip shows a captain tip only when its grade is C or better (Samuel, Dec 20),
so set `review.status` after back-checking and re-run the grader.

## The file

Top level: `policy`, `enums`, `experts[]`, `sources[]`, `tips[]`.

**Expert**: `id`, `name`, `role`, `home_port`, `city` (roster group, see `enums.city`), `known_for` (species ids),
`region_ids`, `links`, `identity_confidence` and `identity_note` (how we know who this is), `permission`
(`status`: not_asked / asked / granted / declined), and `owner_review` (something Samuel should decide before the
expert is featured by name; `owner_review_status` pending/done). `wins` (optional): tournaments won, each with `event`, `year`, `species`, `url`, `note`.
Only wins checked in the event's own or published results go here; a claimed win goes in the source note. Plan my trip shows the win next to the name, puts that
person's tips on that fish ahead of others of the same kind, and the grader adds 5 points.

**Source**: `id`, `expert_ids`, `type` (youtube, article, seminar, website, podcast, interview), `title`, `url`,
`publisher`, `date`, `read` (full, summary, title_only), `note`.

**Tip**:

| Field | Meaning |
|---|---|
| `id`, `expert_id`, `source_ids` | who said it and where |
| `species` | species ids from `data/hotspot-rules.json` (`[]` = general) |
| `regions`, `where_note`, `months` | app region ids (NE, ECF, SE, KEYS, SW, BIGBEND, PAN, and AL, MS, LA, TX, which stay hidden until the map covers them), place in words, months 1-12 |
| `category` | tackle, rig, bait, depth, location, timing, technique, fight, release, safety, boat_handling |
| `summary` | one-line headline in angler language |
| `claim` | the tip, paraphrased, numbers kept |
| `quote` | optional, 20 words or fewer, only the expert's own words |
| `timestamp` | mm:ss in a video, when known |
| `gear` | rod, reel, main_line, leader, hook, weight, lure_or_bait, other (null when not given) |
| `depth_ft` | `{min, max, of: "bottom" or "bait"}` |
| `depends_on`, `place_bound` | optional: the `bait` and `structure` a tip needs, so it can be shared with water that matches. Structure words: rig, wreck, reef, jetty, dock, bridge, grass, oyster, buoy, pass, beach, marsh, mangrove, river, open_water. `place_bound: true` = never share it: one place only, or it leans on a local rule or hazard |
| `water_temp_f`, `troll_knots` | optional, `[low, high]` |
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

## Tested against real catches

`tools/captain_tests_2026_12/` (Dec 25, 2026) checked 165 claims from 110 tips against government catch records from the water each claim is about
(`tips[].regions`, or the captain's home water in `experts[].region_ids` when that is empty). 40 hold, 21 don't, 104 can't be judged. Round 2 did the same for the 91 seminar tips: 29 checks from 17 tips, 10 hold, 4 don't, 15 can't be judged.
Seven fish got new best months from it (Samuel's pick).
Results by tip id, method and limits: [README](../tools/captain_tests_2026_12/README.md). To test new tips, write a new claims file like `claims-2.json` and commit it before running.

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
`python3 -I tools/check_expert_tips.py` prints the live roster. Status on 2026-12-21 (YouTube names in italics):

| City | Captains in the file | Status |
|---|---|---|
| Jacksonville / Mayport | Sipler, Cockerham, Eggers, Starling, Dingman, Bump, Stuart, Altman, Ryals, Waltz, Faver (+ quoted anglers), *Sea-Squatch Fishing, Reel Hazardous, Just Fishing in Florida, Salt Strong* | Good; Waltz and Faver need tips |
| St. Augustine | Laidler, Middleton, *Freedom Fishing, North Florida Saltwater Fishing* | Thin |
| Daytona / Ponce Inlet | John Lloyd, Bob Stone, John Ellis, *Dustin Lee Outdoors, Hardcore Fishing of Daytona* | Good on bottom fishing and kings |
| Space Coast | Cameron, Le, Spoerle, Kosiba, Tanner, Austin, Van Horn, Lum, Palermo, Corr, Gorichky, *Blair Wiggins, Jim Ross, JohnnyJigsTV, coltonsoutdoors* | Good on kings, cobia, tripletail |
| Stuart / Treasure Coast | Pat Price, Mike Holliday, Scott Fawcett, *Eric Davis, Florida Sport Fishing TV, FishAholic, Sam Heaton* | Started |
| Palm Beach / Jupiter | Josh Jorgensen, Mark Lamb, George Labonte, *Carl Torsen, Scott Walker, Bar Jacks, GotEmOnGreg, Steve Roger* | Good |
| Fort Lauderdale / Miami | Boyle, Panos, Bouncer Smith, Poveromo, Vernon, Jimbo Thomas, Dudas, Dana, Doll, *The Offshore Show, Hog Squad (Capt. Dylan), Real Guides, Landshark Outdoors* | Good on swordfish, kites, trolling |
| Florida Keys | Stanczyk, Taute, Mike Genoun, Brandenburg, Connell, Attales, *Andy Mill, Michael Sisto, Capt. Matt (Marathon), Billy Roach, Walt Mason, Tank Diaz, Boat Daddy* | Good |
| Naples / Fort Myers | Stamper, Drogue, Sklorenko, *Fisher Family Adventures, Capt. Gordy, Jason Diver* | Good |
| Tampa Bay | Mike Anderson, Ray Markham, *Dylan Hubbard, Alex Applefield, GROUPERMVP, Randall Shaw, See Ya Dude, Badfish TV, Hog Squad* | Good |
| Big Bend | William Toney, Greg DeVault, *Capt. Matt (GON), NickeeGee* | Thin offshore |
| Panhandle | Schroeder, Peeples, Nelson, Lake, Robson, Jarvis, Walker, Pat and Don Dineen (Destin area), Barnes, Hotze, Hunter (30A), Massey, Barton, Reed, Kelly (Pensacola), Leake, Scruggs, Chennaux, Burkett, Nguyen (Panama City), Lanier, Mitchell, Romiti, *Southern Salt and Saltwater Mercs (Pensacola), VitaminDee TV, Otwell Outdoors, FishingBooker* | Good; thin on wahoo, boat kings and FADs |
| Alabama (hidden for now) | Rutland, Garmeson, Kight, Annan, Deas, Rogers, Day, Knight, Broughton, Soto, Collier, Thornton and others | Good, 2026 reports |
| Mississippi (hidden for now) | Schindler, Bellais, Moore, Brodie, Sullivan, Williams, McDonnell, Brumfield and others | Thin, mostly 2011-2017 |
| Louisiana (hidden for now) | McKnight, Caballero, Marvel, Covington, Wanko, Wagoner, Pellegrin, Rando, Frenette and others | Good on wahoo, tuna, swordfish |
| Texas (hidden for now) | Cardwell, Platt, Gueldner, Doxie, Jennings, Farah, Ging, Smith, Uzzle, Barrera and others | Started |
| Outside Florida | Blake Rigby (Venice, Louisiana) | Shown (Samuel decided 2026-12-20) |

## Known gaps

- YouTube transcripts: about 30 videos are still to pull (Big Bend and St. Augustine thin). Most YouTube tips are one creator's report (grade D) until someone else says the same.
- Black sea bass and blackfin tuna are still thin; St. Augustine and Daytona have no tackle or depth detail yet.
- The magazine batch (2026-12-20) was read through page summaries (`read: summary`). 19 of its tips differ from the
  app's depth or season numbers (marked `differs` with a note: shallow Gulf sea bass and red grouper, Keys yellowtail
  on the patch reefs, winter cobia in February off Jacksonville); they wait for the monthly back-check. A shared
  web-reading limit stopped the batch before about 25 more articles (listed in the research notes).
- Some Space Coast and Florida Sport Fishing sources are 2010-2017; re-check their timing and location tips first.
- All of Rigby's tips come from one podcast, read through a summary, with speakers not labeled.
  Many Florida Sport Fishing articles carry no byline and are not credited to him.
