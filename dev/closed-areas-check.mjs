// Federal closed areas (data/closed-areas.json): runs the real hot spot worker and checks that
// snapper-grouper fish score 0 inside the North Florida MPA and Oculina, Gulf fish score 0 in
// Steamboat Lumps / Madison-Swanson, The Edges only Jan-Apr, and wahoo/tuna are untouched.
// Run: node dev/closed-areas-check.mjs
import { readFileSync } from 'node:fs';
import { GRID, packStructures } from '../js/hotspot-engine.js';

const root = new URL('../', import.meta.url);
let lastMsg = null;
globalThis.postMessage = (m) => { lastMsg = m; };
globalThis.onmessage = null;
await import('../js/hotspot-worker.js');
const send = (m) => { lastMsg = null; globalThis.onmessage({ data: m }); if (lastMsg?.type === 'error') throw new Error(lastMsg.message); return lastMsg; };
const J = (f) => JSON.parse(readFileSync(new URL(f, root)));
const rules = J('data/hotspot-rules.json'), areas = J('data/closed-areas.json');
const dh = J('data/depth.json'), db = readFileSync(new URL('data/depth.bin', root));
const dd = new Uint16Array(dh.width * dh.height);
for (let i = 0; i < dd.length; i++) dd[i] = db.readUInt16LE(i * 2);
send({ type: 'init', rules, depth: { hdr: dh, data: dd }, structures: packStructures(J('data/structures.json')), closedAreas: areas });
send({ type: 'inputs', chlAgeDays: 0, sst: null, front: null, chl: null, edge: null });

const W = GRID.width;
const box = (id) => { const a = areas.areas.find((x) => x.id === id); const xs = a.ring.map((p) => p[0]), ys = a.ring.map((p) => p[1]); return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; };
function maxIn(id, sp, month, pad = 0) {
  const [w, s, e, n] = box(id);
  const { score } = send({ type: 'score', ids: [sp], month });
  let mx = 0;
  for (let y = Math.round((GRID.north - n - pad) / GRID.step); y <= Math.round((GRID.north - s + pad) / GRID.step); y++)
    for (let x = Math.round((w - pad - GRID.west) / GRID.step); x <= Math.round((e + pad - GRID.west) / GRID.step); x++) {
      const lon = GRID.west + x * GRID.step, lat = GRID.north - y * GRID.step;
      const inside = lon > w + 0.011 && lon < e - 0.011 && lat > s + 0.011 && lat < n - 0.011;
      if (pad ? !inside : inside) mx = Math.max(mx, score[y * W + x]);
    }
  return mx;
}
let fail = 0;
const check = (label, ok, got) => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${label} (${got})`); if (!ok) fail++; };
check('red snapper Dec inside North Florida MPA = 0', maxIn('north_florida_mpa', 'red_snapper', 12) === 0, maxIn('north_florida_mpa', 'red_snapper', 12));
check('vermilion Dec inside North Florida MPA = 0', maxIn('north_florida_mpa', 'vermilion_snapper', 12) === 0, maxIn('north_florida_mpa', 'vermilion_snapper', 12));
check('red snapper still scores just outside the MPA', maxIn('north_florida_mpa', 'red_snapper', 12, 0.15) > 0, maxIn('north_florida_mpa', 'red_snapper', 12, 0.15));
check('wahoo Dec inside North Florida MPA still scores (trolling allowed)', maxIn('north_florida_mpa', 'wahoo', 12) > 0, maxIn('north_florida_mpa', 'wahoo', 12));
check('red snapper inside Oculina closed area = 0', maxIn('oculina_eca', 'red_snapper', 6) === 0, maxIn('oculina_eca', 'red_snapper', 6));
check('red grouper Dec inside Steamboat Lumps = 0', maxIn('steamboat_lumps', 'red_grouper', 12) === 0, maxIn('steamboat_lumps', 'red_grouper', 12));
check('king mackerel inside Madison-Swanson = 0 (all but HMS)', maxIn('madison_swanson', 'king_mackerel', 4) === 0, maxIn('madison_swanson', 'king_mackerel', 4));
const exp = send({ type: 'explain', lon: -80.13, lat: 30.40, ids: ['red_snapper', 'wahoo'], month: 12 });
check('tap inside North Florida MPA names the area and red snapper', exp.closed?.name === 'North Florida MPA' && exp.closed.ids.includes('red_snapper') && !exp.closed.ids.includes('wahoo'), JSON.stringify(exp.closed?.ids));
const edges = (m) => send({ type: 'explain', lon: -85.0, lat: 28.5, ids: ['red_grouper'], month: m }).closed?.ids.length || 0;
check('The Edges closes red grouper in March, not in July', edges(3) === 1 && edges(7) === 0, `${edges(3)}/${edges(7)}`);
if (fail) { console.log(`${fail} failed`); process.exit(1); }
console.log('all closed-area checks passed');
