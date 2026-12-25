# Captains' claims against real catches (2026-12-25)

Samuel (Dec 24) asked whether captains' advice makes the hot spots better, tested only on catches from the water each captain fishes.
The test changed nothing by itself. Samuel then picked the fish whose months to change: see [the last section](#the-months-changed-samuels-pick-2026-12-25).

| File | What it is |
|---|---|
| `claims.json` | 165 checks from 110 tips, and the pass rules. Committed before any of them was compared with a catch |
| `claims-2.json`, `results-2.json` | Round 2: the 91 seminar tips. Run with a final argument `2` |
| `claims-3.json`, `results-3.json` | Round 3: tournament captains' podcasts. Run with a final argument `3` |
| `seasons.py`, `season-changes.json` | The months changed afterwards |
| `load.py`, `sst.py` | Fetch and pack the data |
| `run.py` | Runs every check, about a minute. Writes `results.json`, one row per check with the tip id |

**Home area.** `experts[].region_ids` is the water a captain regularly fishes. `tips[].regions` is where the one claim applies. A claim is
tested in `tips[].regions`, or in the home area when that is empty.

## Data

- Seasons, moon, start time, water temperature, fish length: NOAA dockside interviews (MRIP), about 458,000 boat parties and shore groups, 2005-2025.
  Seasons use **2005-2014 only**: the app's seasons were corrected with 2015-2025.
- Depth: NOAA/state trap sets (SERFS), NOAA diver counts (NCRMP), Gulf cameras and longlines, NOAA longline logbooks for swordfish.
- Water temperature: NOAA OISST at six points.
- Mutton size by depth: Florida's observers on charter and head boats, 2009-2022 (SEDAR79-DW-04, Figure 3).

All are government surveys. The mutton lengths were read off the figure, so they are good to about half an inch.

## Result

40 hold, 21 don't, 104 can't be judged (39 for too few catches, 17 because the test turned out unfair, the rest too close to call; see `why` in `results.json`).

- **Captains know their seasons.** 70 month claims had enough catches. 32 held (46%). Moving the same months round the calendar passes 21% of the time.
- **The app mostly knows them already.** Fishing the captain's months instead of the app's own best months: 0.98 times the catch on average. Better in 18, worse in 21,
  no clear difference in 31. Swapping captains' months in wholesale would not help.
- **A few would help.** Eight month checks beat the app in 2005-2014 and again in 2015-2025 (marked "both periods"). Tripletail off Canaveral is the ninth case, below.
- **No test here says which of two spots is better.** Dock interviews give a county and a distance band, not a position, so the blue-water coin flip
  (wahoo, mahi, yellowfin) is still open. That takes catch log records.

### Tripletail off Canaveral (Travis Tanner, Dave Ferrell: December to February)

In the ocean, 2.1% of boats caught one in December to February against 0.85% the rest of the year (2.2 times, 1.5 to 3.1), 186 catches, in both periods.
November to March is stronger still (2.9 times, 2.1 to 4.1), but that window was chosen after looking. In the lagoon it is the other way round: more in late spring and summer.
The app has winter as slow for the whole area. The pre-set check used only water past 3 miles; the pooled ocean figures here were worked out afterwards.

### Big mutton in 150 to 250 ft (Mike Genoun: Keys and southeast Florida)

Average fork length of mutton caught on charter and head boats:

| Depth | Keys (1,140 fish) | Southeast Florida (2,400 fish) |
|---|---|---|
| under 100 ft | 13.4 in | 14 in |
| 100-130 ft | 19.2 in | 14.4 in |
| 130-165 ft | 17.6 in | 14.5 in |
| 165-260 ft | 19.3 in | 14.8 in |

Half right. In the Keys, past 100 ft the fish are about 5 inches longer, but 150-250 ft is no better than 100-130. Off southeast Florida depth makes little difference.
Fish kept from September to February are not bigger (0.4 in shorter). These boats' catches say how big, not how many per hour, so they don't show a better catch rate out deep.
The app's best band (30-120 ft) covers the small fish and just the start of the big ones.

## Limits

- **Four sets of checks were thrown out after seeing the numbers**, whichever way they came out (`raw_verdict` keeps the first answer). Start time: the survey does not record the
  run home, so boats that ran far look like late starters. Three Keys depth tips: the captain said fish were there in some month, not that it beats deeper water, and divers count in summer.
- Wahoo around the full moon off southeast Florida passes the pre-set rule, but not in the water past 3 miles (1.08, 0.81 to 1.42). Treat it as unproven.
- A share of boats depends on what people were after. Closed seasons move that too, most for gag, triggerfish and snook.
- Gag inland are mostly small fish let go. The pattern is weaker past 9 miles (1.25 times).
- Survey traps are set in spring to fall and catch many small red snapper: off NE Florida more in 60-100 ft, but averaging 1.3-2.2 lb against 5 lb and up past 120 ft.
- Jacksonville wahoo and blackfin claims can't be judged: 10 wahoo in 1,300 offshore interviews. Rigs, bait, speed and tide aren't in any catch data.

## Claims that hold

Inside vs outside: percent of boats (or survey sites) with the fish; swordfish per 1,000 hooks. Against the app: catch in the captain's months or depths over the app's best ones.

| Tip | Fish | Area | Kind | Inside vs outside | Ratio (90% range) | Against the app's own best |
|---|---|---|---|---|---|---|
| cockerham_fall_flounder | southern_flounder | NE | months | 7.1 vs 4.0 | 1.77 (1.47 to 2.09) | 1.0 |
| tim_altman_summer_kings_tarpon | king_mackerel | NE | months | 9.7 vs 4.1 | 2.37 (1.58 to 3.52) | 0.74 |
| jimmy_laidler_summer_bottom_calendar | gray_triggerfish | NE | months | 14.9 vs 5.7 | 2.61 (1.56 to 4.53) | 1.81 yes, both periods |
| rick_ryals_bsb_season_temp | black_sea_bass | NE | months | 46.4 vs 28.0 | 1.65 (1.3 to 2.15) | 1.28 yes, both periods |
| genoun_mango_summer | gray_snapper | ECF | months | 3.9 vs 2.6 | 1.49 (1.06 to 2.08) | 1.07 |
| travis_tanner_tripletail_season_depth | tripletail | ECF | months | 2.3 vs 1.0 | 2.36 (1.25 to 4.72) | 2.86 yes |
| jim_ross_yt_flounder_move_shallow_in_fall_then_into | southern_flounder | ECF | months | 1.2 vs 0.7 | 1.88 (1.43 to 2.48) | 1.08 |
| jim_ross_yt_flounder_move_shallow_in_fall_then_into | gulf_flounder | ECF | months | 0.9 vs 0.3 | 3.09 (2.04 to 4.53) | 2.03 yes |
| dave_ferrell_yt_flounder_fall_bait_from_the_creeks | southern_flounder | NE/ECF | months | 4.0 vs 2.2 | 1.85 (1.56 to 2.17) | 1.14 yes |
| jimbo_kite_season_bait | sailfish | SE | months | 3.3 vs 2.3 | 1.42 (1.09 to 1.82) | 0.8 |
| mike_genoun_yt_kite_fish_year_round_species_shift_by_se | sailfish | SE | months | 4.5 vs 2.1 | 2.12 (1.68 to 2.67) | 1.09 |
| mike_genoun_yt_peak_in_fall_winter_74_80_f_water | wahoo | SE | months | 1.0 vs 0.7 | 1.5 (1.09 to 2.05) | 0.99 |
| mike_genoun_yt_peak_dolphin_season_may_july | dolphinfish | SE | months | 21.1 vs 16.0 | 1.32 (1.18 to 1.45) | 0.95 |
| josh_jorgensen_little_tunny_bonito_july | little_tunny | SE | months | 28.8 vs 11.7 | 2.46 (2.07 to 2.87) | 1.39 yes, both periods |
| george_poveromo_yt_summer_bonito_run_with_the_kings | little_tunny | SE | months | 24.4 vs 9.4 | 2.61 (2.35 to 2.93) | 1.17 yes, both periods |
| mike_genoun_yt_snook_inlets_moving_water | common_snook | SE | months | 6.0 vs 4.0 | 1.51 (1.26 to 1.85) | 1.0 |
| mike_genoun_yt_marathon_dolphin_season_late_apr_oct | dolphinfish | KEYS | months | 32.3 vs 14.9 | 2.17 (1.97 to 2.43) | 0.95 |
| joel_brandenburg_cobia_gulf_wrecks | cobia | KEYS | months | 2.1 vs 1.2 | 1.85 (1.29 to 2.67) | 1.06 |
| joel_brandenburg_sailfish_kite_or_bump | sailfish | KEYS | months | 14.2 vs 3.1 | 4.6 (3.63 to 5.94) | 1.29 yes |
| joel_brandenburg_spanish_cero_gulf_hardbottom | spanish_mackerel | KEYS | months | 3.7 vs 1.5 | 2.47 (1.87 to 3.29) | 1.0 |
| joel_brandenburg_spanish_cero_gulf_hardbottom | cero | KEYS | months | 15.2 vs 6.2 | 2.46 (2.09 to 2.88) | 1.25 yes |
| jamie_connell_blackfin_deep_squid | blackfin_tuna | KEYS | months | 13.9 vs 7.3 | 1.92 (1.36 to 2.53) | 2.94 yes, both periods |
| greg_stamper_tarpon_boca_sanibel | tarpon | SW | months | 0.9 vs 0.3 | 2.89 (1.94 to 4.03) | 0.81 |
| see_ya_dude_yt_tarpon_stack_in_passes_and_along_beaches | tarpon | SW | months | 0.9 vs 0.1 | 6.18 (4.63 to 8.46) | 1.11 yes |
| garrett_drogue_fall_mullet_run_snook_reds | common_snook | SW | months | 11.1 vs 6.9 | 1.61 (1.49 to 1.74) | 1.19 yes, both periods |
| garrett_drogue_fall_mullet_run_snook_reds | red_drum | SW | months | 15.1 vs 9.5 | 1.59 (1.48 to 1.69) | 1.05 yes, both periods |
| randall_shaw_yt_troll_bite_improves_as_fall_water_cools | gag | SW | months | 6.3 vs 3.8 | 1.64 (1.46 to 1.81) | 1.48 yes, both periods |
| mike_genoun_yt_sheepshead_tampa_bay_rubble | sheepshead | SW | months | 11.4 vs 3.2 | 3.53 (3.26 to 3.85) | 1.0 |
| chris_nguyen_pcb_sheepshead_spring | sheepshead | PAN | months | 8.6 vs 3.0 | 2.84 (2.15 to 3.69) | 1.05 |
| fishingbooker_yt_mahi_wahoo_blackfin_peak_in_summer_off_p | dolphinfish | PAN | months | 7.4 vs 1.8 | 4.03 (3.18 to 5.32) | 1.13 yes |
| fishingbooker_yt_mahi_wahoo_blackfin_peak_in_summer_off_p | wahoo | PAN | months | 2.4 vs 1.2 | 1.96 (1.32 to 2.91) | 1.3 |
| logan_otwell_yt_mackerel_running_with_69_70_f_water_in_a | spanish_mackerel | PAN | months | 17.1 vs 8.4 | 2.05 (1.62 to 2.55) | 1.38 yes |
| mike_genoun_yt_best_days_around_full_moon_early_outgoin | wahoo | SE | moon | 1.2 vs 0.9 | 1.35 (1.08 to 1.7) |  |
| logan_otwell_yt_mackerel_running_with_69_70_f_water_in_a | spanish_mackerel | PAN | temp | 16.5 vs 8.8 | 1.59 (1.08 to 2.39) |  |
| rick_ryals_bsb_depth | black_sea_bass | NE | depth | 77.4 vs 9.4 | 8.2 (4.97 to 13.23) | 0.77 |
| lloyd_ledges | red_snapper | ECF | depth | 46.6 vs 30.4 | 1.54 (1.15 to 2.03) | 1.35 yes |
| sea_squatch_fishing_yt_red_snapper_thick_from_9_to_25_miles_out | red_snapper | NE | depth | 47.4 vs 18.5 | 2.57 (1.62 to 4.15) | 2.24 yes |
| genoun_ytail_depth | yellowtail_snapper | KEYS | depth | 50.0 vs 29.2 | 1.71 (1.37 to 2.06) | 1.08 yes |
| fisher_family_adventures_yt_reds_on_hard_bottom_60_340_ft_bigger_dee | red_grouper | SW | depth | 40.2 vs 6.6 | 6.06 (3.96 to 10.94) | 0.88 |
| peeples_sword_destin_depth | swordfish | PAN | depth | 35.1 vs 14.4 | 2.44 (1.93 to 2.82) | 0.79 |

## Claims that don't

| Tip | Fish | Area | Kind | Inside vs outside | Ratio (90% range) | Against the app's own best |
|---|---|---|---|---|---|---|
| sipler_best_months | red_drum | NE | months | 16.6 vs 18.2 | 0.91 (0.8 to 1.03) | 0.73 |
| eric_davis_yt_kings_available_year_round_jacksonville | king_mackerel | NE | months | 1.1 vs 8.2 | 0.14 (0.02 to 0.34) |  |
| kyle_kosiba_kings_season | king_mackerel | ECF | months | 6.1 vs 11.3 | 0.54 (0.41 to 0.7) | 0.54 |
| mike_genoun_smoker_where | king_mackerel | NE/ECF/SE | months | 3.6 vs 4.6 | 0.36 (0.27 to 0.5) | 0.55 |
| scott_fawcett_summer_sails | sailfish | SE | months | 0.8 vs 3.1 | 0.27 (0.19 to 0.37) | 0.21 |
| josh_jorgensen_dolphinfish_april_slow | dolphinfish | SE | months | 20.3 vs 17.0 | 1.2 (0.99 to 1.42) |  |
| mike_genoun_yt_mangrove_july_august_moons | gray_snapper | KEYS | months | 27.4 vs 33.6 | 0.81 (0.66 to 0.97) | 0.84 |
| nate_sklorenko_seasons_passes_mangroves | red_drum | SW | months | 10.3 vs 11.1 | 0.93 (0.86 to 1.01) | 0.72 |
| greg_stamper_trout_corks_cooling | spotted_seatrout | SW | months | 20.7 vs 22.7 | 0.91 (0.84 to 0.98) | 0.92 |
| garrett_drogue_fall_mullet_run_snook_reds | permit | SW | months | 0.0 vs 0.1 | 0.53 (0.19 to 0.99) | 0.51 |
| garrett_drogue_winter_offshore_mix | yellowtail_snapper | SW | months | 1.7 vs 3.1 | 0.54 (0.29 to 0.88) | 0.61 |
| garrett_drogue_winter_snook_backcountry | red_drum | SW | months | 10.3 vs 11.1 | 0.93 (0.86 to 1.01) | 0.72 |
| capt_matt_gon_yt_trough_pattern_works_winter_into_april | spotted_seatrout | BIGBEND | months | 25.5 vs 31.4 | 0.81 (0.72 to 0.92) | 0.88 |
| fishingbooker_yt_mahi_wahoo_blackfin_peak_in_summer_off_p | blackfin_tuna | PAN | months | 1.2 vs 3.5 | 0.36 (0.24 to 0.53) | 0.53 |
| mike_genoun_yt_mangrove_july_august_moons | gray_snapper | KEYS | moon | 23.4 vs 28.5 | 0.82 (0.64 to 1.04) |  |
| price_sword_moon | swordfish | SE | moon_longline | 30.5 vs 32.4 | 0.94 (0.87 to 1.04) |  |
| mike_genoun_yt_mutton_big_150_250 | mutton_snapper | SE/KEYS | size |  vs  | -0.4 (-0.6 to -0.2) |  |
| mike_genoun_yt_dolphin_winter_closer | dolphinfish | SE | size |  vs  | 0.0 (-0.4 to 0.5) |  |
| reel_hazardous_yt_small_spots_in_170_185_ft_hold_triggers | gray_triggerfish | NE | depth | 13.0 vs 18.6 | 0.7 (0.46 to 1.03) | 0.94 |
| lloyd_ledges | vermilion_snapper | ECF | depth | 10.8 vs 19.4 | 0.55 (0.27 to 0.99) | 0.48 |
| lloyd_ledges | gray_triggerfish | ECF | depth | 11.1 vs 16.4 | 0.67 (0.42 to 0.98) | 0.51 |

Size rows: inches, claim minus the rest.

## Round 2: the 91 seminar tips (pull request 130)

Same rules, same data. `claims-2.json` was committed before anything was run, and lists every one of the 91 tips: 17 could be checked, 74 could not
(49 are rigs, bait or technique, 10 need an exact spot or depth, 8 are deep water no survey covers, 6 need the hour or tide, 1 covers nearly every day). Results: `results-2.json`.

29 checks: **10 hold, 4 don't, 15 can't be judged.** Of 15 month checks with enough catches 8 held; random months pass 22% of the time.
Against the app's own best months: better in 3, worse in 3, no clear difference in 9. Seven checks were not fully blind, because round 1 had shown part of the answer (`seen`).

- **Mangrove snapper on Keys patch reefs in winter (Mike Genoun) beats the app in both periods.** 41% of boats close to shore caught them in December to February, 30% the rest of the year.
  The app rates every month the same. Caution: among the 158 boats that said they were after them there was no difference (1.04), so part of it may be what people fish for in winter.
- **Permit on Keys wrecks, March to May (Genoun): right months.** 1.3% against 0.2% of boats past 3 miles, on only 54 catches. It beats the app in 2005-2014 but not clearly in 2015-2025 (1.38, 0.99 to 1.93).
- **Blackfin off southeast Florida in May and June (Genoun): right about size, not about numbers.** Fish averaged 21.5 in against 17.4 in the rest of the year; boats caught them no more often.
- **Wahoo in the days before the full moon (Steve Grant, Jacksonville): no sign of it, but not settled.** On 758 longline sets off Jacksonville the rate was 1.08 times the other days (0.55 to 1.28);
  on 4,816 sets when Canaveral is added, 1.00 (0.88 to 1.26). Longlines are not trolling lures. The boats' own catches are too few (38).
- **Wahoo in 700 to 1,100 ft (Grant): can't be judged** (1.12, 0.81 to 2.24).
- **Bigger yellowtail in 80 to 120 ft (Genoun): can't be judged.** The Florida observer paper picked for it (SEDAR64-DW-16) turned out not to give lengths by depth.

### Round 2 claims that hold

| Tip | Fish | Area | Kind | Inside vs outside | Ratio (90% range) | Against the app's own best |
|---|---|---|---|---|---|---|
| steve_crowder_yt_bull_reds_channel_edge_mayport | red_drum | NE | months | 18.7 vs 7.0 | 2.68 (1.56 to 4.43) | 1.1 |
| steve_crowder_yt_flounder_first_cold_front | southern_flounder | NE | months | 5.7 vs 3.9 | 1.47 (1.26 to 1.71) | 1.04 |
| randy_keys_yt_tb_kings_find_mackerel | king_mackerel | SW | months | 8.5 vs 1.6 | 5.19 (4.08 to 6.56) | 1.0 |
| mike_genoun_yt_sem_sail_80_180_blue | sailfish | SE | months | 3.8 vs 1.9 | 1.95 (1.5 to 2.5) | 0.92 |
| mike_genoun_yt_sem_permit_wrecks_100_200 | permit | KEYS | months | 1.3 vs 0.2 | 8.11 (4.32 to 16.76) | 1.23 yes |
| mike_genoun_yt_sem_patch_reefs_winter_30_40 | gray_snapper | KEYS | months | 41.3 vs 29.7 | 1.39 (1.23 to 1.58) | 1.27 yes, both periods |
| mike_genoun_yt_sem_patch_reefs_winter_30_40 | mutton_snapper | KEYS | months | 7.0 vs 5.1 | 1.37 (1.0 to 1.85) | 1.22 |
| mike_genoun_yt_sem_pier_first_third | florida_pompano | SE | months | 0.4 vs 0.1 | 3.93 (1.87 to 8.78) | 1.17 |
| mike_genoun_yt_sem_blackfin_may_june | blackfin_tuna | SE | size | 21.5 vs 17.4 in | 3.7 in longer (2.8 to 4.4) |  |
| justin_ritchey_yt_micro_jigs_70_100 | lane_snapper | ECF | depth | 6.5 vs 3.2 | 2.04 (1.14 to 3.65) | 1.03 |

### Round 2 claims that don't

| Tip | Fish | Area | Kind | Inside vs outside | Ratio (90% range) | Against the app's own best |
|---|---|---|---|---|---|---|
| spencer_brogden_yt_surf_trout_west_wind_mornings | spotted_seatrout | NE | months | 0.8 vs 4.4 | 0.17 (0.02 to 0.43) | 0.2 |
| mike_genoun_yt_sem_blackfin_may_june | blackfin_tuna | SE | months | 1.4 vs 1.8 | 0.78 (0.56 to 1.04) | 1.0 |
| mike_genoun_yt_sem_patch_mangroves_may_june | gray_snapper | KEYS | months | 21.6 vs 34.8 | 0.62 (0.51 to 0.73) | 0.66 |
| mike_genoun_yt_sem_pier_first_third | common_snook | SE | months | 0.2 vs 0.7 | 0.35 (0.19 to 0.55) | 0.23 |

The seatrout and snook rows are about where or how to fish in that season. What fails is only that the season is a good one for that fish near the beach.

## Round 3: tournament captains' podcasts (pull request 139)

`claims-3.json` was committed before anything was run; results in `results-3.json`. 10 checks from 5 tips: 1 holds, 3 don't, 6 can't be judged. Nothing in the app was changed.

- **Wahoo in the four days after the full moon (Kris Nowicki): a promising sign, not proof.** On 4,816 longline sets off Jacksonville and Canaveral, 1.76 times the catch per hook of other days (1.46 to 2.40).
  Nearly all of that is off Canaveral (1.93). Off Jacksonville alone, his own water, it is 1.16 and does not pass. Looked at afterwards: the four days before the full moon were as good, southeast Florida shows little (1.21, 0.95 to 2.52),
  and the Keys (0.66) and Gulf (0.85) lean the other way. Longlines are not trolled lures, and these sets are from 1992 to 2005.
- **Wahoo in the three days up to the new moon (Nowicki): no sign** (1.11 off Jacksonville, 0.97 with Canaveral).
- **Kings off West Palm, January to March (Nathan Stuart): not more fish** (0.76, 0.65 to 0.86, all of southeast Florida), and the average fish is a bit shorter. Looked at afterwards, 42 inch and longer kings were a bigger share
  of the measured fish in those months (9.4% against 3.6% in 2005-2014, 4.1% against 2.3% in 2015-2025), which is what a tournament captain is after.
- **Sailfish off Stuart in July and August (Art Sapp): slow in 2005-2014** (0.51, 0.23 to 0.87, Martin and St. Lucie docks). In 2015-2025 those months did better there than the app's (1.74, 0.96 to 3.05), too close to call.
- **Can't be judged:** wahoo in 100 to 130 ft off Jacksonville and at 67 to 69 F (no survey has the depth or temperature of trolled wahoo; 10 wahoo in 1,303 offshore interviews), sailfish in 80 to 200 ft in the Keys, and wreck permit off southwest Florida (7 catches).

## The months changed (Samuel's pick, 2026-12-25)

Samuel chose to change the months of the fish where captains beat the app. `seasons.py` works them out from the 2005-2025 interviews (method in the file), `season-changes.json` holds
old and new values, and `tools/angler_survey_2026_12/apply_seasons.py` puts them in the app. Only the area named changes, and no fish's best value goes up.

Test: months worked out from one set of years, scored on the other. Boats that caught one in the season's four best months, app's old months against new:

| Fish | Area | New best months | 2015-2025 (set from 2005-2014) | 2005-2014 (set from 2015-2025) |
|---|---|---|---|---|
| tripletail | off Canaveral, ocean | Nov-Jan, Mar | 1.0% to 2.1% | 1.0% to 2.0% |
| black sea bass | Jacksonville | Nov-Mar | 22.2% to 30.0% | 38.7% to 53.0% |
| gray triggerfish | Jacksonville | Sep-Oct | 11.3% to 14.6% | 8.5% to 13.5% |
| blackfin tuna | Keys | Aug-Oct | 12.7% to 17.0% | 7.6% to 11.1% |
| gag | southwest, past the passes | Nov-Mar | 16.8% to 25.0% | 20.6% to 27.5% |
| little tunny | southeast | Jun-Aug | 21.1% to 22.0% | 21.1% to 22.5% |
| snook | southwest | Apr-Jun, Sep-Oct | 18.8% to 20.2% | 9.4% to 10.3% |
| red drum | southwest | no change | 14.7% | 14.4% |

Second test, on 1990-2004: years used neither by the app nor above (ps_1990_1994, ps_1995_1999 and ps_2000_2004 from the same NOAA folder). Another session ran it with its own code and it was
repeated here. Catch in the new four best months over the old ones, 90% range: sea bass 1.71 (1.58 to 1.87), gag 1.32 (1.28 to 1.36), blackfin 1.25 (1.13 to 1.38), snook 1.13 (1.10 to 1.16), bonito 1.09 (1.07 to 1.11).
Two are less sure:

- **Tripletail: winter being best is recent.** The months first proposed gave 0.98 (0.79 to 1.19) there, on 490 catches: March to June was best then, above all inside 3 miles. By month, 1990-2004:
  1.2 2.3 3.8 5.1 3.7 3.2 0.7 0.6 1.2 2.5 3.3 2.9%. In every period July and August are poor and November to March is not slow, and past 3 miles the new months win throughout. Recent years count most, so November to January stays
  on top, but March went up from 0.55 to 0.7 and April from 0.5 to 0.6 by hand after seeing this. With that the ocean ratio is 1.11 (0.89 to 1.37) in 1990-2004, 2.11 in 2005-2014 and 2.50 in 2015-2025; inside 3 miles the old spring run still favors the old months (0.73).
- **Triggerfish: thin.** Past 3 miles 1.22 (0.95 to 1.53) on 106 catches, so the old years neither confirm nor contradict it.

- **Red drum stayed as it was.** The app already has August to November as best. The dip the rest of the year mostly goes away among boats that were after redfish.
- **Gag:** the captain's October and November held in the bays, where the fish are mostly small. Past the passes, where the app scores gag, November to March is best, so that is what was set. Keeping them is closed for part of that, and the app's closed season notes still apply.
- **Tripletail:** the ocean only. In the lagoon they do the opposite, so the inshore map keeps its old months (`season_by_region` in `data/inshore-rules.json`).
- **Sea bass and triggerfish off Jacksonville:** NOAA trap crews (April to September) caught sea bass as well in late summer as in spring, and triggerfish best in April and May. So sea bass gets one value for April to October and triggerfish one for April to August. The traps are not set in winter, so they can't confirm that winter is better.
- No month goes under 0.5, so a slow month never hides a fish.
- This shows what anglers caught, not how many fish were there.
