// Do the app's better reef spots line up with where survey crews really caught the fish?
//
// Scores every survey site with the real hot spot worker and reports, per fish and region:
//   rank    chance that a site where the fish was caught outscores one where it wasn't (0.50 = coin flip)
//   top 5th catch rate in the app's best fifth of sites, next to the average
//   hidden  share of catch sites the app scores 0
// Only years held back when the depth ranges were set (SERFS 2021-22, Keys divers 2010-18).
// No satellite images are used. What this can and can't tell: tools/reef_survey_2026_12/README.md
//
// Run: node dev/reef-survey-check.mjs [--rules other-rules.json] [--all]
//   --all lists every reef fish with 5+ catch sites, not only the guarded ones.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { packStructures } from '../js/hotspot-engine.js';

const root = new URL('../', import.meta.url);
const args = process.argv.slice(2);
const json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const at = args.indexOf('--rules');
const rules = at >= 0 ? JSON.parse(readFileSync(args[at + 1])) : json('data/hotspot-rules.json');

let last = null;
globalThis.postMessage = (m) => { last = m; };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (data) => { last = null; globalThis.onmessage({ data }); if (last?.type === 'error') throw new Error(last.message); return last; };

const hdr = json('data/depth.json');
const buf = readFileSync(new URL('data/depth.bin', root));
const data = Uint16Array.from({ length: hdr.width * hdr.height }, (_, i) => buf.readUInt16LE(i * 2));
send({ type: 'init', rules, depth: { hdr, data }, structures: packStructures(json('data/structures.json')), closedAreas: json('data/closed-areas.json') });
send({ type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null });

// lowest rank value allowed: about 0.03 under the value measured on 2026-12-22, so a later change can't quietly undo it
const FLOOR = {
  NE: { black_sea_bass: 0.84, red_porgy: 0.66, tomtate: 0.65, sand_perch: 0.65 },
  ECF: { tomtate: 0.71, vermilion_snapper: 0.52, gray_triggerfish: 0.52 },
  KEYS: { mutton_snapper: 0.51, lane_snapper: 0.57, rock_hind: 0.64, gray_triggerfish: 0.48 },
};
// catch sites the app may score 0, at most: divers see Keys triggerfish on shallow reefs that used to be hidden (57%)
const MAX_HIDDEN = { KEYS: { gray_triggerfish: 0.05 } };
const ids = rules.species.filter((s) => s.group === 'reef_bottom').map((s) => s.id);

/** Mann-Whitney rank value with ties counted half. */
function rank(rows) {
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
function topFifth(rows) {
  const n = Math.floor(rows.length / 5), s = [...rows].sort((a, b) => b.score - a.score), edge = s[n - 1].score;
  const above = s.filter((r) => r.score > edge), tied = s.filter((r) => r.score === edge);
  const hits = (a) => a.filter((r) => r.hit).length;
  return (hits(above) + hits(tied) * (n - above.length) / tied.length) / n;
}

const memo = new Map();
function explain(lon, lat, month) {
  const key = `${lon.toFixed(2)},${lat.toFixed(2)},${month}`;
  if (!memo.has(key)) {
    const e = send({ type: 'explain', ids, lon, lat, month });
    memo.set(key, { region: e.region, closed: new Set(e.closed?.ids || []), score: Object.fromEntries(e.results.map((r) => [r.id, r.fine])) });
  }
  return memo.get(key);
}

const pct = (x) => `${(100 * x).toFixed(1)}%`;
let bad = 0;
for (const [file, from, regions] of [['serfs', 2021, ['NE', 'ECF']], ['rvc', 2010, ['KEYS']]]) {
  const { fish, rows } = JSON.parse(gunzipSync(readFileSync(new URL(`dev/reef-survey/${file}.json.gz`, root))));
  const sites = rows.filter((r) => r[0] >= from).map(([, month, lat, lon, , caught]) => ({ ...explain(lon, lat, month), caught: new Set(caught.map((i) => fish[i])) }));
  for (const region of regions) {
    const here = sites.filter((s) => s.region === region);
    console.log(`\n${region}: ${here.length} survey sites`);
    for (const id of args.includes('--all') ? ids : Object.keys(FLOOR[region])) {
      const open = here.filter((s) => !s.closed.has(id)).map((s) => ({ score: s.score[id] ?? 0, hit: s.caught.has(id) }));
      const hits = open.filter((r) => r.hit);
      if (hits.length < 5) continue;
      const v = rank(open), floor = FLOOR[region][id], hidden = hits.filter((r) => !r.score).length / hits.length;
      const low = (floor != null && v < floor) || hidden > (MAX_HIDDEN[region]?.[id] ?? 1);
      if (low) bad++;
      console.log(`  ${low ? 'LOW' : 'ok '} ${id.padEnd(20)} caught at ${String(hits.length).padStart(4)}  rank ${v.toFixed(2)}  top 5th ${pct(topFifth(open))} vs ${pct(hits.length / open.length)}  hidden ${pct(hidden)}`);
    }
  }
}
console.log(bad ? `\n${bad} below the floor or hiding too many catch sites` : '\nAll at or above the floor');
process.exit(bad ? 1 : 0);
