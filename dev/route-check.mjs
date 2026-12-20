// Node check for the route planner: node dev/route-check.mjs
// Uses the wahoo rules from js/route.js: waypoints (stops, S-turns) in 120-300 ft, detour turns
// 120 ft+, and the runs between them never shallower than 110 ft.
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
const band = (lo, hi) => (lon, lat) => { const d = depthAt(lon, lat); return d >= lo && d <= hi; };
const isWater = deeper(12), isDeep = deeper(120), isDeepLeg = deeper(110), inWahoo = band(120, 300);
const graph = makeWaterGraph(isWater), graphDeep = makeWaterGraph(isDeep, 0, isDeepLeg);
const mayport = INLETS.find((i) => i.id === 'mayport');
let fails = 0;
const check = (name, ok) => { console.log(ok ? 'PASS' : 'FAIL', name); if (!ok) fails++; };
const segBad = (pts, pred) => {
  let bad = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(distNm(a, b) / 0.03);
    for (let k = 0; k <= n; k++) if (!pred(a.lon + (b.lon - a.lon) * k / n, a.lat + (b.lat - a.lat) * k / n)) bad++;
  }
  return bad;
};
const ptOk = (p, inBand = inWahoo) => (p.kind === 'turn' ? isDeep(p.lon, p.lat) : inBand(p.lon, p.lat));

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const c1 = [];
for (let i = 0; i < 80; i++) c1.push({ lon: -81.3 + rnd() * 1.2, lat: 30.0 + rnd() * 0.8, value: rnd(), kind: i % 2 ? 'hotspot' : 'break', label: 'spot ' + i, axis: 20, floor: 120 });
const base = { origin: mayport, candidates: c1, maxStops: 5, minSepNm: 3, isWater, graph, isDeep, isDeepLeg, graphDeep, lineFloorFt: 120, deepFor: () => inWahoo };

let r = planRoute(base);
console.log(r.stops, 'stops, line', r.totalNm.toFixed(1), 'nm, run out', r.runIn.nm.toFixed(1), 'nm');
check('stops found', r.stops >= 3 && !r.unreachable);
check('line does not include the inlet', r.points.every((p) => distNm(p, mayport) > 1));
check('run out starts at Mayport', r.runIn.path[0].lon === mayport.lon && r.runIn.path.at(-1).lon === r.points[0].lon);
check(`every waypoint in 120-300 ft (turns 120 ft+) (${r.points.filter((p) => !ptOk(p)).length} off)`, r.points.every((p) => ptOk(p)));
check(`runs never under 110 ft (${segBad(r.points, isDeepLeg)} samples)`, segBad(r.points, isDeepLeg) === 0);
check('line starts at the end nearest the inlet', distNm(mayport, r.points[0]) <= distNm(mayport, r.points.at(-1)));
r = planRoute({ ...base, maxStops: 10, maxNm: 20 });
check(`line budget 20 nm respected (${r.totalNm.toFixed(1)})`, r.totalNm <= 20.01);
r = planRoute({ ...base, maxStops: 3, sTurns: { lengthNm: 5.5, swingNm: 0.5, zigs: 2 } });
const sp = r.points.filter((p) => p.kind === 's');
check(`S-turns present and in 120-300 ft (${sp.length})`, sp.length >= 3 && sp.every((p) => inWahoo(p.lon, p.lat)));
check(`S-turn runs never under 110 ft (${segBad(r.points, isDeepLeg)})`, segBad(r.points, isDeepLeg) === 0);

// many random scenes, widest S-turns, tight budgets
let off = 0, over = 0, inletIn = 0, runs = 0, withStops = 0;
for (const id of ['mayport', 'staug', 'ponce', 'jupiter', 'palmbeach']) {
  const o = INLETS.find((q) => q.id === id);
  for (let k = 0; k < 12; k++) {
    seed = 1000 + k * 31 + id.length;
    const cs = [];
    for (let i = 0; i < 80; i++) cs.push({ lon: o.lon + 0.05 + rnd() * 1.1, lat: o.lat - 0.5 + rnd() * 1.0, value: rnd(), kind: i % 2 ? 'hotspot' : 'break', label: 's' + i, axis: rnd() * 360, floor: 120 });
    for (const maxNm of [20, 30, 60, Infinity]) {
      const rr = planRoute({ ...base, origin: o, candidates: cs, maxStops: 6, maxNm, sTurns: { lengthNm: 11, swingNm: 0.5, zigs: 4 } });
      runs++; if (rr.stops) withStops++;
      if (segBad(rr.points, isDeepLeg) || rr.points.some((q) => !ptOk(q))) off++;
      over += rr.totalNm > maxNm + 0.01 ? 1 : 0;
      inletIn += rr.points.some((p) => distNm(p, o) < 0.5) ? 1 : 0;
    }
  }
}
check(`${runs} random routes (${withStops} with stops): none outside the band or under 110 ft (${off}), none over budget (${over}), no inlet (${inletIn})`, !off && !over && !inletIn && withStops > runs * 0.8);

// mixed fish: wahoo stops (120-300 ft, legs 110+) and kingfish stops (30-150 ft, legs 20+)
const inKing = band(30, 150), legKing = deeper(20);
const graphs = new Map([[120, graphDeep], [30, makeWaterGraph(deeper(30), 0, legKing)]]);
let legBad = 0, ptBad = 0, sawKing = 0;
for (let k = 0; k < 20; k++) {
  seed = 5000 + k * 17;
  const cs = [];
  for (let i = 0; i < 80; i++) cs.push({ lon: -81.35 + rnd() * 1.2, lat: 29.9 + rnd() * 1.0, value: rnd(), kind: 'hotspot', label: 's' + i, axis: rnd() * 360, floor: i % 2 ? 120 : 30 });
  const rr = planRoute({ origin: mayport, candidates: cs, maxStops: 6, minSepNm: 3, isWater, graph, isDeep: deeper(30), isDeepLeg: legKing, graphDeep: graphs.get(30),
    lineFloorFt: 30, deepFloor: (ft) => ({ pred: ft === 120 ? isDeepLeg : legKing, graph: graphs.get(ft) }),
    deepFor: (c) => (c.floor === 120 ? inWahoo : inKing), legFor: (c) => (c.floor === 120 ? isDeepLeg : legKing),
    sTurns: k % 2 ? { lengthNm: 5.5, swingNm: 0.5, zigs: 2 } : null });
  for (const l of rr.legs) if (l.kind === 'run' && l.path && segBad(l.path, l.floor === 120 ? isDeepLeg : legKing)) legBad++;
  for (const p of rr.points) if (p.floor && p.kind !== 'turn' && !(p.floor === 120 ? inWahoo : inKing)(p.lon, p.lat)) ptBad++;
  if (rr.points.some((p) => p.floor === 30)) sawKing++;
}
check(`mixed wahoo + kingfish (20 routes): legs keep their floor (${legBad}), waypoints keep their band (${ptBad}), kingfish stops used (${sawKing})`, !legBad && !ptBad && sawKing > 0);

// home port off (Line settings): no run out, the best water wins even when it's far from the inlet,
// and the line still keeps the depth band and floors
{
  seed = 9001;
  const cs = [];
  for (let i = 0; i < 60; i++) cs.push({ lon: -81.3 + rnd() * 1.2, lat: 29.4 + rnd() * 1.4, value: 0.3 + rnd() * 0.3, kind: 'hotspot', label: 'near ' + i, axis: 20, floor: 120 });
  // a strong cluster well south of Mayport
  for (let i = 0, tries = 0; i < 6 && tries < 5000; tries++) {
    const q = { lon: -81.2 + rnd() * 1.0, lat: 29.35 + rnd() * 0.3 };
    if (!inWahoo(q.lon, q.lat)) continue;
    cs.push({ ...q, value: 1, kind: 'hotspot', label: 'best ' + i, axis: 20, floor: 120 }); i++;
  }
  const withPort = planRoute({ ...base, candidates: cs, maxStops: 3, minSepNm: 3 });
  const free = planRoute({ ...base, candidates: cs, maxStops: 3, minSepNm: 3, portFree: true });
  const bestFree = free.points.filter((q) => q.desc?.startsWith('best')).length;
  const bestPort = withPort.points.filter((q) => q.desc?.startsWith('best')).length;
  check(`home port off: no run out (${free.runIn === null}), ${free.stops} stops`, free.runIn === null && free.stops >= 2);
  check(`home port off picks the best water at least as often (${bestFree} vs ${bestPort} with port)`, bestFree >= bestPort && bestFree >= 2);
  check(`home port off keeps the band and 110 ft floor (${free.points.filter((q) => !ptOk(q)).length} off, ${segBad(free.points, isDeepLeg)} samples)`,
    free.points.every((q) => ptOk(q)) && segBad(free.points, isDeepLeg) === 0);
  const fs = planRoute({ ...base, candidates: cs, maxStops: 3, minSepNm: 3, portFree: true, sTurns: { lengthNm: 5.5, swingNm: 0.5, zigs: 2 } });
  check(`home port off with S-turns stays in band (${fs.points.filter((q) => !ptOk(q)).length} off)`, fs.runIn === null && fs.points.every((q) => ptOk(q)) && segBad(fs.points, isDeepLeg) === 0);
}

// short line lengths on a wide view: the line still gets 2+ stops (straight runs), inside the length
{
  let ok = 0, tot = 0, overB = 0, offB = 0;
  for (const maxNm of [5, 10]) {
    for (let k = 0; k < 10; k++) {
      seed = 7000 + k * 13 + maxNm;
      const cs = [];
      for (let i = 0, t = 0; i < 150 && t < 20000; t++) {
        const q = { lon: -81.4 + rnd() * 1.6, lat: 29.2 + rnd() * 1.6 };
        if (!inWahoo(q.lon, q.lat)) continue;
        cs.push({ ...q, value: rnd(), kind: 'hotspot', label: 's' + i, axis: rnd() * 360, floor: 120 }); i++;
      }
      const rr = planRoute({ ...base, candidates: cs, maxStops: 6, maxNm, minSepNm: Math.max(1, maxNm / 3) });
      tot++; if (rr.stops >= 2) ok++;
      if (rr.totalNm > maxNm + 0.01) overB++;
      if (rr.points.some((q) => !ptOk(q)) || segBad(rr.points, isDeepLeg)) offB++;
    }
  }
  check(`short lines (5 and 10 nm, wide view): ${ok}/${tot} have 2+ stops, ${overB} over length, ${offB} outside the band`, ok >= tot * 0.9 && !overB && !offB);
}
process.exit(fails ? 1 : 0);
