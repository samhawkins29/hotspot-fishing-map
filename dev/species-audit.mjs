// Statewide audit: runs the real hot spot worker for every species and reports,
// per region, how much water shows on the heat map and how many Top spots appear.
//
// Run: node dev/species-audit.mjs [--month 12] [--sat DIR] [--mode real|ideal|none] [--species id,id] [--json out.json]
//   --sat DIR   folder with manifest.json + the .bin files from data/sat/ (live SST/chl)
//   --mode real  use the satellite files (default when --sat is given)
//          ideal every cell gets the species' optimum SST, a full-strength front on its preferred side,
//                preferred chlorophyll and a full color edge (truly ideal water, so only depth,
//                structure, slope and season shape the map)
//          none  no satellite data at all (SST/front/chl terms dropped)
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { GRID, compileRules, packStructures } from '../js/hotspot-engine.js';
import { GRID as G2, explainParts } from '../js/hotspot-engine.js';

const root = new URL('../', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1] ?? true]] : a), []));
const months = String(args.month || (new Date().getMonth() + 1)).split(',').map(Number);
const mode = args.mode || (args.sat ? 'real' : 'none');

// --- fake worker globals, then load the real worker ---
let lastMsg = null;
globalThis.postMessage = (m) => { lastMsg = m; };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (m) => { lastMsg = null; globalThis.onmessage({ data: m }); if (lastMsg?.type === 'error') throw new Error(lastMsg.message); return lastMsg; };

const rules = JSON.parse(readFileSync(new URL('data/hotspot-rules.json', root)));
rules.trust = JSON.parse(readFileSync(new URL('data/source-grades.json', root))).trust; // as the app loads them
const C = compileRules(rules);
const S = packStructures(JSON.parse(readFileSync(new URL('data/structures.json', root))), JSON.parse(readFileSync(new URL('data/reef-fill.json', root))));
const dh = JSON.parse(readFileSync(new URL('data/depth.json', root)));
const db = readFileSync(new URL('data/depth.bin', root));
const dd = new Uint16Array(dh.width * dh.height);
for (let i = 0; i < dd.length; i++) dd[i] = db.readUInt16LE(i * 2);
send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: S, closedAreas: JSON.parse(readFileSync(new URL('data/closed-areas.json', root))), survey: JSON.parse(readFileSync(new URL('data/reef-survey.json', root))) });

function readBin(dir, f, Type) {
  const b = readFileSync(`${dir}/${f}`);
  if (Type === Int8Array) return new Int8Array(b.buffer, b.byteOffset, b.length).slice();
  if (Type === Uint8Array) return new Uint8Array(b).slice();
  const out = new Uint16Array(b.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = b.readUInt16LE(i * 2);
  return out;
}
function realInputs(dir) {
  const m = JSON.parse(readFileSync(`${dir}/manifest.json`));
  const p = m.products;
  const sstItem = p.sst_latest?.items?.[0] || p.sst_blend.items.at(-1);
  const raw = readBin(dir, sstItem.file, Uint16Array);
  const sst = new Float32Array(raw.length); raw.forEach((v, i) => { sst[i] = v === 0 ? NaN : v / 100; });
  const craw = readBin(dir, p.chl.items.at(-1).file, Uint16Array);
  const chl = new Float32Array(craw.length); craw.forEach((v, i) => { chl[i] = v === 0 ? NaN : 10 ** (v / 10000 - 3); });
  const chlAgeDays = (Date.parse(m.generated) - Date.parse(p.chl.items.at(-1).time)) / 864e5;
  // written modifiers (js/modifiers.js): daily SST blend history and red tide samples, as the app loads them
  const sstHist = (p.sst_blend?.items || []).slice(-4).map((it) => {
    const r = readBin(dir, it.file, Uint16Array);
    const d = new Float32Array(r.length); r.forEach((v, i) => { d[i] = v === 0 ? NaN : v / 100; });
    return { date: it.date, grid: { ...m.grids.sst, data: d } };
  });
  let redTide = null;
  try { redTide = JSON.parse(readFileSync(`${dir}/redtide_latest.json`)); } catch { /* no file: no red tide penalty */ }
  return {
    type: 'inputs', chlAgeDays, sstHist, sstDate: String(sstItem.time || sstItem.date || '').slice(0, 10) || null, redTide,
    sst: { ...m.grids.sst, data: sst },
    chl: { ...m.grids.chl, data: chl },
    front: p.front?.items?.length ? { ...m.grids.sst, data: readBin(dir, p.front.items[0].file, Int8Array) } : null,
    edge: p.chledge?.items?.length ? { ...m.grids.chl, data: readBin(dir, p.chledge.items[0].file, Uint8Array) } : null,
    // weedlines (Sargassum), when tools/fetch_sargassum.py wrote one (age limit not applied here)
    sarg: p.sargassum?.items?.length ? { ...m.grids[p.sargassum.grid || 'chl'], data: readBin(dir, p.sargassum.items.at(-1).file, Uint8Array) } : null,
    sargDate: p.sargassum?.items?.at(-1)?.date || '',
  };
}
function idealInputs(sp) {
  const g = { north: GRID.north, south: GRID.south, west: GRID.west, east: GRID.east, width: 101, height: 81 };
  const n = g.width * g.height;
  const sc = sp.sst ? (sp.sst.opt_min + sp.sst.opt_max) / 2 : 24;
  const pref = sp.chlPref ? Math.sqrt(sp.chlPref[0] * sp.chlPref[1]) : 0.3;
  return {
    type: 'inputs', chlAgeDays: 1,
    sst: { ...g, data: new Float32Array(n).fill(sc * 9 / 5 + 32) },
    front: { ...g, data: new Int8Array(n).fill(sp.frontSide === 'cold' ? -100 : 100) },
    chl: { ...g, data: new Float32Array(n).fill(pref) },
    edge: { ...g, data: new Uint8Array(n).fill(100) },
  };
}
const noInputs = { type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null };

// region of each grid cell (same as the worker)
const W = GRID.width, H = GRID.height, N = W * H;
const { regionOf } = await import('../js/hotspot-engine.js');
const regCell = new Uint8Array(N);
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) regCell[y * W + x] = regionOf(C, GRID.west + x * GRID.step, GRID.north - y * GRID.step);
const regIds = C.regions.map((r) => r.id);
const regAt = (lon, lat) => regIds[regionOf(C, lon, lat)];

const want = args.species ? String(args.species).split(',') : C.species.map((s) => s.id);
if (mode === 'real') send(realInputs(args.sat));
if (mode === 'none') send(noInputs);

const lonOf = (x) => GRID.west + x * GRID.step, latOf = (y) => GRID.north - y * GRID.step;
const nm = (a, b) => { const dy = (a.lat - b.lat) * 60, dx = (a.lon - b.lon) * 60 * Math.cos(a.lat * Math.PI / 180); return Math.hypot(dx, dy); };
// Same rule as Top spots (js/topspots.js pickVisible) with the view = the whole region:
// local peaks at or above 90% of the region's best (kept between 40 and 55), 3 nm apart.
function regionPeaks(sc, r, R = 3, sep = 3, max = 5) {
  let best = 0;
  for (let i = 0; i < N; i++) if (regCell[i] === r && sc[i] > best) best = sc[i];
  const minShow = Math.min(55, Math.max(40, Math.round(0.9 * best)));
  const cand = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = y * W + x, v = sc[i];
    if (!(v >= minShow) || regCell[i] !== r) continue;
    let peak = true;
    for (let dy = -R; dy <= R && peak; dy++) for (let dx = -R; dx <= R; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= W || yy >= H || (!dx && !dy) || regCell[yy * W + xx] !== r) continue;
      const u = sc[yy * W + xx];
      if (u > v || (u === v && (dy < 0 || (dy === 0 && dx < 0)))) { peak = false; break; }
    }
    if (peak) cand.push([v, x, y]);
  }
  cand.sort((a, c) => c[0] - a[0]);
  const out = [];
  for (const [v, x, y] of cand) { const p = { lon: lonOf(x), lat: latOf(y), peak: v }; if (out.some((q) => nm(p, q) < sep)) continue; out.push(p); if (out.length >= max) break; }
  return out;
}
const report = [];
for (const month of months) {
  for (const id of want) {
    const sp = C.byId[id];
    if (!sp) { console.error('unknown species', id); continue; }
    if (mode === 'ideal') send(idealInputs(sp));
    const row = { id, name: sp.common, group: sp.group, month, mode, infoOnly: sp.infoOnly, regions: {} };
    if (sp.infoOnly) { report.push(row); continue; }
    const res = send({ type: 'score', ids: [id], month });
    const { score } = res;
    for (let r = 0; r < regIds.length; r++) {
      const season = sp.season[r][month - 1] || 0;
      let cells = 0, max = 0, sum = 0;
      for (let i = 0; i < N; i++) if (regCell[i] === r && score[i] > 0) { cells++; sum += score[i]; if (score[i] > max) max = score[i]; }
      const zones = regionPeaks(score, r);
      let card = null;
      const at = zones[0] || (max ? (() => { for (let i = 0; i < N; i++) if (regCell[i] === r && score[i] === max) return { lon: lonOf(i % W), lat: latOf((i / W) | 0) }; })() : null);
      if (at && args.cards) {
        const e = send({ type: 'explain', ids: [id], lon: at.lon, lat: at.lat, month });
        const rr = e.results[0];
        if (rr) { const p = explainParts(C, sp, rr); card = { ...p, structName: rr.structName, structDist: rr.structDist, S: rr.S, sstC: rr.sstC, depth: rr.depth, env: e.env }; }
      }
      row.regions[regIds[r]] = { season, cells, max, mean: cells ? Math.round(sum / cells) : 0, topSpots: zones.length, best: zones[0] ? { lon: +zones[0].lon.toFixed(3), lat: +zones[0].lat.toFixed(3), peak: zones[0].peak } : null, card };
    }
    row.ms = res.ms;
    report.push(row);
  }
}

if (args.json) writeFileSync(args.json, JSON.stringify(report, null, 1));
// compact table: per region "cells/max/top" ; '-' = out of season (season < 0.4)
const pad = (s, n) => String(s).padEnd(n);
console.log(pad('species', 28), pad('mo', 3), regIds.map((r) => pad(r, 16)).join(''));
for (const row of report) {
  if (row.infoOnly) { console.log(pad(row.id, 28), pad(row.month, 3), 'info only'); continue; }
  console.log(pad(row.id, 28), pad(row.month, 3), regIds.map((r) => {
    const q = row.regions[r];
    return pad(q.season < 0.4 ? `(${q.season}) ${q.cells}/${q.max}` : `${q.season} ${q.cells}/${q.max}/${q.topSpots}`, 16);
  }).join(''));
}
