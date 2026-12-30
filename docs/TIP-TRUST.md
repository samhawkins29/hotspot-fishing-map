# Forum, club and store tips, and how much to trust them

Fishing aid only. Not for navigation. Tips are what people posted in public, in our own words. They are not rules.
Size, bag and season limits come only from `data/fish-rules.json`.

This page covers three files:

| File | What it holds | Edited by |
|---|---|---|
| [`data/community-tips.json`](../data/community-tips.json) | Tips from fishing forums, fishing clubs and tackle-store pages, with the posters, sites and sources | hand / Claude |
| [`data/expert-tips.json`](../data/expert-tips.json) | Tips from named captains (see [EXPERT-TIPS.md](EXPERT-TIPS.md)) | hand / Claude |
| [`data/tip-grades.json`](../data/tip-grades.json) | A grade for every tip and every poster in both files | built by `tools/grade_tips.py` only |

## The rule: zero trust

Every poster and every tip starts at **0 points: grade F, don't use**. Nothing gets shown in the app because someone
said it, or because they said it loudly, often or with a captain's title. Trust is earned only when the tip is
checked against something we can measure:

1. **The app's science**: `data/hotspot-rules.json` (depth, water temperature and season for each fish, built from
   FWC, NOAA and peer-reviewed work), the trolling library and the fish's file in `docs/species/`.
2. **Agency and peer-reviewed sources**: FWC/FWRI, NOAA (SEFSC, SERFS, SEAMAP), Sea Grant, UF/IFAS, papers.
   Magazines and charter sites don't count here.
3. **Independent agreement**: a different person, in a different thread or article, saying the same thing.
   Two tips that cite the same page (same URL once the scheme, `www.`, query string and trailing slash are dropped; a YouTube link keeps its `v=` video id, so two different videos stay two sources)
   count as the same article even when they were filed under different source ids.
   Two people in the same thread or the same article are not independent. A forum poster who is a known captain
   counts as that captain, not as a second voice.
4. **The catch log** (later): logged catches that match or don't match the tip.

A **poster's grade carries to their other posts**: someone whose tips keep checking out gets a small boost on their
next tip, and someone whose tips conflict with data gets marked down. The carry uses only the poster's *other*
tips, so a tip can never boost itself.

## How a tip is scored

`python3 -I tools/grade_tips.py` does all of this and writes the reasons next to each grade
(`--explain <tip id>` prints them). The numbers live at the top of the script; change them there and here together.

| Check | Points |
|---|---|
| Depth fully inside the app's core depth for that fish | +15 |
| Depth inside the app's wider range | +8 |
| Depth outside the app's range | -15 |
| Months match the app's season for that fish and region (average 0.5 or more) | +10 |
| Names a month the app says the fish is scarce (under 0.25) | -10 |
| Water temperature fits the app's range (±2 °F of the best band) | +10 |
| Water temperature outside the app's range | -10 |
| *Automatic science checks above, capped at* | +30 |
| Hand back-check `agrees` (read against the species file and trolling library) | +15 |
| Hand back-check `differs` | -5 |
| Hand back-check `conflicts` or `retired` | blocked: grade F, never shown |
| Each agency / peer-reviewed / survey source that backs it (with a link), capped +35 | +25 |
| Each independent poster or captain who says the same (hand-linked), capped +36 | +12 |
| Each independent poster whose numbers line up (depth, troll speed or months, found by the script), capped +18 | +6 |
| Each independent contradiction | -20 |
| Each logged catch that agrees, capped +20 / each that disagrees (later) | +5 / -5 |
| First-hand (they did it or caught it) | +5 |
| About a fish they won a tournament on, win checked in published results (`experts[].wins`) | +5 |
| Specific and checkable (depth, temp, speed, or months plus region) | +5 |
| Only the title of the source was read | -10 |
| Timing, place or depth info 10+ years old | -10 |
| Each reply in the thread that agreed, capped +9 | +3 |
| Each reply that pushed back, capped -15 | -5 |
| Seller or sponsor talking about gear (tackle, rig, bait) | -5 |
| Poster's grade from their other tips | +25% of it |

Points are kept between 0 and 100.

**Poster score** = sum of their tips' own points / (number of tips + 3). The "+3" is the zero-trust part: a poster
with one great tip still scores low until more of their tips check out. +5 if who they are is public and known
(accountable, not more accurate). -10 for each of their tips marked `conflicts`.

| Grade | Score | In the app |
|---|---|---|
| A | 80+ | shown: "checked: strong" |
| B | 60-79 | shown: "checked" |
| C | 40-59 | shown: "checked: some support" |
| D | 20-39 | not shown: "unverified: one angler's report" |
| F | under 20, or disputed | not shown: "don't use" |

**Use flag**: a tip is used only at 40 points or more and when it isn't disputed. In practice that needs the
app's science to agree *and* at least one more independent check (a second person or an agency source).

### Why these numbers

- Agency and peer-reviewed support is worth the most because it rests on surveys and measurements, not one boat's day.
- Independent agreement is next: two unrelated anglers rarely make up the same depth or month.
- Matching the app's own science is worth less than an outside check, because the app's ranges are wide and a tip
  can sit inside them by luck. That is also why the automatic checks are capped at +30.
- Old timing and place info loses points because patterns shift (a 2008 report may not hold now). Rig and tackle
  info doesn't age the same way.
- Sellers aren't wrong, but they recommend what they sell, so their gear tips need a little more support.

### Captain tips are graded too

The same script grades every tip in `data/expert-tips.json` and every captain, with the same numbers.
**Zero trust applies to captains too** (Samuel's pick, Dec 20): Trip prep shows a captain tip only when its grade says
use (C or better, 40+ points), on top of the rules in [EXPERT-TIPS.md](EXPERT-TIPS.md). A new captain tip that isn't
in `data/tip-grades.json` yet is not shown. On Dec 20 that left 77 of 465 captain tips usable (14 for NE Florida in
December), so back-checking captain tips (`review.status`, and links from forum/club tips that say the same) is the
fastest way to fill Trip prep back in.
After the same-day cross-check (links between captains, agency sources, a strict link audit; see
[expert-tips-research/2026-12-20-crosscheck-leads.md](expert-tips-research/2026-12-20-crosscheck-leads.md)), 211 of 465
are usable (35 for NE Florida in December).
On Dec 21, 541 YouTube transcript tips were added and cross-checked the same way: 359 of 1006 captain tips
are now usable (55 for NE Florida in December). See [expert-tips-research/2026-12-21-youtube.md](expert-tips-research/2026-12-21-youtube.md).
On Dec 24, 80 tips from nine more Capt. Mike Genoun seminars were added: 430 of 1094 captain tips were usable.
The same day 76 tips from 18 more Florida videos were added: 462 of 1170 were usable.
Later on Dec 24, 91 tips from 22 recorded seminars were added: 506 of 1261 were usable.
That evening 42 tips from tournament winners and podcasts were added: 535 of 1303 were then usable (572 of 1353 since Dec 29, with the Big Bend and Southwest captains). A checked win counts for only 5 points: winning shows skill, but doesn't prove each tip.
Also on Dec 29, 61 tips for the Southeast and Space Coast were added: 620 of 1440 are now usable.
Later that day Destin, and then Alabama to Texas, were added: 753 of 1756 are now usable. 52 of those are for the four states and stay hidden until the map covers their water.
A second round for the Southwest and Big Bend made it 784 of 1823.

### Grades never change scoring

The hot spot map, the trolling route and the rules are not touched by tips or grades. When several independent,
well-graded tips disagree with `data/hotspot-rules.json`, that's a proposal for the normal rules back-check
([SCORING.md](SCORING.md)) and Samuel's typed "Ok".

## Where the tips come from (2026-12-20)

96 tips from 46 posters and 40 sources across 30 sites checked (13 blocked, 8 partial). After the first back-check:
37 tips usable (A 7, B 14, C 16), 31 D, 28 F (some forum tips gained support from the new captain tips).

| Site | Kind | Access | Tips |
|---|---|---|---|
| Jacksonville Offshore Sport Fishing Club (jaxfish.com): public newsletters 2006-2022, meeting pages | club | ok | 27 |
| Coastal Angler magazine: JOSFC and NE Florida Marlin Association columns | magazine | ok | 8 |
| West Palm Beach Fishing Club: Tight Lines magazines 2012-2013 | club | ok | 10 |
| Florida Sportsman tournament write-up (2012 NEFMA) | magazine | ok | 1 |
| Strike-Zone Fishing (Jacksonville, Beach Blvd): how-to pages | store | ok | 8 |
| Kingfish Zone (Strike-Zone's kingfish shop): tips page | store | ok | 4 |
| InTheBite magazine: 2026 article quoting Strike-Zone's owner | magazine | ok | 2 |
| Panhandle writers and one shop (Florida Sportsman, Marlin, Sport Fishing, Great Days Outdoors, Scuba Diving, BlueWater Outriggers), added Dec 29 | magazine, store | ok | 16 |
| TigerDroppings Outdoor Board (Florida trips by visiting anglers, mostly Panhandle) | forum | ok | 36 |

**"Wahoo Zone" and "Strike Zone"**: Strike-Zone Fishing is the Jacksonville tackle store at 11702 Beach Blvd
(strike-zonefishing.com, with a hyphen). Wahoo-Zone (wahoo-zone.com) is its online wahoo-tackle shop, and
kingfishzone.com is a sister shop; InTheBite (March 2026) names Dave Workman Jr. as owner of both. Wahoo-Zone has
products only, no reports. Strike-Zone's weekly reports are on Facebook and Instagram, which need a login, so they
were not read. Workman is a long-time partner in C&H Lures, so lure tips from the shop are flagged as a seller's.

**Blocked (never read)**, with the reason recorded in `communities[]`:

- **The Hull Truth**: its Internet Brands terms forbid copying or derivative use by robots.
- **Florida Sportsman Forum**: forums.floridasportsman.com now redirects to the magazine home page; the forum looks gone.
- **Pensacola Fishing Forum, Pier and Surf, Tidal Fish**: robots.txt sends AI agents to a TollBit pay-to-crawl wall.
- **StripersOnline**: robots.txt blocks Claude outright.
- **CharlestonFishing.com** (lots of Jacksonville Ledge wahoo threads): terms forbid automated access.
- **CyberAngler**: terms forbid scraping and derivative works.
- **iboats, Florida Outdoor Forums, BD Outdoors**: robots.txt couldn't be read, so left alone.
- **"Wahoo Junkies"**: no website, forum or tournament by that name found; probably a Facebook group.
  Facebook groups need a login and their terms forbid collection.

**Partial** (worth another look): First Coast Fly Fishers (public PDF newsletters; robots.txt not checked yet),
Boatless Fishing Forum (allowed, but thread pages wouldn't load), The Florida Bite NE report, Beach Gazette and Pro
Angler reports (robots.txt not checked), Ancient City Game Fish Association and Jacksonville Bluewater Club (no
public reports found).

Two slips during collection, recorded so nobody repeats them: one CyberAngler page and one Florida Bite page were
opened before their terms/robots.txt were checked. Nothing from either was used.

## Rules for adding tips

1. Check the site's robots.txt and terms first. If either forbids it, add the site to `communities[]` with
   `access: "blocked"` and the reason, and stop. No logins, members-only areas or Facebook groups. Never FishTrack,
   Garmin/ActiveCaptain, Navionics, divespots.com or paid lists.
2. Paraphrase. Keep numbers. Quotes optional, 20 words or fewer, the poster's own words. Link the exact thread or page.
3. Public screen names only. Never try to find out who an anonymous poster is. Never store spot coordinates.
4. Never store limits. Never imply a poster, club or store endorses the app.
5. New tips go in with `review.status: "unchecked"` and an empty `verification` block. They start at F.
6. Back-check: fill `verification.supported_by` (other tip ids from different people, either file),
   `verification.science_support` (`{kind: agency|peer_reviewed|survey_data, url, note}`, a URL you actually saw
   back the point), `verification.contradicted_by` and `review`.
7. Run `python3 -I tools/grade_tips.py`, then `python3 -I tools/check_community_tips.py` (must print `OK`; it also
   fails if the grades are out of date) and commit all three data files.
8. CHANGELOG entry.

### `data/community-tips.json` fields

Top level: `policy`, `enums`, `communities[]`, `posters[]`, `sources[]`, `tips[]`.

- **Community**: `id`, `name`, `kind` (forum, club, store, magazine_forum, ...), `url`, `city`, `region_ids`,
  `access` (ok, partial, blocked), `terms_note` (what robots.txt and the terms say, with links), `note`.
- **Poster**: `id`, `handle` (as posted), `name` (only if they state it publicly), `kind`, `community_ids`, `city`,
  `region_ids`, `links`, `identity_confidence`, `identity_note`, `conflict_of_interest`, `expert_id` (same person in
  `data/expert-tips.json`).
- **Source**: `id`, `poster_ids`, `community_id`, `type`, `title`, `url`, `publisher`, `date`, `read`, `note`.
- **Tip**: same fields as a captain tip (see [EXPERT-TIPS.md](EXPERT-TIPS.md)) with `poster_id` in place of
  `expert_id`, plus `water_temp_f` and `troll_knots` (`{min, max}`), `report_date`, `replies_agree`,
  `replies_disagree`, `note`, and `verification` (`science_support`, `supported_by`, `contradicted_by`, `catch_log`).

## Ongoing back-check

Monthly, with the captain tips back-check:

1. Fill the partial sites above when their robots.txt and terms allow it, and look for new club newsletters
   (JOSFC posts them) and new posts.
2. Work D tips with numbers first: a second source or an agency link can lift them to C.
3. When the catch log has enough trips, fill `verification.catch_log` for tips it can test (depth, month, water temp).
4. List what several well-graded independent tips say against the app's science (see below) and decide whether to
   open a rules back-check.

### Leads from the first back-check (not changes)

Each rests on one or two reports, so none is a rules change yet:

- **SE Florida dolphin timing**: Capt. Bouncer Smith (West Palm Beach club magazine) says late winter to early
  spring is best; Josh Jorgensen says April is usually poor. Both lean earlier than the app's SE curve.
- **Gray snapper offshore Jacksonville in Dec-Jan**: a JOSFC president reports big mangroves at about 130 ft going
  into January; the app hides NE gray snapper then and its core stops at 120 ft.
- **Blue marlin off St. Augustine in late May at about 400 ft**: the app hides NE blue marlin in May.
- **Strike-Zone gear numbers differ from the app**: 11/0 ballyhoo hook (app 6/0-8/0), 1/8-3/8 oz chin weights
  (app 1/2 oz), "60+ lb drag" (likely reel maximum, not the setting; captains set about 20 lb).
- **NE wahoo**: every speed, temperature, season and setback tip found fits the app. No change needed.
