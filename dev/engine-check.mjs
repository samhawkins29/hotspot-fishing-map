// Checks for the 2026-12-21 hot spot engine fixes, through the real worker (js/hotspot-worker.js)
// and the pure engine (js/hotspot-engine.js):
//   season gate (< 0.4 never shows) and weight, Hot month / Slow month badge thresholds,
//   extras cap (x0.7..x1.3), rings only on candidate reefs, tie-break ("fine") ordering,
//   cloud gaps vs measured water, chart-sounding wreck depth, duplicate reefs and the density
//   bonus, the reef-wall depth gate, Pulley Ridge region, per-type position error.
// Run: node dev/engine-check.mjs
import { readFileSync } from 'node:fs';
import {
  GRID, compileRules, evalCell, regionOf, packStructures, buildStructIndex, trapR,
  seasonWeight, seasonBadge, SEASON_GATE, explainParts,
} from '../js/hotspot-engine.js';

const root = new URL('../', import.meta.url);
const J = (f) => JSON.parse(readFileSync(new URL(f, root)));
const rules = J('data/hotspot-rules.json');
rules.trust = J('data/source-grades.json').trust; // as the app loads them
// fixed season for the gate and badge checks, so a season correction in the data can't break them
rules.species.find((s) => s.id === 'dolphinfish').season.SE = [0.3, 0.3, 0.7, 1, 1, 1, 0.8, 0.8, 0.5, 0.4, 0.3, 0.3];
const C = compileRules(rules);
const reg = (id) => C.regions.findIndex((r) => r.id === id);
let fails = 0;
const ok = (name, cond, info = '') => { if (!cond) fails++; console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${info !== '' ? `  (${info})` : ''}`); };

// ---------------------------------------------------------------- pure engine
// season weight and badges
ok('season weight: 0.39 -> 0 (gate), 0.4 -> 0.7, 0.7 -> 0.85, 1 -> 1',
  seasonWeight(0.39) === 0 && Math.abs(seasonWeight(0.4) - 0.7) < 1e-9 && Math.abs(seasonWeight(0.7) - 0.85) < 1e-9 && seasonWeight(1) === 1);
ok('badges: 0.75 hot, 0.74 none, 0.6 none, 0.59 slow, 0.4 slow, 0.39 none',
  seasonBadge(0.75) === 'hot' && seasonBadge(0.74) === null && seasonBadge(0.6) === null && seasonBadge(0.59) === 'slow' && seasonBadge(0.4) === 'slow' && seasonBadge(0.39) === null);
{
  const mahi = C.byId.dolphinfish;
  const e = { lon: -79.9, lat: 26.5, region: reg('SE'), depth: 600, sstF: 80, front: 0.5, chl: 0.08, edge: NaN, chlAgeDays: 0, dBreak: 0, dSteep: 0 };
  const nov = evalCell(C, mahi, e, 11, null, null, true), oct = evalCell(C, mahi, e, 10, null, null, true), may = evalCell(C, mahi, e, 5, null, null, true);
  ok('mahi SE November (season 0.3) gated out', nov === null);
  ok('mahi SE October (season 0.4) shows with a Slow month badge, 70% of May, under 75', oct && oct.badge === 'slow' && Math.abs(oct.score / may.score - 0.7) < 0.02 && oct.score <= 74, `${oct?.score} vs ${may?.score}`);
  ok('mahi SE May card: Hot month badge, no season text in "Holding it back"', may.badge === 'hot' && explainParts(C, mahi, may).badgeText === 'Hot month' && !/season/.test(explainParts(C, mahi, oct).limiting || ''));
}

// wreck depth from a chart sounding: least depth is the top of the wreck, use the bottom estimate
{
  const S = packStructures({ features: [
    { geometry: { coordinates: [-80, 27] }, properties: { structure_type: 'charted_wreck', depth_ft: 40, depth_est_ft: 95, depth_source: 'NOAA chart sounding (least depth over the wreck)' } },
    { geometry: { coordinates: [-80, 27.1] }, properties: { structure_type: 'vessel', depth_ft: 70, depth_est_ft: 95, depth_source: 'FWC reported' } },
  ] });
  ok('chart-sounding wreck uses depth_est_ft (95), FWC depth stays depth_ft (70)', S.depth[0] === 95 && S.depth[1] === 70, `${S.depth[0]}, ${S.depth[1]}`);
}

// position error by the original type (charted_hard_bottom is renamed before scoring)
{
  const S = packStructures({ features: [{ geometry: { coordinates: [-80, 27] }, properties: { structure_type: 'charted_hard_bottom', depth_ft: 100, confidence: 'medium' } }] });
  const idx = buildStructIndex(C, C.byId.red_snapper, S);
  ok('charted_hard_bottom gets its 0.2 nm position error', idx && Math.abs(idx.err[0] - (rules.scoring.structure_scoring.position_error_nm.charted_hard_bottom)) < 1e-6, idx?.err[0]);
}

// duplicates: two reefs 0.05 nm apart count once for the density bonus, 0.3 nm apart count twice
{
  const sp = C.byId.red_snapper;
  const lat = 30.0, lon = -86.5, dLon = (nm) => nm / 60 / Math.cos(lat * Math.PI / 180);
  const pt = (x) => ({ geometry: { coordinates: [x, lat] }, properties: { structure_type: 'reef_modules', depth_ft: 100, confidence: 'medium' } });
  const k = (feats) => { const S = packStructures({ features: feats }); const idx = buildStructIndex(C, sp, S); return evalCell(C, sp, { lon, lat, region: reg('PAN'), depth: 100, sstF: 80, front: NaN, chl: NaN, edge: NaN }, 7, idx, S, true); };
  const one = k([pt(lon)]), dup = k([pt(lon), pt(lon + dLon(0.05))]), two = k([pt(lon), pt(lon + dLon(0.3))]);
  ok('duplicate reef 0.05 nm apart adds no density bonus', Math.abs(dup.S.struct - one.S.struct) < 1e-9, `${one.S.struct.toFixed(3)} vs ${dup.S.struct.toFixed(3)}`);
  ok('second reef 0.3 nm apart adds the bonus', two.S.struct > one.S.struct + 0.01, `${one.S.struct.toFixed(3)} vs ${two.S.struct.toFixed(3)}`);
}

// tie-break: two wrecks that both max out the structure term; the taller one wins on "fine"
{
  const sp = C.byId.greater_amberjack;
  const lat = 30.0, lon = -86.5;
  const at = (relief) => {
    const S = packStructures({ features: [{ geometry: { coordinates: [lon, lat] }, properties: { structure_type: 'vessel', depth_ft: 150, confidence: 'high', relief_ft: relief } }] });
    return evalCell(C, sp, { lon, lat, region: reg('PAN'), depth: 150, sstF: 75, front: NaN, chl: NaN, edge: NaN, dSteep: 2 }, 6, buildStructIndex(C, sp, S), S, true);
  };
  const lo = at(25), hi = at(80);
  ok('amberjack: 25 ft and 80 ft wrecks tie on the shown score', lo.score === hi.score, `${lo.score} / ${hi.score}`);
  ok('amberjack: the 80 ft wreck ranks first on the tie-break', hi.fine > lo.fine, `${hi.fine.toFixed(2)} vs ${lo.fine.toFixed(2)}`);
  ok('tie-break stays under 1.5 points above the raw score', hi.fine - hi.score < 1.5 && hi.fine >= hi.score - 0.5, hi.fine.toFixed(2));
}

// reef-wall depth gate: snowy grouper (wall fish, min 300 ft) keeps a cell whose shallowest
// neighbour is 270 ft; wahoo-style offshore fish still need min + 10 ft
{
  const sg = C.byId.snowy_grouper;
  const e = { lon: -80, lat: 27, region: reg('SE'), depth: 500, depthMin: 270, sstF: NaN, front: NaN, chl: NaN, edge: NaN, dSteep: 0 };
  ok('snowy grouper on the wall (shallowest nearby 270 ft, 0.9 x min) is kept', evalCell(C, sg, e, 6, null, null) !== null);
  ok('snowy grouper with 240 ft nearby (0.8 x min) is still cut', evalCell(C, sg, { ...e, depthMin: 240 }, 6, null, null) === null);
  const wahoo = C.byId.wahoo, wmin = (C.byId.wahoo.depthByRegion[reg('SE')] || wahoo.depth).min;
  ok('wahoo keeps the min + 10 ft margin', evalCell(C, wahoo, { ...e, depth: 250, depthMin: wmin + 5 }, 1, null, null) === null);
  // sailfish on the steep reef edge: shallow water beside the spot is fine, the spot itself still needs min + 10 ft
  const sail = C.byId.sailfish, edge = { ...e, region: reg('KEYS'), depth: 180, depthMin: 30 };
  ok('sailfish on the reef edge (180 ft, 30 ft close by) is kept', evalCell(C, sail, edge, 1, null, null) !== null);
  ok('sailfish in 65 ft is still cut', evalCell(C, sail, { ...edge, depth: sail.depth.min + 5 }, 1, null, null) === null);
}

// Pulley Ridge (about 83.5-83.9W, 24.8-26.0N) gets a region: Keys box reaches 84.0W (deep reef, Keys seasons)
ok('Pulley Ridge (25.0N 83.8W) is in the KEYS region', C.regions[regionOf(C, -83.8, 25.0)]?.id === 'KEYS');
ok('deep Gulf west of 84.2W off the Tortugas stays unscored', regionOf(C, -84.5, 24.8) === -1);
ok('Key West stays KEYS', C.regions[regionOf(C, -81.8, 24.5)]?.id === 'KEYS');

// ---------------------------------------------------------------- real worker
let last = null;
globalThis.postMessage = (m) => { last = m; };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (m) => { last = null; globalThis.onmessage({ data: m }); if (last?.type === 'error') throw new Error(last.message); return last; };
const S = packStructures(J('data/structures.json'), J('data/reef-fill.json'));
const dh = J('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root));
const dd = new Uint16Array(dh.width * dh.height);
for (let i = 0; i < dd.length; i++) dd[i] = db.readUInt16LE(i * 2);
send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: S, closedAreas: J('data/closed-areas.json'), survey: J('data/reef-survey.json') });
const W = GRID.width, N = W * GRID.height;
const g = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 501, height: 401 };
const fill = (T, v) => new T(g.width * g.height).fill(v);
const regIdx = new Int8Array(N);
for (let y = 0; y < GRID.height; y++) for (let x = 0; x < W; x++) regIdx[y * W + x] = regionOf(C, GRID.west + x * GRID.step, GRID.north - y * GRID.step);
const cellsIn = (sc, r) => { let n = 0; for (let i = 0; i < N; i++) if (regIdx[i] === r && sc[i] > 0) n++; return n; };

// season gate through the worker: mahi in SE, ideal water everywhere
{
  send({ type: 'inputs', chlAgeDays: 0, sst: { ...g, data: fill(Float32Array, 80) }, front: { ...g, data: fill(Int8Array, 100) }, chl: { ...g, data: fill(Float32Array, 0.05) }, edge: { ...g, data: fill(Uint8Array, 100) } });
  const se = reg('SE');
  const nov = cellsIn(send({ type: 'score', ids: ['dolphinfish'], month: 11 }).score, se);
  const oct = cellsIn(send({ type: 'score', ids: ['dolphinfish'], month: 10 }).score, se);
  const may = cellsIn(send({ type: 'score', ids: ['dolphinfish'], month: 5 }).score, se);
  ok('worker: mahi SE November (0.3) shows nothing', nov === 0, nov);
  ok('worker: mahi SE October (0.4, slow month) shows most of May\'s water', oct > 0.8 * may, `${oct} vs ${may} cells`);
  const ex = send({ type: 'explain', ids: ['dolphinfish'], lon: -79.9, lat: 26.5, month: 10 });
  ok('worker: October tap card carries the Slow month badge', ex.results[0]?.badge === 'slow', ex.results[0]?.badge);
}

// tie-break: red snapper PAN July, many cells share the top score; fine separates them
{
  const res = send({ type: 'score', ids: ['red_snapper'], month: 7 });
  // the score most cells share among the very good ones
  const seen = new Map(); for (let i = 0; i < N; i++) if (res.score[i] >= 75) seen.set(res.score[i], (seen.get(res.score[i]) || 0) + 1);
  const top = [...seen].sort((a, b) => b[1] - a[1])[0]?.[0] || 0;
  const fines = new Set();
  let n = 0;
  for (let i = 0; i < N; i++) if (res.score[i] === top) { n++; fines.add(res.fine[i]); }
  ok('worker: cells tied on a high score get distinct fine values', n > 1 && fines.size > Math.min(n, 10) / 2, `${n} cells at ${top}, ${fines.size} distinct fine`);
  let bad = 0;
  for (let i = 0; i < N; i++) if (res.score[i] > 0 && res.fine[i] < (res.score[i] - 0.5) * 100) bad++;
  ok('worker: fine never sits below the shown score', bad === 0, bad);
  // rings: every ringed structure is a red snapper candidate (preferred type, not no-take)
  const pref = C.byId.red_snapper.struct.preferred;
  let wrong = 0, rings = 0;
  for (let k = 0; k < S.n; k++) if (res.ring[k] > 0) { rings++; if (!pref.has(S.typeNames[S.type[k]]) || S.notake[k]) wrong++; }
  ok('worker: rings only on red snapper candidate structures', rings > 0 && wrong === 0, `${rings} rings, ${wrong} wrong`);
  // snap: a top cell next to a reef snaps onto it
  let at = -1;
  for (let i = 0; i < N && at < 0; i++) if (res.score[i] === top) at = i;
  const p = { lon: GRID.west + (at % W) * GRID.step, lat: GRID.north - Math.floor(at / W) * GRID.step };
  const sn = send({ type: 'snap', points: [p], ids: ['red_snapper'], month: 7 }).points[0];
  ok('worker: Top spots pin snaps onto the reef behind the score', sn && Math.hypot((sn.lon - p.lon) * 60 * Math.cos(p.lat * Math.PI / 180), (sn.lat - p.lat) * 60) <= 0.9, JSON.stringify(sn));
}

// clouds: a full gap (no SST, no chlorophyll) must not beat measured, merely-fair water
{
  const mahi = C.byId.dolphinfish;
  let sFair = 25;
  for (let c = 19; c <= 25; c += 0.1) if (trapR(c, mahi.sst.min, mahi.sst.opt_min, mahi.sst.opt_max, mahi.sst.max) >= 0.65) { sFair = c; break; }
  const fairF = sFair * 9 / 5 + 32, chlFair = mahi.chlPref[1] * 2; // 2x the band top: 0.65 on the chl term
  const hole = (T, v, gap) => { const d = fill(T, v); for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) { const lon = g.west + x * 0.02, lat = g.north - y * 0.02; if (lon > -80.3 && lon < -79.5 && lat > 26.0 && lat < 27.0) d[y * g.width + x] = gap; } return d; };
  const at = { lon: -79.9, lat: 26.5 };
  send({ type: 'inputs', chlAgeDays: 0, sst: { ...g, data: fill(Float32Array, fairF) }, chl: { ...g, data: fill(Float32Array, chlFair) }, front: null, edge: null });
  const meas = send({ type: 'explain', ids: ['dolphinfish'], ...at, month: 5 }).results[0];
  send({ type: 'inputs', chlAgeDays: 0, sst: { ...g, data: hole(Float32Array, fairF, NaN) }, chl: { ...g, data: hole(Float32Array, chlFair, NaN) }, front: null, edge: null });
  const gap = send({ type: 'explain', ids: ['dolphinfish'], ...at, month: 5 }).results[0];
  ok('worker: measured fair water is fair (SST and chl terms 0.6+)', meas.S.sst >= 0.6 && meas.S.chl >= 0.6, `sst ${meas.S.sst.toFixed(2)} chl ${meas.S.chl.toFixed(2)}`);
  ok('worker: a cloud gap does not beat measured fair water', gap.score <= meas.score, `gap ${gap.score} vs measured ${meas.score}`);
  ok('worker: the cloud gap keeps the confidence drop', gap.conf < meas.conf || gap.dropped, `conf ${gap.conf} vs ${meas.conf}`);
  // gap filled from the newest older daily blend that saw the spot
  send({ type: 'inputs', chlAgeDays: 0, sst: { ...g, data: hole(Float32Array, fairF, NaN) }, chl: null, front: null, edge: null, sstDate: '2026-05-10',
    sstHist: [{ date: '2026-05-08', grid: { ...g, data: fill(Float32Array, 81) } }, { date: '2026-05-09', grid: { ...g, data: hole(Float32Array, 81, NaN) } }] });
  const back = send({ type: 'explain', ids: ['dolphinfish'], ...at, month: 5 }).results[0];
  ok('worker: cloud gap uses the older daily blend (81F) for the SST term', Math.abs(back.S.sst - 1) < 1e-6, back.S.sst.toFixed(2));
}

// chlorophyll cloud gaps: newest older daily that saw the spot (js/satellite.js loadChlBack)
{
  const { chlBackInit, chlBackAdd, CHL_BACK_MAX_H } = await import('../js/hotspot-engine.js');
  const mahi = C.byId.dolphinfish;
  const at = { lon: -79.9, lat: 26.5 };
  const inBox = (x, y) => { const lon = g.west + x * 0.02, lat = g.north - y * 0.02; return lon > -80.3 && lon < -79.5 && lat > 26.0 && lat < 27.0; };
  const chlGood = Math.sqrt(mahi.chlPref[0] * mahi.chlPref[1]); // middle of the preferred band: term 1.0
  const enc = (v) => Math.round((Math.log10(v) + 3) * 10000);
  // today's image: fair water everywhere except a cloud hole over the test spot
  const latest = fill(Float32Array, mahi.chlPref[1] * 2);
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (inBox(x, y)) latest[y * g.width + x] = NaN;
  // older dailies (uint16 raw as in data/sat): 1 day back saw the spot at the good value, 5 days back a poor value
  const rawDay = (v, hole) => { const r = new Uint16Array(g.width * g.height).fill(enc(v)); if (hole) for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) if (inBox(x, y)) r[y * g.width + x] = 0; return r; };
  const build = (days) => { const acc = chlBackInit(latest); for (const d of days) chlBackAdd(acc, latest, d.raw, d.age || null, d.lagH); return { ...g, data: acc.data, lag: acc.lag, filled: acc.filled }; };
  const base = { type: 'inputs', chlAgeDays: 1, sst: { ...g, data: fill(Float32Array, 80) }, front: { ...g, data: fill(Int8Array, 100) }, edge: null, chl: { ...g, data: latest }, chlTime: '2026-12-18T12:00:00Z' };
  const card = (extra) => { send({ ...base, ...extra }); return send({ type: 'explain', ids: ['dolphinfish'], ...at, month: 5 }).results[0]; };

  const neutral = card({});
  ok('chl gap with no older dailies: neutral 0.7 (as before)', Math.abs(neutral.S.chl - 0.7) < 1e-9 && !neutral.chlFrom, neutral.S.chl);
  const fresh = card({ chlBack: build([{ raw: rawDay(chlGood), lagH: 24 }, { raw: rawDay(0.02), lagH: 120 }]) });
  ok('chl gap filled from the newest older daily (1 day back, good water), not 0.7', fresh.S.chl > 0.95 && fresh.chlFrom === '2026-12-17', `${fresh.S.chl.toFixed(2)} from ${fresh.chlFrom}`);
  ok('card says the water color is from the older image', explainParts(C, mahi, fresh).notes.some((n) => n.id === 'chlold' && /Water color from Dec 17 \(clouds since\)/.test(n.text)));
  ok('neutral gap card has no older-image note', !explainParts(C, mahi, neutral).notes.some((n) => n.id === 'chlold'));
  // the 1-day image also cloudy here: falls through to the 5-day one
  const old = card({ chlBack: build([{ raw: rawDay(chlGood, true), lagH: 24 }, { raw: rawDay(chlGood), lagH: 96 }]) });
  ok('cloudy yesterday too: uses the 4-days-back image', Math.abs(old.S.chl - fresh.S.chl) < 1e-6 && old.chlFrom === '2026-12-14', old.chlFrom);
  ok('fill older than 3 days lowers confidence vs a 1-day fill', old.conf < fresh.conf, `${old.conf} vs ${fresh.conf}`);
  // a reading inside an older daily keeps its own age (_age.bin hours): 1 day back image, reading 72 h older
  const age = new Uint8Array(g.width * g.height).fill(72);
  const aged = card({ chlBack: build([{ raw: rawDay(chlGood), age, lagH: 24 }]) });
  ok('per-cell age from _age.bin counts (24 h image + 72 h reading = 4 days: lower confidence, date Dec 14)', aged.conf === old.conf && aged.chlFrom === '2026-12-14', `${aged.conf} ${aged.chlFrom}`);
  const tooOld = build([{ raw: rawDay(chlGood), lagH: CHL_BACK_MAX_H + 24 }]);
  ok('images more than 7 days older than today\'s are not used', tooOld.filled === 0);
  const none = card({ chlBack: build([{ raw: rawDay(chlGood, true), lagH: 24 }]) });
  ok('no reading in any day: falls back to neutral 0.7', Math.abs(none.S.chl - 0.7) < 1e-9 && !none.chlFrom, none.S.chl);
  ok('measured cells in today\'s image are never replaced', build([{ raw: rawDay(chlGood), lagH: 24 }]).data.every((v, i) => Number.isNaN(v) || Number.isNaN(latest[i])));
  // no older dailies (null, or an empty fill) -> the full map is exactly as before
  send({ ...base });
  const a = send({ type: 'score', ids: ['dolphinfish', 'wahoo', 'sailfish'], month: 5 });
  send({ ...base, chlBack: build([{ raw: rawDay(chlGood, true).fill(0), lagH: 24 }]) });
  const b = send({ type: 'score', ids: ['dolphinfish', 'wahoo', 'sailfish'], month: 5 });
  ok('no older readings: scores and confidence identical to before', a.score.every((v, i) => v === b.score[i] && a.conf[i] === b.conf[i] && a.fine[i] === b.fine[i]));
  send({ ...base, chlBack: build([{ raw: rawDay(chlGood), lagH: 24 }]) });
  const c2 = send({ type: 'score', ids: ['dolphinfish'], month: 5 });
  send({ ...base });
  const a1 = send({ type: 'score', ids: ['dolphinfish'], month: 5 });
  let ch1 = 0, out1 = 0;
  for (let i = 0; i < N; i++) if (c2.score[i] !== a1.score[i] || c2.conf[i] !== a1.conf[i]) { ch1++; const x = i % W, y = (i / W) | 0, lon = GRID.west + x * GRID.step, lat = GRID.north - y * GRID.step; if (!(lon > -80.32 && lon < -79.48 && lat > 25.98 && lat < 27.02)) out1++; }
  ok('fill changes only cells inside the cloud hole', ch1 > 0 && out1 === 0, `${ch1} changed, ${out1} outside`);
}

// uncommon here: a fish whose best month in the region is under 0.6 (mutton snapper SW, peak 0.5)
{
  const { UNCOMMON_MAX } = await import('../js/hotspot-engine.js');
  const mut = C.byId.mutton_snapper, swI = C.regions.findIndex((r) => r.id === 'SW'), keysI = C.regions.findIndex((r) => r.id === 'KEYS');
  ok('mutton snapper SW peak under 0.6, Keys peak 1', mut.peak[swI] < 0.6 && mut.peak[keysI] >= 0.75, `${mut.peak[swI]} / ${mut.peak[keysI]}`);
  ok('badge: uncommon wins over slow/hot; hot and slow unchanged for local fish', seasonBadge(0.5, 0.5) === 'uncommon' && seasonBadge(0.9, 1) === 'hot' && seasonBadge(0.5, 0.9) === 'slow' && seasonBadge(0.3, 0.5) === null);
  const { score: sc } = send({ type: 'score', ids: ['mutton_snapper'], month: 12 });
  let swMax = 0, keysMax = 0;
  for (let y = 0; y < GRID.height; y++) for (let x = 0; x < GRID.width; x++) {
    const v = sc[y * GRID.width + x]; if (!v) continue;
    const lon = GRID.west + x * GRID.step, lat = GRID.north - y * GRID.step, r = regionOf(C, lon, lat);
    if (r === swI) swMax = Math.max(swMax, v); else if (r === keysI) keysMax = Math.max(keysMax, v);
  }
  ok('worker: uncommon-here fish tops out at fair (mutton snapper SW Dec)', swMax > 0 && swMax <= UNCOMMON_MAX, `SW max ${swMax}`);
  // capped spots keep their order: the ranking value is squeezed under the cap, not clamped
  const res2 = send({ type: 'score', ids: ['mutton_snapper'], month: 12 });
  const fines = new Set();
  for (let k = 0; k < res2.score.length; k++) if (res2.score[k] === UNCOMMON_MAX && regionOf(C, GRID.west + (k % GRID.width) * GRID.step, GRID.north - Math.floor(k / GRID.width) * GRID.step) === swI) fines.add(res2.fine[k]);
  ok('uncommon: capped 59s keep distinct ranking values (squeezed, not clamped)', fines.size > 5 && Math.max(...fines) <= 5999, `${fines.size} distinct values`);
  ok('worker: same fish where it is local still goes above fair (Keys)', keysMax > UNCOMMON_MAX, `Keys max ${keysMax}`);
}

// slow month: shows, but never in the "very good" color (75+)
{
  const { SLOW_MONTH_MAX } = await import('../js/hotspot-engine.js');
  ok('slow-month cap is just under very good', SLOW_MONTH_MAX === 74 && seasonWeight(0.4) === 0.7 && seasonWeight(1) === 1, `${SLOW_MONTH_MAX}, ${seasonWeight(0.4)}`);
}

console.log(fails ? `${fails} FAILED` : 'all engine checks passed');
process.exit(fails ? 1 : 0);
