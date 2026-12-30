# Shared how-to: tips from other ports

`data/shared-howto.json`, built by `tools/share_howto/build.py`. Never edit it by hand.

**Why:** Samuel (Dec 29, voice): "if the environments or the conditions are the same and the bait fish and whatever is the same, then we should be able to share that information on how to catch those fish".
What is shared is **how** to catch a fish. Rules, limits, closures and spots stay with their own state and area.

## Where it shows

- **Fish card:** only when no line written for this area covers this month. In view: "How they do it in Big Bend:". Under "See more": "From other ports, same season, depth and bait", up to two lines, each with the captain and port.
- **Plan my trip, "What the captains say":** after the area's own tips, up to the usual four, with the port.

## What has to match

Every test must be **shown by a file**, not assumed. No figure on file means the line stays home.

| Test | Passes when | File |
|---|---|---|
| Season | The fish shows in both areas that month, and dock interviews found it there: 5 boats or more in that month, 2005-2025 | `hotspot-rules.json`, `inshore-rules.json`, `tools/share_howto/caught.json` |
| Depth | A depth named in the line fits the fish's depths there. With none named, the best depths of the two areas overlap by half or more | `hotspot-rules.json` |
| Bait | A bait named in the line is around there that month. A bait whose months are our estimate also has to be named by a port of that area in the live bait guide. With no bait named, one of the fish's main foods is around in both areas | `food-web.json`, `guides/live-bait.json` |
| Water | A line for certain months needs surface water that overlaps by half or more. A habitat named in the line (grass, oysters, docks, bridges, jetties, inlets) is mapped there and the fish uses it | `florida-waters.json`, `tools/share_howto/habitat.json` |
| Credit | A captain or crew with a home port | `expert-tips.json` |

**Always stays home:** where-to-go, when-to-go, safety and release tips, tips marked `place_bound`, reef fish tips with bait on a jig, treble or J hook (hook rules differ), and the lines in `tools/share_howto/skip.json`, each with its reason.

## What it does not prove

The conditions match on paper. Nobody has tested whether a tip from one coast catches as well on the other. Water clarity, current and bottom type are not compared.

## After a change

- New or changed card line, tip, season, depth or food web: `python3 -I tools/share_howto/build.py`, then `node dev/shared-howto-check.mjs`. Run it after `tools/build_fish_guide.py`.
- **Read what is new:** `python3 -I tools/share_howto/build.py --list` prints every line, where it goes, and why not. A line that leans on one place goes in `skip.json`.
- **A new state** gets nothing until it has a season in `hotspot-rules.json`, months in `food-web.json` and `florida-waters.json`, interviews in `caught.json`, habitat in `habitat.json` (run `habitat.py`) and its ports in `ports.json`.
- A tip can say what it needs: `depends_on.bait` (ids from `food-web.json`) and `place_bound`.
