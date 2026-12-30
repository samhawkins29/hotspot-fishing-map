# Florida Keys, Florida Bay and Biscayne Bay, Dec 29, 2026

Samuel (voice, Dec 29): "the same stuff we have for Jacksonville. Throughout the whole Florida and Gulf Coast", and "very carefully check through and make sure we have all the information we need".
This folder is the Keys part. Next to Jacksonville, the Keys were strong on yellowtail, mahi and mutton, and thin on what most boats go for: redfish, bonefish, snook and barracuda had no local how-to at all.

## Files

| File | What it does |
|---|---|
| `add_tips.py`, `tips.json`, `lines.json` | 174 tips from 67 captains and guides, 147 card lines, 23 slow-bite lines, 24 "why this spot" notes. Only adds, safe to run again |
| `closed_areas.py` | Waters nobody may enter, two paddle-only bays and the January 2027 anchoring ban, into `data/closed-areas.json`. Needs shapely and the internet |
| `key_west_bases.py` | Navy and Coast Guard waters at Key West and Boca Chica, into `data/closed-areas.json`. Needs shapely and the internet |
| `ramps.py` | Fees, hours and warnings at 13 ramps |
| `seasons.py` | Opens the months in which the app hid bluefish, knobbed porgy and gag although anglers catch them. `--undo` puts them back |
| `best_months.py` | The "best months" test. Needs the project files |

After a conflict: take main's copy of every shared data file, run these five again, then the builds in [CHECKS](../../docs/CHECKS.md).

## How it was checked

- 399 facts were each read on their page twice, the second time by a reader who did not write them: 153 needed a fix, 4 were dropped, 5 were never reached and are not used.
  The usual fault: the writer's words credited to the captain, or a month the page never named.
- The page reader sometimes shortens a sentence, so "right" means the page says it, not that every word was compared.
- 53 of the 174 tips pass the grade and can show. The rest stay in the library, hidden, until a second captain or a study backs them.

## What the catches said (NOAA dock interviews, 2015 to 2025)

| Fish | Result | Used? |
|---|---|---|
| Redfish | Aug and Sep: on 17% of trips inside 10 miles, 5% otherwise. Holds in both halves, and without the busiest dock (4% against 2%) | Yes |
| Bluefish | Nov to Mar 2.0%, otherwise 0.2%. Holds 2005-2014 too | Yes, card line and season |
| Knobbed porgy, gag | Nov to Mar and Jul; May | Season only |
| Seatrout and ladyfish, Apr and Sep | Looks strong, but it is all one dock: without it 4.9% against 4.8%, and 3.4% against 3.4% | No |
| Bonefish, Oct | 17 trips; 8 without the busiest dock | No, too few |
| Barracuda, Aug and Oct | Holds, but September between them doesn't | No |
| Snook, Sep and Oct | Holds | No: a closed-season fish gets no "best month" line |
| Gafftopsail and hardhead catfish | Caught most of the year, hidden here | Left hidden, for Samuel to say |

## Where sources differ from our settings (not changed)

- **Tripletail:** two Islamorada captains fish them in winter and in March and April; we have October to April as the slowest months. Too few interviews to settle it.
- **Cubera:** two captains fish 180-250 ft, and September; our best depths are shallower and September is low.
- **Cero:** patches in 10-30 ft; our best depths are deeper. **Sailfish:** 15-60 ft in winter ballyhoo showers; we start deeper.
- **Wahoo:** one Key West captain has a June and July bite under floating debris; summer is our lowest season.
- **Bonefish tide:** low and rising, high and falling, and low and falling each have a guide behind them. They describe seeing fish, feeding fish and different flats.
- **Golden tilefish off Miami** sit in 500-600 ft; the Keys tip says 800-1,200 ft.

## Still missing

- No good source: a named Keys captain for cero, almaco, triggerfish, grunts, yellowfin, yellowedge grouper, silk and blackfin snapper; barracuda tides; sheepshead on Gulf wrecks; bonefish best months from catches.
- Biscayne Bay rests mostly on one magazine article.
- Motor rules (`motor_zones.py`, `data/motor-zones.json`, Dec 30): pole-only, pole or idle, no-motor, idle-speed and motors-off water, and closed keys, from the park's and NOAA's outlines. No score changes. Limits:
  - The park's outlines are its 2015 plan. In 2019 the park said the old channels at Dump Key, North Jimmy, Pollock Key and Bob Allen South Cut would become pole/troll; whether they did was not found. Signs win.
  - A few channel lines graze a zone and Terrapin Bay West runs through one. The gap drawn there is 30 m wide, our number.
  - On the park's map as idle speed but not found in its written rules, so left out: Long Sound, Trout Cove, East Cape shore, Alligator Bay. Also the Marquesas turtle zone, which NOAA maps but Appendix III does not list.
  - No outline found: East Creek (no motors), West Lake (6 hp or less), Coot Bay Pond, Homestead Canal, the canoe trails, the closed part around Dove Key, posted water around Duck, Sandy, Porjoe and Tern Keys.
  - The day plan checks the stop, not the water on the way there.
- Key West bases (`key_west_bases.py`, Dec 30): stopping is banned in all six, so no hot spots there. Limits:
  - Three let boats pass through a channel. The outline covers the channel, and the card names it. "Only there" is our reading: the rule lists the ways through and bans stopping everywhere.
  - NOAA draws Navy areas 3 (Trumbo Point) and 4 (Fleming Key) as one shape. Boats may pass through part of area 3, so it is cut in two: the rule's area 3 corners, the Coast Guard zone and Fleming Key Cut on one side, Fleming Key on the other. The first try had one "no entry" card over Fleming Key Cut; a second reader caught it.
  - The rule's older corner points (areas 1, 2 and 5) sit about 175 ft off NOAA's outlines, the size and direction of the change from the 1927 map datum to today's. The rule doesn't name its datum. We follow NOAA, and move the area 3 corners by the same amount.
  - Not drawn: the moving 100-yard zones around cruise ships and hazardous cargo ships (33 CFR 165.761).
- Ramps: no official page lists a boat rinse. Key West ramp fees and the state of White Street Pier were not found. Pelican Harbor's page gives no fee amount.
- NOAA's own pages disagree on whether Rock Key is still a no-fishing zone. It stays closed here.
