// No fish gets a hot spot past state waters in an area where boats out there don't catch it. Every fish is checked against
// NOAA's dock interviews and trawl nets (tools/fish_waters_2026_12/offshore.json), with the real worker, in water at its
// best temperature. Bays and rivers have their own check: dev/fresh-water-check.mjs. Why: docs/SCORING.md, "Bay and beach
// fish far offshore".
//
// A new miss fails: find out where the fish lives, then add it to the rule in tools/fish_waters_2026_12/build.py and
// rebuild, or list it below with the reason it stays.
//
// Run: node dev/fish-waters-check.mjs [--table]     --table: hot spot squares each fish loses
import { readFileSync } from 'node:fs';
import { GRID, compileRules, packStructures, regionOf, wrongWater } from '../js/hotspot-engine.js';
import { inshoreHarness, sstGrid } from './inshore-check.mjs';

// Hardly ever caught out there, yet still scored, because the interviews can't settle it
const FEW = 'an offshore fish few boats there go for, so a low count proves little';
const SPEARED = 'mostly speared, and dock interviews are about hook and line';
const DEEP = 'lives deeper than nearly every interviewed boat there fishes';
const STAYS = { sailfish: FEW, wahoo: FEW, rainbow_runner: FEW, scamp: FEW, hogfish: SPEARED, queen_triggerfish: FEW, blueline_tilefish: DEEP, golden_tilefish: DEEP, banded_rudderfish: 'often taken for a small amberjack' };

const root = new URL('../', import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const MONTHS = [1, 4, 7, 10], SHOW = 40; // 40 = "fair", the lowest score the map calls a hot spot
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

const harness = await inshoreHarness({ sstF: 72 }); // also lets the worker read data files
const waters = json('data/fish-waters.json'), rec = json('tools/fish_waters_2026_12/offshore.json'), rules = json('data/hotspot-rules.json');
rules.trust = json('data/source-grades.json').trust; // as the app loads them
rules.salt = json('data/salinity-zones.json');
rules.waters = waters;
const C = compileRules(rules), at = (id) => C.regions.findIndex((r) => r.id === id);

// the file
ok(waters.far.reduce((a, b) => a + b, 0) === GRID.width * GRID.height && waters.grid.step === GRID.step && waters.grid.west === GRID.west && waters.grid.north === GRID.north, 'state line is on the hot spot grid');
ok([...Object.keys(waters.species), ...Object.keys(waters.left_alone), ...Object.keys(STAYS)].every((id) => C.byId[id]), 'every fish listed is in the rules');
ok(Object.values(waters.species).every((a) => Object.values(a).every((w) => w.trips >= 2500 && w.caught * 1000 < w.trips)), 'each one was caught on fewer than 1 in 1,000 trips there, of 2,500 or more');
const lines = json('data/source-reviews.json').sources;
ok(waters.sources.every((s) => lines[s]), 'every source is in the graded list');

// places people know: 25 miles off Sarasota, and the beach and bay behind it
const P = { 'far off Sarasota': [-83.1, 27.3], 'Sarasota beach': [-82.6, 27.28], 'Tampa Bay': [-82.6, 27.65], 'off Marathon, on the reef': [-81.05, 24.63], 'Marquesas flats': [-82.12, 24.57], 'far off Mayport': [-80.9, 30.4] };
const out = (id, p) => wrongWater(C, C.byId[id], regionOf(C, ...P[p]), ...P[p]);
for (const id of ['atlantic_croaker', 'black_drum', 'sand_seatrout', 'silver_perch', 'southern_flounder']) ok(out(id, 'far off Sarasota') && !out(id, 'Sarasota beach'), `${id}: not far off Sarasota, still at the beach`);
ok(['black_drum', 'sand_seatrout', 'silver_perch'].every((id) => !out(id, 'Tampa Bay')), 'black drum, sand seatrout and silver perch: kept in Tampa Bay');
ok(!out('bonefish', 'Marquesas flats') && !out('bonefish', 'off Marathon, on the reef'), 'bonefish: Keys flats and reef line kept');
ok(!out('atlantic_croaker', 'far off Mayport') && !out('southern_flounder', 'far off Mayport'), 'croaker and flounder: kept off Mayport, where boats do catch them');
ok(['red_snapper', 'gag', 'king_mackerel', 'cobia', 'tarpon'].every((id) => !out(id, 'far off Sarasota')), 'snapper, gag, kingfish, cobia and tarpon: kept far off Sarasota');

// the worker, with and without the file
globalThis.postMessage = (m) => { waiting.get(m.reqId ?? m.type)?.(m); };
globalThis.onmessage = null;
const waiting = new Map();
let seq = 0;
await import('../js/hotspot-worker.js');
const send = (m) => new Promise((done, fail) => {
  const reqId = m.type === 'init' ? 'ready' : ++seq;
  waiting.set(reqId, (r) => (r.type === 'error' ? fail(new Error(r.message)) : done(r)));
  globalThis.onmessage({ data: { ...m, reqId } });
});
const dh = json('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root));
const init = (r) => ({ type: 'init', rules: r, depth: { hdr: dh, data: Uint16Array.from({ length: dh.width * dh.height }, (_, i) => db.readUInt16LE(i * 2)) },
  structures: packStructures(json('data/structures.json'), json('data/reef-fill.json')), closedAreas: json('data/closed-areas.json'), survey: null,
  inshore: { index: json('data/inshore/index.json'), R: json('data/inshore-rules.json'), base: 'data/' } });

/** Areas where boats past state waters hardly ever catch this fish and nets don't either (the counts in build.py). */
function hardlyThere(id) {
  const c = rec.caught[id];
  if (!c || c.total < 100 || /shark|hammerhead|mako|bonnethead|lionfish/.test(id)) return [];
  return Object.entries(c.off).filter(([g, [, , early, late]]) => {
    const [t1, t2] = rec.trips[g], hauls = rec.hauls[g] || 0, net = rec.netted[id]?.[g] || 0;
    return t1 + t2 >= 2500 && early * 1000 < t1 && late * 1000 < t2 && c.peak[g] < 2 && (early + late) * 1000 < 0.05 * c.best_per_1000 * (t1 + t2) && !(hauls >= 100 && net * 100 >= hauls);
  }).map(([g]) => g);
}
const list = C.species.filter((s) => !s.infoOnly && !STAYS[s.id] && !waters.left_alone[s.id] && (s.farOut || hardlyThere(s.id).length));
async function scoreAll(r) {
  await send(init(r));
  const all = {};
  for (const sp of list) {
    await send({ type: 'inputs', chlAgeDays: 0, sst: sstGrid(sp.sst ? (sp.sst.opt_min + sp.sst.opt_max) * 0.9 + 32 : 72), front: null, chl: null, edge: null });
    all[sp.id] = [];
    for (const month of MONTHS) all[sp.id].push((await send({ type: 'score', ids: [sp.id], month })).score.slice());
  }
  return all;
}
const after = await scoreAll(rules), before = await scoreAll({ ...rules, waters: undefined });
const N = GRID.width * GRID.height, far = new Uint8Array(N), reg = new Int8Array(N);
for (let k = 0, i = 0; k < waters.far.length; i += waters.far[k++]) if (k % 2) far.fill(1, i, i + waters.far[k]);
for (let i = 0; i < N; i++) reg[i] = regionOf(C, GRID.west + (i % GRID.width) * GRID.step, GRID.north - Math.floor(i / GRID.width) * GRID.step);
let leak = 0, other = 0, lost = 0;
const table = [], misses = [];
for (const sp of list) {
  const inshore = harness.ins.speciesIds.includes(sp.id), gone = Array(C.regions.length).fill(0), lit = new Set();
  before[sp.id].forEach((b, m) => {
    const a = after[sp.id][m];
    for (let i = 0; i < N; i++) {
      const rule = far[i] && reg[i] >= 0 && sp.farOut?.[reg[i]];
      // an inshore square on the line holds 200 m cells on both sides, so its best one may stay or change
      if (rule && a[i] >= SHOW && !inshore) leak++;
      if (!rule && a[i] !== b[i] && !inshore) other++;
      if (rule && b[i] >= SHOW && a[i] < SHOW) { gone[reg[i]]++; lost++; }
      if (far[i] && a[i] >= SHOW && !rule) lit.add(reg[i]);
    }
  });
  gone.forEach((n, r) => { if (n) table.push([sp.common, C.regions[r].id, Math.round(n / MONTHS.length)]); });
  for (const g of hardlyThere(sp.id)) if (lit.has(at(g))) misses.push(`${sp.id} ${g}`);
}
ok(leak === 0, `none of them is a hot spot out there (${leak})`);
ok(other === 0, `no score changes anywhere else (${other})`);
ok(lost > 0, `${new Set(table.map((t) => t[0])).size} fish lose hot spots in ${table.length} areas`);
ok(misses.length === 0, `no other fish is a hot spot past state waters where boats and nets don't catch it${misses.length ? ': ' + misses.join(', ') : ` (${list.length} fish had a low count somewhere; ${Object.keys({ ...STAYS, ...waters.left_alone }).length} are left alone, with reasons)`}`);
if (process.argv.includes('--table')) for (const [n, g, k] of table.sort((x, y) => y[2] - x[2])) console.log(`  ${n.padEnd(22)} ${g.padEnd(8)} ${k} squares in an average season`);
console.log(fails ? `${fails} FAILED` : 'all fish waters checks passed');
process.exit(fails ? 1 : 0);
