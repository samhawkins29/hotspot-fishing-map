// Best ramp finder: pure scoring (no DOM). Used by js/ramps.js and dev/ramps-check.mjs.
//
// Idea: the hot spot engine scores every 0.01-degree cell in Florida for the fish this month (today's
// water temp, color, breaks, depth, structure, season by region). Each ramp is then worth
//     the closest spot BY WATER about equal to the best score in reach (js/close-calls.js),
//     with a little credit for a better ramp and a washdown.
// Ramps that reach that water come first, shortest run first; then ramps whose best is 4 to 6 points lower, and so on.
// How far counts as in reach depends on the kind of fish. See docs/RAMPS.md for every number and why.
//
// Distances by water come from tools/build_ramps.py: each ramp has a "near" list (blocks within
// 10 nm by water) and "exits" (where it reaches open water: ocean, Gulf, big bays, wide rivers).
// Across open water we run one distance search from all good spots at once (Dijkstra), so a ramp's
// closest good spot is: min over its exits of (ramp->exit + field).
import { CLOSE, callGroup } from './close-calls.js';
import { shutOn } from './geo.js';

export const GROUP_PARAMS = {
  // maxRun = farthest run considered (nm); k = nm of run one point of ramp quality or washdown is worth
  offshore_pelagic: { k: 2.0, maxRun: 70, label: 'offshore', allowSmall: false },
  reef_bottom: { k: 1.5, maxRun: 55, label: 'reef', allowSmall: false },
  coastal_pelagic: { k: 1.0, maxRun: 35, label: 'coastal', allowSmall: false },
  inshore: { k: 0.3, maxRun: 8, label: 'inshore', allowSmall: true },
};
export const MIN_SPOT = 55;          // spots under this score are not worth a trip
export const Q_WEIGHT = 0.12;        // points per ramp-quality point above/below 70
export const WASHDOWN_BONUS = 6;     // Samuel: washdown is a high priority
export const FISHCLEAN_BONUS = 1.5;
export const DRIVE_NM = 15;          // past this from the inlet you picked, a ramp is a drive: near-equal water closer by goes first (our choice)
export const NEAR_HERE_NM = 50;      // "Near the map" keeps ramps within this many nm (straight line)

const NM_PER_DEG = 60;

/** Run-length coded open-water areas (Uint16 pairs value,count) -> Uint16Array(width*height). */
export function decodeSea(buf, width, height) {
  const u = new Uint16Array(buf, 0, Math.floor(buf.byteLength / 2));
  const out = new Uint16Array(width * height);
  let o = 0;
  for (let i = 0; i + 1 < u.length && o < out.length; i += 2) { out.fill(u[i], o, Math.min(out.length, o + u[i + 1])); o += u[i + 1]; }
  return out;
}

/** base64 byte triplets (dx int8, dy int8, tenths nm uint8) -> array of [dx, dy, nm]. */
export function decodeNear(b64) {
  if (!b64) return [];
  const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
  const out = [];
  for (let i = 0; i + 2 < bin.length; i += 3) {
    const a = bin.charCodeAt(i), b = bin.charCodeAt(i + 1);
    out.push([a > 127 ? a - 256 : a, b > 127 ? b - 256 : b, bin.charCodeAt(i + 2) / 10]);
  }
  return out;
}

export function distNM(lat1, lon1, lat2, lon2) {
  const dy = (lat2 - lat1) * NM_PER_DEG, dx = (lon2 - lon1) * NM_PER_DEG * Math.cos(((lat1 + lat2) / 2) * Math.PI / 180);
  return Math.hypot(dx, dy);
}

/** Best score in each 0.02-degree block (3x3 hot spot cells around the block centre) and which cell it was. */
export function blockScores(score, GRID, B) {
  const n = B.width * B.height;
  const bs = new Uint8Array(n), at = new Int32Array(n).fill(-1);
  const r = Math.round(B.step / GRID.step);       // 2
  const ox = Math.round((B.west - GRID.west) / GRID.step), oy = Math.round((GRID.north - B.north) / GRID.step);
  for (let by = 0; by < B.height; by++) {
    const cy = oy + by * r;
    for (let bx = 0; bx < B.width; bx++) {
      const cx = ox + bx * r;
      let best = 0, bi = -1;
      for (let dy = -1; dy <= 1; dy++) {
        const y = cy + dy;
        if (y < 0 || y >= GRID.height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const x = cx + dx;
          if (x < 0 || x >= GRID.width) continue;
          const i = y * GRID.width + x;
          if (score[i] > best) { best = score[i]; bi = i; }
        }
      }
      const b = by * B.width + bx;
      bs[b] = best; at[b] = bi;
    }
  }
  return { bs, at };
}

// small binary heap of [cost, index]
class Heap {
  constructor() { this.c = []; this.i = []; }
  get size() { return this.c.length; }
  push(c, i) {
    const C = this.c, I = this.i; let n = C.length; C.push(c); I.push(i);
    while (n > 0) { const p = (n - 1) >> 1; if (C[p] <= c) break; C[n] = C[p]; I[n] = I[p]; n = p; }
    C[n] = c; I[n] = i;
  }
  pop() {
    const C = this.c, I = this.i, top = I[0];
    this.top = C[0];
    const last = C.length - 1, lc = C[last], li = I[last];
    C.pop(); I.pop();
    if (last > 0) {
      let n = 0;
      for (;;) {
        let m = 2 * n + 1; if (m >= last) break;
        if (m + 1 < last && C[m + 1] < C[m]) m++;
        if (C[m] >= lc) break;
        C[n] = C[m]; I[n] = I[m]; n = m;
      }
      C[n] = lc; I[n] = li;
    }
    return top;
  }
}

/** Open-water distance field seeded at every good spot: F = run + k*(100-score), O = which spot. */
export function seaField(sea, bs, B, k, minSpot = MIN_SPOT, cap = 400) {
  const n = B.width * B.height;
  const F = new Float64Array(n).fill(Infinity), O = new Int32Array(n).fill(-1);
  const h = new Heap();
  for (let b = 0; b < n; b++) {
    if (!sea[b] || bs[b] < minSpot) continue;
    F[b] = k * (100 - bs[b]); O[b] = b; h.push(F[b], b);
  }
  const dy = B.step * NM_PER_DEG;
  while (h.size) {
    const b = h.pop();
    const f = F[b];
    if (h.top > f) continue;                        // stale entry: already reached cheaper
    if (f > cap) break;
    const x = b % B.width, y = (b / B.width) | 0, a = sea[b];
    const dx = dy * Math.cos((B.north - y * B.step) * Math.PI / 180), dd = Math.hypot(dx, dy);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (!i && !j) continue;
      const xx = x + i, yy = y + j;
      if (xx < 0 || yy < 0 || xx >= B.width || yy >= B.height) continue;
      const c = yy * B.width + xx;
      if (sea[c] !== a) continue;                   // stay inside one open-water area
      const nf = f + (i && j ? dd : i ? dx : dy);
      if (nf < F[c]) { F[c] = nf; O[c] = O[b]; h.push(nf, c); }
    }
  }
  return { F, O };
}

/** Best reachable spot for one ramp. Returns { cost, run, s, cell (hot spot grid index), via: 'near'|'exit', exit } or null. */
export function rampBest(r, ctx) {
  const { score, GRID, bs, at, F, O, p } = ctx;
  const minSpot = ctx.minSpot ?? MIN_SPOT;
  let best = null;
  const gy = Math.round((GRID.north - r.lat) / GRID.step), gx = Math.round((r.lon - GRID.west) / GRID.step);
  const near = r._near || (r._near = decodeNear(r.near));
  for (const [dx, dy, d] of near) {
    const x = gx + dx, y = gy + dy;
    if (x < 0 || y < 0 || x >= GRID.width || y >= GRID.height || d > p.maxRun) continue;
    const i = y * GRID.width + x, s = score[i];
    if (s < minSpot) continue;
    const cost = d + p.k * (100 - s);
    if (!best || cost < best.cost) best = { cost, run: d, s, cell: i, via: 'near', exit: -1 };
  }
  for (const [e, dt] of r.exits || []) {
    const f = F[e];
    if (!Number.isFinite(f)) continue;
    const o = O[e], d = dt / 10;
    const run = d + f - p.k * (100 - bs[o]);
    if (run > p.maxRun) continue;
    const cost = d + f;
    if (!best || cost < best.cost) best = { cost, run, s: bs[o], cell: at[o], via: 'exit', exit: e };
  }
  return best;
}

const cellPt = (GRID, i) => (i >= 0 ? { lon: GRID.west + (i % GRID.width) * GRID.step, lat: GRID.north - Math.floor(i / GRID.width) * GRID.step } : null);

// score hardly matters inside a group of near-equal water: the closest wins
const NEAREST_K = 0.001;

/** Rank ramps for a fish. data = ramps.json, sea = decoded areas, score = hot spot grid (GRID cells, 0..100).
 *  opts: { group, center: {lat, lon} | null, nearHereNm, washMarks: Set of ramp ids the user marked }.
 *  Returns { list (best trip first), bestReach (best score any of these ramps can reach), top (best water in reach of the search), best (ramps closest to that water), params, minSpot }. */
export function rankRamps(data, sea, score, GRID, opts) {
  const B = data.blocks;
  const p = { ...(GROUP_PARAMS[opts.group] || GROUP_PARAMS.coastal_pelagic) };
  const { bs, at } = blockScores(score, GRID, B);
  const marks = opts.washMarks || new Set();
  const today = opts.today || new Date().toISOString().slice(0, 10);
  const ramps = data.ramps.filter((r) => !r.closed && !shutOn(r, today) && (p.allowSmall || !r.small)
    && (!opts.center || distNM(opts.center.lat, opts.center.lon, r.lat, r.lon) <= (opts.nearHereNm ?? NEAR_HERE_NM)));
  // best water anywhere in Florida (whole-state search)
  let topCell = -1;
  if (!opts.center) { for (let i = 0; i < score.length; i++) if (score[i] && (topCell < 0 || score[i] > score[topCell])) topCell = i; }
  // spots worth a trip: 55+; on a weak day (or a fish that is barely around) step down so there is
  // still an answer, and say so on the card
  let out = [], bestReach = 0, minSpot = opts.minSpot ?? MIN_SPOT;
  const floors = [minSpot, 45, 35, 25].filter((v, i, a) => v <= minSpot && a.indexOf(v) === i);
  for (const floor of floors) {
    minSpot = floor;
    out = scoreAll(floor);
    if (out.length) break;
  }
  function scoreAll(floor) {
    // the closest water scoring `thr` or more, for each ramp that has some in reach
    const reach = (thr, rs) => {
      const { F, O } = seaField(sea, bs, B, NEAREST_K, thr);
      const ctx = { score, GRID, bs, at, F, O, p: { ...p, k: NEAREST_K }, minSpot: thr };
      return rs.map((r) => [r, rampBest(r, ctx)]).filter(([, b]) => b);
    };
    // best score any of these ramps can reach: step down from the best anywhere, then close in on it
    if (!reach(floor, ramps).length) return [];
    let hi = bs.reduce((m, v) => Math.max(m, v), 0), lo = hi;
    for (let step = 1; lo > floor && !reach(lo, ramps).length; step *= 2) { hi = lo - 1; lo = Math.max(floor, lo - step); }
    while (lo < hi) { const mid = Math.ceil((lo + hi) / 2); if (reach(mid, ramps).length) lo = mid; else hi = mid - 1; }
    bestReach = lo;
    const res = [];
    let left = ramps;
    for (let thr = bestReach - CLOSE; left.length; thr -= CLOSE || 1) {
      const cut = Math.max(floor, thr), got = new Map(reach(cut, left));
      for (const [r, b] of got) {
        const qPts = Q_WEIGHT * ((r.q ?? 70) - 70);
        const wash = r.washdown === true || marks.has(r.id);
        const away = opts.center ? distNM(opts.center.lat, opts.center.lon, r.lat, r.lon) : 0;
        const extra = qPts + (wash ? WASHDOWN_BONUS : 0) + (r.fishClean ? FISHCLEAN_BONUS : 0);
        res.push({
          ramp: r, score: b.s, run: b.run, via: b.via, exit: b.exit, spot: cellPt(GRID, b.cell),
          exitAt: b.exit >= 0 ? { lon: B.west + (b.exit % B.width) * B.step, lat: B.north - Math.floor(b.exit / B.width) * B.step } : null,
          wash, washMine: r.washdown !== true && marks.has(r.id),
          group: callGroup(b.s, bestReach), away, far: away > DRIVE_NM,
          credit: extra * p.k, // nm the ramp's own quality is worth
        });
      }
      if (cut === floor || pickDistinct(res, 3).length === 3) break; // the card shows three
      left = left.filter((r) => !got.has(r));
    }
    return res;
  }
  out.sort((a, b) => a.group - b.group || a.far - b.far || (a.run - a.credit) - (b.run - b.credit) || b.score - a.score);
  // the best water itself, and which ramps get there with the shortest run (any distance)
  let top = null, best = [];
  const topS = topCell >= 0 ? score[topCell] : Math.max(0, ...out.map((c) => c.score));
  if (topS > 0) {
    const thr = Math.max(minSpot, topS - CLOSE);
    const far = { ...p, k: 0.001, maxRun: 150 };
    const near0 = seaField(sea, bs, B, 0.001, thr, 300);
    const ctx2 = { score, GRID, bs, at, F: near0.F, O: near0.O, p: far, minSpot: thr };
    for (const r of ramps) {
      const b = rampBest(r, ctx2);
      if (!b) continue;
      const wash = r.washdown === true || marks.has(r.id);
      best.push({ ramp: r, score: b.s, run: b.run, via: b.via, exit: b.exit, spot: cellPt(GRID, b.cell),
        exitAt: b.exit >= 0 ? { lon: B.west + (b.exit % B.width) * B.step, lat: B.north - Math.floor(b.exit / B.width) * B.step } : null,
        wash, washMine: r.washdown !== true && marks.has(r.id),
        total: -b.run + Q_WEIGHT * ((r.q ?? 70) - 70) * p.k + (wash ? WASHDOWN_BONUS * p.k : 0) });
    }
    best.sort((a, b) => b.total - a.total);
    top = topCell >= 0 ? { ...cellPt(GRID, topCell), score: topS } : (best[0]?.spot ? { ...best[0].spot, score: best[0].score } : null);
  }
  // separate areas of near-best water (30+ nm apart), so the card can say where they all are
  const areas = [];
  if (topS > 0) {
    const cand = [];
    const lo = Math.max(minSpot, topS - 3);
    if (opts.center) { for (const c of out) if (c.spot && c.score >= lo) cand.push({ ...c.spot, score: c.score }); }
    else for (let i = 0; i < score.length; i++) if (score[i] >= lo) cand.push({ ...cellPt(GRID, i), score: score[i] });
    cand.sort((a, b) => b.score - a.score);
    for (const c of cand) {
      if (areas.some((a) => distNM(a.lat, a.lon, c.lat, c.lon) < 30)) continue;
      areas.push(c);
      if (areas.length >= 3) break;
    }
  }
  return { list: out, bestReach, top, areas, best, params: p, minSpot };
}

/** Best ramp plus alternates that are not the same launch area (at least `apartNm` apart). */
export function pickDistinct(list, n = 3, apartNm = 4) {
  const out = [];
  for (const c of list) {
    if (out.some((o) => distNM(o.ramp.lat, o.ramp.lon, c.ramp.lat, c.ramp.lon) < apartNm)) continue;
    out.push(c);
    if (out.length >= n) break;
  }
  return out;
}
