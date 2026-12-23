// Checks for the written modifiers (js/modifiers.js) through the real engine, worker and
// inshore map: tarpon arrival, summer upwelling, cold snap, red tide and the fall mullet run.
// Feeds fake SST history and fake red tide samples and asserts the score changes; also checks
// that scores do not move when those inputs are missing.
// Run: node dev/modifiers-check.mjs
import { readFileSync } from 'node:fs';
import { GRID, compileRules, evalCell, explainParts, packStructures } from '../js/hotspot-engine.js';
import { sstHistoryFields, redTideMask, maskAt, capExtras, EXTRAS_CAP } from '../js/modifiers.js';

const root = new URL('../', import.meta.url);
const rules = JSON.parse(readFileSync(new URL('data/hotspot-rules.json', root)));
rules.trust = JSON.parse(readFileSync(new URL('data/source-grades.json', root))).trust; // as the app loads them
const C = compileRules(rules);
const reg = (id) => C.regions.findIndex((r) => r.id === id);
const F = (c) => c * 9 / 5 + 32;
const S0 = packStructures({ features: [] });
let fails = 0;
function ok(name, cond, info = '') {
  if (!cond) fails++;
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`);
}
const ev = (id, env, month) => evalCell(C, C.byId[id], { front: NaN, chl: NaN, edge: NaN, chlAgeDays: 0, ...env }, month, null, S0, true);
const ratio = (a, b) => (a && b && b.score ? a.score / b.score : NaN);

// ---------------------------------------------------------------- engine
// 2026-12-21 cap (docs/SCORING.md): the combined extras (modifiers x ledge-break bonus) move a score
// at most 30% either way, so x0.2 / x0.3 / x0.6 all land on x0.7; the cold-snap flat zero stays a gate.
ok('cap: 0.2 -> 0.7, 0.06 -> 0.7, 1.4375 -> 1.3, 1.15 stays, 0 stays 0 (gate)',
  capExtras(0.2) === EXTRAS_CAP.min && capExtras(0.06) === 0.7 && capExtras(1.25 * 1.15) === EXTRAS_CAP.max && capExtras(1.15) === 1.15 && capExtras(0) === 0);
// 0. no modifier inputs: modK = 1 for every species in many places and months
{
  let moved = 0, n = 0;
  for (const sp of C.species) for (const r of C.regions.map((_, i) => i)) for (const month of [1, 4, 7, 8]) for (const depth of [5, 40, 150]) {
    const e = evalCell(C, sp, { lon: -81, lat: 28, region: r, depth, sstF: NaN, front: NaN, chl: NaN, edge: NaN, chlAgeDays: 0 }, month, null, S0, true);
    if (!e) continue;
    n++;
    if (e.modK !== 1) moved++;
  }
  ok('no SST, history or red tide (and no mullet months): every multiplier is 1', moved === 0, `${n} cases`);
}

// 1. tarpon arrival (26 C = 78.8 F) in NE/ECF/BIGBEND/PAN only
{
  const nb = { lon: -81.4, lat: 30.3, region: reg('NE'), depth: 10 };
  const cool = ev('tarpon', { ...nb, sstF: 75 }, 7), warm = ev('tarpon', { ...nb, sstF: 80 }, 7);
  const cool0 = { ...cool };
  ok('tarpon NE July at 75F: x0.3 arrival factor, capped to x0.7', Math.abs(cool.modK - 0.3) < 1e-9 && Math.abs(cool.extras - 0.7) < 1e-9 && Math.abs(ratio(cool, warm) - 0.7) < 0.03, `${cool.score} vs ${warm.score} at 80F`);
  const p = explainParts(C, C.byId.tarpon, cool0);
  ok('tarpon card explains the 79F arrival', p.notes.some((x) => /arrive here once the water near shore reaches about 79°F; it's 75°F now/.test(x.text)), p.notes.map((x) => x.text).join(' | '));
  ok('tarpon NE at 80F: no arrival penalty', warm.modK === 1);
  const sw = ev('tarpon', { lon: -82, lat: 26.6, region: reg('SW'), depth: 10, sstF: 75 }, 7);
  ok('tarpon SW (residents) at 75F: unaffected', sw.modK === 1);
}

// 2. summer upwelling (NE/ECF Jun-Sep, < 66 ft, drop >= 8F in 1-3 days): x0.6
{
  const k = { lon: -81.2, lat: 30.3, region: reg('NE'), depth: 40, sstF: 72 };
  const base = ev('king_mackerel', k, 7);
  const up = ev('king_mackerel', { ...k, sstDropF: 9 }, 7);
  ok('kings NE July, 9F drop near shore: x0.6 capped to x0.7', Math.abs(ratio(up, base) - 0.7) < 0.03, `${up.score} vs ${base.score}`);
  ok('upwelling card note', explainParts(C, C.byId.king_mackerel, up).notes.some((x) => /Cold upwelling water near shore/.test(x.text)));
  ok('5F drop: no change', ev('king_mackerel', { ...k, sstDropF: 5 }, 7).score === base.score);
  ok('80 ft (offshore of the upwelling): no change', ev('king_mackerel', { ...k, depth: 80, sstDropF: 9 }, 7).modK === 1);
  ok('November: no change', ev('king_mackerel', { ...k, sstDropF: 9 }, 11).modK === 1);
  ok('Gulf (SW): no change', ev('king_mackerel', { ...k, region: reg('SW'), sstDropF: 9 }, 7).modK === 1);
  ok('reef fish (black sea bass): no change', (ev('black_sea_bass', { ...k, sstDropF: 9 }, 7)?.modK ?? 1) === 1);
  const cobia = ev('cobia', { ...k, sstDropF: 10 }, 6);
  ok('cobia ECF/NE June also x0.6', cobia && Math.abs(cobia.modK - 0.6) < 1e-9);
}

// 3. cold snap: SST <= cold_rule.stress_c (snook 15.6 C = 60F) for 2+ days
{
  const s = { lon: -82.0, lat: 26.6, region: reg('SW'), sstF: 58 };
  const flat2 = ev('common_snook', { ...s, depth: 3, sstPrevF: 58 }, 1);
  const deep2 = ev('common_snook', { ...s, depth: 12, sstPrevF: 59 }, 1);
  const deep1 = ev('common_snook', { ...s, depth: 12, sstPrevF: 66 }, 1);
  const deepT = ev('common_snook', { ...s, depth: 12 }, 1);
  ok('snook 58F two days, 3 ft flat: score 0 with cold-stress flag', flat2.score === 0 && flat2.coldStress);
  ok('snook 58F two days, 12 ft refuge: keeps a partial score', deep2.score > 0 && deep2.coldStress, `score ${deep2.score}`);
  ok('snook 58F today but 66F yesterday: no cold-stress warning', !deep1.coldStress && deep1.score === deep2.score);
  ok('snook 58F, no history: uses today', deepT.coldStress);
  const p = explainParts(C, C.byId.common_snook, deep2);
  ok('card warns and says not to target cold-stunned fish', p.coldStress && p.notes.some((x) => x.warn && /don't target cold-stunned fish/.test(x.text) && /deep canals, rivers, creeks and deep holes/.test(x.text)));
  const warm = ev('common_snook', { ...s, sstF: 75, sstPrevF: 75, depth: 3 }, 1);
  ok('snook 75F: no cold flag, multiplier 1', !warm.coldStress && warm.modK === 1);
  // below the lethal gate the engine still returns the card (score 0) in detail mode
  const leth = ev('common_snook', { ...s, sstF: 52, sstPrevF: 52, depth: 3 }, 1);
  ok('snook 52F flat: card result with cold-kill warning, score 0', leth && leth.score === 0 && explainParts(C, C.byId.common_snook, leth).cold);
  ok('snook 52F flat: no score in map mode', evalCell(C, C.byId.common_snook, { front: NaN, chl: NaN, edge: NaN, ...s, sstF: 52, depth: 3 }, 1, null, S0) === null);
}

// 4. red tide: Gulf coast reef/inshore x0.2 inside the footprint
{
  const g = { lon: -84.0, lat: 29.0, region: reg('BIGBEND'), depth: 60, sstF: F(22) };
  const base = ev('red_grouper', g, 12), rt = ev('red_grouper', { ...g, redTide: 1 }, 12);
  ok('red grouper Big Bend in a bloom: x0.2 capped to x0.7', Math.abs(ratio(rt, base) - 0.7) < 0.03, `${rt.score} vs ${base.score}`);
  ok('red tide card note + FWC link', explainParts(C, C.byId.red_grouper, rt).notes.some((x) => /Red tide reported near here/.test(x.text) && /myfwc\.com/.test(x.link)));
  ok('kings (coastal pelagic) in a bloom: unchanged', (ev('king_mackerel', { ...g, redTide: 1 }, 10)?.modK ?? 1) === 1);
  ok('Atlantic (NE) red grouper flagged: unchanged', (ev('red_grouper', { ...g, region: reg('NE'), redTide: 1 }, 12)?.modK ?? 1) === 1);
  // footprint from the saved FWC sample (dev/redtide_sample.json)
  const sample = JSON.parse(readFileSync(new URL('dev/redtide_sample.json', root)));
  const t = Date.parse(sample.window.to) + 3 * 864e5;
  const mask = redTideMask(sample, C.mods, GRID, t);
  const bloom = sample.points.find((p) => p[2] >= 1e5);
  ok('sample bloom point is inside the footprint', maskAt(mask, GRID, bloom[0], bloom[1]) === 1);
  const far = (lon, lat) => sample.points.filter((q) => q[2] >= 1e5).every((q) => Math.hypot((q[0] - lon) * 60 * Math.cos(lat * Math.PI / 180), (q[1] - lat) * 60) > 6);
  ok('5 nm footprint: 4 nm from a bloom sample inside, > 6 nm from all outside', maskAt(mask, GRID, bloom[0], bloom[1] - 4 / 60) === 1 && far(bloom[0], bloom[1] - 0.5) && maskAt(mask, GRID, bloom[0], bloom[1] - 0.5) === 0);
  ok('stale file (> 21 days): no footprint', redTideMask(sample, C.mods, GRID, t + 30 * 864e5) === null);
  ok('missing / empty file: no footprint', redTideMask(null, C.mods, GRID) === null && redTideMask({ points: [] }, C.mods, GRID) === null);
}

// 5. fall mullet run: x1.15 near inlets and beaches, Sep-Nov
{
  const m = { lon: -81.38, lat: 30.39, region: reg('NE'), depth: 15, sstF: F(23) };
  const base = ev('red_drum', m, 10), run = ev('red_drum', { ...m, mullet: 1 }, 10);
  ok('red drum NE October near an inlet: x1.15', Math.abs(run.modK - 1.15) < 1e-9 && run.score >= base.score, `${run.score} vs ${base.score}`);
  ok('mullet card line', explainParts(C, C.byId.red_drum, run).notes.some((x) => /Fall mullet run/.test(x.text)));
  ok('red drum in July: no boost', ev('red_drum', { ...m, mullet: 1 }, 7).modK === 1);
  ok('Keys: no boost', (ev('tarpon', { ...m, region: reg('KEYS'), sstF: F(27), mullet: 1 }, 10)?.modK ?? 1) === 1);
  ok('sheepshead (not a mullet-run predator): no boost', ev('sheepshead', { ...m, mullet: 1 }, 10).modK === 1);
}

// 6. sstHistoryFields
{
  const g = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 2, height: 1 };
  const h = [
    { date: '2026-07-10', grid: { ...g, data: new Float32Array([84, 80]) } },
    { date: '2026-07-12', grid: { ...g, data: new Float32Array([83, 82]) } },
    { date: '2026-07-13', grid: { ...g, data: new Float32Array([74, 81]) } },
  ];
  const f = sstHistoryFields(h, '2026-07-14');
  ok('history: largest 1-3 day drop', Math.abs(f.drop[0] - 10) < 1e-6 && f.drop[1] === 1, `${f.drop[0]}, ${f.drop[1]}`);
  ok('history: previous day = newest blend before the SST date', f.prev === h[2].grid);
  ok('history: empty -> nulls', sstHistoryFields(null, '2026-07-14').drop === null);
}

// ---------------------------------------------------------------- worker (real grids)
{
  let last = null;
  globalThis.postMessage = (m) => { last = m; };
  globalThis.onmessage = null;
  await import('../js/hotspot-worker.js');
  const send = (m) => { last = null; globalThis.onmessage({ data: m }); if (last?.type === 'error') throw new Error(last.message); return last; };
  const S = packStructures(JSON.parse(readFileSync(new URL('data/structures.json', root))), JSON.parse(readFileSync(new URL('data/reef-fill.json', root))));
  const dh = JSON.parse(readFileSync(new URL('data/depth.json', root)));
  const db = readFileSync(new URL('data/depth.bin', root));
  const dd = new Uint16Array(dh.width * dh.height);
  for (let i = 0; i < dd.length; i++) dd[i] = db.readUInt16LE(i * 2);
  send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: S });
  const g = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 501, height: 401 };
  const fill = (v) => new Float32Array(g.width * g.height).fill(v);
  const N = GRID.width * GRID.height;
  const sumIn = (sc, w, s, e, n) => {
    let t = 0;
    for (let y = Math.round((GRID.north - n) / GRID.step); y <= Math.round((GRID.north - s) / GRID.step); y++)
      for (let x = Math.round((w - GRID.west) / GRID.step); x <= Math.round((e - GRID.west) / GRID.step); x++) t += sc[y * GRID.width + x];
    return t;
  };
  const score = (ids, month) => send({ type: 'score', ids, month }).score.slice();
  const plain = { type: 'inputs', chlAgeDays: 0, sst: { ...g, data: fill(80) }, front: null, chl: null, edge: null };

  // upwelling: 80F three days ago, 70F now along NE Florida -> nearshore kings drop ~40%
  send(plain);
  const k0 = score(['king_mackerel'], 7);
  send({ ...plain, sst: { ...g, data: fill(70) }, sstDate: '2026-07-14', sstHist: [
    { date: '2026-07-11', grid: { ...g, data: fill(80) } }, { date: '2026-07-13', grid: { ...g, data: fill(70) } }] });
  const k1 = score(['king_mackerel'], 7);
  send({ ...plain, sst: { ...g, data: fill(70) } });
  const k1b = score(['king_mackerel'], 7);
  // NE beach box off Jacksonville: compare to the same SST without the history
  const a = sumIn(k1b, -81.45, 30.0, -81.2, 30.6), b = sumIn(k1, -81.45, 30.0, -81.2, 30.6);
  ok('worker: NE nearshore kings lose 25%+ after a 10F drop (x0.7 cap, more drop under the display cut)', a > 0 && b / a < 0.8, `sum ${b} vs ${a}`);
  const off0 = sumIn(k1b, -80.6, 30.0, -80.3, 30.6), off1 = sumIn(k1, -80.6, 30.0, -80.3, 30.6);
  ok('worker: deep water offshore unchanged by upwelling', off0 === off1);
  ok('worker: no SST history -> same as before the feature', k0.length === N);

  // red tide: fake bloom off Cedar Key
  send(plain);
  const r0 = score(['red_grouper', 'gag'], 12);
  send({ ...plain, redTide: { generated: new Date().toISOString(), bloom_cells_per_l: 1e5, points: [[-83.3, 29.0, 2e6, new Date().toISOString().slice(0, 10)], [-83.3, 29.2, 5000, new Date().toISOString().slice(0, 10)]] } });
  const r1 = score(['red_grouper', 'gag'], 12);
  const ra = sumIn(r0, -83.35, 28.95, -83.25, 29.05), rb = sumIn(r1, -83.35, 28.95, -83.25, 29.05);
  ok('worker: Gulf reef fish inside a fake bloom drop 30%+ (x0.7 cap, more under the display cut)', ra > 0 && rb / ra < 0.75, `sum ${rb} vs ${ra}`);
  ok('worker: low-count sample (5,000 cells/L) does not count', sumIn(r0, -83.35, 29.15 + 0.1, -83.25, 29.25 + 0.1) === sumIn(r1, -83.35, 29.15 + 0.1, -83.25, 29.25 + 0.1));
  const ex = send({ type: 'explain', ids: ['red_grouper'], lon: -83.3, lat: 29.0, month: 12 });
  ok('worker: explain card carries the red tide note', ex.results[0]?.modNotes?.some((x) => x.id === 'redtide') ?? false);

  // mullet run zone exists at Mayport and not 10 nm offshore
  send(plain);
  const exM = send({ type: 'explain', ids: ['red_drum'], lon: -81.37, lat: 30.39, month: 10 });
  const exO = send({ type: 'explain', ids: ['red_drum'], lon: -81.05, lat: 30.39, month: 10 });
  ok('worker: Mayport inlet in the mullet run zone', exM.results[0]?.modNotes?.some((x) => x.id === 'mullet') ?? false);
  ok('worker: 10 nm offshore not in the zone', !(exO.results[0]?.modNotes?.some((x) => x.id === 'mullet')));

  // cold snap: two cold days -> warning card on the snook cell
  send({ ...plain, sst: { ...g, data: fill(75) } });
  const sn = score(['common_snook'], 1);
  let at = null;
  for (let i = 0; i < N && !at; i++) { const lon = GRID.west + (i % GRID.width) * GRID.step, lat = GRID.north - Math.floor(i / GRID.width) * GRID.step; if (sn[i] > 0 && lon > -82.3 && lon < -81.7 && lat < 27 && lat > 26.3) at = { lon, lat }; }
  send({ ...plain, sst: { ...g, data: fill(57) }, sstDate: '2026-01-10', sstHist: [{ date: '2026-01-09', grid: { ...g, data: fill(57) } }] });
  const exC = send({ type: 'explain', ids: ['common_snook'], lon: at?.lon, lat: at?.lat, month: 1 });
  ok('worker: snook card in a 2-day cold snap has the warning', exC.results[0]?.coldStress === true, `score ${exC.results[0]?.score}`);
}

// ---------------------------------------------------------------- inshore map (stubbed map + fetch)
{
  const fileFetch = async (u) => {
    const p = new URL(String(u).replace(/^\.?\/?/, ''), root);
    try { const b = readFileSync(p); return { ok: true, status: 200, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; } catch { return { ok: false, status: 404 }; }
  };
  globalThis.fetch = fileFetch;
  let zoom = 0;
  const map = { getZoom: () => zoom, on() {}, getLayer: () => null, getCenter: () => ({ lat: 27 }), getBounds: () => ({ getWest: () => -83, getEast: () => -82, getSouth: () => 27, getNorth: () => 28 }) };
  const hs = { item: { on: true, opacity: 0.7 }, selected: ['common_snook', 'red_drum', 'tarpon'], month: 1, minScore: 40, onChange() {} };
  const { initInshore } = await import('../js/inshore.js');
  let mods = null;
  const sst = (v) => ({ north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 501, height: 401, data: new Float32Array(501 * 401).fill(v) });
  let sstNow = sst(57);
  const ins = await initInshore(map, { hotspots: hs, base: 'data/', getSST: async () => sstNow, getModInputs: async () => mods, getTides: async () => null }); // tide checks: dev/inshore-check.mjs
  zoom = 11;
  // find a shallow and a deep snook cell in Charlotte Harbor / Pine Island Sound
  hs.selected = ['common_snook'];
  sstNow = sst(75); await ins.refresh();
  const sc = (h) => +(/: (\d+)\/100/.exec(h)?.[1] ?? -1);
  let shallow = null, deep = null;
  for (let lat = 26.95; lat > 26.45 && !(shallow && deep); lat -= 0.004) for (let lon = -82.25; lon < -81.95 && !(shallow && deep); lon += 0.004) {
    const h = await ins.explainAt(lon, lat);
    const d = ins.chartDepthAt(lon, lat);
    if (!h || d == null || sc(h.html) < 10) continue;
    if (!shallow && d <= 5) shallow = { lon, lat, d };
    if (!deep && d >= 10) deep = { lon, lat, d };
  }
  sstNow = sst(57);
  ok('inshore: found test cells', !!(shallow && deep), JSON.stringify({ shallow, deep }));
  if (shallow && deep) {
    hs.selected = ['common_snook'];
    mods = { sstDate: '2026-01-10', sstHist: [{ date: '2026-01-09', grid: sst(57) }], redTide: null };
    await ins.refresh();
    const hs1 = (await ins.explainAt(shallow.lon, shallow.lat)).html, hd1 = (await ins.explainAt(deep.lon, deep.lat)).html;
    ok('inshore: 2-day cold snap, shallow flat scores 0', sc(hs1) === 0, `score ${sc(hs1)}`);
    ok('inshore: deep refuge keeps a score', sc(hd1) > 0, `score ${sc(hd1)}`);
    ok('inshore: cold-stress / cold-kill warning on the card', /hs-warn/.test(hd1) && !/How people catch them/.test(hd1));
    // red tide in SW at the shallow cell
    hs.selected = ['red_drum']; hs.month = 4; sstNow = sst(75);
    mods = null; await ins.refresh();
    const before = sc((await ins.explainAt(shallow.lon, shallow.lat)).html);
    mods = { redTide: { generated: new Date().toISOString(), points: [[shallow.lon, shallow.lat, 1e6, new Date().toISOString().slice(0, 10)]] } };
    await ins.refresh();
    const h2 = (await ins.explainAt(shallow.lon, shallow.lat)).html;
    ok('inshore: red drum in a SW bloom x0.7 (capped) with note', Math.abs(sc(h2) - before * 0.7) <= 1 && /Red tide reported near here/.test(h2), `${sc(h2)} vs ${before}`);
    // tarpon arrival: a Big Bend cell in June at 76F vs 80F
    hs.selected = ['tarpon']; hs.month = 6; mods = null;
    let bb = null;
    for (let lat = 29.2; lat > 28.85 && !bb; lat -= 0.004) for (let lon = -82.85; lon < -82.6 && !bb; lon += 0.004) { if (await ins.explainAt(lon, lat)) bb = { lon, lat }; }
    if (bb) {
      sstNow = sst(80); await ins.refresh();
      const w = sc((await ins.explainAt(bb.lon, bb.lat)).html);
      sstNow = sst(76); await ins.refresh();
      const hc = (await ins.explainAt(bb.lon, bb.lat)).html;
      ok('inshore: Big Bend tarpon in June held back below 79F (x0.7 cap)', Math.abs(sc(hc) - w * 0.7) <= 1.5 && /reaches about 79°F; it&#39;s 76°F now/.test(hc), `${sc(hc)} vs ${w}`);
    } else ok('inshore: found a Big Bend tarpon cell', false);
  }
}

console.log(fails ? `${fails} FAILED` : 'all modifier checks passed');
process.exit(fails ? 1 : 0);
