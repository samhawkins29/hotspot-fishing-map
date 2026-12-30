# What the Panhandle still lacked, December 2026

Samuel (Dec 29, 2026, voice) asked for Destin to have everything Jacksonville has. Laying the areas side by side left a short list for the Panhandle: fish with no local advice, and months the
map hid though anglers catch the fish. `apply.py` adds what was found, `month_test.py` is the test, `changes.json` the settings.

## Months

NOAA dock interviews 2005-2025, Florida Panhandle, 43,928 trips, comparing like trips with like trips. A month shows from about a quarter of the best months.

| Fish, month | Share of its best months | What we did |
|---|---|---|
| Pigfish, all year | November and December on top, March lowest | **Changed.** The old months ranked 2015-2025 trips worse than luck (0.46). Months picked from 2005-2014 alone: 0.63 (gain 0.08 to 0.26) |
| Lane snapper, December | 0.41, 9 trips | **Shown faintly** |
| Blue runner, November | 0.29, 29 trips in 12 of 21 years | **Shown faintly** |
| Mangrove snapper, January | 0.24, 10 trips | Stays hidden |
| Ladyfish, April | 0.13 | Stays hidden |
| Jacks and gafftopsail catfish, December | 0.48 and 0.31, but in only 5 of 21 years | Stay hidden |

An earlier list had mangrove snapper in January and ladyfish in April as wrongly hidden. It smoothed the months, so a strong May spilled into April. Pull request 190 has jacks in November and gafftopsail in March.

## Advice

- **White trout:** Pensacola Bay and Garcon Point bridges in fall and winter. One captain and two older charter reports, and the docks agree on the months.
- **Lionfish:** a spear, not a rod (FWC), and how divers at the Destin derby find them.
- **Mullet:** when they leave the bays and what to look for (UF/IFAS, Pensacola), and how to catch one on a rod (Florida Sportsman, not local).
- **Vermilion snapper and triggerfish:** how often charters caught them outside summer. Catches count fish let go, so this is not about when they are open.

## Still missing

- A local captain on mullet. The best threads are on the Pensacola Fishing Forum, which now sends readers like us to a pay gate, so they were not read.
- White trout anywhere but Pensacola Bay.
- Midwinter past 10 miles: 40 charters asked in December to February, 2015-2025.
- More named places explained (`named_hotspots`): not done, because the app does not show that list anywhere yet.
