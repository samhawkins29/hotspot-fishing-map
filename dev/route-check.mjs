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
// waypoints must be 100 ft+; the runs between them may dip to 90 ft (as in js/route.js)
const isWater = deeper(12), isDeep = deeper(100), isDeepLeg = deeper(90);
const graph = makeWaterGraph(isWater), graphDeep = makeWaterGraph(isDeep, 0, isDeepLeg);
const mayport = INLETS.find((i) => i.id === 'mayport');
let fails = 0;
const check = (name, ok) => { console.log(ok ? 'PASS' : 'FAIL', name); if (!ok) fails++; };
const segShallow = (pts, pred) => {
  let bad = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(distNm(a, b) / 0.03);
    for (let k = 0; k <= n; k++) if (!pred(a.lon + (b.lon - a.lon) * k / n, a.lat + (b.lat - a.lat) * k / n)) bad++;
  }
  return bad;
};

// random spots off NE Florida, shallow and deep mixed
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const c1 = [];
for (let i = 0; i < 60; i++) c1.push({ lon: -81.3 + rnd() * 1.2, lat: 30.0 + rnd() * 0.8, value: rnd(), kind: i % 2 ? 'hotspot' : 'break', label: 'spot ' + i, axis: 20 });
const base = { origin: mayport, candidates: c1, maxStops: 5, minSepNm: 3, isWater, graph, isDeep, isDeepLeg, graphDeep };

let r = planRoute(base);
console.log(r.stops, 'stops, line', r.totalNm.toFixed(1), 'nm, run out', r.runIn.nm.toFixed(1), 'nm');
check('stops found', r.stops >= 3 && !r.unreachable);
check('line does not include the inlet', r.points.every((p) => distNm(p, mayport) > 1) && r.points[0].kind !== 'start');
check('run out starts at Mayport', r.runIn.path[0].lon === mayport.lon && r.runIn.path.at(-1).lon === r.points[0].lon);
check(`every line point is 100 ft+ (${r.points.filter((p) => !isDeep(p.lon, p.lat)).length} shallow)`, r.points.every((p) => isDeep(p.lon, p.lat)));
check(`line legs stay in 90 ft+ (${segShallow(r.points, isDeepLeg)} shallow samples)`, segShallow(r.points, isDeepLeg) === 0);
check('line starts at the end nearest the inlet', distNm(mayport, r.points[0]) <= distNm(mayport, r.points.at(-1)));

r = planRoute({ ...base, maxStops: 10, maxNm: 20 });
check(`line budget 20 nm respected (${r.totalNm.toFixed(1)})`, r.totalNm <= 20.5);

r = planRoute({ ...base, maxStops: 3, sTurns: { lengthNm: 5.5, swingNm: 0.5, zigs: 2 } });
const sp = r.points.filter((p) => p.kind === 's');
check(`S-turns present and all 100 ft+ (${sp.length})`, sp.length >= 6 && sp.every((p) => isDeep(p.lon, p.lat)));
check(`S-turn legs stay in 90 ft+ (${segShallow(r.points, isDeepLeg)})`, segShallow(r.points, isDeepLeg) === 0);

// many random scenes, widest S-turns, tight budgets: never shallow, never over budget
let shallow = 0, over = 0, inletIn = 0, runs = 0;
for (const id of ['mayport', 'staug', 'ponce', 'jupiter', 'palmbeach']) {
  const o = INLETS.find((q) => q.id === id);
  for (let k = 0; k < 12; k++) {
    seed = 1000 + k * 31 + id.length;
    const cs = [];
    for (let i = 0; i < 60; i++) cs.push({ lon: o.lon + 0.05 + rnd() * 1.1, lat: o.lat - 0.5 + rnd() * 1.0, value: rnd(), kind: i % 2 ? 'hotspot' : 'break', label: 's' + i, axis: rnd() * 360 });
    for (const maxNm of [20, 30, 60, Infinity]) {
      const rr = planRoute({ origin: o, candidates: cs, maxStops: 6, minSepNm: 3, isWater, graph, isDeep, isDeepLeg, graphDeep, maxNm, sTurns: { lengthNm: 11, swingNm: 0.5, zigs: 4 } });
      runs++;
      if (segShallow(rr.points, isDeepLeg) > 0 || rr.points.some((q) => !isDeep(q.lon, q.lat))) { shallow++; if (process.env.DBG) for (let i = 1; i < rr.points.length; i++) { const sb = segShallow([rr.points[i - 1], rr.points[i]], isDeepLeg); if (sb) console.log(id, k, maxNm, rr.points[i - 1].name, rr.points[i].name, sb, distNm(rr.points[i - 1], rr.points[i]).toFixed(2)); } }
      over += rr.totalNm > maxNm + 0.01 ? 1 : 0;
      inletIn += rr.points.some((p) => distNm(p, o) < 0.5) ? 1 : 0;
    }
  }
}
check(`${runs} random routes: no point under 100 ft or run under 90 ft (${shallow}), none over budget (${over}), no inlet in line (${inletIn})`, !shallow && !over && !inletIn);

// mixed fish: wahoo stops (100 ft) and kingfish stops (12 ft); legs between wahoo stops stay in 100 ft+
const isKing = deeper(12), gKing = graph;
const graphs = new Map([[100, graphDeep]]);
let legBad = 0, ptBad = 0, mixedRuns = 0, sawShallowStop = 0;
for (let k = 0; k < 20; k++) {
  seed = 5000 + k * 17;
  const cs = [];
  for (let i = 0; i < 60; i++) cs.push({ lon: -81.35 + rnd() * 1.2, lat: 29.9 + rnd() * 1.0, value: rnd(), kind: 'hotspot', label: 's' + i, axis: rnd() * 360, floor: i % 2 ? 100 : 12 });
  const rr = planRoute({ origin: mayport, candidates: cs, maxStops: 6, minSepNm: 3, isWater, graph, isDeep: isKing, graphDeep: gKing,
    lineFloorFt: 12, deepFloor: (ft) => ({ pred: deeper(ft * 0.9), graph: graphs.get(ft) || makeWaterGraph(deeper(ft), 0, deeper(ft * 0.9)) }),
    legFor: (c) => (c.floor > 12 ? deeper(c.floor * 0.9) : isKing),
    deepFor: (c) => (c.floor > 12 ? deeper(c.floor) : isKing), sTurns: k % 2 ? { lengthNm: 5.5, swingNm: 0.5, zigs: 2 } : null });
  mixedRuns++;
  for (const l of rr.legs) if (l.kind === 'run' && l.path && segShallow(l.path, deeper(l.floor * 0.9))) legBad++;
  for (const p of rr.points) if (p.floor && !deeper(p.floor)(p.lon, p.lat)) ptBad++;
  if (rr.points.some((p) => p.floor === 12 && depthAt(p.lon, p.lat) < 100)) sawShallowStop++;
}
check(`mixed wahoo + kingfish (${mixedRuns} routes): legs keep their floor (${legBad}), stops keep theirs (${ptBad}), kingfish stops can be shallow (${sawShallowStop})`, !legBad && !ptBad && sawShallowStop > 0);
process.exit(fails ? 1 : 0);
