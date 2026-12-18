// Node check for the route planner: node dev/route-check.mjs
import { readFileSync } from 'node:fs';
import { planRoute, makeWaterGraph, distNm } from '../js/route-plan.js';
import { INLETS } from '../js/inlets.js';
const hdr = JSON.parse(readFileSync(new URL('../data/depth.json', import.meta.url)));
const buf = readFileSync(new URL('../data/depth.bin', import.meta.url));
const dep = new Uint16Array(buf.buffer, buf.byteOffset, buf.length / 2);
const depthAt = (lon, lat) => {
  if (lon < hdr.west || lon > hdr.east || lat < hdr.south || lat > hdr.north) return 0;
  const x = Math.round((lon - hdr.west) / (hdr.east - hdr.west) * (hdr.width - 1));
  const y = Math.round((hdr.north - lat) / (hdr.north - hdr.south) * (hdr.height - 1));
  return dep[y * hdr.width + x];
};
const isWater = (lon, lat) => depthAt(lon, lat) >= 12;
let t0 = performance.now();
const graph = makeWaterGraph(isWater);
console.log('graph ms', Math.round(performance.now() - t0));
const mayport = INLETS.find((i) => i.id === 'mayport');
let fails = 0;
const check = (name, ok) => { console.log(ok ? 'PASS' : 'FAIL', name); if (!ok) fails++; };

// 1. zoomed in off Mayport
const c1 = [];
for (let i = 0; i < 40; i++) c1.push({ lon: -81.3 + Math.random() * 0.6, lat: 30.2 + Math.random() * 0.4, value: Math.random(), kind: i % 2 ? 'hotspot' : 'break', label: 'spot ' + i, axis: 20 });
t0 = performance.now();
let r = planRoute({ start: mayport, end: 'nearest', inlets: INLETS, candidates: c1, maxStops: 5, minSepNm: 3, isWater, graph });
console.log('ms', Math.round(performance.now() - t0), r.stops, 'stops', r.totalNm.toFixed(1), 'nm, end', r.endName);
r.legs.forEach((l) => console.log('  ', l.kind, l.from, '->', l.to, l.nm.toFixed(1), Math.round(l.brg)));
check('5 stops near Mayport', r.stops === 5 && !r.unreachable);
check('route starts at Mayport', r.points[0].name === 'START' && r.points[0].lon === mayport.lon);

// 2. budget
r = planRoute({ start: mayport, end: 'start', inlets: INLETS, candidates: c1, maxStops: 10, maxNm: 30, minSepNm: 2, isWater, graph });
check(`budget 30 nm respected (${r.totalNm.toFixed(1)})`, r.totalNm <= 31 && r.points.at(-1).desc === mayport.name);

// 3. S-turns
r = planRoute({ start: mayport, end: 'start', inlets: INLETS, candidates: c1, maxStops: 3, minSepNm: 3, isWater, graph, sTurns: { lengthNm: 3, swingNm: 0.4, zigs: 6 } });
check(`S-turns add points (${r.points.length})`, r.points.filter((p) => p.kind === 's').length >= 9);

// 4. Atlantic to Gulf goes around the Keys, not over land
const tampa = INLETS.find((i) => i.id === 'tampa');
t0 = performance.now();
r = planRoute({ start: mayport, end: tampa, inlets: INLETS, candidates: [{ lon: -80.0, lat: 26.5, value: 1, kind: 'break', label: 'off Palm Beach' }], maxStops: 1, minSepNm: 1, isWater, graph });
console.log('ms', Math.round(performance.now() - t0), r.totalNm.toFixed(0), 'nm', r.points.length, 'points; min lat', Math.min(...r.points.map((p) => p.lat)).toFixed(2));
let land = 0;
for (let i = 1; i < r.points.length; i++) {
  const a = r.points[i - 1], b = r.points[i], n = Math.ceil(distNm(a, b) / 0.25);
  for (let k = 1; k < n; k++) { const t = k / n; if (distNm(a, b) * Math.min(t, 1 - t) < 0.8) continue; if (!isWater(a.lon + (b.lon - a.lon) * t, a.lat + (b.lat - a.lat) * t)) { land++; console.log('land', i, a.name, b.name, (a.lon + (b.lon - a.lon) * t).toFixed(3), (a.lat + (b.lat - a.lat) * t).toFixed(3)); } }
}
check(`Mayport -> Tampa stays in water (${land} land samples)`, land === 0 && Math.min(...r.points.map((p) => p.lat)) < 25);
process.exit(fails ? 1 : 0);
