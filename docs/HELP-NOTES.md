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

## Sources for "why it is on marine charts"

- Depths, bottom type, wrecks: [NOAA nautical chart tutorial](https://oceanservice.noaa.gov/education/tutorial_nautical_charts/nautical_charts02_information.html),
  [NOAA Coast Survey FAQ](https://nauticalcharts.noaa.gov/learn/faq.html)
- Fish havens and their minimum depth: [NOAA Coast Survey, charting artificial reefs](https://nauticalcharts.noaa.gov/updates/?p=94370)
- Gulf Stream speed and position: [Coast Pilot 4, chapter 3](https://nauticalcharts.noaa.gov/publications/coast-pilot/files/cp4/CPB4_C03_WEB.pdf)
