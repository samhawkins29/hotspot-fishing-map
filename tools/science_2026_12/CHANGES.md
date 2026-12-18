# Science round 2026-12-18: what changed

Rules file: `data/hotspot-rules.json` v1.1 (85 species, 194 sources). Applied by
`tools/science_2026_12/apply.py` from the reviewed patches in that folder. Per-species science summaries with
citations are in `species/`, the evidence in `evidence/` and `offshore-review/`, and the independent check in `BACKCHECK.md`.

## Why the offshore spots were off
- Pelagic depth bands ran 150 to 20,000 ft with a 0.2 floor, so depth did nothing; the "no front" value was 0.5,
  so fronts barely mattered. Off Mayport in December about 30,000 cells scored 60+ for wahoo (all water from 100 to 6,000 ft).
- Nothing in the model knew where the bottom drops off.
- Reef fish: the core depth bands were flat and wide, structure reached out 0.75 nm (tagged red snapper stay about
  20 m from their reef), and a cluster bonus made fields of small modules beat natural ledges, so amberjack and red snapper
  top spots piled onto 60–120 ft artificial reefs.

## Engine changes (js/hotspot-engine.js, js/hotspot-worker.js)
1. **Drop-off (slope) term.** Computed once from the depth grid: steep bottom (80 ft/nm Atlantic/Keys, 40 Gulf) and the
   shelf break (steep and inside each region's shelf-edge depth band). Score fades with distance. Weights 0.05–0.28, kept
   small because the evidence is descriptive (ICCAT, Kraus 2011, Teo & Block 2010, SAFMC EFH-HAPC humps).
2. **Per-species front floor** (0.30–0.40 for front-driven pelagics). A cloud gap no longer beats measured "no front".
3. **Soft maximum depth** (`gate_max: false`): deep water tapers instead of being cut off (mahi, wahoo, marlin, sailfish, blackfin).
4. **Regional depth bands** (`depth_ft_by_region`) and region-limited seasonal depths: the Atlantic and Gulf shelves differ.
5. **Structure scoring:** tall wrecks outrank low modules for amberjack, almaco, cubera, black grouper, scamp (moderate for
   red snapper, gag, vermilion, triggerfish); survey hard-bottom stations score as their own type with a position-error allowance;
   modules 0.75, concrete 0.85; cluster bonus 0.03 each (max 0.09); per-species type preference (natural bottom for red grouper,
   hogfish, black sea bass).

## Effect off Mayport (live Dec 18 satellite data)
- Wahoo NE: cells at 60+ fell from 30,442 to 13,649; top-spot zone moved from 52% at 120–200 ft (inshore of the warm water in
  December) to the shelf break and upper slope where the Gulf Stream edge is.
- Red snapper NE: top spots 62% at 60–120 ft → 44% at 60–120 and 51% at 120–200 ft (catch rates are as high shallow as deep
  off NE Florida, Mitchell et al. 2014, so both stay).
- Gag NE: 60–120 ft share 59% → 45%, 120–200 ft 26% → 52%.

## Depth and weight changes by fish

### Offshore pelagics

| Fish | Depth ft before (min/core/max) | Depth ft now | Weights before | Weights now | Drop-off term |
|---|---|---|---|---|---|
| Dolphinfish (mahi-mahi) | 60/150–20000/25000 | 60/150–1500/6000 (soft max) | sst 0.35 front 0.25 chl 0.20 depth 0.15 | sst 0.35 front 0.20 chl 0.25 depth 0.10 slope 0.10 | shelf break 0.10 |
| Wahoo | 100/150–600/6000 | 100/130–600/3000 (soft max) | sst 0.30 front 0.25 chl 0.05 depth 0.25 struct 0.20 | sst 0.30 front 0.20 chl 0.10 depth 0.10 slope 0.20 struct 0.10 | shelf break 0.20 |
| Sailfish | 60/90–300/3000 | 60/90–400/1500 (soft max) | sst 0.35 front 0.30 chl 0.15 depth 0.15 struct 0.05 | sst 0.30 front 0.25 chl 0.20 depth 0.10 slope 0.10 struct 0.05 | shelf break 0.10 |
| Blue marlin | 300/600–20000/25000 | 250/400–4000/15000 (soft max) | sst 0.35 front 0.35 chl 0.15 depth 0.15 | sst 0.30 front 0.30 chl 0.15 depth 0.15 slope 0.10 | shelf break 0.10 |
| White marlin | 300/600–20000/25000 | 250/330–4000/15000 (soft max) | sst 0.35 front 0.35 chl 0.15 depth 0.15 | sst 0.28 front 0.28 chl 0.17 depth 0.11 slope 0.17 | steep 0.17 |
| Swordfish | 600/1200–2400/25000 | 700/1200–3000/25000 | front 0.15 chl 0.05 depth 0.80 | front 0.26 chl 0.10 depth 0.47 slope 0.16 | steep 0.16 |
| Yellowfin tuna | 600/1000–20000/25000 | 300/600–6000/25000 | sst 0.35 front 0.35 chl 0.15 depth 0.15 | sst 0.25 front 0.30 chl 0.10 depth 0.25 slope 0.10 | shelf break 0.10 |
| Blackfin tuna | 100/150–800/6000 | 100/150–1200/3000 (soft max) | sst 0.35 front 0.25 chl 0.15 depth 0.15 struct 0.15 | sst 0.39 front 0.22 chl 0.17 depth 0.11 slope 0.06 struct 0.06 | steep 0.06 |
| Skipjack tuna | 200/400–20000/25000 | 150/300–20000/25000 | sst 0.35 front 0.35 chl 0.15 depth 0.15 | sst 0.35 front 0.25 chl 0.25 depth 0.10 slope 0.05 | shelf break 0.05 |
| Atlantic bluefin tuna | 600/1500–20000/25000 | 330/1500–20000/25000 | sst 0.35 front 0.40 chl 0.10 depth 0.15 | sst 0.30 front 0.35 chl 0.20 depth 0.10 | – |

### Coastal pelagics

| Fish | Depth ft before (min/core/max) | Depth ft now | Weights before | Weights now | Drop-off term |
|---|---|---|---|---|---|
| King mackerel (kingfish) | 10/30–150/650 | 10/30–150/650 | sst 0.35 front 0.20 chl 0.15 depth 0.20 struct 0.30 | sst 0.35 front 0.20 chl 0.20 depth 0.10 struct 0.15 | – |
| Cobia | 0/10–130/390 | 0/10–130/390 | sst 0.35 front 0.05 chl 0.05 depth 0.15 struct 0.40 | sst 0.40 chl 0.05 depth 0.10 struct 0.45 | – |
| Little tunny (false albacore, 'bonito') | 3/20–200/490 | 3/20–200/490 | sst 0.35 front 0.30 chl 0.15 depth 0.20 struct 0.15 | sst 0.35 front 0.20 chl 0.25 depth 0.10 struct 0.10 | – |

### Reef and bottom fish

| Fish | Depth ft before (min/core/max) | Depth ft now | Weights before | Weights now | Drop-off term |
|---|---|---|---|---|---|
| Red snapper | 30/60–300/620 | 40/70–220/450 + regional bands | sst 0.10 front 0.05 depth 0.35 struct 0.45 | sst 0.05 depth 0.40 struct 0.55 | – |
| Vermilion snapper (beeliner) | 60/80–180/400 | 50/90–250/450 | sst 0.10 front 0.05 depth 0.35 struct 0.35 | sst 0.05 depth 0.45 struct 0.50 | – |
| Gray (mangrove) snapper | 0/5–120/300 | 0/5–120/300 | sst 0.15 front 0.05 depth 0.35 struct 0.35 | sst 0.15 depth 0.40 struct 0.45 | – |
| Mutton snapper | 0/30–120/300 | 0/30–120/300 | sst 0.15 front 0.05 depth 0.35 struct 0.35 | sst 0.15 depth 0.45 struct 0.40 | – |
| Yellowtail snapper | 33/40–150/230 | 33/40–150/230 | sst 0.15 front 0.05 depth 0.35 struct 0.40 | sst 0.15 front 0.05 depth 0.40 struct 0.40 | – |
| Lane snapper | 0/20–120/400 | 0/20–130/400 | sst 0.15 front 0.05 depth 0.35 struct 0.30 | sst 0.15 depth 0.50 struct 0.35 | – |
| Cubera snapper | 0/10–120/300 | 0/30–180/400 | sst 0.15 front 0.05 depth 0.35 struct 0.45 | sst 0.10 depth 0.35 struct 0.55 | – |
| Gag grouper | 10/60–250/400 | 10/60–250/400 + regional bands | sst 0.10 front 0.05 depth 0.35 struct 0.45 | sst 0.05 depth 0.40 struct 0.55 | – |
| Red grouper | 10/60–300/600 | 20/70–300/450 + regional bands | sst 0.10 front 0.05 depth 0.35 struct 0.40 | sst 0.05 depth 0.55 struct 0.40 | – |
| Black grouper | 10/60–250/656 | 10/60–220/500 | sst 0.10 front 0.05 depth 0.35 struct 0.45 | sst 0.10 depth 0.35 struct 0.55 | – |
| Scamp | 60/130–300/400 | 40/130–280/620 | sst 0.05 front 0.05 depth 0.35 struct 0.45 | sst 0.05 depth 0.40 struct 0.45 slope 0.10 | shelf break 0.10 |
| Greater amberjack | 30/60–240/525 | 30/80–250/525 + regional bands | sst 0.10 front 0.10 depth 0.35 struct 0.50 | sst 0.05 front 0.10 depth 0.35 struct 0.50 | – |
| Almaco jack | 60/100–400/600 | 60/120–400/800 | sst 0.05 front 0.05 depth 0.35 struct 0.45 | sst 0.05 front 0.05 depth 0.40 struct 0.50 | – |
| Gray triggerfish | 40/80–200/350 | 40/70–220/400 | sst 0.10 front 0.05 depth 0.35 struct 0.40 | sst 0.05 depth 0.40 struct 0.55 | – |
| Hogfish | 0/10–100/250 | 0/15–120/250 + regional bands | sst 0.15 front 0.05 depth 0.35 struct 0.40 | sst 0.10 depth 0.40 struct 0.50 | – |
| Black sea bass | 10/30–150/300 | 15/45–160/350 | sst 0.10 front 0.05 depth 0.35 struct 0.40 | sst 0.05 depth 0.40 struct 0.55 | – |
| Red porgy | 60/80–300/400 | 60/100–300/500 | sst 0.05 front 0.05 depth 0.35 struct 0.40 | sst 0.05 depth 0.45 struct 0.50 | – |
| Blueline tilefish | 98/250–700/774 | 98/250–700/774 | depth 0.60 struct 0.30 | depth 0.55 struct 0.15 slope 0.30 | shelf break 0.30 |
| Snowy grouper | 400/575–730/1000 | 300/450–800/1000 | depth 0.60 | depth 0.72 slope 0.28 | steep 0.28 |
| Yellowedge grouper | 400/600–900/1200 | 400/525–1000/1200 | depth 0.70 | depth 0.80 slope 0.20 | shelf break 0.20 |

## Literature-round changes (temperature, seasons, spawning)
- **Wahoo**: sst max 89.6->87.8F (31C; ICCAT 20-30C preference, iccatwah2021); spawning filled Jun-Aug, Florida Atlantic/Bahamas/N Gulf (jenkins2009, iccatwah2021); caveat notes Pacific tag support (sepulveda2011). Season NE/ECF proposal rejected (spawning-only evidence); sst_confidence not raised (no new Florida data).
- **Sailfish**: sst opt_max 82.4->84.2F (72% of tagged-fish SST 25-29C, rooker2016_sailfish; kerstetter2011); dropped student-journal pratt2021; spawning Apr-Sep -> May-Sep, peak mid-Jul (richardson2009). KEYS season proposal rejected (spawning-only).
- **Blue marlin**: spawning filled May-Sep, Straits of Florida peak mid-Jul, N Gulf Loop Current (richardson2009, rooker2012). SE/KEYS season proposals rejected (spawning-only evidence).
- **White marlin**: sst 68/73.4/82.4 -> 71.6/75.2/84.2F (SST>22C preference, 24-29C epipelagic; iccatwhm2013); spawning filled Apr-Jul off E Florida/Straits (iccatwhm2013). Season proposals rejected (spawning-only).
- **Swordfish**: spawning filled year-round (Gulf larvae; authors' inference, low; rooker2012); moon caveat reworded: fish deeper at night near full moon (lerner2013).
- **Blackfin tuna**: BACKCHECK fail: pruzinsky2020 does not say where blackfin spawn (puts juveniles farther from the shelf break); removed 'offshore of the shelf break' from spawning.where and dropped pruzinsky2020 from sources.
- **Atlantic bluefin tuna**: sst opt 68-78.8 -> 71.6-80.6F, max 81.0->86.0F (spawning from ~24C, larvae 25.1-26.3C, adults below ~30C; muhling2011; note this overrides the older aoml2016 81F cap); SE/KEYS Jan-Apr 0.02->0.05 (tagged fish enter Gulf via the Straits, muhling2011); spawning filled Apr-Jun, Gulf HAPC (muhling2011, hmsefh2017). PAN/SW/BIGBEND season proposals rejected (spawning timing / unverified).
- **King mackerel (kingfish)**: ECF Jan-Mar 0.4 -> 0.5/0.5/0.55 (tagged Gulf kings winter as far north as Ft. Pierce, sutherland1980). Proposed ECF summer upwelling dip not adopted (barile2013 gives no catch values).
- **Cobia**: sst 66.2/69.8/80.6/91.4 -> 64.4/68.0/84.2/90.5F (Florida telemetry: most detections 20-30C, range 18.3-32.4C; replaces Chesapeake optimum); ECF/SE/KEYS seasons from Florida acoustic detections (Canaveral Jan-Feb peak, Sep-Oct absence; St Lucie/Jupiter Mar-May peak; Keys Apr-May arrivals) (perkinson2018).
- **Bluefish**: NE season reshaped to Jan peak, tapering by Apr, low summer (juvenile survey abundance, stormer2018); striped anchovy added as Nov-Mar forage; spawning note on possible local winter spawning (stormer2018, inferred).
- **Bull shark**: sst opt 77-87.8 -> 73.4-86.0F (adult preference 24-26C in SE FL, Gulf use >28C); SE season Nov-Feb high/Jun-Oct low (contradicted flat 0.6); KEYS spring-summer peak; sst_confidence low->medium (Florida adult telemetry) (rider2021).
- **Gray (mangrove) snapper**: sst opt_min 64.4->62.6F (17C growth threshold, hare2012); caveat notes few adult deaths in 2010 (trotter2025). Proposed lethal_min 11C and cold_rule not adopted (number only in unread wuenschel2012).
- **Mutton snapper**: spawning May-Jul -> Apr-Jul with lunar window (arrive FM-2, peak FM+5) (heidmann2024 timing confirmed in BACKCHECK; fwc_wdr). Season KEYS/SE/ECF proposals rejected (spawning-only or unverified).
- **Lane snapper**: spawning filled Mar-Jul, peaks May/Jul, 7-26 m (trejo2021; Tortugas aggregations secondary). Proposed Aug not in source, dropped. ECF season proposal rejected (anecdote).
- **Almaco jack**: spawning filled Apr-Oct, spring in SE Florida (gcoos_almaco; profile cites no references, low).
- **Gray triggerfish**: spawning filled May-Aug, sand nests by reef heads; forage adds bivalves and barnacles, polychaetes, gastropods (gsmfc_gtf).
- **Scamp**: spawning Apr-Jun -> Mar-Jun (Gulf late Feb-early Jun, 60-100 m; gsmfc_scamp). SST proposal not adopted: the 14-28C range is bottom temperature, not SST.
- **Goliath grouper**: spawning Jul-Sep -> Aug-Oct new moons (Jul = migration), sites Jupiter/Palm Beach-Martin and Lee Co., not Keys reef tract (koenig2017, ellis2023); NE/ECF dip and SE Aug-Sep peak from acoustic tracking of spawning migrants (ellis2023).
- **Black sea bass**: spawning Mar-Apr -> Feb-May, peak late Mar (vecchio2025).
- **Red porgy**: spawning filled Mar-Apr peak, pair spawning on live bottom (safmc2018rp). Proposed Feb not in verified source, dropped.
- **Yellowedge grouper**: spawning filled Mar-Sep peak (Gulf Feb-Nov), shelf-edge/upper-slope (gcoos_yellowedge; profile cites no references).
- **Common snook**: cold_rule text and caveats: actual 2010 kill trigger <=10C for >=6 h, survival days at 10-12C, lab 7.6-8.9C (blewett2014); 75.6% abundance drop (adams2012). Thresholds unchanged (evidence says keep 12C flag).
- **Tarpon**: sst opt_min 75.2->71.6F, max 93.2->95.0F (Nov-Apr 20-26C, max 35C); spawning May-Sep -> Apr-Jul, slope 100-200 m S of Keys and W of Boca Grande (luo2019, replacing press release um_tarpon2020).
- **Bonefish**: spawning.where filled with offshore deep-dive spawning (Bahamas; lombardo2020); months left empty because the Nov-Apr timing rests on unverified danylchuk2011.
- **Florida pompano**: spawning contradicted: Apr-Jun,Sep-Oct -> Feb-Sep (peak Mar-Jun), near beaches and passes (fwc_pomp_res).
- **Gulf flounder**: spawning filled Oct-Jan, peak late Oct-Nov, offshore (fitzhugh2008). PAN/BIGBEND season proposal rejected (no catch data).
- **Weakfish**: spawning filled Apr-Oct, nearshore/estuarine (fwc_weakfish).
- **Ladyfish**: spawning.where filled (year-round juvenile recruitment, levesque2015; months left empty); caveat adds two Elops species (levesque2015).

## New species (26)
White grunt, Red hind, Rock hind, Yellowfin grouper, Silk snapper, Queen snapper, Blackfin snapper, Queen triggerfish, Atlantic spadefish, African pompano, Banded rudderfish, Lionfish (invasive), Bigeye tuna, Rainbow runner, Atlantic sharpnose shark, Bonnethead, Tiger shark (see and release), Shortfin mako (see and release), Great hammerhead (see and release), Lemon shark (see and release), Blue runner, Atlantic croaker, Sand seatrout (white trout), Gulf kingfish (whiting), Northern kingfish, Spot.

## Not changed on purpose
- Season arrays without catch, tag or survey data (spawning timing alone isn't presence).
- Gag Feb–Mar spawning depth kept at 164–400 ft (the 330 ft cap rested on an unread source).
- Amberjack not pushed deeper than an 80 ft core statewide (Bacheler 2016: widely distributed 15–115 m).
- No slope term for king mackerel; blackfin only 0.05 (the cited larval paper pointed the other way).
