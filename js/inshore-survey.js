// Where FWC's survey nets caught each inshore fish (data/inshore-survey.json, built by tools/inshore_catch_2026_12/build.py).
// Mapped habitat and depth alone don't find the better water inside a bay; where the nets caught a fish before does.
// Method, test and limits: docs/SCORING.md, "Inshore catches".
//
// const V = compileInshoreSurvey(json);   null without the file: inshore scores then rest on habitat alone
// V.at(lon, lat) -> square, or -1 where no crew worked; V.read(id, k) -> { q, w, ratio } or null
import { TOP_SCORE, UNPROVEN_MAX, catchMax } from './score-scale.js';

/** Share of the habitat score that survey catches take over where the nets were thick on the ground. Judgment call, tested on held-back
 *  catches: more finds net-caught fish better, less finds photographed ones better. */
export const SURVEY_SHARE = 0.5;
/** Survey weight (0..1) from which a spot counts as surveyed for the top of the scale. */
const PROVEN = 0.5;

/** Water the nets can speak for. Next to a bridge they hardly ever worked, and photographed catches there fit the habitat score better;
 *  the nets are for about 10 ft or less. */
const BRIDGE_M = 200, NET_MAX_FT = 12;
export const netWater = (bridgeM, depthFt) => !(bridgeM <= BRIDGE_M) && !(depthFt > NET_MAX_FT);

const bytes = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function compileInshoreSurvey(json) {
  if (!json?.runs || !json.fish) return null;
  try { return compile(json); } catch (e) { console.warn('inshore survey unreadable', e); return null; }
}
function compile(json) {
  const { west, north, step, width, height } = json.grid, b = bytes(json.runs);
  const runs = new Uint16Array(b.buffer, 0, b.length / 2), n = runs.length / 3, start = new Uint32Array(n);
  const row = new Int32Array(height + 1).fill(n);
  for (let r = n - 1; r >= 0; r--) row[runs[r * 3]] = r;
  for (let y = height - 1; y >= 0; y--) if (row[y] === n) row[y] = row[y + 1]; // empty row: where the next one starts
  for (let r = 1; r < n; r++) start[r] = start[r - 1] + runs[(r - 1) * 3 + 2];
  const weight = bytes(json.weight), fish = new Map(Object.entries(json.fish).map(([id, s]) => [id, bytes(s)])), L = json.levels;
  const areas = json.areas || {};
  return {
    years: json.years,
    covers: (id) => fish.has(id),
    at(lon, lat) {
      const x = Math.floor((lon - west) / step + 1e-6), y = Math.floor((north - lat) / step + 1e-6);
      if (x < 0 || y < 0 || x >= width || y >= height) return -1;
      for (let r = row[y]; r < row[y + 1]; r++) {
        const c = runs[r * 3 + 1];
        if (x >= c && x < c + runs[r * 3 + 2]) return start[r] + x - c;
      }
      return -1;
    },
    /** q: catch next to the area's best tenth of surveyed water (0..1); w: how well surveyed (0..1);
     *  ratio: catch next to the usual there, when the area is known (1 = the usual). */
    read(id, k, region = null) {
      const v = k < 0 ? 255 : fish.get(id)?.[k] ?? 255;
      if (v === 255) return null;
      const top = areas[id]?.[region]?.best_tenth_vs_usual;
      return { q: v / L, w: weight[k] / L, ratio: top ? v / L * top : null };
    },
  };
}

/** Habitat (0..1) and its limit with survey catches counted in. sv: read() above, or null. proven: nets were thick enough here to vouch for it. */
export function withCatches(hab, max, sv) {
  if (!sv) return { hab, max, proven: false };
  const w = SURVEY_SHARE * sv.w, proven = sv.w >= PROVEN;
  return { hab: hab ** (1 - w) * sv.q ** w, max: proven ? Math.min(max, catchMax(sv.q)) : max, proven };
}

/** No nets to vouch for a spot: "very good" at best. Squeezed, not cut, so the better-looking spots stay ahead. */
const LOOKS = 74;
export const unprovenScore = (s) => (s > LOOKS ? LOOKS + (s - LOOKS) * (UNPROVEN_MAX - LOOKS) / (TOP_SCORE - LOOKS) : s);

/** One line for the card. */
export function catchLine(name, sv, years) {
  if (!sv?.ratio) return '';
  const r = sv.ratio, how = r >= 1.25 ? `more often than usual for this area (${sv.q >= 1 ? 'at least ' : 'about '}${r.toFixed(1)} times)` : r <= 0.75 ? 'less often than usual for this area' : 'about as often as usual for this area';
  return `FWC survey nets, ${years[0]}-${years[1]}, all months together, caught ${name} of 10 inches or more around here ${how}.`;
}
