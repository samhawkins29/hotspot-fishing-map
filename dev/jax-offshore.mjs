// Jacksonville realism check: runs the real hot spot worker and reports, for a view
// of Mayport out to the Gulf Stream, where each offshore fish's Top spots and its
// visible heat map land (depth, miles from Mayport, nearest mapped structure).
//
// Run: node dev/jax-offshore.mjs [--month 12] [--sat DIR] [--species id,id] [--box w,s,e,n] [--json out.json]
import { readFileSync, writeFileSync } from 'node:fs';
import { GRID, compileRules, packStructures } from '../js/hotspot-engine.js';

const root = new URL('../', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1] ?? true]] : a), []));
const months = String(args.month || 12).split(',').map(Number);
const [bw, bs, be, bn] = String(args.box || '-81.50,29.60,-79.60,31.00').split(',').map(Number);
const MAYPORT = { lon: -81.375, lat: 30.4 };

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

const u16 = (f) => { const b = readFileSync(f); const o = new Uint16Array(b.length / 2); for (let i = 0; i < o.length; i++) o[i] = b.readUInt16LE(i * 2); return o; };
if (args.sat) {
  const dir = args.sat, m = JSON.parse(readFileSync(`${dir}/manifest.json`)), p = m.products;
  const si = p.sst_latest?.items?.[0] || p.sst_blend.items.at(-1);
  const sst = Float32Array.from(u16(`${dir}/${si.file}`), (v) => (v === 0 ? NaN : v / 100));
  const ci = p.chl.items.at(-1);
  const chl = Float32Array.from(u16(`${dir}/${ci.file}`), (v) => (v === 0 ? NaN : 10 ** (v / 10000 - 3)));
  const b8 = (f, T) => { const b = readFileSync(`${dir}/${f}`); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
  send({ type: 'inputs', chlAgeDays: (Date.parse(m.generated) - Date.parse(ci.time)) / 864e5,
    sst: { ...m.grids.sst, data: sst }, chl: { ...m.grids.chl, data: chl },
    front: p.front?.items?.length ? { ...m.grids.sst, data: b8(p.front.items[0].file, Int8Array) } : null,
    edge: p.chledge?.items?.length ? { ...m.grids.chl, data: b8(p.chledge.items[0].file, Uint8Array) } : null });
} else send({ type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null });

const W = GRID.width, H = GRID.height;
const lonOf = (x) => GRID.west + x * GRID.step, latOf = (y) => GRID.north - y * GRID.step;
const nm = (a, b) => Math.hypot((a.lat - b.lat) * 60, (a.lon - b.lon) * 60 * Math.cos(a.lat * Math.PI / 180));
const x0 = Math.round((bw - GRID.west) / GRID.step), x1 = Math.round((be - GRID.west) / GRID.step);
const y0 = Math.round((GRID.north - bn) / GRID.step), y1 = Math.round((GRID.north - bs) / GRID.step);
const dsx = (dh.width - 1) / (dh.east - dh.west), dsy = (dh.height - 1) / (dh.north - dh.south);
const depthAt = (x, y) => dd[Math.round((dh.north - latOf(y)) * dsy) * dh.width + Math.round((lonOf(x) - dh.west) * dsx)];
const BANDS = [[0, 80], [80, 120], [120, 180], [180, 250], [250, 400], [400, 1e9]];
const bandName = ([a, b]) => (b > 1e8 ? `${a}+` : `${a}-${b}`);

const want = args.species ? String(args.species).split(',') : C.species.filter((s) => !s.inshore && ['reef_bottom', 'offshore_pelagic', 'coastal_pelagic'].includes(s.group)).map((s) => s.id);
const report = [];
for (const month of months) for (const id of want) {
  const sp = C.byId[id];
  if (!sp || sp.infoOnly) continue;
  const { score } = send({ type: 'score', ids: [id], month });
  let best = 0;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) best = Math.max(best, score[y * W + x]);
  const minShow = Math.min(55, Math.max(40, Math.round(0.9 * best)));
  const cand = [], heat = BANDS.map(() => 0);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const i = y * W + x, v = score[i];
    if (!(v > 0)) continue;
    if (!(v >= minShow)) continue;
    const d = depthAt(x, y), b = BANDS.findIndex(([a, c]) => d >= a && d < c);
    if (b >= 0) heat[b]++;
    let peak = true;
    for (let dy = -3; dy <= 3 && peak; dy++) for (let dx = -3; dx <= 3; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < x0 || yy < y0 || xx > x1 || yy > y1 || (!dx && !dy)) continue;
      const u = score[yy * W + xx];
      if (u > v || (u === v && (dy < 0 || (dy === 0 && dx < 0)))) { peak = false; break; }
    }
    if (peak) cand.push([v, x, y]);
  }
  cand.sort((a, c) => c[0] - a[0]);
  const spots = [];
  for (const [v, x, y] of cand) {
    const p = { lon: lonOf(x), lat: latOf(y) };
    if (spots.some((q) => nm(p, q) < 3)) continue;
    const r = send({ type: 'explain', ids: [id], lon: p.lon, lat: p.lat, month }).results[0];
    spots.push({ ...p, score: v, depth: Math.round(r?.depth), nm: +nm(p, MAYPORT).toFixed(1), struct: r?.structName || '', structNm: Number.isFinite(r?.structDist) ? +r.structDist.toFixed(2) : null });
    if (spots.length >= 5) break;
  }
  const tot = heat.reduce((a, b) => a + b, 0) || 1;
  report.push({ id, month, best, minShow, spots, heatByDepth: Object.fromEntries(BANDS.map((b, k) => [bandName(b), Math.round(100 * heat[k] / tot)])) });
}

if (args.json) writeFileSync(args.json, JSON.stringify(report, null, 1));
for (const r of report) {
  console.log(`${r.id} m${r.month} best ${r.best} (top spots >= ${r.minShow})  bright heat by depth %: ${Object.entries(r.heatByDepth).filter(([, v]) => v).map(([k, v]) => `${k}:${v}`).join(' ')}`);
  for (const s of r.spots) console.log(`   ${s.score}  ${String(s.depth).padStart(4)} ft  ${String(s.nm).padStart(5)} nm from Mayport  ${s.lat.toFixed(3)},${s.lon.toFixed(3)}  ${s.struct.slice(0, 40)}${s.structNm != null ? ` (${s.structNm} nm)` : ''}`);
}
