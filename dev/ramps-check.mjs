// Best ramp finder check: runs the real hot spot worker and the ramp ranking for a set of fish,
// statewide and "near the map" (Mayport), and checks the picks follow the rules in docs/RAMPS.md.
//
// Run: node dev/ramps-check.mjs [--sat DIR] [--month 12] [--species wahoo,cobia,...] [--near 30.4,-81.4]
//   --sat DIR  folder with manifest.json + .bin files from data/sat/ (live water temp/color); without it
//              the satellite terms are dropped (same as the app with no data yet)
import { readFileSync } from 'node:fs';
import { GRID, compileRules, packStructures } from '../js/hotspot-engine.js';
import { decodeSea, rankRamps, pickDistinct, GROUP_PARAMS, distNM } from '../js/ramps-engine.js';
import { shutOn } from '../js/geo.js';
import { INLETS } from '../js/inlets.js';

const root = new URL('../', import.meta.url);
const args = Object.fromEntries(process.argv.slice(2).reduce((a, v, i, arr) => (v.startsWith('--') ? [...a, [v.slice(2), arr[i + 1]?.startsWith('--') ? true : arr[i + 1] ?? true]] : a), []));
const month = Number(args.month || new Date().getMonth() + 1);
const near = String(args.near || '30.4,-81.4').split(',').map(Number);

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
send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: S });

function readBin(dir, f, Type) {
  const b = readFileSync(`${dir}/${f}`);
  if (Type === Int8Array) return new Int8Array(b.buffer, b.byteOffset, b.length).slice();
  if (Type === Uint8Array) return new Uint8Array(b).slice();
  const out = new Uint16Array(b.length / 2);
  for (let i = 0; i < out.length; i++) out[i] = b.readUInt16LE(i * 2);
  return out;
}
if (args.sat) {
  const dir = args.sat;
  const m = JSON.parse(readFileSync(`${dir}/manifest.json`));
  const p = m.products;
  const sstItem = p.sst_latest?.items?.[0] || p.sst_blend.items.at(-1);
  const raw = readBin(dir, sstItem.file, Uint16Array);
  const sst = new Float32Array(raw.length); raw.forEach((v, i) => { sst[i] = v === 0 ? NaN : v / 100; });
  const craw = readBin(dir, p.chl.items.at(-1).file, Uint16Array);
  const chl = new Float32Array(craw.length); craw.forEach((v, i) => { chl[i] = v === 0 ? NaN : 10 ** (v / 10000 - 3); });
  send({
    type: 'inputs', chlAgeDays: (Date.parse(m.generated) - Date.parse(p.chl.items.at(-1).time)) / 864e5,
    sst: { ...m.grids.sst, data: sst }, chl: { ...m.grids.chl, data: chl },
    front: p.front?.items?.length ? { ...m.grids.sst, data: readBin(dir, p.front.items[0].file, Int8Array) } : null,
    edge: p.chledge?.items?.length ? { ...m.grids.chl, data: readBin(dir, p.chledge.items[0].file, Uint8Array) } : null,
  });
} else send({ type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null });

const data = JSON.parse(readFileSync(new URL('data/ramps.json', root)));
const seaBuf = readFileSync(new URL('data/ramps-sea.bin', root));
const sea = decodeSea(seaBuf.buffer.slice(seaBuf.byteOffset, seaBuf.byteOffset + seaBuf.length), data.blocks.width, data.blocks.height);

const want = args.species ? String(args.species).split(',')
  : ['wahoo', 'dolphinfish', 'yellowfin_tuna', 'blackfin_tuna', 'sailfish', 'king_mackerel', 'cobia', 'red_snapper', 'gag', 'black_sea_bass', 'sheepshead', 'red_drum', 'spotted_seatrout', 'common_snook', 'tarpon'];
const inletNear = (pt) => {
  if (!pt) return '';
  let b = null, bd = 6;
  for (const it of INLETS) { const d = distNM(pt.lat, pt.lon, it.lat, it.lon); if (d < bd) { bd = d; b = it; } }
  return b ? b.name : '';
};
let fails = 0;
const fail = (m) => { fails++; console.log('  FAIL', m); };
for (const id of want) {
  const sp = C.byId[id];
  if (!sp) { console.log('unknown', id); continue; }
  const res = send({ type: 'score', ids: [id], month, reqId: 1 });
  for (const scope of ['state', 'near']) {
    const t0 = performance.now();
    const r = rankRamps(data, sea, res.score, GRID, { group: sp.group, center: scope === 'near' ? { lat: near[0], lon: near[1] } : null });
    const ms = Math.round(performance.now() - t0);
    const picks = pickDistinct(r.list, 3);
    console.log(`\n${sp.common} (${sp.group}) ${scope === 'state' ? 'whole state' : 'near ' + near.join(',')}: best water ${r.top ? `${r.top.score} at ${r.top.lat.toFixed(2)},${r.top.lon.toFixed(2)}` : 'none'}  [${ms} ms, ${r.list.length} ramps reach good water]`);
    if (scope === 'near' && r.list.some((c) => distNM(near[0], near[1], c.ramp.lat, c.ramp.lon) > 50)) fail('a ramp far from the start was offered');
    if (r.list.length && !(r.list[0].group === 0)) fail('first pick is not about equal to the best in reach');
    if (r.best[0]) { const c = r.best[0]; console.log(`  best-water ramp: ${c.ramp.name} (${c.ramp.county}) fish ${c.score} run ${c.run.toFixed(1)} nm ${c.via === 'exit' ? 'via ' + (inletNear(c.exitAt) || 'open water') : '(close by)'}  floor ${r.minSpot}`); }
    for (const c of picks) {
      const R = c.ramp;
      console.log(`  ${String(c.group).padStart(3)}  ${R.name.slice(0, 48).padEnd(48)} ${R.county.padEnd(12)} fish ${c.score} run ${c.run.toFixed(1)} nm ${c.via === 'exit' ? 'via ' + (inletNear(c.exitAt) || 'open water') : '(close by)'}  q${R.q}${c.wash ? ' WASH' : ''}`);
      const P = GROUP_PARAMS[sp.group];
      if (r.bestReach - c.score > 3 * (c.group + 1)) fail(`${R.name}: ${c.score} is not in group ${c.group} of ${r.bestReach}`);
      if (c.run > P.maxRun + 1e-6) fail(`${R.name}: run ${c.run} > ${P.maxRun}`);
      if (R.closed) fail(`${R.name}: closed ramp picked`);
      if (R.small && !P.allowSmall) fail(`${R.name}: small-boat ramp picked for ${sp.group}`);
      if (scope === 'near' && distNM(near[0], near[1], R.lat, R.lon) > 50) fail(`${R.name}: outside near-here radius`);
    }
  }
}
// distances by water sanity: Mayport ramp is ~2 nm from the jetties, Arlington Lions ~14 nm
const byName = (s) => data.ramps.find((r) => r.name.includes(s));
const chk = (name, lo, hi) => {
  const r = byName(name);
  if (!r) return fail(`ramp missing: ${name}`);
  const toOcean = Math.min(...r.exits.filter(([e]) => { const lon = data.blocks.west + (e % data.blocks.width) * data.blocks.step; return lon > -81.45; }).map(([, d]) => d / 10));
  console.log(`\n${name}: ${toOcean} nm by water to the ocean (expect ${lo}-${hi})`);
  if (!(toOcean >= lo && toOcean <= hi)) fail(`${name} ocean distance ${toOcean}`);
};
chk('Michael B. Scanlon Mayport', 1, 4);
chk('Arlington Lions Club', 11, 17);
chk('Jim King Park', 3, 6);
// Matanzas Inlet is closed to navigation (data/ramp-barriers.json): Bing's Landing must reach the ocean the long way
{
  const r = byName("Bing's Landing");
  const ocean = Math.min(...r.exits.filter(([e]) => (data.blocks.west + (e % data.blocks.width) * data.blocks.step) > -81.3).map(([, d]) => d / 10));
  console.log(`Bing's Landing: ${ocean} nm by water to the ocean (Matanzas closed, expect 15+)`);
  if (!(ocean >= 15)) fail(`Bing's Landing reaches the ocean in ${ocean} nm: Matanzas leak`);
}
// a closure announced ahead starts on its day, not before (Cedar Key's Number 4 ramp, January 4 to March 5, 2027)
{
  const r = data.ramps.find((x) => x.id === 'LV00039HS');
  const got = ['2027-01-03', '2027-01-04', '2027-03-04', '2027-03-05'].map((d) => shutOn(r, d)).join();
  if (got !== 'false,true,true,false') fail(`Cedar Key Number 4 closed days wrong: ${got}`);
}
console.log(fails ? `\n${fails} FAILED` : '\nall ramp checks passed');
process.exit(fails ? 1 : 0);
