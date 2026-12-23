# Bar jack (*Caranx ruber*)

[All fish](INDEX.md) · Fishing aid only. Not for navigation. Season values mean when the fish are around, not legal seasons; check FWC and NOAA Fisheries rules.

## What we've learned

Hand-kept: edit freely. Seeded from the science summary (project files `hotspots/science/species/bar_jack.md`, 2026-12-18). Bracketed ids are sources listed at the end; values here can differ from the live values below where the review chose otherwise.

**Bottom line for finding them:** Fish clear, shallow coral reefs in the Keys, mostly under 70 ft. Schools come up to chum. In SE Florida they show up now and then, mostly in summer.

### Habitat and depth
- Clear, shallow water over coral reefs, in small to large schools [flmnh_barjack].
- 0-115 ft (0-35 m), usually 0-72 ft (0-22 m); juveniles favor sargassum [fishbase_barjack].

### Water temperature
- FishBase lists a preferred range of 23.2-28 °C (about 74-82 °F), from a model, not a field study [fishbase_barjack].

### Structure and bottom type
- Coral reefs, including reefs off mainland coasts [fishbase_barjack, flmnh_barjack].

### Fronts, water color, current
- No evidence found. Young fish gather under sargassum mats [flmnh_barjack].

### Where and when in Florida (by region: NE, ECF, SE, KEYS, SW, BIGBEND, PAN)
- Uncommon in the northern Gulf [flmnh_barjack].
- SE Florida landings about 800-10,000 lb a year [sefcri_tm550, from the regional research file, not re-read].
- Common in the Keys; occasional in SE; rare elsewhere (regional list, estimate).

### Spawning
- Spawns offshore Feb-Aug; juveniles in the Gulf Stream late Apr-Nov, peak May-Aug [flmnh_barjack].
- Maturity at about 12 in (31 cm) [fishbase_barjack].

### Forage
- Mainly fish, shrimp and other invertebrates; young fish eat plankton near the surface [flmnh_barjack, fishbase_barjack].

### Fishing implications
- Sight feeder, inactive at night [flmnh_barjack], so fish daylight hours over the reef.
- Chum brings schools up; small jigs and flies work (angler knowledge).

### What the app uses (new entry this round)
- Group: coastal_pelagic. Zones: nearshore, offshore.
- SST °F: min 68 / opt 74-82 / max 88 (low confidence; [fishbase_barjack]).
- Depth ft: min 3 / opt 10-70 / max 115 (medium).
- Structure: coral_reef, patch_reef, reef_modules, vessel, shipwreck, ledge, hardbottom_polygon.
- Spawning months 2,3,4,5,6,7,8.
- Season weights (Jan-Dec; estimates):
  - NE 0,0,0,0,0.05,0.1,0.1,0.1,0.1,0.05,0,0
  - ECF 0,0,0,0.05,0.1,0.15,0.2,0.2,0.15,0.1,0.05,0
  - SE 0.4,0.4,0.4,0.5,0.6,0.7,0.7,0.7,0.7,0.6,0.5,0.4
  - KEYS 0.8,0.8,0.9,1,1,1,1,1,1,0.9,0.9,0.8
  - SW 0,0,0,0.05,0.1,0.15,0.2,0.2,0.15,0.1,0,0
  - BIGBEND 0,0,0,0,0.05,0.1,0.1,0.1,0.05,0,0,0
  - PAN 0,0,0,0,0.05,0.1,0.1,0.1,0.05,0,0,0
- Regulatory: none flagged. Large fish have caused ciguatera [fishbase_barjack].

### Sources
- [flmnh_barjack] Florida Museum of Natural History, Discover Fishes: bar jack (Caranx ruber). https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/bar-jack. (academic_other; verified this round: yes)
- [fishbase_barjack] FishBase species summary: Caranx ruber, bar jack (preferred temperature from AquaMaps model). https://www.fishbase.org/summary/1918. (academic_other; verified this round: yes)
- [sefcri_tm550] SEFCRI: Southeast Florida (Martin-Miami-Dade) reef fish landings 1990-2000, MRFSS and headboat, NOAA TM-550. https://floridadep.gov/sites/default/files/TM-550_SEFCRI.pdf. (agency; verified this round: no (from regional research file))

## Notes

Hand-kept: forum and on-the-water notes, open questions.

- None yet.

<!-- live:start -->
## Live values in the app

Generated from `data/hotspot-rules.json` (v1.1) by `tools/build_species_docs.py`. Do not edit this section by hand; change the rules and re-run the script.

| | Value |
|---|---|
| Group | Nearshore (coastal pelagic) (zones: nearshore, offshore) |
| Overall confidence | low; season basis: estimate |
| Depth ft (min / core / max) | 3 / 10-70 / 115; confidence medium |
| Water temp °F (min / best / max) | 68 / 74-82 / 88; cold kill -; confidence low |
| Weights | sst 0.3, front 0.05, depth 0.3, struct 0.35 |
| Structure | prefers coral_reef, patch_reef, reef_modules, vessel, shipwreck, ledge, hardbottom_polygon; reach 0.75 nm |
| Temperature breaks | weight 0.05, any side |
| Spawning | Feb, Mar, Apr, May, Jun, Jul, Aug |
| Trolling route | no (route hides for this fish) |
| Trip prep tackle | Free-line in the chum slick, Jig head and soft plastic; typical practice (no source checked yet) (`data/tackle.json`, see [TRIP-PREP.md](../TRIP-PREP.md)) |

### Where it's caught (fish list)

From `regional_species` in `data/hotspot-rules.json`. Common and occasional fish show in that region's fish list and get hot spots; rare ones are hidden there.

| NE | ECF | SE | KEYS | SW | BIGBEND | PAN |
|---|---|---|---|---|---|---|
| hidden (rare) | hidden (rare) | occasional | common | hidden (rare) | hidden (rare) | hidden (rare) |

### Season by region (0-1, biology not legal season; under 0.5 is hidden)

| Region | J | F | M | A | M | J | J | A | S | O | N | D |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| NE | 0 | 0 | 0 | 0 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0 | 0 |
| ECF | 0 | 0 | 0 | 0.1 | 0.1 | 0.1 | 0.2 | 0.2 | 0.1 | 0.1 | 0.1 | 0 |
| SE | 0.4 | 0.4 | 0.4 | 0.5 | 0.6 | 0.7 | 0.7 | 0.7 | 0.7 | 0.6 | 0.5 | 0.4 |
| KEYS | 0.8 | 0.8 | 0.9 | 1 | 1 | 1 | 1 | 1 | 1 | 0.9 | 0.9 | 0.8 |
| SW | 0 | 0 | 0 | 0.1 | 0.1 | 0.1 | 0.2 | 0.2 | 0.1 | 0.1 | 0 | 0 |
| BIGBEND | 0 | 0 | 0 | 0 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0 | 0 | 0 |
| PAN | 0 | 0 | 0 | 0 | 0.1 | 0.1 | 0.1 | 0.1 | 0.1 | 0 | 0 | 0 |

NE: not shown; ECF: not shown; SE: peak none; shown 8/12 months; KEYS: peak all year; SW: not shown; BIGBEND: not shown; PAN: not shown.

### Where, when and what to look for (`data/fish-guide.json`, sources graded A to C)

- **Why it's there:** no good source found yet.
- **What it's looking for:**
  - Fish and shrimp. ([Florida Museum](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/bar-jack) B)
- **What to look for:**
  - Clear, shallow reef, mostly inside 72 ft. ([Florida Museum](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/bar-jack) B; [FishBase](https://www.fishbase.org/summary/1918) C)
- **How to catch it:** no good source found yet.
- **Best time:** no good source found yet.
- **Bigger ones:** no good source found yet.
- **Letting it go:** no good source found yet.
- **Where by month:**
  - Feb, Mar, Apr, May, Jun, Jul, Aug: SE, KEYS: Spawning offshore. ([Florida Museum](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/bar-jack) B)
- **Water temperature:** no good source found yet.

**How far each scored value is backed by a source (0 to 1, 0 = none):** sst 0.55, depth 0.8, structure 0.8, front 0.75, chlorophyll 0, slope 0.

### What the card says (why)

- **sst:** FishBase lists a preferred range of about 74-82°F.
- **front:** Temperature breaks matter little for this fish.
- **chlorophyll:** Water color is not used for this fish.
- **depth:** Mostly in water shallower than about 70 ft, rarely past 115 ft.
- **structure:** Schools over coral reefs in clear water; spots near mapped reef score higher.
- **season:** Common year-round in the Keys; seen now and then in SE Florida, mostly in warm months; rare elsewhere.

**Forage:**
- all year: small fish, shrimp, other invertebrates

### Techniques in the app

- all year, KEYS, SE (low): Chum over shallow patch reefs and the reef line, then cast small jigs, flies or bits of shrimp into the slick. Also caught as live bait for bigger fish.

**Release tip:** Use light circle hooks, keep the fish in the water when you can and release it quickly.

**Caveats:** Habitat and depth are from FishBase and the Florida Museum. The temperature range is a FishBase model estimate, not a field study. Seasons are estimates. Large bar jacks have caused ciguatera (fishbase_barjack).

**Rules-file sources:** [flmnh_barjack](https://www.floridamuseum.ufl.edu/discover-fish/species-profiles/bar-jack); [fishbase_barjack](https://www.fishbase.org/summary/1918); [sefcri_tm550](https://floridadep.gov/sites/default/files/TM-550_SEFCRI.pdf)

## Changes made to this fish

- No fish-specific changes since the first rule set (2026-12-17).

## Where the data lives

- Scoring rules: `data/hotspot-rules.json` → `species[]` entry with `"id": "bar_jack"` (source of truth)
- Science summary (project files): `hotspots/science/species/bar_jack.md`
- Evidence and reviews that mention this fish (project files):
  - `hotspots/research_notes/Florida fish hot spot habitat rules/regional_calendar_and_forage.md`
<!-- live:end -->
