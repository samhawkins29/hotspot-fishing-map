// Sea fish are not scored where the water is too fresh for them (data/salinity-zones.json), and still are where NOAA has
// them. The real worker scores every fish in water at its best temperature, with and without the zones. Why: docs/SCORING.md,
// "Fresh and salt water".
//
// Run: node dev/fresh-water-check.mjs [--table]     --table: water each fish loses, by how fresh it is
import { readFileSync } from 'node:fs';
import { GRID, compileRules, packStructures, regionOf, tooFresh } from '../js/hotspot-engine.js';
import { inshoreHarness, sstGrid } from './inshore-check.mjs';

const root = new URL('../', import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const MONTHS = [1, 4, 7, 10], SHOW = 40; // 40 = "fair", the lowest score the map calls a hot spot
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

const harness = await inshoreHarness({ sstF: 72 }); // also lets the worker read data files
const salt = json('data/salinity-zones.json'), rules = json('data/hotspot-rules.json');
rules.trust = json('data/source-grades.json').trust; // as the app loads them
rules.salt = salt;
const C = compileRules(rules), kind = (z) => (z ? salt.zones[z - 1][1] : 'none');

// the file
ok(salt.rle.filter((_, i) => i % 2).reduce((a, b) => a + b, 0) === GRID.width * GRID.height && salt.grid.step === GRID.step && salt.grid.west === GRID.west && salt.grid.north === GRID.north, 'zones are on the hot spot grid');
ok(Object.keys(salt.species).every((id) => C.byId[id]), 'every fish in the file is in the rules');
const inland = json('tools/salinity_2026_12/inland.json');
const never = Object.entries(salt.species).filter(([, s]) => s.zones.some((z) => kind(z) === 'salt')).map(([id]) => id);
const BEACH_ONLY = ['gulf_kingfish']; // surf fish, 12 times likelier on a Panhandle beach trip than a bay trip (BEACH_ONLY in tools/salinity_2026_12/build.py)
ok(never.every((id) => BEACH_ONLY.includes(id) || Object.keys(inland.trips).some((r) => inland.trips[r] >= 5000 && (inland.caught[id][r] || 0) * 3000 < inland.trips[r])), `salty water only rules out a fish that next to no bay trip caught (${never.length} fish)`);

// places people know
const P = { palatka: [-81.63, 29.65], 'Lake George': [-81.6, 29.28], 'downtown Jacksonville': [-81.66, 30.32], Mayport: [-81.42, 30.395], 'Intracoastal at Palm Valley': [-81.39, 30.14], 'Nassau Sound': [-81.46, 30.52], 'ocean off Mayport': [-81.35, 30.4], 'St. Joseph Bay': [-85.36, 29.78], 'Apalachicola Bay': [-84.95, 29.68], 'Skyway bridge': [-82.65, 27.62],
  'Halifax River at Ormond': [-81.049, 29.286], 'Halifax River at Port Orange': [-80.985, 29.145], 'Tomoka Basin': [-81.09, 29.35], 'Loxahatchee River': [-80.105, 26.955], 'Lake Worth Lagoon': [-80.045, 26.75],
  'surf at Daytona': [-80.99, 29.22], 'ocean off Jupiter': [-80.04, 26.94], 'beach at Palm Beach': [-80.02, 26.75] };
const out = (id, at) => tooFresh(C, C.byId[id], ...P[at]);
for (const id of ['spanish_mackerel', 'bluefish']) ok(out(id, 'palatka') && out(id, 'Lake George') && !out(id, 'Mayport'), `${id}: not at Palatka or Lake George, still at Mayport`);
for (const id of ['cobia', 'king_mackerel', 'little_tunny']) ok(['palatka', 'Lake George', 'downtown Jacksonville', 'Mayport', 'Intracoastal at Palm Valley', 'Nassau Sound'].every((at) => out(id, at)) && !out(id, 'ocean off Mayport'), `${id}: nowhere in the St. Johns, the creeks or the Intracoastal, still in the ocean off it`);
for (const at of ['Halifax River at Ormond', 'Halifax River at Port Orange', 'Tomoka Basin', 'Loxahatchee River', 'Lake Worth Lagoon']) ok(out('cobia', at) && ['common_snook', 'sheepshead', 'crevalle_jack', 'gray_snapper'].every((id) => !out(id, at)), `${at}: no cobia, still snook, sheepshead, jacks and mangrove snapper`);
ok(['surf at Daytona', 'ocean off Jupiter', 'beach at Palm Beach'].every((at) => !out('cobia', at)), 'cobia: still scored along the beaches outside those lagoons');
for (const id of ['black_sea_bass', 'gag', 'gulf_kingfish']) ok(!out(id, 'downtown Jacksonville'), `${id}: anglers catch them in the lower St. Johns, so still scored`);
for (const id of ['red_drum', 'spotted_seatrout', 'southern_flounder', 'atlantic_croaker', 'bull_shark']) ok(!out(id, 'palatka'), `${id}: kept at Palatka`);
for (const id of ['cobia', 'spanish_mackerel', 'gag', 'king_mackerel']) ok(!out(id, 'St. Joseph Bay') && !out(id, 'Skyway bridge'), `${id}: kept in salty St. Joseph Bay and at the Skyway`);

ok([[-86.52, 30.4], [-87.05, 30.37]].every(([x, y]) => tooFresh(C, C.byId.gulf_kingfish, x, y) && !tooFresh(C, C.byId.southern_kingfish, x, y)) && !tooFresh(C, C.byId.gulf_kingfish, -86.6, 30.39), 'gulf_kingfish: not in Choctawhatchee or Pensacola Bay, still in the surf; southern kingfish stay in the bays');
ok(!out('tripletail', 'Apalachicola Bay'), 'tripletail: kept in Apalachicola Bay');

// the worker, with and without the zones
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
const list = C.species.filter((s) => !s.infoOnly && s.saltOut);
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
const before = await scoreAll({ ...rules, salt: undefined }), after = await scoreAll(rules);
const flat = Uint8Array.from({ length: GRID.width * GRID.height });
for (let k = 0, i = 0; k < salt.rle.length; k += 2) { flat.fill(salt.rle[k], i, i + salt.rle[k + 1]); i += salt.rle[k + 1]; }
let leak = 0, other = 0, lost = 0, hit = 0;
const table = [];
for (const sp of list) {
  const n = { fresh: 0, mixing: 0, salt: 0 };
  before[sp.id].forEach((b, m) => {
    const a = after[sp.id][m];
    for (let i = 0; i < b.length; i++) {
      const gone = sp.saltOut[flat[i]];
      // an inshore square on the edge of a zone holds 200 m cells on both sides, so its best one may stay or change
      if (gone && a[i] >= SHOW && !harness.ins.speciesIds.includes(sp.id)) leak++;
      if (!gone && a[i] !== b[i] && !harness.ins.speciesIds.includes(sp.id)) other++;
      if (b[i] >= SHOW && !(a[i] >= SHOW) && gone) { n[kind(flat[i])]++; lost++; }
    }
  });
  if (n.fresh + n.mixing + n.salt) { hit++; table.push([sp.common, n.fresh, n.mixing, n.salt]); }
}
ok(leak === 0, `no sea fish is a hot spot where it is too fresh (${leak})`);
ok(other === 0, `no score changes anywhere else (${other})`);
ok(lost > 0, `${hit} fish lose ${lost} hot spot squares in ${MONTHS.length} months`);
if (process.argv.includes('--table')) for (const [n, f, m, s] of table.sort((x, y) => y[1] + y[2] + y[3] - x[1] - x[2] - x[3])) console.log(`  ${n.padEnd(26)} fresh ${String(f).padStart(5)}   mixed ${String(m).padStart(5)}   salty ${String(s).padStart(5)}`);
console.log(fails ? `${fails} FAILED` : 'all fresh water checks passed');
process.exit(fails ? 1 : 0);
