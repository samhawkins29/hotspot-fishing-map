// Fish to target now check: runs the real worker's ranking from several inlets.
//
// Run: node dev/fishrank-check.mjs [--sat DIR] [--show mayport --month 12]
//   --sat DIR   folder with manifest.json + .bin files from data/sat/; without it only season, depth and structure count
//   --show ID   also print the top 20 from that inlet
import { readFileSync } from 'node:fs';
import { GRID, compileRules, packStructures, SEASON_GATE } from '../js/hotspot-engine.js';
import { waterRun, orderFish, runParams, MAX_RUN } from '../js/fishrank-engine.js';
import { INLETS } from '../js/inlets.js';

const root = new URL('../', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]]] : a), []));
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const json = (f) => JSON.parse(readFileSync(new URL(f, root)));

let last = null;
globalThis.postMessage = (m) => { last = m; };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (m) => { last = null; globalThis.onmessage({ data: m }); if (last?.type === 'error') throw new Error(last.message); return last; };
const rules = json('data/hotspot-rules.json'), C = compileRules(rules), S = packStructures(json('data/structures.json'));
const dh = json('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root));
const dd = new Uint16Array(dh.width * dh.height);
for (let i = 0; i < dd.length; i++) dd[i] = db.readUInt16LE(i * 2);
send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: S, closedAreas: json('data/closed-areas.json') });

const inputs = { type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null };
if (args.sat) {
  const m = JSON.parse(readFileSync(`${args.sat}/manifest.json`)), p = m.products;
  const u16 = (f) => { const b = readFileSync(`${args.sat}/${f}`); return Uint16Array.from({ length: b.length / 2 }, (_, i) => b.readUInt16LE(i * 2)); };
  const chl = p.chl.items.at(-1);
  inputs.sst = { ...m.grids.sst, data: Float32Array.from(u16(p.sst_latest.items[0].file), (v) => (v ? v / 100 : NaN)) };
  inputs.chl = { ...m.grids.chl, data: Float32Array.from(u16(chl.file), (v) => (v ? 10 ** (v / 10000 - 3) : NaN)) };
  // breaks and color edges too: sailfish score mostly on breaks, so leaving them out reorders the offshore fish
  if (p.front?.items?.length) { const b = readFileSync(`${args.sat}/${p.front.items[0].file}`); inputs.front = { ...m.grids.sst, data: new Int8Array(b.buffer, b.byteOffset, b.length).slice() }; }
  if (p.chledge?.items?.length) inputs.edge = { ...m.grids.chl, data: new Uint8Array(readFileSync(`${args.sat}/${p.chledge.items[0].file}`)) };
  inputs.chlAgeDays = (Date.parse(m.generated) - Date.parse(chl.time)) / 864e5;
}
send(inputs);

const ids = C.species.filter((s) => !s.infoOnly).map((s) => s.id);
const at = (id) => { const i = INLETS.find((x) => x.id === id); return i.exit || i; };
const rank = (id, month) => orderFish(send({ type: 'rank', ids, month, start: at(id) }).rows).open;
const top = (rows, group, n = 3) => rows.filter((r) => r.group === group).slice(0, n).map((r) => r.id);

// runs go by water, not over land
const depth = Float32Array.from({ length: GRID.width * GRID.height }, (_, i) => {
  const x = i % GRID.width, y = (i / GRID.width) | 0;
  const c = Math.round((GRID.west + x * GRID.step - dh.west) * (dh.width - 1) / (dh.east - dh.west)), r = Math.round((dh.north - (GRID.north - y * GRID.step)) * (dh.height - 1) / (dh.north - dh.south));
  const v = r >= 0 && c >= 0 && r < dh.height && c < dh.width ? dd[r * dh.width + c] : 0;
  return v > 0 ? v : NaN;
});
const cell = (lat, lon) => Math.round((GRID.north - lat) / GRID.step) * GRID.width + Math.round((lon - GRID.west) / GRID.step);
const D = waterRun(depth, at('mayport'));
ok(Math.abs(D[cell(30.4, -80.8)] - 29.8) < 2, `Mayport to a point 30 nm due east is ${D[cell(30.4, -80.8)].toFixed(1)} nm`);
ok(D.every((d) => d === Infinity || d <= MAX_RUN), `nothing farther than ${MAX_RUN} nm`);
ok(waterRun(depth, at('govcut'), 300)[cell(25.9, -81.9)] > 120, 'Miami to the Gulf side goes around the Keys or not at all');
const empty = INLETS.filter((i) => !waterRun(depth, i.exit || i, 5).some((d) => d > 3 && d < Infinity)).map((i) => i.id);
ok(!empty.length, `every inlet reaches open water${empty.length ? `: ${empty}` : ''}`);

// inlet by inlet, so the worker reuses its run-by-water distances for the three months
for (const it of INLETS) for (const month of [2, 7, 12]) {
  const rows = rank(it.id, month);
  const bad = rows.filter((r) => r.season < SEASON_GATE || r.run > runParams(r.group).maxRun || r.score < C.minScore || r.score > 100);
  if (bad.length || rows.length < 5) ok(false, `${it.id} month ${month}: ${rows.length} fish, bad: ${bad.map((r) => r.id)}`);
}
ok(true, `Feb, Jul and Dec: went through all ${INLETS.length} inlets (in season, within reach, 5+ fish)`);

// the ranking agrees with the map: the score at each pick is the score a tap on it gives
const dec = rank('mayport', 12);
const off = dec.filter((r) => Math.min(100, send({ type: 'explain', ids: [r.id], month: 12, lon: r.lon, lat: r.lat }).results[0]?.score) !== r.score);
ok(!off.length, `Mayport picks score the same as the tap card${off.length ? `: ${off.map((r) => r.id)}` : ''}`);

// known seasons
ok(top(dec, 'offshore_pelagic', 1)[0] === 'wahoo', `Mayport in December: best offshore fish is wahoo (${top(dec, 'offshore_pelagic')})`);
ok(top(dec, 'reef_bottom').includes('black_sea_bass'), `Mayport in December: black sea bass near the top of the reef fish (${top(dec, 'reef_bottom')})`);
ok(!dec.some((r) => r.id === 'cobia'), 'Mayport in December: no cobia');
// needs the breaks: without satellite data sailfish drop to 4th there (the sheet says so when there is none)
if (args.sat) {
  const pb = rank('palmbeach', 1);
  ok(top(pb, 'offshore_pelagic', 1)[0] === 'sailfish', `Palm Beach in January: best offshore fish is sailfish (${top(pb, 'offshore_pelagic')})`);
} else console.log('skip Palm Beach sailfish: needs --sat DIR');
const de = rank('destin', 6);
ok(top(de, 'reef_bottom').includes('red_snapper'), `Destin in June: red snapper near the top of the reef fish (${top(de, 'reef_bottom')})`);

// Western Dry Rocks is closed Apr-Jul: no pick from Key West inside it
const wdr = json('data/closed-areas.json').areas.find((a) => a.id === 'western_dry_rocks');
const xs = wdr.ring.map((p) => p[0]), ys = wdr.ring.map((p) => p[1]);
const inBox = rank('keywest', 5).filter((r) => r.lon >= Math.min(...xs) && r.lon <= Math.max(...xs) && r.lat >= Math.min(...ys) && r.lat <= Math.max(...ys));
ok(!inBox.length, 'Key West in May: no pick inside Western Dry Rocks');

const o = orderFish([{ id: 'a', total: 5, season: 1, score: 9 }, { id: 'b', total: 9, season: 0.5, score: 9 }, { id: 'c', total: 9, season: 0.9, score: 9 }], (id) => id === 'c');
ok(o.open.map((r) => r.id).join() === 'b,a' && o.closed.map((r) => r.id).join() === 'c', 'closed fish are kept out of the main list');

if (args.show) for (const r of rank(args.show, Number(args.month) || new Date().getMonth() + 1).slice(0, 20)) console.log(r.id.padEnd(24), r.group.padEnd(17), String(r.score).padStart(3), `${r.run.toFixed(1)} nm`.padStart(8), r.total.toFixed(1), `season ${r.season}`);
process.exit(fails ? 1 : 0);
