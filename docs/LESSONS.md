# Lessons: what went wrong, and the rule it left

One row per kind of miss, so it doesn't happen twice. Add a row when a mistake reaches Samuel or the live app, or when a back-check finds a new
kind of mistake. Keep it to what happened, the rule, and what catches it now. "By hand" means no check exists yet.
Numbers marked Dec 25 come from that night's back-checks; the reports are in the project files, not all in this repo.

## Fish and scores

| What went wrong | The rule | What catches it |
|---|---|---|
| The live map showed cobia and other sea fish far up fresh rivers, such as cobia at Palatka on the St. Johns (Dec 25). Scores there came from depth and temperature alone, and nobody had asked whether the fish live in fresh water | Compare every fish a change touches with where it lives: fresh, brackish or salt, depth, area, month | Part: `dev/fresh-water-check.mjs` for rivers and bays, `dev/fish-waters-check.mjs` for past state waters. Ocean water inside the state line is not covered. Depth and month by hand |
| NOAA's older table has cobia as common in the lower St. Johns, but marks it a "reasonable inference", which is a guess. NOAA's interviewers met no cobia on 14,570 bay and river trips in northeast Florida, 2015 to 2025 | An entry marked as a guess is not proof. Real catches decide, and the page says which was used | By hand |
| Top spots said 91 for sheepshead at a reef and its own card said 49, because two scorings covered the same water (Dec 24) | One spot, one score, wherever it shows | `dev/one-score-check.mjs` |
| Best months set from dockside interviews showed a summer dip for sea bass and triggerfish that NOAA's traps don't show. One busy dock or a short legal season can also fake a season | Look at a second kind of record before changing a season. Judge on years the change was not made from | Part: `dev/reef-survey-check.mjs` for sea bass off northeast Florida. Other fish, triggerfish too, by hand with the [catch checks](CHECKS.md#scores-against-real-catches) |
| Counting angler interviews instead of boats made Panhandle red snapper in July 57% instead of 70%, because NOAA books a group's kept fish on one person | Learn how a data set was counted before using it | By hand |
| The rule that keeps wahoo out of shallow water also hid the steep Keys reef edge from sailfish: 45% of the sailfish tagged there sat on blank map (Dec 28) | Check what a safety margin hides, fish by fish, against real catches | `dev/engine-check.mjs` |
| Yellowfin was hidden off Destin from December to February while boats were catching them (Dec 29). The month had been cut because the color covered a lot of water, and catches averaged over the whole area hid that they are thick past 2,000 ft and scarce inside it. Whiting months were a guess and upside down | Split catches by depth and place before judging a month. Never hide a fish because it colors too much map | `dev/panhandle-check.mjs`. Other areas by hand with `tools/panhandle_2026_12/season_test.py` |
| Captains' advice sounds sure. Tested on catches, 40 claims held, 21 didn't and 104 couldn't be judged ([results](../tools/captain_tests_2026_12/README.md)) | Advice is shown as what a captain says. It changes a score only after a test on catches from that captain's own water | By hand |

## Facts and sources

| What went wrong | The rule | What catches it |
|---|---|---|
| Of 60 random card and tip lines read against their source, 47 matched, 7 partly and 6 were wrong (Dec 25, [what was fixed](../tools/advice_check_2026_12/README.md)). Usual faults: advice for one fish given to another, one captain credited with another's words, an old memory written as today, the wrong month. Mostly magazine, club and captain lines | Find the sentence in the source. It must name that fish, place and month | By hand. `dev/fish-guide-check.mjs` only proves a source is listed and graded |
| Forecast pages get rewritten, and then the source for a line is gone | Note the date and the sentence when you cite one | By hand |
| A paper was cited for silk snapper depth and gives none | Read it before citing it. Not opened means not cited | By hand. `tools/grade_sources.py` only holds back sources marked as not read |
| About 30 lines in these pages were wrong or outdated, such as old menu names, "bump VERSION" and "tides don't change the score" (Dec 25) | A change that makes a page untrue fixes that page in the same pull request | Part: `dev/docs-check.mjs`, for links, file and menu names and a few counts. Not for what a sentence says |

## Safety and rules

| What went wrong | The rule | What catches it |
|---|---|---|
| The app said you may keep one redfish in the Indian River Lagoon area, where it is catch and release (Dec 25) | A rule is looked up for the exact spot, not the nearest big region | `dev/season-dates-check.mjs` |
| FWC's page said 3 scamp a person while the federal limit off the Atlantic coast had been 1 since July (Dec 29) | FWC's page can lag behind a federal rule. Where both count, read both and show the smaller | Part: the daily job reports changes to the federal rules; the limit is typed in by hand |
| A season that changes overnight stayed as it was until the daily job ran, which GitHub often starts hours late | Seasons turn over on their date, with no signal. Not sure means never "open" | `dev/season-dates-check.mjs` |
| The go / no-go call used the forecast for one zone while the run crossed a rougher one, and didn't say who issued it or when | Name the source and issue time. The roughest zone on the run decides | Part: `dev/onwater-check.mjs`, `dev/dayplan-check.mjs` |
| An app update cut off by weak signal could leave the app unable to open offline | Test updates and saved data with the signal cut half way | Part: `dev/update-check.mjs` for the app's own files. Saved map areas and data by hand |
| Once in a few hundred opens Chrome dropped a saved file and the app did not start, or started with an empty chart (Dec 30). The check had failed about once in 20 runs on GitHub and was run again until it passed | A check that fails now and then is a fault until shown otherwise. The app has to get over one missing file | `dev/open-check.mjs` |
| The 30 ft depth line off Mayport ran through water NOAA's chart has at 22 ft, because the lines were smoothed (Dec 25) | A drawn depth never claims more water than NOAA's chart. Test against chart depths left out when it was made ([DEPTHS.md](DEPTHS.md#depth-lines)) | Part: `dev/contours-check.mjs` for the lines near the inlets |
| Data feeds stopped and nobody noticed | Every feed has an age on screen and an alarm | `tools/check_feeds.py` |

## Screens

| What went wrong | The rule | What catches it |
|---|---|---|
| "It's clunky": features piled up until Tools had 21 rows and the map opened with many layers on (Dec 24) | New things start off or folded away. Plan opens on seven rows. The map opens on the chart | Part: `dev/layers-check.mjs` for the layers. The number of rows by hand |
| The chart showed blown-up, blurry pieces while NOAA's server was slow (Dec 24) | No stretched pictures. Show something plain and clean until the right piece is there | `dev/chart-text-check.mjs` |
| The map froze for about a second at a time while a late chart piece came. The slow-server check passed because it never looked at the page's errors (Dec 25) | Every browser check also fails on a page error | `dev/chart-text-check.mjs --part retry` for this one. Not every browser check does it yet |
| Cards covered each other, and the Man overboard button | Safety controls are never covered. Cards follow [CARDS.md](CARDS.md) | `dev/cards-rigs-check.mjs`, `dev/ui-check.mjs` |
| A press on Man overboard was lost: Fishing rules waited for its text before it opened, then moved the button from under the finger. The check had failed only now and then, so it looked like a flaky test (Dec 29) | A sheet opens first and loads after. A safety button counts the press even when it moves. A check that fails now and then is a bug until shown otherwise | `dev/screens-check.mjs` |
| The map's look changed and Samuel saw it only when it was live | Before and after pictures go to Samuel first | By hand |
| The map never came up on Samuel's phone: NOAA's chart server took every call and answered none, and three fixes in a row had only asked it again, faster (Dec 27) | Nothing on the first screen may depend on one outside server. Have a second source and switch to it by itself | `dev/chart-backup-check.mjs` |
| "Can I keep it?" used the middle of the map. Out of Destin with the map still on Mayport, it showed Atlantic rules: amberjack open, 10 triggerfish. The float plan said "leaving from Mayport" too (Dec 29) | Anything about where the boat is uses GPS, then the picked place, and the map last. It says which one it used | `dev/safety-check.mjs` |
| The anchor alarm came back after the app was reopened, but without sound, and said nothing (known Dec 25, fixed Dec 29) | An alarm that can't be heard must say so | `dev/safety-check.mjs` |
| The East Pass caution, and any other small message, was drawn over the Man overboard instructions for 4 seconds or more (Dec 29) | While an alarm is up, small messages step aside | `dev/safety-check.mjs` |

## Checking

| What went wrong | The rule | What catches it |
|---|---|---|
| Our own sharp chart passed its first checks, then a second, independent one found about 15 marks and dangers missing where two map squares meet (Dec 25, before it went live) | Anything big or safety-related is checked again by someone who didn't build it and hasn't seen the first answer | By hand |
| Forecast outlines were cut to 60 points by keeping every k-th one. More than half the water off the Panhandle, and more off the northeast, fell in no zone and borrowed a neighbor's forecast (found Dec 29) | After thinning a shape, count how much water still falls inside one | `dev/outlook-check.py` |
| A deep area off Canaveral was on our own list and still left out, because its point sat just past a box edge and nothing said so. Off Cay Sal the calm zone next door gave a Go in 5 to 7 ft seas (independent check, Dec 29) | A place on the list that drops out must say so. A borrowed forecast is never a Go | `dev/outlook-check.py`, `dev/onwater-check.mjs`, `dev/dayplan-check.mjs` |
| Tests that switched animations off missed cards that never opened | Test the way people use it, at least once with nothing switched off | By hand |

## Checks worth building

- **Where a fish lives, what is still missing.** Rivers, bays and water past state waters have checks. Not yet: ocean water inside the state line (it needs
  the shore fishing interviews our cleaned set leaves out), sharks (interviewers often write only "shark"), usual depth, and month.
- **Guesses stay marked.** A check that fails when a source or table entry marked as an inference is the only thing behind a scored value.
- **Quotes for magazine and captain lines.** Store the date read and the sentence with each line, so a wrong one shows up without opening the page.
