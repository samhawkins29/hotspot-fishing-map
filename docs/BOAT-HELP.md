# Boat trouble

Tools > **Boat trouble**. Samuel (Dec 29, 2026, voice): "give people a step-by-step easy list, so they don't panic, and if they're out there they have
a chance of repairing the engine themselves and getting home by themselves." He also asked for a kit to keep aboard, help fitted to the boat and
engine, main brands only, 2016 and newer, and the Cobia 320 CC.

## What it must always do

- **Never delay a call for help.** The red bar is on top of every list. In Fire and Taking on water the call is one of the first three steps, and in Fire it comes before fighting it.
- **Gas smell comes before the key.** Won't crank, Cranks but won't start and Quit all ask about it second, right after stopping the drift.
- **A warning is never folded away**, and it sits above the instruction.
- **An old position is never read out as where you are.** Past 2 minutes the radio script says "My last known position".
- **Nothing without a source.** If we haven't read it, the screen says so.

## Where things are

| What | Where |
|---|---|
| Every word, source, boat, engine, kit item | `data/boat-help.json` (edit by hand) |
| The screen and the radio script | `js/boathelp.js`, `css/boathelp.css` |
| Boat and engine picked | `hotspot.boat.v1` (`js/boat.js`), shared with the weather call |
| Kit ticks | `hotspot.boatkit.v1` |
| Check | `node dev/boathelp-check.mjs` |

## A step

| Field | Meaning |
|---|---|
| `do` | The step, in a few words |
| `how` | One or two short sentences |
| `warn` | What can hurt you. Shown in yellow, first |
| `eng` | A note per engine brand. With no engine picked, all show, each with its name |
| `boat` | Which note of the picked boat to show (`battery`, `parallel`, `breaker`, `bilge`, `valves`, `filter`, `steer`, `fuel`) |
| `multi` | Only for two engines |
| `see` | A button to another list, or `call` |
| `act` | A safety step or a check that can't fix it, so there is no "It works now" button |
| `src` | Sources, by id |

**To add a boat or engine:** open its owner's manual, add it to `sources` with its page and grade, write the notes in our own words, name the model
and year in `read`, and run the check. Don't stretch one model's number over the whole brand: write "F350:" in front of it.

Grades: owner's manuals and Coast Guard or state sheets B (California's older sheet C), boating groups C, magazines D. See [SOURCE-RATINGS](SOURCE-RATINGS.md).

## What we don't know

- **Evinrude:** only the 2008 to 2011 guides were found. Nothing from 2016 on, so nothing for the G2.
- **Honda upkeep:** the chart's columns could not be read, so it gives the intervals and points to the manual.
- **Suzuki water pump:** we could not read whether 100 hours means look or replace, so it says look.
- **Contender, Everglades, Key West, Regulator, Robalo, Sea Hunt, Yellowfin, and other Cobias:** no 2016 or newer manual read. The steps stay general.
- **Boston Whaler:** the 2015 manual was cut off before the battery and pump pages.
- **Cobia 320 CC engines:** its manual shows Yamaha gauges and filter, so picking it fills in twin Yamahas until you change it.
- **Cobia 320 CC bilge pump:** the manual says to turn the battery switch off before clearing it, and also that the float is wired ahead of that switch. The note says to keep fingers out unless its own power is cut.
- **No mechanic or towing captain has read it, and nobody has tried it on a boat.**

## Independent check, December 29, 2026

Someone who didn't write it read each list against the manuals and as a scared beginner. It found 18 things, all changed. The worst: Mercury's horn
codes from one engine shown for all of them; Honda's oil light, which is **on** when the oil is good; a battery step that could be done with an engine
running; and the gas smell check coming after the key.
