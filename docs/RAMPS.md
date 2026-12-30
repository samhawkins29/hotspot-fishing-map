# Best ramp for a fish (Plan > Best ramp)

Pick a fish. The app finds the best water for it in Florida right now and the boat ramp to launch from.
Works for any fish in the hot spot rules (all 105), the whole state or near where the map is, and works offline.

Code: `js/ramps.js` (sheet, map markers), `js/ramps-engine.js` (scoring, no DOM), `tools/build_ramps.py` (data).
Data: `data/ramps.json`, `data/ramps-sea.bin`, `data/ramp-extras.json`, `data/ramp-barriers.json`.
Check: `node dev/ramps-check.mjs [--sat DIR]` (picks for 15 fish statewide and near Mayport, plus distance checks).

**Near your inlet:** when the water is about equal, ramps within 15 nm of the inlet you picked go first, and one farther off says it is a drive (`DRIVE_NM`, our choice).

## How a ramp is picked

**Where it looks** (since 2026-12-24): ramps within 50 nm of the inlet in "Leaving from", the nearest to the map unless you pick one.
**All of Florida** is a button that lasts until the app closes. It used to be the default, and in December it sent 40 of 75 fish to
southeast Florida, where deep water is close to shore and runs are short, whatever inlet people had in mind. When the best score near
your inlet is under 60, the sheet says the fish is slow there and lists what is good from that inlet now.

1. **Best water now.** The hot spot engine scores every 0.01° cell in Florida for the fish this month with today's
   satellite water temp, color and breaks, depth, reefs and the season by region (same scores as the map).
2. **Distance by water from each ramp.** Built once by `tools/build_ramps.py`: the NOAA chart water outline
   (`data/water`, ~50 m) is pooled to a ~100 m grid and distances follow water only. Each ramp stores
   - `near`: every scoreable cell within 8 nm by water (for inshore fish and spots close to the ramp), and
   - `exits`: where it reaches open water (water at least ~1 km from land: ocean, Gulf, big bays, wide rivers),
     one per sensible way out. In the app one distance search runs across open water from all good spots at once,
     so a ramp's best spot is min over exits of (ramp to exit + exit to spot).
3. **Best water first, about equal scores to the shorter run** (see [SCORING.md](SCORING.md#which-spot-goes-first)). Ramps that reach water
   within 3 points of the best in reach come first, then the next 3 points. Inside a group the shortest run wins. A washdown or a
   better ramp counts as some miles off the run, never as better water.

| Kind of fish | What 1 point of ramp quality is worth | Farthest run | Small-boat ramps |
|---|---|---|---|
| Offshore (wahoo, mahi, tunas, sailfish…) | 2 nm | 70 nm | left out |
| Reef and bottom | 1.5 nm | 55 nm | left out |
| Coastal pelagics (kings, cobia, Spanish…) | 1 nm | 35 nm | left out |
| Inshore | 0.3 nm | 8 nm | allowed |

   These are **estimates** from charter and magazine trip descriptions, back-checked 2026-12-20 (Jax wahoo ~50 nm to the
   Ledge, Florida Sportsman; Tampa snapper/grouper 25–40 nm, Keys and SE Florida blue water 2–15 nm; inshore
   skiffs fish a few miles from the ramp). No statewide survey of trip distances exists.
   - Ramp quality (0–100, `q`) comes only from FWC's own inspection fields: condition 30%, lanes 20%, trailer
     parking 20%, docks 15%, restrooms 10%, lights 5%; sand/gravel launches × 0.6. Unknowns count as middling.
     Worth 0.12 points per quality point above or below 70.
   - Washdown known: +6 points (12 nm for offshore fish; Samuel: washdown is a high priority). Fish cleaning station known: +1.5.
   - Spots worth a trip score 55+. On a weak day the floor steps down (45, 35, 25) and the card says so.
4. **The card shows** the best water in Florida (up to three separate areas), the ramp closest to that water, and the
   three best trips (best ramp plus two that are at least 4 nm away), each with: fish score and run by water (and
   which inlet), what the ramp has, washdown, warnings, the closed-season note when the fish is closed there, and the
   reason for its rank. "Show on map" turns on that fish's hot spots and marks the ramp and the spot. **Clear** on the banner takes the marks off and puts back the fish that were showing before (unless you changed the fish since).

## Washdown and ratings

- **Washdown is not in any free statewide data.** The FWC inventory has no washdown or fish-cleaning field, and no county
  GIS layer we could reach lists it (checked Dec 2026: FWC inventory and boating guides, Jacksonville, St. Johns,
  Manatee, Pinellas, Hillsborough, Palm Beach, Collier). `data/ramp-extras.json` lists only ramps whose official page
  says so (so far Port Canaveral's Freddie Patrick Park and, since Dec 29, 2026, Sutherland Bayou in Palm Harbor). Everyone else shows "not in public records",
  and the user can tap **It has a washdown** to mark a ramp on their device (localStorage `hotspot.rampWash.v1`),
  which gives it the washdown points from then on. Truck and self-serve washes near the ramp and on the way home: [ROAD-STOPS](ROAD-STOPS.md). ArcGIS Online search (www.arcgis.com, hub.arcgis.com) was blocked
  from the build environment; it may find more county layers.
- **Ratings: none used.** No free public source of ramp ratings allows reuse (Google, Yelp and ramp-review sites are
  off limits). Quality comes from FWC inspections instead, and the card says so.

## Places the router must not use, and warnings (`data/ramp-barriers.json`)

- **Matanzas Inlet is closed to routing**: unmarked, breaking bar, 10 ft fixed bridge (offshoreblue inlet guide).
  The blocked line also closes the Summer Haven breach the charts still draw as water. Without it, Bing's Landing,
  Devils Elbow and Faver-Dykes were the top wahoo/sailfish/cobia picks near Jacksonville.
- **Nassau Sound** warning on the card (shifting unmarked bar, 15 ft bridges; FWC says get local knowledge).
- **East Pass (Destin)** warning, from NOAA Coast Pilot 5, chapter 6 (Dec 27, 2026): not in rough weather, the channel shifts and fills in south of the bridge, buoys get moved.
- **Liza Jackson Park** (Fort Walton Beach) is closed for work. The end date, March 2027, is our own count from the announced length, and we could not confirm the start. Read it again before then.
- **Destin washdowns:** no official page names one at a ramp (looked Dec 29, 2026). Left unknown.
- **Keys bay-side ramps** warning for non-inshore fish: the run passes under an Overseas Highway bridge (Toms Harbor
  Channel is 9 ft). Bridges are not modeled yet; a list of US-1 bridge clearances from the NOAA Coast Pilot would let
  the router block the low ones.
- Closures FWC hasn't caught: `closed_until` / `status_note` in `ramp-extras.json` (Oriole Beach to Feb 20 2027,
  Joe's Bayou construction). `closed_from` is for a closure that hasn't started yet: Cedar Key's Number 4 ramp, January 4 to about March 5, 2027 (our count of 60 days).
- **Fees** come from FWC, and FWC is often years behind. 29 ramps outside the Keys were corrected from city, county and park pages on Dec 30, 2026
  ([what was read, what was right, what is unknown](../tools/ramp_fees_2026_12/README.md)). Read them again each October and January, when most cities and counties change prices.
- Water the charts can't see, like a dam: `no_sea_route: true` in `ramp-extras.json` drops the ramp's exits to open
  water, `near_box: [west, south, east, north]` keeps only the nearby spots inside that box, and `small_boats: true`
  limits it to inshore searches. Used for the Guana Lake ramp (SJ30003RG): it launches into Guana Lake above the Guana
  River dam, 90 m from the River Access Ramp, so the router was sending lake boats to the ocean. Kept on purpose as a
  lake (inshore) ramp, with a warning on its card (Samuel, Dec 21).

## Known gaps

- Ramps up creeks or canals the charts don't draw as water (e.g. New River in Fort Lauderdale) are snapped to the
  nearest charted water within 3.5 km and the gap ×1.4 is added; the card says so. 25 saltwater ramps with no charted
  water nearby or no scoreable water within reach are left out.
- Distances are planning numbers, not routes: no bridges (except the barriers above), no shoals, no no-wake zones.
- FWC inventory details are from 2009 field work plus FWC updates; some are out of date (e.g. the 2009-era FWC Keys
  guide lists Crawl Key as 1 lane with no docks). Fixes with a source go in `ramp-extras.json` `fix`.

## Rebuild

```
python3 -I tools/build_ramps.py .        # downloads the FWC inventory (gis.myfwc.com, public, CORS open), ~4 min
node dev/ramps-check.mjs --sat DIR      # DIR = a copy of data/sat from the live site
```
Re-run a few times a year, or when FWC updates ramps, the water outline changes, or extras/barriers change.
