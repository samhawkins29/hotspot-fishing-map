// The drive to the ramp and home, worked out on the device (docs/ROAD-STOPS.md). No DOM here, so dev/drive-check.mjs can test it in Node.
// data/drive-net.json + .bin: Florida's roads between towns and ramps, made small by tools/road_stops. data/road-stops.json: the stops.
//
// Minutes are at the posted limit, 65 mph at most: no traffic, no stops. A stop's extra time is the way to it and back to the road,
// so a stop you pass costs little and one across town costs a lot.
const FUEL = ['truck', 'big'];
export const NEAR_MI = 15;          // washing close to the ramp (Samuel: 10 to 15 miles)
const LAST_FUEL_MIN = 45;           // closer to the ramp than this counts as near it
const EXTRA = { truck: 8, big: 5, ice: 15, wash: 10 }; // minutes off the way we still call "on the way"

/** The road file -> arrays and, for each point, the roads that leave it (out) and reach it (back). */
export function readNet(head, buf) {
  const P = head.points, N = head.pieces;
  let at = 0;
  const take = (T, n) => { const a = new T(buf, at, n); at += a.byteLength; return a; };
  const net = { head, points: P, pos: take(Int32Array, P * 2), from: take(Uint32Array, N), to: take(Uint32Array, N), mi: take(Uint16Array, N), min: take(Uint16Array, N), name: take(Uint16Array, N), both: take(Uint16Array, N), bend: take(Uint32Array, N), bends: take(Int16Array, head.bends * 2) };
  const list = (key, other) => {
    const start = new Uint32Array(P + 1);
    for (let i = 0; i < N; i++) { start[net[key][i] + 1]++; if (net.both[i]) start[net[other][i] + 1]++; }
    for (let i = 0; i < P; i++) start[i + 1] += start[i];
    const next = start.slice(), piece = new Uint32Array(start[P]);
    for (let i = 0; i < N; i++) { piece[next[net[key][i]]++] = i; if (net.both[i]) piece[next[net[other][i]]++] = i; }
    return { start, piece };
  };
  net.out = list('from', 'to');
  net.back = list('to', 'from');
  return net;
}

/** Quickest way from a point to everywhere (or, back = true, from everywhere to it): minutes, miles and the piece taken. */
export function tree(net, root, back = false) {
  const { start, piece } = back ? net.back : net.out;
  const min = new Float64Array(net.points).fill(Infinity), mi = new Float64Array(net.points).fill(Infinity), via = new Int32Array(net.points).fill(-1);
  const heap = [[0, root]];
  min[root] = mi[root] = 0;
  while (heap.length) {
    const [d, u] = heap[0], last = heap.pop();
    if (heap.length) { // sift the last one down from the top
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[c][0] >= last[0]) break; heap[i] = heap[c]; i = c; }
      heap[i] = last;
    }
    if (d > min[u]) continue;
    for (let k = start[u]; k < start[u + 1]; k++) {
      const e = piece[k], v = net.from[e] === u ? net.to[e] : net.from[e], t = d + net.min[e] / 100;
      if (t < min[v] - 1e-9) {
        min[v] = t; mi[v] = mi[u] + net.mi[e] / 100; via[v] = e;
        const x = [t, v];
        let i = heap.length;
        heap.push(x);
        while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= t) break; heap[i] = heap[p]; i = p; }
        heap[i] = x;
      }
    }
  }
  return { root, back, min, mi, via };
}

/** The roads driven from one end to the other, in order: ['I-10', 'US-331', ...], short pieces left out. */
export function roadsOf(net, t, node) {
  const legs = [];
  for (let v = node; t.via[v] >= 0;) {
    const e = t.via[v], n = net.head.names[net.name[e]];
    if (legs.at(-1)?.n === n) legs.at(-1).mi += net.mi[e] / 100; else legs.push({ n, mi: net.mi[e] / 100 });
    v = net.from[e] === v ? net.to[e] : net.from[e];
  }
  if (!t.back) legs.reverse();
  const all = legs.reduce((a, l) => a + l.mi, 0), out = [];
  for (const l of legs) if (l.n && l.mi > Math.max(1.5, all * 0.04) && !out.includes(l.n)) out.push(l.n);
  return out;
}

const RAD = Math.PI / 180;
export const milesApart = (a, b) => 69.05 * Math.hypot(a.lat - b.lat, (a.lon - b.lon) * Math.cos(a.lat * RAD));
/** The road point nearest a place, and rough miles and minutes to it. */
export function nearestPoint(net, p) {
  let best = -1, d = Infinity;
  const c = Math.cos(p.lat * RAD);
  for (let i = 0; i < net.points; i++) {
    const x = Math.hypot((net.pos[2 * i] / 1e5 - p.lon) * c, net.pos[2 * i + 1] / 1e5 - p.lat);
    if (x < d) { d = x; best = i; }
  }
  const mi = d * 69.05 * 1.3;
  return { node: best, mi, min: mi * 2 };
}

/** data/road-stops.json rows -> objects. key names a stop for a saved trip. */
export function readStops(d) {
  return d.stops.map(([k, c, name, lat, lon, addr, city, tel, own, way]) => ({ kind: d.kinds[k], chain: d.chains[c], name, lat, lon, addr, city, tel, own: !!own, way, key: `${d.kinds[k]}|${lat}|${lon}` }));
}
/** The quickest way to call at a stop between two trees: from the start to it, from it to the end. */
function call(s, F, B) {
  let best = null;
  for (let i = 0; i < s.way.length; i += 6) {
    const [a, ami, amin, b, bmi, bmin] = s.way.slice(i, i + 6);
    const inMin = F ? F.min[a] + amin : 0, outMin = B ? bmin + B.min[b] : 0;
    if (!best || inMin + outMin < best.inMin + best.outMin) best = { inMin, outMin, inMi: F ? F.mi[a] + ami : 0, outMi: B ? bmi + B.mi[b] : 0 };
  }
  return best;
}

/**
 * One drive. from = { node, mi, min } or null (no home given: only what is near the ramp), end = [node, miles to it] of the ramp.
 * -> { way: {mi, min, roads} | null, home: same | null, fromEnd(point), stops: [{ s, extra, mile, toEndMin, toEndMi, fromEndMin, fromEndMi, homeExtra, homeMile }] }
 *   extra: minutes the stop adds on the way there. mile: miles from home. toEnd: from the stop to the ramp. homeExtra, homeMile: the same going home.
 */
export function planDrive(net, stops, from, end) {
  const root = end[0], last = { mi: end[1], min: end[1] * 2.4 };
  const toRamp = tree(net, root, true), offRamp = tree(net, root), out = from && tree(net, from.node), home = from && tree(net, from.node, true);
  const sum = (t, node, roads) => (t && Number.isFinite(t.min[node]) ? { mi: t.mi[node] + from.mi + last.mi, min: t.min[node] + from.min + last.min, roads } : null);
  const way = from && sum(out, root, roadsOf(net, out, root)), back = from && sum(home, root, roadsOf(net, home, root));
  const rows = stops.map((s) => {
    const to = call(s, null, toRamp), off = call(s, offRamp, null), x = way && call(s, out, toRamp), y = back && call(s, offRamp, home);
    return { s, toEndMin: to.outMin + last.min, toEndMi: to.outMi + last.mi, fromEndMin: off.inMin + last.min, fromEndMi: off.inMi + last.mi,
      extra: x ? Math.max(0, x.inMin + x.outMin - out.min[root]) : null, mile: x ? x.inMi + from.mi : null,
      homeExtra: y ? Math.max(0, y.inMin + y.outMin - home.min[root]) : null, homeMile: y ? y.inMi + last.mi : null };
  }).filter((r) => Number.isFinite(r.toEndMin));
  return { way, home: back, stops: rows, fromEnd: (node) => ({ min: offRamp.min[node] + last.min, mi: offRamp.mi[node] + last.mi }) };
}

const by = (f) => (a, b) => f(a) - f(b);
const isOn = (r, k) => r.extra == null || r.extra <= k; // no home given: nothing is off the way
/**
 * What to say first: the last truck stop, travel center or Buc-ee's before the ramp, else the last big chain station; the last places to buy
 * ice; every truck stop on the way in driving order.
 */
export function picks(d) {
  const of = (...k) => d.stops.filter((r) => k.includes(r.s.kind));
  // a minute closer to the ramp is worth a minute off the road: the sum is the time from leaving your road to reaching the ramp
  const cost = (r) => r.toEndMin + (r.extra ?? 0);
  const truck = of('truck').filter((r) => isOn(r, EXTRA.truck)).sort(by(cost)), big = of('big').filter((r) => isOn(r, EXTRA.big)).sort(by(cost));
  const last = truck[0] && (d.way || truck[0].toEndMin <= LAST_FUEL_MIN) ? truck[0] : null; // driving in: the last one, however far back
  const closer = big[0] && big[0].toEndMin <= LAST_FUEL_MIN && (!last || big[0].toEndMin < last.toEndMin - 5) ? big[0] : null;
  // ice has to be near the ramp: on your way when there is some, else the nearest to the ramp, else (nothing within 45 minutes) the last on the way
  const all = of('ice', 'icestore').sort(by(cost)), close = all.filter((r) => r.toEndMin <= LAST_FUEL_MIN), near = close.filter((r) => isOn(r, EXTRA.ice));
  const ice = near.length ? near : close.length ? close : all.filter((r) => isOn(r, EXTRA.ice)).slice(0, 1);
  const onWay = d.way ? of('truck').filter((r) => r.extra <= EXTRA.truck).sort(by((r) => r.mile)) : [];
  // one ice machine among the three when there is one close: stores can be shut before dawn, and we don't have their hours
  const top = ice.slice(0, 3), machine = ice.find((r) => r.s.kind === 'ice' && r.toEndMin <= LAST_FUEL_MIN);
  if (machine && !top.includes(machine)) top.splice(2, 1, machine);
  return { fuel: last, closer, ice: top, onWay };
}
/** Truck, RV and self-serve washes: ones near the ramp first, then ones on the way home. */
export function washes(d) {
  const all = d.stops.filter((r) => r.s.kind === 'wash');
  const near = all.filter((r) => r.fromEndMi <= NEAR_MI).sort(by((r) => r.fromEndMin + (r.homeExtra ?? 0)));
  const way = d.home ? all.filter((r) => !near.includes(r) && r.homeExtra <= EXTRA.wash).sort(by((r) => r.homeMile)) : [];
  return { near, way };
}

/** Search inside the plan. kinds: which kinds; words: what was typed; where: 'ramp' (nearest first) or 'way' (little out of your way, in driving order). */
export function findStops(d, { kinds = null, words = '', where = 'ramp' } = {}) {
  const w = words.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = (s) => { const t = `${s.name} ${s.chain} ${s.city} ${s.addr}`.toLowerCase(); return w.every((x) => t.includes(x)); };
  const rows = d.stops.filter((r) => (!kinds || kinds.includes(r.s.kind)) && hit(r.s));
  if (where === 'way' && d.way) return rows.filter((r) => r.extra <= 10).sort(by((r) => r.mile));
  return rows.filter((r) => w.length || r.toEndMin <= 60).sort(by((r) => r.toEndMin));
}
export const isFuel = (s) => FUEL.includes(s.kind);
