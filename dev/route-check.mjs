// Node check for the route planner: node dev/route-check.mjs
// Uses the wahoo rules from js/route.js: waypoints (stops, S-turns, detour turns) in 120-300 ft, and the
// runs between them never shallower than 110 ft. Depth is the app's own bilinear depthAt (js/depth.js);
// until 2026-12-21 this check read the nearest grid cell, which is not what the app draws with.
// The whole app path (js/route.js on a stub map) is checked by dev/route-app-check.mjs.
import { readFileSync } from 'node:fs';
import { planRoute, makeWaterGraph, distNm } from '../js/route-plan.js';
import { INLETS } from '../js/inlets.js';
const ROOT = new URL('../', import.meta.url);
globalThis.fetch = async (url) => { const b = readFileSync(new URL(String(url), ROOT)); return { ok: true, json: async () => JSON.parse(b), arrayBuffer: async () => b.buffer.slice(b.byteOffset, b.byteOffset + b.length) }; };
const { loadDepthGrid, depthAt: appDepth } = await import('../js/depth.js');
await loadDepthGrid(new URL('data/', ROOT).href);
const depthAt = (lon, lat) => appDepth(lon, lat) ?? 0;
const deeper = (ft) => (lon, lat) => depthAt(lon, lat) >= ft;
const band = (lo, hi) => (lon, lat) => { const d = depthAt(lon, lat); return d >= lo && d <= hi; };
const isWater = deeper(12), isDeep = deeper(120), isDeepLeg = deeper(110), inWahoo = band(120, 300);
// The app drops stops in the Bahamas boxes (data/hotspot-rules.json); the random scenes off Jupiter and
// Palm Beach reach past -79.3, so they drop them too (a leg across the Gulf Stream to the Bahamas bank
// needs a TURN point in 2,000 ft water, which is not a wahoo line).
const EXCL = (JSON.parse(readFileSync(new URL('data/hotspot-rules.json', ROOT))).region_assignment?.exclude_boxes || []).map((b) => b.bbox);
const notBahamas = (c) => !EXCL.some(([w, s, e, n]) => c.lon >= w && c.lon <= e && c.lat >= s && c.lat <= n);
const graph = makeWaterGraph(isWater), graphDeep = makeWaterGraph(isDeep, 0, isDeepLeg, { prefer: inWahoo, near: band(120, 400) });
const mayport = INLETS.find((i) => i.id === 'mayport');
let fails = 0;
const check = (name, ok) => { console.log(ok ? 'PASS' : 'FAIL', name); if (!ok) fails++; };
const segBad = (pts, pred) => {
  let bad = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], n = Math.ceil(distNm(a, b) / 0.01);
    for (let k = 0; k <= n; k++) if (!pred(a.lon + (b.lon - a.lon) * k / n, a.lat + (b.lat - a.lat) * k / n)) bad++;
  }
  return bad;
};
// TURN points sit in the band too (2026-12-21: they used to be any 120 ft+ cell, up to 1,496 ft)
const ptOk = (p, inBand = inWahoo) => inBand(p.lon, p.lat);

let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const c1 = [];
for (let i = 0; i < 80; i++) c1.push({ lon: -81.3 + rnd() * 1.2, lat: 30.0 + rnd() * 0.8, value: rnd(), kind: i % 2 ? 'hotspot' : 'break', label: 'spot ' + i, axis: 20, floor: 120 });
const base = { origin: mayport, candidates: c1, maxStops: 5, minSepNm: 3, isWater, graph, isDeep, isDeepLeg, graphDeep, lineFloorFt: 120, deepFor: () => inWahoo };

let r = planRoute(base);
console.log(r.stops, 'stops, line', r.totalNm.toFixed(1), 'nm, run out', r.runIn.nm.toFixed(1), 'nm');
check('stops found', r.stops >= 3 && !r.unreachable);
check('line does not include the inlet', r.points.every((p) => distNm(p, mayport) > 1));
check('run out starts at Mayport', r.runIn.path[0].lon === mayport.lon && r.runIn.path.at(-1).lon === r.points[0].lon);
check(`every waypoint in 120-300 ft, TURN points too (${r.points.filter((p) => !ptOk(p)).length} off)`, r.points.every((p) => ptOk(p)));
check(`runs never under 110 ft (${segBad(r.points, isDeepLeg)} samples)`, segBad(r.points, isDeepLeg) === 0);
check('line starts at the end nearest the inlet', distNm(mayport, r.points[0]) <= distNm(mayport, r.points.at(-1)));
{
  const stopsOf = (q) => q.points.filter((p) => p.kind !== 'turn').map((p) => `${p.lon.toFixed(4)},${p.lat.toFixed(4)}`), f = planRoute({ ...base, farFirst: true });
  check('farthest first: the same stops the other way around, numbered 1 up from the far end', stopsOf(f).reverse().join() === stopsOf(r).join() && f.points.filter((p) => p.stop).every((p, k) => p.stop === k + 1));
  check('and the run out goes to the far end', f.runIn.path.at(-1).lon === f.points[0].lon && f.runIn.nm > r.runIn.nm && Math.abs(f.totalNm - r.totalNm) < 0.05);
  const out = { ...base, farFirst: true, home: mayport, origin: { lon: f.points[0].lon, lat: f.points[0].lat, name: 'My position' } };
  check('from the boat at the far end, home at the inlet: the far end is still first', stopsOf(planRoute(out))[0] === stopsOf(f)[0]);
}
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
      const rr = planRoute({ ...base, origin: o, candidates: cs.filter(notBahamas), maxStops: 6, maxNm, sTurns: { lengthNm: 11, swingNm: 0.5, zigs: 4 } });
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
const graphs = new Map([[120, graphDeep], [30, makeWaterGraph(deeper(30), 0, legKing, { prefer: band(30, 150) })]]);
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
// S-turn settings as js/route.js makes them: at least 2 zigs, so a pattern is never silently dropped
{
  const S = { tight: [0.25, 15], std: [0.5, 20], wide: [1, 25] };
  const cfg = (sep, [sw, deg]) => { const tan = Math.tan(deg * Math.PI / 180), room = sep * 0.8; let z = 2 * sw / tan, w = sw; const n = Math.min(4, Math.max(2, Math.round(room / z))); if (n * z > room) { z = room / n; w = z * tan / 2; } return w < 0.1 ? null : { lengthNm: n * z, swingNm: w, zigs: n }; };
  let drawn = 0, tot = 0;
  for (const sep of [3, 4.6, 6.7]) {
    for (const sz of Object.values(S)) {
      const c = cfg(sep, sz);
      if (!c) continue;
      seed = 300 + Math.round(sep * 10);
      const cs = [];
      for (let i = 0, t = 0; i < 80 && t < 20000; t++) { const q = { lon: -81.0 + rnd() * 1.0, lat: 29.6 + rnd() * 1.0 }; if (inWahoo(q.lon, q.lat)) { cs.push({ ...q, value: rnd(), kind: 'hotspot', label: 's' + i, floor: 120 }); i++; } }
      const rr = planRoute({ ...base, candidates: cs, maxStops: 4, minSepNm: sep, maxNm: 30, sTurns: c });
      tot++; if (rr.points.some((p) => p.kind === 's') || rr.sNone) drawn++;
    }
  }
  check(`S-turns are drawn (or reported as not fitting) at close stop spacing: ${drawn}/${tot}`, drawn === tot);
}

// long lines with detours (wide view, no length limit): TURN points stay in 120-300 ft, runs 110 ft+,
// stops in one direction, at least one hot spot stop
{
  let turns = 0, turnOff = 0, legBad = 0, back = 0, noHs = 0, n = 0;
  for (const [lon, lat] of [[-80.2, 27.0], [-80.0, 26.0], [-81.0, 24.5], [-80.8, 29.5]]) {
    for (let k = 0; k < 6; k++) {
      seed = 8000 + k * 7 + Math.round(lat * 10);
      const cs = [];
      for (let i = 0, t = 0; i < 120 && t < 40000; t++) { const q = { lon: lon - 1 + rnd() * 2, lat: lat - 1 + rnd() * 2 }; if (inWahoo(q.lon, q.lat)) { cs.push({ ...q, value: rnd(), kind: i % 3 ? 'break' : 'hotspot', label: 's' + i, floor: 120 }); i++; } }
      const o = INLETS.reduce((m, q) => (distNm(q, { lon, lat }) < distNm(m, { lon, lat }) ? q : m));
      const rr = planRoute({ ...base, origin: o, candidates: cs.filter(notBahamas), maxStops: 8, minSepNm: 4, maxNm: 100, requireKind: 'hotspot' });
      if (!rr.stops) continue;
      n++;
      const tp = rr.points.filter((p) => p.kind === 'turn');
      turns += tp.length; turnOff += tp.filter((p) => !inWahoo(p.lon, p.lat)).length;
      legBad += segBad(rr.points, isDeepLeg);
      if (!rr.points.some((p) => p.kind === 'hotspot')) noHs++;
      const st = rr.points.filter((p) => p.kind !== 'turn'), a = st[0], z = st.at(-1);
      const along = (p) => { const ax = Math.atan2((z.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), z.lat - a.lat); const v = [(p.lon - a.lon) * Math.cos(a.lat * Math.PI / 180), p.lat - a.lat]; return v[0] * Math.sin(ax) + v[1] * Math.cos(ax); };
      if (st.some((p, i) => i && along(p) < along(st[i - 1]) - 0.5 / 60)) back++;
    }
  }
  check(`${n} long lines: ${turns} TURN points, ${turnOff} outside 120-300 ft; ${legBad} run samples under 110 ft; ${back} double back; ${noHs} with no hot spot`, !turnOff && !legBad && !back && !noHs && n > 10);
}
process.exit(fails ? 1 : 0);
