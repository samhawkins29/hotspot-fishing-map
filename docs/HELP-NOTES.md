# Helpful notes

Short explanations for people who are new to fishing or to charts. **Settings > Helpful notes** turns them off; a small
"!" stays in each place, and a tap opens that one note (tap, not hover: the app runs on tablets and phones). On by
default. Saved on the device (`hotspot.notes.v1`). Code: `js/notes.js`, styles at the end of `css/app.css`.

## In a card, sheet or menu row

```html
<help-note class="small muted">What this is for and how to use it.</help-note>
```

- Use it in place of `<p class="small muted">`, or of `<small>` in a Tools row. No import or wiring. Inline markup only inside.
- Right after an `<h2>`, `<h3>` or `<h4>`, the "!" sits beside the title.

## On a layer row (`buildPanel` in `js/app.js`)

| Field | What goes in it |
|---|---|
| `hint` | One short line on what the layer is for, about 45 characters so it fits on one line |
| `note` | What it shows, what anglers use it for, why it is or isn't on marine charts |
| `alert` | A line that always shows: closed season, safety, old data |
| `facts` | Plain info that stays behind ⋯ (a fish's group) |

Notes on: the hint shows under the name and the note is behind ⋯. Notes off: both are behind the "!".

## Never put these in a note

"Not for navigation", closed areas and seasons, FWC and NOAA rules reminders, weather and safety warnings, how old the
data is, readings, error messages. They stay in plain text so the switch can't hide them. If a paragraph mixes both, split
it. `node dev/help-notes-check.mjs` checks for the common phrases.

## Sources for the layer notes

Every claim in a layer note needs a source here (Samuel, 2026-12-23: never fill in anything without a cited source).

Not sourced? Leave it out. Checked line by line on 2026-12-23. "Rating" is how strong the source is for that claim.

| Claim | Source | Rating |
|---|---|---|
| Charts show depths so boats don't run aground; wrecks can be a danger | [NOAA chart tutorial](https://oceanservice.noaa.gov/education/tutorial_nautical_charts/nautical_charts02_information.html) | Agency |
| Bottom depth layer: built from NOAA surveys, 200 yard and half-mile squares, colors by depth | [DEPTHS.md](DEPTHS.md), from [NOAA BlueTopo](https://nauticalcharts.noaa.gov/data/bluetopo.html) | Agency |
| Shaded relief: made from NOAA and USGS surveys since 2000, square sizes, stripes are survey tracks | [RELIEF.md](RELIEF.md), from the survey list inside [NOAA BlueTopo](https://nauticalcharts.noaa.gov/data/bluetopo.html) | Agency |
| Charts give depths as numbers and lines | [U.S. Chart No. 1](https://nauticalcharts.noaa.gov/publications/docs/us-chart-1/ChartNo1.pdf) | Agency |
| Close contour lines = steep, wide apart = gentle | [NOAA Ocean Exploration lesson](https://www-prod-01.oceanexplorer.woc.noaa.gov/edu/curriculum/section2.pdf) | Agency |
| Bottom type matters for anchoring | [NOAA Coast Survey FAQ](https://nauticalcharts.noaa.gov/learn/faq.html) | Agency |
| Blue tint for shallow water; S and Co; fish haven with minimum depth; Gulf Stream axis symbol; no symbol for water temperature, chlorophyll or weed | [U.S. Chart No. 1](https://nauticalcharts.noaa.gov/publications/docs/us-chart-1/ChartNo1.pdf) | Agency |
| What a fish haven is, and why it is charted | [NOAA Coast Survey](https://nauticalcharts.noaa.gov/updates/?p=94370) | Agency |
| Gulf Stream speed, day-to-day changes, steep seas against the wind | [Coast Pilot 4, chapter 3](https://nauticalcharts.noaa.gov/publications/coast-pilot/files/cp4/CPB4_C03_WEB.pdf) | Agency |
| Anchor in sand, away from coral | [NOAA National Marine Sanctuaries](https://sanctuaries.noaa.gov/visit/boating/responsible.html) | Agency |
| Reefs give fish places to feed and hide; draw grouper, snapper, jacks | [UF/IFAS FA242](https://edis.ifas.ufl.edu/publication/FA242) | University |
| Natural hard bottom is snapper and grouper habitat | [SAFMC live/hard bottom habitat](https://safmc.net/documents/a07_fepiilivehardbottomhabitat_nov17-pdf) (draft) | Agency |
| Fronts gather plankton, schooling fish and predators | [Belkin 2021](https://www.mdpi.com/2072-4292/13/5/883/htm) | Peer reviewed |
| Mahi and tuna along breaks and the Gulf Stream edge | [Florida Sportsman, offshore currents](https://floridasportsman.com/editorial/features_050730/397086) | Magazine |
| Wahoo on breaks at the ledge off NE Florida | [Florida Sportsman, NE Florida wahoo](https://www.floridasportsman.com/editorial/features_northeast_florida_wahoo_fishing/397319) | Magazine |
| Wahoo and mahi on Gulf Stream edges; low chlorophyll = clearer water; fish have temperature ranges; a break moved 15 miles in six hours | [Salt Water Sportsman](https://www.saltwatersportsman.com/satellite-data-and-fishing-eyes-in-sky/) | Magazine |
| The satellite can't read water temp through clouds (water temp box on the map label) | [NOAA CoastWatch satellite data primer](https://coastwatch.noaa.gov/cw_html/pdfs/SatelliteDataPrimer.pdf): "SST from IR measurements can not measure through clouds" | Agency |
| The satellite looks every hour | GOES-19 posts one water temp file an hour ([DATA-SOURCES.md](DATA-SOURCES.md)) | Agency |
| Mahi and jacks under Sargassum | [Casazza 2008](https://core.ac.uk/download/149230643.pdf) (off North Carolina) | Thesis |
| Cobia beach run | sources in `data/cobia-run.json` | Mixed |
| Radar colors and rain strength; lightning = ground strikes in 30 minutes; what warnings mean | [WEATHER-NOW.md](WEATHER-NOW.md) | Agency |
| 1963 grounds | [ASSESSMENT-PAPERS.md](ASSESSMENT-PAPERS.md) | Agency |
| Bottom temperature: which reef fish traps caught more readily in warmer or cooler bottom water | [Bacheler and Shertzer 2020](https://int-res.com/abstracts/meps/v642/p179-190) | Peer reviewed |
| Bottom temperature: how far off the model is | Our own check against GTSPP casts, [BOTTOM-TEMP.md](BOTTOM-TEMP.md) | Own test |
