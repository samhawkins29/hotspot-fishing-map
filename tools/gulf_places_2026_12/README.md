# Reefs, wrecks and rigs off Alabama, Mississippi, Louisiana and Texas

Built 2026-12-29. Writes `data/gulf-places.json` (6,528 places). They are drawn and read on a tap. **They are not scored**: the hot spot math never gets this file
until the scores are tested on real catches there.

## Run it

```
python3 -I tools/gulf_places_2026_12/fetch.py RAW_DIR      # downloads the lists (about 35 seconds)
python3 -I tools/gulf_places_2026_12/areas.py              # sanctuary and no-anchor areas, from eCFR
python3 -I tools/gulf_places_2026_12/build.py RAW_DIR      # writes data/gulf-places.json
python3 -I tools/gulf_places_2026_12/fix_known.py RAW_DIR  # the nine deep rigs and Alabama Alps already on our map (--check to look only)
```

## Sources

| What | Source | Date |
|---|---|---|
| Alabama reefs | Alabama Marine Resources Division public reef lists | downloaded Dec 29, 2026 |
| Mississippi reefs | Mississippi Department of Marine Resources lists | downloaded Dec 29, 2026 |
| Louisiana reefs | NOAA Office for Coastal Management, national artificial reef list | last edited 2022 |
| Texas reefs | Texas Parks and Wildlife reef list | downloaded Dec 29, 2026 |
| Standing rigs | Bureau of Ocean Energy Management platform list | Dec 1, 2026 |
| Wrecks, named banks, fish havens, one fish buoy | NOAA chart data (ENC) | downloaded Dec 29, 2026 |
| Natural reef with fish seen | SEAMAP Reef Fish Survey cameras, Gulf of Mexico Data Atlas | 1995 to 2017 |
| No-anchor areas | 15 CFR 922 subpart L (Flower Garden Banks), 50 CFR 622.74 (coral areas) | eCFR, Dec 29, 2026 |

## Traps

- **Texas:** in the table, depth and distance of sites 61 to 93 belong to other rows. They are ignored.
- **BOEM positions are NAD27.** Converted to NAD83. Median distance to the same rig on the chart went from 27.6 m to 21.9 m.
- **Alabama's fish haven areas** are whole permit zones, not reefs. Left out.
- **Louisiana's own site** answers 403 to downloads, so the NOAA copy is used.
- Pieces of one reef within 75 m are one dot.
- A listed depth unlike the water around it is dropped (one: "Eco 21-051", 4 ft in 49 ft of water).
- Which state a place is off is a rough line, for counts and search only. Don't show it as whose rules apply.

## Checked

Listed depths against SRTM15+, median difference: Alabama 1.5 ft, Mississippi 2.5, Louisiana 4.2, Texas 5.3. `dev/gulf-places-check.mjs` checks the file and the app.

## Gaps

- Rigs in state waters are not on the federal list.
- Louisiana reefs placed since 2022 are missing, and that list does not say what a reef is made of.
- The cameras stopped in 2017, and the atlas has six fish.
- Charted obstructions, snags and wellheads are left out.
- Which fish, which months: not known yet for these waters.
