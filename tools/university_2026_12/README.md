# University research round (2026-12-19)

`apply.py` makes cited rule changes from university and agency research. Every change sets a value, so it is safe to
re-run after other pull requests that rewrite `data/hotspot-rules.json` or `data/inshore-rules.json` merge
(`--check` shows what it would change). `sources.json` holds the 24 new sources.

Full findings (proposed changes, confirmations, conflicts, sources) are in project files:
`hotspots/university-2026-12-19/findings/` (reef_ne.md, pelagic.md, inshore.md, statewide.md) and `backcheck.md`.

## Back-check (engine runs)

`node dev/species-audit.mjs --mode ideal` for months 1, 3, 4, 6, 7, 10, 11, 12 before and after: only the intended fish
changed. `node dev/jax-offshore.mjs --month 12` (view of Mayport to the Gulf Stream):

| fish | before | after |
|---|---|---|
| greater amberjack | 53% of bright heat under 80 ft | ~30% under 80 ft; top spots 94-123 ft, 23-45 nm out |
| red snapper | best 90 | best 100 (same mid-shelf top spots) |
| scamp | best 76, 30% of heat at 80-120 ft | best 48, all heat at 120 ft+ (shelf edge) |
| sheepshead | top spots 4-21 ft charted obstructions | top spots 50-58 ft nearshore barges 8-25 nm out (jetties still lead in the inshore layer) |

`node dev/hotspot-checks.mjs` and `node dev/route-check.mjs` pass.
