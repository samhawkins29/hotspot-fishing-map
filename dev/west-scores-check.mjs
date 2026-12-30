// Scores off Mississippi, Louisiana and Texas (docs/WEST.md): only the tested fish, only in their own water, and Florida's scores untouched.
//   node dev/west-scores-check.mjs
import { readFileSync } from 'node:fs';
globalThis.name = 'west';
const { GRID, WEST_GRID, compileRules, packStructures } = await import('../js/hotspot-engine.js');
const { westRules } = await import('../js/hotspots-west.js');
let bad = 0;
const ok = (c, t) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${t}`); if (!c) bad++; };
const J = (p) => JSON.parse(readFileSync(new URL(`../data/${p}`, import.meta.url)));
const rules = J('hotspot-rules.json');
rules.trust = J('source-grades.json').trust;
ok(GRID === WEST_GRID && GRID.west === -98.5 && GRID.east === -88.5, 'a worker named west uses the western grid');
const before = JSON.stringify(rules), W = westRules(rules), C = compileRules(W), S = packStructures(J('gulf-places.json'));
ok(JSON.stringify(rules) === before && rules.species.every((s) => !('LA' in (s.season || {}))), "Florida's fish are not changed by it");
ok(compileRules(rules).regions.every((r) => !['MS', 'LA', 'TX'].includes(r.id)), "Florida's scores know no western area");

const hdr = J('west/depth.json'), buf = readFileSync(new URL('../data/west/depth.bin', import.meta.url)), data = new Uint16Array(hdr.width * hdr.height);
for (let i = 0; i < data.length; i++) data[i] = buf.readUInt16LE(i * 2);
const got = [];
globalThis.self = globalThis;
globalThis.onmessage = null;
globalThis.postMessage = (m) => got.push(m);
await import('../js/hotspot-worker.js');
const ask = (m) => { got.length = 0; globalThis.onmessage({ data: m }); const e = got.find((x) => x.type === 'error'); if (e) throw new Error(e.message); return got[0]; };
ask({ type: 'init', rules: W, depth: { hdr, data }, structures: S, closedAreas: null, survey: null, inshore: null });
const out = {};
for (const sp of C.species) {
  for (const month of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    const r = ask({ type: 'score', ids: [sp.id], month }), seen = { MS: 0, LA: 0, TX: 0 };
    let top = 0, outside = 0, wrongDepth = 0, bay = 0;
    for (let i = 0; i < r.score.length; i++) {
      if (!r.score[i]) continue;
      const lon = GRID.west + (i % GRID.width) * GRID.step, lat = GRID.north - Math.floor(i / GRID.width) * GRID.step;
      const a = W.regions.find(({ bbox: b }) => lon >= b[0] - 1e-9 && lon <= b[2] && lat >= b[1] - 1e-9 && lat <= b[3]);
      if (!a || !rules.west.species[sp.id].areas[a.id]) { outside++; continue; }
      seen[a.id]++;
      top = Math.max(top, r.score[i]);
      const ft = data[Math.round((hdr.north - lat) * (hdr.height - 1) / 8) * hdr.width + Math.round((lon - hdr.west) * (hdr.width - 1) / 10)], d = C.byId[sp.id].depthByRegion[W.regions.indexOf(a)] || sp.depth;
      if (ft < d.min || ft > d.max) wrongDepth++;
      if (ft < 20) bay++;
    }
    out[`${sp.id} ${month}`] = { ...seen, top, rings: r.ring.filter((x) => x >= 60).length };
    ok(!outside && !wrongDepth && !bay, `${sp.id} month ${month}: only in its own states and depths, none in under 20 ft (top ${top}, squares MS ${seen.MS} LA ${seen.LA} TX ${seen.TX}, ${out[`${sp.id} ${month}`].rings} rings)`);
  }
}
ok(Object.keys(rules.west.species).join() === 'red_snapper', 'only red snapper: the only fish that passed the test');
ok(Object.values(out).every((o) => o.top <= 71 && o.LA), 'no score passes 71, and no month is blank');
ok(out['red_snapper 7'].MS && out['red_snapper 7'].LA && out['red_snapper 7'].TX, 'red snapper shows off all three states');
const at = (lon, lat, id) => ask({ type: 'explain', lon, lat, ids: [id], month: 7 }).results[0];
const rig = S.lon.findIndex((x, i) => S.typeNames[S.type[i]] === 'oil_platform' && x < -89 && at(x, S.lat[i], 'red_snapper')?.depth > 120 && at(x, S.lat[i], 'red_snapper')?.depth < 280);
const near = at(S.lon[rig], S.lat[rig], 'red_snapper'), off = at(S.lon[rig] + 0.6, S.lat[rig], 'red_snapper');
ok(near.score >= 60 && near.structDist < 0.6, `a rig in ${Math.round(near.depth)} ft scores ${near.score} for red snapper`);
ok(!at(-90.2, 27.2, 'red_snapper'), 'nothing for red snapper in deep water');
console.log(bad ? `${bad} FAILED` : 'All western score checks passed');
process.exit(bad ? 1 : 0);
