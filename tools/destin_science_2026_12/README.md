# Destin fish science, December 2026

Samuel (Dec 29, 2026, voice): "We need all the information for Destin, Florida possible ... We need to look through scholarly articles and all of the important things." This is the papers, government reports and
catch data part. Captains' tips and reefs, ramps and the pass were done separately.

## How

1. Five readers split the fish. They read about 800 saved paper records that name the Gulf, then stock assessment papers (SEDAR), NOAA and FWC reports, survey data and theses. They brought back 270 facts, each with its sentence or count.
2. Three others, who had not found them, went back to every source. 23 stood as written, 187 were corrected and 60 were thrown out. More were left out here as repeats or little use.
3. **On the cards: 178 lines for 71 fish, 75 new sources, and Gulf spawning times for 20 fish.** `facts.json` has each with its quote and what the checker saw, and what was left out and why.

## Settings changed (Panhandle only)

A setting changed only if months picked from 2005-2014 dock interviews ranked 2015-2025 interviews better, with the whole 95% range above zero, or if two independent sources agreed. 0.5 is a coin flip. Evidence for each: `changes.json`.

| Fish | Change | Why we believe it |
|---|---|---|
| Crevalle jack | Best Sep-Oct, slow Apr-Jul, November no longer hidden | Held-back docks 0.57 to 0.74 |
| Seatrout | A little slower Jan-Apr | Held-back docks 0.50 to 0.55 |
| Pompano | April on top, March and July lower | Held-back docks 0.62 to 0.67 |
| Spanish mackerel | March and September up, midsummer dip | Held-back docks 0.58 to 0.63. Alabama docks show no gain |
| Sheepshead | February and March on top | Held-back docks 0.77 to 0.79 |
| Gafftopsail catfish | March no longer hidden | Held-back docks, tiny gain |
| Gulf and southern flounder | Swapped: Gulf is the common one | FWC nets in the three bays 343 to 4, docks 747 parties to 149 |
| Sailfish | Best Jul-Oct, not Apr-Jun | Tags (868 fish) and docks. Only 23 boats at the docks |
| White grunt | "Uncommon here" | 1 on 348 state camera drops, 40 of 44,877 dock parties |
| Yellowedge grouper | Best from 400 ft, starts at 240 (was 550 and 350) | Longline sets and reef cameras. The two are not fully separate |
| Lane snapper | Best from 40 ft (was 20) | Panama City cameras and three trawl surveys |

Over 2,000 random points and 105 fish, 558 scores changed, none outside the Panhandle, and no fish lost water it had.

## Scores tested by spot off the Panhandle for the first time

Yellowfin on 59 tagged fish: 0.74 (0.66-0.81). Triggerfish on new surveys 0.66-0.70, sand perch 0.78, Gulf flounder 0.67, tomtate 0.65, bonnethead 0.64, blacktip 0.58.
**No better than a coin flip:** sailfish 0.53, Spanish mackerel 0.53, bluefish 0.48, sharpnose in the bays 0.45.
Mahi, wahoo and blackfin score under 0.5 on longline sets, mostly because shallow sets were night sets for swordfish, so that is not a fair test of trolling.
**Still can't be tested by spot:** kingfish, cobia, amberjack, wahoo and mahi for trollers.

## Traps found

- **NOAA shark nets (NCEI 0162100):** the first 12 sets each year have numbers a spreadsheet turned into dates, one way in one table and another in the next. About 145 April sets look empty until they are joined right. Fish other than sharks were only written down from 2002.
- **ICCAT tag weights:** "LB" in capitals is pounds. Read as kilos it faked a peak for big blue marlin. No line about weights was kept.
- Several "conflicts" compared a paper with the statewide depth band. Look for `depth_ft_by_region.PAN` first.
- Cameras seeing none is not proof there are none. Black sea bass and hogfish were left alone for that.

## Limits

- 38 of the 178 lines rest on a source we read only in part.
- The month lists were rounded after seeing all years. Blind lists passed too for jacks, seatrout, pompano, sheepshead and Spanish mackerel, not for Gulf flounder.
- Dock interviews show who goes fishing as well as what is there. Headboats are missing, and Destin winter boat trips are few.
- FWC's nets work shallow shorelines, never January to April in these bays. They skip the pass, docks and deep water.
- About 1,800 ideas were tried. Some would look good by luck, so one good result was not enough.
- Bay water temperature: no source measured it together with catches around Destin, so there are no temperature bands for bay fish here. That gap stays open.
- Too few long nets for a Panhandle catch map of seatrout (56, needs 60) or Gulf flounder.
- Nothing local was found for mutton snapper, African pompano, rainbow runner, silk, queen, blackfin and cubera snapper, or rock hind.

## Worth asking for (nobody was contacted)

NOAA Panama City camera and trap survey by station (best test there is for Destin reefs), the joint Gulf camera survey since 2018 (GFISHER), Gulf vertical line survey stations, Destin headboat catches pooled by month,
and the Recreational Billfish Survey for Destin and Pensacola tournaments.

## Files

`facts.json`, `changes.json`, `apply.py` (`--check`, `--undo`). Test scripts and raw counts: project files `destin-science-2026-12-29/`.
