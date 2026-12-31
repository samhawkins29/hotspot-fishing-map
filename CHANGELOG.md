# Changelog

Every change to the app, newest first: **when** it was made, **what** changed, and **why**.
Times are US Eastern (Jacksonville) and are when the change was merged into `main` and went live.

**Rule: every change adds an entry here in the same pull request.** Use the template at the bottom.

---

## Open pull requests (not live yet)

Move each one into its date below, with the merge time, when it merges.

### Pending merge — Turn your planned trip on and off on the map ([#236](https://github.com/samhawkins29/hotspot-fishing-map/pull/236))

- **What:** a new switch in **Plan**, right under Plan my trip: **My trip on the map**. On shows your numbered stops and your trolling line. Off hides them and keeps the trip, so on again brings the same trip back. The Plan button has a dot while it is on. With nothing planned yet, the row
  opens Plan my trip. The stops now also stay on the map while you change the trip, and after the app closes and opens again, until the day has passed.
- **Why:** Samuel: "we need to be able to toggle the plan on and off simply in the plan button". Before, the stops could only be shown from inside the trip, and were gone when you opened it again.
- **Good to know:** off also puts back the fish and the trolling route if the planner turned them on to draw your line. There is no line between stops, because a straight one could cross land. A trolling line drawn before this change shows its stop, not its line.
- **Tested:** `dev/tripmap-check.mjs` at tablet, upright tablet and phone size, with saved trips, a trolling line, no trip and no signal. **Not tested:** a real tablet or a boat.

## 2026-12-31

### 10:12 AM — Local how-to for Space Coast croaker and jack crevalle, and Panhandle mullet ([#233](https://github.com/samhawkins29/hotspot-fishing-map/pull/233))

- **What:** five new lines on three fish cards. Croaker at Sebastian Inlet on pieces of shrimp or Fishbites, big jacks near bait pods off Port Canaveral or on topwater plugs closer to shore, and Panhandle roe mullet with a cast net off a dock in November. No score, season or depth changes.
- **Why:** these were the last fish people go for in those two areas with nothing local on how to catch them.
- **Tested:** each page read twice, then all five lines checked by a separate reader, who found one to fix. Fish guide, shared tips and fish file checks, and the cards on a phone and a tablet.
- **Not tested:** none of it on the water. The mullet line rests on one tackle shop. [Sources and limits](tools/last_howto_2026_12/README.md).

### 9:51 AM — The app gets over a dropped file when it opens ([#234](https://github.com/samhawkins29/hotspot-fishing-map/pull/234))

- **What:** if Chrome loses one of the app's files while opening, the app now opens again by itself, in a second or two. If that keeps failing it says "The app did not open", with a big **Try again** button. The same goes for the file that
  draws the map: losing it used to leave an empty chart. It never does this once you have touched the app, or during a man overboard: then a button waits for you.
- **Why:** offshore with no signal, an app that doesn't open means no chart and no Man overboard. It happened about once in a few hundred opens on test computers, even though the files were saved. Not seen on a real tablet.
- **Good to know:** what sets Chrome off is not known, so this gets the app past it and doesn't stop Chrome doing it. New check: `dev/open-check.mjs`, also run on GitHub. More: [docs/OFFLINE.md](docs/OFFLINE.md), "When a file is dropped".

### 3:42 AM — 13 more fishing piers in Mississippi, Louisiana and Texas ([#232](https://github.com/samhawkins29/hotspot-fishing-map/pull/232))

- **What:** the piers we knew of but had not placed. Jim Simpson in Long Beach, Libby Milner Roland in Gulfport, six in Biloxi, the ADA pier at Grand Isle, Leeville, and three in Port Aransas. 51 in all.
- **Also:** exact spots for Seawolf Park, Goose Island, Forrest Avenue and Grand Isle State Park. The new free 960-foot pier just before Grand Isle now has its own name and says Open. Biloxi's Lighthouse Pier says Closed.
- **Why:** Samuel (Dec 29, voice) wants the same information in every Gulf area, and these were the gaps left in the pier list.
- **Not tested:** no pier was called or visited. Six have only a rough place, so they get no dot. A few near Rockport and Texas City are still missing.

## 2026-12-30

### 6:32 PM — State lines, and roads and towns from Georgia to Texas ([#229](https://github.com/samhawkins29/hotspot-fishing-map/pull/229))

- **What:** the map now shows where one state ends and the next begins, from Georgia to Texas and down to Mexico, as a dashed line with each state's name on its own side. Interstates, US highways, state roads and town names no longer stop at
  the Florida line: Georgia, Alabama, Mississippi, Louisiana and Texas have them too, and a search finds those towns. One switch in Maps turns all of it on or off ("Roads, towns, state lines"). Works with no signal.
- **Why:** Samuel (Dec 30): "Add Stateline and the highways/roads to the maps". The land outside Florida was empty.
- **Good to know:** state lines stop at the coast. They show where you are, not whose fishing rules count on the water. No local streets. Source: USGS The National Map (Census TIGER roads and outlines). Mississippi to Texas is read only
  once you look there, so opening in Florida costs 0.15 MB more. New check: `dev/land-check.mjs`.
- **Also:** the red snapper rings off Mississippi to Texas (#228) now have their place in the drawing order, so your boat and the route are never under them.

### 6:15 PM — Local how-to for fish that had none in the Southeast, Southwest and Big Bend ([#231](https://github.com/samhawkins29/hotspot-fishing-map/pull/231))

- **What:** 22 new lines on 17 fish cards. Examples: a trap in a sand hole for Tampa Bay pinfish, a chicken rig in 50-70 ft for lane snapper off Stuart, live crabs at the Jensen and Stuart causeways for tarpon. Each names its source.
  One line, on big seatrout, also shows in the Keys, Southwest and Big Bend, with the captain's name and port. No score, season or depth changes.
- **Why:** part of giving every area the same information as Jacksonville. These fish only showed general advice there.
- **Still missing:** how to catch barracuda in the Southeast north of Miami. No good source was found, so the card says nothing local.
- **Tested:** every page read twice, then all 22 lines checked against their pages by a separate reader, who found 9 to fix. Fish guide, shared tips and fish file checks, and the cards on a phone and a tablet.
- **Not tested:** none of it on the water. Several sources are old (2007 to 2016). [Sources, limits and gaps](tools/last_howto_2026_12/README.md).

### 5:59 PM — Every fish in Plan my trip ([#230](https://github.com/samhawkins29/hotspot-fishing-map/pull/230))

- **What:** **Add any fish** in Plan my trip now lists every fish in the app, whatever the kind of trip, with a **Find a fish** box. A fish that can't be planned from your port on your day says why: hardly ever caught there, not around that month, too far, or no water that scores.
- **Long runs:** the planner used to stop at 70 nm for offshore fish and 55 nm for bottom fish. It now finds swordfish from Marco Island to Clearwater, and golden tilefish, blueline tilefish and snowy grouper off Mayport. It says how many miles, and to check your boat's range.
- **Swordfish out of Destin:** about 56 nm out in about 970 ft, one search away.
- **Very long runs are only planned to good water** (55 or more) on the same coast. A day that ends after midnight now says so, and the float plan gets the right date.
- **A fifth fish** now says which one came off your trip.
- **No score, season or limit changes.** The fish picked for you are chosen the same way.
- **Why:** Samuel (Dec 30): "We need to add all the fish to the planner. I can't do swords out of Destin."

### 4:42 PM — Fishing piers from Alabama to Texas ([#227](https://github.com/samhawkins29/hotspot-fishing-map/pull/227))

- **What:** Plan > Fishing piers has 38 piers, jetties and fishing bridges in Alabama, Mississippi, Louisiana and Texas. Each says if a page we read calls it open, the price when we found one, that state's license, and for Alabama and
  Mississippi what anglers catch there this month.
- **On the boat:** nothing changes in Florida. Over there, the list is that side's own. Closed since Hurricane Ida and marked so: the St. Tammany pier in Slidell and Sunset Point in Mandeville.
- **Left blank on purpose:** catches in Louisiana and Texas, because NOAA's angler survey does not cover them.
- **Why:** Samuel (Dec 29, voice) wants those states to have "the same stuff we have for Jacksonville". The piers were the next piece missing.
- **Not tested:** no pier was called or visited. About ten piers are known but not placed yet, so they are missing ([list](tools/gulf_ramps_2026_12/pier_notes.json)).

### 3:55 PM — Ramp fees and closures outside the Keys checked against the people who run the ramps ([#225](https://github.com/samhawkins29/hotspot-fishing-map/pull/225))

- **What:** the launch or parking fee is corrected on 27 ramps: Pinellas, Clearwater, Dunedin, Collier, Naples, Palm Beach County, Boynton Beach, Cape Coral, Canaveral National Seashore and Homosassa.
  Four ramps get a warning: Cedar Key's Number 4 (closed January 4 to about March 5), Fort De Soto (half the ramps shut at a time), Belleair Causeway (two docks out) and Galvez Landing (the county and FWC disagree on whether it is open).
- **Why:** the fees came from FWC's list, which is often years behind. Fort De Soto showed $6 and costs $12. Collier Boulevard showed $4 and costs $10.
- **Also:** Best ramp and Leaving from can now hold a closure that starts later, so a ramp isn't hidden before its first closed day.
- **Tested:** each corrected fee read twice on the page of the city, county or park, the ramp and Leaving from checks, and the ramp card on a phone and a tablet. [What was read, right and unknown](tools/ramp_fees_2026_12/README.md).
- **Not tested:** no one stood at a pay station. State parks and private marinas were not checked, and Jacksonville, Tampa, Volusia and Escambia post no price, so FWC's "free" stays there.

### 3:55 PM — Fish files say the right hiding point ([#225](https://github.com/samhawkins29/hotspot-fishing-map/pull/225))

- **What:** all 105 files in `docs/species` said a month under 0.5 is hidden. The map hides under 0.4 and shows 0.4 to 0.6 as a slow month. The counts of months shown now match the map. Notes only, nothing changes in the app.
- **Why:** anyone reading a fish file would think fish were hidden that the map shows.

### 3:45 PM — Key West: Navy and Coast Guard waters, and a tap says "no entry" even with no fish picked ([#226](https://github.com/samhawkins29/hotspot-fishing-map/pull/226))

- **What:** six more red outlines at Key West and Boca Chica. Three are no entry (Truman Annex south shore, Fleming Key, the airfield danger zone). In the other three you may pass through a channel but not stop or fish (Truman Annex harbor, Trumbo Point with Fleming Key Cut, Boca Chica channel). No hot spots inside.
- **Also, all over Florida:** tapping water you may not enter now says so at the top of the card. Before, the card said nothing about it unless a fish was picked, and on a phone you had to scroll.
- **Why:** the app showed hot spots up to 66 in these Navy waters. Part of Samuel's ask (Dec 29, voice) to "fill all the gaps" in every area.
- **Tested:** `dev/no-entry-check.mjs`, all script checks, and phone and tablet pictures. A second reader compared the outlines and words with the rules and found Fleming Key Cut wrongly shown as no entry; fixed. That fix was checked by script, not by a second person.
- **Not tested:** any line on the water. The moving zones around cruise ships are not drawn. [Limits](tools/keys_2026_12/README.md).

### 3:31 PM — Red snapper scores off Mississippi, Louisiana and Texas ([#228](https://github.com/samhawkins29/hotspot-fishing-map/pull/228))

- **What:** pick red snapper and look off one of these states. The map now shows colors and rings on rigs, wrecks and reefs at the depths where they live. Tap a ring for the score, why, and that state's rules.
- **What is tested:** the depths, on 12,995 survey sets from 1987 to 2013. Off Louisiana and Texas the best water is about 100 to 300 ft, deeper than off the Panhandle.
- **What is not:** which rig or reef is best, and which month. Survey nets and long lines stay off rigs and reefs. The card says so, and no score there goes over 71.
- **Every other fish there still has no score**, and the app says so. Top spots says there is no list there yet, instead of leaving Florida's spots up. If the scores can't load, the card says that too.
- **Florida:** no score changes.
- **Why:** Samuel (Dec 29, voice) wants Texas, Louisiana, Mississippi and Alabama to have what Florida has. [Test and limits](tools/west_scores_2026_12/README.md).

### 12:27 PM — Space Coast and Southeast: what winter water temperature each fish is caught in ([#222](https://github.com/samhawkins29/hotspot-fishing-map/pull/222))

- **What:** 16 fish cards from Volusia to Miami-Dade now say what water temperature to look for from November to April. Space Coast kings: on 7% of ocean trips at 68°F and up, 2% when it is colder. Southeast bluefish and pompano: go on the
  coldest water. Yellowtail, snook, trout and jacks: warmer is better. Southeast kings and sailfish: no need to wait for a certain temperature. No score changes.
- **Why:** Samuel (Dec 29, voice) asked for the same information in every area, and the Panhandle, Southwest and Big Bend already had this.
- **How:** 64,616 real trips from NOAA dock interviews next to NOAA satellite temperature that day. A line is there only if warm and cold days in the same month differ, in both 2005-2014 and 2015-2025.
- **Good to know:** it is the ocean off the county, not the water under the boat, and the river lines use the ocean's temperature too. [Method and limits](tools/east_coast_temp_2026_12/README.md).

### 12:19 PM — Fish cards off Alabama, Mississippi, Louisiana and Texas ([#219](https://github.com/samhawkins29/hotspot-fishing-map/pull/219))

- **What:** pick a fish and tap a reef, a rig or open water off one of these states, and the card now says what that state's research and captains know: what to look for, how to catch it, best months, what it eats, and that state's rules. Before, it gave only the rules.
- **No score there yet**, and the card says so. Where we have nothing from that state on a fish, it says that too.
- **Off Alabama inside the scored area:** Alabama's own lines come before the Panhandle's. The scores are the same as before.
- **Florida:** no card says anything different. The colored label on the Rules row ("Open now", "Closed now") is now only as wide as its words, on every card, instead of stretching across a tablet or breaking into three lines on a phone.
- **Why:** Samuel (Dec 29, voice): "Different state information should not show up when you're looking in Florida, but when you go over and you're looking in Mississippi, then you need to look at the Mississippi stuff."
- **Not tested:** a real tablet, or any of it on the water.

### 12:10 PM — Leave from Alabama, Mississippi, Louisiana or Texas ([#221](https://github.com/samhawkins29/hotspot-fishing-map/pull/221))

- **What:** Leaving from now has 21 passes, 274 boat ramps and 137 marinas from Perdido Pass to the Mexican border. Pick one and the weather, tides, float plan and Plan my trip follow it, with that state's rules and what captains there say.
  Each pass gives NOAA's own warning, and each ramp says who listed it and when.
- **On the boat:** out of Florida nothing changes: the lists still offer Florida's places only. Typing a name finds the others.
- **No fish scores there yet.** Fish to target now, Best ramp and Plan my trip say so instead of using Florida's. You pick the fish and the spot.
- **Also:** 52 captain tips for those states show now. The piers list says it is Florida only so far. Fixed: with a port there saved, western water temperatures did not load when the app opened.
- **Why:** Samuel (Dec 29, voice): "We need to add those three states to our app", then Texas, with "the same stuff we have for Jacksonville".
- **Not tested:** any ramp or marina one by one, any pass on the water, or a real tablet.

### 11:48 AM — No more gray squares in the sharp chart after you stop moving the map ([#220](https://github.com/samhawkins29/hotspot-fishing-map/pull/220))

- **What:** with good signal, a block of the chart could go gray with "Chart did not load for this spot and zoom", mostly over busy water with big chart files. It hit Florida too, not only the new Gulf chart. Now it comes in every time.
- **Why:** found on the live site Dec 29, off Louisiana. The app reads pieces of a chart file first and the whole file after. Chrome's own store mixed the two, and GitHub sends the whole one compressed, so the mix could not be read. The pieces no longer go in that store.
- **Tested:** with GitHub's real answers, off Louisiana and Jacksonville: 3 of 10 pieces of chart failed before, none after. New `dev/chart-gzip-check.mjs` fails on the old code and passes on the new. Not tested: a real tablet or phone.

### 11:45 AM — Florida Bay and the Keys: where the motor stays off ([#223](https://github.com/samhawkins29/hotspot-fishing-map/pull/223))

- **What:** pole-only, no-motor and idle-speed water is tinted amber on the map, with outlines and words close in. Tap there, or plan a stop there, and the card says what you may run. Marked channels through it show as open.
- **Also:** closed keys say no landing, and the mangrove lakes where motors must come off the boat say so.
- **On the boat:** about 105,000 acres of Florida Bay are pole or electric motor only, and the app sent redfish trips there without a word. You may still fish it. No score, season or hot spot changed.
- **Why:** it was the biggest gap left after the Keys update, under Samuel's ask (Dec 29, voice) to "fill all the gaps".
- **Tested:** `dev/motor-zones-check.mjs`; a separate reader compared 7,712 points with the park's and NOAA's own outlines and read the rules again. It found closed keys and idle water missing, now added. Chrome at phone and tablet size, Day and Sunlight.
- **Not tested:** on the water or a real tablet. The day plan warns about the stop, not the run to it. Gaps: [tools/keys_2026_12](tools/keys_2026_12/README.md).

### 11:24 AM — No hot spots in water you may not enter: manatee zones, bird islands, bases and ports ([#224](https://github.com/samhawkins29/hotspot-fishing-map/pull/224))

- **What:** 85 more closed outlines from Pensacola to Miami, drawn in red with "no entry" or "no motors", and no hot spots inside while they are closed. Winter manatee zones at power plants and springs, bird islands,
  MacDill, Mayport, the Pensacola, Jacksonville and Panama City Navy bases, Patrick, Port Canaveral, Port Manatee and others. A tap says why and when.
- **Why:** the Keys turned up places the app sent people that nobody may enter. The rest of Florida had them too: 31 places showed a hot spot, and in Pensacola Bay the No. 1 December redfish spot was in the Navy's closed water.
- **Also fixed:** the app could only keep track of 127 closed areas. With more, the last ones would have been ignored.
- **Tested:** `dev/no-entry-check.mjs`, a second reader who compared the outlines with the rules, the closed area, bay and scoring checks, and the map before and after on a phone and a tablet. [Method and choices](tools/no_entry_2026_12/README.md).
- **Not tested:** any line on the water. Still missing: the Crystal River manatee sanctuaries, the Banana River no-motor zone, and when rocket launch areas are closed.

## 2026-12-29

### 11:55 PM — Northeast Florida: weakfish in winter, five more fish in months they are caught, and local how-to ([#217](https://github.com/samhawkins29/hotspot-fishing-map/pull/217))

- **What, months (Fernandina to Flagler only):** weakfish now best December to March and slow May to October. It was the other way round. Showing where they were hidden: Gulf whiting
  December to February, pigfish November and December, ladyfish April and November, barracuda May, mangrove snapper December. Most of these show as slow.
- **What, fish cards:** Spanish mackerel with a No. 1 planer and a small spoon at the Mayport jetties (Capt. Dave Sipler), croaker on the river's deep edges and July grouper on live bait
  (Capt. Roger Bump), snook around Flagler and Palm Coast (Capt. Rob Ottlein, 2007). How warm the ocean was when anglers caught bluefish, mangrove snapper and croaker in winter.
- **Why:** Samuel (Dec 29, voice) wants the same information in every area. Jacksonville was the model but had gaps of its own. 33,074 NOAA dock interviews, 2005 to 2025: weakfish on 1.7% of
  bay trips December to March, 0.5% the rest of the year.
- **Tested:** each month had to hold in 2005-2014 and again in 2015-2025; every captain's page read twice; the map looked at before and after for each fish.
  [Method and limits](tools/northeast_2026_12/README.md). Not tested: on the water, or by spot, since interviews have no positions.

### 11:38 PM — Florida Keys: local how-to for the bay and the flats, and waters you may not enter ([#218](https://github.com/samhawkins29/hotspot-fishing-map/pull/218))

- **What, fish cards:** redfish, snook, trout, bonefish, permit, tarpon and barracuda in the Keys now say where to look, which tide and how to catch them, from local captains and tag studies. 147 new lines for 34 fish, 24 local "Why this spot" notes, 23 lines for
  when it is slow. Biscayne Bay has its own lines.
- **What, closed water:** Little Madeira Bay, Cuthbert Lake, the crocodile sanctuary and 12 bird and turtle areas are now closed on the map: nobody may enter. Joe Bay and Snag Bay say paddle only. No hot spots show in any of them.
  Before, the app could send a snook or tarpon trip there.
- **What, anchoring:** 12 reef zones say no anchoring from January 19, 2027. Seven others no longer say their rules are tightening, because NOAA leaves them out.
- **What, ramps:** Marathon's three city ramps said no fee; visitors pay $60 round trip plus parking. New fees at Founders Park, Harry Harris, Homestead Bayfront, Matheson and Haulover. Flamingo says you need the Everglades boater certificate.
- **Scores:** bluefish and knobbed porgy show faintly from November to March (knobbed porgy in July too), and gag in May. Nothing else changed.
- **Why:** Samuel (Dec 29, voice): "the same stuff we have for Jacksonville. Throughout the whole Florida and Gulf Coast." The Keys had no local how-to for redfish, bonefish, snook or barracuda.
- **Tested:** every fact read on its page twice; months on 21 years of NOAA dock interviews; the checks for scores, closed areas, fish cards and ramps; Chrome at phone and tablet size.
- **Not tested:** any spot or closed line on the water, or a real tablet. What is still missing: [tools/keys_2026_12](tools/keys_2026_12/README.md).

### 11:25 PM — Planned trips keep up with the day ([#212](https://github.com/samhawkins29/hotspot-fishing-map/pull/212))

- **What:** open the app and every trip you planned for the coming week is looked at again: the forecast and Go / Think twice / Stay in call, fishing rules, the newest water and your spots and fish. If something changed, one line on the map says so
  ("Your trip Sat, Jan 2: Think twice now, was Go"). My day lists what changed since you last looked, until you tap Got it.
- **Spots and fish the app picked** move to better water by themselves in the last week, with the old one a tap away. Ones you picked never move, and nothing moves on the day itself.
- **Waves for your day:** height, seconds between waves and wind are now in view, or it says the forecast isn't out yet and when to look again.
- **Why:** Samuel (Dec 29, voice): "as the day creeps closer, it should change dynamically to be better and better and more targeted to that day."
- **Good to know:** water temperature is a satellite reading, not a forecast, and the page says how old it is. The app looks only while it is open; it can't alert a closed phone.
- **Tested:** `dev/tripwatch-check.mjs` and `dev/tripwatch-app-check.mjs` with made-up forecasts, and today's real forecast and satellite data, at phone and tablet size. A separate reviewer found 10 faults (a dismissed line could hide another trip's Stay in, a spot could move after leaving before dawn), all fixed. Not tested: a real tablet, or a real trip followed day by day.

### 10:50 PM — Test only: the "pick a fish" check taps the button you can see ([#216](https://github.com/samhawkins29/hotspot-fishing-map/pull/216))

- **What:** `dev/pick-check.mjs` opened Fish to target now and tapped the first triggerfish button, which since [#203](https://github.com/samhawkins29/hotspot-fishing-map/pull/203) sits inside the closed Focus on line. It now taps the one in view. Nothing changes in the app.
- **Why:** the check timed out on main. It was not run on #203.
- **Tested:** the whole check passes.

### 10:45 PM — What each fish family shares, a new guide ([#209](https://github.com/samhawkins29/hotspot-fishing-map/pull/209))

- **What:** a short guide in Plan > Guides. It sorts fish into those with an address, where you go back to the spot, and those that follow the water, where you look for today's bait. Pick a family (snappers, jacks, mackerels and tunas, drums, bottom fish, billfish and mahi, snook and tarpon)
  for what tagging and stomach studies found and what to do about it on the boat.
- **Why:** Samuel (Dec 29, voice): find what fish "share in common" and "do that for every fish that we can catch in our area", to "help us build a better base for our fishermen". The grouper guide did it for groupers.
- **On the boat:** no score, season or hot spot changed.
- **Tested:** a second reader checked about 150 statements in [the longer write-up](https://claude.ai/artifact/KUoVUhrPka9m1TnAVSQ2Mg) this comes from; 44 were corrected first. Chrome at phone and tablet size.
- **Not tested:** a real tablet, or any of it on the water. Most studies were read as summaries.

### 10:35 PM — Space Coast and Southeast: sheepshead, wahoo, hogfish, permit and more, and months that were hidden ([#214](https://github.com/samhawkins29/hotspot-fishing-map/pull/214))

- **What:** 89 local tips and 81 fish card lines for Volusia to Miami-Dade. Sheepshead at the Ponce Inlet jetties and Stuart bridges, Space Coast wahoo by month and depth, the yellowfin run past the Gulf Stream, hogfish, permit and
  mangrove snapper on Southeast wrecks, bluefish, black drum and Martin County surf fishing.
- **On the map:** lane snapper off the Space Coast is no longer "Uncommon here", and its best spot on that coast can now reach 72 in a test with mild water (59 before). Off Sebastian in March the top
  spots go from 56 to 63. Thirteen fish now show in months that were hidden, mostly as "fair": in the Southeast cobia in July and August, bluefish in
  April, October and November, gag in May to July and October, bull shark in June and July; on the Space Coast weakfish in winter, bluefish in May and October. No other spot moves.
- **Why:** Samuel (Dec 29, voice): "the same stuff we have for Jacksonville. Throughout the whole Florida and Gulf Coast", and "go back and forth and fill all the gaps".
- **How it was checked:** a second reader opened the pages again: of 100 tips, 25 were corrected and 6 dropped. A month was opened only when NOAA's dock interviews show the fish then in both 2005-2014 and 2015-2025.
- **Not tested:** any tip or spot on the water. Dock interviews don't say which spot a fish came from. Lane snapper spots in the Southeast do worse than a coin flip against survey dives, and that is not fixed. Still missing: Southeast
  flounder, weakfish and barracuda, and Space Coast tilefish. All of it: `tools/east_coast_2026_12/README.md`.

### 10:16 PM — Panhandle: what winter water temperature each fish is caught in ([#215](https://github.com/samhawkins29/hotspot-fishing-map/pull/215))

- **What:** 11 Panhandle fish cards now say what water temperature to look for from November to April. Kings: 9% of Gulf trips had one at 70°F and up, 2% at 66-70, and none on 635 trips below 66. In the bays, sheepshead like it colder
  and redfish like it warmer. Vermilion snapper and triggerfish bite just as well over cold surface water. No score changes.
- **Why:** it was the last gap on the Destin list: no source gave a temperature next to real catches here.
- **How:** 13,011 real trips from NOAA dock interviews next to NOAA satellite temperature that day. A line is there only if both 2005-2014 and 2015-2025 agree.
- **Good to know:** it is the Gulf off the county, not the water under the boat, and bay lines use the Gulf's temperature too. Cobia, pompano, ladyfish and bluefish were left out: too few fish, or the years disagree.
  [Method and limits](tools/panhandle_temp_2026_12/README.md).

### 10:15 PM — Southwest and Big Bend: winter tripletail, the Middle Grounds, and gaps filled from St. Marks to Naples ([#210](https://github.com/samhawkins29/hotspot-fishing-map/pull/210))

- **What, on the map:** winter tripletail now show in the Gulf off Boca Grande to Naples, in the lowest colors. Today the map shows none on that coast. It is the only score that changes.
- **What, on the fish cards:** where to look and how to fish it, from 21 more captains, tackle shops and studies. In winter, what water temperature each fish wants, worked out from 173,941 real trips next to NOAA satellite temperature.
  The Florida Middle Grounds get their own advice. Seventeen bay fish say why a dock, grass flat or pass holds them here.
- **What, live bait:** where people catch it at Steinhatchee, Boca Grande and Charlotte Harbor. All three said "we could not find it" before.
- **Fixed on every fish card:** "What it wants" and "Water temperature" now show only lines for the area you are in. They had shown every area's, such as Destin's cobia temperature off Jacksonville. Where that leaves no line, the card says no good source was found.
  A "Look for" line about other months now says which months.
- **Why:** Samuel (Dec 29, voice): "the same stuff we have for Jacksonville. Throughout the whole Florida and Gulf Coast", and "go back and forth and fill all the gaps".
- **Tripletail, the reason:** the app hid them under 68°F, and that number was a guess. Boats had one on 1.1% of winter trips at 64-68°F and 1.9% above 70, in both decades. Under 64 there were almost none (2 of 927 trips).
- **Good to know:** interviews don't say where a boat fished, so the temperature is the county's water that day, not the boat's. It can't say which spot is best. 30 of the 66 new tips pass the trust grade, so only those show.
- **Still no good source:** black grouper, spadefish, mullet, catching bait at St. Marks, Carrabelle and Cedar Key. Yellowtail stays off the map at the Middle Grounds because there are too few catches to test it.
  [Full list](docs/expert-tips-research/2026-12-29-southwest-big-bend-gaps.md).
### 10:05 PM — Grass, oysters and marsh in every bay from Alabama to Texas ([#211](https://github.com/samhawkins29/hotspot-fishing-map/pull/211))

- **What:** a new layer, **Grass, oysters and marsh** (Layers > More about the bottom), colors grass beds, oyster reefs, marsh edges and drop-offs in squares of about 200 yards, Florida included. Off until you want it.
  Tap a bay in Alabama, Mississippi, Louisiana or Texas and the card says what is near and how far, and how old the maps are.
- **No scores there.** Bay fish west of 87.65 W stay blank until they are tested on real catches.
- **What moves:** from 87.65 W to Perdido Bay, Alabama's water was already scored with the Panhandle and now uses Alabama's own grass and marsh maps. Average scores there rise by up to 8 points, the top score by 2 at most, and more squares reach 60 (seatrout in October: 131 to 237). Not tested on catches. No square in Florida changes.
- **Why:** Samuel (Dec 29, voice) asked for "the same stuff we have for Jacksonville" along the whole Gulf coast.
- **Tested:** Florida's squares compared one by one; grass against a second survey in Alabama and Texas; `dev/baybottom-check.mjs` on four screens, large text, and with no signal. Not tested: a real tablet, a boat, or a look at any of these reefs. Mississippi's newer oyster map could not be reached. [docs/GULF-BAYS.md](docs/GULF-BAYS.md)

### 9:55 PM — Crew limits and no-anchor banks off Alabama to Texas ([#208](https://github.com/samhawkins29/hotspot-fishing-map/pull/208))

- **What:** in Plan my trip, Your box and Fill the box now add up limits in Alabama, Mississippi and Texas water too: that state's, NOAA's and those of the state you land in, whichever is smallest. A limit we can't read or that state doesn't list is left out, with the reason.
  The Flower Garden Banks and the Gulf's coral banks are outlined in amber with "No anchoring inside", and a tap there says so.
- **Also in Florida:** a fish that is closed at another stop of the same trip is no longer counted. Before, a black grouper kept in state water in January was counted on a trip that also stopped in federal water, where it is closed. The stop card now says why.
- **Before:** the box said it couldn't add up those states. Only the listed reefs inside a bank said no anchoring; open water beside them said nothing.
- **Why:** Samuel (Dec 29, voice): "the same stuff we have for Jacksonville. Throughout the whole Florida and Gulf Coast."
- **Closed areas:** we found none off these states where rod and reel is closed. Louisiana's own pages were not read.
- **Tested:** `dev/state-rules-check.mjs` (113 checks), `dev/box-check.mjs`, `dev/gulf-places-check.mjs`, `dev/layers-check.mjs`; Chrome at phone and tablet size. A separate reader worked out about 140 trips first: one stop was always right, but trips with stops under different rules could count too many. Those are fixed and are now in the check.
- **Not tested:** on a real tablet at sea.

### 9:50 PM — The map now reaches from Florida to the Mexican border ([#207](https://github.com/samhawkins29/hotspot-fishing-map/pull/207))

- **What:** the sharp chart, depths, depth lines, charted dangers on the tap card, shaded relief, water temperature and color, breaks, currents, bottom temperature, marine forecast areas, buoys and tides now go on past Alabama through Mississippi, Louisiana and Texas.
  Storm warnings are drawn there too. Just look there. It is saved for no signal once you have looked, or with a downloaded area.
- **Fixed on the way:** the water colors had holes shaped like land in open water off Alabama (87.5 to 88.5 W), near the rigs people run to from Destin. Gone.
- **Also fixed off Alabama:** 264 charted wrecks, obstructions and rocks between 88.1 and 88.5 W were missing from the tap card, and depths there could read too deep. Tide times on the weather card are now in the station's own time (Central in the Panhandle), not the tablet's.
- **Not there yet:** fish scores, seasons, ports and ramps, and our own roads and towns. Those stay blank until they are checked.
- **Why:** Samuel (Dec 29, voice): get "all the most up-to-date" Gulf charts and add Alabama, Mississippi and Louisiana, then Texas. NOAA's charts in the app were already current (rebuilt Dec 27); they just stopped at Florida's edge.
- **Tested:** 1,678 NOAA chart depths left out of the build (typically half a foot off in under 100 ft), every buoy, danger and depth number against NOAA's data, `dev/west-check.mjs` at phone and tablet size and with the server off. Opening in Florida takes the same time and reads one more small file.
  A second Claude that didn't build it found five faults (a warning that could drop out, river depths too deep, the missing dangers, tide times, old dates); all are fixed and now have a check. Not tested: a real phone or tablet, real western tide and buoy files, and the new hourly and weekly jobs on GitHub, which first run after the merge. Details: [WEST](docs/WEST.md).

### 9:03 PM — Fish research for Alabama, Mississippi, Louisiana and Texas ([#213](https://github.com/samhawkins29/hotspot-fishing-map/pull/213))

- **What:** 366 new fish card lines for 64 fish from universities, marine labs and surveys: how far down fish hang at the rigs, how close to them, which hook size gets bigger snapper, when tripletail and cobia are where, what the summer dead zone does, and the best months at each state's docks.
- **On the boat:** nothing new shows yet. The lines stay hidden until a later pull request turns on fish regions for those states. Yellowfin tuna's card now says no water temperature was found for it, where it said nothing. No score, month or depth changed.
- **Also:** food and temperature notes from those states no longer show on Florida's cards.
- **Why:** Samuel (Dec 29, voice): "We need to get all the data from the schools in those [...] four states."
- **Checked:** second readers went back to the source of every fact: of 385 facts, 90 stood, 254 were corrected and 41 thrown out. Months and depths for each state are worked out and tested on later years, and wait for the step that turns scores on there ([method, results, limits](tools/gulf_universities_2026_12/README.md)).
- **Not tested:** any spot on the water. NOAA has no Texas interviews, so Texas has no months for offshore fish.

### 7:04 PM — How-to tips shared between ports ([#200](https://github.com/samhawkins29/hotspot-fishing-map/pull/200))

- **What:** when nobody in your area has said how to catch a fish this month, its card now shows how a captain does it in another area: "How they do it in Big Bend: ...". The captain and home port are under **See more**. Plan my trip fills its captain tips the same way, after the local ones.
  166 card lines for 31 fish and 150 captain tips can now travel. No score, season, rule or spot changes.
- **When it shows:** only where the fish is caught at the docks that month in both areas, and the depth, the bait and, for a tip tied to certain months, the water temperature match on file. If we can't show the match, the tip stays home. Tips about one place, a local hazard or a hook rule never travel.
- **Why:** Samuel (Dec 29, voice): "if the environments or the conditions are the same and the bait fish and whatever is the same, then we should be able to share that information on how to catch those fish". Alabama to Texas can use it once their data is in.
- **Tested:** `dev/shared-howto-check.mjs` (every fish, area and month), every card line read by hand, phone, tablet and large text. Not tested: whether a tip from one coast catches as well on the other, or a real tablet. [SHARED-HOWTO](docs/SHARED-HOWTO.md)

### 6:54 PM — Destin fish: 178 facts from papers and surveys, and better Panhandle months ([#190](https://github.com/samhawkins29/hotspot-fishing-map/pull/190))

- **What, fish cards:** 178 new lines for 71 fish about the water Destin boats fish: which reefs, how deep, which months, how to catch them, where they go. Six come from what Destin's own docks caught, 2005-2025. 75 new sources.
- **What, months (Panhandle only):** sailfish best July to October, not spring. Jacks best September and October. Gulf flounder is now the main flounder and southern the rare one. Pompano peak in April. Spanish mackerel dip in midsummer. Seatrout a little slower January to April. Sheepshead best February and March. White grunt is "Uncommon here".
- **What, depth (Panhandle only):** yellowedge grouper best from 400 ft, lane snapper best from 40 ft.
- **Why:** Samuel (Dec 29, voice): "We need to look through scholarly articles and all of the important things."
- **Checked:** every fact was read again at its source by someone who had not found it: 60 of 270 were thrown out and most of the rest corrected. Months tested on 2015-2025 interviews, or two separate sources agree. No score moves outside the Panhandle.
  [What was found, tested and left out](tools/destin_science_2026_12/README.md). Not tested: a real phone or tablet, or a day on the water.

### 6:38 PM — Simpler Plan my trip, Fish to target now, Guides and Tools ([#203](https://github.com/samhawkins29/hotspot-fishing-map/pull/203))

- **What, Plan my trip:** step 1 shows where, when, what kind of trip and your fish. Everything else is one line that says what is inside: Add other fish, Focus on, Your box, Fish we left out, My boat. My day keeps the go / no-go call, who issued the forecast and when, and your stops in view; Miles and Save this trip are now one line each, and "See the stops on the map" sits right under the stops. Get ready folds the pack list. A fish you picked has an ✕ to take it off.
- **What, elsewhere:** Focus on is one line above the list in Fish to target now, so the ranking shows sooner. Guides has two to start with, then By fish, By area and Ways to fish. Fishing rules moved up in Tools, next to Fish on!. Fishing piers no longer shows two arrows on top of each other.
- **Not changed:** nothing was taken out. Warnings, closures, a Stay in or Think twice call, and a day too long for your boat's range stay in view.
- **Why:** Samuel (Dec 29, voice): check the menus after everything added that day, make them user friendly, make sure things open, close and can be hidden, "not overload people".
- **Tested:** the new `dev/folds-check.mjs` opened and shut every menu, sheet and fold at phone, upright tablet and laptop size. On a phone, step 1 went from 3.4 screens to 1.8, My day from 4.1 to 3.3, Get ready from 2.6 to 1.6, Guides from 2.5 to 1. Not tested: a real phone or tablet, a moving boat.

### 6:22 PM — Panhandle: white trout, lionfish and mullet advice, and pigfish in the right months ([#201](https://github.com/samhawkins29/hotspot-fishing-map/pull/201))

- **What, months (Panhandle only):** pigfish, a bait fish the map has no color for, are best October to December on the card, not May and June. Lane snapper in December and blue runner in November now show faintly instead of not at all.
- **What, fish cards:** 12 new lines. White trout at the Pensacola Bay and Garcon Point bridges in fall and winter, how divers find and spear lionfish and what to do about a sting, when mullet leave the bays and how to hook one,
  and how often charters caught vermilion snapper and triggerfish outside summer. One new captain tip in Plan my trip, for white trout.
- **Why:** Samuel (Dec 29, voice) asked for Destin to have everything Jacksonville has. These fish had no local advice, or were hidden in months people catch them.
- **Tested:** months on 43,928 dock interviews, 2005-2025. For pigfish the old months did worse than luck; months picked from the first ten years alone did clearly better on the last eleven. Mangrove snapper in January and ladyfish in April were checked and stay hidden: too few are caught.
  Every line's page was opened and the sentence found. [What was left out](tools/panhandle_gaps_2026_12/README.md). Not tested: a real tablet, or a day on the water.

### 6:30 PM — Live rain radar, lightning and storm warnings, and highlight a depth range ([#121](https://github.com/samhawkins29/hotspot-fishing-map/pull/121))

- **What, radar:** **Layers > Weather now > Rain radar and lightning**, off until you turn it on. NOAA's radar about every 5 minutes, a bolt where lightning hit in the last 30, and a button to play the last 30 minutes. Tap the map for the
  rain at a spot and the nearest strike. The picture's age is always at the top left of the map. It turns red after 15 minutes and comes off after an hour.
- **What, warnings:** **Storm warnings**, on by default. National Weather Service storm warnings in red, gale or stronger in orange, also ones that start later, with the time. The line under the switch names every one that is out. A tap lists what covers that spot, small craft advisories and watches too. With GPS on, a red line shows when you are
  inside a storm or gale warning, or when there is no signal to check. Past 60 nm wind warnings may not reach it, and it says so.
- **What, depths:** **Layers > More about the bottom > Highlight a depth range** lights up only the water between two depths. It starts with the best depth for the fish on your map; + and - or typing set your own. Works offline.
- **Why:** the biggest safety gap, and two of the three things Samuel picked (Dec 24), in the check of about 20 paid apps.
- **Good to know:** radar and warnings need signal, and radar uses up to 4 MB every 5 minutes. Far offshore, radar looks over low showers. Bolts are ground strikes only.
- **Tested:** every cell the same as a second reader's on six NOAA files, radar range off Destin out to the farthest rig, a real storm line off Destin (Dec 23), no signal, old pictures, a day with no lightning (it read as a failure at first, now fixed), a wrong clock on the tablet,
  a second reader who found ten faults, all fixed (the worst: "No storm warnings" during a gale or hurricane warning),
  phone, upright and sideways tablet, large text. `dev/radar-check.mjs`, `dev/warnings-check.mjs`, `dev/depthband-check.mjs`. Not tested: a real phone or tablet, or on the water.

### 6:22 PM — Man overboard: nothing covers the instructions ([#205](https://github.com/samhawkins29/hotspot-fishing-map/pull/205))

- **What:** small messages, like the East Pass caution after you pick Destin or "Link copied", stay hidden while the Man overboard or anchor alarm banner is up.
- **Why:** they were drawn on top of the banner for 4 seconds or more, right when you need to read what to do. Found by a second reader on Dec 29.
- **Tested:** `dev/safety-check.mjs` on five screen sizes. It failed on all five before the fix. Not tested: a real tablet.

### 6:13 PM — Grouper guide, and rules for six groupers the app left out ([#206](https://github.com/samhawkins29/hotspot-fishing-map/pull/206))

- **What:** a new guide in Plan > Guides, **Grouper: every kind, where and how**. Which grouper to go for in each of the seven Florida areas, what every grouper has in common, a step-by-step way to catch one, a page for each kind, how to tell them
  apart, how to let one go alive, and today's rules for 17 kinds. Every grouper card links to it. The daily rules job now also reads Warsaw, speckled hind, misty, yellowmouth, coney and Nassau grouper from FWC's page.
- **Why:** Samuel (Dec 29, voice): "I need you to do a huge deep drive on grouper [...] and I want specifics on each type of grouper." Then: look "across the globe" for "things that they share in common", to "build a better base for our fishermen". Before this, the app said nothing about
  Nassau grouper, which may not be kept, or Warsaw and speckled hind, which may not be kept in federal water on the Atlantic side.
- **On the boat:** no score, season or hot spot changed. The six added kinds have rules and advice only, no spots.
- **From real catches:** NOAA dock interviews, 2005 to 2025, show gag, red and black grouper caught on far fewer reef trips since 2015 in several areas, so the guide says so.
- **Not tested:** any spot on the water, or a real tablet. Most of the studies were read as summaries.

### 3:57 PM — Fishing rules for Alabama, Mississippi, Louisiana and Texas ([#204](https://github.com/samhawkins29/hotspot-fishing-map/pull/204))

- **What:** past the Florida line, the fish card, Fishing rules and Plan my trip now go by that state's own rules: size, bag, season, license, permits and reporting, with a link to its page and who to call. It tells state water from
  federal water for that fish, and counts the state you land in, from Leaving from. Off Alabama with red snapper it warns that you can't bring one through Alabama's water while its season is closed. In Florida nothing from the other states shows.
- **Before:** a spot off Alabama showed Florida's rules. Red snapper said "Open now" there while Alabama had been closed since November 16.
- **Why:** Samuel (Dec 29, voice): "Florida has the FWC. Each state has their own... when you go over and you're looking in Mississippi, then you need to look at the Mississippi stuff."
- **Reefs there** ([#199](https://github.com/samhawkins29/hotspot-fishing-map/pull/199)): tap one with a fish picked and its card shows that state's rules for the fish. It still says which fish hold there is not tested. Fishing rules uses the other state's water first when that is what the map shows.
- **Kept current:** the daily job looks for the same words on Alabama's, Mississippi's and Texas's pages. If they change, our copy comes down and the new words show. **Louisiana's site turns the job away**, so its limits are a dated copy and never say open.
- **Also:** NOAA's black grouper, scamp and yellowfin grouper closure (January 1 to June 30 from 2027) is now read from its table.
- **Tested:** `dev/state-rules-check.mjs` (66 checks); a separate reader worked out Alabama's, Mississippi's and Texas's limits from their pages and found every size and bag right, and 5 faults in which state's rules applied, all fixed; Chrome at phone, large text and tablet both ways.
- **Not tested:** on a real tablet at sea; the changed job on GitHub; Louisiana's numbers by a second reader.

### 3:52 PM — Safety check for a trip out of Destin ([#198](https://github.com/samhawkins29/hotspot-fishing-map/pull/198))

- **What:** three faults fixed. **Can I keep it?** now goes by where you are, or the place you leave from, before the middle of the map. It says which water it used and has a button for the other one.
  The **float plan** names the place you picked and says Central or Eastern time. The **anchor alarm** says so when it has no sound yet after the app was reopened, and one tap turns it on.
- **Why:** leaving from Destin with the map still on Mayport, the rules box showed Atlantic rules: greater amberjack open and 10 gray triggerfish, when the Gulf has amberjack closed and 1 triggerfish. The float plan told
  the person ashore "Mayport", with times that could be read an hour wrong. A reopened anchor alarm stayed silent until someone touched the screen.
- **Tested:** `dev/safety-check.mjs` (new), and every bag limit, size and season for the Panhandle read against the FWC and NOAA pages for today, New Year's Eve, January 1, 4 and 5, and February. Not tested: a real tablet, a real boat, or how loud the alarm is on deck.

### 3:38 PM — Reefs, wrecks and rigs off Alabama, Mississippi, Louisiana and Texas ([#199](https://github.com/samhawkins29/hotspot-fishing-map/pull/199))

- **What:** 6,528 new places west of Pensacola on the reef and wreck dots: public reefs, wrecks, 1,092 standing oil and gas rigs, old rigs left as reefs, and natural reef where NOAA cameras saw reef fish. Tap one for what it is, how deep, and who
  says so. Search finds them from anywhere, and they are saved for offline. Places in the Flower Garden Banks sanctuary and the no-anchor coral areas say so on the card. The nine deep rigs off the Panhandle now say they were still standing on
  the government's list of Dec 1, 2026.
- **Why:** Samuel (Dec 29, voice): "We need to look for offshore reefs in Mississippi and Alabama now. And Louisiana. We need to add those three states to our app." Texas was added a minute later.
- **Good to know:** no fish scores use these places yet, and the card says so: which fish hold there, and when, still has to be tested on real catches. The card shows nothing of Florida's there, no score, season or limit, and says to check that state's rules and NOAA's. No Florida score changed. Dots thin out down to zoom 11 there, because Alabama has 1,700 reefs
  side by side.
- **Not on it:** rigs in state waters (the federal list leaves them out), Louisiana reefs newer than 2022, charted snags and obstructions. The cameras stopped in 2017 and cover six fish.
- **Tested:** `dev/gulf-places-check.mjs` in Chrome at phone and tablet size, listed depths against a separate depth map (SRTM15+), rigs against the chart. Not tested: a real tablet, or any spot on the water.

### 3:34 PM — Captain advice for Alabama, Mississippi, Louisiana and Texas, ready for when the map gets there ([#202](https://github.com/samhawkins29/hotspot-fishing-map/pull/202))

- **What, on the boat today:** ten more Florida captain tips show in Plan my trip, such as Capt. Adam Peeples' bonito strip and Corky Decker's cobia advice. They were in the library but only one person said so. Now a captain in another state says the same.
- **What, waiting:** 168 tips from 69 captains and anglers from Orange Beach to South Padre, 60 fish card lines, 9 slow-bite lines, why docks, jetties and reefs hold fish in those bays, and live bait at 10 ports. None of it shows until the map covers that water. 52 of the tips pass the trust grade now.
- **What, sharing:** each new tip records what it depends on (depth, water temperature, months, bait, structure), so it can be used in another area where those match, with credit. Tips about one place only are marked and stay there.
- **Why:** Samuel (Dec 29, voice): add captain information for those four states, salt and brackish water only, and share how-to between areas where the conditions are the same.
- **Good to know:** no score, season or limit changed. A limit a captain states is never recorded. Mississippi is thin and mostly from 2011 to 2017.
- **Tested:** every page read a second time, about 60 tips corrected. A new check goes through every fish, region and month and fails if a line from those states shows in Florida; it caught one, now fixed. Not tested: a real tablet, a second reader who didn't write the tips, and how the lines look on the new states' cards.

### 3:16 PM — Boat trouble: step-by-step help when the engine or boat quits ([#192](https://github.com/samhawkins29/hotspot-fishing-map/pull/192))

- **What:** a new row under Man overboard, **Tools > Boat trouble**. Pick what is wrong (fire, taking on water, won't crank, quits, too hot, oil alarm, no steering, screens dead and more) and it shows one check at a time. The red bar on top says when to
  call first and what to say on VHF 16, with your position filled in. Pick your boat and engine and the steps say where things are on it: Cobia 320 CC in detail, notes for four more boat brands and five engine brands. Also a **kit to keep aboard**
  you can tick off, and **upkeep**. Works with no signal.
- **Why:** Samuel (Dec 29, voice): "give people a step-by-step easy list, so they don't panic, and if they're out there they have a chance of repairing the engine themselves and getting home by themselves", with a suggested kit, help fitted to the boat and engine, and the Cobia 320 CC included.
- **Tested:** `dev/boathelp-check.mjs`; every screen in Chrome at phone, large text, upright and sideways tablet, day, night and Sunlight; opened with the server off. A separate checker read the steps against the manuals and found 18 things to fix
  (such as a Honda oil light that is on when the oil is good); all were fixed. Not tested: on a real boat, phone or tablet, or by a mechanic. Gaps are listed in [BOAT-HELP](docs/BOAT-HELP.md).

### 3:15 PM — Drive to the ramp: gas, last ice, stores and washdown, and trips you can save and reuse ([#196](https://github.com/samhawkins29/hotspot-fishing-map/pull/196))

- **What, the drive:** Plan my trip, My day, has a new fold, **Drive to the ramp**. Type your town once. It shows when to leave home, the last truck stop, travel center or Buc-ee's, a closer big station, and where to buy ice last so it doesn't melt on the road. Jacksonville to Destin: 323 miles, last truck stop at Ponce de Leon, ice 8 minutes from the ramp.
- **What, stores:** search for trailer shops, marine stores, tires, bait and tackle, gas, ice or a wash, near the ramp or along the drive. Tap Add to put one in your trip.
- **What, washdown:** a second fold, **Wash down and drive home**, says what is known at your ramp, then washes within 15 miles, then ones on the way home. Sutherland Bayou (Palm Harbor) is the second ramp whose official page lists a rinse area. That also lifts it a little in Best ramp.
- **What, saved trips:** give a trip a name, use it again from the top of step 1, change it, then save over it or as a new one. Before, a reused day made a second copy.
- **What, up to date:** the list rebuilds itself from the free Overture map, about once a month, and keeps the old one when the new one looks wrong. Works with no signal.
- **Why:** Samuel (Dec 29, voice): big gas stops where a large boat gets in and out, fuel and ice on the way from Jacksonville to Destin without wasting ice, washdown within 10 to 15 miles or on the way home, marine and trailer stores you can search inside the plan, and plans people can save and reuse.
- **Tested:** `dev/drive-check.mjs`: five known drives within 1%, every stop on a road, all 1,332 ramps and marinas reachable, saving and reusing, at phone, upright, sideways and large text. A second Claude that didn't build it found six faults, all fixed: a saved trip could lose its town, a full list dropped the oldest trip, and ice was sometimes picked hours from the ramp. It looked up about 20 stops: one had the wrong name and one wash was taken out.
  Mexico Beach and Sneads now show Central time everywhere in the app. Not tested: pulling a real boat into any stop, a real tablet, whether each store is still open. Room for a trailer is what the chain says; big stations say "not checked".

### 2:47 PM — Plan my trip: fill the box ([#197](https://github.com/samhawkins29/hotspot-fishing-map/pull/197))

- **What:** step 1 has two ways to pick your fish, **Best scores** or **Fill the box**. Fill the box picks the fish most boats in that area go for, then the ones that bring home the most, that are open on your day and fit in one trip.
  Under your fish, one line says the most your crew may keep. Open it for each fish: how many, what size, limits that are shared, what boats here really bring home, and the sign-ups you need. Each stop in step 2 shows its number too.
- **Fixed on the way:** out of Destin and the rest of the Gulf, red snapper was skipped as "special rules" on days it is open to private boats. It now counts as open, also in Fish to target now. Scamp on the Atlantic side: the card now shows
  the federal limit of 1, which FWC's page (3) doesn't have yet. Hogfish on the Gulf side of the Keys (south of 25°09' N) showed as open all winter: they go by the Atlantic season, closed until May 1.
- **Why:** Samuel (Dec 29, voice): "maximize the amount of fish in your box and how to do that ... the fish that people desire most ... within the limits of the FWC. Make sure we tell them to go check that stuff".
- **Good to know:** the number is the legal ceiling for a private boat, not what to expect. Limits come from the daily FWC and NOAA copy. A limit the app can't read, that is in pounds or that is over three days old is left out, and the
  daily job reports new wordings.
- **Tested:** `dev/box-check.mjs` (every limit line in today's rules, and 300 made-up crews against every legal split), a second reader worked the limits out from FWC and NOAA and found five faults, all fixed (Keys hogfish, flounder counted twice, limits in pounds, Monroe County groupers near the Gulf line, trips in both state and federal water), four Florida inlets with every kind of trip, phone and tablet sizes, large text, and with no signal.
  Not tested: a real tablet, or whether these picks fill a box faster. The averages are whole-year and include years with other rules.

### 3:05 PM — Focus on: what else one trip can bring, and one way to try for both ([#191](https://github.com/samhawkins29/hotspot-fishing-map/pull/191))

- **What:** Fish to target now and step 1 of Plan my trip have a new card. It names the fish to focus on, how many of the boats after it caught one, what else those same boats caught, and one way of fishing that suits both when a source gives one.
  It also says what not to count on: off Destin, blackfin on a wahoo trip. Tap a fish to add it to the trip, or to see its spot. Closed fish are never suggested. The counts, captain tips and sources are under See more. No score or order changed.
- **Why:** Samuel (Dec 29, voice): "We should suggest that to people so they know. Like, hey, I should focus on [this], because I have a chance of catching the blackfin and the wahoo."
- **Data:** NOAA dock interviews, 2015 to 2025, all of Florida, one count per boat. Of the pairs named from 2015-2019, 83% were still caught together that often in 2020-2025.
- **Tested:** `dev/alsocaught-check.mjs` from all 43 inlets in February, July and December, and the app in Chrome at phone, upright and sideways tablet size and with large text. Not tested: a real tablet or on the water.
  Not known: whether blackfin eat at high speed, and whether both fish came from the same spot.

### 2:54 PM — Live bait, port by port: where people catch it and how ([#193](https://github.com/samhawkins29/hotspot-fishing-map/pull/193))

- **What:** Plan > Guides > Live bait has a new part, "Catching bait, port by port". Pick one of 26 ports from Fernandina to Pensacola and see which bait people catch there, with a cast net, sabiki or trap, where, and what
  to look for. It opens on the port you leave from. A table below sums up how each bait is usually caught. Where we found nothing solid, it says so.
- **Fixed:** the cast net part said to chum for threadfins. A Tampa Bay captain says chum draws them only when whitebait are mixed in, so it now says guides disagree.
- **Why:** Samuel (Dec 29, voice) asked for a forum check of where people catch live bait at ports and inlets around Florida, how, and what they look for.
- **Tested:** about 90 pages opened, and the key spots, depths and net sizes at 18 ports read a second time. The guide check, and the guide in Chrome at phone, large text, upright and sideways tablet size. No score changed.
  Not tested: a real tablet, or whether bait is at these spots today. Some advice is ten or more years old. Steinhatchee to Carrabelle is nearly empty: the good local forum could not be used. Notes: `tools/port_bait_2026_12/README.md`.

### 2:56 PM — Destin bays: why trout, redfish, sheepshead and flounder hold where they do ([#195](https://github.com/samhawkins29/hotspot-fishing-map/pull/195))

- **What:** under **See more > Why this spot** on a bay spot from Pensacola to Panama City, ten notes from local captains, for example fishing the calm, down-current side of the Destin Bridge pilings for sheepshead, or bridges on a falling tide for big reds. Each names the captain, the place and the month. No score changes.
- **Why:** Samuel (Dec 29, voice) asked for Destin to have everything Jacksonville has. Northeast Florida had notes like these and the Panhandle had none.
- **Tested:** each captain's page opened again and the sentence found; `dev/inshore-check.mjs`; cards on a phone and a sideways tablet in Chrome. Still missing: bay water temperatures for Destin fish, because no source measured them with catches.

### 3:05 PM — Destin offshore guide: wahoo, tuna and the oil rigs ([#194](https://github.com/samhawkins29/hotspot-fishing-map/pull/194))

- **What:** a new guide, **Plan > Guides > Destin offshore**. Winter odds first, then where, how fast and with what for wahoo, blackfin and yellowfin. What lives beside a rig and how deep, a flat line and chum step by step, miles to the four nearest named rigs, the Coast Guard zone, and tying up. Rules boxes in every guide now name the fish, and this guide always shows Gulf rules.
- **Why:** Samuel (Dec 29): more on Destin than for Jacksonville. The call notes that day asked for wahoo, tuna and what you catch at the rigs.
- **Tested:** a second reader opened every source: about 24 of 59 lines were corrected. Guide and docs checks; Chrome at phone, upright and sideways tablet size. No score changed. Not tested: a real tablet, on the water. Not found: whether blackfin eat at 14 to 17 knots,
  a rule on tying to these rigs, or a fish count at the rigs nearest Destin. Notes: `tools/destin_offshore_2026_12/README.md`.

### 1:47 PM — Marine forecast: the right area everywhere, and the deep water off Destin ([#188](https://github.com/samhawkins29/hotspot-fishing-map/pull/188))

- **What, right area:** most water past a few miles fell in no forecast area and borrowed a neighbor's. Now it gets its own: 99% of the water off the Panhandle (was 44%), and all of it off Northeast Florida, the Keys and the Southwest.
- **What, new areas:** Walton County, west Choctawhatchee Bay, St. Andrew Bay, Perdido Bay and four in the Keys were missing. Past 60 nm the app now reads the National Hurricane Center's offshore forecast, so the deep rigs have their own.
- **What, Plan my trip:** the Go or Stay in call also counts every area the run crosses, not only the ones you stop in.
- **What, never a Go on someone else's forecast:** more than 10 nm outside every forecast area, the call is Think twice at best. Deep water off Canaveral, the northern Bahamas and Cay Sal now have their own forecasts. Gusts "to gale force" mean Stay in for every boat, and past 60 nm the app says NWS alerts may not reach it.
- **What, Destin:** the Coast Guard's closed water at Destin is never a hot spot, the rock jetties at East Pass and St. Andrew Pass count as rock, and the float plan's example names the place you leave from instead of Mayport.
- **What, Long trip:** each fold had two arrows, and the second ran out of its box in large text. Now it has one.
- **Why:** Samuel (Dec 29, voice) asked to get the app ready for fishing out of Destin, with everything Jacksonville has. Laying the two side by side showed the forecast gaps, and they turned out to be statewide.
- **Tested:** on today's real forecasts, water measured every 3 miles; every check in `dev/` this touches; phone, upright and sideways tablet in Chrome. A second Claude that didn't build it compared it with NWS at 420 places and found the gaps above, now fixed. Not tested: a real tablet, a hurricane-season offshore text.

### 1:30 PM — Destin captains, shops and tournament winners: 164 new tips for the Panhandle ([#189](https://github.com/samhawkins29/hotspot-fishing-map/pull/189))

- **What:** in Plan my trip, fish picked at Destin now come with advice from people who fish there: sheepshead and trout in the bays, redfish on the docks and in the surf, pompano, Spanish mackerel, cobia, red snapper, kings, mahi, wahoo and billfish.
  The Panhandle goes from 63 usable tips to 136. Northeast Florida has 145. The new tips also put 69 sourced lines on fish cards and 12 in the "when it's slow" part of the day plan.
- **Live bait out of Destin:** a new part of Plan > Guides > Live bait. Which bait each month, where to catch it by East Pass and in the bay, keeping it alive, how to fish it for 14 fish, and when dead bait does better.
- **Names:** cards now say "Florida Sportsman" and "Great Days Outdoors" in full, where some said only "Florida" or "Great".
- **Why:** Samuel (Dec 29, voice): "have the exact same stuff for Destin", and asked for more on fishing Destin with live bait.
- **Tested:** other readers opened the source of 172 tips: 82 were right, 90 were corrected and nine were dropped. Data checks, the day planner check, and the trip plan in Chrome at phone and tablet size. No score, season or depth setting changed.
  A second reader checked every live bait line: 14 were corrected. Seen on phone, upright and sideways tablet size.
  Not tested: a real tablet, or whether the tips catch fish. Still missing: how the winning tournament fish were caught, wahoo by month, and how Destin captains fish the fish buoys. Notes: `docs/expert-tips-research/2026-12-29-destin.md`.

### 1:25 PM — Captain advice for Southeast Florida and the Space Coast ([#183](https://github.com/samhawkins29/hotspot-fishing-map/pull/183))

- **What:** fish cards from New Smyrna to Miami now say how and where to catch bay, beach and reef fish that had little or nothing local: redfish, seatrout, black drum, snook, tarpon, pompano, Spanish mackerel, bonefish, permit, cobia,
  yellowtail, mutton, lane snapper, jacks and blackfin. 43 lines, plus 5 for when the bite is slow. 61 captain tips from 23 captains were added; 32 pass the trust grade.
- **No score, season or map color changes.** Miami and Biscayne Bay count as Keys water on the map. We tested whether they should count as Southeast: Miami's catches follow the Keys' months for 16 of 25 fish, so that stays. Miami's card
  lines show only around Miami, not in Key West or Stuart. The "Look for" line in view now skips lines written for other months.
- **Why:** Samuel (Dec 29, voice): "try to get the same information we've got for our Northeast Florida area in all other areas of Florida."
- **Tested:** the fish guide, tips, day planner, food web, rigs, guides, engine and card checks; cards opened in Chrome at phone and sideways tablet size in Biscayne Bay, off Miami, in Mosquito Lagoon and at Key West.
  Articles were read through a page reader that quotes them, and many are 10 to 20 years old. Not tested on an upright tablet, with large text, on a real device or on the water. Still missing: sheepshead for both areas, and hogfish, flounder and bluefish for the Southeast.

### 1:10 PM — Southwest and Big Bend: hidden months, the deep Gulf, and local captains ([#184](https://github.com/samhawkins29/hotspot-fishing-map/pull/184))

- **What, on the map:** 20 fish now show in months when anglers here do catch them and the map showed nothing. In the Southwest: yellowtail snapper, graysby, tripletail January to March, bluefish May to September, barracuda, cobia in January, wahoo and mahi at the edges
  of their season. In the Big Bend: mangrove snapper February to April, pompano, Spanish mackerel in January and February, little tunny in summer and others. Most show as slow, at 0.4 to 0.5.
  Southwest yellowtail spots sit in 65-200 ft, and winter tripletail shows in the Gulf, not up the rivers.
- **What, far offshore:** the Southwest area now reaches 86.6 W and 25.0 N, so swordfish, yellowfin tuna, wahoo and marlin water west of Tampa Bay and Naples gets scores. South of 25.7 N and west of 85.0 W stays blank: the Cuba and Mexico lines were not checked.
- **What, on the cards:** 52 lines and 4 slow-bite lines, from 50 tips by captains who fish these waters (20 new to the app) and from NOAA dock interviews.
- **Why:** Samuel (Dec 29, voice): "try to get the same information we've got for our Northeast Florida area in all other areas of Florida" and "I want you to check every panhandle fish and every gulf fish".
- **Tested:** every changed month against NOAA dock interviews 2015-2025, and the deep water against 5,209 longline sets. The scoring checks pass. Not tested: which exact spots are better for the newly shown fish (the interviews have no positions),
  the deep water against anything newer than 2005, a real phone or tablet, on the water. Method, limits and what stayed hidden: `tools/sw_bigbend_2026_12/README.md`.

### 1:05 PM — Man overboard: a press is no longer lost when the button moves ([#186](https://github.com/samhawkins29/hotspot-fishing-map/pull/186))

- **What:** the red Man overboard button now starts when your finger lifts near where it came down, even if a sheet opened and moved the button in between, or your hand slid a little on a rocking boat. Slide well away before lifting to call it off. A second tap right after the first does nothing, so it can't open a card or press Stop. **Fishing rules** now
  opens the moment you tap it and shows "check FWC and NOAA" with "Loading…" until its text is there. It used to wait for the text, which on a weak signal opened it seconds later, over whatever you were doing.
- **Why:** a check failed now and then on an upright tablet. It was not only the test: when Fishing rules opened late, in the middle of a press, the button jumped to the left bar and the press was lost with no sign of it.
- **Tested:** real finger presses in Chrome on five screen sizes, over each of 19 sheets and menus, plus a sheet opening mid press, a 1.5 second hold, a 30 px slide, a slide away, a double tap, a palm resting on the button, and a mouse. The old version failed on the move, the slide and the slow Fishing rules. Someone who didn't build it checked it too and found the double tap, palm and mouse slide-away problems, now fixed. Not tested on a real tablet or phone, on an iPhone, or on the water.

### 12:53 PM — Destin on the map: fish buoys, the SS United States, 521 reef camera spots, East Pass ([#187](https://github.com/samhawkins29/hotspot-fishing-map/pull/187))

- **What, new spots:** the 16 fish buoys (FADs) Okaloosa County anchored, the SS United States (sunk November 11, 2026), and 521 natural reefs where a NOAA camera filmed reef fish between 1995 and 2017.
  Each says what the camera saw. Reefs in waters closed to fishing are left out, and 50 in the two no-bottom-anchoring reef areas say so.
- **What, scores:** right at the new spots gag, scamp, red snapper, vermilion snapper and gray triggerfish go up by about 25 to 45 points on average, because the app now knows there is a reef there. Almost nothing changes elsewhere. Red grouper doesn't change. Fish buoys add no score.
- **What, getting out:** picking a ramp or marina that leaves through East Pass shows NOAA's Coast Pilot warning about it. Liza Jackson Park says it is closed for work until about March 2027. Okaloosa Island Pier has its hours and says the pass includes the license.
- **What, military waters:** tapping the Eglin and Coast Guard zones around Destin on the sharp chart says in plain words when a boat may enter.
- **Why:** Samuel (Dec 29, voice): "We need all the information for Destin, Florida possible. Like we've been focusing on Jacksonville."
- **Tested:** `dev/gulf-stations-check.mjs` with the new spots at each hidden station taken off the map: ranking about the same as before (red snapper 0.68 to 0.69, gag 0.64 to 0.66). So this is more exact places, not a better guess at which is best.
  Red grouper got worse in `dev/reef-survey-check.mjs`, so those spots don't count for it. Gray triggerfish got worse there (0.41 to 0.35) and slightly better on hidden stations (0.66 to 0.68). App in Chrome at phone and sideways tablet size: Leaving from, weather, Plan my trip, Best ramp and the trolling route from Destin.
  The map, cards and Leaving from also on an upright tablet and with large text. Not tested: a real phone or tablet, on the water, and whether a buoy is still there. No official page names a washdown at a Destin ramp, so that stays unknown.

### 11:57 AM — Panhandle fish: yellowfin back off Destin, deep rigs on the map, better months ([#185](https://github.com/samhawkins29/hotspot-fishing-map/pull/185))

- **What, yellowfin:** they now show off the Panhandle in every month, over water past about 2,000 ft. The scored area reaches west to the deep rigs, nine rigs are on the map, and water beside one scores up to 10% more.
- **What, other fish:** whiting turned around (best November to February, not summer) and off the bays. Blackfin show all year, best in October. Bigeye show October to March as uncommon. Pompano, Spanish mackerel, barracuda, mangrove and
  lane snapper and wahoo no longer vanish in months when they are caught.
- **What, cards:** 43 Panhandle lines and 26 captain tips, for example live-chumming yellowfin, the cobia run, winter flounder and trout.
- **Why:** Samuel (Dec 29, voice): "I don't see any, like, tuna fishing off of Destin right now" and "I want you to check every panhandle fish". The winter months had been cut on December 18 because the color covered so much water, not because of catches.
- **Tested:** on catches held back from the choice. Winter longline sets had a yellowfin on 74% in colored water, 7% in blank water. Whiting months went from 0.31 to 0.72 and blackfin from 0.45 to 0.62 (0.5 is luck). `dev/panhandle-check.mjs` and the other checks; the app
  in Chrome at phone, upright and sideways tablet size. Not tested: which deep spot is best, the size of the rig bonus, a real tablet, or on the water. Evidence and limits: `tools/panhandle_2026_12/README.md`.

### 8:20 AM — How was the trip?: users can choose to share their trips, built and switched off ([#182](https://github.com/samhawkins29/hotspot-fishing-map/pull/182))

- **What:** a new row under Fish on!, **Tools > How was the trip?** After a trip you tap the fish you were after, how you fished, where, how long, and how many you caught, also none. It asks for a yes first and says in plain words that we
  use the reports, with help from AI, to improve the hot spots. Spots are rounded on the phone, nothing goes until you tap Send, it waits when there is no signal, and you can see exactly what is sent, delete it, or stop. Today's
  logged catches fill it in. The terms and privacy pages say the same, and everyone sees the launch note once more because the terms changed.
- **Switched off for now:** the row and the note stay hidden until the private report server exists ([TRIP-REPORTS](docs/TRIP-REPORTS.md)).
- **Why:** Samuel (Dec 28): "so it would be better to launch the app now to collect that data" and "let our users know that we are going to improve using their reports and AI". Catches alone can't test a score: the trips with no fish count too.
- **Tested:** `dev/trip-server-check.mjs`, `dev/tripshare-check.mjs` on four screen sizes against the real server code, and that code in Cloudflare's own local test tool. A separate checker found 11 problems before this shipped (a delete overtaking a slow send, trips sent twice, zeros for fish nobody was after); all are fixed or written down. Not tested on Cloudflare itself, a real phone or tablet, an iPhone, or on the water.

## 2026-12-28

### 9:00 PM — What each fish eats, and the bait to match: 101 of 105 fish ([#181](https://github.com/samhawkins29/hotspot-fishing-map/pull/181))

- **What:** the **What it eats** part of a fish's card now has stomach studies behind it for 101 fish, up from 33. Redfish, trout, flounder and the other bay fish get it too. It lists what they eat, which of that food is
  around this area this month, and the bait that copies it. Where no study says whether a fish follows its food, the card says so. Mullet, scaled sardines (pilchards), thread herring, blue runners and ballyhoo have months
  from survey nets, landings and angler catches in 12 fish-and-area pairs. Cero, jolthead porgy, blackfin snapper and yellowedge grouper stay blank: no study found.
- **No score changes.** Bait was tested as a way to pick better spots and months, on catches kept out of the test. It did not help for any fish.
- **Why:** Samuel (Dec 28, voice): "You need to use that same information for our bait fish" and "Do we have a food web? For each fish?"
- **Tested:** a second reader checked every diet entry and corrected many. `dev/food-web-check.mjs` and the other checks; the app in Chrome at phone and sideways tablet size. Bait tests, sources and limits: `tools/bait_2026_12/README.md`.
  Not tested on an upright tablet, with large text or on a real device. Few of the stomachs came from Northeast Florida, and many papers could only be read as summaries.

### 8:37 PM — Inshore spots now follow where FWC's nets found the fish ([#179](https://github.com/samhawkins29/hotspot-fishing-map/pull/179))

- **What, in the bays:** for seatrout, redfish, black drum, snook, both flounders, permit, pompano, mangrove snapper and ladyfish, the score now also counts where FWC survey nets caught fish of 10 inches or
  more, 1996 to 2023. The card says how that water did. Places no net worked near, and the other six inshore fish, top out at 84.
- **What, by month:** seatrout in northeast bays are slower June to September, mangrove snapper in southwest bays a little slower November to April, sheepshead in Big Bend bays better in November.
- **Why:** Samuel (Dec 28, voice): "We need to get all of that information and use that ... For all species." The first test on real inshore catches showed the old score picked water inside a bay no better than a coin flip.
- **Tested:** on 13,950 nets from 2015 to 2023 with a map made only from earlier nets, the best-scored fifth of a bay caught 1.2 to 1.9 times the usual (was 1.0 to 1.3). A second reader repeated it from the raw data.
  Not tested: hook and line by exact spot, bridges, channels and inlets, a real phone or tablet, on the water.

### 8:30 PM — Offshore scores tested on government catch data, fish by fish ([#180](https://github.com/samhawkins29/hotspot-fishing-map/pull/180))

- **What, on the boat:** sailfish now show along the steep reef edge of the Keys and southeast Florida, which used to be blank. Off northeast and east-central Florida, reef fish spots use NOAA's traps through 2023 and what the
  camera on each trap saw; gray snapper, mutton snapper and almaco jack use them for the first time. Best depths changed for 11 fish and months for 23, such as red grouper off southwest Florida (65-150 ft),
  triggerfish in the Gulf (70-150 ft) and kingfish off east-central Florida (slower in fall). Yellowedge grouper, blueline tilefish and nurse sharks show off southwest Florida, nurse sharks also in the Big Bend. Wahoo scores are the same as before.
- **Why:** Samuel (Dec 28, voice): "We need to get all of that information and use that. We need that in our data. For all species."
- **Tested:** each change on catches it was not set from, or by two sources that agree, then checked again by someone who didn't build it. On the same crew visits since 2021 spots rank 0.650, up from 0.631 (0.50 is a coin flip).
  Kingfish, sailfish and marlin were tested by exact spot for the first time, with tagged fish. **Still can't be tested by spot:** wahoo, mahi, tuna, and nearly everything in winter. Fish by fish: `tools/catch_tests_2026_12/FISH.md`.

### 3:08 PM — Troll back toward the inlet: the far end of the line first ([#178](https://github.com/samhawkins29/hotspot-fishing-map/pull/178))

- **What:** the trolling line now starts at its far end. You run out to stop 1, the end farthest from your inlet, then troll back through the closer stops. **Go first to: Far end / Near end** at the top of the
  route card turns it around, and the app remembers it. The numbers, dashed run, miles, GPX, shared links and float plan follow. The stops themselves are the same as before. With GPS on, the line keeps its direction
  while you troll back. The phone's bottom bar says "18.8 nm line", so it doesn't read as the whole trip. S-turns at the first stop now end toward the next one. The float plan names the inlet the line leaves from.
- **Why:** Samuel (Dec 28, voice): "they would shoot out to the far spots and then troll to the closer spots. And one of the toggles in there should be able to be reverse that."
- **Tested:** `dev/route-check.mjs` and `dev/route-app-check.mjs` (five ramps, GPS along the line, S-turns), and the app in Chrome at phone and tablet size, also with large text: GPX file, float plan and day plan in both directions. Not tested on a real phone or tablet, or on the water.

### 12:45 PM — Every screen checked, and what was in the way fixed ([#177](https://github.com/samhawkins29/hotspot-fishing-map/pull/177))

- **What, on the boat:** **Man overboard** stays in reach while any menu or sheet is open with GPS on, and tapping it clears the screen. **Go to** now shows you and the spot together. A spot you picked
  stays in sight when you turn the phone or tablet, also with Follow me on. The app says so when the phone won't keep its screen on.
- **What, on a phone:** a spot's card starts with the fish, its score and whether it is closed. Its handle can be pulled up and down. Half a phone's screen works.
- **What, on a tablet:** every sheet opens in the same place at the same width, and speed, heading and depth are the biggest numbers in the position box.
- **What, everywhere:** titles stay at the top with their X, folds have an arrow, picked choices look alike, and drawn icons replace emoji. Leaving from says **Nearest inlet** instead of "Choose". Top spots
  explains why a lower score can come first, flags fish with special rules, and has a way to take the fish off the map. Matanzas Inlet, closed to boats, is no longer used as the nearest inlet. Install steps for a Mac.
- **Why:** Samuel (Dec 28, voice): "nail down how our app looks on Windows machines, on Mac machines ... laptops, tablets, mobile", easy for a younger crowd, and not "overload people with information".
- **Tested:** 37 screen sizes in Chromium, and some in Safari's engine, by separate checkers; `dev/screens-check.mjs` (new). Not tested on a real phone, iPhone, Mac or Windows PC, on a moving boat, or with a real screen reader.

### 8:36 AM — The trolling line leaves from the ramp you picked ([#176](https://github.com/samhawkins29/hotspot-fishing-map/pull/176))

- **What:** the wahoo (trolling) line now runs out of the inlet closest by water to your **Leaving from** ramp or marina. Vilano goes out St. Augustine Inlet. The card gives the run and the line as two numbers,
  such as "54.8 nm run · 26.5 nm line", and the run includes the miles from the dock to the inlet. **Start near** in Line settings is gone: the same Leaving from button is there instead. Turning GPS on at home
  or at the dock no longer moves the start of the line or of Top spots; they count from the boat once you are out past the inlet. The float plan and Best ramp name your place too.
- **Why:** Samuel (Dec 28, voice): "When I say that I want to leave out of Vilano boat ramp, my planning should be out of that boat ramp." The line never read that choice. It started at Mayport whenever Mayport was on screen.
- **Tested:** `dev/route-app-check.mjs` (five ramps, GPS at home, on the river and offshore) and the app at phone and tablet size with real water temperatures. Not tested on a real phone or tablet, or on the water.

### 1:25 AM — The phone screen: the map first ([#175](https://github.com/samhawkins29/hotspot-fishing-map/pull/175))

- **What:** on a phone held upright, the boxes are off the map. One slim bar across the top has **Leaving from** and, with GPS on, your speed, heading, depth and position. The fish and the trolling route are one line on
  the bottom bar: tap to open the list, tap again to get the map back. A spot's card opens lower and grows when you pull it up. One round button finds you and follows the boat. **Settings** is in **Me**, and the zoom buttons
  are off, with a switch in Settings. Man overboard keeps its size. Tablets, computers and a phone on its side look the same as before.
- **Why:** Samuel (Dec 27): "The mobile phone UI is horrible ... We cant have boxes just sitting around on such a small screen."
- **Also fixed:** when the phone refuses GPS, the app now says so. It used to show "GPS off" as if nothing had happened.
- **Not tested:** a real phone, an iPhone, or a moving boat.

## 2026-12-27

### 10:50 PM — The map always comes up, also when NOAA's chart server is down ([#174](https://github.com/samhawkins29/hotspot-fishing-map/pull/174))

- **What:** The app now opens on the **Sharp chart**, which comes from our own site. If you pick the NOAA chart and it isn't there after 5 seconds, the Sharp chart takes over by itself and says so. It works the
  other way too: with no signal, a spot you only saved with the NOAA chart shows that one. Everybody is moved to the Sharp chart once; **Map > Maps > NOAA chart** switches back and stays that way.
- **Why:** Samuel (Dec 27, phone): "Map taking forever to load on phone and never loading." NOAA's chart server was taking calls and answering none, and the app waited for it forever.
- **Tested:** a simulated phone with a weak signal and NOAA's real server down: no chart in 60 seconds before, about 6 seconds now when you reopen the app, about 19 on a very first visit. Not tested on a real phone.
- **Also fixed:** when the Sharp chart couldn't load, each new try set it up again and slowed the app.

### 10:39 PM — Leaving from: switch your ramp, marina or inlet from the map ([#173](https://github.com/samhawkins29/hotspot-fishing-map/pull/173))

- **What:** a **Leaving from** button at the top left of the map. Tap it, then tap a boat ramp, marina or inlet; your last five are one tap. Search finds them by name or town. 836 marinas are new, from the state's list.
  Plan my trip, Fish to target now, Best ramp, Top spots, weather and tides all follow it, and the map moves to the new inlet. Plan my trip adds the run from your dock to the inlet. The three long drop-downs of inlets,
  and the ramp drop-down under My boat, are gone.
- **Why:** Samuel (Dec 27): "make it easier to toggle what dock you are leaving boat ramp marina inlet". The choice was buried in drop-downs of 44 inlets, and marinas were missing.
- **Also fixed:** a ramp now goes with its nearest inlet by water. 57 ramps got the wrong one, and some got Matanzas Inlet, which is closed to boats.
- **Moved:** the water temp label sits under the new button on a phone and an upright tablet.
- **Not tested:** on a real phone or tablet. FWC last checked most marinas 2014 to 2018. Details: [LEAVING.md](docs/LEAVING.md).

## 2026-12-25

### 10:09 PM — White grunt scores lower and almaco jack higher off northeast Florida ([#172](https://github.com/samhawkins29/hotspot-fishing-map/pull/172))

- **What:** (1) **White grunt** now shows as "Uncommon here" from the Georgia line to Fort Pierce, so it can't score over 59 there (it reached 84). (2) **Almaco jack** is no longer "Uncommon here" off northeast Florida: its best score goes from 59 to 76. No other fish or area changes.
- **Why:** NOAA dock interviews, 2015-2025: past 3 nm off northeast Florida, 15 of 1,596 reef boats caught a white grunt (0.9%) and 143 caught an almaco (9.0%, the same as greater amberjack). Samuel picked both changes on a card.
- **Trade-off:** white grunt is commoner off Indian River and St. Lucie counties (4.0% of boats) but shares the east central setting, so it scores low there too. Charters catch most of the almaco: 25.7% of charters, 3.2% of private boats.

### 10:05 PM — The weather call fits your own boat ([#170](https://github.com/samhawkins29/hotspot-fishing-map/pull/170))

- **What:** **Plan > Weather and tides > Add your boat**: type the length and the height of the lowest side above the water. Go, Think twice and Stay in then use that boat's own limit, from a Coast Guard
  formula (length / 10 + lowest side), and Go sea limits the Coast Guard sets for its own and volunteer boats. Wave spacing now counts: steep waves are never a Go. A small craft advisory or worse still
  always means Stay in. With no boat added the call is the same as before. Plan my trip uses the same boat. No score changes.
- **Why:** Samuel (Dec 25, voice) asked why 3 to 5 ft at 8 seconds said Stay in, and wanted the call to depend on the boat. Samuel approved the calculation before it was built.
- **Changes on the boat:** for Saturday, Dec 26 the app said Think twice within 20 miles and Stay in from 20 to 60. A 28 ft boat with 28 in sides gets Go and Think twice; a 17 ft skiff with 18 in sides gets Stay in for both.
- **Judgment, not a source:** using an inlet formula on open water, and well-spaced odd big waves meaning Think twice. Engines and horsepower don't change the call; no source ties them to wave height.
- **Not tested:** on a real boat or the real tablet.

### 9:51 PM — 218 facts from research papers on the fish cards ([#171](https://github.com/samhawkins29/hotspot-fishing-map/pull/171))

- **What:** 76 fish gain sourced lines under **See more**: water temperature, where the bigger ones are, best light and moon, and a new line, **Does it stay or move**. For example, a reef camera off Georgia was 2 to 4 times
  more likely to see amberjack when scad were there, and gray triggerfish come to bait mostly from down-current. Corrected where papers disagreed with us: spawning months for cobia, barracuda, black drum, red hind and gulf
  flounder, and what blackfin tuna eat off southeast Florida (herrings and sardines, not squid). 80 of 513 blanks in the fish files are filled. No score moves.
- **Why:** Samuel (Dec 25, voice) connected Consensus, a search engine for research papers, and asked to fill in what our fish files were missing and check it through. Every fact was checked by someone who didn't find it.
- **Not done:** most facts were checked against the paper's abstract, not the whole paper. Facts from other waters wait until we compare the water. Two score changes the catches support wait on Samuel ([details](tools/consensus_2026_12/README.md)).

### 5:24 PM — Reopen where you left off, Back closes the card, and Head in from the blue box ([#169](https://github.com/samhawkins29/hotspot-fishing-map/pull/169))

- **What:** (1) Reopen the app the same day and your fish, map and Follow me are back. A new day still opens calm on your inlet. (2) **Back** on Android closes the open card instead of
  the app. (3) With GPS on, tap the **blue position box** for **Save this spot**, **Follow me** and **Head in**, which steers to your inlet. It asks for the inlet once and remembers it.
  Top spots folds when Go To starts, so the bar no longer covers it. No score changes.
- **Why:** Samuel (Dec 25, voice) asked for quality of life improvements and picked these three from a list of seven.
- **Not tested:** a real Android Back swipe, the real tablet or a phone, or a moving boat. Head in is a straight line; it does not steer around land or shoals.

### 1:55 PM — A wreck with no charted depth no longer hides a known one beside it ([#168](https://github.com/samhawkins29/hotspot-fishing-map/pull/168))

- **What:** When the first charted wreck, rock or obstruction near you has no depth on NOAA's chart, the card and the position box also name the shallowest one that does. Before, the card only said "1 more within 200 yards".
- **Why:** A back-check found about a dozen spots like this. Near Mobile the card named an obstruction 130 yards off with no depth, while NOAA charts one with 14 ft over it right at the tap.

### 1:48 PM — The map no longer freezes when a NOAA chart piece comes late ([#167](https://github.com/samhawkins29/hotspot-fishing-map/pull/167))

- **What:** when a piece of the NOAA chart failed and was asked for again, the map could freeze, about a second at a time, until that piece came. Now it keeps moving. The sharp chart did not have this.
- **Why:** Found in a check of the live app on Dec 25: with NOAA slow, 5 of 12 openings hit it. The map tried to draw the piece before its picture was there.
- **Tested:** with every piece failing once and then coming late, 95 drawing errors before and 0 after, and every piece still came. Not tried on a real phone or tablet.

### 11:08 AM — Phone, tablet and desktop each get their own layout ([#166](https://github.com/samhawkins29/hotspot-fishing-map/pull/166))

- **What:** Every feature is still there; only the arrangement changes with the screen. **Phone:** five buttons on the bar instead of seven. Maps, Layers and Views are three tabs behind one **Map** button. Sheets sit on the bar near your thumb, and Top spots and the route line up. **Phone on its side:** panels on the left, spot card on the right. **Laptop and desktop:** panels down the left, the spot card down the right, and Top spots stays open while you click through spots. **Tablet:** the same look, with all five Top spots in sight. On every screen, no card covers the red Man overboard button any more, and the Go To numbers no longer run into each other with large text.
- **Why:** Samuel (Dec 25, voice): check the tablet, phone and desktop screens and "fix the UI so everything looks as good as it does on the tablet", and different screens "should probably use some different forms of organization". Android's guidance for a bottom bar is 3 to 5 buttons. Details: [docs/UI-CHECK.md](docs/UI-CHECK.md#one-arrangement-per-screen). Not tested on a real phone, iPhone or Windows PC.

### 10:58 AM — Top spots says when you're looking in the wrong water for a fish ([#165](https://github.com/samhawkins29/hotspot-fishing-map/pull/165))

- **What:** Pick one fish, and when everything on screen is the wrong water for it, **Top spots** says so: wahoo near the beach is too shallow, cobia in blue water is too deep, with the reason under **See more**. If better water is just past the screen, the same line says where. Wahoo just inside the ledge in winter is called possible, not wrong. No score changes.
- **Why:** Samuel (Dec 25, voice): "if you're searching for Wahoo and you're not at the ledge, it should tell you."

### 7:49 AM — Fish boats catch closer in no longer score high far out ([#164](https://github.com/samhawkins29/hotspot-fishing-map/pull/164))

- **What:** Hardhead and gafftopsail catfish, jack crevalle, pompano, ladyfish and five more are now **fair at best (59)** past state waters, in areas and months where boats out there rarely catch them. Hardhead catfish
  went over 75 there before. The card gives the counts. Plan my trip also stops saying "too far out" for red drum, black drum, snook, seatrout, sheepshead and bluefish.
- **Why:** Checking the "wrong water" lines (#159) turned up fish that still scored high where boats rarely catch them. Samuel (Dec 25, voice): "very specific on where the app will show those species at and where they actually live".
- **Left alone:** red drum, black drum, snook, seatrout, sheepshead, bluefish and tarpon. The few boats that went for them far out did about as well as boats close in, so nothing proves they are not there.
- **Tested:** picked on half of the years and checked on the other half, 55 of 58 fish and areas held up and none turned around.

### 7:38 AM — Top spots says "Finding spots…" while it works ([#162](https://github.com/samhawkins29/hotspot-fishing-map/pull/162))

- **What:** Right after opening, or after switching fish, the list says "Finding spots…" until the scores, runs and spot names are all in, then appears once, finished. It used to say "Nothing scores 55+ in view" for a few seconds, and rows swapped between miles and names. Scores and ranking don't change. Tested in `dev/pick-check.mjs` on a slowed-down browser.
- **Why:** The Dec 25 check that the night's updates work together found it on the live app. It read as if there were no fish.

### 7:33 AM — Top spots and the trolling route look past the edge of the screen ([#160](https://github.com/samhawkins29/hotspot-fishing-map/pull/160))

- **What:** When clearly better water is up to 20 nautical miles past the edge of the map, **Top spots** says how good it is, how far and which way, with a **Show me** button. A new **trolling route** goes to the best water a boat can reach from the inlet, not only what is on screen; the card says so and offers **Show the line**. **Re-plan for this view** still plans for the screen. In **Plan my trip**, a stop says when nothing very good is in reach. No score changes.
- **Why:** Samuel (Dec 25): "Why are the wahoo spots off st.augustine not showing on the ledge". The ledge was just past the edge of the screen, so the list showed reefs inside it.

### 7:30 AM — Reef and wreck dots show at every zoom, and your own spots are purple pins ([#163](https://github.com/samhawkins29/hotspot-fishing-map/pull/163))

- **What:** Reef, wreck and natural bottom dots now show when the app opens. Zoomed out you see some of them, spaced out so they don't bury the map, with named reefs and wrecks first. Zoom in and they all show, as before. They are also a little bigger when zoomed out. If the reef file didn't load, turning the switch off and on tries again and says so if it fails. **Your own spots**, saved or loaded from a GPX file, are all purple pins, with a small picture for fish, wreck, reef or flag.
- **Why:** Samuel (Dec 25, voice): "I'm not seeing our reef bubbles or structure bubbles pop up anymore", even with the switch on. Since Dec 19 (#42) no dot showed below zoom 9, and the app opens farther out than that, so the switch did nothing you could see. Saved spots were not the cause. They stood out poorly, though: a saved wreck was red like the app's own wrecks. Samuel suggested gold, then asked for a better color if there was one. Gold is nearly the reef orange, so purple. Details: [docs/ON-THE-WATER.md](docs/ON-THE-WATER.md#my-spots), [docs/LAYERS.md](docs/LAYERS.md#calm-when-it-opens).

### 7:12 AM — The map says when clouds are why the water temp is old ([#161](https://github.com/samhawkins29/hotspot-fishing-map/pull/161))

- **What:** When clouds hide at least half the water, the label at the top reads, for example, "Water temp about 20 h old · clouds". Tap it and one line says why: the satellite looks every hour but can't read water temp through clouds, so cloudy spots keep an older temp until it clears. A tapped spot under cloud now says "cloudy, temp from 27 h ago" instead of "read 27 h ago", because some of those temps are NASA's daily cloud-free estimate, not a direct reading. On a phone the label stays short ("Temp ~20 h"); the line is one tap away. No data or scores changed.
- **Why:** Samuel (Dec 25, voice) asked why the temperature map was so old and if it was clouds, and to tell people so. It was: at 5 AM NOAA's separate cloud map called only 5% of our water clear, and none of it off Jacksonville. Updates were running about hourly. The daily polar satellite files, missing from our source since Dec 16, were tried from NOAA's other server and would not have made this map noticeably fresher.

### 7:06 AM — Plan my trip says when a run is too short for a fish ([#159](https://github.com/samhawkins29/hotspot-fishing-map/pull/159))

- **What:** Step 1 has a new choice, **How far will you run?** It starts on any distance. Pick 10 miles from Mayport with wahoo and it says wahoo isn't realistic there, how far the nearest fair
  water and the best water are, and which open fish do fit. The reason is under See more. The app also stops picking a fish for you in water where boats hardly catch it.
- **Why:** Samuel (Dec 25, voice): "if they hit plan, hey, I want to fish for wahoo within 20 minutes of the beach, it's just not going to happen in Jacksonville. You've got to go out farther."
- **Evidence:** NOAA dock interviews 2015-2025, NOAA longline observers, captains and sourced depths. 74 fish can get a line, 31 can't yet. No score changed.

### 7:10 AM — Depths follow NOAA's chart every week, and the position box warns of wrecks ([#158](https://github.com/samhawkins29/hotspot-fishing-map/pull/158))

- **What:** The depth lines, tapped depths and charted dangers are rebuilt every Sunday with the sharp chart. The new ones are compared with last week's and refused when a lot is missing or water got deeper, so a bad NOAA download can't replace good depths. With GPS on, the position box gets a yellow line when a charted wreck, rock, obstruction or fish haven within about 200 yards stands higher than the depth shown, such as "Wreck 60 yd · 2 ft over it". With no signal right after an update, the app uses last week's depth, and where only an average is saved the box says "avg".
- **Why:** Samuel wants the data to stay current. The new depths (#150, #155) were from one download on Dec 25, and the position box could say 80 ft beside an obstruction with 2 ft over it.

### 6:41 AM — Hot spot scores are harder to earn, and clearly better spots go first ([#156](https://github.com/samhawkins29/hotspot-fishing-map/pull/156))

- **What:** Nothing scores over **95** any more, and the **90s are rare**: about 1 in 12,000 colored squares on the December map instead of 1 in 160. A score in the 90s (new top band, **Prime**) needs every main thing to be right at that exact spot. The weakest one holds the score down. A reef no survey crew has worked stops at 84. Missing satellite readings hold a spot to 74, old ones and weak sources also hold it down. The card says what is holding a spot back. **Best score first:** Top spots, Fish to target now, Best ramp and the day plan put a clearly better score first however long the run. Scores within 3 points are marked **about equal**, and there the shorter run goes first: on real catches a gap that small made no clear difference, and 7 points or more did. The trolling route no longer marks water down for being far from port. When nothing in view is very good, Top spots says so. New `js/score-scale.js`, `dev/score-scale-check.mjs`.
- **Tested:** on 57 reef fish and areas with crew catches from 2021 on that the scores had not seen, spots scoring 90 and up caught the fish on 53% of visits (1.8 times the usual), against 30% (1.6 times) before. The order of spots is about as good as before, not better. The cut-offs are judgment calls checked on those catches. Trolled and inshore fish could not be tested. A second checker re-tested it. Details: [docs/SCORING.md](docs/SCORING.md#how-high-a-score-can-go).
- **Why:** Samuel (Dec 24, voice): "it needs to be harder to get hundreds and high 90s", "a 100 sounds like it's a guarantee", and "it doesn't matter if you have to go out far or not".

### 6:18 AM — No cobia in the Halifax River or Lake Worth Lagoon, and 21 fish advice lines corrected ([#157](https://github.com/samhawkins29/hotspot-fishing-map/pull/157))

- **What:** (1) The river fix now covers the lagoons NOAA didn't outline from Daytona to Miami: the Halifax River, Tomoka Basin, the Loxahatchee, Lake Worth Lagoon and the Intracoastal. Cobia and other sea fish that anglers there almost never catch inside get no hot spots in them. The beaches and the ocean outside are unchanged. (2) 21 lines on the fish cards now say what their source says. The biggest: sharpnose sharks are thickest in 33 to 98 ft, not past 98 ft. (3) `tools/advice_check_2026_12/` lists every page read, and the 19 that would not open.
- **Why:** A second check of the river fix still found cobia in the Halifax River and up to 57 in Lake Worth Lagoon. NOAA interviewers near Daytona met 2 on 20,689 bay and river trips. The advice lines come from finishing the source check of Dec 24: no advice should stand without a checked source.

### 6:13 AM — Bay and beach fish no longer show far offshore ([#152](https://github.com/samhawkins29/hotspot-fishing-map/pull/152))

- **What:** Southern flounder, croaker, black drum, sand seatrout, silver perch, spot, whiting, snook and bonefish get no hot spots past state waters (9 miles on the Gulf side, 3 on the Atlantic) in areas where boats out there don't catch them. Most of it was off southwest Florida. Nothing changes closer in, and no other fish changes. A new automatic check goes through every fish on every change and fails if one shows far offshore where boats and survey nets don't catch it.
- **Why:** After cobia turned up in the St. Johns, Samuel asked where every fish really lives. The app knew which fish are bay fish, but the score never used it: croaker rated up to 82 far off southwest Florida, where 3 of 12,206 boats caught one. Details: [docs/SCORING.md](docs/SCORING.md#bay-and-beach-fish-far-offshore).

### 6:08 AM — Tapped depths no longer claim more water than NOAA's chart ([#155](https://github.com/samhawkins29/hotspot-fishing-map/pull/155))

- **What:** Tap the water and the depth is never more than NOAA's chart shows there; the position box and My spots follow the same rule. Where the bottom around it averages more than 3 ft deeper, the card says so beside it. On a channel side or reef edge the card warns that the depth and the depth lines can be 10 to 20 ft off. A charted wreck, rock, obstruction or fish haven within about 200 yards that stands higher than the depth gets its own line, with the water over it. Fish scores, reef depths and the Bottom depth colors did not change. The offline pack grows by about 2 MB.
- **Why:** Same cause as the depth lines (#150): averages over 200 yards. The old tapped depth said more water than the chart at 3 in 10 of the chart's own depth numbers.

### 5:56 AM — Sharp chart: its note never covers the Man overboard button ([#154](https://github.com/samhawkins29/hotspot-fishing-map/pull/154))

- **What:** On a phone with GPS on, "Chart loading…" and "Chart not saved for this spot and zoom" on the sharp chart now sit beside or under the **Man overboard** button, as they already did on the NOAA chart.
- **Why:** A back-check found the note lying over the button's words. Taps still reached it, but in an emergency it has to be readable at a glance.

### 5:54 AM — The sharp chart is complete two to three times sooner on a phone ([#153](https://github.com/samhawkins29/hotspot-fishing-map/pull/153))

- **What:** The sharp chart downloads only the pieces on screen first, and the rest quietly once the map is still. On a simulated slow phone with weak signal, Mayport is complete in 2.9 seconds instead of 8.9, Miami in 3.0 instead of 6.1. What you look at is still saved for offline. A cut-off or wrong answer is thrown away and asked for again, and a wrong file (seen on a test server only: a wifi login page) is not saved as chart when you look at a place. Nothing on the chart is left out: all 347,221 pieces come out exactly as they were.
- **Why:** Samuel (Dec 24), about the NOAA picture chart on the phone: "Rendering is slow", and "Lasting fix". The big chart files had to arrive whole before anything showed, though a phone screen needs about a tenth of them. Not tried on a real phone yet.

## 2026-12-25

### 6:05 AM — Bay and beach fish no longer show far offshore ([#152](https://github.com/samhawkins29/hotspot-fishing-map/pull/152))

- **What:** Southern flounder, croaker, black drum, sand seatrout, silver perch, spot, whiting, snook and bonefish get no hot spots past state waters (9 miles on the Gulf side, 3 on the Atlantic) in areas where boats out there don't catch them. Most of it was off southwest Florida. Nothing changes closer in, and no other fish changes. A new automatic check goes through every fish on every change and fails if one shows far offshore where boats and survey nets don't catch it.
- **Why:** After cobia turned up in the St. Johns, Samuel asked where every fish really lives. The app knew which fish are bay fish, but the score never used it: croaker rated up to 82 far off southwest Florida, where 3 of 12,206 boats caught one. Details: [docs/SCORING.md](docs/SCORING.md#bay-and-beach-fish-far-offshore).

## 2026-12-24

### 11:00 PM — A bad NOAA download can't replace a good sharp chart ([#151](https://github.com/samhawkins29/hotspot-fishing-map/pull/151))

- **What:** The weekly rebuild now compares the new chart with the last good one and refuses to publish when a lot is missing or depths jumped. It asks NOAA for a count of everything it downloads, checks that every file arrived, keeps the last three charts, and an alarm opens when the chart is over 10 days old. Zones keep their number between updates, so a tap can't name the wrong zone after a half-finished update, and phones only download what changed. New `tools/chart/check_last.py` and `tools/chart/whole.py`.
- **Why:** An independent check fed the rebuild damaged downloads: without wrecks, without buoys, with feet instead of meters. All of them passed the old check and would have gone live.

### 10:36 PM — Project files back-checked, shorter rules, and a check that keeps them right ([#148](https://github.com/samhawkins29/hotspot-fishing-map/pull/148))

- **What:** Nothing changes on the map. Every project page was compared with the app and about 30 wrong or outdated lines were fixed. `CLAUDE.md`, the rules
  every change starts from, is less than half as long and says what to do before calling a change done: compare every fish with where it lives and with real catches, a guess
  isn't proof, open the source, tell Samuel before scores change, before and after pictures for a new look. New: `docs/LESSONS.md` (what went wrong and the rule it left),
  `docs/CHECKS.md`, `docs/FILES.md`, and `dev/docs-check.mjs`, which fails when a page names a file, menu or count that is no longer right.
- **Why:** Samuel (Dec 24, voice): "back check and work with our markdown files and update our markdown files with our best new best practices."

### 10:28 PM — Depth lines no longer claim more water than NOAA's chart ([#150](https://github.com/samhawkins29/hotspot-fishing-map/pull/150))

- **What:** The 30 to 600 ft depth lines are redrawn. Wherever NOAA's most detailed chart is shallower than our survey squares, the line moves to the shallow side. Near the inlets, shallower chart depths on the deep side of the 30 ft line went from 9.1% to 0.9%, and of the 60 ft line from 6.9% to 1.5%.
- **Why:** Found Dec 25 while making the new chart easy to read: off Mayport our 30 ft line ran through water NOAA's chart has at 22 ft. The lines were averaged and smoothed over a few hundred yards, which rounds off channel edges and shoals.

### 10:25 PM — Plan my trip says why red snapper isn't picked, and links to where you declare the trip ([#146](https://github.com/samhawkins29/hotspot-fishing-map/pull/146))

- **What:** A fish that is in season but left out of our picks now says why. **Red snapper** on the Atlantic side shows the last open day, that you must declare the trip with FWC before leaving the dock, a **Declare your trip** link and an **Add** button. The link is also on the red snapper card, on its stop in **My day**, in **Get ready** and in **Fishing rules**. Closed fish are folded under **Also not picked**, with the day they open.
- **Why:** Samuel (Dec 24, voice), planning from St. Augustine: "Why doesn't it show red snapper?" and "if you just have to declare for it, it should tell the user and it should offer a link". The planner skipped any fish with special terms and never said so. The terms are from FWC's Atlantic red snapper page, read Dec 24.

### 10:18 PM — The nautical chart fills in much faster when NOAA is slow ([#147](https://github.com/samhawkins29/hotspot-fishing-map/pull/147))

- **What:** a chart piece that is late is asked for again after 2.5 seconds instead of waited for. At the spot in Samuel's phone picture (St. Johns River, zoomed in) the screen filled in 10 to 15 seconds in three tries; before, it was not full after 75. Still no stretched pictures, and pieces are still saved for offline. With GPS on, the "Chart loading…" note no longer sits on the corner of the **Man overboard** button on phones: it stands beside it, with large text too.
- **Why:** Samuel (Dec 24, 8:52 PM): "Rendering is slow". NOAA's server left about 4 in 10 requests hanging for 42 seconds and answered the others almost at once, and the app waited for the hanging ones. Details: [docs/OFFLINE.md](docs/OFFLINE.md), "Chart pictures".

### 10:05 PM — Our own sharp chart, as a second choice ([#135](https://github.com/samhawkins29/hotspot-fishing-map/pull/135))

- **What:** **Maps > Sharp chart (new)**: a nautical chart the app draws itself from NOAA's chart data, for all of Florida. Lines and numbers stay sharp at every zoom, and more detail opens up as you go in. It is calmer to look at: soft blues for depth, thin zone outlines, red and green marks that look like the real buoys, with Day, Night and Sunlight looks. Three switches for less on screen (depth numbers, zones and rules, names and bottom type); dangers, buoys and lights always show. Tap anything to see in plain words what it is. Works offline and with Download this area. It updates itself from NOAA every week, after checking every buoy, danger and depth against NOAA's data. The **NOAA chart stays the default**. New `js/chart-sharp.js`, `js/chart-draw.js`, `js/chart-tilefiles.js`, `js/chart-explain.js`, `tools/chart/`, `.github/workflows/chart.yml`, `dev/sharp-chart-check.mjs`, [docs/SHARP-CHART.md](docs/SHARP-CHART.md). Replaces the test page of [#26](https://github.com/samhawkins29/hotspot-fishing-map/pull/26). SW v111-sharpchart-1.
- **Easy to read:** NOAA's dangers, lights and buoys are drawn over our own reef and wreck dots, never under them. Depths and buoy numbers are bigger, and white marks are dimmed at night. On both charts, words like "Charted obstruction" are no longer written on the map: tap the dot.
- **Offline:** a saved area is never spoiled by losing signal in the middle of a chart update, a spot that isn't saved says so on grey instead of looking like open water, a half-finished download says so, and downloading again only gets what is missing.
- **Why:** Samuel (Dec 24): the nautical chart should be "almost like a GIS chart that can open and close and expand and be nice", with "no stretched pictures". NOAA's chart is a picture made on a slow server, so it can only be stretched or waited for.

### 9:57 PM — Picking a spot: one start, a list that stays put, names on the cards ([#145](https://github.com/samhawkins29/hotspot-fishing-map/pull/145))

- **What:** (1) Top spots measures every run from one place: your GPS, else the inlet you picked, else the inlet nearest the middle of the map. (2) The list no longer changes when you tap a spot. (3) Tapping a spot opens its card on devices with animations turned off, where nothing opened before. (4) The card, Go To and the catch log carry the spot's name instead of coordinates or "Map spot". (5) Fish to target now and Best ramp refresh Top spots for the water they take you to. (6) Search lists fish first when a fish has that name, knows "speckled trout", "specks", "ling" and "lemonfish", finds "mayport inlet", and forgives one wrong letter ("snaper"). (7) An inshore spot's name in the list no longer gives a depth, because the card's own depth could differ. New check: `dev/pick-check.mjs`.
- **Why:** The Dec 24 back-check of planning and picking a fish found these (items 4 to 9). The list compared a run from Ponce Inlet with one from St. Marys, and Samuel asked on Dec 21 for the list to stay put.

### 9:52 PM — Sea fish no longer score up the rivers ([#149](https://github.com/samhawkins29/hotspot-fishing-map/pull/149))

- **What:** Cobia, Spanish mackerel, bluefish, kingfish, sharks and other sea fish get no hot spots where the water is too fresh for them, such as Palatka and Lake George, and offshore and reef fish get none in the upper bays. NOAA's records of which fish live in fresh, mixed and salty water in each bay decide it, and where NOAA only guessed, what anglers met at the dock really caught. Cobia are gone from the whole St. Johns, jetties inward, and from northeast Florida's creeks and Intracoastal: none on 14,570 bay and river trips there. Kingfish (3) and little tunny (1) go too. Red drum, trout, flounder, croaker, snook, tarpon and bull sharks keep the rivers where NOAA has them. No score changes anywhere else. How it works and its limits: [docs/SCORING.md](docs/SCORING.md#fresh-and-salt-water).
- **Why:** A back-check found cobia rated Fair at Palatka, about 60 miles up the St. Johns. Samuel had never heard of cobia in the river, and the interviews agree. It was not just cobia: 60 fish had hot spots in river and bay water where they don't live.

### 9:45 PM — The app opens about three times faster ([#138](https://github.com/samhawkins29/hotspot-fishing-map/pull/138))

- **What:** The fish list and hot spots are ready in about 7 seconds instead of 21 when you open the app again, and about 9 instead of 20 on a first visit (test computer slowed down to act like a slow tablet). The app opens with what is saved on the device and downloads only the files that changed: 0.3 MB instead of 4.6 MB after an hourly site update that has no new satellite pictures. Picking a fish takes less work too. The big background download for offline use waits while you move the map. An app update no longer reloads the screen once you have started tapping. If the reef or depth file breaks off while it downloads, the app asks again instead of leaving you without hot spots until you reopen it. Hot spot scores, offline use and safety features are the same, and closed areas and size, bag and season rules are still asked for every time. New `tools/data_files.py`, `dev/speed-check.mjs`. `dev/chart-text-check.mjs` no longer fails after sunset.
- **Why:** Samuel (Dec 24): the app feels clunky and slow. Every hourly satellite update made devices download all the reefs, depths and rules again, and the hot spots waited for one thing after another. Details: [docs/OFFLINE.md](docs/OFFLINE.md), "Only what changed".

### 9:40 PM — Fish advice re-read at the source, and safer hooks ([#144](https://github.com/samhawkins29/hotspot-fishing-map/pull/144))

- **What:** **Hooks:** hogfish, mangrove snapper and sea bass advice no longer puts natural bait on a plain jig head where circle hooks are required. It says a circle hook, which is the safe choice because FWC's rule doesn't mention jig heads. In the Keys, Plan my trip now gives the hook rule for both sides, not just the Atlantic. **Fish cards:** 62 lines corrected or taken out after reading their sources again: advice given for another fish, wrong months or places, old days written as if they were now, and lines their source doesn't say. A dozen captain tips got the same fixes. **Slow month** now means the same on the map and in Plan my trip. No scores changed. Every change and its reason: [tools/advice_check_2026_12/README.md](tools/advice_check_2026_12/README.md).
- **Why:** Samuel (Dec 25) asked for back checks on every process. Reading 60 sourced lines at random found 6 wrong and 7 partly right, and hook advice that could break the reef fish rule.

### 9:35 PM — Safety back-check: seasons turn over on the day, redfish in the lagoon, a more careful Go call ([#143](https://github.com/samhawkins29/hotspot-fishing-map/pull/143))

- **What:** (1) Redfish from New Smyrna Beach to the Martin / Palm Beach line show **catch and release only**, as FWC says; the app said open, keep 1. Redfish, snook and trout now use the FWC region the spot is really in, which also fixes trout around Apalachicola (3 a day, closed in February; the app said 5, open all year) and Stuart. (2) Seasons open and close on their date by themselves, with no signal too, and cards say "Closes Jan 1". A trip planned for later goes by that day's season. (3) Atlantic red snapper and goliath no longer say plain "Open now": the card says what you must have first. (4) The Go call reads every sea height in the forecast ("2 to 3 feet, then 5 to 7 feet after midnight" was read as 3), and says Think twice for likely or severe thunderstorms and dense fog. (5) Go To says when GPS has stopped, instead of freezing on the last distance. (6) The float plan gives the time of an old position and warns when the times don't make sense. (7) Two captain tips no longer say a descending device or venting tool is required in Gulf federal waters; that rule ended in January 2026. The rules job also no longer stops on leap years. New `dev/season-dates-check.mjs` and `dev/season-reader-check.py`. SW v115-screens-1.
- **Also:** The Go call in Plan my trip gives the highest seas of every stop. With a stop past 20 miles it could still quote the near water's ("to 8 ft" for a Sunday forecast at up to 10 out there). "At times to 6 ft" now marks the odd big sea, and every call says it is the National Weather Service's and when it was issued. Samuel asked where "seas to 6 feet" came from.
- **Why:** Samuel (Dec 24, voice): "make sure we're back checking back checks". Each of these could get someone fined or hurt. On January 1, 12 seasons close, and the job that updates them has been running between 10:43 AM and 2:51 PM.

### 9:26 PM — Yellowfin far off Canaveral ([#136](https://github.com/samhawkins29/hotspot-fishing-map/pull/136))

- **What:** pick yellowfin and the deep water from Ponce Inlet to Fort Pierce now gets a low score, marked **Uncommon here**, starting at 1,000 ft of water (about 35 to 45 miles out). It was blank before. It shows which water holds them, not which spot in it is best. Jacksonville and southeast Florida stay blank. The trolling route on Auto no longer runs 93 miles from Mayport for them: when all the good water is over 60 miles from Mayport, it starts from the closest inlet. New `dev/yellowfin-catch-check.mjs`, `tools/yellowfin_2026_12/`. SW v116-yellowfin-1.
- **Why:** NOAA longline boats had a yellowfin on about 6 in 10 sets in that water in 1999-2005, catches held back for testing, against about 2 in 10 closer in. The same test off Jacksonville did not hold up. Samuel picked "Ponce to Fort Pierce only" on Dec 24. Only 8 of 9,750 offshore trips interviewed there caught one, so the score is capped low.

### 9:25 PM — Gulf Stream no longer goes missing off Jacksonville ([#142](https://github.com/samhawkins29/hotspot-fishing-map/pull/142))

- **What:** On days NOAA's satellite currents lose the Gulf Stream off north Florida, the layer is drawn from NOAA's ocean model instead, the same one the Currents layer uses. The tapped card says when that is so.
- **Why:** A back-check of every layer (Dec 25) found the Gulf Stream layer on but empty north of Cape Canaveral, while the Currents layer had 3.6 kt off Jacksonville. Where both had the stream that day, off southeast Florida, their west edges were within 5 nm.

### 9:20 PM — Easier screens on a moving boat: rules, rigs, man overboard, text size ([#132](https://github.com/samhawkins29/hotspot-fishing-map/pull/132))

- **What:** While GPS is on, a big red **Man overboard** button sits on the map (it was two taps away in Tools). When it runs, every other card leaves the screen and what to do comes first in large type. The time and place stay in sight after OK, a second tap asks before it changes anything, a reload brings it back, and a dragging anchor no longer covers it. **Fishing rules** opens with "Can I keep it?": pick a fish and see its rules for the water on screen, instead of a page-long paragraph; nothing was removed, the rest is under "See more". **Rigs** opens as a short list of groups instead of 98 rigs in a row. Switches in Tools and Settings say OFF as well as ON. "I agree" is in sight without scrolling on a phone, and it is asked once, then again only when the terms change (it was every day; Samuel's call, Dec 25). "Fishing aid only. Not for navigation." is now on the weather line you see each day and on the Weather and tides card. That line now also shows when no forecast is saved, and says so. You can enlarge any sheet with two fingers, and in Chrome on Android the app follows the phone's own text size. Every sheet closes with Escape and works with a screen reader. New `js/a11y.js`, `js/rules-sheet.js`, `css/screens.css`, `dev/ui-check.mjs`, [docs/UI-CHECK.md](docs/UI-CHECK.md). SW v115-screens-1.
- **Why:** Samuel (Dec 25, voice): check every screen against best practices, use psychology, and organize it so people "aren't confused, aren't overloaded". Each rule and its source is in docs/UI-CHECK.md.

### 9:15 PM — A calm map again: the chart first, and no more stretched pictures ([#137](https://github.com/samhawkins29/hotspot-fishing-map/pull/137))

- **What:** The app opens on the NOAA chart with only depth lines, reefs and wrecks, and your waypoints. Water temperature, breaks and the Gulf Stream are one tap away. **The chart never shows blown-up, blurry pieces:** while NOAA's server is slow you see plain land and water with the depth lines, and "Chart loading…". The blue tint over pieces still loading at startup is gone too (a stand-in picture that should have been see-through was half blue). **Layers** has four rows and the fish on top, the rest in two folded groups. **Map views** show only what matters for that fishing, one line each, with the reasons under See more. The reef view lost its muddy double shading. Fewer thin depth lines, roads and small dots when zoomed out. **Auto Night** starts off, so the chart no longer turns black at sunset unless you ask (Settings > Look). Nothing was removed, and closed areas and scores are unchanged. The update turns off the layers you had on, once; waypoints, saved views, fish and catches stay. SW v114-calm-1.
- **Why:** Samuel (Dec 24): "the views aren't as simple and nice as they were in previous days", the chart "looks weird", and "No stretched pictures". Compared with Dec 20, 22 and 23: NOAA's chart itself is the same, but stretched pieces, the black Night chart, thin depth lines and more layers per view had piled up. Rules to keep it calm: [docs/LAYERS.md](docs/LAYERS.md).

### 9:02 PM — One score per spot in bays, rivers and along beaches ([#140](https://github.com/samhawkins29/hotspot-fishing-map/pull/140))

- **What:** For 15 inshore fish (trout, redfish, sheepshead, snook, flounder and others), the map color, Top spots, Fish to target now and the day plan now use the same score as the spot's card. George Holt Reef in the St. Johns River now says 49 for sheepshead everywhere; the list used to say 91. Many river and bay spots that looked great from far out drop, and others come up. Pins sit on the best 200 yards or so, and say what is there ("Oyster bar, drop-off, ~5 ft"). A card never shows more than 100. Offshore scores are unchanged, but a pin no longer moves onto a reef or wreck that is closed to the fish or scores more than 3 points worse than the spot (some opened a card with no score, like wahoo on a wreck too shallow for them). New check: `node dev/one-score-check.mjs`. SW v113-onescore-1.
- **Why:** Found Dec 24 while simplifying the cards. That water was scored twice, and the list used the rougher score, which knows depth, temperature and reefs but not how far a spot is from the inlet or what habitat is mapped there. From Mayport the app picked a trout spot scored 89 that was 4 on its own card.

### 9:05 PM — Advice from tournament winners ([#139](https://github.com/samhawkins29/hotspot-fishing-map/pull/139))

- **What:** How tournament winners fish is in the app, credited to them, from ten shows and two magazine articles: wahoo off Jacksonville (Capt. Kris Nowicki, Frank Vining, Rob Rowe), kings (Clayton Kirby, Capt. Nathan Stuart), sailfish (Capts. Art Sapp, Ray Rosher, Brandon Simmons), and permit off Naples. 42 tips, 21 of which pass the trust grade. 12 new lines on the fish cards and in "when it's slow", put first where they apply, with the rest folded as before. In Plan my trip, "What the captains say" shows the win next to the name and puts winners first for the fish they won on. Only wins found in published results count, and they add 5 points to a tip's grade. Hot spot scores are unchanged. SW v112-winners-1.
- **Why:** Samuel (Dec 24): "We want high quality captain advice, you know? People who've won tournaments and stuff." Sources, which wins were checked, and where they disagree with the app: [docs/expert-tips-research/2026-12-24-podcast-winners.md](docs/expert-tips-research/2026-12-24-podcast-winners.md).

### 8:55 PM — Best months fixed for seven fish, after testing captains' advice on real catches ([#131](https://github.com/samhawkins29/hotspot-fishing-map/pull/131))

- **What:** 165 checks from 110 captain tips, each compared with government catch records from the water it is about. 40 hold, 21 don't, 104 can't be judged. Captains know their seasons about twice as well as chance, but the app already matches them on most. Where they beat the app: tripletail off Canaveral in winter, sea bass, triggerfish, blackfin, gag, bonito, snook and redfish months. Round 2 checked the 91 seminar tips of #130 (17 could be tested, 29 checks: 10 hold, 4 don't, 15 can't be judged) and adds Keys mangrove snapper in winter to that list.
- **Months changed (Samuel's pick):** tripletail off Canaveral (now best November to January in the ocean, good in March, slow May to September; lagoon unchanged), black sea bass off Jacksonville (November to March), triggerfish off Jacksonville (September and October), blackfin in the Keys (August to October), gag off southwest Florida (November to March), bonito off southeast Florida (June to August) and southwest snook (July and August a little lower). Redfish were already right. Set on one half of the years and tested on the other, the new months beat the old ones for all seven. On 1990-2004, five held up; triggerfish is thin, and tripletail did best in spring back then, so winter being best is a pattern since 2005 and March and April were raised. Keys mangrove snapper is not changed. Round 3 tested five tournament captains' tips from #139 (10 checks: 1 holds, 3 don't, 6 can't be judged) and changed nothing. Method, tables and limits: [tools/captain_tests_2026_12/README.md](tools/captain_tests_2026_12/README.md).
- **Why:** Samuel (Dec 24) asked whether captains' advice improves the numbers, using only the area each captain fishes. SW v111-captain-months-1.

### 8:49 PM — Plan: Go to on every stop, days that are more fishing than running ([#141](https://github.com/samhawkins29/hotspot-fishing-map/pull/141))

- **What:** Every stop in **My day** has **Go to**, and tapping its number on the map means that stop, not the water beside it. **Weather, tides, piers** and the map on opening follow the inlet you picked, with a button back to the middle of the map. The fish picked for you now fit one trip: an hour or more at each, and close enough together. A day that is still mostly running says so. **Best ramp** puts ramps near your inlet first and says when one is a drive. Stops are described from your own inlet, the weather line stays off an open spot card, and **Fish to target now** waits for the scores instead of giving up.
- **Why:** A back-check of the new Plan menu found them. From Mayport, the picked day was 148 miles for 2 hours 15 minutes of fishing over three fish, and tapping beside a stop's pin could be 3 miles off.

### 8:35 PM — Updates can't break the app offline, and an alarm for stuck data feeds ([#129](https://github.com/samhawkins29/hotspot-fishing-map/pull/129))

- **What:** An app update on weak signal can no longer leave you with an app that won't open. The tablet keeps the version it has until every file of the new one is saved. Opening the app no longer downloads all its code again (101 files each time in the test). A new alarm looks at every data feed twice a day and opens a GitHub issue while one is overdue. The checks now run by themselves on every pull request. If the daily fishing rules can't be saved, the run now fails so it gets noticed. An empty answer from the red tide service no longer erases the last samples. Data tools are pinned to exact versions. New `tools/stamp_sw.py`, `tools/check_feeds.py`, `dev/update-check.mjs`, `dev/backend-check.py`, `.github/workflows/checks.yml`, `.github/workflows/feed-alarm.yml`. SW v110-safeupdate-1.
- **Why:** Samuel (Dec 24) asked for the back end to be checked against best practices. In a test, losing 3 files during an update stopped the app opening offline. A feed that fails keeps its last good copy and the build stays green, so nothing would have said so.

### 8:18 PM — A simpler Plan menu ([#133](https://github.com/samhawkins29/hotspot-fishing-map/pull/133))

- **What:** Plan went from 12 rows to 7, with the rest under **More**. **Trip prep** is now **Plan my trip**, in 3 steps instead of 4: the fish are picked for you, each stop is one short card with **See more** (why, other spots, what to do when it's slow), and **Get ready** has the float plan, checklist, maps and one pack list, with each fish's gear folded. You say where you leave from once, and the whole app uses it. **Plan this trip** on a fish or ramp puts it in the plan. **Today** is now **Weather and tides**; instead of opening over the map every day, it shows one line with the call (Go, Think twice, Stay in), and a tap opens the rest. Tides, Best ramp, Fish to target now and Long trip show the main thing first. Small print is bigger, and the tide page no longer slides sideways on narrow phones. Changing the inlet no longer shows the old day for a moment. Nothing was removed, and warnings are never folded. New `dev/plan-check.mjs`. SW v109-plan-1.
- **Why:** Samuel (Dec 24): "it's clunky. It feels slow. It's hard to use", and "concentrate our information a little bit more".

### 8:10 PM — How captains catch them, area by area: 22 seminars, Jacksonville to the Keys ([#130](https://github.com/samhawkins29/hotspot-fishing-map/pull/130))

- **What:** What captains teach in 22 recorded seminars and talks is in the app, credited to them: 15 more from Capt. Mike Genoun, plus Jacksonville surf, bull reds and flounder, summer kings and wahoo, Capt. Jim Ross on the mullet run, and two Tampa Bay kingfish champions. 91 tips, each stored with its area; 38 pass the trust grade and can show in Trip prep. 36 new lines on the fish cards and 12 on what to do when it's slow, shown only where they apply. Two older tips about winter tripletail off Canaveral were rechecked, and the season one is now marked as disagreeing with the app. No scoring changed.
- **Why:** Samuel (Dec 24): get the rest of Capt. Mike's seminars and Jacksonville captains' seminars into the app, so it shapes how people are told to catch each fish in each area. The full seminar list, and where captains disagree with the app: [docs/expert-tips-research/2026-12-25-seminars.md](docs/expert-tips-research/2026-12-25-seminars.md).

### 8:08 PM — Pick a fish and go: less to read, bigger map ([#134](https://github.com/samhawkins29/hotspot-fishing-map/pull/134))

- **What:** The card for a spot now leads with the fish: score, why here, what to look for, how, and the rig and bait, with a button to the rig drawing. Everything else is still there under **See more**. Closures, warnings and today's rules stay in view. Go to, Save spot, Log catch and Share stay at the bottom of the card. **Top spots** gives name, run and score on each line. **Search** opens with the fish in season near you. Phones open on Mayport instead of half of Florida. The first run has two tips instead of three. Cards and text fit from a small phone with large text to a big screen. Advice written for your area and month comes first. Hot spot scores are unchanged. SW v108-simple-1.
- **Why:** Samuel (Dec 24): the app got clunky and too detailed, and "we need to make sure we're not losing our simplicity". On a phone, the fish advice started below the bottom of the card.

### 7:06 PM — Fishing piers, all of them ([#127](https://github.com/samhawkins29/hotspot-fishing-map/pull/127))

- **What:** new **Plan > Fishing piers**, for a day without the boat: all 640 public piers, jetties and fishing bridges on the state's list, nearest first, or search by pier, town or county. A pier card says if it is **really open** (the big ones were checked on Dec 24 and link the page; the rest say Not checked), what it costs, hours, if you need your own license, tides, and directions. **What anglers catch there this month** comes from 52,422 anglers NOAA interviewed on Florida piers, jetties and bridges: tap a fish for how to catch it, its rigs and its rules. Below that: how to fish a pier, what to bring, the shark permit, and how to free a hooked pelican. Piers are also a map layer (Layers > Fishing piers, off at first) and in Search. Works offline. New `js/piers.js`, `css/piers.css`, `data/piers.json`, `tools/piers/`, `dev/piers-check.mjs`, [docs/PIERS.md](docs/PIERS.md). SW v107-piers-1.
- **Why:** Samuel sent a pier fishing video and asked for a pier section with all Florida piers. The state's list calls every pier open, even ones hurricanes destroyed, so the app checks for itself and says when it hasn't.

### 7:04 PM — More Florida captain videos: amberjack, sheepshead, mangrove snapper, tripletail, tarpon and more ([#128](https://github.com/samhawkins29/hotspot-fishing-map/pull/128))

- **What:** What Florida captains and hosts teach in 18 more videos is in the app, credited to them (Capts. Jimbo Thomas, Rick and Ridge Murphy, Roger Bump, Dave Sipler and Mike Genoun, and Dave Ferrell). 76 tips, 27 of which pass the trust grade and can show in Trip prep. 22 new lines on the fish cards and 6 on what to do when it's slow: 20 fish have their own now, up from 14, with amberjack, sheepshead, mangrove snapper, tripletail, tarpon and seatrout new. Hot spot scores are unchanged.
- **Why:** Samuel (Dec 24): "Look for more of these to add" and "The info is what we want". Videos, leads and what was skipped: [docs/expert-tips-research/2026-12-24-youtube-more-captains.md](docs/expert-tips-research/2026-12-24-youtube-more-captains.md).

### 5:29 PM — Nine Capt. Mike Genoun seminars: tips, five rigs and new lines on the fish cards ([#126](https://github.com/samhawkins29/hotspot-fishing-map/pull/126))

- **What:** What Capt. Mike Genoun teaches in nine filmed seminars (wahoo, mahi, mutton, snook, grouper, queen snapper and snowy, deep live baiting, slow-pitch jigging) is in the app, credited to him. 80 tips, 46 of which pass the trust grade and can show in Trip prep. Five new rigs with drawings: big deep-diving plug for wahoo, long-leader mutton rig with a lead you unclip, slow-pitch jig in three sizes, grouper drift rig with a weak link, two-hook rig for snowies. 29 new lines on the fish cards and 8 on what to do when it's slow (14 fish have their own now, up from 11). Hot spot scores are unchanged, and size and bag limits he mentions were left out.
- **Why:** Samuel (Dec 24) sent the videos: "read the transcript, add to the database", and "the info is what we want". Where he disagrees with the app's data, the line is not on a card; those are listed in [docs/expert-tips-research/2026-12-24-youtube.md](docs/expert-tips-research/2026-12-24-youtube.md).

### 4:45 PM — Long trip page: how far short your boat is, in the same miles as the range you need ([#124](https://github.com/samhawkins29/hotspot-fishing-map/pull/124))

- **What:** On **Long trip**, when your boat can't make it, the shortfall now matches the figure above it. For the Dry Tortugas with a 200 nm boat, the page said to have 285 nm and then "57 nm short"; it now says "200 nm range is 85 nm short of that". Whether a trip fits was right before and hasn't changed. `dev/longtrip-check.mjs` checks it. SW v106-longtrip-2.
- **Why:** The 57 left out the third kept in reserve, so someone could have carried too little extra range. Found while checking the live page after the day planner's boat range was connected.

### 4:34 PM — Chart numbers keep a readable size when you zoom ([#125](https://github.com/samhawkins29/hotspot-fishing-map/pull/125))

- **What:** when a piece of the NOAA chart is slow to come, the app now keeps asking until it has the right one, instead of leaving a stretched piece from a wider zoom on screen. Phones and tablets get a chart with twice the pixels, so depths and names are sharp. Empty or broken pieces from NOAA's server are no longer saved, and Download this area waits longer for a slow server. Areas you already downloaded still work; new downloads take roughly 2.4 times the space. New check: `node dev/chart-text-check.mjs`. SW v105-charttext-1.
- **Why:** Samuel's phone showed huge, blurry, overlapping depths off Jacksonville (Dec 24). NOAA's server was taking 10 to 60 seconds a piece, the app gave up after 5 and never asked again. Details: [docs/OFFLINE.md](docs/OFFLINE.md), "Chart pictures".

### 3:17 PM — Simpler layers and updated map views ([#115](https://github.com/samhawkins29/hotspot-fishing-map/pull/115))

- **What:** **Layers** is in four groups: Color the map, Edges and currents, Depth, reefs and waypoints, Fish hot spots. **Color the map** holds water temperature, water color, bottom temperature and bottom depth, and shows **one at a time**: turn one on and the other goes off, turn it off and the one you had comes back. The one that is on shows its color key. Fish havens and the 1963 grounds wait behind More. Satellite dates and colors start folded. **Nothing covers what matters:** depth lines and weed now draw over the hot spot colors, and your boat is always on top. **Map views** say in plain words what each shows and why. Wahoo adds weed. Mahi shows water color, or water temp when clouds hide it, and says so. Kingfish adds hard bottom and drops water color. Bottom fishing drops the permit zones and adds shaded relief. On a phone, a view opens with the cards folded so you see the map. Tapping the map reads the water temp whichever picture is showing. Saved views still work; one saved with two color pictures now shows one. New `js/stack.js`, `docs/LAYERS.md`, `dev/layers-check.mjs`. SW v104-layers-1.
- **Why:** Samuel (voice, Dec 24): get the layering right so things can be toggled, update the views for the new charts, and "make it simple for everybody". With several color layers on, the map was unreadable, and the mahi view had water color hidden under water temp.

### 3:13 PM — Plan your fishing day hour by hour ([#119](https://github.com/samhawkins29/hotspot-fishing-map/pull/119))

- **What:** **Plan > Trip prep** is now four steps: Fish, Spots, My day, Gear. Pick your fish or tap **Pick good fish for me**, get a spot for each one with the reason it was picked, then a timetable: which fish which hours, how, which rig, and the order that works back toward the dock. Move stops, change times, use your own spots or the trolling line. Each stop says what to do **if it's slow**, and the same advice is now on the fish cards. The day shows the marine forecast and Go / Stay in call for that date, tides, sunrise and sunset, and can be saved, cleared or moved to another day. The **float plan** fills in from it, spots and times included, and you see the message before you send it. New optional **range check**: type your full-tank range and it says if the day fits with a third kept in reserve, and what to drop if not; Fish to target now stays inside that range too, and the Long trip page uses the same range. New `js/dayplan.js`, `js/dayplan-engine.js`, `js/boat.js`, `js/close-calls.js`, `data/slow-bite.json`, `tools/build_slow_bite.py`, `dev/dayplan-check.mjs`, docs/DAY-PLAN.md. SW v103-dayplan-1.
- **Why:** Samuel wanted people to have a better chance to catch fish that day with a timetable that works back to where they launched, sent along with the float plan, and a safety check on range. Fish with no good source for best hours or when to move say so.

### 3:10 PM — Left bar tidied up: a Plan button, and Tools only for on the water ([#122](https://github.com/samhawkins29/hotspot-fishing-map/pull/122))

- **What:** A new **Plan** button holds everything for before you go: Trip prep on top, then Today, Fish to target now, Tides and solunar, Best ramp, Boat checklist, Float plan, Download this area, Long trip, Rigs and Guides. **Tools** is now only what you use on the water, with **Man overboard** first and always in sight. **Me** holds what you saved: My spots, My catches, My map views and loading a GPX file. Every menu has its name and an X. Plan, Tools and Me fit the tablet without scrolling. Temperature breaks is only in Layers now, and Save route as GPX is the GPX button on the route card; pins you made of either keep working. Search says which menu a tool is in. Maps > Today is now called Today's satellite, so it isn't mixed up with the Today forecast. Also fixed: the bottom of Settings ran off a sideways tablet, the Measure box sat on top of other cards, the map scale hid behind the bar, and old emoji were left in the menus. SW v102-menus-1.
- **Why:** Samuel asked for a full check of the menus after everything that was added, and a second tools button if it needed one. It did: Tools had grown to 21 rows, two screens long, with Man overboard below the fold. Rules for where things go: [docs/MENUS.md](docs/MENUS.md).

### 3:10 PM — Today's water temp and water color are saved before the relief pictures ([#123](https://github.com/samhawkins29/hotspot-fishing-map/pull/123))

- **What:** when the app opens with signal, the newest satellite files are now saved for offline first, and the 926 shaded relief pictures wait for them. If newer satellite data turns up while the rest is downloading, the rest waits for that too. New check in `node dev/freshness-check.mjs`. SW v101-satfirst-1.
- **Why:** since shaded relief went in ([#120](https://github.com/samhawkins29/hotspot-fishing-map/pull/120)) those pictures were ahead in line. In a test with a slow connection, water color was not saved until 42 seconds after opening; now it takes 5. Someone who opened the app briefly at the dock could have lost signal before it was saved.

### 12:45 PM — Rigs section, and cards that no longer pile up ([#116](https://github.com/samhawkins29/hotspot-fishing-map/pull/116))

- **What:** new **Tools > Rigs**: pick a fish and see every rig for it (93 in all), what to tie, the sizes, and every knot step by step, without planning a trip first. They stay in Trip prep too, and a size picked in one shows in the other. **Today** and **Anchor alarm** no longer open on top of another card, and Today no longer pops up over something you already opened. While **Go To** or man overboard is running, panels open below its bar, so their X stays in reach. The **buoy** line on the tap card now compares the satellite map with the buoy at the buoy itself, not at the spot you tapped up to 30 miles away, so it stops warning about a 10 °F difference that is real water. Out-of-date docs fixed. New `js/rigs.js`, `node dev/cards-rigs-check.mjs`. SW v100-rigs-1.
- **Why:** Samuel (Dec 24, voice) asked to check that everything asked for is in the app and that nothing conflicts. The Rigs section was asked for on Dec 20 ("have a whole separate section for rigs so people can actually just pull up the app and go to rigs") and had been folded into Trip prep and Guides instead.

### 12:25 PM — Long trip page: Dry Tortugas and Bahamas ([#117](https://github.com/samhawkins29/hotspot-fishing-map/pull/117))

- **What:** new **Tools > Long trip** for the Dry Tortugas and the Bahamas (Bimini, West End). Pick where you're going and which inlet you leave from, and it says how much full-tank range to plan on: there and back, plus coming home slowly the whole way at about twice the fuel, plus the current, plus a third of the tank in reserve. Miami to Bimini comes to 218 nm, Key West to the Tortugas 285 nm. Under it: weather, what to have on board, what to do if something breaks, park permits and no-fishing zones, Bahamas entry and fishing permits, and what the app can't tell you. NOAA's warning that small craft should not try the Tortugas from Key West shows at the top. Facts link their source with a grade and the date we read it. No Bahamas fishing spots. The same card is ready for the day plan when a day runs 70 nm out or more. Works offline. New `js/longtrip.js`, `js/longtrip-engine.js`, `data/long-trip.json`, `tools/grade_long_trip.py`, `node dev/longtrip-check.mjs`, [docs/LONG-TRIPS.md](docs/LONG-TRIPS.md). SW v99-longtrip-1.
- **Why:** Samuel asked (voice, Dec 24) for long trips to be planned with a large, conservative amount of fuel and the extra precautions they need.

### 12:20 PM — Seasons corrected from real catches ([#113](https://github.com/samhawkins29/hotspot-fishing-map/pull/113))

The months a fish shows as hot, slow or not around now follow what anglers told NOAA's dockside crews, 2015-2025, for 38 fish in 89 fish and areas (317 months). First the 18 that were clearly off, then the smaller misses the survey can back up. Examples: **mahi off southeast Florida** stay hot through October (caught on 36% of offshore trips; the app had marked it slow and hid November), **kingfish off Jacksonville** drop to slow in October and November, **cero in the Keys** are slow June to September, **hogfish in the southwest** are hot November to February, and **cobia** no longer lean to southeast Florida in winter. Spanish mackerel in the Keys April to September, and crevalle jack off Jacksonville in November, no longer show as around. Fish with closed seasons, billfish and swordfish were left alone. How it is worked out, how it did on later years, and its limits: [docs/FISH-GUIDE.md](docs/FISH-GUIDE.md). SW v98-angler-seasons-1. *Why: Samuel asked to fix the 18 that were clearly off and then find and fix the ones that were somewhat off.*

### 12:20 PM — Best months and sizes from NOAA's angler survey ([#113](https://github.com/samhawkins29/hotspot-fishing-map/pull/113))

Fish cards gain 120 lines from about 202,000 trips interviewed at Florida docks, 2015-2025. They say which months anglers really caught a fish in your area (for example, kingfish off Jacksonville on 17% of boat trips past 3 miles in May to July, 3% the rest of the year) and where the bigger ones were kept. Fish with closed seasons get no months. The app's own seasons were checked against it and then corrected (entry above). *Why: Samuel wants where every fish is by month and area, with a source, and the database checked against real catches.*

### 12:20 PM — My spots and typed coordinates ([#114](https://github.com/samhawkins29/hotspot-fishing-map/pull/114))

- **What:** tap anywhere on the map and choose **Save spot** to keep a place with a name, a marker and a note. **Tools > My spots** lists them (nearest first with GPS on), with edit, delete, "Use where I am now", and a GPX file of all of them for the plotter or as a backup. **Type in coordinates** there or straight into Search, in degrees and minutes, decimals, or degrees, minutes and seconds; the form shows the depth there and warns if the numbers land outside Florida waters. Waypoints loaded from a GPX file are in the same list and can now be edited or deleted one by one. Works offline; nothing leaves the device. New `js/spots.js`, `node dev/spots-check.mjs`. SW v97-spots-2.
- **Why:** a feature-by-feature check of about 20 paid fishing and chart products found this was the most basic thing they have that we didn't, and Samuel picked it to build first (Dec 24).

### 12:09 PM — Shaded relief of the bottom ([#120](https://github.com/samhawkins29/hotspot-fishing-map/pull/120))

- **What:** new layer **Shaded relief (ledges and humps)** in Layers, off to start with. Light and shadow show ledges, humps, holes and patch reefs in squares about 28 to 55 ft wide, up to 20 times finer than Bottom depth. It has no color of its own, so it lies over the chart, Bottom depth or water temperature. Only places with a sonar or laser survey since 2000 (plus ship sonar passes in deeper water) are shaded; the rest stays blank and the layer says blank is not flat bottom. Tap the map for the survey year. Works offline for the whole state at 55 ft squares; the closest-in level is saved as you look or with Download this area. Display only: hot spots don't change. New `js/relief.js`, `data/relief/` (40 MB), `tools/fetch_relief.py`, `tools/build_relief.py`, `dev/relief-check.mjs`, [docs/RELIEF.md](docs/RELIEF.md). SW v96-relief-1.
- **Why:** Samuel asked (voice, Dec 24) for open data relief like the premium charts from Garmin and others have.

### 12:10 PM — More fish, less time: picks start from your inlet and say why ([#118](https://github.com/samhawkins29/hotspot-fishing-map/pull/118))

- **What:** **Best ramp for a fish now starts from your inlet.** It used to search all of Florida unless told otherwise, so in December it sent 40 of 75 fish to southeast Florida. If the fish is slow near your inlet it says so and lists what is good there now. "All of Florida" is still one tap. **Top spots**, **Fish to target now** and **Best ramp** treat spots within 3 points of each other as equal and send you to the closer one, and **every pick says why it is ahead of the next one**. **Fish to target now** also shows how often boats after that fish caught one, from NOAA's dockside interviews (2015 to 2025), and uses it to settle close calls. Settings opens with the app's aim: "More fish, less time." (draft wording). Hot spot scores, seasons and the heat map are unchanged. SW v95-close-calls-1.
- **Why:** Samuel (Dec 24) wants the app to save people time, catch more fish and say why, and noticed that a cobia search pointed at southeast Florida. On trap catches the score had not seen, the new rule caught the fish 34.8% of the time with a 32 nm run, against 31.0% with the old per-mile charge and 35.3% at 36.5 nm for always taking the highest score. On short lists it gives up more (36.7% against 41.2%). Limits: the margin was chosen on those same traps, off northeast and east-central Florida only; trolling fish are not tested. Details: docs/SCORING.md, "Close calls".

### 9:22 AM — Layers no longer wait for the NOAA chart ([#111](https://github.com/samhawkins29/hotspot-fishing-map/pull/111))

- **What:** Hot spots, water temperature, the trolling route, man overboard marks and every other layer now start right away, even when NOAA's chart server is slow or down. The chart fills in when it arrives. Before, a first visit with a hung chart server never got hot spots, and switching a layer did nothing while chart pictures were still loading. New `js/map-ready.js`, `node dev/chart-wait-check.mjs`. Also removed leftover merge markers from CLAUDE.md. SW v93-chartwait-1.
- **Why:** On the morning of Dec 24 NOAA's chart server took 20 to 40 seconds a picture or never answered, and the app sat empty waiting for it.

### 9:17 AM — Satellite updates on time, day and night ([#112](https://github.com/samhawkins29/hotspot-fishing-map/pull/112))

- **What:** A "data clock" on GitHub checks about every 20 minutes for a new NOAA hour and updates the site when there is one. It needs one setting from Samuel (a wait timer, see docs/DATA-SOURCES.md); until then updates come as before. New `.github/workflows/data-clock.yml`, `tools/data_clock.py`, `dev/data-clock-check.py`.
- **Why:** Samuel (Dec 22): "Why is the data so old we need to update more often". Asking GitHub 4 times an hour didn't help: it still skipped most runs, with gaps of 6 to 8 hours on Dec 23 and 24. Runs started by another run aren't skipped, so this needs no outside timer, account or key.

### 9:15 AM — Sailfish and marlin library ([#108](https://github.com/samhawkins29/hotspot-fishing-map/pull/108))

- **What:** **two new guides** in Tools > Guides, **Sailfish** and **Blue and white marlin**: where and when in each area, why they are there, what to look for, how to catch them, bigger ones, letting them go, and how sure we are. Trip prep links to them. **Fish cards** for all three now have every section filled, with graded sources. **Hot spots:** sailfish now show in summer off east-central and southeast Florida, through December off the northeast, and in the Panhandle into October, with best depth out to 600 ft (was 400). Blue marlin show all year off east-central Florida. White marlin show there from February on. All three now show far off southwest Florida in season. **Black marlin:** no record found off Florida, so it was not added. **Gulf Stream:** strong current did not help on any of the three, so there is still no bonus for it.
- **Why:** Samuel asked for the same full library as swordfish, with nothing filled in without a source. Tested on 1,173 longline sets off Florida that NOAA observers watched (rank of sets with fish, 0.5 is a coin flip: sailfish 0.58 to 0.61, blue 0.56 to 0.59, white 0.51 to 0.58). Those sets also helped pick the new values, so that is a fit, not a forecast. Method and limits: `tools/billfish_2026_12/README.md`. SW v92-billfish-1.

### 9:00 AM — Swordfish library and new swordfish hot spots ([#107](https://github.com/samhawkins29/hotspot-fishing-map/pull/107))

- **What:** **Tools > Guides > Swordfish** is a full guide: where and when by area with Jacksonville first, why they are there, what they eat, what to look for, day and night fishing step by step, bigger fish, which studies from other oceans fit Florida, and how sure we are of each part. The swordfish card links to it. **Hot spots:** depths and months now come from about 35,000 NOAA longline sets (1992-2005). The deep Gulf no longer lights up; the band there is 1,000-1,800 ft. Off Jacksonville the band starts about 70 nm out from Mayport and August to December is best. Southwest Florida swordfish now show. Temperature breaks count less and water color no longer counts, because the catches or sources don't support them. Tested on years it never saw: match with the catches went from -0.08 to 0.45 (0 is guessing), most of it in the Gulf. At picking one patch of good water over another it is still little better than guessing, so the guide says so. **Fish to target now** ranks swordfish lower, because it is a long, special trip. Eight captain tips added, all graded. Method and limits: docs/SWORDFISH.md. SW v91-swordfish-1.
- **Why:** Samuel asked for a complete, back-checked swordfish library with a source for everything, and the old layer turned out to do no better than guessing.

### 8:52 AM — How to catch it, best time and bigger ones for many more fish ([#110](https://github.com/samhawkins29/hotspot-fishing-map/pull/110))

- Fish cards gain about 300 sourced lines. **Triggerfish, snapper and grouper** now say why they are there, the best time of day and where the bigger ones are, from NOAA diver counts in the Keys and southeast Florida (2014-2024), NOAA observers on Gulf commercial boats, and tagging studies. **Kingfish, cobia, wahoo, mahi, tuna, redfish, trout, snook, tarpon, flounder, sheepshead, drum** and others get how to catch them (graded captain, club and forum tips), what they eat and why they are where they are (FWC and Florida Museum). Nearly every fish now has a release line. Lines from diver counts now say how big a fish had to be to count. *Why: Samuel wants the how, what and why for every fish, and nothing without a source. What is still blank stays blank.*

### 8:46 AM — Fish files that match ([#103](https://github.com/samhawkins29/hotspot-fishing-map/pull/103))

- **What:** All 105 fish files now have the same 17 sections in the same order, under why it's there, what it's looking for, what to look for and how to catch it. They are built from the data files, and every line shows its source and grade. Where no source is graded C or better, the file says **Gap**. New [docs/species/GAPS.md](docs/species/GAPS.md) shows what is missing for every fish on one page. A new check (`tools/check_fish_files.py`) fails if files stop matching each other or the data. Old copies of scoring values were taken out of 46 files. Nothing in the app changes.
- **Why:** Samuel (Dec 23, voice) wanted a matching file for each fish, "so we're not missing data that we have for one species and not for another", and wanted that checked.

### 8:43 AM — Forecasts issued just after midnight get the right time ([#109](https://github.com/samhawkins29/hotspot-fishing-map/pull/109))

- **What:** Tools > Today no longer keeps last night's forecast in the list, or counts it in Go / Think twice / Stay in, for a day too long when NWS issues a forecast just after midnight. The forecast's age is right too. Keys lines also show the seas when NWS writes "Seas subsiding to 6 to 9 feet". SW v89-seaswords-1.
- **Why:** NWS sent Jacksonville's 12:20 am forecast on Dec 24 stamped 12:20 pm, so "Rest Of Tonight" would have stayed up until Friday morning. Found while checking the live forecast.

### 8:26 AM — Sharper depths and a Bottom depth layer ([#101](https://github.com/samhawkins29/hotspot-fishing-map/pull/101))

**What:** Tapped depths, contour lines and the depth part of the hot spot score now come from NOAA's sonar surveys (BlueTopo), about
five times finer than before out to 1,200 ft. Against depths survey divers wrote down in the Keys, a tapped depth is now typically 3 ft
off (was 8). **Bottom depth (bathymetry)** in Layers replaces Rainbow depth shading: same colors, but you can see ledges, holes and
channels, and it works offline. Zoomed in, thin 30, 60, 150, 300 and 400 ft lines appear. Each layer's note says what it is, how anglers
use it and why charts have it. Reefs and wrecks nobody measured get better estimated depths.

**Hot spots:** reefs where survey crews really caught the fish, but the app scored 0 because it had the wrong depth, are about half as
common. How well spots are ranked barely changed (small moves both ways, inside the noise). Two Keys test limits were
lowered because the scores slipped by about the size of the noise: gray triggerfish (0.52 to 0.48, limit now 0.45) and lane snapper
(0.58 to 0.56, limit now 0.54). The trolling route tries finer turns off Jupiter, where the sharper ledge left it stuck too deep.

**Why:** Samuel asked what map data was still missing (voice, Dec 23), said yes to finer depths, and asked for bathymetry as its own layer
with a plain explanation. Method, test numbers and limits: [docs/DEPTHS.md](docs/DEPTHS.md). SW v88-depth-1.

### 8:15 AM — Refresh buttons that recalculate ([#102](https://github.com/samhawkins29/hotspot-fishing-map/pull/102))

- **What:** A small round-arrow button on the **trolling route** card, the **Top spots** card, the water temp label at the top of the map and the **Maps** menu. Tap it and the app checks for newer satellite data, scores the hot spots again and redraws the trolling line. On the route and Top spots cards it also does it for the part of the map you are looking at. Each card now says when it was last worked out and how old its water temps are ("Updated 5:20 PM · temps 2 h old"), and tells you when there is nothing newer yet or no signal. The opened water temp label and the Maps menu show **Last refreshed** next to the picture times. The label's button used to show only when the picture was 3 h old; it is always there now. On a phone, opening the water temp box now folds Top spots, which used to cover it. SW v87-refresh-1.
- **Why:** Samuel (voice, Dec 23): the trolling spots weren't updating enough. The line stays where it was planned when you move the map, and nothing on the card said how fresh it was.

### 7:59 AM — Rig drawings for swordfish, sailfish, marlin, sea bass and more ([#106](https://github.com/samhawkins29/hotspot-fishing-map/pull/106))

- Rig drawings for swordfish, sailfish, marlin, black sea bass and more: **20 rigs new or rebuilt**, each one tappable, with the sizes the source gives and nothing guessed. **Swordfish:** four daytime setups (standard, electric reel, hand crank with a breakaway weight, circle hook) and a night rig. **Sailfish and marlin:** circle hook ballyhoo (sailfish, white marlin, heavy), pitch baits on spinning and heavy rods, kite baits, a dredge, marlin lures and live bait for blue marlin. **Black sea bass:** a two-hook dropper and a jig with a scented strip. **Others:** cubera on lobster, spadefish on jellyfish, permit and bonefish with crabs and small jigs, barracuda tube lure, yellowfin live bait, African pompano, goliath on spinning gear and crevalle jack. All have an Everyday and Premium version where a sourced upgrade exists. The old general big-game trolling rig is replaced by the marlin lure rig. **Every source behind Trip prep rigs is graded** A to F and the letter shows beside its link; each rig now lists its own sources. A rig with only weak sources says "thin source" and moves below better sourced ones (today: the dredge and the barracuda tube lure). **Fixes from reading the older sources again:** the leader on the metal jig, bucktail, topwater plug and gold spoon did not match the pages they cited, so three were corrected and the topwater one was removed. Drawings now show a bait hooked near the tail hanging head down, and a hook that rides ahead of the bait drawn clear of it. No sourced rig was found for 27 fish (bluefin, bigeye, mako, lionfish and small bait fish among them), so they have no new drawing. Black marlin has no solid Florida record, so it was not added. New: `tools/rig_sets_2026_12/`. SW v86-rigs-1. Why: Samuel (voice, Dec 23) asked for the rig diagrams to be set up for all those fish, with nothing filled in without a cited source and every source rated.

### 7:55 AM — What to look for on every fish card, black sea bass in full, every source graded ([#104](https://github.com/samhawkins29/hotspot-fishing-map/pull/104))

- What to look for, for all 105 fish, and every source graded. **Fish cards** now say where the fish is this month in your area ("June here") and what to look for. The water temperature, what it wants and the sources open under "Season, food and how to fish". Every one of the 558 lines has a source, graded A to C. Where nobody has published an answer, the card says so instead of guessing. **Source grades count in the score:** each source is graded A to F by what kind it is, whether we read it and where the work was done, and a setting with no good source now counts half as much. Tested on survey catches, reef fish ranks moved up very slightly (by 0.001 to 0.002) and no fish got clearly worse, so this makes the score fairer, not much more accurate. **New catch records:** 34,498 NOAA longline sets far off Florida and Georgia and in the eastern Gulf, 1992-2005 (mahi, wahoo, tunas, swordfish) and 12,843 FWC net hauls in the Indian River Lagoon, month by month. They agree with our mahi, snook and permit seasons. They disagree on summer wahoo and fall bigeye tuna, which are listed in docs/FISH-GUIDE.md and not changed. **Studies from elsewhere** now have to be shown to apply here before they count: the study's water temperature, depth, bottom and currents are set next to ours, and how much matches sets how much it counts. First pass covers 7 studies. It also caught two mistakes: silk snapper depth rested on a study that gives none, and cubera snapper stomachs held only fish, not crabs. **Food web:** Gulf trawl counts for July to October bait, and Gulf wahoo stomachs. New: `js/fishguide.js`, `data/fish-guide.json`, `data/source-reviews.json`, `data/value-sources.json`, `data/source-match.json`, `data/florida-waters.json`, `data/source-grades.json`, `tools/florida_waters.py`, `tools/grade_sources.py`, `tools/build_fish_guide.py`, `tools/catch_records_2026_12/`, `dev/fish-guide-check.mjs`, docs/FISH-GUIDE.md, docs/SOURCE-RATINGS.md. Terms credits updated. SW v85-fish-guide-1. Why: Samuel (Dec 23) asked, for every fish, where it is by month and region, the temperature and bait behind it, what it wants and what to look for; to never fill in anything without a cited source; for every source to be rated and the rating to count in the algorithm; and to use research from anywhere in the world as long as it applies in our area.
- Black sea bass, the full card: why they're there, how to catch them, best time, bigger ones, letting them go, and which stretches of coast survey traps did best on. Main finding: off NE Florida you catch the most in 60-80 ft (81% of survey traps, 0.4 lb average) and bigger ones deeper (0.7 lb average in 100-120 ft). Bite is better in cold bottom water. The same parts were started for 30 or so snappers, groupers, triggerfish, amberjack, hogfish and tilefish, from the same traps and from captain and crew tips graded C or better. New: `tools/trap_sizes_2026_12/` (size by depth from 2,800 survey trap sets). Scores unchanged. Why: Samuel (Dec 23) asked for black sea bass to get the full treatment.

### 7:54 AM — Keys, Florida Bay and Biscayne Bay forecasts read in full ([#105](https://github.com/samhawkins29/hotspot-fishing-map/pull/105))

- **What:** Tools > Today now reads forecast wording it was missing. Keys zones show the wind when NWS leaves out the word "winds" (Thursday night's northwest 30 kt with gusts to 35 was missing from the short line). Biscayne Bay and Florida Bay show the water ("moderate chop", "rough"), and when it gets worse during a period the worst part counts toward the call. A combined period such as "Friday Night and Saturday" now drops off Saturday evening, not Sunday morning. SW v84-baywords-1.
- **Why:** Checking the longer forecast on the live site (Dec 23) found 23 of 552 forecast periods where wind or seas could not be read, all in these waters. The full NWS text was always right.

## 2026-12-23

### 5:20 PM — Bottom temperature ([#100](https://github.com/samhawkins29/hotspot-fishing-map/pull/100))

- **What:** Tap the water in 40 to 600 ft and the card now shows **Bottom temp** under the surface temperature. There is also a new layer, **Layers > Bottom temperature**, off until you turn it on; it hides the surface temperature and water color while it is on, and puts them back after. The reef card says what bottom temperature did to survey catches of the fish listed. It is an estimate from NOAA's RTOFS ocean model, updated daily, and works offline. Checked against 142 thermometer drops from ships off northeast Florida in 40 to 200 ft, 2024 to 2026: off by 1.5 °F on average, but about 3 °F too warm when the bottom is cold, and the card says so there. Few checks exist deeper or elsewhere in Florida. It does not change hot spot scores: even the temperatures survey crews measured didn't help pick better reefs. New: `docs/BOTTOM-TEMP.md`, `js/bottomtemp.js`, `tools/fetch_bottom_temp.py`, `tools/bottom_temp_2026_12/`, `dev/bottomtemp-check.mjs`. Terms credits updated. SW v83-bottomtemp-1.
- **Why:** Samuel (Dec 23, voice) asked what temperatures the reefs are in and what map data was still missing. The app only had surface temperature, and reef fish live on the bottom.

### 5:20 PM — Helpful notes you can turn off, and every layer explained ([#98](https://github.com/samhawkins29/hotspot-fishing-map/pull/98))
- **What:** **Settings > Helpful notes** hides the short explanations around the app (Layers, Maps, Tools, Views, Trip prep, Best ramp, Fish to target now, Guides and more) and leaves a small **!** in each place; tap it to read that note, tap again to fold it. On by default, and the choice is remembered on the device. **Always shown either way:** "Not for navigation", closed areas and seasons, the FWC and NOAA rules reminders, warnings, and how old the data is. **Layers explained:** every map layer now has a short line saying what it is for, and behind ⋯ (or the !) what it shows, how anglers use it, and why it is, or isn't, on marine charts. Every claim in the layer notes has a cited, rated source in `docs/HELP-NOTES.md`; unsourced lines were dropped. New `js/notes.js`, `node dev/help-notes-check.mjs`. SW v82-notes-1.
- **Why:** Samuel (voice, Dec 23) asked for each layer to explain what it is used for and why it is usually on marine charts, and for a setting to turn the helpful notes off but keep a little exclamation point to tap.

### 5:15 PM — Marine forecast for more days ([#97](https://github.com/samhawkins29/hotspot-fishing-map/pull/97))

- **What:** Tools > Today now shows every day the National Weather Service writes for that water (about 5 days, with dates), not just the next three periods. The full text is still word for word. Under it, **More days (computer model)** opens NOAA's own wave model for the days after that, out to about 16 days: wind, seas and wave period, 6 am to 6 pm. It is kept apart with a warning, because no forecaster checks it and it often reads lower than NWS, and it never counts toward Go / Think twice / Stay in. Bays and Hawk Channel get wind only. A forecast saved at the dock now drops the days that are over, so two days later it no longer calls an old day "Today". All of it works offline. Also reads "Waves 1 foot or less", the way NWS Tallahassee writes it. SW v81-longforecast-1.
- **Why:** Samuel (voice, Dec 23) asked for as many days of marine forecast as we can get for our areas, straight from NOAA.

### 5:15 PM — Currents and Sea surface height layers ([#99](https://github.com/samhawkins29/hotspot-fishing-map/pull/99))

- **What:** Two new layers in **Layers > Water**, each with its own switch and off until you turn it on. **Currents** draws arrows for which way the water moves (longer = faster, knots when zoomed in). **Sea surface height** draws lines in inches above or below level and marks each HIGH and LOW, which show eddies and strong current even under clouds. Both come from NOAA's own ocean model (Global RTOFS) for today and the next two days, with day buttons under the layer, and all three days are saved for offline. Tap the map for the numbers. The ⋯ button explains what each is for and why it is or isn't on marine charts, from named sources. While Currents is on, the Gulf Stream layer hides its own arrows so there is only one set. Display only: hot spots don't change. Checked on four days against shore radar: typically 0.2 to 0.5 kt off near Cape Canaveral, 0.6 to 1 kt off from the Keys to Miami ([docs/CURRENTS.md](docs/CURRENTS.md)). SW v80-currents-1. Why: Samuel asked (voice, Dec 23) for currents and sea surface height as separate layers with an explanation of each, using NOAA's own data; the app only had current arrows inside the Gulf Stream.

### 4:35 PM — Tide and solunar table ([#96](https://github.com/samhawkins29/hotspot-fishing-map/pull/96))

- **What:** New **Tools > Tides and solunar**. It shows the day's high and low tides with heights, a tide curve you can touch to read, solunar feeding times (major and minor) with what the tide is doing then, sunrise, sunset, moonrise and moonset, and a table of the next two weeks. It opens on the NOAA tide station nearest you or the map, and you can pick any of the 79 in the app. Times are in that place's own time zone (Central in the Panhandle). Works offline. The Today card has a button to it. Short notes say what each is for and how to use it, and that solunar times are not proven: a test on 361 trout trips found they did not predict the catch. The hot spots don't use them. The moon phase everywhere in the app now comes from the moon's real position, so full and new moon dates no longer slip by a day. SW v79-tides-1. Details: docs/TIDES.md.
- **Why:** Samuel (Dec 23, voice) asked for a tide and solunar table, and for each thing to explain what it is used for. The app already saved two weeks of NOAA tides but only showed the next high and low.

### 4:22 PM — Old fishing grounds from 1963, and mapped reefs in the score ([#95](https://github.com/samhawkins29/hotspot-fishing-map/pull/95))

**New layer, Layers > Old fishing grounds (1963)**, off until you turn it on: 187 grounds that party, charter and commercial captains named in a Florida state survey, all around the state. It has the Mayport party boat grounds by name (Hammer Grounds, Big Grounds, East Grounds, Main 14's and 15's and more). Tap one for its depth, bottom, fish caught in order and best season then. Boats still go there: 83% of one Canaveral headboat's 2025 stops and 75% of two Panama City boats' are inside, against 49% and 56% for random water at the same run and depth. Survey crews did not catch more inside than on other reefs at the same depth, so the grounds are a map layer and do not change any score. **Better reef spots off southeast Florida and the Keys:** the score now uses the whole of FWC's mapped reef and hard bottom, not about one point per 2 km (bottom reef fish only). Headboat stops rank 0.65 off Palm Beach (was 0.54; 0.5 is a coin flip) and 0.82 off Fort Lauderdale (was 0.76). A few fish got worse on habitat alone in the southeast (gray, lane and mutton snapper) or in the Keys (scamp, white grunt, red hind), and Panama City is still a coin flip. **Red snapper papers:** all 412 files behind the two federal rulings were searched and compared with the app. Red snapper settings hold up, so nothing changed there; spawning months were corrected for seven other fish (red porgy, knobbed porgy, bank sea bass, tomtate, sand perch, snowy grouper, rock hind). New: `docs/ASSESSMENT-PAPERS.md`, `data/old-grounds.json`, `data/reef-fill.json`, `tools/old_grounds_1963/`, `tools/reef_fill_2026_12/`, `tools/assessment_papers_2026_12/`. Terms credits updated. SW v78-old-grounds-1. Why: Samuel (Dec 23) asked for all the data in the assessment papers behind the two rulings, for where the Mayport Princess and other headboats fish, and to build this out for all of Florida.

### 1:08 PM — Water temp label folds away, and cloud gaps you can see ([#94](https://github.com/samhawkins29/hotspot-fishing-map/pull/94))

- **What:** The water temperature label at the top of the map now shows for 6 seconds, then slides in to a small button that still says how old the picture is. Tap it and it opens into a box: when the picture was taken, how much of the water was cloudy and how old the fill is, Refresh when the picture is 3 h old or more, and a **Show cloud gaps and their age** switch. X folds it back. The button turns amber when the water temps are a day old or more, and when clouds hid most of the water it gives the age of the older readings. The cloud gaps layer is redrawn: cloudy water is shaded gray, darker the older the reading (under 1 day, 1–2 days, over 2 days), with the age written on each patch, instead of thin dashed lines that ran over land, didn't show which side was the gap and only had ages when zoomed in. Ages now count from now, not from when the picture was taken. It works for chlorophyll too when water temp is off, and offline. SW v77-watertemp-label-1.
- **Why:** Samuel (voice, Dec 23) asked to see the gaps and their age from a switch in that label, and for the label to show first, slide back, open on a tap and close with an X.

### 12:28 PM — Exact reef spots off east Florida, and Gulf reef fish from NOAA cameras ([#93](https://github.com/samhawkins29/hotspot-fishing-map/pull/93))

**East Florida:** NOAA's reef survey traps are now at their exact positions, Georgia line to St. Lucie Inlet, and 715 of the 884 list what was caught there and out of how many sets (381 with red snapper, 333 with vermilion). Before, the app only knew these to within half a mile. **Gulf:** red snapper, vermilion, gag, red grouper and lane snapper spots now use NOAA reef camera sightings (which fish in which area: docs/FOOD-WEB.md). Red and vermilion snapper were scored too shallow from the Big Bend south and now peak at about 130-330 ft; golden tilefish (Panhandle and Big Bend), yellowedge grouper (Panhandle and Southwest) and blueline tilefish (Southwest) depths come from NOAA longline catches. SW v76-gulf-reefs-1. Why: Samuel asked to build the reef work out all over Florida, to find where headboats like the Mayport Princess fish, and to look past the trap data, including lawsuits. The BP oil spill damage case is where the deep fish data came from. Checked: at hidden Gulf stations the average rank went up 0.14, but almost all of that is near reefs a camera has visited. The exact spots make the map right about where the reef is, but don't make fish scores more accurate: ranks on held-back catches stayed about the same (black sea bass 0.87 to 0.88, east-central vermilion 0.55 to 0.53). Scores at the old rounded spots drop 1 to 5 points on average, because the reef was a little way off. The app still can't tell headboat stops from nearby water off Panama City, Fort Lauderdale and Palm Beach (tools/gulf_reef_2026_12/README.md).

### 11:15 AM — Reef fish spots from real survey catches, and a food web ([#92](https://github.com/samhawkins29/hotspot-fishing-map/pull/92))

**better reef spots**: where government survey crews trapped or dived within 3 nm, reef fish scores off NE, east-central and southeast Florida and the Keys now lean on what they caught there (11,971 trap sets and dives, 2014-2024). Tested on 2021 and later catches the score never saw: off NE Florida red snapper were caught at 56% of the app's best fifth of spots, up from 32% (average 27%); all 46 fish and areas that use it got better. **This only helps on reefs with a survey close by**: with nearby surveys hidden, most of the gain is gone. The card says why, with the count. **Not improved:** gray triggerfish off NE and east-central Florida (it got worse or no better, so it is left out), Gulf fish, and Atlantic gag, amberjack and most groupers (too few catches to test). **Food web**: 29 fish and 24 foods, with where and when each food is around by area. Fish cards now say what the fish eats, what's around at that depth this month, the bait that copies it, whether it follows its food and how it picks a spot. **This reef: fish and bait**: tap any reef, wreck or hard bottom for the fish there, survey counts and bait for the month. Food does not change scores: tested, the same reefs keep producing, and a reef's own record beat where the bait was. New `js/survey.js`, `js/foodweb.js`, `data/reef-survey.json`, `data/food-web.json`, `dev/survey-history-check.mjs`, `dev/food-web-check.mjs`. SW v75-foodweb-1. Details: docs/FOOD-WEB.md. Why: Samuel asked (Dec 23) for another reef fish back-check, more science in the scoring, and a food web by area and season, reef fish first.

### 10:17 AM — Project goal: for beginners and experienced anglers ([#91](https://github.com/samhawkins29/hotspot-fishing-map/pull/91))

- **What:** CLAUDE.md and docs/STANDARDS.md now say the app is for someone brand new to fishing and grows to serve experienced anglers too, with the advanced material kept from burying the simple view. Docs only, nothing changes in the app.
- **Why:** Samuel (voice, Dec 23) said building it while he knew nothing put in what a new person wants to see, that he can add what an experienced person wants as he learns, and asked for that as a goal in the markdown files.

## 2026-12-22

### 9:13 PM — Kingfish rig or wahoo rig: what's the difference ([#90](https://github.com/samhawkins29/hotspot-fishing-map/pull/90))

- Kingfish rig or wahoo rig (2026-12-22): Trip prep for kingfish or wahoo now has a side-by-side table (how you fish it, wire, trebles, where they go, nose hook, leader, main line, fast-trolling rig, depth, water temp) with sources, and what to tie if you might see both. Every rig made for those two fish is labeled Kingfish rig, Wahoo rig or both, with what to change for the other fish. The print sheet gets the short version. `dev/tackle-check.mjs` fails if a kingfish or wahoo rig has no label. SW v74-kingwahoo-1. Why: Samuel (Dec 22) asked to separate what is for wahoo from what is for kingfish and say what the difference is.

### 7:31 PM — Reef fish depths checked against real survey catches ([#88](https://github.com/samhawkins29/hotspot-fishing-map/pull/88))

- **What:** The app's snapper, grouper and reef fish spots were scored against sites where NOAA and South Carolina survey crews trapped fish off east Florida and where divers counted fish in the Keys. On survey years held back for the test, sites the app ranks best now line up with real catches much better for **black sea bass** and **tomtate** off NE Florida, and a little better for NE red porgy and sand perch, east-central tomtate and triggerfish, and Keys lane snapper. East-central vermilion and Keys mutton went from worse than a coin flip to about even. **Scamp** moves out toward the shelf edge off NE and east-central Florida (from PR 22). **Gulf red grouper** now ranks about 65-230 ft best (100-260 ft in spring, was 150-330), from a published survey model, and matches NOAA's Gulf camera counts better than before. Keys triggerfish on shallow reefs are no longer hidden. The fish card gives the local depth reason, and Trip prep shows the depth range for that area and month. **Not better or not tested:** red snapper, gag and amberjack, winter off east Florida, and southeast Florida. New check: `dev/reef-survey-check.mjs`. SW v73-reef-survey-1.
- **Why:** Samuel asked to dig into the science on snapper, grouper and reef fish, back-check it and raise the accuracy. Numbers and limits: tools/reef_survey_2026_12/README.md.

### 7:22 PM — Tournament titanium kingfish rig ([#87](https://github.com/samhawkins29/hotspot-fishing-map/pull/87))

- Tournament titanium kingfish rig (2026-12-22): new kingfish rig in Trip prep, from Capt. Mike Genoun's Florida Sport Fishing TV video. 30 lb mono doubled for about 6 ft, 6-8 ft of 40 lb fluorocarbon, a tiny swivel, 18-24 in of 45 lb titanium, a 7/0 VMC live-bait hook and a short stinger to a No. 2 VMC 4X treble, all crimped with small loops. The video doesn't give the stinger length, crimp size or three-strand crimp; those come from the same magazine's written article. It never mentions the swivel, which shows in the close-up; its rating is matched from our chart. Everyday and Premium are the same because the rig is already titanium. **Drawings:** a stinger crimped at the nose hook's eye is drawn starting at that eye, no loose line hangs below a hook that is in the bait, and the cut list says "cut a little longer than" when crimps use some of the wire. The crimp how-to adds a titanium note (three strands). `dev/rig-art-check.mjs` now allows crimps on titanium and fails a haywire twist on it. SW v72-kingtitanium-1. Why: Samuel (Dec 22) sent the video and asked for its rig with the kingfish rigs.

### 7:17 PM — Water temps stay fresh, with a Refresh button ([#89](https://github.com/samhawkins29/hotspot-fishing-map/pull/89))
- **What:** the app now picks up new water temps by itself soon after signal returns: it asks the live site when it opens,
  wakes up or gets signal back, then every 10 minutes, and tries again within seconds to minutes after a miss (before, one
  miss on weak signal meant a 30 minute wait on the old picture). When the hourly picture is 3 hours old or more, the label at the top gets a
  **Refresh** button that says what it found: updated, nothing newer yet, or no signal. On cloudy days the label is shorter: "69% filled in for clouds, about 42 h old". A new picture only replaces the
  old one once all of it has arrived, so the age on the label always matches the picture. The site also asks GitHub for an update
  four times an hour instead of once, and publishes only when NOAA has a new hour. SW v71-freshdata-1.
- **Why:** Samuel's tablet showed "25 h old" on Dec 22 at 5:12 PM while the site had a picture about 2 hours old. The tablet was still on
  the Dec 21 5:49 PM update; 8 newer ones had been published since. The site had gaps too: GitHub ran only 4 of the hourly
  updates in 22 hours, up to 8 hours apart. Samuel asked for more frequent updates and a refresh option.

### 12:49 PM — Fish to target now ([#86](https://github.com/samhawkins29/hotspot-fishing-map/pull/86))

- **What:** new **Tools > Fish to target now**. It lists the fish in reach of your inlet for today, best bets first, using the same scores as the hot spot map. A long run counts against a fish, at the same rate as Best ramp. It starts from the inlet nearest the map, or pick another. Buttons narrow it to Offshore, Reef / bottom, Nearshore or Inshore. Fish closed to keeping today sit in their own fold, judged by the season where their best spot is (state or federal, Atlantic or Gulf), and so do sharks, bait and small fish. A fish with special federal terms (Atlantic red snapper) says to check its rules first. Tap a fish and the map shows its hot spots with a ring on the best one; Clear puts the map back. Works offline. SW v70-fishrank-1. **Also fixed:** Atlantic golden tilefish, closed in federal waters since March 27, no longer says "Open now" on its card and is marked closed to keeping in the fish list and Top spots.
- **Why:** the app could show where one fish should be, but not which fish to go for. The idea came from comparing Hotspot with similar apps on GitHub; no code or data was copied.

### 10:14 AM — Everyday and premium versions of every rig, plus a live-bait wahoo rig ([#84](https://github.com/samhawkins29/hotspot-fishing-map/pull/84))

- Everyday and premium versions of every rig (2026-12-22): each rig drawing in Trip prep and Guides now has one **Everyday / Premium** switch. Premium is the same rig, "just a little bit better": the better parts get a star, tapping one says why it is a little better and which brands make that size, and a list under the drawing gives the size, length and brands to look for. One choice covers every rig and is remembered; the print sheet lists the premium parts too. The cut list follows the switch, so titanium pieces show their own lengths and a 4-turn clinch. **New rig: live-bait wahoo** (36 in or more of 50 lb wire, 4/0 nose hook, two No. 1 trebles, 30-50 ft of 50 lb fluorocarbon; Tim Altman, Florida Sport Fishing), with titanium as the premium wire. **What high-end rigs had that ours didn't:** titanium wire on live-bait kingfish and wahoo rigs (tied with a 4-turn clinch, never a haywire twist), 480 lb 49-strand cable for high-speed wahoo, ball-bearing swivels where lures spin, sharper forged hooks in the same sizes, 4X trebles, rated solid and split rings on jigs, chafe tubing in crimped loops, titanium-wire popping corks. Four rigs say both versions are the same, and why. The titanium card no longer cites a page that doesn't cover it. New check `dev/rig-premium-check.mjs`. SW v69-premium-1. Why: Samuel (voice, Dec 22) asked for high-end rigs with sizes and brands plus a good everyday version, without making anyone on the everyday rig feel off.

### 10:14 AM — Rig drawings: knots read as joins, cut list for every rig ([#85](https://github.com/samhawkins29/hotspot-fishing-map/pull/85))

- Rig drawings: knots read as joins, and a cut list for every rig (2026-12-22): **Knots and crimps read as how two pieces join.** A haywire twist between the wire and the hook used to show as its own item in the line, as if it were a piece of tackle. Now the joint label says "attached with haywire twist" (or "crimped", "attached with uni knot" and so on) and the knot symbol sits right on the eye of the part it joins, with that part pulled up to touch it. **Cut list under every drawing:** each piece of line or wire below the main line gets a line saying how long to cut it: the finished length from the rig's sources plus the tag each knot needs from its how-to-tie guide (about 6 in for a haywire twist, uni, palomar or non-slip loop, 10 in for an Albright or PR knot; "a little" for a crimp, clinch or snell, where the guides give no number). For example the kingfish stinger rig's wire: cut about 4 ft (finished about 3 ft, plus about 6 in for the haywire twist at each end). Where no source gives a length, it says so plainly instead of guessing (45 of 225 pieces). **New sourced lengths:** soft plastic jig and weedless spoon leaders 3-6 ft, pompano jig leader 3 ft (Florida Sportsman, best leaders for inshore fishing); tube lure wire 12-18 in (The Tackle Room, barracuda); inshore shark wire about 3 ft (Salt Strong, Capt. Johnson); live eel leader 2.5 ft (The Tackle Room, cobia); trolling lure leaders 6 ft (In The Spread); big game wind-on up to 30 ft (IGFA rule via Marlin Magazine); drift rig wire 6 in; Rig Book cedar plug leader 3-4 ft (8 ft traditional) and yellowtail fluorocarbon an arm's length to 10 ft (from the Rig Book's own notes, Rig Book PR). **Slow pitch jig:** the leader knot now sits on the solid ring, one split ring links the solid ring to the jig's top eye with no gap, and the jig shows its tail eye with a split ring to the tail assist hooks. No parts were added, removed or reordered in any rig. `dev/rig-art-check.mjs` now checks every rig has a cut list with no bad numbers. SW v68-riglengths-1. Why: Samuel (Dec 22) said the haywire twist looked like it was in the line instead of attached to the hook, and that people need the length of each piece (leader, each wire segment) to make the rigs themselves; he also said the slow pitch jig's rings looked wrong, with a gap between them.

### 9:23 AM — Rig drawings back-checked: baits drawn on their hooks ([#82](https://github.com/samhawkins29/hotspot-fishing-map/pull/82))

- Every rig drawing was looked at as drawn (123 drawings, every size, plus the 19 knot guides) and fixed where a fisherman would see it wrong. **Baits are on the hooks now.** Before, the bait hung below the last hook on its own, as if tied to the line. Now the bait is drawn around the hooks that hold it: on the kingfish stinger rig the nose hook goes through the bait's nose, the stinger wire runs along the inside of its back (the belly hangs off to the side) and the treble sits just behind the dorsal fin; on bridled, nose-hooked and ballyhoo rigs the hook is in the bait (a ballyhoo's skirt and chin weight sit on its head); crabs, shrimp, chunks, squid and eels sit on the hook bend; a soft plastic or trailer sits on its jig head or bucktail hook. Rig Book rigs that name the bait only in the hook's label ("Circle hook + live crab", Capt. Miller's kingfish stinger, the Keys wahoo ballyhoo rig with two stingers) now show that bait too, marked as drawn from the label. **Two-stinger kingfish rig:** the trip prep kingfish stinger rig has a Size drop-down: One stinger (as before) or Two stingers (bigger bait), with the stinger wires set by the bait's length and the second treble in the back third near the tail (Salt Water Sportsman: "if you use multiple stinger hooks, repeat the process" and "the back third of the bait's body"; The Tackle Room: stinger near the tail; Florida Sportsman, Lacoss: one or more stingers). **Other fixes:** slow pitch and other head assist hooks hang beside the jig instead of floating above it; a "single assist hook" draws one hook, not two; chugger and Ilander heads and "skirted lure (or ballyhoo)" draw as skirts, not a plug with a treble or a fish; a skirted lure that ends the rig shows its hook; jig heads with soft plastic, bucktails and pompano jigs show their hook and plastic; a part a source leaves out ("No swivel") draws as a dashed outline, not a swivel; the live eel is a body, not a thin line; the sabiki no longer overlaps its sinker; Night look baits are darker so the wire and hooks show through; the crimp guide's "sleeve" label no longer sits on the sleeve (fixed in the Rig Book). After an independent back-check: bridled baits show the bridle loop; the line no longer breaks under a sliding sinker or dropper loop whose label is taller than the drawing (kite rig, daytime swordfish rig); a circle hook with a glow squid skirt shows the skirt; cut crab draws as a chunk and fiddler crabs get their big claw; a single hook says "Hook set in the bait"; the Salt Strong sheepshead size says the split shot is pinched on (Rig Book). `dev/rig-art-check.mjs` now fails if a bait is not drawn on its hook. SW v67-rigbait-2. Why: Samuel (Dec 22) said the kingfish stinger drawings looked like a fish stuck on the line, with no stinger in its back or hook at the nose, and asked to back-check all the diagrams.

### 9:22 AM — Two missing seasonal closures: Western Dry Rocks and Biscayne ([#83](https://github.com/samhawkins29/hotspot-fishing-map/pull/83))

- Two missing seasonal closures ([#83](https://github.com/samhawkins29/hotspot-fishing-map/pull/83), 2026-12-22): **Western Dry Rocks** off Key West (no fishing April 1 to July 31) and the **Biscayne National Park bonefish area** east of Elliott Key (no fishing March 1 to May 31) are now on the map with a red dashed outline and their closed months. In those months no fish gets a hot spot, ring or route stop inside, and a tap says it's closed and why. The rest of the year they score as before. Reefs inside any seasonal closure (The Edges too) no longer lift the water next to it while it is closed. The Western Dry Rocks mooring reef sits about half a mile north of the closed box, so it can still show, and its card now warns about the closure. Boundaries and dates are FWC's. SW v66-closures-1. Why: comparing our closed-area list with an open source Florida map (Bottom Truth) showed both were missing, so the app could have pointed someone to closed water.

## 2026-12-21

### 2:13 PM — Works offline, even on weak signal ([#73](https://github.com/samhawkins29/hotspot-fishing-map/pull/73))

- Works offline, even on weak signal (2026-12-21): **weak signal no longer empties the map.** Data files now wait at most 3.5 seconds for the network, then use the copy saved on the tablet (and refresh it in the background); after one slow answer the rest load from the tablet right away. Tested with a connection that never answers: reefs, contours and depth show in about 5 seconds and water temp in about 6.5 (before: only the chart after 90 seconds). **New Tools > Download this area**: the map on screen is the box by default, or tap Draw a box and drag one; pick Normal (sharp to zoom 12) or Close-in (zoom 13, bigger); it shows the size first (a 45 x 28 nm box off Mayport is about 5 MB of chart at Normal), then saves the NOAA chart for that box plus all 7 days of water temp and water color. Saved areas are listed with date and size, tap one to see it, Delete to free space. **Saves itself in the background**: a few seconds after the app opens with signal (also the very first time), it saves hard bottom, fish havens, ramp barriers, every guide, every inshore hot spot tile and the newest satellite pictures, which before only saved if you had used them with signal; old satellite days are dropped to save space. The app asks Chrome to keep its saved data. **Offline badge** (top right) when there's no connection; tap it for what's saved. **Says what needs internet**: water temp days that aren't saved are greyed out offline (and a day that can't load goes back to Latest and says why instead of quietly showing today); the Maps menu says the photo maps need internet; the float plan and Fish on! say your email or text app sends when signal comes back; a layer that isn't saved yet says how to fix it. Base map server checks and chart tiles that aren't saved give up after 5 seconds, so a chart that can't load no longer holds up the whole map (tested with no start-view tiles saved and nothing answering: map up in 5.7 s, water temp at 7.2 s). Download on bad signal: Stop works at once, it gives up by itself after 30 s with nothing downloaded and says the signal is too weak, checks free space first, keeps only real chart pictures, and pops up the result if the sheet was closed. Offline, a water temp day counts as saved only if all its files are; if the single pass isn't saved but the cloud-free blend is, the blend shows. New `js/offline.js`, `css/offline.css`, `docs/OFFLINE.md`, `node dev/offline-check.mjs` (every data file the app loads is saved for offline; area tiles match the exact addresses the map asks for). Terms privacy mentions downloaded areas. **New Me > Install the app**: one tap on Android and Windows (Chrome or Edge) through the browser's own install box; on iPhone and iPad the Share > Add to Home Screen steps (with a reminder to always open it from the icon, since a Safari tab can lose saved maps after 7 days); the steps for the device you're on come first and the rest fold below; it says when a browser can't install (in-app browsers, Firefox) and disappears once the app is installed (including when opened from the Google Play app). The Galaxy Tab gets its Android steps even when Chrome asks for desktop sites (it then hides "Android"); iPhone steps cover iOS 26 (••• then Share, leave Open as Web App on); Mac Safari 17+ isn't told it can't install; in-app browsers (Facebook, Google app, Android WebViews) get the "open in Chrome" note; Chromebook/Linux steps added; the "before you go fishing" steps stay up right after installing; Escape closes the sheet. A second independent review of the install part found 12 items; all fixed. An app already installed but opened in a browser tab is now spotted with `getInstalledRelatedApps` (Chrome/Edge 140+; needs the manifest's `related_applications` from PR #78, and does nothing until that merges), and the sheet also says "Already installed? Open it from its icon". Download this area links to it. No manifest change (the Google Play launch work owns that). Rig drawings, rig parts and the Rig Book size tables (#67) are saved for offline with the rest; the knot drawings in PR 72 (`data/rig-knots.json`) are already on its offline list, and `node dev/offline-check.mjs` fails if any new data file the app loads isn't saved for offline. Checked by an independent review agent before merge; its 9 findings are fixed. Download this area and Install follow the card rules (one side sheet at a time; they also close the Today card). SW v65-offline-13. Why: the Dec 21 offline back-check found weak signal left the map empty, charts were only saved where you'd looked, and some layers were blank offline; Samuel asked (Dec 21) for the download area feature, as many features as possible working offline, lightweight, and a notice where a feature can't work offline.

### 2:05 PM — Hot spot algorithm fixes and follow-ups ([#75](https://github.com/samhawkins29/hotspot-fishing-map/pull/75))

- Hot spot algorithm fixes from the Dec 21 back-check (first round). **Season badges:** a fish's slow months now show instead of being hidden. The season weighs the score (x0.7 in a slow month to x1 in a hot one), so the best reefs and water still light up but a slow-month fish never shows in the "very good" color, and each fish gets a **Hot month** or **Slow month** badge on its card, in Top spots and in the fish list (dots: Hot / Fair / Slow / Not around). Fish that aren't really around (season under 0.4) still don't show. **Extra factors capped:** red tide, upwelling, tarpon arrival, mullet run and the wahoo ledge-break boost now move a score at most 30% either way, as the docs said (a cold snap on a shallow flat still empties it, like the cold-kill rule). **Keys no-take zones:** 35 Florida Keys sanctuary no-take zones (SPAs, Western Sambo, Tortugas reserves and more) from NOAA's official zone outlines; hot spots and reef rings stay off inside them, including the small ones like Molasses Reef that are smaller than one map cell. Rings only mark reefs the picked fish actually uses. **Ties:** spots that tied at 100 are now ranked by taller relief, better depth, nearness to the drop and more reefs close by, and the Top spots pin sits on the reef itself. Cloud gaps no longer outrank water the satellite measured (missing temperature uses the last daily blend that saw the spot, else a neutral value; missing water color is neutral). Chart-sounded wrecks use the bottom depth, not the top of the wreck. Reefs logged twice count once. Deep ledge fish (tilefish, silk snapper) aren't cut off the wall. Pulley Ridge now scores (with Keys seasons). Closed-area labels show each area's own months instead of "(Jan-Apr)" for all. Madison-Swanson and Steamboat Lumps stay closed all year except tuna, billfish and sharks (NOAA ended the summer trolling window in 2021; citation added). **Temperature breaks:** each break line now knows how old its satellite readings are; lines over a day old draw faded and dashed and the card says how old they are, and the wahoo ledge boost no longer fires on readings over 36 hours old. On cloudy days, offshore (100 ft+) breaks of about 2 °F over 10 nm show as thin dashed "soft breaks (blended satellite data)", and the route treats them as weaker leads; they never boost the wahoo score. The magenta ledge stays in the 100-300 ft water the card promises and no longer shows on the Bahamas banks. **Trolling route:** S-turns now actually draw (they shrink to fit closer stops and run along the ledge, not across it; the card says why when they can't fit). Wahoo lines stay within 2 nm of the ledge or the card says to zoom out. Turn points stay in 120-300 ft, every leg is checked every 0.01 nm for the 110 ft floor, lines run one way without doubling back, every line keeps at least one hot spot, never fewer than 2 stops, and no stops on the Bahamas banks or in areas closed to your fish. Inlets with no deep-water way out (Key Largo, Crystal River, Cedar Key on our depth data) hand off to the next inlet or say so; Marco's start point was on land and 9 more inlet points moved onto charted water. GPX routes carry date and time in their names, and the route card has a folded-away waypoint list in degrees and minutes. Fish that are only caught now and then in a region (their best month there is still under 0.6, such as mutton snapper in SW Florida or red snapper off Palm Beach) show with an **Uncommon here** badge and top out at "fair". Key Largo, Crystal River and Cedar Key now start the trolling route from a point past the reef or at the end of the marked channel (the depth data can't see the reef gaps or channels), and the card says to run that first piece by chart. Route and Best ramp now use the same 0.4 season cutoff as the map. Route GPX point names stay within 10 characters for older Garmin units. New checks: `dev/engine-check.mjs`, `dev/breaks-check.mjs`, `dev/route-app-check.mjs` (runs the real route code across all Florida coasts). SW v60-algo-fix-3. Why: Samuel asked (Dec 21) to fix the hot spot algorithm back-check findings, add a Hot month badge next to the Slow month badge, and cap the extra factors.
- Hot spot follow-ups (PR [#75](https://github.com/samhawkins29/hotspot-fishing-map/pull/75), 2026-12-21). **Water color under the clouds:** clouds often hide over half the water in the newest chlorophyll picture; the hot spot map used to guess "average" there. Now it uses the most recent older picture that saw the spot (up to about a week back), and the tap card says where the color came from ("Water color from Dec 8 (clouds since)"); spots filled from a picture over 3 days old show lower confidence. On Dec 21 data most wahoo and sailfish water moved 1-5 points. **Inshore:** spots now follow the tide at the nearest NOAA station (within 20 nm): on a falling tide redfish, trout, snook and flounder spots on channel edges, creek mouths and deeper holes get a bit more credit, on a rising tide marsh edges, oyster bars and grass flats do (at most ±15%, an estimate from FWC, our fish notes and graded captain tips; sheepshead left out because sources disagree), and each fish card says why. In a lasting cold snap, grass and oyster flats with no charted depth go cold like other flats, while charted rivers and canals stay refuges. Inshore Top spots no longer list look-alike spots with the same score and reason (ties broken by habitat mix, nearby drop-off and depth; at most 2 spots with the same reason), and the card says the chart depth is the middle of the chart's depth band. On big screens the inshore layer no longer vanishes at zoom 9. **Fish:** lane snapper off Tampa to Naples (May-Sep) and gag off Canaveral to Fort Pierce lose the "Uncommon here" tag (Gulf Council, FWC, SEDAR 71 and NOAA sources); barracuda SW, hogfish ECF, summer bull sharks NE/PAN, almaco jack and a few more stay until a source turns up. **Closed areas:** the Dry Tortugas National Park Research Natural Area (46 sq mi, no fishing) is now closed for every fish; the water around Fort Jefferson stays open. French Reef stays open: the 2025 sanctuary rule dropped it from the no-take zones. Turtle Rocks and Turtle Shoal (new no-take zones in that rule) are not added: they are in state waters, where the Governor rejected the rule in March 2025, and NOAA's current zone map leaves them out. **Inshore layer and closed areas:** inshore hot spots now also stay out of the federal and sanctuary closed areas (Keys no-take zones, the Tortugas natural area), and a tap there says the area is closed; before, about 440 Keys inshore cells inside no-take zones could score 55+. Inshore slow months top out at 74 like offshore. Tide shading updates every 10 minutes while the map sits still. Water color gap fill never uses readings more than 10 days old counted from now (before: from the image time, so a stalled feed could reach older). Back-checked by a fresh agent. SW v64-algo-fix-7. Why: Samuel asked (Dec 21) to keep going until the open items were done.

### 1:56 PM — Buoy water temps, Gulf Stream off SE Florida, data fixes ([#80](https://github.com/samhawkins29/hotspot-fishing-map/pull/80))

- Buoy water temps and data fixes ([#80](https://github.com/samhawkins29/hotspot-fishing-map/pull/80), 2026-12-21): **Buoy water temp on the tap card**: tap anywhere and, under the satellite water temp, you see the nearest NOAA buoy's own thermometer (within 30 nm, under 6 hours old), for example "Buoy Offshore Fernandina Beach (41112, 9 nm away): 62.6 °F, 1 h ago". In open water (40 ft or deeper) or within 10 nm of the buoy, if the map and the buoy disagree by 2 °F or more, it says so and tells you to trust your temp gauge (bays and rivers run colder than the ocean in winter, so there is no comparison there) (on Dec 21 the map read 1-8 °F warm near shore after the cold front). In water under about 6 ft it also warns that satellite temps can be well off (Florida Bay read 10 °F too warm). **Gulf Stream off Palm Beach and Miami** now sits where the Florida Current really runs: about 1.6 nm off Palm Beach, 2 nm off Fort Lauderdale, 3 nm off Jupiter and 6.5 nm off Miami on Dec 21 (it was 15, 10, 9 and 10 nm out). The coarse satellite current cells near that coast even showed the current running south. Between 25.0 and 27.8 N, slack or southward cells just west of the current core are replaced by the core next to them (one coarse cell, about 15 nm, toward shore, over water 100 ft and deeper), unless the satellite temperature shows cooler shelf water there (all estimates). **Chlorophyll**: the newest day always wins between NOAA's two servers (it stayed on Dec 18 when the other server had Dec 19). **Weedlines**: one hazy day no longer throws out the whole 1-day weed image, and "% of the water seen" now counts only water (land used to count as cloud, so it could never get near 100%). **Data job**: scheduled every hour, because GitHub skips many scheduled runs (2-hour runs were landing about every 6 hours). Wind and seas: 7 stations that no longer report were dropped, and Hollywood Beach (41122) and Egmont Channel (42098) added. SW v61-buoytemp-1. Why: Samuel (Dec 21) asked to fix every gap from the data back-check, including the newest-data rule for chlorophyll and the Gulf Stream offset.

### 1:15 PM — Dec 21 gap fixes: fish data, fish lists, map fixes, on-the-water tools ([#79](https://github.com/samhawkins29/hotspot-fishing-map/pull/79))

- Content clean-up from the Dec 21 back-check (2026-12-21): **Keys yellowtail** can now score on the shallow reef line: depth floor 33 to 12 ft (best 20-120 ft) in the Keys, after Keys captains' reports of yellowtail on Hawk Channel patches and ledges in 15-35 ft (estimate, sources in the rules). **Gulf black sea bass** get Gulf depths (best 8-60 ft in Southwest and Big Bend, 20-120 ft in the Panhandle) instead of Atlantic ones, after captains' reports of sea bass in 6-20 ft off Homosassa and Tampa Bay (estimates). **Deep dropping guide** now covers the descending device (have it rigged and ready; the rules change, confirm with FWC and NOAA), the Atlantic deep-water MPAs where snapper-grouper bottom fishing is closed (North Florida, St. Lucie Hump, East Hump; trolling allowed) and the federal HMS Angling permit for swordfish, tunas and billfish; the **trolling guide** mentions the HMS permit too. **Closed-area notes** agree with the closed-areas layer (Oculina no longer says "not yet in the app", Madison-Swanson and Steamboat Lumps say closed to all but HMS, Pulley Ridge is labeled a protected habitat area). Eleven fish whose values were marked "from memory" are now labeled as estimates not tied to a source. **Philippe Park** ramp listed once (FWC lists it twice), and `tools/build_ramps.py` drops repeated ramp ids. Four charted points hidden from the map: two "obstructions" charted at 90 ft in about 1,400 ft of water off Pensacola (probably old debris) and two Palm Beach shore points charted at 0 ft. FWC reefs with an unknown deploy month show just the year instead of "00/00/2015". Two Hull Truth links (a site whose terms don't allow reuse) dropped from the trolling library, and a captain quote that read like a size limit ("5 inch minimum", about lure size) removed. Wahoo high-speed troll wording is "about 12-18 knots", and docs/ROUTE.md explains why the route band, trip prep and hot spot rules give three different wahoo depths. `tools/content_fixes_2026_12_21.py` re-applies the data part safely on top of other changes. The changelog's open list no longer carries 12 PRs that merged Dec 18-21 (moved under their dates). SW v51-gaps-1. Why: Samuel asked on Dec 21 to fix every gap and problem on the back-check list.
- Small fixes from old PRs #25 and #27 (2026-12-21): **search** finds layers by their keywords again ("fwc", "artificial", "waypoints" used to find nothing) and a search now looks past a fish filter chip (typing "mahi" with Reef / bottom picked used to show nothing); Chrome's own little ✕ in the search box is hidden since the app has its own. **Top spots** bearings say °T. A fish's "Best months here" now lists only months that count as in season (it could say "Not their season here in December. Best months here: Dec–Apr"). The tap card says "No satellite reading for this spot" when water temperature is already on, instead of telling you to turn it on. GPX route text says "1 stop", not "1 stops"; the safety note says By tapping "I agree". **GPS**: on devices that don't report speed, a 10 m GPS wobble no longer shows as ~19 kn and a heading while you sit still; "Approx." shows when the fix is worse than 500 m. **Offline**: the app asks the browser to keep its saved maps and data when storage runs low, and a full storage no longer breaks loading data or chart tiles (it just skips saving). **iPhone**: the GPX import picker no longer greys out .gpx files, and the Home Screen icon opens full screen with the label "Hotspot". Changelog: trip prep (#52) moved to its merge time (Dec 20, 10:07 AM), from PR #54. Why: these were the low-risk pieces of PRs #25, #27 and #54 that never reached main; the rest of those PRs is left for Samuel to decide.
- Region fish lists and 20 more fish (2026-12-21, brings PR [#29](https://github.com/samhawkins29/hotspot-fishing-map/pull/29) up to date with today's app): the fish list now shows only fish people actually catch around the map center. Off Mayport you no longer see yellowtail, bonefish or cero; in the Keys no black sea bass, croaker or spot; off Tampa no sailfish or marlin. Finer lists for the Treasure Coast, Martin/Palm Beach vs Broward/Miami-Dade, and Pasco to Cedar Key (snook are common there but hidden from Steinhatchee north). A fish that isn't caught in an area gets no hot spots there either; a fish you already switched on stays in the list so you can switch it off. In NE Florida sand seatrout shows as "White trout (sand seatrout)". 20 new fish (105 total): pinfish and pigfish (bait, info only), silver perch (Jax "yellowtail"), hardhead and gafftopsail catfish, tomtate, sand perch, whitebone ("ringtail"), knobbed and jolthead porgy, bank sea bass, spottail pinfish, bluestriped and French grunt, white margate, schoolmaster, graysby, horse-eye and bar jack, and nurse shark. Each has full hot spot rules with sources (FWC, FLMNH, IFAS, Biscayne NP creel data, SERFS, peer-reviewed papers), a starter Trip prep entry (typical practice, marked as such), a fish file in docs/species, and its FWC rules block (copied by the rules job from FWC's pages; nurse shark's "may be kept" line now points to the FWC/NOAA rules instead of saying it in our own words). Each fish file now has a "Where it's caught" table. Built by `tools/regional_lists_2026_12_21/apply.py`, which can be re-run on top of other changes (`--check` to test) and never touches existing fish's seasons or scoring. Many tiers are judgment calls because the federal catch survey (MRIP) query tool couldn't be reached. Why: Samuel wanted each area's list to show the fish caught there and the common fish that were missing; PR #29 had gone stale behind 30+ later PRs.
- Back-check UI fixes (2026-12-21): sixteen small fixes from Samuel's Dec 21 back-check list. **Top spots** stop re-ranking as you pan: the list stays put, and a big **Refresh for this view** button shows once the map has moved well away (half a screen, or a zoom step); picking another fish refreshes on its own, and tapping a spot to fly there doesn't count as moving away. **Trolling route** stays steady once drawn: panning no longer re-plans it; **Re-plan for this view** on the card does, and a new fish or a change in Line settings still re-plans. The card title now says where it starts and how long ("From Mayport · 24.2 nm", stops under it) and wraps instead of cutting off ("Route 24.7 nm li..."). On a fresh start with no fish, Tools > **Trolling route** no longer reads ON with nothing drawn: it says "Pick a fish first, or tap for wahoo" and doesn't light the Tools dot. **Tools** is split into **Plan** (Trip prep, Guides, Boat checklist, Float plan, Best ramp) and **On the water** (Fish on!, Trolling route, Save route GPX, Temperature breaks, Measure, Follow me, Fishing rules); row ids, Search and pins are unchanged, and adding a row to a group is one button in `index.html`. **Auto Night** (Settings, under Day/Night/Sunlight, on by default): with Day picked, the app goes to the Night look after sunset and back to Day after sunrise, worked out on the device from the map center (new `js/sun.js`, no data needed); it never replaces Sunlight, and tapping Day or Night yourself holds until the next sunrise or sunset. **Hot spot colors** no longer use the water-temp rainbow: heat map, rings on reefs and wrecks, and the Top spots legend now run pale yellow to orange to deep red (in `js/map-theme.js`), so they can't be mistaken for water temperature and stay clear of the magenta ledge glow, the pink cobia band and the cyan route; the rainbow is for temperature only. **Search** closes after you pick a fish or a view; picking a second fish asks **Show both** or **Switch to (fish)** with two big buttons (Switch is the default). One name: Layers now says **Temperature breaks** like Tools (searching "trolling breaks" still finds it). Rules box: where the FWC/NOAA size is "None" (wahoo) it now reads **No minimum size** (wording only; the value still comes from `data/fish-rules.json`). **My waypoints**: Me has **Remove waypoints** with a Keep / Remove all question right in the menu, and loading a second GPX file now adds to the saved waypoints (same name at the same spot is skipped) instead of replacing them. Tapping a waypoint shows **From you: 12.4 nm at 087°T** when GPS has a fix, or "Turn on GPS for distance". **Upright tablet** first start fits Mayport out to the Gulf Stream by width (zoom about 8 instead of Hilton Head to Daytona). **Phone start screen** opens at the title instead of scrolled to the bottom (the dialog gets focus, not the I agree button). **Short screens** (phone sideways, under 500 px tall) show rail icons only and a smaller position box and badge. **Guides** has a line icon like the other rows, and the **Me** avatar no longer goes white on white when its menu is open. The **satellite badge** on phones shows a short form ("SST 2 h · Chl 3 d") instead of "SST: Latest...". Tested: toggle, theme contrast, hot spot, route, catch log, trip, tackle and guides checks; headless Chromium at 1280x800, 800x1280, iPhone 15 and 852x393 in Day, Night and Sunlight with no console errors (shots in project files, backcheck-2026-12-21/fix-shots/ui/). Why: Samuel's Dec 21 back-check list (UI items he approved, defaults decided).
- On the water tools (2026-12-21): **Tools > Today** shows the NWS marine forecast for the water the map is on (wind, gusts, seas and how far apart the waves are, for today, tonight and tomorrow), any small craft advisory or marine warning in red, the nearest buoy right now, next high and low tide, the moon, and how old the water temp is, topped by a big **Go**, **Think twice** or **Stay in** with the reason. It's a rough small-boat guide: Go at seas 3 ft or less and wind 15 kt or less; Stay in at 6 ft, 25 kt or any advisory; change the go numbers for your boat under Adjust. It opens by itself once a day the first time you open the app. With no signal it shows the last forecast saved on the tablet and says how old it is ("Forecast from 6 h ago, no signal"); if none was ever saved it says the forecast needs a signal. **Go to** on every tap card (hot spots, top spots, reefs and wrecks, your waypoints): a big bar across the top with distance, bearing, time to get there at your speed and how far off the line you've drifted, a beep when you're within 0.1 nm, and a big Stop; it keeps the screen on and turns GPS on and back off. **Man overboard**: a big red Tools row (pin it to the bar) that marks where you are and the time with one tap and steers you straight back. **Anchor alarm**: set anchor here with a 150 ft circle (change it); it beeps, buzzes and flashes red if the boat drags out of it, and keeps the screen on (a web app loses GPS when the screen sleeps, and the sheet says so). **Share link** on tap cards and the trolling route card: the spot or route rides inside the link itself, no server; whoever opens it sees it on the map with a Shared route card, Save as GPX and Go to. Shared text and GPX keep "Fishing aid only. Not for navigation." GPS on now keeps the screen on by itself and lets it sleep again when GPS stops. Three short tips after "I agree" on the very first run (Settings > Show tips again). Everything except fetching a new forecast works offline. New data step `tools/fetch_forecast.py` (api.weather.gov, generic User-Agent, keeps the last good file if NWS is down) writes `data/sat/forecast_latest.json` every 2 hours; terms credits and privacy updated. Details: docs/ON-THE-WATER.md. Checks: `node dev/onwater-check.mjs`. Why: owner approved this set of on-the-water tools from the Dec 21 back-check (a go / no-go look at the day, getting back to a spot or a person in the water, anchor watch, and sending a spot or route to a buddy).
- On the water safety fixes after a second-agent back-check (2026-12-21): **Today** never says Go unless it has read a real NWS forecast with wind and seas numbers, checked marine alerts, and the forecast is under 12 h old (otherwise Think twice, with why); it reads "knots", spelled-out directions ("Northeast"), "gusts to around 25 knots" and "building to 5 ft"; it uses your GPS spot when GPS is on and says "at the map center" when it isn't. A card's **Go to** asks before replacing a running **man overboard** steer-back, and the old mark clears properly. **Anchor alarm**: warns after 1 min with no GPS, re-alarms after Silence if the boat drags another full circle, and the radius tip now says about twice the line out (the boat can swing past the anchor). **Keep screen on** off no longer lets the screen sleep during Go To or the anchor alarm. A shared link on first run opens the shared card instead of the tips tour on top of it. Shared spot name no longer shows twice; Search's "switch to" question uses the local fish name; offline, the forecast/wind/tide files saved at install are found again; the data job keeps the last good forecast if NWS fails. Why: the reviewer found a Go on unread forecast text and a silent MOB replace, both safety problems.
- Rig Book re-imported without FishTrack (2026-12-21): the Rig Book's FishTrack links and credits were removed (Rig-Book PR #4; FishTrack's terms don't allow reuse) and `data/rigbook.json`, `rig-sizing.json` and `rig-knots.json` re-imported from that branch. The speed jig's Why? notes now cite the JYG Pro guide; the giant bluefin rig's sizes are labeled estimates. 12 of today's new fish (grunts, porgies, graysby, sand perch and more) now get a Rig Book rig in Trip prep. Why: free public data only, never FishTrack (CLAUDE.md rule 1).

### 1:05 PM — Cards don't pile up, shorter tap card, water temp legend in Layers ([#69](https://github.com/samhawkins29/hotspot-fishing-map/pull/69))

**Cards:** a new set of rules decides which cards may be open together. Big sheets (Layers, Search, Views, Trip prep, Guides, Boat checklist, Float plan, Best ramp, the rules sheet, Fish on!) open one at a time. When one opens, the tap card closes, and Top spots and the route card fold to their title lines; they come back when the sheet closes. The tap card folds Top spots and the route card while it's open and brings them back when you close it. It is never taller than 60% of the screen, and if it would cover the spot you tapped (or the top spot you jumped to) the map slides up so the spot shows above it, checked again as the fish text loads in and after rotating. Folded cards still under the tap card are hidden until it closes. Two pairs are allowed because they help: **Layers or Search + tap card** (switch a layer and tap again to read it; the tap card moves beside the panel on a tablet held sideways; where there isn't room, the one opened first closes), and **Top spots + route card** (side by side on the tablet held sideways; on a phone or upright tablet Top spots sits right above the route card instead of under it, and opening one folds the other). Rules and reasons: docs/CARDS.md, code: `js/cards.js`. **Legend:** the water temperature color scale (°F), the 7-day date chips, Single pass / Cloud-free and Adjust colors moved from the very bottom of Layers to a fold right under **Sea surface temperature**. It's open by default; tap "Water temp legend and dates" to hide it, and the app remembers. SW v59-cards-4. Why: Samuel (Dec 21) said cards must not pile up, and only cards that are useful together should open together; and that we need a water temp legend listed in Layers under the map layer, in a list you can expand or hide. The Dec 21 UI backcheck found the tap card, Top spots and route card all open at once covering the spot, and the legend 1,700 px down the Layers panel. **More screen fixes from the Dec 21 UI backcheck:** the tap card is shorter. Each fish shows its score, why here and what holds it back; "Season, food and how to fish" and "Rules: size, bag, season" (title still says Open now, Closed now or "State and federal waters differ") fold under them, on offshore and inshore fish alike. Warnings, permit notes and the confirm-with-FWC line stay in view. "Low/medium confidence" is explained inside the fold, and Top spots says what striped water means. Under clouds the water temp line now says "cloudy here, last clear reading 29 h ago" instead of looking like it disagrees with the top label. On a phone the data credits start folded behind the ⓘ. The Best ramp banner and the Views undo bar no longer sit on Top spots or the route card (the cards lift above them), the banner no longer squeezes into a narrow column on phones, and it steps aside while a sheet is open. On a phone or upright tablet, Top spots folds to its title while the ramp banner shows and opens again when you Clear it. Map views cards show the list of layers only on the view that's on.

### 12:57 PM — Captain tips from YouTube videos ([#77](https://github.com/samhawkins29/hotspot-fishing-map/pull/77))

Trip prep's "What the captains say" now draws on 72 Florida fishing videos. Their captions were pulled on Samuel's computer (YouTube blocks the cloud) and turned into 541 short, credited tips with the moment in the video: Capt. Mike Genoun's seminars (wahoo high-speed trolling, kite fishing, dolphin, deep dropping for queens and snowy grouper, wreck and reef fishing, terminal tackle), BlacktipH, Blair Wiggins, Dylan Hubbard, Keys party boats and 50 local captains and channels from Jacksonville to Pensacola. Every tip was checked like the others (app science, tackle.json, other captains, FWC/NOAA/Sea Grant pages; a strict audit dropped 131 of 361 agreement links), and 130 pass the zero-trust grade. Captain tips that pass went from 211 to 359 of 1,006, and from 35 to 55 for NE Florida in December. Ponce Inlet videos are filed under east-central Florida (Volusia County), and Hubbard's Marina under Tampa Bay. One tip is hidden because it breaks a federal rule (lifting a sailfish out of the water to release it). Grader fix: two different YouTube videos no longer count as the same web page (`tools/grade_tips.py`). Leads for the rules back-check (Panhandle red snapper and Tampa red grouper shallower than the app, NE winter kings, swordfish and tarpon leaders, queen snapper off SE Florida) are in docs/expert-tips-research/2026-12-21-youtube.md; nothing in the scoring changed. SW v58-yttips-1. Why: Samuel asked (voice, Dec 20) to mine local captains' and Florida YouTube creators' video transcripts region by region, back-check them against the app's science and keep them in the one captain tips file.

### 12:55 PM — Gulf live bottom on the map; Guana Lake ramp kept ([#70](https://github.com/samhawkins29/hotspot-fishing-map/pull/70))

**Hard bottom** now shows 4,958 patches of live bottom (flat rock pavement) offshore Pinellas to Sarasota, about 1 to 15 nm out in 10 to 70 ft. They were mapped from satellite images and checked by divers (FWC-FWRI and Nova Southeastern University, West Florida Shelf Benthic Habitats, images 2011-2016). Before this, the Gulf side had almost no hard bottom in the app. Tapping a patch says it's live-bottom pavement, its size, whether it's high-cover, and where the data comes from. 316 new green **Mapped live bottom** dots (one per 2 km square that has patches, 1 nm or more from shore) show up with Reefs & wrecks and count as hard bottom in the hot spot scores. Each dot sits on a mapped patch, not on sand next to it. In December this adds hot spot cells off Tampa to Sarasota for gag (616 to 1,081 cells in SW, 1,027 to 1,175 in Big Bend, whose box takes in the north end off Clearwater), hogfish, mutton, lane snapper, red grouper, sea bass and grunts. Top scores didn't change. The dots have no map labels, so a dense patch doesn't bury the chart. Hard bottom cards now give patch size in acres (small patches used to read "0.0012 km²"). Reef dot cards say "Mapped hard bottom / live bottom" instead of the raw type name. Hard bottom file 6.7 to 9.2 MB (0.76 to 1.17 MB as sent), and it only loads when the layer is on. Built by `tools/add_wfs_hardbottom.py`, which refuses to run twice. **Guana Lake ramp** (GTM Guana River Dam, Lake Access, 10 HP max) stays in Best ramp as an inshore lake ramp, but no longer gets a route to the ocean. Its card now warns that it launches above the dam with no way to the river, ICW or ocean, and points to the River Access Ramp next to it. That River Access Ramp no longer counts lake spots it can't reach through the dam. `build_ramps.py` keeps this on rebuilds (`no_sea_route`, `near_box`, `small_boats` in `ramp-extras.json`). SW v55-gulf-livebottom-1. Why: the Dec 21 content back-check found the Gulf live bottom built but never added to the app, and the routing grid couldn't see the Guana dam. Samuel said to merge the live bottom and keep Guana Lake as an inshore oddity.

### 12:50 PM — App knows it's already installed ([#78](https://github.com/samhawkins29/hotspot-fishing-map/pull/78))

the app manifest now lists itself and its future Google Play version under `related_applications`, so the Install button (#73) can ask Chrome or Edge whether the app is already installed (`navigator.getInstalledRelatedApps`) and stop offering Install when you open the site in a browser tab on a computer or tablet that already has it. Works in Chrome and Edge 140 or later on Windows, Mac and ChromeOS, and Chrome 84 or later on Android. `prefer_related_applications` is false, so the browser still offers the web install rather than sending people to the store. Checked by `node dev/store-check.mjs`. SW v57-installed-1. Why: the offline thread found that on desktop the app couldn't tell it was already installed when opened in a browser tab; Samuel asked (Dec 21) for every gap to be fixed.

### 12:41 PM — How to tie the knots ([#72](https://github.com/samhawkins29/hotspot-fishing-map/pull/72))

How to tie the knots (2026-12-21): tap a knot or crimp on any rig drawing (Trip prep and Guides) and the card now has **How to tie**, which folds out the Rig Book's step-by-step knot drawings with one sentence per step and the knot's sources. 19 knots: uni, Palomar, improved clinch, Trilene, snell, loop knot, FG, PR, uni-to-uni, no-name, Albright, cat's paw / wind-on, Bimini twist, dropper loop, surgeon's loop, loop-to-loop, bowline, haywire twist and crimping. 152 of the 457 joints in the drawings name a knot that now opens its guide. Where a rig doesn't name the knot (115 joints), the card offers one that works there and says so plainly: a uni knot to a hook, swivel or lure; a crimp instead on mono or fluorocarbon from 100 lb and any line from 150 lb; an FG knot from braid to a leader; a uni-to-uni only between two lines up to 60 lb and no more than 2.5 times apart; a haywire twist for single-strand wire and a crimp for cable (seven-strand) at a hook or swivel; an Albright from mono or fluoro to single-strand wire. Snaps and clips get none, and nothing is suggested at dropper loops, for braid to wire, anything to cable, or across big line-size jumps (those want a swivel, wind-on or Bimini). The crimp guide now ends with trimming the tag (flush on cable) instead of melting it, and says aluminum sleeves are for mono only, brass or copper on cable (aluminum corrodes against steel cable; Salt Water Sportsman, LeaderTec, The Tackle Room); on cable the card repeats that. The Albright guide is new in the Rig Book. The drawings follow the Day, Night and Sunlight looks and work offline. New file `data/rig-knots.json`, copied from the Rig Book by `tools/import_rigbook.py`; `dev/rig-art-check.mjs` now checks every knot step draws, named knots open their own guide, and every suggestion fits its joint (no haywire on cable, no uni on heavy mono, no uni-to-uni across a big jump). Back-checked by an independent agent; its fixes (strands drew dotted, haywire offered on seven-strand wire, uni offered on 150-300 lb mono, uni-to-uni across big size jumps) are in. SW v56-knots-3. Why: the gap list from the rig drawing work said knots were explained but not drawn; Samuel asked to fix all gaps (Dec 21).

### 12:40 PM — Ready for Google Play and Windows ([#76](https://github.com/samhawkins29/hotspot-fishing-map/pull/76))

groundwork to put the app in the Google Play store (Android) and the Microsoft Store (Windows), and to install it on a Windows PC today. On Windows the app already installs from Chrome or Edge (address bar install icon) into the Start menu with its own window, working offline; the in-app Install button comes with the offline update (#73). Sharper app icons (redrawn at 192, 512 and 1024 px, plus Android "maskable" versions so the launcher can crop them round without cutting the rings) and a 512 px Play store icon. The app's manifest now has a fixed id, language and categories (Sports, Weather, Travel; not Navigation). New stand-alone **Privacy Policy** page (`privacy.html`) for the store listings: the same list as terms section 7, plus notes for the Android and Windows versions (location only while in use, no background location, how to delete data); terms section 7 links to it. `store/user-site/` holds the files for a separate `samhawkins29.github.io` repo that proves to Android the app owns the website, so the Play app opens full screen with no address bar. New `docs/STORE.md`: how the store apps work (thin wrappers around this site, built with PWABuilder), every store setting and answer (listing fields, content rating, target audience, data safety, location), what changes when the $9.99 monthly subscription ships (Play billing rules, account deletion, terms rewrite), and the steps only Samuel can do. New `node dev/store-check.mjs`, `tools/build_store_assets.py`. SW v51-store-1. Why: Samuel asked (Dec 21) to prepare the app for launch on the Android app store and to make it downloadable on Windows as a desktop app.

### 12:39 PM — Sizes for Rig Book rigs ([#74](https://github.com/samhawkins29/hotspot-fishing-map/pull/74))

fourteen Rig Book rigs now have the Size drop-down in Trip prep and Guides. Each size is a matched set, so the hook, leader, line, weight and hardware change together, and a line under the drop-down says whose setup it is; a set that fills gaps from other sources says "combined" and names each one. The rigs: the Gulf knocker rig (light for triggers and beeliners, snapper and gag, heavy from Florida Sportsman's Top 10), the 130 ft red snapper sliding-sinker rig (Capt. Hardin's shallow rig, 100 ft, 150 ft in current), the heavy Carolina amberjack rig (Tobler's heavy mono, braid and fluoro, big baits), Whitaker's marlin lure rig (smaller lures, big lures, Toney's heavier spec with his 10/0-11/0 hook), Goodwin's grouper rig (pilchards or pinfish), the amberjack speed jig (JYG Pro, The Tackle Room, Florida Sportsman), the tarpon crab float rig (clear water, standard), the popping cork (Florida Sportsman, FS Top 10, clear water, bull reds), the redfish crab Carolina rig (Capt. Gray, Woodward's short leader), the sheepshead fiddler rig (St. Augustine, heavy structure, Salt Strong), the Keys mutton long leader (Nelson's light fluoro), the Keys bonefish shrimp rig (Stanczyk's braid version), the skirted ballyhoo (sailfish, standard) and the deep-drop chicken rig (tilefish, snowy grouper, blueline; the dropper hooks change too). The first choice is always the rig as written ("Full range"). Every number comes from that rig's own Rig Book text; swivels that change are matched from the Rig Book's chart to one rated above the heaviest line, and crimp sleeves to the leader. The pick is saved on the device and shows in the print sheet and pack list. Also fixed: three Rig Book swivels rated below the line they hold (the redfish crab rig's, under its 30-50 lb braid; the deep-drop snap swivel, under its 150-200 lb backbone; the snook Jupiter rig's lower swivel, under its 80 lb spacer) and five swivels whose chart example was rated only equal to the line now step up one size (trip prep heavy knocker and live tarpon rigs; Rig Book blackfin diamond jig, flutter jig and snook rigs), and the Whitaker crimp sleeve now covers the whole 300-550 lb leader range. The sizes are added in the Rig Book (`sizes` in its rigs.json, shown there under "Sizes people run") and copied by `tools/import_rigbook.py`; `dev/rig-art-check.mjs` checks all 49 size sets (each number with its unit in the rig's own text, swivels rated above the line, sleeves charted for the leader, order). Back-checked by an independent agent; its fixes are in (a tarpon set that used a live-mullet leader on the crab rig was removed, mixed-source sets are now labeled, notes that no longer fit a set are dropped, stricter check). SW v54-rbsizes-2. Why: the gap list said Rig Book rigs had no size options; Samuel asked for size drop-downs on the rigs and to fix all gaps (Dec 21).

### 12:38 PM — Three Rig Book rigs fixed ([#68](https://github.com/samhawkins29/hotspot-fishing-map/pull/68))

the rig check from #67 found hardware that didn't match the line, fixed in the Rig Book ([Rig-Book #3](https://github.com/samhawkins29/Rig-Book/pull/3)) and re-imported. **Whitaker marlin lure rig:** swivel now rated at least 550 lb to match the 300-550 lb leader (Rosco 6/0 roller, 600 lb, from the swivel chart; Whitaker's 300 lb kept in the notes). **Bull red three-way rig:** three-way now rated at least 80 lb to match the 80 lb leader (Woodward's 70 lb kept in the notes). **Samuel's slow pitch jig:** twin assist hooks now hang from the head of the jig, with an optional second pair on the tail (Ocean's Legacy: top and bottom twin assists for slow pitch); the Slow pitch guide says the same. The rig check now allows tail assist hooks below a jig when they're labeled as tail hooks. SW v53-rigbookfix-2. Why: Samuel asked (Dec 21) to fix every problem found; these were the three the rig check flagged.

### 12:36 PM — Satellite layers keep working when NOAA's main server is empty ([#71](https://github.com/samhawkins29/hotspot-fishing-map/pull/71))

Satellite layers keep working when NOAA's main server is empty: since Dec 18, NOAA CoastWatch's main data server has been up but empty, so chlorophyll was stuck on Dec 18 and the Gulf Stream on Dec 19. **Chlorophyll** now falls back to the same NOAA-20 satellite chlorophyll from NOAA's other server on the same site (STAR THREDDS), which is still updating (Dec 19 now; values match the old copy cell for cell). **Gulf Stream** now falls back to NOAA AOML's own copy of the same satellite current data. **A hanging NOAA server can't stop the update any more**: each server check is 2 tries of 25 seconds (a hung server used to cost about 6 minutes per dataset), a missing dataset isn't retried, a server that times out or says it is down (502/503/504) is skipped for the rest of the run, the THREDDS backup is only used when the main server has nothing recent and gives up after 90 seconds, and the job stops starting downloads and caps every wait at 20 minutes, so the site always gets whatever did download (on Dec 20 one hung server cancelled a whole update). **Gap fill takes the newest reading for each spot** (water temp, single pass and chlorophyll; a next-day image only fills spots nothing else covers): before, a 2-day-old cloud-free blend filled every gap first, hiding fresher clear readings kept from the last update. The hourly satellite list also keeps one file per hour now (some hours had two). **Honest water temp label**: when most of the map is older readings because of cloud, the top label says so, for example "SST: 99% from older readings (clouds), about 2 days old · newest 8 h old", instead of "Latest hourly · 8 h old". The app also checks for a new data update every 30 minutes while it stays open on screen (before, only when opened or woken up). Terms credits and docs/DATA-SOURCES.md updated. SW v52-noaa-fallback-1. Why: Samuel (Dec 21) asked how to fix the empty NOAA main server problem after the data back-check found it (buoys read 1-8 F colder than the map near shore, chlorophyll 3 days old, deploys lost to a hanging server). Break line ages and hot spot confidence for old water temps are handled in the hot spot thread.

### 8:55 AM — Rig drawings you can tap ([#67](https://github.com/samhawkins29/hotspot-fishing-map/pull/67))

every rig in Trip prep and Tools > Guides is now a clean drawing, top (rod end) to bottom, with each part's name and size beside it, in Day, Night and Sunlight colors. **Tap any part** (hook, leader, swivel, sinker, crimp, bead, skirt, jig, bait, float, light) **or any knot** and a card says what it is, why it's used, a tip, how it's tied to the part above and where that comes from; Part above / Part below step through the rig. Rig Book rigs also show the Rig Book's own "why it's on this rig" note. All 38 trip prep rigs got a drawing for the first time (they were text only). **Size drop-down**: the 7 rigs with size options (chicken, knocker, grouper slider, fish-finder, deep-drop, surf, live-bait flat line) have "Size [Light ▾]" above the drawing; each option is a whole matched set (main line, sinker, swivel, leader, hook, crimp) in the order it sits on the line, and the picture redraws: hooks and weights get bigger or smaller and the line thicker or thinner. Swivels with no rating in the source are matched from the Rig Book's sourced swivel chart to at least the heaviest line tied to them, and crimps get the charted sleeve for the leader (marked "matched from chart"). New check `node dev/rig-art-check.mjs` fails on unexplained parts, numbers not in the sources, swivels rated under their line, wrong crimp sleeves, crimps on single-strand wire, parts out of order (anything but bait or a stinger below a hook, sinkers and swivels in the wrong spot) and size ladders that step down. It also found 3 things to look at in the Rig Book (shown as drawn, not changed here): Whitaker marlin rig swivel 300 lb on a 300-550 lb leader, bull red three-way 70 lb on an 80 lb leader, and the slow pitch jig with its assist hooks below the jig. New `js/rig-art.js`, `css/rig-art.css`, `data/rig-parts.json`, `data/rig-sizing.json` (copied from the Rig Book by `tools/import_rigbook.py`, which now also brings each part's why note); the old copied Rig Book drawing code (`js/rigbook-diagram.js`) is gone. Dev page `dev/rig-art.html`. SW v50-rigart-1. Details: docs/TRIP-PREP.md, "Rig drawings you can tap". Why: Samuel (Dec 21) asked for better rig images where you can pick a piece and it tells you what it is and why it's used, drop-downs that change the image to the different sizes people run, and matched terminal tackle so hooks and hardware never end up on the wrong leader or line.

## 2026-12-20

### 8:00 PM — Tighter Layers panel ([#66](https://github.com/samhawkins29/hotspot-fishing-map/pull/66))

Tighter Layers panel (2026-12-20): the Layers panel has about 20% less empty space. Same font size, but each row is shorter (68 to 54 px on the tablet in landscape, 66 to 53 px upright), the checkboxes are smaller (46 to 37 px), the fish filter bubbles (All, Offshore blue water, Reef / bottom...) are smaller (60 to 48 px tall, less side padding), and the gaps and indents around them shrank to match. About 25% more layers fit on screen without scrolling. Rows are still bigger than the 44 px tap minimum. Only the Layers panel changed; Tools, Maps, Search and the rest keep their sizes. SW v49-tightlayers-1. Why: Samuel (voice, Dec 20) said the Layers panel had too much white space and asked to shrink the checkboxes, filter bubbles and spacing by about 20%, keeping the font.

### 4:53 PM — Fishing guides and rig sizes ([#62](https://github.com/samhawkins29/hotspot-fishing-map/pull/62))

Fishing guides ([#62](https://github.com/samhawkins29/hotspot-fishing-map/pull/62), builds on the Guides page from the live bait guide PR): seven new guides in **Tools > Guides**, in plain words with sources: **Ways to fish** (a table of the main styles, what each is, which fish, where, with links to each guide), **Slow pitch jigging** (why almost every reef fish hits it, rod/reel/line/leader/assist hooks, a jig weight by depth table, step-by-step how to work it, fighting fish, Samuel's 300 g rig), **Jigging styles compared** (speed, flutter, slow pitch, casting jigs, bucktails), **Bottom fishing** (anchor or drift, how to anchor up-current on a spot, the drift check and stop-and-drop, the rigs and bait, releasing fish with a descending device), **Deep dropping**, **Trolling and slow trolling** (standard, high-speed wahoo, live bait slow troll) and **Kite fishing**. Sources: Salt Water Sportsman, Sport Fishing, Florida Sportsman (Key West, Islamorada, Sarasota and Jacksonville captains), In The Spread, FWC and UF/IFAS. No size, bag or season limits in any guide; each ends with the FWC/NOAA rules block. Each fish in Trip prep now has **How-to guides** buttons that open the guides that fit it (red snapper: bottom fishing, slow pitch, live bait). Rig Book import now drops FishTrack links from rig sources (3 rigs), per the free-public-data rule. **Rig sizes**: the main bottom and bait rigs in Trip prep (chicken/dropper rig, heavy knocker, sliding-sinker grouper rig, Carolina/fish-finder rig, deep-drop rig, surf dropper, live-bait flat line) now have size buttons, such as Light / Standard / Heavy, Hand crank / Electric / Heavy current, or Small bait / Big bait / Amberjack. Each size changes the hook, leader, line and weight together, says what it's for, and starts on the size that fits the fish (sea bass get the light dropper rig with 1/0-2/0 hooks, 30-40 lb mono and 2-4 oz; red snapper the 6/0-9/0 knocker on 60-80 lb). Your pick is remembered on the device for that fish and shows in the print sheet and pack list. Sizes come from Florida Sportsman, Salt Water Sportsman, In The Spread and the Rig Book's sourced rigs. SW v48-rigsizes-3. Why: Samuel asked (voice, Dec 20) for rigs you can change by hook size, with the matching line and weights, because not everyone fishes the same rig. Guides why: Samuel asked (voice, Dec 20) to explain slow pitch jigging, bottom fishing, the jigging styles and the main kinds of fishing in the app.

### 4:35 PM — Guides, starting with live bait ([#63](https://github.com/samhawkins29/hotspot-fishing-map/pull/63))

New **Tools > Before you go > Guides** sheet that lists how-to guides, one file each in `data/guides/`, with jump-to chips, folded sections and pickers that remember your area and fish. First guide: **Live bait: catch it, keep it, use it**: an honest science check of whether live bait really is the best method (partly: it wins some catch records, ties or loses others, catches smaller fish in one controlled test, and kills more released fish; 9 studies and agency reports cited), when to use it and when not, what to look for (birds, flickers, sounder marks, structure), where bait is in each of the 7 areas by season and how far out to start, sabiki and cast net how-to (hook and net sizes), traps, keeping bait alive, which bait for 18 target fish with rigs from trip prep and the Rig Book, hooking, and FWC bait rules (license, cast net size and species, unregulated limit, Keys sanctuary, live FWC rules for mullet, blue runner, croaker and spot, with the confirm-with-FWC note). Check `dev/guides-check.mjs`; docs `docs/GUIDES.md`. The Rig Book thread adds its fishing-style and jigging guides on the same format in its own PR. SW v47-livebait-4.

Why: Samuel wanted a big in-app section on catching and using live bait, and wanted to know if the science backs up live bait as the most effective method.

### 4:31 PM — Captain tips cross-checked ([#61](https://github.com/samhawkins29/hotspot-fishing-map/pull/61))

Captain tips cross-checked ([#61](https://github.com/samhawkins29/hotspot-fishing-map/pull/61), 2026-12-20): Trip prep now has about three times as many captain tips that pass the zero-trust grade: 211 of 465 (was 77), and 35 for NE Florida in December (was 14). Every captain tip was read against the app's science (`hotspot-rules.json`, `tackle.json`, trolling library, species files) and against the other captains and forum tips. Captains who independently say the same thing are now linked (for example #3-4 wire for kings, cobia showing up around 68-70 F, incoming tide for reds, fluorocarbon first and wire only after cut-offs for blackfin), and 74 tips cite an FWC, NOAA, Sea Grant, UF/IFAS or peer-reviewed page that backs them. A second strict audit removed 159 of 356 links that were only loosely related; captains in the same article are never counted as independent, and the grader now also treats two tips citing the same web page as one article (`tools/grade_tips.py`). Jorgensen's tiger-shark rig with a J hook is now hidden (FWC requires circle hooks for sharks with natural bait). 19 leads for the rules back-check (Panhandle fall blackfin, NE winter cobia on deep wrecks, shallow Gulf sea bass, SE summer sailfish, wahoo troll speed wording, a J-hook daytime swordfish rig for tackle.json) are in docs/expert-tips-research/2026-12-20-crosscheck-leads.md; nothing in the scoring changed. SW v44-tipcheck-1. Why: Samuel picked zero trust for captains (Dec 20), which left only 77 captain tips showing; he said Ok to cross-checking them so honest ones pass.

### 4:30 PM — Water temperature fills the whole map again ([#65](https://github.com/samhawkins29/hotspot-fishing-map/pull/65))

On Dec 20 NOAA's main CoastWatch data server (coastwatch.noaa.gov ERDDAP) stopped serving every dataset, so the 2-hour job could only use the last 12 hours of GOES satellite readings. Under the clouds there was nothing to fill the holes with, and the map showed only patches off Georgia and north Florida with bare water off Jacksonville and south. Now the job (1) tries each NOAA dataset on the West Coast CoastWatch server too, (2) fills cloud gaps from NASA JPL's MUR cloud-free water temperature (1 km, about a day old, free public data on NOAA CoastWatch ERDDAP) when the NOAA Blended product can't be reached, and (3) as a last resort keeps the previous run's clear readings (up to 7 days old) with their real age. Tap still shows each spot's age, and the top label now says how old the filled gaps are ("SST: Latest hourly · 2 h old · gaps 34 h old"). The straight line near Sapelo Island is the north edge of the app's data box (31.5 N), not a bug. Terms credits and docs/DATA-SOURCES.md updated. SW v43-sstfill-1.

Why: Samuel's tablet showed the water temp layer covering only part of the area on Dec 20.

### 4:27 PM — Tools and views turn back off cleanly ([#64](https://github.com/samhawkins29/hotspot-fishing-map/pull/64))

Tools and views turn back off cleanly ([#64](https://github.com/samhawkins29/hotspot-fishing-map/pull/64), 2026-12-20): turning a tool or a map view off now puts back what it turned on, and leaves alone anything you had on before or changed yourself since. **Trolling route**: turning it on from Tools still turns on wahoo hot spots when no fish is picked; turning it off (Tools or Layers) now takes wahoo and the hot spots back off. Its line settings stay as you set them. **Map views** now work like a switch: the view that's on says "On · tap to turn off" on its card and lights up its pin on the bar (and shows ON in Search); tap it again and the layers, fish and base map go back to how they were before the view (the map doesn't move). **Best ramp**: Clear on the ramp banner now also puts back the fish you had showing before "Show on map". **Follow me**: if it turned GPS on, turning Follow me off turns GPS back off (dragging the map still just stops following and keeps GPS on). Checked the rest: Temperature breaks, Measure, Fish on!, Before you go, rules, GPS, Sun mode and Keep screen on only ever change themselves. Temperature breaks' on/off code is fine; how they look depends on the water temperature data, which another fix covers. New `js/restore.js`, `node dev/toggle-check.mjs`. SW v42-toggles-1. Why: Samuel (voice, Dec 20) turned the trolling route off in Tools and the layers it had turned on stayed on; he asked that every Tools/Views toggle turn off everything it turned on.

### 1:18 PM — Rig Book rigs in Trip prep ([#60](https://github.com/samhawkins29/hotspot-fishing-map/pull/60))

Each fish in Tools > Before you go > Trip prep now has a **From the Rig Book** section with up to 3 rigs from Samuel's Rig Book app: the rig drawing (same picture as the Rig Book), every part top to bottom with line test, leader length, weight and hook size, the knots, who it's from (Samuel's own rig or the captain), notes, where sources differ, source links, and a **Step through in Rig Book** button that opens the hands-free step-by-step card. Samuel's own rigs come first (NE wahoo: his High-speed wahoo, then the Nomad DTX). 38 of the Rig Book's 61 rigs are fished in Florida waters and come in, covering 48 fish; Gulf rigs show on the Gulf side, South Atlantic rigs on the east coast, Keys rigs in the Keys and Southeast. Northeast, Mid-Atlantic, Pacific and Bahamas-only rigs stay out. Samuel named the fish for his two rigs that had none: the Nomad DTX is for wahoo and kings, and the slow pitch jig is a blanket rig for almost any reef or bottom fish (it draws reaction strikes), so it shows for 27 fish: the snappers, groupers, jacks, triggers, porgy, sea bass, grunts and hinds, plus kings, blackfin and cobia (not goliath, lionfish, hogfish, spadefish or the deep-drop fish). The print sheet gets one line per rig and the pack list includes them. The import (`tools/import_rigbook.py`) is re-run whenever the Rig Book changes; it drops any size, bag or season limit text (two cobia sentences), and `dev/tackle-check.mjs` now checks every Rig Book rig. SW v41-rigbook-1. Details: docs/TRIP-PREP.md. Why: Samuel added the Rig Book repo to this project to fold its rigs and drawings into trip prep. (Bonita-Tubes was looked at only, not brought in, per Samuel.)

### 1:15 PM — Changelog cleanup

Removed leftover merge-conflict lines from the top of this file (the #55 and #56 lines were already moved under 1:05 PM). No app change. Why: merging #57 carried the marker lines in by mistake.

### 1:10 PM — Forum, club and shop tips with trust grades ([#57](https://github.com/samhawkins29/hotspot-fishing-map/pull/57))

Trip prep now shows up to 2 **"What local anglers report"** lines per fish, with a grade letter and a source link, from a new `data/community-tips.json`: 96 tips paraphrased from the Jacksonville Offshore Sport Fishing Club's public newsletters, NE Florida Marlin Association and JOSFC columns in Coastal Angler, West Palm Beach Fishing Club magazines, Strike-Zone Fishing and Kingfish Zone how-to pages ("Wahoo Zone" is Strike-Zone's online wahoo shop, with no reports), and Florida trips on the TigerDroppings forum. Zero trust: every tip and poster starts at grade F, and a new `tools/grade_tips.py` gives points only for checks (fits the app's depth, temperature and season science; agency or peer-reviewed support; independent anglers or captains saying the same; later the catch log), takes points for pushback, old info and sellers talking about their gear, and carries each poster's grade into their other tips. Only tips with 40+ points that aren't disputed are shown (36 of 96 today). The same zero-trust grades now apply to captain tips too (Samuel's pick on Dec 20): "What the captains say" shows only captain tips graded C or better, with the grade, so it shows fewer tips (14 for NE Florida in December, down from 97; 77 of 465 captain tips usable) until more captain tips are back-checked. Sites whose robots.txt or terms forbid reuse were not read and are listed with the reason: The Hull Truth, CyberAngler, CharlestonFishing, StripersOnline, Pensacola Fishing Forum and other TollBit-gated forums, Facebook groups (likely where "Wahoo Junkies" is); the Florida Sportsman forum is gone. New `tools/check_community_tips.py`. Terms credits updated. SW v40-angler-tips-3. Details: docs/TIP-TRUST.md. Why: Samuel asked (voice, Dec 20) for Jacksonville and Florida knowledge from Strike Zone, Wahoo Zone, fishing clubs and forums, turned into source-linked tips per poster with a trust grade and use/don't-use flag that starts at zero and rises only when checked against data.

### 1:05 PM — Magazine captains for every Florida city ([#56](https://github.com/samhawkins29/hotspot-fishing-map/pull/56))

The captain tips library grows from 211 to 465 tips and from 34 to 73 captains, with every Florida city now covered. New tips come from captains who write for or are profiled in Florida Sport Fishing magazine, Florida Sportsman's weekly regional forecasts, Keys Weekly and Coastal Angler: Amelia Island wahoo (live-bait and high-speed rigs with wire, leader and spread numbers) and Jacksonville cobia timing from Capt. Tim Altman, NE Florida winter sea bass, St. Augustine and Daytona season calendars, Space Coast kings, cobia and tripletail, Southeast kite and slow-troll sailfish, Keys yellowtail, sailfish and blackfin, and new Naples/Fort Myers, Tampa Bay, Big Bend and Panhandle captains. Each tip is paraphrased with a link, and each was checked against the app's depth and season numbers: 63 agree, 159 are gear or technique detail the scoring doesn't cover, 19 differ (marked with a note for the monthly back-check), 13 not checkable yet. No size, bag or season limits were copied. Trip prep shows the new tips automatically. Research notes: docs/expert-tips-research/. SW v39-captaintips-3. Why: Samuel asked (voice, Dec 20) to add the big-name Florida Sport Fishing captains, read their articles, and mine local captains region by region. YouTube captions are blocked from the cloud, so video transcripts are the next step, run on his computer.

### 1:05 PM — Captain Mike Genoun's tips; Blake Rigby shown ([#55](https://github.com/samhawkins29/hotspot-fishing-map/pull/55))

Samuel's "Captain Mike" is Capt. Mike Genoun of Marathon, founder of Florida Sport Fishing magazine and host of Florida Sport Fishing TV. Added him to the captain tips library with 13 tips from his own articles: yellowtail chumming (about a 7-lb block an hour, move if the slick won't drift), a free-line rig (4000 spinner, 20-lb braid, 8 ft of 20-lb fluoro, 3/0 short-shank) and knocker rig (1/4-2 oz egg sinker), Ponce Inlet mangrove snapper (8-ft grouper rod, 30-40 lb mono, fish-finder rig with 6-10 ft of 20-80 lb fluoro by water clarity, sardines first, anchor up-current, 70-90 ft, best June-August around the full moon) and party-boat basics. His filmed seminars are listed as sources to watch later. Capt. Blake Rigby's tips now show in Trip prep. SW v38-captaintips-2. Why: Samuel confirmed (voice, Dec 20) who Captain Mike is and asked to keep Rigby in.

### 10:20 AM — Weedlines on cloudy days: last clear image ([#51](https://github.com/samhawkins29/hotspot-fishing-map/pull/51))

When NOAA's newest weed satellite picture is mostly cloud, the map now shows the last clear one instead of nothing, and the top of the map says so in a few words, for example "Weedlines: old image (Dec 16–18) · too cloudy, no new NOAA image". A **More info** button opens the details (which day was cloudy, how much water could be seen, which day is shown, and that weed drifts). The data job walks back day by day, up to 10 days, to the newest day with at least 25% of the Florida box readable, and dates the image by the days it really came from (cloud gaps are filled from up to 2 earlier days). SW v35-weed-fallback-1. Why: Samuel opened the weedlines on Dec 20 and got "too cloudy" for Dec 19 with nothing on the map. NOAA's 1-day picture really was cloud-covered (only 8% of the box readable on Dec 19, 10% on Dec 18, 17% on Dec 17, per the Dec 20 data job log), so he wanted the last usable picture with its date, and the wording "old image, too cloudy, no new image from NOAA", with the details behind a tap.

### 10:13 AM — Top spots close button ([#49](https://github.com/samhawkins29/hotspot-fishing-map/pull/49))

[#49](https://github.com/samhawkins29/hotspot-fishing-map/pull/49) Top spots close button: the Top spots box now has a big X (60 px tap target) in its top right corner that closes it all the way, whether the list is open or folded. A small "★ Top spots" chip stays in the same corner; tap it to bring the box back. The app remembers on this device that you closed it. The numbered rings on the map stay. Works in Day, Night and Sunlight looks. SW v37-topspots-close-1. Why: Samuel (voice, Dec 20) wanted to fully close the Top spots box, even after opening it, without losing a way to get it back.

### 10:12 AM — Before you go: boat checklist and float plan ([#50](https://github.com/samhawkins29/hotspot-fishing-map/pull/50))

[#50](https://github.com/samhawkins29/hotspot-fishing-map/pull/50) Before you go, 2026-12-20: new **Tools > Before you go** section with a **Boat checklist** and a **Float plan**. Checklist: a Quick list (15 main items: drain plug, life jackets and throwable, fire extinguisher, flares, horn, lights, kill switch, papers, VHF/EPIRB, first aid, fuel, bilge, trim down, forecast, float plan) or a 32-step Step by step from home to trailer to ramp to launch to running out and coming home; tap to tick, edit both lists (add, remove, reorder), gear the USCG/FWC require is marked "Required". Float plan: fill in your contact, boat and crew once, the trip fills from the trolling route or the map and from Trip prep; Email it or Text it opens your own mail or messages app with the plan written out (where, when, who, boat, what to do if you're late); "We're back safe" sends the all-clear. No server: nothing is sent unless you press Send. Saved on the device, works offline. Terms privacy updated. SW v36-trip-1. Details: docs/BEFORE-YOU-GO.md. Why: Samuel asked (voice, Dec 20) for a float plan that emails where you're going to someone ashore and an editable pre-departure boat checklist (simple list or detailed sequence), inside this app next to trip prep.

### 10:10 AM — Captain and expert tips library ([#53](https://github.com/samhawkins29/hotspot-fishing-map/pull/53))

New `data/expert-tips.json` with 198 paraphrased, source-linked tips from 33 named experts: Josh Jorgensen (BlacktipH), swordfish captains (Blake Rigby of Venice, Louisiana; Nick Stanczyk; RJ Boyle; Dean Panos; Pat Price; Bob Taute; Bouncer Smith), 16 Jacksonville captains and anglers (Sipler, Cockerham, Eggers, Starling, Dingman, Bump and others), and seminar speakers (Poveromo, Vernon, Jimbo Thomas, Mike Anderson). Each tip has species, region, months, category (rig, tackle, bait, depth, technique...), gear fields, and a back-check status against the hot spot rules (14 agree, 4 differ, 4 conflict, 2 new, the rest queued). New `tools/check_expert_tips.py` checks the file and lists what needs a back-check; docs/EXPERT-TIPS.md covers the schema, credit and permission rules, the captain roster by city and the monthly back-check process. Notes added to the swordfish, wahoo and red snapper files. Not shown in the app yet; the trip prep planner will read it. YouTube transcripts are blocked from the build machines, so tips come from articles, captains' reports, podcast pages and video descriptions.

**Why:** Samuel asked (voice, Dec 20) for a knowledge base of tips from trusted creators and local seminar captains, credited by name, kept in one editable place and back-checked over time.

### 10:09 AM — No footer on the map ([#48](https://github.com/samhawkins29/hotspot-fishing-map/pull/48))

[#48](https://github.com/samhawkins29/hotspot-fishing-map/pull/48) No footer on the map (Dec 20): the always-on line "Fishing aid only. Not for navigation. Terms & privacy" along the bottom of the map is gone, so the map runs to the bottom edge. The line stays on the start screen with the "I agree" button and Terms of Use link, and Settings (gear) now has **Safety note** (opens that start screen again) and **Terms & privacy**. Me keeps its Terms & privacy link; the terms page, route card, ramp cards and every GPX export keep the line. SW v34-nofooter-1. CLAUDE.md and docs/STANDARDS.md updated. Why: Samuel asked (voice, Dec 20) to take the footer off the main screen and keep it on the launch screen and in settings.

### 10:07 AM — Trip prep: tackle rundown for your trip ([#52](https://github.com/samhawkins29/hotspot-fishing-map/pull/52))

New Tools > Before you go > **Trip prep**. Pick the day (tomorrow by default), the area (where the map is) and up to 4 fish, filtered by kind of trip (offshore trolling, reef and bottom, nearshore and beach, inshore and flats) with green/yellow/gray dots for how much each fish is around that month. The app builds a rundown per fish: when they're around, the water temp and depth they like and what they eat; 4-5 things to focus on (including this area and month's technique notes and, for trolled fish, the trolling plan with speed, bottom depth, water temp and timing); rods and reels; rigs to tie with every part (hook size, leader pound test and length, weights) and how to tie and fish each; bait and lures; what else people use; release gear and the FWC gear rules (circle hooks, dehooker, descending device for reef fish; circle hooks and a cutting tool for sharks); and the daily FWC/NOAA rules block with its confirm-in-the-Fish-Rules-app line. Then a pack list (rods, rigs to tie, bait, lures, release gear) and a night-before list picked from the rigs the trip uses. "Print or save as PDF" makes a compact two-column sheet (2 pages for 1-2 fish). Everything comes from the new `data/tackle.json` knowledge base: 85 fish, 38 rigs, 15 rod and reel setups, 37 sources (FWC, FWRI, UF/IFAS, Florida Sportsman, In The Spread, project research), each item marked sourced or "typical" (23 rarely targeted fish are typical-practice only for now). No limits are stored there. When the captain tips library (#53) is in, each fish also shows up to 4 "What the captains say" tips for that area and month with source links, leaving out tips under dispute and captains awaiting your review. The trip is saved on the device for the float plan. Works offline. Checked by `node dev/tackle-check.mjs`. SW v33-tripprep-1. Details: docs/TRIP-PREP.md.

**Why:** Samuel asked (voice, Dec 20) for a way to build out the next day's trip for certain fish and get a page or two on the terminal tackle, hooks, line rigs, rod and reel setups and common variations, pulled from a stored system of information built from scientific data and known methods.

## 2026-12-19

### 11:04 PM — Best ramp for a fish ([#47](https://github.com/samhawkins29/hotspot-fishing-map/pull/47))

[#47](https://github.com/samhawkins29/hotspot-fishing-map/pull/47) Best ramp for a fish: new Tools > **Best ramp for a fish** sheet, same look as Map views. Pick any fish (search box, fish in season first), and it finds the best water for that fish in all of Florida right now (today's satellite water and the season, same scores as the hot spot map), then the boat ramp to launch from: the ramp closest to that water plus the three best trips (good water, shorter run by water, better ramp, washdown). Each card shows the fish score, the run in nm by water and which inlet, lanes, condition, trailer parking, docks, restrooms, lights, fee and hours, washdown, warnings (Nassau Sound bar, Keys bay-side bridges, closures, closed season), and the points behind the rank; "Show on map" turns on that fish and marks the ramp and the spot. "Near the map" limits it to ramps within 50 nm. 530 saltwater trailer ramps from the FWC Florida Boat Ramp Inventory, distances measured over NOAA chart water at ~100 m (`tools/build_ramps.py`); Matanzas Inlet is never used as a way out. Washdown isn't in any free statewide data, so only ramps whose official page lists one get credit, and you can mark ones you know on your device. No ratings are used because no free source allows it. Works offline. SW v32-ramps-1. Details: docs/RAMPS.md. Why: Samuel asked (voice, Dec 19) for a statewide best-ramp finder for any fish, weighing nearness to the hot spots, ramp quality and amenities, with washdown a high priority.

### 10:30 PM — Day, Night and Sunlight looks ([#45](https://github.com/samhawkins29/hotspot-fishing-map/pull/45))

The old navy/orange colors and the yellow-on-black Sun mode are gone. Settings ⚙ now has a **Look** switch with three choices. **Day**: clean white panels, gray text, one blue accent. **Night**: dark gray panels, softer text, and the map itself goes dark: the NOAA chart is inverted and dimmed, photos are dimmed, the water-temp colors are toned down, roads and town names are dimmed, and label halos turn dark so nothing glows in the cockpit. **Sunlight**: black on white with bold text, thick borders and thicker map lines, since a light screen reads better than a dark one in direct sun. The fishing colors (water temp, hot spots, cyan route, magenta ledge, blue Gulf Stream, reef dots) keep the same meaning in all three; only casings, halos and brightness change. Every colored emoji button icon is now a simple line icon that follows the look. The terms page and the Android launch screen follow too. First open picks Night if the device is in dark mode, otherwise Day; anyone who had Sun mode on lands in Sunlight. Colors live in `css/theme.css` (checked by `node dev/theme-contrast.mjs`), map colors in `js/map-theme.js`, icons in `js/icons.js`. SW v31-themes-1. Also themes the catch log and the closed-area labels.

**Why:** Samuel called the old high-vis colors terrible and asked for a proper modern Day mode and a real Night mode that is easy on the eyes on the boat at night, with high contrast kept as its own option.

### 10:26 PM — Phone bottom bar tidy ([#46](https://github.com/samhawkins29/hotspot-fishing-map/pull/46))

On a phone held upright the five main buttons and Me now share the bar's width evenly, the half-hidden "+ Pin" button is gone from the bar ("Pin buttons to the bar" is in the Me menu instead, on every screen), and the Me label lines up with the others. SW v30-phonebar-1.

**Why:** the design thread spotted a clipped "+ Pin" sliver beside Me and a low Me label on iPhone.

### 10:15 PM — Catch log, "Fish on!" ([#43](https://github.com/samhawkins29/hotspot-fishing-map/pull/43))
- **What:** **Tools > Fish on! Log a catch** (or **Log a catch here** on any tap card) logs a fish with one tap on big fish buttons. It saves the species, time and spot (GPS, or the reef, wreck or waypoint you tapped) and fills in the conditions by itself: depth, water temp, chlorophyll, moon, tide, wind, nearest reef or wreck within 1 nm, and the hot spot score the map gave that fish at that spot. Kept/released, count, length and notes are optional; a mis-tap has Undo. Stored on the device, works offline, yellow dots on the map. **My catches** sends a catch file to the shared Google Drive folder, or saves CSV or GPX (GPX carries the not-for-navigation line). `tools/merge_catches.py` merges Samuel's and Ben's files and writes a hot spot check report. New docs/CATCH-LOG.md (record format, Drive workflow, and the open pre-launch item on collecting catches from other users with its privacy and consent questions); terms privacy section updated. SW v29-catchlog-1.
- **Why:** Samuel asked for a quick catch logger so the two of them can check whether the hot spots actually put them on fish; Drive was his pick for the shared log (private, free).

### 10:10 PM — Layer back-check: closed areas, a real wahoo line, closed fish labeled, cleaner weedlines and dots ([#42](https://github.com/samhawkins29/hotspot-fishing-map/pull/42))
- **What:** (1) inshore hot spots drew nothing anywhere on screen when the view
  touched Georgia, Alabama or inland river cells outside every region (Fernandina, Ponce Inlet, Mosquito Lagoon, far west
  Panhandle); those cells are now skipped instead of crashing the layer. (2) The trolling route no longer draws a stray
  line (0 nm, or 80-200 nm to a random break) when no fish is picked, as Samuel's PR 7 rule says. (3) Fish list and Top
  spots card say "Closed to keeping now: release only" for fish whose harvest is closed where you are looking (gag, red
  porgy, tilefish, snook...), from the daily FWC/NOAA rules, or "Closed to keeping in <month>" when planning another month
  from the closed-season calendar; the tap card also shows the month's closed-season note when you plan ahead. (4) The
  Gulf Stream card no longer says "newer downloads failed" when the NOAA current map is its normal 2-3 days old; the
  layer hint says "Latest position" instead of "Today's". (5) Wreck descriptions cleaned: "non-dangerous wreck (test)"
  (333) and "any portion of h" (297, now "hull"). SW v28-layer-backcheck-1.
  Second part (Samuel picked "Top 5 as recommended" on 2026-12-20): (6) hot spots score zero inside federal closed
  areas for the fish each closes, with red dashed outlines and a tap note: North Florida MPA, Oculina Bank closed area,
  St. Lucie Hump, East Hump, Warsaw Hole (snapper-grouper fish), Madison-Swanson and Steamboat Lumps (all but tunas,
  billfish and sharks, all year), The Edges (Jan-Apr), from 50 CFR 622 (`data/closed-areas.json`, `js/closed-areas.js`,
  `dev/closed-areas-check.mjs`). Before, red snapper scored 81 inside the North Florida MPA 61 nm off Mayport.
  (7) Wahoo line: auto length 12-30 nm instead of "fit the view" (it drew 120-200 nm lines), stops ordered one way,
  wahoo stops on or near the ledge, no line when no picked fish has a good spot, out-of-season fish don't set the depth.
  (8) Water temp and chlorophyll fade to about 25% while fish hot spots show, so the two color scales don't blend.
  (9) Weedlines: marks in water under 68 F dropped (estimate; Sargassum is a warm-water weed) and images under 25% clear
  are not shown or scored, with "too cloudy" on the label. (10) Structure dots from zoom 9; 1,423 wrecks and
  obstructions that are always dry, awash, or on land/in rivers without chart depth are not drawn (`hide: 1`).
- **Why:** Samuel's captain-style back-check of every map layer (findings in project files
  hotspots/layer-backcheck-2026-12-20/) found these as clear bugs that send people to the wrong place or hide good water.

### 10:05 PM — Left rail like the Claude app, search everything, pins, bigger buttons on the tablet ([#44](https://github.com/samhawkins29/hotspot-fishing-map/pull/44))

The top bar is gone. A narrow rail of icon buttons runs down the left side like the Claude app: Search, Maps, Layers, Views (out of Tools into its own button), Tools, your pinned icons, a "+" to pin more, and Me at the bottom (your GPX waypoints, saved views, terms). Each opens its panel beside the rail. The coordinates moved into a small blue box at the top right (lat and long on their own lines, then speed, heading and depth; tap it to start GPS), with a ⚙ settings gear next to it (GPS, Sun mode, keep screen on, and a slot for the coming Day/Night switch). New **Search** finds fish, layers, tools, views, inlets and towns, named reefs and wrecks, and your waypoints in one box. **Pins**: + on the rail, + on each view card, or 📌 beside a search result gives a view, tool, fish or layer its own rail button (up to 8, saved on the device). Sizes now step with the screen: tablet landscape gets 60 px buttons, 68 px menu rows and 19 px text; tablet portrait a little less; phones keep today's sizes, and on a phone held upright the rail becomes a bottom bar. All sizes and colors are CSS variables so the Day/Night theme work can restyle everything. SW v27-rail-1.

**Why:** Samuel asked for bigger buttons and text on the Tab S11 in landscape, sizes that adapt to the screen, and a Claude-app-style left rail with search and pinning instead of the top bar.

### 10:40 PM — Roads and towns on land ([#36](https://github.com/samhawkins29/hotspot-fishing-map/pull/36))
- **What:** The empty land on the chart now shows interstates, toll roads, US highways and state roads (labeled I-95,
  US 1, A1A, SR 16, Turnpike) and town names. Big cities show when zoomed out to the whole state; smaller towns, then
  census places like Key Largo and Ponte Vedra Beach (zoom 9), then communities like Mayport and Tavernier (zoom 11)
  appear as you zoom in. Roads are muted slate grays with a white edge so they read clearly but never compete with the
  colored fishing layers, and reef, hot spot and break labels always win over town labels. Sun mode makes roads
  darker and thicker and town names bigger. On by default as "Roads and towns" in the Maps menu, with an on/off switch.
  Town names that fell in the water (city limits that run offshore, like Jacksonville Beach 0.6 nm out, or St.
  Augustine in the Matanzas River) are moved to the nearest land using TIGER water areas. Shore communities the NOAA chart
  already prints (Mayport, East Mayport) hide at zoom 13 and closer on the chart base, where the chart's harbor view names them; they always show on the satellite base.
  The beach road where US 90 Alt shares 3rd Street in Jax Beach is labeled A1A. The data is one prebuilt file (`data/land.json`, about 180 KB over the wire) saved for offline use with the
  rest of the app. New builder `tools/build_land.py`. SW v26-land-1. Terms section 8 credits FDOT and USGS.
- **Why:** Samuel said the land areas on the nautical chart look empty and wanted highways, major roads and town
  names there so people feel oriented to exactly where they are. Sources are the state's own FDOT road records and
  USGS GNIS (public domain); Census TIGER and other road services were blocked from the build machine, and
  OpenStreetMap tiles were skipped to stay with government data. A second review checked the style and the data:
  it found duplicate "Saint/St." town labels, campground and trailer-park names, and land labels that could hide
  reef labels near shore, all fixed before the PR. A captain-view map check then found town names in the water and
  names repeated from the chart; Samuel chose to fix those before merging.

### 9:35 PM — Clean shorelines on rivers, ICW and lagoons; inshore spots in narrow channels ([#41](https://github.com/samhawkins29/hotspot-fishing-map/pull/41))
- **What:** Water temperature, chlorophyll, sargassum, hot spot, cobia band and depth colors are now cut to the real shoreline, so their coarse 2 km squares no longer spill over land along the St Johns, the ICW, Mosquito Lagoon, the Indian River and every other shore. The cut uses a new water outline built from NOAA chart land, depth, river, lake and canal areas (`data/water/`, ~0.6 MB, `tools/build_water_mask.py`, saved for offline use on install). Inshore hot spots now also cover charted waterways the old grid skipped: channels narrower than a cell (the ICW land cut from Pablo Creek to Palm Valley, marsh creeks around Sisters Creek and Fort George) and charted river and canal areas, about 57,000 more cells statewide (inshore grid rebuilt with today's FWC and NOAA data). Fixed a page error when the inshore layer was scored in a view that reached into Georgia. SW v25-water-outline-1.
- **Why:** Samuel said the inland waterway mapping looked bad; the satellite and hot spot squares smeared over land in the rivers and lagoons, and the ICW south of Pablo Creek had no inshore spots at all.

### 9:30 PM — Map views: one tap sets up the map for how you're fishing ([#39](https://github.com/samhawkins29/hotspot-fishing-map/pull/39))
- **What:** New **Map views** row at the top of Tools. Presets: Troll for wahoo, Troll blue water for mahi, Kingfish nearshore, Bottom fish the reefs, Inshore (sheepshead, flounder, trout), Cobia run, and Just the chart. Each sets the base map, which layers are on and which fish the hot spots show; the reef and inshore views pick the fish in season where the map is. Save your own view (base map, layers, fish and map spot) by name; saved on the device, works offline. Every view has an Undo. Layer choices follow the hot spot rule weights (docs/VIEWS.md). SW v24-views-1.
- **Why:** Samuel asked for a Views item in Tools that shows people how to set up the map for each kind of fishing, plus saved custom views.

### 9:25 PM — Top bar: just Maps, Layers and Tools menus plus your coordinates ([#38](https://github.com/samhawkins29/hotspot-fishing-map/pull/38))
- **What:** the top bar is now just **Maps**, **Layers** and **Tools** dropdowns plus the coordinates readout. Maps holds the base map choice (NOAA chart, Satellite, Today's NASA pass) with the "Chart on top" slider, and will pick up Roads and towns when that layer merges. Layers is the same layer and fish panel, minus the base map picker. Tools holds Temperature breaks, Trolling route, Save route as GPX (opens the route card at its Save buttons, with the terms line), Measure, GPS, Follow me, Sun mode, Keep screen on, Load my waypoints (GPX) and the Fishing rules reminder; a dot on Tools shows something in it is on. On phones the three buttons show an icon over a short label so the coordinates keep room; in tablet portrait the coordinates wrap to two lines instead of cutting off. Replaces PR 24's partial Tools menu, which was closed unmerged (its water-temp chip and default changes were not carried over). SW v23-three-menus-1.
- **Why:** Samuel's screenshot showed a crowded bar (Layers, coordinates, Breaks, Route, Measure, GPS, Follow, Sun) and he asked for exactly three menus with only the coordinates beside them.

### 9:20 PM — Wahoo line settings: one-tap ⚙, real Home port off, short lines that work ([#40](https://github.com/samhawkins29/hotspot-fishing-map/pull/40))
- **What:** a ⚙ button now sits on the route card's top row, so Line settings open in one tap (before, you had to open the card and then find the menu). "Show run out from port" became **Home port On/Off**: Off now really plans without the port, picking the best water on screen with no run out and no "Start near" (before, it only hid the dashed line and still bent the line toward the inlet). A short line length now finds 2+ stops close together instead of showing "1 stop · 0.0 nm" (and runs straight, with a note, when it's too short for S-turns), the Stops slider starts at 2, and a single spot says plainly that there's no line (GPX is off for it). With Home port off the line no longer re-plans as the boat moves. "Start near: My position" with no GPS fix says it is using the nearest inlet. The card no longer redraws while a picker is open or a slider is held, which could close the Android picker before the choice landed. Defaults unchanged. SW v22-route-settings-1.
- **Why:** Samuel said the wahoo line still didn't let him use all the toggles discussed; turning off the home port and just taking the line was his original ask for PR 19.

### 8:05 PM — Water temp slider moves into the Layers menu ([#37](https://github.com/samhawkins29/hotspot-fishing-map/pull/37))
- **What:** The floating "Temp" see-through slider over the map is gone. Under Layers > Water an Opacity slider now sits right under "Sea surface temperature" (and under Chlorophyll when that is on) and hides when the layer is off. The SST age label stays on the map. SW v21-temp-slider-1.
- **Why:** Samuel saw the slider floating over the map on his tablet and wanted it in the Layers menu under the temperature layer.

### 8:00 PM — Keep the last good satellite image ([#35](https://github.com/samhawkins29/hotspot-fishing-map/pull/35))

Keep the last good satellite image (PR pending): when a NOAA download fails, every satellite layer (water temperature, chlorophyll, Gulf Stream, weedlines) keeps showing the last good image, labeled "out of date" with its date and age, instead of disappearing or saying "no recent image". The 2-hour data job now keeps a copy of each build (GitHub Actions cache) and restores from it when the live site has lost a layer too. Weedlines: the 1-day satellite product is used first (the 3- and 7-day products pile up sensor noise), a pixel must beat the scene's own noise level, specks under 4 pixels are dropped, and a scene with more than 5% "weed" is thrown out as noisy; old weed images are shown but not used for scores. SW v20-lastgood-1. Why: Samuel saw "no recent image" for weedlines after CoastWatch went down, and the first weed image (Dec 18) flagged about a third of clear water as weed, which was noise.

### 5:45 PM — Jacksonville winter sheepshead, flounder and trout ([#32](https://github.com/samhawkins29/hotspot-fishing-map/pull/32))
- **What:** Mayport and Fernandina rock jetties now count as rock in the inshore map (NOAA charts code them as "pier", so
  they scored as docks), and St Marys Entrance counts as an inlet. Winter sheepshead and fall flounder crowd toward the jetties
  and inlets instead of piling up downtown and far up the St Johns. Sheepshead show on nearshore reefs in Feb-Mar (core 15-55 ft;
  NE max depth 120 ft from #33). Flounder follow the Atlantic run: out Nov to mid-Dec, offshore 50-120 ft in Jan-Feb, back Mar-Apr,
  and only faint inshore in Jan-Feb. Gulf flounder stay near the inlets. NE trout score on marsh, oyster, creek-mouth
  drop-offs and docks instead of seagrass (none is mapped in NE Florida), with a 55°F+ inshore comfort band. All four fish get
  NE card text and techniques. Naval Station and Coast Guard Station Mayport restricted areas never show as hot spots.
  New inshore rule keys: `season_by_region`, `why_by_region`, `sst_f_by_region`, seasonal `inlet_pull` and `replace_why`.
  SW v19-jax-inshore-1.
- **Why:** Samuel asked to focus on sheepshead and flounder around Jacksonville this winter and to tailor trout to the local
  fishery. Research and back-check: project files `hotspots/jax-inshore-2026-12-19/`. No local report of flounder on the Jax
  reefs in winter; Samuel and Ben have no evidence either way yet, so they show there faintly from tagging depth.

### 5:40 PM — Hot spots grounded in university fish research ([#33](https://github.com/samhawkins29/hotspot-fishing-map/pull/33))
- **What:** 20 fish get cited rule changes and 24 new sources. Off Jax: amberjack core 100-250 ft (min 50 ft), red snapper NE season 1.0, scamp NE/ECF 0.5, offshore sheepshead out to 120 ft, tripletail leave NE in October-November. Also Spanish mackerel 64.4°F floor; spawning months and places for gag, mutton, cubera, black grouper, permit, lemon and great hammerhead sharks; red drum cold-kill level 37.4°F; snook April inlet run (inshore); sailfish citation fix. Applied by `tools/university_2026_12/apply.py` (safe to re-run after other rule PRs merge; gulf flounder's St Johns reach applies once PR 32 is in).
- **Why:** Samuel and Ben want the algorithm grounded in peer-reviewed marine biology (NOAA SERFS reef survey, FWC-FWRI, SC DNR, FIU, Nova Southeastern, USGS). Back-checked by running the engine: off Jax the amberjack heat under 80 ft fell from 53% to about 30%.

### 5:33 PM — Fishing rules from FWC and NOAA, checked daily ([#30](https://github.com/samhawkins29/hotspot-fishing-map/pull/30))

[#30](https://github.com/samhawkins29/hotspot-fishing-map/pull/30) Fishing rules from FWC and NOAA, checked daily: every fish card shows size limit, bag limit and season for
  the side of Florida you tapped (Atlantic or Gulf, and the management region for redfish, snook and trout), an
  "Open now"/"Closed now" badge when the season is clear, federal (NOAA) closures and HMS limits, and recent FWC
  emergency orders and NOAA bulletins for that fish. Every rules block says it is copied automatically and must be
  confirmed in the FWC Fish Rules app or with FWC/NOAA. A GitHub Actions job (`fish-rules.yml`) re-reads the FWC and NOAA
  pages every morning, updates `data/fish-rules.json`, redeploys the site, and opens a GitHub issue when rules change or
  something can't be read, or when the hand-kept closed-season notes disagree with FWC. Rules sheet shows the last check date and recent notices; terms updated. SW v16-fishrules-1.
  Why: Samuel wanted the app's rules and "closed season now" notes to stay correct automatically, with a clear reminder to
  double-check so nobody relies on the app alone. This replaces the earlier "never show limits" rule.

### 5:32 PM — Gulf Stream layer ([#28](https://github.com/samhawkins29/hotspot-fishing-map/pull/28))

[#28](https://github.com/samhawkins29/hotspot-fishing-map/pull/28) Gulf Stream layer: today's Gulf Stream (Loop Current in the Gulf) as a light blue band with edges and flow arrows, on by default under Layers > Water, rebuilt every 2 hours. Band from NOAA altimetry currents (about 1 kt+); where the latest SST shows a warm wall the edge snaps to it and is drawn bold, otherwise dashed. Tap for speed and direction. Display only, no hot spot bonus. SW v15-gulfstream-1. Why: Samuel wanted the Gulf Stream marked on the map, following its daily position, drawn cleanly.

## 2026-12-18

### 6:12 PM — Temperature breaks on the ledge boost wahoo ([#21](https://github.com/samhawkins29/hotspot-fishing-map/pull/21))

[#21](https://github.com/samhawkins29/hotspot-fishing-map/pull/21) Show temperature breaks on the ledge and boost wahoo there.

### 5:13 PM — Trolling route: pop-open Line settings ([#19](https://github.com/samhawkins29/hotspot-fishing-map/pull/19))
- **What:** A small "⚙ Line settings" button in the route card, closed by default. Inside: Straight or S-turns, S-turn size
  (Tight 15°/0.25 nm, Standard 20°/0.5 nm, Wide 25°/1 nm), show or hide the run out from port, start near (Auto, my position
  or any inlet), waypoint depth (Auto per fish, or one fixed band for the whole line with a safety margin for legs), max from
  port, line length, number of stops, and Reset to defaults. Defaults are unchanged; settings are saved on the device.
- **Why:** The owner wanted to adjust the line (pattern, depth, start, stops) without cluttering the card, keeping the simple
  default view.

### Season, sailfish and scamp fixes from a back-check (time not recorded, moved here from the README)

- **Closed season note**: `data/closed-seasons.json` (read by `js/closed-seasons.js`) adds "Closed season now" to the card, with the dates, a release tip and "check the FWC Fish Rules app". Seeded with Atlantic gag, scamp, black, red and other shallow-water grouper (Jan 1–Apr 30), Atlantic amberjack (April) and Gulf gag outside its 2026 September season. The daily FWC rules check keeps the file current. `node dev/closed-seasons-check.mjs` tests it.
- **Season only where the fish are caught**: fish caught in a region but hidden by a low season number were raised (researched values, or peak 0.5 occasional / 0.6 common from the regional species list). Yellowfin stays hidden off NE, east-central and southeast Florida. List of changes: `dev/backcheck-2026-12-19-season-changes.json`.
- **Wahoo months**: NE and east-central Florida reworked from tournament timing, tagging and temperature preference: winter peak with January best; NE summer stays hidden.
- **Sailfish**: water color 20% to 10%, temperature break 25% to 35%. **Scamp**: Atlantic spawning depth starts at about 140 ft (SAFMC: 130–210 ft); the Gulf keeps 190 ft.

### Project docs, this changelog and the fish knowledge base (reached main through #28 and #30; PR #20 closed)
- **What:** Added `CLAUDE.md`, `CHANGELOG.md` and `docs/` (STANDARDS, HISTORY, DATA-SOURCES, SCORING, ROUTE). Added
  `docs/species/`: one file per fish (85) with what we've learned, the values the app uses, every change made and why,
  and where each piece of data is stored, plus `docs/species/INDEX.md` linking them all. `tools/build_species_docs.py`
  regenerates the live parts from the rules files and keeps the hand-written parts.
- **Why:** Write down what has been built, the standards set along the way, and how things should be done, so every
  future change follows the same rules and the timeline of changes is kept in one place. The fish files give one place to
  find everything gathered about each fish instead of digging through research folders.

### 8:06 AM — Wahoo line in 120–300 ft with a 110 ft safety floor ([#17](https://github.com/samhawkins29/hotspot-fishing-map/pull/17))
- **What:** Wahoo waypoints and S-turns stay in 120–300 ft (150–250 ft along the ledge ranks higher); runs between them
  never go under 110 ft (the old 90 ft graze is gone). Every other trolled fish uses its own core depth band from the rules.
  Lone deep pixels inside shallow water no longer count as stops.
- **Why:** On the tablet the line ran at 80–107 ft, right on the 100 ft line, which is too shallow for wahoo. 120–300 ft is
  the Jacksonville captain's band, checked against forums and magazines.

### 8:05 AM — Science round: offshore spots on drop-offs, 26 new fish ([#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18))
- **What:** Rules v1.1 (85 species, 194 sources). New drop-off/shelf-break term, per-species front floor, soft maximum depth,
  regional depth bands, structure scoring by relief and type (tall wrecks for amberjack, natural bottom for red grouper).
- **Why:** Offshore hot spots felt wrong: wahoo depth bands were so wide that depth did nothing (about 30,000 "good" cells
  off Mayport), nothing knew where the bottom drops off, and reef fish piled onto shallow artificial reef fields.

### 6:09 AM — Inshore hot spots ([#13](https://github.com/samhawkins29/hotspot-fishing-map/pull/13))
- **What:** 16 inshore fish (trout, redfish, sheepshead, snook, flounder, black drum, tarpon, pompano and others) scored on a
  ~200 m grid of bays, rivers and the ICW from FWC seagrass, oyster, mangrove and marsh maps and NOAA chart depth and
  structures, shifted by season and water temperature.
- **Why:** The app should help with every Florida recreational fish, not just offshore species.

### 6:06 AM — Chart-true depths, route under Wahoo, breaks explained ([#16](https://github.com/samhawkins29/hotspot-fishing-map/pull/16))
- **What:** Depth grid pulled toward 21,765 NOAA chart soundings (p90 error 43 → 12 ft). Offshore fish need the shallowest
  water within ~0.5 nm to be min + 10 ft. Trolling route moved under Wahoo in the panel. One-line explanation for trolling breaks.
- **Why:** Wahoo hot spots showed where the chart reads 100 ft or shallower; the satellite depth grid was off by 100+ ft
  in places near the SE Florida shelf. "What are trolling breaks?" needed an answer in the app.

### 5:57 AM — Realism fixes ([#15](https://github.com/samhawkins29/hotspot-fishing-map/pull/15))
- **What:** December southern flounder moved inshore; Panhandle yellowfin and little tunny winter values cut; pelagic depth
  bands tightened; chlorophyll falls back to NOAA-20 when NOAA-21 is missing.
- **Why:** A check of December output against charter reports, FWC pages, MRIP catch and tagging found offshore flounder
  scoring as the top NE Florida fish and the chlorophyll layer silently missing (CoastWatch dropped the dataset).

### 5:57 AM — Hot spots audit ([#14](https://github.com/samhawkins29/hotspot-fishing-map/pull/14))
- **What:** All 59 species fixed so each shows heat-map water and Top spots wherever it's in season (2,430 of 2,430 checks).
  Bahamas, Cay Sal and Georgia water excluded. Plain-language text for every fish. Added `dev/species-audit.mjs`.
- **Why:** 39 of 57 scored species failed at least one check: fish vanished in summer water, in season off NE Florida, or
  showed inshore fish on 60 ft reefs.

## 2026-12-17

### 9:13 PM — Structure database v2 ([#12](https://github.com/samhawkins29/hotspot-fishing-map/pull/12))
- **What:** 10,741 reefs, wrecks, obstructions and natural bottom sites; 20,096 hard bottom polygons; 103 official closed and
  regulated areas tagged on points. divespots.com entries removed.
- **Why:** More natural bottom and named wrecks for better reef fish spots, and divespots.com's terms forbid republishing.

### 9:10 PM — Cobia beach run and season dots ([#11](https://github.com/samhawkins29/hotspot-fishing-map/pull/11))
- **What:** Cobia beach-run band layer (sight-fishing with rays) by region and month; cobia species now means cobia on
  reefs and wrecks; green/yellow/gray season dots in the fish list.
- **Why:** The spring cobia run is a beach-band fishery the hot spot grid didn't show, and anglers want to see at a glance
  which fish are around now.

### 9:06 PM — Terms of Use, disclaimer and privacy ([#9](https://github.com/samhawkins29/hotspot-fishing-map/pull/9))
- **What:** `terms.html` with "Please don't sue me." at the top, full disclaimer, liability and privacy text; linked from
  the footer, launch note and GPX save.
- **Why:** Protect the owner now that the app is public and gives fishing and route suggestions.

### 9:05 PM — Depth shading and daily safety note ([#8](https://github.com/samhawkins29/hotspot-fishing-map/pull/8))
- **What:** Rainbow depth shading toggle; a daily safety note.
- **Why:** Easier to read depth at a glance; remind people this is a fishing aid, not for navigation.

### 8:51 PM — Route: trolling line only, depth floors, close to port ([#7](https://github.com/samhawkins29/hotspot-fishing-map/pull/7))
- **What:** GPX holds only the trolling line (run out from the inlet drawn dashed); waypoints at each fish's minimum depth;
  stops within 60 nm of an inlet (auto stretch to 100); route hidden unless a trolled fish is picked.
- **Why:** Owner feedback: the GPX should be what you troll, not the run out; the line went too shallow and too far; a
  trolling line makes no sense for bottom fish. (Depth rule replaced by #17.)

### 8:51 PM — Reef fish hot spots ([#10](https://github.com/samhawkins29/hotspot-fishing-map/pull/10))
- **What:** Heat-colored rings on top-scoring reefs and wrecks; Top spots lists the best local peaks in view.
- **Why:** With red snapper picked, Top spots showed nothing off NE Florida because single reefs never formed a "zone".

### 7:56 PM — Bigger touch targets ([#6](https://github.com/samhawkins29/hotspot-fishing-map/pull/6))
- **What:** Larger checkboxes, filter chips, rows and satellite chips.
- **Why:** Hard to hit on the tablet on a moving boat.

### 7:48 PM — Fish filter, heat map, top spots ([#5](https://github.com/samhawkins29/hotspot-fishing-map/pull/5))
- **What:** Filter chips (offshore, reef, nearshore, inshore); graded heat map with legend; Top spots card; Breaks and Route
  buttons; the app updates itself on the tablet.
- **Why:** Tablet testing: too many fish to scroll, hot spots hard to read, updates didn't reach the tablet.

### 7:21 PM — See-through slider ([#3](https://github.com/samhawkins29/hotspot-fishing-map/pull/3))
- **What:** Opacity slider for temperature and chlorophyll; wahoo weight tuning.
- **Why:** See the chart under the satellite layers.

### 7:20 PM — Trolling breaks and automatic route ([#4](https://github.com/samhawkins29/hotspot-fishing-map/pull/4))
- **What:** Lines where water changes 3 °F+ within ~5 nm (77 °F flagged); automatic trolling route ("wahoo line") through hot
  spots and breaks with S-turns and GPX export.
- **Why:** Temperature breaks are where pelagics feed; the owner wanted a ready-made line to load on the chartplotter.

### 6:45 PM — Step 3: fishing layers ([#2](https://github.com/samhawkins29/hotspot-fishing-map/pull/2))
- **What:** SST (hourly, single pass, blend) and chlorophyll with date chips, °F legend and age badge; cloud gaps filled with
  age; fish hot spots with explanations; searchable panel; GPX import; measure tool; GitHub Actions data job every 2 hours.
- **Why:** Stage 3 of the plan. NOAA's ERDDAP sends no CORS header, so a scheduled job fetches the data instead of a proxy.

### 2:00 PM — Step 2: core map ([#1](https://github.com/samhawkins29/hotspot-fishing-map/pull/1))
- **What:** NOAA charts, labeled depth contours, live GPS, tap-to-read, Florida structures, Sun mode, rules reminder.
- **Why:** Stage 2 of the plan: the base everything else sits on.

### Initial commit
- Repository created on the `samhawkins29` GitHub account and hosted on GitHub Pages.

---

## Template for new entries

Add at the top of the right date (create the date heading if needed). Use the merge time in Eastern time.

```

### H:MM AM/PM — Short title ([#N](https://github.com/samhawkins29/hotspot-fishing-map/pull/N))
- **What:** What changed, in plain words, as the person on the boat sees it.
- **Why:** The reason: owner feedback, a bug, a science finding, a data source change.
```

Before merge, write "pending merge" in place of the time, and fix it after merging.
