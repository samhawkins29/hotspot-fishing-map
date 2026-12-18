// Route planner (no DOM, so it can be tested in Node).
//
// planRoute(opts) -> { points, legs, totalNm, stops, endName }
//   opts.start      { lon, lat, name }
//   opts.end        'nearest' (closest inlet to the last stop) | 'start' | { lon, lat, name }
//   opts.inlets     [{ lon, lat, name }]  candidates for end = 'nearest'
//   opts.candidates [{ lon, lat, value 0..1, kind: 'hotspot'|'break', label, axis? (deg) }]
//   opts.maxStops   number of fishing stops
//   opts.maxNm      run length budget in nm (Infinity = no limit)
//   opts.minSepNm   minimum spacing between stops
//   opts.isWater(lon, lat) -> bool
//   opts.sTurns     { lengthNm, swingNm, zigs } or null
//   opts.axisAt(lon, lat) -> deg | null   direction of the temperature edge (for S-turns)
//
// Distances avoid land: a leg that would cross land is routed around it on a
// coarse water grid (0.04°), then straightened where the water allows.

const R_NM = 3440.065;
const RAD = Math.PI / 180;

export function distNm(a, b) {
  const dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) ** 2;
  return 2 * R_NM * Math.asin(Math.min(1, Math.sqrt(h)));
}
export function bearing(a, b) {
  const y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
  const x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) - Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lon - a.lon) * RAD);
  return (Math.atan2(y, x) / RAD + 360) % 360;
}
export function offset(p, brg, nm) {
  const d = nm / 60;
  return { lon: p.lon + d * Math.sin(brg * RAD) / Math.cos(p.lat * RAD), lat: p.lat + d * Math.cos(brg * RAD) };
}

/** True if the straight line a-b passes over land (ends are given some slack for inlets). */
export function crossesLand(a, b, isWater, endSlackNm = 0.8) {
  const d = distNm(a, b);
  const n = Math.max(2, Math.ceil(d / 0.25));
  for (let i = 1; i < n; i++) {
    const t = i / n;
    if (d * t < endSlackNm || d * (1 - t) < endSlackNm) continue;
    if (!isWater(a.lon + (b.lon - a.lon) * t, a.lat + (b.lat - a.lat) * t)) return true;
  }
  return false;
}

// ---------------------------------------------------------------------------
// Coarse water grid + Dijkstra for legs that would cross land
// ---------------------------------------------------------------------------
const WG = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, step: 0.04 };
WG.w = Math.round((WG.east - WG.west) / WG.step) + 1;
WG.h = Math.round((WG.north - WG.south) / WG.step) + 1;

export function makeWaterGraph(isWater) {
  const n = WG.w * WG.h;
  const water = new Uint8Array(n);
  for (let y = 0; y < WG.h; y++) {
    const lat = WG.north - y * WG.step;
    for (let x = 0; x < WG.w; x++) water[y * WG.w + x] = isWater(WG.west + x * WG.step, lat) ? 1 : 0;
  }
  const cache = new Map();
  // an edge between two water cells is usable only if the water between them is too (shoals, reef lines)
  const edges = new Uint8Array(n * 8); // 0 unknown, 1 ok, 2 blocked
  function edgeOk(i, j, x, y, dx, dy) {
    const dir = (dy + 1) * 3 + (dx + 1); // 0..8, 4 unused
    const k = i * 8 + (dir > 4 ? dir - 1 : dir);
    if (!edges[k]) {
      const lon = WG.west + x * WG.step, lat = WG.north - y * WG.step;
      let ok = true;
      for (const t of [0.25, 0.5, 0.75]) if (!isWater(lon + dx * WG.step * t, lat - dy * WG.step * t)) { ok = false; break; }
      edges[k] = ok ? 1 : 2;
    }
    return edges[k] === 1;
  }
  const toCell = (p) => [Math.round((p.lon - WG.west) / WG.step), Math.round((WG.north - p.lat) / WG.step)];
  const center = (i) => ({ lon: WG.west + (i % WG.w) * WG.step, lat: WG.north - Math.floor(i / WG.w) * WG.step });
  function snap(p) {
    const [cx, cy] = toCell(p);
    for (let r = 0; r < 25; r++) {
      let best = -1, bd = Infinity;
      for (let y = cy - r; y <= cy + r; y++) {
        for (let x = cx - r; x <= cx + r; x++) {
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 0 || y < 0 || x >= WG.w || y >= WG.h) continue;
          const i = y * WG.w + x;
          if (!water[i]) continue;
          const d = distNm(p, center(i));
          if (d < bd) { bd = d; best = i; }
        }
      }
      if (best >= 0) return best;
    }
    return -1;
  }
  function dijkstra(src) {
    if (cache.has(src)) return cache.get(src);
    const dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1);
    const heap = new MinHeap();
    dist[src] = 0; heap.push(0, src);
    const kx = WG.step * 60, ky = WG.step * 60;
    while (heap.size) {
      const [d, i] = heap.pop();
      if (d > dist[i]) continue;
      const x = i % WG.w, y = (i / WG.w) | 0;
      const cl = Math.cos((WG.north - y * WG.step) * RAD);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const nx = x + dx, ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= WG.w || ny >= WG.h) continue;
          const j = ny * WG.w + nx;
          if (!water[j] || !edgeOk(i, j, x, y, dx, dy)) continue;
          const nd = d + Math.hypot(dx * kx * cl, dy * ky);
          if (nd < dist[j]) { dist[j] = nd; prev[j] = i; heap.push(nd, j); }
        }
      }
    }
    const res = { dist, prev };
    cache.set(src, res);
    return res;
  }
  /** Water path a -> b as [{lon,lat}...] including a and b, straightened. null if unreachable. */
  function path(a, b) {
    const sa = snap(a), sb = snap(b);
    if (sa < 0 || sb < 0) return null;
    const { prev, dist } = dijkstra(sa);
    if (!Number.isFinite(dist[sb])) return null;
    const cells = [];
    for (let i = sb; i >= 0; i = prev[i]) { cells.push(center(i)); if (i === sa) break; }
    cells.reverse();
    const raw = [a, ...cells, b];
    // string-pull: keep the farthest point visible over water from each anchor
    const out = [raw[0]];
    let k = 0;
    while (k < raw.length - 1) {
      let j = raw.length - 1;
      while (j > k + 1 && crossesLand(raw[k], raw[j], isWater, k === 0 || j === raw.length - 1 ? 0.8 : 0)) j--;
      out.push(raw[j]);
      k = j;
    }
    return out;
  }
  return { path };
}

class MinHeap {
  constructor() { this.k = []; this.v = []; }
  get size() { return this.k.length; }
  push(key, val) {
    const k = this.k, v = this.v;
    let i = k.length; k.push(key); v.push(val);
    while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; }
    k[i] = key; v[i] = val;
  }
  pop() {
    const k = this.k, v = this.v;
    const top = [k[0], v[0]];
    const lk = k.pop(), lv = v.pop();
    if (k.length) {
      let i = 0; const n = k.length;
      for (;;) {
        let c = 2 * i + 1; if (c >= n) break;
        if (c + 1 < n && k[c + 1] < k[c]) c++;
        if (k[c] >= lk) break;
        k[i] = k[c]; v[i] = v[c]; i = c;
      }
      k[i] = lk; v[i] = lv;
    }
    return top;
  }
}

// ---------------------------------------------------------------------------
/** Best candidates, at least minSepNm apart. */
export function selectCandidates(cands, minSepNm, max) {
  const sorted = [...cands].sort((a, b) => b.value - a.value);
  const out = [];
  for (const c of sorted) {
    if (out.length >= max) break;
    if (out.every((o) => distNm(o, c) >= minSepNm)) out.push(c);
  }
  return out;
}

/** S-turn waypoints across an edge: zig-zag centered on p, running along axisDeg. */
export function sTurns(p, axisDeg, { lengthNm = 3, swingNm = 0.4, zigs = 6 } = {}, fromPt = null, isWater = () => true) {
  let ax = axisDeg;
  // start at the end nearest the boat's approach
  if (fromPt) {
    const a = offset(p, ax, -lengthNm / 2), b = offset(p, ax, lengthNm / 2);
    if (distNm(fromPt, b) < distNm(fromPt, a)) ax = (ax + 180) % 360;
  }
  const pts = [];
  for (let k = 0; k <= zigs; k++) {
    const along = -lengthNm / 2 + (k * lengthNm) / zigs;
    const side = k % 2 === 0 ? -swingNm : swingNm;
    const q = offset(offset(p, ax, along), ax + 90, side);
    if (isWater(q.lon, q.lat)) pts.push(q);
  }
  return { pts, axis: ax };
}

export function planRoute(o) {
  const isWater = o.isWater || (() => true);
  const graph = o.graph || makeWaterGraph(isWater);
  const sCfg = o.sTurns || null;
  const sLen = sCfg ? sCfg.zigs * Math.hypot(sCfg.lengthNm / sCfg.zigs, 2 * sCfg.swingNm) : 0;
  const maxNm = o.maxNm ?? Infinity;

  const memo = new Map();
  const key = (a, b) => `${a.lon.toFixed(4)},${a.lat.toFixed(4)}|${b.lon.toFixed(4)},${b.lat.toFixed(4)}`;
  function leg(a, b) {
    const k = key(a, b);
    if (memo.has(k)) return memo.get(k);
    let r;
    if (!crossesLand(a, b, isWater)) r = { nm: distNm(a, b), path: [a, b] };
    else {
      const p = graph.path(a, b);
      r = p ? { nm: p.slice(1).reduce((s, q, i) => s + distNm(p[i], q), 0), path: p } : { nm: Infinity, path: null };
    }
    memo.set(k, r);
    memo.set(key(b, a), { nm: r.nm, path: r.path && [...r.path].reverse() });
    return r;
  }
  const d = (a, b) => leg(a, b).nm;

  const pool = selectCandidates(o.candidates.filter((c) => isWater(c.lon, c.lat)), o.minSepNm || 1, Math.max(o.maxStops * 2, 12));
  const start = o.start;
  const fixedEnd = o.end === 'start' ? start : (o.end && typeof o.end === 'object' ? o.end : null);
  const inlets = o.inlets || [];
  const nearestInlet = (p) => {
    let best = null, bd = Infinity;
    const near = [...inlets].sort((a, b) => distNm(p, a) - distNm(p, b)).slice(0, 4);
    for (const q of near) { const x = d(p, q); if (x < bd) { bd = x; best = q; } }
    return best ? { inlet: best, nm: bd } : { inlet: start, nm: d(p, start) };
  };

  // greedy insertion by value per added mile, inside the budget
  const route = fixedEnd ? [start, fixedEnd] : [start];
  const used = new Set();
  const total = () => route.slice(1).reduce((s, q, i) => s + d(route[i], q), 0);
  let cur = 0;
  while (route.length - (fixedEnd ? 2 : 1) < o.maxStops) {
    let best = null;
    for (let ci = 0; ci < pool.length; ci++) {
      if (used.has(ci)) continue;
      const c = pool[ci];
      const lastPos = fixedEnd ? route.length - 1 : route.length;
      for (let k = 1; k <= lastPos; k++) {
        const prev = route[k - 1], next = route[k];
        const add = next ? d(prev, c) + d(c, next) - d(prev, next) : d(prev, c);
        if (!Number.isFinite(add)) continue;
        // budget includes S-turns and (for open routes) the run home from the last stop
        let home = 0;
        if (!fixedEnd) home = next ? nearestInlet(route[route.length - 1]).nm : nearestInlet(c).nm;
        if (cur + add + sLen * (used.size + 1) + home > maxNm) continue;
        const score = (c.value * c.value) / (add + 2);
        if (!best || score > best.score) best = { score, ci, k, add };
      }
    }
    if (!best) break;
    route.splice(best.k, 0, pool[best.ci]);
    used.add(best.ci);
    cur += best.add;
  }
  // 2-opt over the stops (endpoints fixed)
  const lo = 1, hi = fixedEnd ? route.length - 2 : route.length - 1;
  for (let pass = 0, improved = true; improved && pass < 20; pass++) {
    improved = false;
    for (let i = lo; i < hi; i++) {
      for (let j = i + 1; j <= hi; j++) {
        const a = route[i - 1], b = route[i], c = route[j], e = route[j + 1];
        const before = d(a, b) + (e ? d(c, e) : 0);
        const after = d(a, c) + (e ? d(b, e) : 0);
        if (after + 1e-6 < before) { route.splice(i, j - i + 1, ...route.slice(i, j + 1).reverse()); improved = true; }
      }
    }
  }
  let endName;
  if (!fixedEnd) {
    const last = route[route.length - 1];
    const ni = nearestInlet(last);
    route.push(ni.inlet);
    endName = ni.inlet.name;
  } else endName = fixedEnd.name;
  cur = total();

  // expand into waypoints: stops become S-turn runs when asked
  const points = [];
  const legs = [];
  const stops = route.slice(1, -1);
  let prevPt = start;
  points.push({ ...start, kind: 'start', name: 'START', desc: start.name });
  const pushPath = (path, toName) => {
    for (let i = 1; i < path.length - 1; i++) points.push({ ...path[i], kind: 'turn', name: `TURN`, desc: `Turn to stay in deep water toward ${toName}` });
  };
  stops.forEach((s, idx) => {
    const n = idx + 1;
    const tag = (s.kind === 'break' ? 'BRK' : 'HS') + n;
    const lg = leg(prevPt, s);
    let entry = s, exit = s, sPts = null;
    if (sCfg) {
      const ax = s.axis ?? (o.axisAt ? o.axisAt(s.lon, s.lat) : null) ?? bearing(prevPt, s);
      const st = sTurns(s, ax, sCfg, prevPt, isWater);
      if (st.pts.length >= 3) { sPts = st.pts; entry = sPts[0]; exit = sPts[sPts.length - 1]; }
    }
    const lgIn = sPts ? leg(prevPt, entry) : lg;
    legs.push({ from: points[points.length - 1].desc || points[points.length - 1].name, to: s.label, toTag: tag, nm: lgIn.nm, brg: bearing(prevPt, lgIn.path ? lgIn.path[1] : entry), path: lgIn.path, kind: 'run' });
    if (lgIn.path) pushPath(lgIn.path, tag);
    if (sPts) {
      sPts.forEach((q, i) => points.push({ ...q, kind: 's', stop: n, name: `${tag}${String.fromCharCode(65 + i)}`, desc: i === 0 ? `${s.label}: start S-turns` : `S-turn ${i}` }));
      const sNm = sPts.slice(1).reduce((t, q, i) => t + distNm(sPts[i], q), 0);
      legs.push({ from: tag, to: tag, toTag: tag, nm: sNm, brg: bearing(sPts[0], sPts[sPts.length - 1]), path: sPts, kind: 'sturns', label: s.label });
    } else {
      points.push({ lon: s.lon, lat: s.lat, kind: s.kind, stop: n, name: tag, desc: s.label, value: s.value });
    }
    prevPt = exit;
  });
  const end = route[route.length - 1];
  const lgEnd = leg(prevPt, end);
  legs.push({ from: points[points.length - 1].name, to: end.name, toTag: 'END', nm: lgEnd.nm, brg: bearing(prevPt, lgEnd.path ? lgEnd.path[1] : end), path: lgEnd.path, kind: 'home' });
  if (lgEnd.path) pushPath(lgEnd.path, 'END');
  points.push({ lon: end.lon, lat: end.lat, kind: 'end', name: 'END', desc: end.name });
  // number the turn points
  let t = 0;
  for (const p of points) if (p.kind === 'turn') p.name = `TURN${++t}`;
  const totalNm = legs.reduce((s, l) => s + (Number.isFinite(l.nm) ? l.nm : 0), 0);
  return { points, legs, totalNm, stops: stops.length, endName, startName: start.name, unreachable: legs.some((l) => !Number.isFinite(l.nm)) };
}
