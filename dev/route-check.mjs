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
const deeper = (ft) => (lon, lat) => depthAt(lon, lat) >= ft;
const isWater = deeper(12), isDeep = deeper(100);
const graph = makeWaterGraph(isWater), graphDeep = makeWaterGraph(isDeep, 0);
const mayport = INLETS.find((i) => i.id === 'mayport');
let fails = 0;
const check = (name, ok) => { console.log(ok ? 'PASS' : 'FAIL', name); if (!ok) fails++; };
const segShallow = (pts, pred) => {
  let bad = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(distNm(a, b) / 0.25);
    for (let k = 0; k <= n; k++) if (!pred(a.lon + (b.lon - a.lon) * k / n, a.lat + (b.lat - a.lat) * k / n)) bad++;
  }
  return bad;
};

// random spots off NE Florida, shallow and deep mixed
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const c1 = [];
for (let i = 0; i < 60; i++) c1.push({ lon: -81.3 + rnd() * 1.2, lat: 30.0 + rnd() * 0.8, value: rnd(), kind: i % 2 ? 'hotspot' : 'break', label: 'spot ' + i, axis: 20 });
const base = { origin: mayport, candidates: c1, maxStops: 5, minSepNm: 3, isWater, graph, isDeep, graphDeep };

let r = planRoute(base);
console.log(r.stops, 'stops, line', r.totalNm.toFixed(1), 'nm, run out', r.runIn.nm.toFixed(1), 'nm');
check('stops found', r.stops >= 3 && !r.unreachable);
check('line does not include the inlet', r.points.every((p) => distNm(p, mayport) > 1) && r.points[0].kind !== 'start');
check('run out starts at Mayport', r.runIn.path[0].lon === mayport.lon && r.runIn.path.at(-1).lon === r.points[0].lon);
check(`every line point is 100 ft+ (${r.points.filter((p) => !isDeep(p.lon, p.lat)).length} shallow)`, r.points.every((p) => isDeep(p.lon, p.lat)));
check(`line legs stay in 100 ft+ (${segShallow(r.points, isDeep)} shallow samples)`, segShallow(r.points, isDeep) === 0);
check('line starts at the end nearest the inlet', distNm(mayport, r.points[0]) <= distNm(mayport, r.points.at(-1)));

r = planRoute({ ...base, maxStops: 10, maxNm: 20 });
check(`line budget 20 nm respected (${r.totalNm.toFixed(1)})`, r.totalNm <= 20.5);

r = planRoute({ ...base, maxStops: 3, sTurns: { lengthNm: 5.5, swingNm: 0.5, zigs: 2 } });
const sp = r.points.filter((p) => p.kind === 's');
check(`S-turns present and all 100 ft+ (${sp.length})`, sp.length >= 6 && sp.every((p) => isDeep(p.lon, p.lat)));
check(`S-turn legs stay in 100 ft+ (${segShallow(r.points, isDeep)})`, segShallow(r.points, isDeep) === 0);
process.exit(fails ? 1 : 0);
