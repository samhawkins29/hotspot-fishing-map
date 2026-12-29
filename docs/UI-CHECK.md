# Screens against best practices

Samuel (Dec 25, 2026, voice): check "all of our UIs" against best practices, "use psychology, if possible", keep everything
the app can do, but organized "so people aren't confused, aren't overloaded". The test for every screen: can someone on a
moving boat find what they need right away? No tricks that push people into things.

29 screens were opened and measured at 7 sizes (360 x 600 phone to 2560 x 1440 monitor) on Dec 25. Check:
`node dev/ui-check.mjs`.

## The rules we follow, and where they come from

| Rule | Source | How we use it |
|---|---|---|
| Buttons 48 dp (about 9 mm) with 8 dp between them | [Android accessibility help](https://support.google.com/accessibility/android/answer/7101858?hl=en). WCAG 2.2 asks for [24 px at least, 44 px for the stricter level](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html) | 44 px is the floor for a button, `--touch` (52 to 60 px) the normal size |
| Bigger still when things shake: 10 mm targets were missed 10% of the time, 15 mm 3%, 20 mm 1%. The authors suggest about 15 mm, and 20 mm for safety | [Avsar, Fischer and Rodden 2015](https://nottingham-repository.worktribe.com/OutputFile/757850), helicopter crew in a vibration test, not boaters | Man overboard on the map is about 85 to 103 px wide (13 to 16 mm). 20 mm would cover too much of a phone |
| Never stop people enlarging the page | [axe meta-viewport rule](https://dequeuniversity.com/rules/axe/4.9/meta-viewport), WCAG 1.4.4 | The map does not need the lock: MapLibre handles two fingers on the map itself |
| Text can grow to 200% | [Apple accessibility](https://developer.apple.com/tutorials/data/design/human-interface-guidelines/accessibility.json), WCAG 1.4.4 | Sizes in rem; `<meta name="text-scale" content="scale">` passes on the phone's own text size in [Chrome for Android](https://developer.chrome.com/docs/modern-web-guidance/guides/accessibility/respect-os-text-scale). Safari ignores that tag, so on an iPhone people enlarge a sheet with two fingers |
| 3 to 5 places in a bottom bar | [Android navigation patterns](https://developer.android.com/design/ui/mobile/guides/layout-and-content/layout-and-nav-patterns) | The phone bar has 5: Maps, Layers and Views share one Map button. The tablet and desktop have the room for all 7 down the side |
| Under time pressure, broad shallow menus were faster with fewer errors than deep ones | [Wallace, Anderson and Shneiderman 1987](https://lccd.umiacs.umd.edu/node/17428) | One "See more" per card, not folds in folds |
| Too many choices hurt when they are complex, the task is hard and people don't know what they want | [Chernev, Böckenholt and Goodman 2015](https://www.kellogg.northwestern.edu/academics-research/research/detail/2015/when-product-assortment-leads-to-choice-overload-a-conceptual/), 99 observations | That is a newcomer here. Lead with one answer or one question |
| People stop seeing a warning that always looks the same: after 15 days, 55% heeded an unchanging one against 76% for one that changed | [Vance and others 2018](https://aisel.aisnet.org/misq/vol42/iss2/3), [figures](https://www.eurekalert.org/pub_releases/2018-05/byu-soa052318.php) | The "I agree" note shows once, then only when the terms change (Samuel, Dec 25) |
| Saying how unsure a number is costs little trust | [van der Bles and others 2020](https://pmc.ncbi.nlm.nih.gov/articles/PMC7149229), five experiments | Keep showing data age and low confidence |

**Not used, because they don't hold up as rules.** "More choices is always worse": across 50 experiments the average effect was
[about zero](https://edoc-vmtest.ub.unibas.ch/48789/1/20130423160206_5176945e2bba6.pdf), it depends on the situation above.
"A menu may have 7 items, plus or minus 2": that number is about memory, and [a menu is read, not
remembered](https://stephaniewalter.design/blog/your-menu-doesnt-need-millers-7±2-rule/) (a design blog, so a weak source).

## One arrangement per screen

Samuel (Dec 25, 2026, voice): fix the phone and desktop "so everything looks as good as it does on the tablet", and different
sizes of screen "should probably use some different forms of organization". Same features everywhere; only the arrangement changes.
`js/layout-boot.js` picks one and sets `<html data-layout>`; `css/layouts.css` draws it.

| Layout | When | What is different from the tablet |
|---|---|---|
| `tablet` | everything else | The standard. A Galaxy tablet stays here with a mouse or pen, because Chrome on it says Linux with a touch screen |
| `phone` | upright, up to 640 px wide, or half of a phone's screen (under 560 px wide and up to 640 px high) | Five buttons on the bar. Sheets sit on the bar, edge to edge, near the thumb. Rows of choices slide sideways. The map comes first: see [The phone screen](#the-phone-screen) |
| `phone-side` | up to 500 px high and 560 px wide or more | Panels down the left, spot card down the right, the Go To bar beside the position box |
| `desktop` | a mouse, 1000 px wide or more, over 500 px high | Panels down the left, spot card down the right, both open at once, Top spots stays open. Buttons 46 px and text a step smaller, because a mouse on a desk is steady |

- Change how the tablet looks in the other style files, and only the differences in `css/layouts.css`. Keep that file flat: iOS 16.4 has no nested CSS.
- A Playwright page 1000 px wide or more with no `hasTouch` is a desktop. For the tablet, add `hasTouch: true`.
- Check: `node dev/layouts-check.mjs`.

**Windows and Mac look the same**, on purpose: the same arrangement, spots and scores (Dec 28, 2026, in Chromium with each system's letter widths). What does differ:
Windows always shows its scroll bars, and Safari on a Mac has its own way to install the app (`js/install.js`) and can clear saved maps after 7 days without a visit.

**Man overboard stays in reach** while a sheet or menu is open and GPS is on. Phone: it takes the place of Leaving from in the top bar, and nothing opens over that
bar. Tablet: it moves to the left bar, above Me, when the sheet shares its side of the screen (`dockMob()` in `js/cards.js`). A press on it must never close a menu first,
because that moves the button from under the finger. If it moves anyway in the middle of a press, or the finger shakes or slides a little, the press still counts: `js/mob.js`
starts it when the finger lifts within 24 px of where the button was; sliding further away calls it off. A sheet opens first and fills in its text after, never the other way round. Test it with a real press, not a scripted click: `node dev/screens-check.mjs`.

**Every tablet sheet opens in the same place** beside the left bar, 44 em wide. Download this area stays narrow, because you draw on the map next to it.
The title of a sheet stays at the top with its X. Folds have an arrow. A picked choice is light blue; solid blue is for the one button that does the job.

## The phone screen

Samuel (Dec 27, 2026): "The mobile phone UI is horrible ... We cant have boxes just sitting around on such a small screen." So on a phone held
upright nothing floats on the map unless you asked for it. `js/phone-screen.js` and the "Phone held upright" part of `css/layouts.css`.

| Part | What it is |
|---|---|
| Top bar | Leaving from. With GPS on: speed, heading and depth, the position under them, and any charted danger. The Go To bar joins it underneath |
| Line on the bottom bar | One half for the fish (season or **Closed**, score and run of spot 1), one for the trolling route. Not there with no fish and no route. A tap opens that list, one at a time, up to half the screen; a tap again or its X folds it |
| Find me | Round button: GPS on and the boat in the middle. A second tap lets go of the map, GPS stays on. GPS off is in Settings |
| Man overboard | Same size as before, top right while GPS is on. Lists get shorter rather than touch it. In the top bar while a sheet or menu is open |
| Spot card | Opens at 42% of the screen, so the water around the spot shows. Which fish, its score and any closure come first, then depth and temperatures. Pull the handle up, or read on, for 76%; pull it down to make it small again, and once more to close it |
| Chart loading | A thin moving line under the top bar. Every other note about the chart keeps its words |

Moved, not deleted: Settings is a row in **Me**; the zoom buttons are off (pinch, or double tap) with a switch in Settings that only a phone has.
Something new for the map goes in one of these parts, never in a box of its own. A closure is never folded away. Check: `node dev/phone-screen-check.mjs`.

## What each part does

- `js/a11y.js`: every sheet, side panel and menu gets a name, takes the focus when it opens, closes with Escape and hands the
  focus back. A new sheet needs nothing extra if it has class `sheet` or `panel`, toggles `hidden`, and has a `.close-btn`.
  When nothing is open and the page is still enlarged, it goes back to normal size, because two fingers on the map zoom the
  map and could not shrink the page again. Tested in Chrome's phone mode, not yet on a real phone or iPhone.
- `js/back.js`: Back on Android closes the top card, one at a time, and leaves the app only when nothing is open. It uses the browser's CloseWatcher; without
  it, Back works as before. The Back arrow of a browser on a computer still leaves. Tested with Escape, which Chrome treats the same way, not with a real swipe.
- `css/screens.css`: Tools and Settings switches say OFF as well as ON.
- `js/rules-sheet.js`: "Can I keep it?" first. The words are in `data/regulations.json` (`short`, `where`, `more`); limits come
  only from `data/fish-rules.json`. A line names the water the rules are for: your GPS spot, else where you leave from, else the middle of the map, with a
  button for the others when their rules can differ. The line that says to confirm with FWC or NOAA is never folded.
- `js/mob.js`: a red Man overboard button sits on the map while GPS is on. On phones it is at the top right under the bar, and cards get
  shorter rather than slide under it (`js/cards.js`). Tapping it closes every sheet and menu, and while it runs everything else leaves the screen.

## Open

- The phone, laptop and desktop arrangements were checked in Chrome at those sizes, not on a real phone, iPhone or Windows PC.
- Layers, Views, Top spots, the Plan screens and the first-run tips were sent to the threads that were rebuilding them.
