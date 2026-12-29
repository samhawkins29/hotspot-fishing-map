// Route planner (no DOM, so it can be tested in Node).
//
// planRoute(opts) -> { points, legs, runIn, totalNm, stops, startName }
//   The result is the trolling line only (first stop to last stop); runIn is the
//   separate run out from the inlet to the first stop, which is not part of points.
//   opts.origin     { lon, lat, name }  inlet or boat position the line should start near
//   opts.portFree   true = no home port: pick the best line on screen wherever it is, with no run out
//                   (origin is then only used to start the line from its nearer end)
//   opts.home       { lon, lat }  the inlet "far" and "near" are measured from (default: origin). Not the boat: out on the water the
//                   far end would swap sides while you troll back
//   opts.farFirst   true = the first stop is the end of the line farthest from home, and you troll back toward it; else the nearest end
//   opts.candidates [{ lon, lat, value 0..1, kind: 'hotspot'|'break', label, axis? (deg) }]
//   opts.maxStops   number of fishing stops
//   opts.maxNm      trolling-line length budget in nm (Infinity = no limit)
//   opts.minSepNm   minimum spacing between stops
//   opts.isWater(lon, lat) -> bool   navigable water (for the run out)
//   opts.isDeep(lon, lat)  -> bool   deep enough for the target fish (stops, S-turns, legs)
//   opts.lineFloorFt, opts.deepFloor(ft) -> { pred, graph }   per-leg floors when stops carry .floor
//   opts.isDeepLeg, opts.legFor(c)   optional looser tests for the runs between points
//   opts.deepFor(c) -> predicate   optional stricter depth test for one stop (its fish's floor)
//   opts.sTurns     { lengthNm, swingNm, zigs (2+) } or null
//   opts.contourAt(c) -> deg | null   direction of the depth contour at a stop (S-turns for band-limited stops)
//   opts.axisAt(lon, lat) -> deg | null   direction of the temperature edge (for S-turns off the ledge)
//   opts.requireKind 'hotspot' = the line always keeps at least one stop of this kind
//   result extras: sDropped (S-turns dropped to fit the length), sNoRoom (two S-turn patterns don't fit,
//   so the line runs straight), sNone (no stop had room for S-turns),
//   noRunOut (no stop can be reached from the origin over boat water: a dead-end inlet)
//
// Distances avoid land: a leg that would cross land is routed around it on a
// coarse water grid (0.04°), then straightened where the water allows. Every run the detour keeps is
// checked every 0.01 nm; TURN points prefer the fish's waypoint band (opts.prefer on the graph).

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
  // finer steps when no slack is allowed (deep-water legs), so a run can't clip a ~0.5 nm depth cell
  // (0.01 nm since 2026-12-21: at 0.03 nm a 108 ft dip slipped between two samples)
  const n = Math.max(2, Math.ceil(d / (endSlackNm > 0 ? 0.25 : 0.01)));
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

export function makeWaterGraph(isWater, endSlackNm = 0.8, segOk = isWater, opts = {}) {
  // isWater decides which grid cells (possible TURN points) are usable; segOk decides the runs between them.
  // opts.prefer(lon, lat): cells where a TURN point should sit (the fish's waypoint band, wahoo 120-300 ft);
  // opts.near(lon, lat): cells just past it (wahoo up to 400 ft). Runs into near cells cost 3x, into any
  // other usable cell 10x, and a TURN point that still lands outside the band is nudged into it when it can be.
  const prefer = opts.prefer || null, near = opts.near || null;
  const n = WG.w * WG.h;
  const water = new Uint8Array(n); // 0 no, 1 usable, 2 usable and near the band, 3 in the band
  for (let y = 0; y < WG.h; y++) {
    const lat = WG.north - y * WG.step;
    for (let x = 0; x < WG.w; x++) {
      const lon = WG.west + x * WG.step;
      water[y * WG.w + x] = !isWater(lon, lat) ? 0 : !prefer || prefer(lon, lat) ? 3 : near && near(lon, lat) ? 2 : 1;
    }
  }
  const COST = [0, 10, 3, 1];
  const cache = new Map();
  // an edge between two water cells is usable only if the water between them is too (shoals, reef lines).
  // The search checks 10 points per edge; every edge the final path keeps is re-checked every 0.01 nm
  // and blocked if it dips (a 109 ft sample slipped through between the coarse checks).
  const edges = new Uint8Array(n * 8); // 0 unknown, 1 ok, 2 blocked
  const edgeIdx = (i, dx, dy) => { const dir = (dy + 1) * 3 + (dx + 1); return i * 8 + (dir > 4 ? dir - 1 : dir); };
  function edgeOk(i, j, x, y, dx, dy) {
    const k = edgeIdx(i, dx, dy);
    if (!edges[k]) {
      const lon = WG.west + x * WG.step, lat = WG.north - y * WG.step;
      let ok = true;
      for (let q = 1; q < 10; q++) { const t = q / 10; if (!segOk(lon + dx * WG.step * t, lat - dy * WG.step * t)) { ok = false; break; } }
      edges[k] = ok ? 1 : 2;
    }
    return edges[k] === 1;
  }
  function block(i, j) {
    const dx = (j % WG.w) - (i % WG.w), dy = ((j / WG.w) | 0) - ((i / WG.w) | 0);
    edges[edgeIdx(i, dx, dy)] = 2; edges[edgeIdx(j, -dx, -dy)] = 2;
    cache.clear();
  }
  const toCell = (p) => [Math.round((p.lon - WG.west) / WG.step), Math.round((WG.north - p.lat) / WG.step)];
  const center = (i) => ({ lon: WG.west + (i % WG.w) * WG.step, lat: WG.north - Math.floor(i / WG.w) * WG.step });
  /** Grid cells the point can hop onto over good water, nearest first (a few, since the nearest
   *  can sit in a small pocket that doesn't connect to the rest of the deep water). */
  function snapAll(p, want = 6) {
    const [cx, cy] = toCell(p);
    const found = [];
    let firstRing = -1;
    for (let r = 0; r < 25; r++) {
      if (firstRing >= 0 && (found.length >= want || r > firstRing + 3)) break;
      for (let y = cy - r; y <= cy + r; y++) {
        for (let x = cx - r; x <= cx + r; x++) {
          if (Math.max(Math.abs(x - cx), Math.abs(y - cy)) !== r || x < 0 || y < 0 || x >= WG.w || y >= WG.h) continue;
          const i = y * WG.w + x;
          if (!water[i]) continue;
          const c = center(i);
          // the hop from the point onto the grid must itself stay in good water
          if (crossesLand(p, c, segOk, endSlackNm)) continue;
          found.push([distNm(p, c), i]);
          if (firstRing < 0) firstRing = r;
        }
      }
    }
    return found.sort((a, b) => a[0] - b[0]).slice(0, want).map((f) => f[1]);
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
          const nd = d + Math.hypot(dx * kx * cl, dy * ky) * COST[water[j]];
          if (nd < dist[j]) { dist[j] = nd; prev[j] = i; heap.push(nd, j); }
        }
      }
    }
    const res = { dist, prev };
    cache.set(src, res);
    return res;
  }
  const slackAt = (k, j, last) => (k === 0 || j === last ? endSlackNm : 0);
  /** A TURN point outside the preferred band: move it to the nearest spot in the band (within ~3 nm)
   *  that keeps both runs to it in good water. Left where it is when there is none. */
  function nudge(out) {
    if (!prefer) return out;
    for (let k = 1; k < out.length - 1; k++) {
      const p = out[k];
      if (prefer(p.lon, p.lat)) continue;
      const a = out[k - 1], b = out[k + 1];
      let best = null;
      for (let r = 0.1; r <= 3.05 && !best; r += 0.1) {
        for (let deg = 0; deg < 360; deg += 7.5) { // the wahoo strip off Jupiter is under half a mile wide
          const q = offset(p, deg, r);
          if (!prefer(q.lon, q.lat) || !isWater(q.lon, q.lat)) continue;
          if (crossesLand(a, q, segOk, slackAt(k - 1, k, out.length - 1)) || crossesLand(q, b, segOk, slackAt(k, k + 1, out.length - 1))) continue;
          const cost = distNm(a, q) + distNm(q, b);
          if (!best || cost < best.cost) best = { q, cost };
        }
      }
      if (best) out[k] = best.q;
    }
    return out;
  }
  /** Water path a -> b as [{lon,lat}...] including a and b, straightened. null if unreachable. */
  function path(a, b) {
    const As = snapAll(a), Bs = snapAll(b);
    for (let attempt = 0; attempt < 12; attempt++) {
      let sa = -1, sb = -1, prev = null, best = Infinity;
      for (const ca of As.slice(0, 3)) {
        const r = dijkstra(ca);
        for (const cb of Bs) {
          const d = r.dist[cb] + distNm(a, center(ca)) + distNm(b, center(cb));
          if (d < best) { best = d; sa = ca; sb = cb; prev = r.prev; }
        }
        if (Number.isFinite(best)) break;
      }
      if (sa < 0 || !Number.isFinite(best)) return null;
      const cells = [];
      for (let i = sb; i >= 0; i = prev[i]) { cells.push(i); if (i === sa) break; }
      cells.reverse();
      const raw = [a, ...cells.map(center), b], idx = [-1, ...cells, -1];
      const last = raw.length - 1;
      // string-pull: keep the farthest point visible over water from each anchor. A kept run between two
      // neighbouring grid cells is re-checked finely too; if it dips, that edge is blocked and the search reruns.
      const out = [raw[0]];
      let k = 0, retry = false;
      while (k < last) {
        let j = last;
        while (j > k + 1 && crossesLand(raw[k], raw[j], segOk, slackAt(k, j, last))) j--;
        if (j === k + 1 && idx[k] >= 0 && idx[j] >= 0 && crossesLand(raw[k], raw[j], segOk, 0)) { block(idx[k], idx[j]); retry = true; break; }
        out.push(raw[j]);
        k = j;
      }
      if (!retry) return nudge(out);
    }
    return null;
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
export function sTurns(p, axisDeg, { lengthNm = 3, swingNm = 0.4, zigs = 6 } = {}, fromPt = null, isWater = () => true, segOk = isWater) {
  let ax = axisDeg;
  // start at the end nearest the boat's approach
  if (fromPt) {
    const a = offset(p, ax, -lengthNm / 2), b = offset(p, ax, lengthNm / 2);
    if (distNm(fromPt, b) < distNm(fromPt, a)) ax = (ax + 180) % 360;
  }
  // the whole pattern (turn points and the runs between them) must stay at or past the
  // depth floor: try narrower swings, else no S-turns here (a straight pass)
  for (const f of [1, 0.6, 0.3]) {
    const pts = [];
    for (let k = 0; k <= zigs; k++) {
      const along = -lengthNm / 2 + (k * lengthNm) / zigs;
      pts.push(offset(offset(p, ax, along), ax + 90, (k % 2 === 0 ? -swingNm : swingNm) * f));
    }
    const ok = pts.every((q) => isWater(q.lon, q.lat)) && pts.slice(1).every((q, k) => !crossesLand(pts[k], q, segOk, 0));
    if (ok) return { pts, axis: ax };
  }
  return { pts: [], axis: ax };
}

export function planRoute(o) {
  const isWater = o.isWater || (() => true);     // any boat water: the run out from the inlet
  const isDeep = o.isDeep || isWater;            // the trolling line: at or deeper than the fish's depth floor
  const isDeepLeg = o.isDeepLeg || isDeep;       // runs between points (may allow a small dip, see route.js)
  const gWater = o.graph || makeWaterGraph(isWater);
  const gDeep = o.graphDeep || (o.isDeep ? makeWaterGraph(isDeep, 0) : gWater);
  const sCfg = o.sTurns && o.sTurns.zigs >= 2 ? o.sTurns : null;
  const maxNm = o.maxNm ?? Infinity;
  const origin = o.origin || o.start;
  const need = o.requireKind || null;            // the line must keep at least one stop of this kind (a hot spot)

  const memo = new Map();
  const key = (a, b, t) => `${t}${a.lon.toFixed(4)},${a.lat.toFixed(4)}|${b.lon.toFixed(4)},${b.lat.toFixed(4)}`;
  // A leg between two stops keeps to the shallower of their two floors (so wahoo-to-wahoo legs stay
  // in 100 ft+ even when a shallower fish is picked too); stops without a floor use the line floor.
  const lineFt = o.lineFloorFt ?? 0;
  function legFloor(a, b) { return Math.min(a.floor ?? lineFt, b.floor ?? lineFt); }
  function leg(a, b, deep = true) {
    let pred = deep ? isDeepLeg : isWater, g = deep ? gDeep : gWater, t = deep ? 'd' : 'w';
    const slack = deep ? 0 : 0.8;
    if (deep && o.deepFloor) {
      const ft = legFloor(a, b);
      if (ft > lineFt) { const df = o.deepFloor(ft); pred = df.pred; g = df.graph; t = `d${ft}`; }
    }
    const k = key(a, b, t);
    if (memo.has(k)) return memo.get(k);
    let r;
    if (!crossesLand(a, b, pred, slack)) r = { nm: distNm(a, b), path: [a, b] };
    else {
      const p = g.path(a, b);
      r = p ? { nm: p.slice(1).reduce((sum, q, i) => sum + distNm(p[i], q), 0), path: p } : { nm: Infinity, path: null };
    }
    memo.set(k, r);
    memo.set(key(b, a, t), { nm: r.nm, path: r.path && [...r.path].reverse() });
    return r;
  }
  const d = (a, b) => leg(a, b).nm;            // between stops, in deep water
  const portFree = !!o.portFree;
  const dRun = (b) => leg(origin, b, false).nm; // run out from the inlet
  // with no home port the run out costs nothing, so the best water wins wherever it is
  const dIn = portFree ? () => 0 : dRun;
  // which end the line starts from: how far each end is from the inlet, by water (straight distance when port-free or with no way there)
  const home = o.home || origin, farFirst = !!o.farFirst;
  const homeNm = (b) => { const w = portFree ? Infinity : leg(home, b, false).nm; return Number.isFinite(w) ? w : distNm(home, b); };

  const deepFor = (c) => (o.deepFor ? o.deepFor(c) : isDeep);
  const okCands = o.candidates.filter((c) => isDeep(c.lon, c.lat) && deepFor(c)(c.lon, c.lat));
  const pool = selectCandidates(okCands, o.minSepNm || 1, Math.max(o.maxStops * 2, 12));
  // the required kind always has a few in the pool, even when breaks outrank every hot spot
  if (need) for (const c of selectCandidates(okCands.filter((q) => q.kind === need), o.minSepNm || 1, 4)) if (!pool.includes(c)) pool.push(c);
  // A short line length: the best spots are usually spread across the screen, too far apart for one
  // short line. Add the neighbours of the top few spots that fit within the length, so a line can form.
  if (Number.isFinite(maxNm)) {
    const near = [];
    for (const seed of pool.slice(0, 6)) {
      const around = okCands.filter((c) => c !== seed && distNm(c, seed) <= maxNm && pool.every((q) => q !== c));
      near.push(...selectCandidates(around, o.minSepNm || 1, 6));
    }
    for (const c of selectCandidates(near, 0.01, 36)) if (pool.every((q) => distNm(q, c) >= 0.01)) pool.push(c);
  }

  // S-turns: the pattern at each stop is worked out once, so length is set aside only where it is drawn.
  // It runs along o.contourAt (the depth contour, for stops held to a depth band like wahoo's ledge),
  // else along the break or the temperature edge, else along the approach from the inlet.
  const pat = new Map();
  function pattern(c) {
    if (!sCfg) return null;
    if (pat.has(c)) return pat.get(c);
    const ax = (o.contourAt ? o.contourAt(c) : null) ?? c.axis ?? (o.axisAt ? o.axisAt(c.lon, c.lat) : null) ?? bearing(origin, c);
    const st = sTurns(c, ax, sCfg, null, deepFor(c), o.legFor ? o.legFor(c) : isDeepLeg);
    const r = st.pts.length >= 3 ? { pts: st.pts, nm: st.pts.slice(1).reduce((t, q, i) => t + distNm(st.pts[i], q), 0), span: distNm(st.pts[0], st.pts[st.pts.length - 1]) } : null;
    pat.set(c, r);
    return r;
  }
  let useS = !!sCfg;
  const sNm = (c) => (useS ? pattern(c)?.nm || 0 : 0);
  const sSum = (arr) => arr.reduce((t, c) => t + sNm(c), 0);
  // two S-turn patterns must not overlap (a close neighbour added for a short line could put a second
  // pattern back over the first one's water)
  const sClash = (c) => useS && stops.some((q) => distNm(q, c) < ((pattern(q)?.span || 0) + (pattern(c)?.span || 0)) / 2 + 0.2);
  const len = (arr) => arr.slice(1).reduce((sum, q, i) => sum + d(arr[i], q), 0);

  // Greedy insertion: the best water first, then by value per mile added to the trolling line. The run out from the inlet
  // never counts against a stop (Samuel, Dec 24, 2026: catching fish comes before a short run); it only settles a tie.
  const stops = [];
  let troll = 0, sRes = 0, sNoRoom = false;
  function greedy() {
  stops.length = 0; troll = 0; sRes = 0;
  const used = new Set();
  while (stops.length < o.maxStops) {
    let best = null;
    for (let ci = 0; ci < pool.length; ci++) {
      if (used.has(ci)) continue;
      const c = pool[ci];
      // the first stop is of the required kind, so the line always holds one (breaks alone are not a line)
      if (need && !stops.length && c.kind !== need) continue;
      if (!portFree && !Number.isFinite(dRun(c))) continue;
      if (sClash(c)) continue;
      for (let k = 0; k <= stops.length; k++) {
        const prev = stops[k - 1], next = stops[k];
        let addTroll;
        if (!prev) {
          addTroll = next ? d(c, next) : 0;
        } else {
          addTroll = next ? d(prev, c) + d(c, next) - d(prev, next) : d(prev, c);
        }
        if (!Number.isFinite(addTroll)) continue;
        if (troll + addTroll + sRes + sNm(c) > maxNm) continue;
        const score = (c.value * c.value) / (Math.max(0, addTroll) + 2) - 1e-6 * dIn(c);
        if (!best || score > best.score) best = { score, ci, k, addTroll };
      }
    }
    if (!best) break;
    stops.splice(best.k, 0, pool[best.ci]);
    used.add(best.ci);
    troll += best.addTroll;
    sRes += sNm(pool[best.ci]);
  }
  }
  greedy();
  // two S-turn patterns don't fit here (too close together or too long for the line): run it straight
  // with 2+ stops rather than show a single spot
  if (useS && stops.length < 2) { useS = false; greedy(); if (stops.length >= 2) sNoRoom = true; else { useS = true; greedy(); } }
  // 2-opt on the open line, then start it from the end asked for (farFirst)
  const cost = (arr) => (arr.length ? dIn(arr[0]) : 0) + len(arr);
  for (let pass = 0, improved = true; improved && pass < 20; pass++) {
    improved = false;
    for (let i = 0; i < stops.length - 1; i++) {
      for (let j = i + 1; j < stops.length; j++) {
        const trial = [...stops.slice(0, i), ...stops.slice(i, j + 1).reverse(), ...stops.slice(j + 1)];
        if (len(trial) + sRes <= maxNm && cost(trial) + 1e-6 < cost(stops)) { stops.splice(0, stops.length, ...trial); improved = true; }
      }
    }
  }
  const orient = (arr) => {
    if (arr.length < 2) return arr;
    const more = homeNm(arr[arr.length - 1]) - homeNm(arr[0]);
    if (farFirst ? more > 0 : more < 0) arr.reverse();
    return arr;
  };
  orient(stops);
  // the weakest stop that can go (never the last one of the required kind)
  const weakest = (arr) => {
    const nNeed = need ? arr.filter((q) => q.kind === need).length : Infinity;
    let wi = -1;
    arr.forEach((q, k) => { if ((q.kind !== need || nNeed > 1) && (wi < 0 || q.value < arr[wi].value)) wi = k; });
    return wi;
  };
  // One direction, always: order the stops along the line between its two farthest stops, so the boat never
  // doubles back past water it already trolled; if that order runs past the length, drop the weakest stops.
  function oneWay(arr) {
    if (arr.length < 3) return arr;
    let fa = 0, fz = 1, fd = -1;
    for (let i = 0; i < arr.length; i++) for (let j = i + 1; j < arr.length; j++) { const dd = distNm(arr[i], arr[j]); if (dd > fd) { fd = dd; fa = i; fz = j; } }
    const a = arr[fa], ax = bearing(a, arr[fz]) * RAD;
    const along = (p) => distNm(a, p) * Math.cos(bearing(a, p) * RAD - ax);
    return orient([...arr].sort((p, q) => along(p) - along(q)));
  }
  if (stops.length > 2) {
    let mono = oneWay(stops);
    if (Number.isFinite(len(mono))) {
      while (mono.length > 2 && len(mono) + sSum(mono) > maxNm) {
        const wi = weakest(mono);
        if (wi < 0) break;
        mono = oneWay(mono.filter((_, k) => k !== wi));
      }
      stops.splice(0, stops.length, ...mono);
    }
  }
  troll = len(stops);

  // expand into the trolling line: stops become S-turn runs when asked
  function expand(stops) {
    const points = [];
    const legs = [];
    let prevPt = null;
    const pushPath = (path, toName) => {
      for (let i = 1; i < path.length - 1; i++) points.push({ ...path[i], kind: 'turn', name: 'TURN', desc: `Turn to stay in deep water toward ${toName}` });
    };
    let runIn = null;
    stops.forEach((s, idx) => {
      const n = idx + 1;
      const tag = (s.kind === 'break' ? 'BRK' : 'HS') + n;
      let entry = s, exit = s, sPts = null;
      const pt = useS ? pattern(s) : null;
      if (pt) {
        // start the pattern at the end nearest the boat's approach; at the far end of the line, at its outer end, so you
        // come out of it toward the next stop and don't cross the same water twice
        const approach = prevPt || origin, outer = !prevPt && farFirst && stops[1];
        sPts = pt.pts.map((q) => ({ ...q, floor: s.floor }));
        const a = sPts[0], z = sPts[sPts.length - 1];
        if (outer ? distNm(outer, a) < distNm(outer, z) : distNm(approach, z) < distNm(approach, a)) sPts.reverse();
        entry = sPts[0]; exit = sPts[sPts.length - 1];
      }
      if (!prevPt && portFree) {
        runIn = null;
      } else if (!prevPt) {
        const r = leg(origin, entry, false);
        runIn = { from: origin.name, to: tag, nm: r.nm, brg: bearing(origin, r.path ? r.path[1] : entry), path: r.path };
      } else {
        const lg = leg(prevPt, entry);
        legs.push({ from: points[points.length - 1].name, to: s.label, toTag: tag, nm: lg.nm, brg: bearing(prevPt, lg.path ? lg.path[1] : entry), path: lg.path, kind: 'run', floor: legFloor(prevPt, entry) });
        if (lg.path) pushPath(lg.path, tag);
      }
      if (sPts) {
        sPts.forEach((q, i) => points.push({ ...q, kind: 's', stop: n, name: `${tag}${String.fromCharCode(65 + i)}`, desc: i === 0 ? `${s.label}: start S-turns` : `S-turn ${i}` }));
        const sLen = sPts.slice(1).reduce((t, q, i) => t + distNm(sPts[i], q), 0);
        legs.push({ from: tag, to: tag, toTag: tag, nm: sLen, brg: bearing(sPts[0], sPts[sPts.length - 1]), path: sPts, kind: 'sturns', label: s.label });
      } else {
        points.push({ lon: s.lon, lat: s.lat, kind: s.kind, stop: n, name: tag, desc: s.label, value: s.value, floor: s.floor });
      }
      prevPt = exit;
    });
    let t = 0;
    for (const p of points) if (p.kind === 'turn') p.name = `TURN${++t}`;
    const totalNm = legs.reduce((sum, l) => sum + (Number.isFinite(l.nm) ? l.nm : 0), 0);
    return { points, legs, runIn, totalNm, stops: stops.length, startName: origin.name, unreachable: legs.some((l) => !Number.isFinite(l.nm)) };
  }
  // S-turns and turn-to-turn legs can push the real line past the length limit: drop the weakest stops until
  // it fits, down to 2 (one stop is not a line); then run it straight rather than lose a stop
  let res = expand(stops);
  while (res.totalNm > maxNm && stops.length > 2) {
    const wi = weakest(stops);
    if (wi < 0) break;
    stops.splice(wi, 1);
    orient(stops);
    res = expand(stops);
  }
  let sDropped = false;
  if (res.totalNm > maxNm && useS) { useS = false; sDropped = true; res = expand(stops); }
  res.sDropped = sDropped;
  res.sNoRoom = sNoRoom;
  // S-turns were asked for but no stop on the line has room for them (the edge is too thin)
  res.sNone = !!sCfg && !sDropped && !sNoRoom && stops.length > 0 && !res.points.some((p) => p.kind === 's');
  // no stop in view can be reached from the start over boat water (a dead-end inlet)
  res.noRunOut = !portFree && !stops.length && pool.length > 0 && pool.every((c) => !Number.isFinite(dRun(c)));
  return res;
}
