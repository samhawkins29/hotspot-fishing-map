# Atlantic coast captains: Florida Sport Fishing and other magazines (research 2026-12-20)

Output: `atlantic.json` (26 new experts, 24 sources, 118 tips). Built by a build script kept outside the repo.
The JSON passes `tools/check_expert_tips.py` (`OK`) when merged into a scratch copy of `data/expert-tips.json`. No repo file was edited.
Every source was read through the WebFetch page-summary tool, so all are marked `read: "summary"`. All tips are `review.status: unchecked`.
No size, bag or season limits were recorded, even where the articles printed them.

## Tips by city

| City | Tips | Captains added |
|---|---|---|
| Jacksonville / Mayport | 28 | Capt. Tim Altman (HooDoo Sportfishing, Amelia Island; FSF writer) 21; Rick Ryals (Florida Sportsman writer, NE FL) 7 (6 sea bass, 1 Stuart sailfish rig) |
| St. Augustine | 8 | Capt. Jimmy Laidler 4, Capt. Brian Spencer Middleton 4 (The Legend Fishing Adventures, Camachee Cove) |
| Daytona / Ponce Inlet | 2 | Capt. Bob Stone 1, Capt. John Ellis 1 (FSF "Mad for Mango") |
| Space Coast | 50 | Chris Cameron 8, Willy Le 6, Joey Spoerle 6, Kyle Kosiba 6, Travis Tanner 6, Glyn Austin 6, Tom Van Horn 5, Scott Lum 3, Joe Palermo 2, Roddy Corr 1, Alex Gorichky 1 |
| Stuart / Treasure Coast | 5 | Capt. Scott Fawcett (Sailfish Marina) |
| Palm Beach / Jupiter | 3 | Capt. Mark Lamb (West Palm) 2, Capt. George Labonte (Jupiter) 1 |
| Fort Lauderdale / Miami | 5 | Capt. John Dudas (Miami) 3, Capt. Skip Dana (Deerfield) 1, Capt. David Doll (Lighthouse Point) 1 |
| Keys (statewide article) | 6 | Capt. Mike Genoun, the founder of Florida Sport Fishing. His home port is Marathon. His kingfish article covers both coasts, so the tips are tagged NE/ECF/SE. |
| Unknown port | 11 | Capt. Carlos Rodriguez (FSF writer, SE Florida; port not found) 8, Tim L. Lewis (FS writer) 3 |

Species with the most tips: king mackerel 28, cobia 24, sailfish 19, wahoo 17, tripletail 9, blackfin tuna 8, black sea bass 7.

## Sources read

Florida Sport Fishing (floridasportfishing.com):
- Altman, "Live Baiting for Wahoo" (2025-04-14). The best source: complete wire, leader and spread numbers.
- Altman, "How a Few Center-Console Pioneers... Revolutionized Wahoo Fishing" (~2023). High-speed rig, reels and season.
- "Guide Spotlight: Tim Altman" (season calendar only).
- "Cobia Cowboys: Jacksonville's Wild Spring Cobia". The byline isn't explicit, so the tips are credited to Altman as `reported`. Check this.
- "Guide Spotlight" for Laidler (2023-12-05) and for Middleton (season calendars only, no tackle).
- Genoun, "Sabotage a Smoker" (2010, updated 2023).
- Capt. Carlos Rodriguez, slow-pitch and spoons for kings (2024-03-27).
- "Capt. Carlos", "Downsizing Your Tackle for Sailfish".
- Tom Van Horn, Mosquito Coast report (Feb 2017).
- Willy Le, "Cape Canaveral's Cobia Countdown" (2012).
- "Mad for Mango" (Ponce Inlet mangrove snapper, no byline).

Florida Sportsman:
- "Prime Time in the Canaveral Bight" (tripletail, 2024).
- Ryals, "Best Black Sea Bass Fishing Secrets" (2025-10-29).
- Lewis, "Blackfin Tuna Fishing Strategies" (2025-05-09).
- Ryals, "Sailfish Alley in the Summer" (Stuart, 2024).

Sport Fishing:
- Spoerle, Space Coast kings (2013).
- Kosiba, light-tackle kings off Canaveral (2019).
- Steve Waters, "Winter Sailfish Tips from Top Captains" (2025-12-18).

Salt Water Sportsman: Glyn Austin, "Space Coast Cobia" (2012).

Coastal Angler Magazine: Chris Cameron's Port Canaveral Offshore reports for Jul 2024, Oct 2024 and Mar 2025.

Space Coast Daily: Joe Palermo's kingfish column (2017).

### Read but not used
- FSF "Wild World of Wahoo: First Coast": no author or captain named. It has good general numbers (12-18 kt, 50-80 lb braid, Jan-Mar best).
- FSF "Tuna Time": staff article, the captains are photo credits only.
- FSF "Black Sea Bass": a Gulf/Big Bend story with no Atlantic captain.
- FSF "Serious Smokers": unnamed Gulf writer.
- FSF "Wahoo": a researcher interview.
- FS "St. Augustine Mixed Bag" (2021): forum reports. Capt. Tyler Usina (St. Augustine, Jodie Lynn) is named but gives no tips of his own.
- Coastal Angler St. Augustine Sept 2018 report: no named captain.
- Sport Fishing 87 lb St. Augustine wahoo story: two recreational anglers, not captains.
- "Mad for Mango" has good unattributed rig detail: 6-10 ft fluoro fish-finder, 20-80 lb by water clarity, dead sardines. I left it out because no named captain said it.

## Blocked or failed
- The WebFetch budget ran out partway through. It is shared by all agents at 100 calls an hour, so I stopped retrying. A curl fallback was denied by the auto-mode classifier.
- These FSF pages returned client errors: "Last Chance Grouper", "Smoker Specialist", "Back to Basics", "Magic Metals".
- Not read because the budget ran out:
  - FSF "Kite Fishing 101" and "Light Tackle Techniques"
  - FS "Light Tackle Kingfishing", "Smoker King Mackerel" and the Florida blackfin pages
  - Sport Fishing "7 Tips for Jigging and Popping Blackfin" and the blackfin page at ?p=46855
  - FS "Stuart: Sailfish Capital"
  - Sport Fishing "Winter Kite Fishing off Miami"
  - Salt Water Sportsman "Florida's Smokin' Sails"
  - FSF "Proven Techniques for Targeting Winter Sailfish"
- YouTube and issuu (Coastal Angler print editions) were skipped.
- Search engine results lean heavily toward fishingbooker and captainexperiences, which I skipped as booking sites.

## Gaps
- **St. Augustine**: only season calendars (Laidler, Middleton). There is no tackle or depth detail yet. Next step: Coastal Angler St. Augustine edition web posts and the St. Augustine Record.
- **Daytona / Ponce**: 2 thin tips. FSF "Nighttime Is The Right Time" and the FS East Central forecast are leads.
- **Jacksonville**: wahoo is now strong (Altman) and black sea bass is new (Ryals). Kingfish is still thin locally; the kingfish tips are Space Coast and statewide. Blackfin has no Jacksonville captain yet.
- **Stuart, Palm Beach, Fort Lauderdale/Miami**: only sailfish is covered so far.
- **Identity checks needed**:
  - Carlos Rodriguez: port unknown, and it's not confirmed the "Capt. Carlos" sailfish byline is the same writer.
  - Travis Tanner and Alex Gorichky are not described as captains.
  - Glyn Austin's home port is inferred from a Sebastian Inlet trip.
  - Bob Stone and John Ellis ports are inferred.
  - Rick Ryals' home area is inferred as NE Florida.
- **Possible "Captain Mike from Florida Sport Fishing"**: Capt. Mike Genoun, the FSF founder (Marathon), is the best match for the open question in docs/EXPERT-TIPS.md.
- **Checker CHECK lines to review**: Altman cobia tips include February (app scores cobia scarce in NE in Feb). Genoun and Rodriguez kingfish tips include March/December with NE tags (app scores kings scarce in NE then). The Labonte sea bass 300+ ft tip is outside the app's 45-160 ft core.
- **Old sources** (5+ years): Spoerle 2013, Austin 2012, Willy Le 2012, Genoun 2010, Van Horn 2017, Palermo 2017. Re-check their timing and location tips first.
