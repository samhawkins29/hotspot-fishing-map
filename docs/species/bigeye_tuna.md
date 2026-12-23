# Bigeye tuna (*Thunnus obesus*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/bigeye_tuna.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Rare for Florida anglers. They are found well beyond the shelf break, along the Gulf Stream edge off NE and east-central Florida and in the deep Gulf, mostly in the cooler months through spring. By day they feed deep; at night and near floating objects or rigs they come shallower.

### Habitat and depth
- Hawaii archival tags: mean daytime depth about 590-1,010 ft (180-307 m), range 0-2,410 ft (0-735 m); at night mostly 130-300 ft (40-90 m) [musyl2003].
- Maximum depth 2,680 ft (817 m) [musyl2003].
- Fish near FADs or buoys stayed shallower than about 330 ft (100 m) [musyl2003].
- No Florida study. The app's bottom-depth band (beyond the shelf break) is an estimate.

### Water temperature
- Minimum temperature 40.5 °F (4.7 °C), with little time below 44.6 °F (7 °C). Surrounding water was about 55-75 °F (13-24 °C) by day and 75-77 °F (24-25 °C) at night [musyl2003].
- They return to the warm surface layer about every 50 minutes to rewarm [musyl2003].
- Because they spend so much time deep, SST is only weakly informative.

### Structure and bottom type
- Associate with buoys, FADs and seamounts [musyl2003]. In Florida, deep Gulf oil platforms (unsourced).

### Fronts, water color, current
- No Florida evidence. The Gulf Stream edge is the reported Atlantic-side pattern (unsourced).

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- NE and ECF (Gulf Stream edge) and the deep Gulf off PAN (DeSoto Canyon, rigs), mostly late winter to spring; uncommon elsewhere (unsourced, from the research agent's memory).

### Spawning
- Spawn in tropical water warmer than about 75 °F (24 °C); not in Florida (unsourced).

### Forage
- Squid, mesopelagic fish, small tunas and crustaceans (unsourced; consistent with deep daytime feeding [musyl2003]).

### Fishing implications
- Dawn, dusk and night near deep rigs or floating structure are when fish are shallowest [musyl2003].
- Small bigeye are easily confused with yellowfin, so add an ID caveat.

### What the app uses (new entry this round)
- Group: offshore_pelagic. Zones: offshore.
- SST °F: min 63 / opt 70-82 / max 86 (estimate, low).
- Bottom depth ft: min 400 / opt 1,000-20,000 / max 25,000 (medium).
- Fronts and floating structure weighted; chlorophyll low weight (low confidence).
- Structure: wellhead (deep Gulf rigs) only.
- Spawning months: none (not in Florida).
- Season weights (Jan-Dec; estimates, low overall):
  - NE 0.2,0.2,0.3,0.4,0.4,0.3,0.2,0.1,0.1,0.2,0.3,0.2
  - ECF 0.15,0.15,0.2,0.3,0.3,0.2,0.1,0.1,0.1,0.15,0.2,0.15
  - SE 0.1,0.1,0.15,0.15,0.15,0.1,0.05,0.05,0.05,0.1,0.1,0.1
  - KEYS 0.1,0.1,0.15,0.15,0.15,0.1,0.05,0.05,0.05,0.1,0.1,0.1
  - SW 0.05 all months
  - BIGBEND 0.02 all months
  - PAN 0.15,0.15,0.2,0.25,0.25,0.2,0.15,0.15,0.15,0.2,0.2,0.15
- Regulatory: Atlantic HMS species; a federal HMS permit is needed for recreational tuna fishing.

### Sources
- [musyl2003] Musyl MK, Brill RW, Boggs CH, Curran DS, Kazama TK, Seki MP. 2003. Vertical movements of bigeye tuna (Thunnus obesus) associated with islands, buoys, and seamounts near the main Hawaiian Islands from archival tagging data. Fish Oceanogr 12(3):152-169. No URL recorded. (peer_reviewed; verified this round: yes)
- [schaefer2002] Schaefer KM, Fuller DW. 2002. Movements, behavior, and habitat selection of bigeye tuna (Thunnus obesus) in the eastern equatorial Pacific, ascertained through archival tags. Fish Bull 100(4):765-788. No working URL. (peer_reviewed; verified this round: no)

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Offshore blue water (zones: offshore) |
| Overall confidence | low; season basis: estimate |
| Depth ft (min / core / max) | 400 / 1000-20000 / 25000; confidence medium |
| Water temp °F (min / best / max) | 63 / 70-82 / 86; cold kill -; confidence low |
| Weights | sst 0.3, front 0.3, chl 0.1, depth 0.25, struct 0.05 |
| Structure | prefers wellhead; reach 3 nm |
| Temperature breaks | weight 0.3, any side |
| Water color (chlorophyll) | prefers [0.03, 0.3] mg/m³, edge weight 0.4 |
| Trolling route | yes: listed for the trolling route |
| Trip prep tackle | Small trolling lures and feathers, Chunk bait; typical practice (no source checked yet) (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| hidden (rare) | hidden (rare) | hidden (rare) | hidden (rare) | hidden (rare) | hidden (rare) | hidden (rare) |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0.2 | 0.2 | 0.3 | 0.4 | 0.4 | 0.3 | 0.2 | 0.1 | 0.1 | 0.2 | 0.3 | 0.2 |
| ECF | 0.1 | 0.1 | 0.2 | 0.3 | 0.3 | 0.2 | 0.1 | 0.1 | 0.1 | 0.1 | 0.2 | 0.1 |
| SE | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| KEYS | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| SW | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 |
| BIGBEND | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| PAN | 0.1 | 0.1 | 0.2 | 0.2 | 0.2 | 0.2 | 0.1 | 0.1 | 0.1 | 0.2 | 0.2 | 0.1 |

NE: not shown; ECF: not shown; SE: not shown; KEYS: not shown; SW: not shown; BIGBEND: not shown; PAN: not shown.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:** no good source found yet.
- **What to look for:**
  - Deep by day (about 590-1,010 ft), shallower at night. Pacific data, none from Florida. ([Musyl 2003](https://www.soest.hawaii.edu/PFRP/reprints/musyl_et_al_03.pdf) B)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - Aug, Sep, Oct, Nov: ECF: Longline boats far offshore had them on 39 to 51% of sets in these months, 9 to 38% the rest of the year. ([Longline logbooks 1992-2005](https://obis.org/dataset/0ca901d4-bdc3-4136-8a66-6028f4c3ba40) A)
  - Jan, Nov, Dec: SW: Longline boats far out in the Gulf had them on 17 to 20% of sets in these months, 4 to 14% the rest of the year. ([Longline logbooks 1992-2005](https://obis.org/dataset/0ca901d4-bdc3-4136-8a66-6028f4c3ba40) A)
- **Water temperature:**
  - Pacific tags: about 55-75°F by day, down deep, and 75-77°F at night. ([Musyl 2003](https://www.soest.hawaii.edu/PFRP/reprints/musyl_et_al_03.pdf) B)

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0.83, depth 0, structure 0, front 0, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** Surface water of about 70-82°F; this tuna feeds deep by day in much colder water, so surface temperature is only a rough guide.
- **front:** Current edges and temperature breaks may concentrate bait; counted as an estimate.
- **chlorophyll:** Water color counts a little: clear blue water near colour edges.
- **depth:** A blue-water fish found well beyond the shelf break, over 1,000 ft or more of water.
- **structure:** Comes shallower around floating objects and deep oil rigs; only rigs are mapped.
- **season:** Rare for Florida anglers; mostly cooler months to spring off NE and east-central Florida and in the deep eastern Gulf.

**Forage:**
- all year: squid, mesopelagic fish, small tunas, crustaceans

### Techniques in the app

- Jan, Feb, Mar, Apr, May, Nov, Dec, NE, ECF, PAN (low): Usually taken incidentally while trolling or chunking for yellowfin along the Gulf Stream edge or around deep Gulf rigs.

**Release tip:** Use circle hooks with bait and fight the fish quickly. To release, keep it in the water and hold it headfirst while the boat idles forward so water flows over the gills until it kicks away.

**Caveats:** The only verified data are archival tags from Hawaii (deep by day, near the surface at night). Florida occurrence and seasons are estimates not yet tied to a source and very rough. Small bigeye are easily mistaken for yellowfin.

**Rules note:** Highly migratory species: a federal HMS permit is needed from a private boat; check current NOAA HMS and FWC rules before keeping one. Small bigeye and yellowfin look alike.

**Rules-file sources:** `musyl2003`; [hms_permit](https://www.fisheries.noaa.gov/permit/atlantic-highly-migratory-species-angling-permit-open-access)

## Changes made to this fish

- 2026-12-18 [#17](https://github.com/samhawkins29/hotspot-fishing-map/pull/17): Trolled fish: the trolling route puts waypoints in this fish's core band (depth_ft opt_min-opt_max) and keeps legs at least halfway between min and opt_min.
- 2026-12-18 [#18](https://github.com/samhawkins29/hotspot-fishing-map/pull/18): Added in the science round (rules v1.1) with sources.

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "bigeye_tuna"` (source of truth)
- Science round patch: `tools/science_2026_12/changelog.json` → `bigeye_tuna`
- Science summary (project files): `hotspots/science/species/bigeye_tuna.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/science/evidence/new_reef_offshore.md`
  - `hotspots/science/CHANGES.md`
<!-- live:end -->
