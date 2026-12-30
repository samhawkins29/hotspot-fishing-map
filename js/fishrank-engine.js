// "Fish to target now" ranking: pure functions (no DOM). Used by js/hotspot-worker.js, js/fishrank.js and
// dev/fishrank-check.mjs. How it works and why: docs/SCORING.md, "Fish to target now".
//
// Every fish is already scored on every cell of the hot spot grid. Here each fish gets the best trip from
// one inlet: the shortest run by water to a spot about equal to the best in reach (js/close-calls.js). The
// longest run is the Best ramp one (js/ramps-engine.js), so the two tools agree.
import { STATES, reachOf, regionFor } from './staterules.js';
import { byCloseCall, callGroup } from './close-calls.js';
import { GRID } from './hotspot-engine.js';
import { GROUP_PARAMS, MIN_SPOT } from './ramps-engine.js';

export const runParams = (group) => GROUP_PARAMS[group] || GROUP_PARAMS.coastal_pelagic;
export const MAX_RUN = Math.max(...Object.values(GROUP_PARAMS).map((p) => p.maxRun));
// Plan my trip looks this far for a fish that is caught in an area but has no good water inside the usual run: swordfish from
// Marco Island to Clearwater, golden tilefish off Mayport (docs/DAY-PLAN.md, "Every fish"). Our choice: it takes in the deep Gulf from every southwest port.
export const LONG_RUN = 170;
// Such a run is only offered to water worth a trip (the score Best ramp uses too) and on the port's own coast: never Key West to Miami for a sailfish.
export const LONG_MIN = MIN_SPOT;
export const coastSide = (region) => (['SW', 'BIGBEND', 'PAN'].includes(region) ? 'gulf' : region === 'KEYS' ? 'keys' : 'atlantic');
export const LONG_GROUPS = new Set(['offshore_pelagic', 'reef_bottom']);

/**
 * Run in nm by water from a start point to every grid cell within capNm (Infinity elsewhere).
 * depth: feet per GRID cell, NaN = land. Goes around land, so a boat out of Mayport never "reaches" the Gulf.
 * start: one point, or a list (then each cell gets the run from the closest one, and `from`, a Uint8Array per
 * cell, is filled with which one: 255 = none).
 */
export function waterRun(depth, start, capNm = MAX_RUN, from = null) {
  const W = GRID.width, H = GRID.height, D = new Float32Array(W * H).fill(Infinity);
  const dy = GRID.step * 60;
  // buckets of 0.1 nm (distances only grow, so this is Dijkstra without a heap)
  const B = 0.1, buckets = [[]], done = new Uint8Array(W * H);
  from?.fill(255);
  (Array.isArray(start) ? start : [start]).forEach((st, n) => {
    const x0 = Math.round((st.lon - GRID.west) / GRID.step), y0 = Math.round((GRID.north - st.lat) / GRID.step);
    // the inlet point can round onto a land cell: start from the nearest water within 3 cells
    let s = -1, sd = Infinity;
    for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) {
      const x = x0 + i, y = y0 + j;
      if (x < 0 || y < 0 || x >= W || y >= H || !(depth[y * W + x] > 0)) continue;
      const d = Math.hypot(i, j);
      if (d < sd) { sd = d; s = y * W + x; }
    }
    if (s < 0 || D[s] === 0) return;
    D[s] = 0; buckets[0].push(s);
    if (from) from[s] = n;
  });
  for (let b = 0; b < buckets.length; b++) {
    const q = buckets[b];
    if (!q) continue;
    for (let n = 0; n < q.length; n++) {
      const c = q[n], f = D[c];
      if (done[c]) continue;
      done[c] = 1;
      const x = c % W, y = (c / W) | 0;
      const dx = dy * Math.cos((GRID.north - y * GRID.step) * Math.PI / 180), dd = Math.hypot(dx, dy);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
        const xx = x + i, yy = y + j;
        if ((!i && !j) || xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const e = yy * W + xx;
        if (!(depth[e] > 0)) continue;
        const v = Math.fround(f + (i && j ? dd : i ? dx : dy)); // same rounding as D, or ties would requeue for ever
        if (v >= D[e] || v > capNm) continue;
        D[e] = v;
        if (from) from[e] = from[c];
        const k = Math.max(b, Math.floor(v / B));
        (buckets[k] ||= []).push(e);
      }
    }
    buckets[b] = null;
  }
  return D;
}

/** Distance in nm from a cell to the nearest land cell, looking out to capNm (returns capNm when none is closer). */
export function shoreNm(depth, x, y, capNm = 12) {
  const W = GRID.width, H = GRID.height, dy = GRID.step * 60, dx = dy * Math.cos((GRID.north - y * GRID.step) * Math.PI / 180);
  const rx = Math.ceil(capNm / dx), ry = Math.ceil(capNm / dy);
  let best = capNm;
  for (let j = Math.max(0, y - ry); j <= Math.min(H - 1, y + ry); j++) for (let i = Math.max(0, x - rx); i <= Math.min(W - 1, x + rx); i++) {
    if (!(depth[j * W + i] > 0)) best = Math.min(best, Math.hypot((i - x) * dx, (j - y) * dy));
  }
  return best;
}

// Line between the Atlantic and Gulf councils' waters along the Keys (US 1, the Marquesas, Dry Tortugas; 50 CFR
// 600.105), simplified. West of Dry Tortugas is Gulf.
const KEYS_LINE = [[-80.40, 25.20], [-80.65, 24.90], [-81.10, 24.72], [-81.80, 24.56], [-82.92, 24.61], [-83.0, 24.58]];
export function keysGulfSide(lon, lat) {
  if (lon < -83) return true;
  for (let k = 1; k < KEYS_LINE.length; k++) {
    const [x1, y1] = KEYS_LINE[k - 1], [x2, y2] = KEYS_LINE[k];
    if (lon <= x1 && lon >= x2) return lat > y1 + (y2 - y1) * (lon - x1) / (x2 - x1);
  }
  return false; // east of Key Largo
}

const GULF = new Set(['SW', 'BIGBEND', 'PAN']);
/**
 * Whose rules a pick falls under: { region, inState }. State waters end 3 nm out on the Atlantic and 9 nm on the
 * Gulf side. The land edge here is good to about half a mile, so inState is only true a mile or more inside the line.
 * Gulf-side federal water off the Keys goes by Gulf rules ('SW'); Keys state waters keep the Keys' own.
 */
export function watersOf({ region, lon, lat, shore, id }) {
  const own = regionFor({ region, lon, lat }); // Alabama, Mississippi, Louisiana, Texas: how far out depends on the fish (id)
  if (STATES[own]) return { region: own, inState: shore < reachOf(own, id) - 1 };
  const gulf = GULF.has(region) || (region === 'KEYS' && keysGulfSide(lon, lat));
  const inState = shore < (gulf ? 9 : 3) - 1;
  // too near the Gulf line to tell: stay on the Keys rules, because Monroe County's state waters close groupers that Gulf federal water doesn't
  return { region: region === 'KEYS' && gulf && shore >= 10 ? 'SW' : region, inState };
}

// Never kept from federal waters, whatever the season, though FWC's page only gives the state season: red drum
// (Gulf 50 CFR 622.92, Atlantic 50 CFR 697.7). Only spots clearly in state waters count for them.
export const STATE_WATERS_ONLY = new Set(['red_drum']);

// Fish that take a special trip (1,000 ft and deeper, their own reel, rig and lights) rank this many points lower, so the
// list doesn't send someone new to fishing after one first. The spot's own score is not changed.
export const SPECIAL_TRIP = { swordfish: 15 };

// Sharks, bait and small or nuisance fish: they score fine but few people plan a trip around them, so they
// sit in their own fold instead of pushing the usual targets down. Lionfish are speared, not hooked.
export const SIDE_FISH = new Set(['atlantic_sharpnose_shark', 'bank_sea_bass', 'banded_rudderfish', 'blacktip_shark', 'blue_runner', 'bluestriped_grunt',
  'bonnethead', 'bull_shark', 'french_grunt', 'gafftopsail_catfish', 'great_hammerhead', 'hardhead_catfish', 'ladyfish', 'lemon_shark', 'lionfish',
  'nurse_shark', 'knobbed_porgy', 'pigfish', 'pinfish', 'sand_perch', 'silver_perch', 'spinner_shark', 'spottail_pinfish', 'striped_mullet', 'tiger_shark', 'tomtate', 'whitebone_porgy', 'bar_jack']);

/** How often boats after this fish caught one, around this month: { pct, trips } or null. odds = data/angler-odds.json. */
export function anglerOdds(odds, region, id, month) {
  const f = odds?.regions?.[region]?.[id], pct = f?.pct[month - 1];
  return pct == null ? null : { pct, trips: f.trips[month - 1] };
}

/**
 * Order the fish. rows: [{ id, score, run, season, odds, ... }] from the worker, odds from anglerOdds(); closed(id) -> true
 * when keeping that fish is closed today. Returns { open, closed }.
 * 1. Best score first; fish within 3 points of each other go by the shorter run (js/close-calls.js), then the season.
 * 2. A score says how good the water is for a fish, not how often it gets caught. So among fish within 3 points, those with
 *    angler numbers trade places: most often caught first. Never across groups: people travel for tarpon and sailfish even
 *    though trout are caught more often, and an average can't make up for poorer water.
 */
export function orderFish(rows, closed = () => false) {
  const sort = (list) => {
    const r = list.map((row) => ({ row, run: row.run, score: row.score - (SPECIAL_TRIP[row.id] || 0) })), best = Math.max(...r.map((x) => x.score));
    const cmp = byCloseCall(best), group = (x) => callGroup(x.score, best);
    r.sort((a, b) => cmp(a, b) || b.row.season - a.row.season || (a.row.id < b.row.id ? -1 : 1));
    const known = r.filter((x) => x.row.odds).sort((a, b) => group(a) - group(b) || b.row.odds.pct - a.row.odds.pct);
    return r.map((x) => (x.row.odds ? known.shift() : x).row);
  };
  return { open: sort(rows.filter((r) => !closed(r.id))), closed: sort(rows.filter((r) => closed(r.id))) };
}
