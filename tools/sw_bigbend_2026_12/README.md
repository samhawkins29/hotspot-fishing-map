# Southwest Florida and the Big Bend, Dec 29, 2026

Samuel (voice, Dec 29): "start spinning off and try to get the same information we've got for our Northeast Florida area in all other areas of Florida" and
"I want you to check every panhandle fish and every gulf fish because we haven't really worked over there." This folder is the Southwest (Pasco to Naples) and
Big Bend (St. Marks to Pasco) part.

## What was wrong

1. **Hidden months.** A fish-month under 0.4 shows nothing on the map. For 20 fish, months were hidden in which anglers here do catch the fish.
2. **No scores in the deep Gulf.** The Southwest area stopped at 85.0 W and 25.8 N. 4,162 of the 5,209 NOAA longline sets (1992-2005) west of southwest
   Florida were outside it, so swordfish, tuna and marlin water showed nothing.
3. **Little local advice.** The Big Bend had only a few people in the library, mostly inshore guides.

## Files

| File | What it does |
|---|---|
| `hidden_months.py`, `hidden-months.json` | Every hidden month next to NOAA dock interviews, 2015-2025. Needs the project files |
| `build_changes.py`, `changes.json` | Turns that into 89 settings, each with its reason. Ran once, before `apply.py`. Don't rerun it: it reads the current rules as "old". The yellowtail depth was added to `changes.json` by hand after the first map pictures showed its best spots in 45-55 ft |
| `apply.py` | Writes the settings into the rules. Safe to run again. `--check` shows what differs, `--undo` puts the old values back |
| `best_months.py` | The "Best in ..." lines, with each half of the ten years on its own. Needs the project files |
| `add_tips.py`, `add_lines.py` | 50 tips from 20 captains new to the library, 52 card lines, 4 slow-bite lines. Ran once |
| `water_temp.py`, `water-temp.json` | Second round: satellite surface temperature next to 173,941 dock interviews, 2005-2025, by county and day. Needs the project files, pandas and h5py (about 2 minutes) |
| `gaps.py` | Second round: 66 tips, card and slow-bite lines, bay notes, Middle Grounds lines, tripletail's winter temperature. Safe to run again. After a conflict take main's data files, run it, then the builds |

## How a month was set

- 0.2 + 0.8 x (the month's catch rate against the fish's best months), times the fish's best value. Same idea as the angler survey round, our judgment.
- Never under 0.4, or it would stay hidden. Never above the neighboring months that already showed.
- Fish with fewer than 150 catches here only go to 0.4, the lowest that shows.

## Limits

- Dock interviews have **no positions**. They say a fish is caught here in that month, not on which spot.
- **Tripletail in winter, Southwest:** shown in the Gulf only, not up the rivers: 65 of 3,099 trips inside 3 miles had one December to March, 32 of 20,878 in the bays. The app also needs water of 68°F, a guess, so in late
  December only the south end off Naples and Marco lights up. Interviews carry no temperatures, so the 68 was left alone. **Fixed in the second round:** with satellite temperature added, the Southwest now shows them down to 62°F, best from 72.
- Little tunny in the Big Bend rests on 33 catches, spread over several years. Graysby (82 trips) is thin too.
- Some Southwest yellowtail boats may have fished toward the Tortugas. 156 of 839 interviewed Collier County offshore trips had one.
- The deep-water area rests on longline sets from 1992 to 2005, and on nobody's recent trips.
- **Not checked: the Cuba and Mexico lines.** So south of 25.7 N and west of 85.0 W nothing is scored. The lines on an official chart decide where you may fish.
- Where the areas meet, strips of about 9 miles change area: the Keys lose about 1,200 cells west of 84.0 W to the Southwest, and the Panhandle and Big Bend a thin strip near 28.15 N.
- Most articles were read through a page summary, twice, the second time for exact quotes. Six tips that did not hold up in the second reading were dropped.

## Left hidden on purpose

| Fish | Why |
|---|---|
| Permit, Big Bend | 34 trips, in winter, most likely in warm outflows |
| Bonnethead in winter, Big Bend | One county, one year (dropped in an earlier round too) |
| Snook north of 29.3 N | Danny Allen catches big ones at Cedar Key, but the interviews are thin. The area up to Cedar Key already shows them |
| Yellowtail snapper, Big Bend | 24 trips. Two captains catch them at the Middle Grounds, 80-100 ft. The Middle Grounds now has its own card lines, but no yellowtail score: it can't be tested |
| Mahi in winter and African pompano, Southwest | Too few catches |
| Hogfish best months, Big Bend | 2015-19 and 2020-25 disagree |
| Red snapper and gag best months, Big Bend | The open season decides when people go |
