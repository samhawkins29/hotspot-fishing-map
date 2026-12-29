// Shared by the reef survey checks: runs the real hot spot worker in Node and measures how well scores match catches.
import { readFileSync } from 'node:fs';
import { packStructures } from '../../js/hotspot-engine.js';

export const root = new URL('../../', import.meta.url);
export const json = (f) => JSON.parse(readFileSync(new URL(f, root)));

let last = null;
globalThis.postMessage = (m) => { last = m; };
globalThis.onmessage = null;
await import('../../js/hotspot-worker.js');
export const send = (data) => { last = null; globalThis.onmessage({ data }); if (last?.type === 'error') throw new Error(last.message); return last; };

let fixed = null;
/** Take map points out for the next start(): keep(f) false = gone. The reef camera spots off the Panhandle come from the stations dev/gulf-stations-check.mjs tests. */
export function onlyPlaces(keep) { fixed = null; onlyPlaces.keep = keep; }
/**
 * Start the worker with these rules and, if given, survey catches (js/survey.js). No satellite images.
 * Exact trap spots only worked in the test years are left out: they are on the map because of what is being tested.
 */
export function start(rules, survey = null) {
  if (!fixed) {
    const hdr = json('data/depth.json'), buf = readFileSync(new URL('data/depth.bin', root));
    const data = Uint16Array.from({ length: hdr.width * hdr.height }, (_, i) => buf.readUInt16LE(i * 2));
    fixed = { depth: { hdr, data }, structures: packStructures({ features: json('data/structures.json').features.filter((f) => !(f.properties.survey_years?.[0] >= 2021) && (!onlyPlaces.keep || onlyPlaces.keep(f))) }, json('data/reef-fill.json')), closedAreas: json('data/closed-areas.json') };
  }
  send({ type: 'init', rules: { trust: json('data/source-grades.json').trust, ...rules }, ...fixed, survey });
  send({ type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null });
}

/** A scorer for one start(): (lon, lat, month) -> { region, closed, score: { id: fine score } }, remembered per 0.01 degree cell. */
export function scorer(ids) {
  const memo = new Map();
  return (lon, lat, month) => {
    const key = `${lon.toFixed(2)},${lat.toFixed(2)},${month}`;
    if (!memo.has(key)) {
      const e = send({ type: 'explain', ids, lon, lat, month });
      memo.set(key, { region: e.region, closed: new Set(e.closed?.ids || []), score: Object.fromEntries(e.results.map((r) => [r.id, r.fine])) });
    }
    return memo.get(key);
  };
}

/** Mann-Whitney rank value with ties counted half. */
export function rank(rows) {
  const s = [...rows].sort((a, b) => a.score - b.score);
  let sum = 0, pos = 0;
  for (let i = 0; i < s.length;) {
    let j = i;
    while (j < s.length && s[j].score === s[i].score) j++;
    for (let k = i; k < j; k++) if (s[k].hit) { sum += (i + j + 1) / 2; pos++; }
    i = j;
  }
  return (sum - pos * (pos + 1) / 2) / (pos * (s.length - pos));
}
/** Catch rate in the best fifth; sites tied at the edge share the remaining places. */
export function topFifth(rows) {
  const n = Math.floor(rows.length / 5), s = [...rows].sort((a, b) => b.score - a.score), edge = s[n - 1].score;
  const above = s.filter((r) => r.score > edge), tied = s.filter((r) => r.score === edge);
  const hits = (a) => a.filter((r) => r.hit).length;
  return (hits(above) + hits(tied) * (n - above.length) / tied.length) / n;
}
