// One spot, one score: the number the map, Top spots and Plan use in bays, rivers and along beaches is the one on the card.
// The hot spot worker (js/hotspot-worker.js) and the inshore card (js/inshore.js) are run side by side with the same water
// temperature and tides, and compared for every inshore fish. Why: docs/SCORING.md, "Inshore species".
//
// Run: node dev/one-score-check.mjs [--months 12,6]
import { readFileSync } from 'node:fs';
import { GRID, compileRules, packStructures } from '../js/hotspot-engine.js';
import { inshoreHarness, sstGrid } from './inshore-check.mjs';

const root = new URL('../', import.meta.url), json = (f) => JSON.parse(readFileSync(new URL(f, root)));
const at = process.argv.indexOf('--months'), thisMonth = new Date().getMonth() + 1;
const MONTHS = at > 0 ? process.argv[at + 1].split(',').map(Number) : [...new Set([thisMonth, 6, 12])];
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// a falling tide everywhere, so the tide part of the score is on for this month
const now = Date.now(), base = Math.floor(now / 60000);
const tides = { base, stations: [[-81.4, 30.4], [-80.1, 25.8], [-81.8, 24.55], [-82.6, 27.7], [-83, 29.1], [-86.5, 30.4]].map(([lon, lat], i) => ({ name: `t${i}`, lon, lat, e: [[-200, 3, 1], [170, 0, 0], [530, 3, 1]] })) };
const card = await inshoreHarness({ sstF: 66, tides, now });

const waiting = new Map();
let seq = 0;
globalThis.postMessage = (m) => { const f = waiting.get(m.reqId ?? m.type); if (f) f(m); };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (m) => new Promise((done, fail) => {
  const reqId = m.type === 'init' ? 'ready' : ++seq;
  waiting.set(reqId, (r) => (r.type === 'error' ? fail(new Error(r.message)) : done(r)));
  globalThis.onmessage({ data: { ...m, reqId } });
});
const rules = { ...json('data/hotspot-rules.json'), trust: json('data/source-grades.json').trust }, C = compileRules(rules), dh = json('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root));
const init = { type: 'init', rules, depth: { hdr: dh, data: Uint16Array.from({ length: dh.width * dh.height }, (_, i) => db.readUInt16LE(i * 2)) },
  structures: packStructures(json('data/structures.json'), json('data/reef-fill.json')), closedAreas: json('data/closed-areas.json'), survey: null };
const inputs = () => ({ type: 'inputs', chlAgeDays: 0, sst: sstGrid(66), front: null, chl: null, edge: null, tides });
await send({ ...init, inshore: { index: json('data/inshore/index.json'), R: { ...json('data/inshore-rules.json'), survey: json('data/inshore-survey.json') }, base: 'data/' } });
await send(inputs());

const where = (k) => ({ lon: GRID.west + (k % GRID.width) * GRID.step, lat: GRID.north - ((k / GRID.width) | 0) * GRID.step });
/** The card's number at a place, or null when it is not inshore water. */
async function onCard(id, month, lon, lat) {
  card.hs.month = month; card.dbg.refreshTideNow();
  for (const t of card.dbg.tilesIn(lon - 1e-6, lat - 1e-6, lon + 1e-6, lat + 1e-6)) await card.dbg.loadTile(t);
  const c = card.dbg.cellAt(lon, lat);
  return c ? card.dbg.evalCell(C.byId[id], card.dbg.rules.species[id], month, c.lon, c.lat, card.dbg.cellOf(c.tile, c.i), true)?.score ?? 0 : null;
}

for (const month of MONTHS) {
  let n = 0, inBay = 0;
  const bad = [];
  for (const id of card.ins.speciesIds) {
    const r = await send({ type: 'score', ids: [id], month });
    const cells = [];
    for (let k = 0; k < r.score.length; k++) if (r.score[k] > 0) cells.push(k);
    const pick = cells.filter((_, j) => j % Math.max(1, Math.floor(cells.length / 60)) === 0);
    const spots = (await send({ type: 'snap', ids: [id], month, points: pick.map((k) => ({ ...where(k), fishId: id })) })).points;
    for (const [j, k] of pick.entries()) {
      const p = spots[j] || where(k), list = spots[j]?.score ?? r.score[k];
      let c = await onCard(id, month, p.lon, p.lat);
      if (c != null) inBay++;
      else c = (await send({ type: 'explain', ids: [id], month, lon: p.lon, lat: p.lat })).results[0]?.score ?? 0;
      n++;
      if (Math.abs(list - c) > 1) bad.push(`${id} ${p.lat.toFixed(3)} ${p.lon.toFixed(3)}: list ${list}, card ${c}`);
    }
  }
  ok(n > 400 && inBay > 100 && !bad.length, `month ${month}: list and card agree at ${n - bad.length} of ${n} spots, ${inBay} of them inshore${bad.length ? `\n     ${bad.slice(0, 8).join('\n     ')}` : ''}`);
}

// the plan tools use the same score
const start = { lat: 30.4, lon: -81.39 }, ids = [...card.ins.speciesIds];
const day = (await send({ type: 'dayspots', ids, month: 12, start, limitNm: Infinity })).rows.flatMap((r) => r.spots.map((s) => ({ id: r.id, ...s })));
const off = [];
for (const s of day) { const c = await onCard(s.id, 12, s.lon, s.lat); if (c != null && Math.abs(c - s.score) > 1) off.push(`${s.id}: plan ${s.score}, card ${c}`); }
ok(day.length > 10 && !off.length, `day plan from Mayport: ${day.length} spots, all match their card ${off.join('; ')}`);

// Fish to target now: the score in its list is the one on the card at the pin
{
  const rows = (await send({ type: 'rank', ids: C.species.filter((x) => !x.infoOnly).map((x) => x.id), month: 12, start, limitNm: Infinity })).rows, bad = [];
  for (const r of rows) {
    const c = (await send({ type: 'explain', ids: [r.id], month: 12, lon: r.lon, lat: r.lat })).results[0]?.score ?? 0;
    if (Math.abs(c - r.score) > 1) bad.push(`${r.id}: list ${r.score}, card ${c}`);
  }
  ok(rows.length > 20 && !bad.length, `Fish to target now from Mayport: ${rows.length} fish, all match their card ${bad.join('; ')}`);
}

// offshore fish: the pin goes on the reef or wreck behind the score, whose card must show the same number
{
  let n = 0, onReef = 0;
  const bad = [];
  for (const sp of C.species.filter((x) => !x.infoOnly && x.w.struct > 0 && !card.ins.speciesIds.includes(x.id))) {
    const r = await send({ type: 'score', ids: [sp.id], month: 12 }), cells = [];
    for (let k = 0; k < r.score.length; k++) if (r.score[k] >= 55) cells.push(k);
    const pick = cells.filter((_, j) => j % Math.max(1, Math.floor(cells.length / 60)) === 0);
    const pins = (await send({ type: 'snap', ids: [sp.id], month: 12, points: pick.map((k) => ({ ...where(k), fishId: sp.id })) })).points;
    for (const [j, k] of pick.entries()) {
      const p = pins[j] || where(k), list = pins[j]?.score ?? r.score[k];
      const c = (await send({ type: 'explain', ids: [sp.id], month: 12, lon: p.lon, lat: p.lat })).results[0]?.score ?? 0;
      n++; if (pins[j]) onReef++;
      if (Math.abs(list - c) > 1) bad.push(`${sp.id} ${p.lat.toFixed(3)} ${p.lon.toFixed(3)}: list ${list}, card ${c}`);
    }
  }
  ok(n > 500 && onReef > 100 && !bad.length, `reef and blue-water fish: list and card agree at ${n - bad.length} of ${n} spots, ${onReef} pinned on a reef or wreck${bad.length ? `\n     ${bad.slice(0, 8).join('\n     ')}` : ''}`);
}

// the spot that showed the problem: a concrete reef in the St. Johns River in Jacksonville, 15 nm above the inlet
const holt = { lon: -81.6671, lat: 30.308067 };
const v = (await send({ type: 'explain', ids: ['sheepshead'], month: 12, ...holt })).results[0].score;
ok(v === await onCard('sheepshead', 12, holt.lon, holt.lat) && v < 60, `George Holt Reef, sheepshead in December: ${v} everywhere (was 91 in the list, 49 on the card)`);

// closed areas still close inshore water, and without the inshore files the app falls back to the half-mile grid
const rna = await send({ type: 'explain', ids: ['gray_snapper'], month: 12, lon: -83.05, lat: 24.65 });
ok(rna.closed?.ids.includes('gray_snapper'), 'Dry Tortugas no-take zone still says closed');
await send({ ...init, inshore: null });
await send(inputs());
const r0 = await send({ type: 'score', ids: ['red_drum'], month: 12 });
ok(r0.score.some((x) => x >= 60), 'no inshore data: the half-mile grid still scores');

console.log(fails ? `${fails} failed` : 'one score per spot: all passed');
process.exit(fails ? 1 : 0);
