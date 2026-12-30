# Fish research from Alabama to Texas, December 2026

Samuel (Dec 29, 2026, voice): "We need to get all the data from the schools in those [...] four states [...] We're just doing the offshore and connected to the ocean stuff right now." Saltwater and brackish fish only. Alabama and the rigs came first.

## Card lines

1. Four readers split the fish. They read about 390 saved paper records that name these states, then theses, reports and papers from Dauphin Island Sea Lab, South Alabama, Auburn, the Gulf Coast Research Lab, LSU,
   LUMCON, Texas A&M and its Harte Institute, UT Marine Science, Sea Grant, the state agencies, NOAA and SEDAR. 364 facts, each with its sentence or count.
2. Four others, who had not found them, went back to the sources: **85 stood, 243 were corrected, 36 were thrown out.**
3. Some were then left out because they help an angler little or a card already had too many. **348 lines for 58 fish were kept**, 54 of them best months from the dock interviews below. What was left out is there too, with the reason.

Lines show only in the state they are about. A how-to line that a checker marked as true for the whole northern Gulf shows in all four, and names the place it was studied. Panhandle cards don't change: the Destin research (`tools/destin_science_2026_12/`) already covers the same reef studies there.
They show on the fish card off these states, by the state's own line on the map (`stateAt` in `js/staterules.js`), with no score. Scores wait for `data/hotspot-rules.json` to list these states as regions. `js/fishguide.js` now keeps food and temperature lines from these states off Florida's cards.

4. A second round read 11 more papers for fish that still had nothing from these states. Of 21 facts, 5 stood, 11 were corrected and 5 thrown out (young fish only, or no month given). They added 18 lines.

**In all, 366 lines for 64 fish are in `facts.json`.**

## Months: `state-values.json`

NOAA dock interviews (MRIP), 221,877 of them: Alabama and Mississippi 2000-2025, Louisiana 2000-2013, when it left NOAA's survey. **Texas is not in it at all.** Guessed rows and May to November 2010 (oil spill) are left out.
Months were picked on the early years (to 2012; Louisiana to 2006) and tried on the later ones, next to the Panhandle months the app has. 0.5 is a coin flip.

| Fish | State | Panhandle months | Its own months |
|---|---|---|---|
| Crevalle jack | Alabama | 0.64 | 0.78 |
| Sheepshead | Alabama | 0.74 | 0.78 |
| Vermilion snapper | Alabama | 0.50 | 0.66 |
| Spotted seatrout | Louisiana | 0.50 | 0.61 |
| White trout | Louisiana | 0.52 | 0.68 |
| Southern kingfish | Louisiana | 0.42 | 0.61 |
| Tripletail | Mississippi | 0.63 | 0.70 |
| Wahoo (22 later catches) | Louisiana | 0.42 | 0.78 |

- **Own months are used** where they beat the Panhandle's, the whole 95% range above zero: 37 fish and states. **Panhandle months** where they held up and the state's own were no better: 37. **A gap** everywhere else.
- **Wahoo:** January to April off Louisiana, but August to October in Alabama's few catches, which don't pass the test. A science review said spring to fall for the northern Gulf. Louisiana's docks and captains say winter.
- **Fish with closed seasons get no months:** docks show when they may be kept.
- About 110 fish and states were tried, so a few passed by luck.

## Depths: also in `state-values.json`

NOAA bottom longline 1995-2013 (1,529 sets, mostly July to September) and SEAMAP trawls 1987-2010 (12,943 tows, mostly June, July, October and November). Bands were picked on odd years and tried on even ones, and the other way round.
Six changes are proposed. The clearest: **red snapper off Louisiana and Texas are deeper than off the Panhandle** (the proposed band ranks sets 0.77, today's 0.54), **spinner sharks** go to 330 ft (43% of catches were past today's limit), **yellowedge grouper** start at about 225 ft.

**Not in the app yet.** No score, month or depth changed. The step that turns scoring on in these states needs the new charts and depths, and Samuel's Ok.

## Limits

- Most papers were read as summaries or passages, not cover to cover. The source list says which.
- How deep fish hang at a rig comes mostly from one Louisiana rig per depth, 1994-97.
- Tag returns follow where people fish.
- Longline and trawl surveys work open bottom, not reefs or rigs. Trawls catch mostly small fish.
- Texas has no months for offshore fish. Its bay months come from state nets, 1976-2008, April to June and September to November only.
- No spot was tested.
- Nothing local worth using was found for grown gag, red grouper, mutton snapper, snowy grouper, blueline tilefish, swordfish, bigeye, bluefin, sailfish or white marlin.
- Could not be opened: Stanley and Wilson's rig catch papers, several LSU theses in full, Fable 1987 on Louisiana kings.

## Worth asking for (nobody was contacted, each needs Samuel's Ok)

| Data | Who has it | What it would settle |
|---|---|---|
| Angler and net surveys, all bays and the Gulf, 1983 to now | Texas Parks and Wildlife | Texas months for every fish. The biggest hole |
| SEAMAP vertical line survey, 2010 to now | Gulf States Marine Fisheries Commission (a form) | Hook catches on rigs, reefs and bare bottom by depth, all four states. The best test of reef and rig scores |
| Bay gill nets (FAMP), 1981 to now | Alabama Marine Resources, listed by Dauphin Island Sea Lab | Bay scores for Mobile Bay and Mississippi Sound |
| Dock interviews (LA Creel) since 2014, and net surveys | Louisiana Wildlife and Fisheries | Louisiana after 2013 |
| Cobia and tripletail tag returns since 1988 | Gulf Coast Research Lab, Southern Miss | Where and when both move |
| Rig and fish haven hook survey, 23 stations, monthly since 2016 | Mississippi Marine Resources / Southern Miss | Months on rigs, which no other survey has |

## Files

`facts.json`, `apply.py` (`--check`, `--undo`), `state-values.json`, `pack_interviews.py`, `months.py`, `depths.py`. Readers' and checkers' raw files: project files `gulf-universities-2026-12-29/`.
