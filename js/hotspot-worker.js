// Module worker: scores every 0.01° cell over Florida for the selected species.
import { GRID, SEASON_GATE, compileRules, regionOf, localSeason, buildStructIndex, evalCell, scoreCeiling, CHL_BACK_MAX_READ_H } from './hotspot-engine.js';
import { compileSurvey } from './survey.js';
import { breakStrength } from './ledge.js';
import { redTideMask, mulletZone, sstHistoryFields } from './modifiers.js';
import { INLETS } from './inlets.js';
import { pickClose, CLOSE } from './close-calls.js';
import { waterRun, shoreNm, watersOf, STATE_WATERS_ONLY, runParams, MAX_RUN, LONG_RUN, LONG_MIN, LONG_GROUPS, coastSide } from './fishrank-engine.js';
import { isOld } from './score-scale.js';
import { compileClosedAreas, areaIndexAt, areaCloses } from './closed-areas.js';
import { createInshoreModel } from './inshore-model.js';

let C = null;          // compiled rules
let S = null;          // packed structures
let depthCell = null;  // Float32Array per GRID cell, NaN = land/none
let depthMinCell = null; // shallowest depth within about 0.5 nm of the cell, 0 = land nearby
let regionCell = null; // Int8Array per GRID cell, -1 = not Florida water (never scored)
let CA = null, areaCell = null; // federal closed areas (js/closed-areas.js); Int16Array (more than 127 areas) per cell, -1 = none
let areaStruct = null; // closed area holding each structure point, -1 = none
let dSteep = null, dBreak = null; // nm to the nearest steep-bottom / shelf-break cell (slope factor)
let lonCol = null, latRow = null;
const inputs = { sst: null, front: null, chl: null, edge: null, chlAgeDays: 0, sstOld: false, sarg: null, sargDate: '', chlBack: null, chlTime: 0 };
// nearest temperature break that crosses the shelf-edge ledge: distance (nm), strength, °F change
let ledgeD = null, ledgeS = null, ledgeT = null;
const LEDGE_REACH_NM = 3;
const structCache = new Map();
// Bays, rivers and beaches: for the inshore fish, the inshore score (js/inshore-model.js) is the only score there, the same
// one the card shows. null when the page sent no inshore data: then the half-mile grid scores that water too.
let inshore = null, inshoreTides = null;
const REACH_DEG = 1; // tiles to load around a start point for the plan tools (inshore fish run 8 nm at most)
async function readyInshore(ids, at = null) {
  if (!inshore || !ids.some((id) => inshore.ids.has(id))) return;
  if (at) await inshore.load(at.lon - REACH_DEG, at.lat - REACH_DEG, at.lon + REACH_DEG, at.lat + REACH_DEG);
  else await inshore.load();
}
/** A fish's score on a cell: inshore water by the inshore rules, the rest by the grid. */
function cellScore(sp, i, env, month, idx) {
  if (inshore?.covers(sp.id, i)) {
    const b = inshore.bestIn(sp.id, i, month);
    if (b.score >= C.minScore) b.fine = inshore.fineOf(b.lon, b.lat, sp.id, month);
    return b;
  }
  return evalCell(C, sp, env, month, idx, S);
}
const cellFine = (r) => (r.lon != null ? r.score * 100 + r.fine * 99 : r.fine * 100);
// written modifiers (js/modifiers.js): yesterday's SST and the 1-3 day SST drop (daily blend
// history), the red tide bloom footprint and the fall mullet run zone (inlets and beaches)
const hist = { prev: null, prevMap: null, drop: null, dropMap: null, back: null, backMap: null };
let redTide = null, mullet = null;

function mapGrid(g) {
  // nearest source index for each GRID cell (-1 = outside)
  const map = new Int32Array(GRID.width * GRID.height).fill(-1);
  const sx = (g.width - 1) / (g.east - g.west), sy = (g.height - 1) / (g.north - g.south);
  const cols = new Int32Array(GRID.width);
  for (let x = 0; x < GRID.width; x++) {
    const c = Math.round((lonCol[x] - g.west) * sx);
    cols[x] = c >= 0 && c < g.width ? c : -1;
  }
  for (let y = 0; y < GRID.height; y++) {
    const r = Math.round((g.north - latRow[y]) * sy);
    if (r < 0 || r >= g.height) continue;
    const o = y * GRID.width;
    for (let x = 0; x < GRID.width; x++) if (cols[x] >= 0) map[o + x] = r * g.width + cols[x];
  }
  return map;
}

function init(msg) {
  runs.clear();
  C = compileRules(msg.rules);
  C.survey = compileSurvey(msg.survey); // what survey crews caught, null without the file
  S = msg.structures;
  inshore = null;
  lonCol = new Float64Array(GRID.width);
  latRow = new Float64Array(GRID.height);
  for (let x = 0; x < GRID.width; x++) lonCol[x] = GRID.west + x * GRID.step;
  for (let y = 0; y < GRID.height; y++) latRow[y] = GRID.north - y * GRID.step;
  const dh = msg.depth.hdr, dd = msg.depth.data;
  depthCell = new Float32Array(GRID.width * GRID.height);
  depthMinCell = new Float32Array(GRID.width * GRID.height);
  regionCell = new Int8Array(GRID.width * GRID.height);
  CA = compileClosedAreas(msg.closedAreas, msg.rules);
  areaCell = new Int16Array(GRID.width * GRID.height);
  const dsx = (dh.width - 1) / (dh.east - dh.west), dsy = (dh.height - 1) / (dh.north - dh.south);
  for (let y = 0; y < GRID.height; y++) {
    const r = Math.round((dh.north - latRow[y]) * dsy);
    for (let x = 0; x < GRID.width; x++) {
      const i = y * GRID.width + x;
      const c = Math.round((lonCol[x] - dh.west) * dsx);
      const v = r >= 0 && r < dh.height && c >= 0 && c < dh.width ? dd[r * dh.width + c] : 0;
      depthCell[i] = v > 0 ? v : NaN;
      // shallowest sample in a 3x3 window of the depth grid (about +-0.5 nm): the minimum-depth
      // gate uses it, so a spot never lights up on a cell that touches shallower charted water
      let mn = Infinity;
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const rr = r + dr, cc = c + dc;
        if (rr < 0 || cc < 0 || rr >= dh.height || cc >= dh.width) continue;
        const u = dd[rr * dh.width + cc];
        mn = Math.min(mn, u > 0 ? u : 0);
      }
      depthMinCell[i] = Number.isFinite(mn) ? mn : NaN;
      regionCell[i] = regionOf(C, lonCol[x], latRow[y]);
      areaCell[i] = CA ? areaIndexAt(CA, lonCol[x], latRow[y]) : -1;
    }
  }
  // small zones (most Keys SPAs and nurseries) can miss every cell centre: also close a cell
  // when a zone covers one of its corners or has a corner inside it
  if (CA) {
    const h = GRID.step / 2;
    CA.areas.forEach((a, k) => {
      const [w, so, e, n] = a.bbox;
      const x0 = Math.max(0, Math.floor((w - GRID.west) / GRID.step)), x1 = Math.min(GRID.width - 1, Math.ceil((e - GRID.west) / GRID.step));
      const y0 = Math.max(0, Math.floor((GRID.north - n) / GRID.step)), y1 = Math.min(GRID.height - 1, Math.ceil((GRID.north - so) / GRID.step));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        const i = y * GRID.width + x;
        if (areaCell[i] >= 0) continue;
        for (const [dx, dy] of [[-h, -h], [h, -h], [-h, h], [h, h]]) {
          const q = areaIndexAt(CA, lonCol[x] + dx, latRow[y] + dy);
          if (q >= 0) { areaCell[i] = q; break; }
        }
      }
      for (const [lon, lat] of a.ring) {
        const x = Math.round((lon - GRID.west) / GRID.step), y = Math.round((GRID.north - lat) / GRID.step);
        if (x >= 0 && y >= 0 && x < GRID.width && y < GRID.height && areaCell[y * GRID.width + x] < 0) areaCell[y * GRID.width + x] = k;
      }
    });
  }
  if (msg.inshore) inshore = createInshoreModel({ ...msg.inshore, C, CA, maxTiles: Infinity });
  areaStruct = new Int16Array(S.n).fill(-1);
  if (CA) for (let k = 0; k < S.n; k++) areaStruct[k] = areaIndexAt(CA, S.lon[k], S.lat[k]);
  structCache.clear();
  ({ dSteep, dBreak } = slopeDistances(msg.rules.scoring?.slope || {}));
  mullet = mulletZone(C.mods, GRID, depthCell, INLETS);
}

// Bathymetric slope from the depth grid (ft per nm), then distance (nm) from every cell
// to the nearest "steep" cell (drop-offs, humps, canyon walls at any depth) and to the
// nearest "shelf break" cell (steep AND inside the region's shelf-edge depth band).
// Thresholds live in rules.scoring.slope; two-pass chamfer distance transform.
function slopeDistances(cfg) {
  const W = GRID.width, H = GRID.height, N = W * H;
  const thr = cfg.steep_ft_per_nm || {}, band = cfg.shelf_break_depth_ft || {};
  const minDepth = cfg.min_depth_ft ?? 90, capNm = cfg.max_distance_nm ?? 15;
  const ids = C.regions.map((r) => r.id);
  const steep = new Uint8Array(N), brk = new Uint8Array(N);
  const dyNm = GRID.step * 60;
  for (let y = 1; y < H - 1; y++) {
    const dxNm = dyNm * Math.cos(latRow[y] * Math.PI / 180);
    for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, d = depthCell[i];
      if (!(d >= minDepth) || regionCell[i] < 0) continue;
      const l = depthCell[i - 1], r = depthCell[i + 1], u = depthCell[i - W], b = depthCell[i + W];
      if (!(l > 0 && r > 0 && u > 0 && b > 0)) continue; // next to land: grid edge effects, not a drop-off
      const g = Math.hypot((r - l) / (2 * dxNm), (b - u) / (2 * dyNm));
      const rid = ids[regionCell[i]];
      if (g >= (thr[rid] ?? 80)) {
        steep[i] = 1;
        const [lo, hi] = band[rid] || [150, 1200];
        if (d >= lo && d <= hi) brk[i] = 1;
      }
    }
  }
  const dt = (mask) => {
    const D = new Float32Array(N).fill(Infinity);
    for (let i = 0; i < N; i++) if (mask[i]) D[i] = 0;
    const pass = (y0, y1, ys, x0, x1, xs) => {
      for (let y = y0; y !== y1; y += ys) {
        const dx = dyNm * Math.cos(latRow[y] * Math.PI / 180), dg = Math.hypot(dx, dyNm);
        for (let x = x0; x !== x1; x += xs) {
          const i = y * W + x;
          let v = D[i];
          const xp = x - xs, yp = y - ys;
          if (xp >= 0 && xp < W) v = Math.min(v, D[i - xs] + dx);
          if (yp >= 0 && yp < H) {
            v = Math.min(v, D[yp * W + x] + dyNm);
            if (xp >= 0 && xp < W) v = Math.min(v, D[yp * W + xp] + dg);
            const xn = x + xs;
            if (xn >= 0 && xn < W) v = Math.min(v, D[yp * W + xn] + dg);
          }
          D[i] = v;
        }
      }
    };
    pass(0, H, 1, 0, W, 1);
    pass(H - 1, -1, -1, W - 1, -1, -1);
    for (let i = 0; i < N; i++) if (D[i] > capNm) D[i] = Infinity;
    return D;
  };
  return { dSteep: dt(steep), dBreak: dt(brk) };
}

// Fill SST gaps (narrow rivers, lagoons, sounds the satellite misses) from the nearest
// valid pixels within 2 cells (~4 km). A missing reading used to drop the term, which
// let unknown water outrank known, merely-good water.
function fillGaps(g, radius = 2) {
  const { width: w, height: h, data } = g;
  const out = data.slice();
  const filled = new Uint8Array(data.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    if (Number.isFinite(data[i])) continue;
    let sum = 0, n = 0;
    for (let r = 1; r <= radius && !n; r++) {
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const v = data[yy * w + xx];
        if (Number.isFinite(v)) { sum += v; n++; }
      }
    }
    if (n) { out[i] = sum / n; filled[i] = 1; }
  }
  return { ...g, data: out, filled };
}

function setInputs(msg) {
  // the raw satellite grid, before the gaps are filled for the half-mile grid (as in js/inshore.js)
  inshore?.setInputs({ sst: msg.sst ? { ...msg.sst } : null, modInputs: { sstHist: msg.sstHist, sstDate: msg.sstDate, redTide: msg.redTide }, tides: msg.tides });
  if (msg.sst) msg.sst = fillGaps(msg.sst);
  for (const k of ['sst', 'front', 'chl', 'edge']) {
    const g = msg[k];
    inputs[k] = g ? { g, map: mapGrid(g) } : null;
  }
  inputs.chlAgeDays = msg.chlAgeDays || 0;
  inputs.sstOld = !!msg.sst && isOld(msg.sstDate);
  // cloud gaps in today's chlorophyll: newest older daily per spot (lag = hours before today's image)
  const cb = msg.chlBack;
  inputs.chlBack = inputs.chl && cb?.data && cb.lag?.length === cb.data.length
    ? { g: cb, lag: cb.lag, map: sameGrid(cb, inputs.chl.g) ? inputs.chl.map : mapGrid(cb) } : null;
  inputs.chlTime = Date.parse(msg.chlTime || '') || 0;
  inputs.sarg = msg.sarg ? { g: msg.sarg, map: mapGrid(msg.sarg), halo: sargHalo(msg.sarg, C.sargReachNm) } : null;
  inputs.sargDate = msg.sargDate || '';
  rasterLedgeBreaks(msg.ledgeBreaks || []);
  setModInputs(msg);
}

function setModInputs(msg) {
  const h = sstHistoryFields((msg.sstHist || []).map((x) => ({ date: x.date, grid: fillGaps(x.grid) })), msg.sstDate, C.mods.up.max_days);
  hist.prev = h.prev; hist.prevMap = h.prev ? mapGrid(h.prev) : null;
  hist.drop = h.drop; hist.dropMap = h.drop ? mapGrid(h.grid) : null;
  // cloud gaps in today's SST: newest older daily blend that saw this spot
  hist.back = sstBackfill(msg.sstHist || []);
  hist.backMap = hist.back ? mapGrid(hist.back) : null;
  redTide = msg.redTide ? redTideMask(msg.redTide, C.mods, GRID) : null;
}

const sameGrid = (a, b) => a.width === b.width && a.height === b.height && a.west === b.west && a.east === b.east && a.north === b.north && a.south === b.south;

// Newest finite value per pixel over the daily SST blends (same grid), or null.
function sstBackfill(items) {
  const list = items.filter((x) => x?.grid?.data).sort((a, b) => (a.date < b.date ? 1 : -1));
  if (!list.length) return null;
  const g = list[0].grid, n = g.data.length;
  const data = new Float32Array(n).fill(NaN);
  let any = false;
  for (const it of list) {
    if (it.grid.data.length !== n) continue;
    const d = it.grid.data;
    for (let i = 0; i < n; i++) if (!Number.isFinite(data[i]) && Number.isFinite(d[i])) { data[i] = d[i]; any = true; }
  }
  return any ? { ...g, data } : null;
}

// Weedlines: Sargassum density (uint8 0..100, 255 = none) -> 0..1 "weed within reach",
// fading linearly from the line to 0 at reachNm. Cells with no weed nearby keep 0 (clear)
// or NaN (cloud/no data); either way the engine leaves the score alone there.
function sargHalo(g, reachNm) {
  const { width: w, height: h, data } = g;
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = data[i] === 255 ? NaN : 0;
  const dyNm = (g.north - g.south) / (h - 1) * 60, dxDeg = (g.east - g.west) / (w - 1);
  const ry = Math.ceil(reachNm / dyNm);
  for (let y = 0; y < h; y++) {
    const dxNm = dxDeg * 60 * Math.cos((g.north - y * (g.north - g.south) / (h - 1)) * Math.PI / 180);
    const rx = Math.ceil(reachNm / dxNm);
    for (let x = 0; x < w; x++) {
      const v = data[y * w + x];
      if (!v || v === 255) continue;
      const d = v / 100;
      for (let yy = Math.max(0, y - ry); yy <= Math.min(h - 1, y + ry); yy++) {
        for (let xx = Math.max(0, x - rx); xx <= Math.min(w - 1, x + rx); xx++) {
          const k = d * (1 - Math.hypot((xx - x) * dxNm, (yy - y) * dyNm) / reachNm);
          const j = yy * w + xx;
          if (k > 0 && !(out[j] >= k)) out[j] = k;
        }
      }
    }
  }
  return out;
}

// Distance from every GRID cell (within LEDGE_REACH_NM) to the nearest ledge-break line,
// sampled every ~0.25 nm along each line, with that break's strength and °F change.
function rasterLedgeBreaks(segs) {
  const N = GRID.width * GRID.height;
  if (!segs.length) { ledgeD = ledgeS = ledgeT = null; return; }
  ledgeD = new Float32Array(N).fill(Infinity); ledgeS = new Float32Array(N); ledgeT = new Float32Array(N);
  const ry = Math.ceil(LEDGE_REACH_NM / (GRID.step * 60));
  const stamp = (lon, lat, s, dT) => {
    const cosl = Math.cos(lat * Math.PI / 180);
    const rx = Math.ceil(ry / cosl);
    const cx = Math.round((lon - GRID.west) / GRID.step), cy = Math.round((GRID.north - lat) / GRID.step);
    for (let y = Math.max(0, cy - ry); y <= Math.min(GRID.height - 1, cy + ry); y++) {
      const dy = (latRow[y] - lat) * 60;
      for (let x = Math.max(0, cx - rx); x <= Math.min(GRID.width - 1, cx + rx); x++) {
        const dx = (lonCol[x] - lon) * 60 * cosl;
        const d = Math.hypot(dx, dy);
        if (d > LEDGE_REACH_NM) continue;
        const i = y * GRID.width + x;
        if (d < ledgeD[i] - 0.05 || (d <= ledgeD[i] + 0.05 && s > ledgeS[i])) { ledgeD[i] = Math.min(d, ledgeD[i]); ledgeS[i] = s; ledgeT[i] = dT; }
      }
    }
  };
  for (const seg of segs) {
    const c = seg.c || [];
    const s = breakStrength(seg.dT);
    for (let k = 1; k < c.length; k++) {
      const [x0, y0] = c[k - 1], [x1, y1] = c[k];
      const nm = Math.hypot((y1 - y0) * 60, (x1 - x0) * 60 * Math.cos(y0 * Math.PI / 180));
      const n = Math.max(1, Math.ceil(nm / 0.25));
      for (let j = k === 1 ? 0 : 1; j <= n; j++) stamp(x0 + (x1 - x0) * j / n, y0 + (y1 - y0) * j / n, s, seg.dT);
    }
  }
}

let j0;
function envAt(i, x, y, env) {
  env.lon = lonCol[x]; env.lat = latRow[y];
  env.region = regionCell[i]; env.depth = depthCell[i]; env.depthMin = depthMinCell[i];
  env.dSteep = dSteep ? dSteep[i] : NaN; env.dBreak = dBreak ? dBreak[i] : NaN;
  env.sstF = NaN; env.front = NaN; env.chl = NaN; env.edge = NaN; env.sarg = NaN; env.sargDate = inputs.sargDate;
  // an image is loaded, so a missing reading here is a cloud gap (engine: neutral, not dropped)
  env.sstOld = inputs.sstOld; env.hasSst = !!inputs.sst; env.hasChl = !!inputs.chl;
  env.sstBackF = hist.backMap && (j0 = hist.backMap[i]) >= 0 ? hist.back.data[j0] : NaN;
  env.dLB = ledgeD ? ledgeD[i] : Infinity; env.sLB = ledgeS ? ledgeS[i] : 0; env.dTLB = ledgeT ? ledgeT[i] : 0;
  let j;
  if (inputs.sst && (j = inputs.sst.map[i]) >= 0) env.sstF = inputs.sst.g.data[j];
  if (inputs.front && (j = inputs.front.map[i]) >= 0) {
    const v = inputs.front.g.data[j];
    // 0 can mean "no front" or "no data"; treat as no front when SST exists
    const sstFilled = inputs.sst?.g.filled?.[inputs.sst.map[i]];
    env.front = v === 0 && (!Number.isFinite(env.sstF) || sstFilled) ? NaN : v / 100;
  }
  if (inputs.chl && (j = inputs.chl.map[i]) >= 0) env.chl = inputs.chl.g.data[j];
  env.chlBack = NaN; env.chlBackAgeDays = NaN; env.chlBackDate = '';
  // the 10-day limit counts from now, not from today's image (a stalled feed must not score 2-week-old water)
  if (inputs.chlBack && !(env.chl > 0) && (j = inputs.chlBack.map[i]) >= 0 && inputs.chlBack.lag[j] !== 255
    && inputs.chlAgeDays * 24 + inputs.chlBack.lag[j] <= CHL_BACK_MAX_READ_H) {
    env.chlBack = inputs.chlBack.g.data[j];
    env.chlBackAgeDays = inputs.chlAgeDays + inputs.chlBack.lag[j] / 24;
  }
  if (inputs.edge && (j = inputs.edge.map[i]) >= 0) { const v = inputs.edge.g.data[j]; env.edge = v === 255 ? NaN : v / 100; }
  if (inputs.sarg && (j = inputs.sarg.map[i]) >= 0) env.sarg = inputs.sarg.halo[j];
  env.chlAgeDays = inputs.chlAgeDays;
  env.sstPrevF = hist.prevMap && (j = hist.prevMap[i]) >= 0 ? hist.prev.data[j] : NaN;
  env.sstDropF = hist.dropMap && (j = hist.dropMap[i]) >= 0 ? hist.drop[j] : NaN;
  env.redTide = redTide ? redTide[i] : 0;
  env.mullet = mullet ? mullet[i] : 0;
  return env;
}

// reefs inside a closed area that closes this fish this month (a Keys sanctuary preservation area
// all year, Western Dry Rocks Apr-Jul) are not candidates, so they neither lift nearby water nor get
// a ring. Cached per fish and set of areas shut, so a month change only rebuilds what differs.
function structIdx(sp, month) {
  const shut = new Set();
  if (CA) CA.areas.forEach((_, k) => { if (areaCloses(CA, k, sp.id, month)) shut.add(k); });
  const key = `${sp.id}|${[...shut].join(',')}`;
  if (!structCache.has(key)) structCache.set(key, buildStructIndex(C, sp, S, areaStruct ? (i) => shut.has(areaStruct[i]) : null));
  return structCache.get(key);
}

function score(msg) {
  const t0 = performance.now();
  const sps = msg.ids.map((id) => C.byId[id]).filter((sp) => sp && !sp.infoOnly);
  const n = GRID.width * GRID.height;
  const out = new Uint8Array(n), conf = new Uint8Array(n), best = new Uint8Array(n).fill(255);
  const fine = new Uint16Array(n); // unrounded score x100 (+ tie-break) for ordering Top spots
  const env = {};
  const idxs = sps.map((sp) => structIdx(sp, msg.month));
  // closedBy[s][k]: species s may not be fished in closed area k this month -> score stays 0
  const closedBy = sps.map((sp) => (CA ? CA.areas.map((_, k) => areaCloses(CA, k, sp.id, msg.month)) : []));
  for (let y = 0; y < GRID.height; y++) {
    for (let x = 0; x < GRID.width; x++) {
      const i = y * GRID.width + x;
      if (!(depthCell[i] > 0) || regionCell[i] < 0) continue;
      envAt(i, x, y, env);
      const k = areaCell[i];
      for (let s = 0; s < sps.length; s++) {
        if (k >= 0 && closedBy[s][k]) continue;
        const r = cellScore(sps[s], i, env, msg.month, idxs[s]);
        if (!r || !(r.score > 0)) continue;
        const f = Math.min(65535, Math.round(cellFine(r)));
        if (r.score > out[i] || (r.score === out[i] && f > fine[i])) { out[i] = Math.min(100, r.score); conf[i] = r.conf; best[i] = s; fine[i] = f; }
      }
    }
  }
  for (let i = 0; i < n; i++) if (out[i] < C.minScore) { out[i] = 0; best[i] = 255; fine[i] = 0; }
  // rings: a reef or wreck gets one only when it is a candidate for the fish that scores best
  // on its cell (never a no-take reef, never a wreck the fish doesn't use)
  const ring = new Uint8Array(S.n);
  idxs.forEach((idx, s) => {
    if (!idx) return;
    for (const k of idx.keep) {
      const x = Math.round((S.lon[k] - GRID.west) / GRID.step), y = Math.round((GRID.north - S.lat[k]) / GRID.step);
      if (x < 0 || y < 0 || x >= GRID.width || y >= GRID.height) continue;
      const i = y * GRID.width + x;
      if (inshore?.covers(sps[s].id, i)) { // the reef's own score, as on its card
        const v = inshore.detailAt(S.lon[k], S.lat[k], sps[s].id, msg.month)?.score || 0;
        if (v >= C.minScore && v > ring[k]) ring[k] = Math.min(100, v);
      } else if (best[i] === s && out[i] > ring[k]) ring[k] = out[i];
    }
  });
  postMessage({ type: 'scored', reqId: msg.reqId, score: out, conf, best, fine, ring, ids: sps.map((s) => s.id), ms: Math.round(performance.now() - t0) },
    [out.buffer, conf.buffer, best.buffer, fine.buffer, ring.buffer]);
}

// Top spots: move each listed spot onto the reef or wreck that earns its score, when the best
// fish there scores on structure and the reef is close (within about one cell).
const SNAP_NM = 0.6, SNAP_SLACK = 3; // nm, and how many points the reef may score under the cell it lifts
/** Can the pin for cell i go on the reef or wreck behind its score (r from evalCell)? The reef can sit just over the line in the
 *  next cell, and its card shows that cell's score. -> { b, score } with the reef's own score, or null: leave the pin where the
 *  score is, because the reef is closed to this fish, in inshore water (its own score), or more than 3 points worse. */
function onReef(sp, r, i, month) {
  const b = r?.structBest ?? -1;
  if (!(sp.w.struct > 0) || !(b >= 0) || r.structDist > SNAP_NM) return null;
  if (areaStruct[b] >= 0 && areaCloses(CA, areaStruct[b], sp.id, month)) return null;
  if (inshore?.ids.has(sp.id) && inshore.cellAt(S.lon[b], S.lat[b])) return null;
  const x = Math.round((S.lon[b] - GRID.west) / GRID.step), y = Math.round((GRID.north - S.lat[b]) / GRID.step), j = y * GRID.width + x;
  if (j === i) return { b, score: Math.min(100, r.score) };
  if (x < 0 || y < 0 || x >= GRID.width || y >= GRID.height || !(depthCell[j] > 0) || regionCell[j] < 0) return null;
  if (areaCell[j] >= 0 && areaCloses(CA, areaCell[j], sp.id, month)) return null;
  const own = evalCell(C, sp, envAt(j, x, y, {}), month, structIdx(sp, month), S);
  return own && own.score >= C.minScore && own.score >= r.score - SNAP_SLACK ? { b, score: Math.min(100, own.score) } : null;
}
function snap(msg) {
  const out = (msg.points || []).map((p) => {
    const x = Math.round((p.lon - GRID.west) / GRID.step), y = Math.round((GRID.north - p.lat) / GRID.step);
    if (x < 0 || y < 0 || x >= GRID.width || y >= GRID.height) return null;
    const i = y * GRID.width + x;
    const env = envAt(i, x, y, {});
    let bestR = null;
    // only the fish that won this spot (when Top spots says which), so the pin never moves onto another fish's reef
    const ids = p.fishId && msg.ids.includes(p.fishId) ? [p.fishId] : msg.ids;
    for (const id of ids) {
      const sp = C.byId[id];
      if (!sp || sp.infoOnly) continue;
      const k = areaCell[i];
      if (k >= 0 && areaCloses(CA, k, id, msg.month)) continue;
      if (inshore?.covers(id, i)) { // the best 200 m of this cell
        const b = inshore.bestIn(id, i, msg.month, true), d = b.score > 0 && inshore.detailAt(b.lon, b.lat, id, msg.month);
        if (d && (!bestR || b.score > bestR.score)) bestR = { score: b.score, pin: { lon: b.lon, lat: b.lat, name: '', label: inshore.shortReason(d) } };
        continue;
      }
      if (!(sp.w.struct > 0)) continue;
      const r = evalCell(C, sp, env, msg.month, structIdx(sp, msg.month), S, true);
      const on = onReef(sp, r, i, msg.month);
      if (on && (!bestR || r.score > bestR.score)) bestR = { score: r.score, pin: { lon: S.lon[on.b], lat: S.lat[on.b], name: S.names?.[on.b] || '', score: on.score } };
    }
    return bestR?.pin || null;
  });
  postMessage({ type: 'snapped', reqId: msg.reqId, points: out });
}

function explain(msg) {
  const x = Math.round((msg.lon - GRID.west) / GRID.step), y = Math.round((GRID.north - msg.lat) / GRID.step);
  if (x < 0 || y < 0 || x >= GRID.width || y >= GRID.height) return postMessage({ type: 'explained', reqId: msg.reqId, results: [], region: null });
  const i = y * GRID.width + x;
  const env = envAt(i, x, y, {});
  // date of the older chlorophyll image behind a cloud-gap fill (card note)
  if (env.chlBack > 0) {
    const lagH = inputs.chlBack.lag[inputs.chlBack.map[i]];
    env.chlBackDate = inputs.chlTime ? new Date(inputs.chlTime - lagH * 36e5).toISOString().slice(0, 10) : '';
  }
  const results = [];
  // the exact tap point first (a small no-take zone inside the cell), then the cell
  const kTap = CA ? areaIndexAt(CA, msg.lon, msg.lat) : -1;
  const k = kTap >= 0 ? kTap : areaCell[i];
  const closed = k >= 0 ? { name: CA.areas[k].name, text: CA.areas[k].text, cite: CA.areas[k].cite, ids: [] } : null;
  for (const id of msg.ids) {
    const sp = C.byId[id];
    if (!sp) continue;
    if (closed && areaCloses(CA, k, id, msg.month)) { closed.ids.push(id); continue; }
    const near = inshore?.ids.has(id) && inshore.cellAt(msg.lon, msg.lat); // the exact spot, as on the card
    if (near) {
      const d = inshore.detailAt(msg.lon, msg.lat, id, msg.month);
      if (d) results.push({ id, inshore: true, score: d.score, season: d.season, structName: '', structDist: Infinity });
      continue;
    }
    const r = evalCell(C, sp, env, msg.month, structIdx(sp, msg.month), S, true);
    if (r) results.push({ id, ...r, structName: r.structBest >= 0 ? S.names?.[r.structBest] || '' : '' });
  }
  results.sort((a, b) => b.score - a.score);
  postMessage({ type: 'explained', reqId: msg.reqId, results, closed, region: env.region >= 0 ? C.regions[env.region].id : null, env: { depth: env.depth, sstF: env.sstF, chl: env.chl } });
}

// Run by water from a start point, or from the closest of several (js/fishrank-engine.js), remembered per start.
const RUNS_KEPT = 3, runs = new Map(); // key -> { D, from }, last used at the end
function runFrom(starts, capNm) {
  const key = JSON.stringify([capNm, starts.map((s) => [s.lat, s.lon])]);
  let r = runs.get(key);
  if (r) runs.delete(key);
  else {
    const from = starts.length > 1 ? new Uint8Array(depthCell.length) : null;
    r = { D: waterRun(depthCell, starts, capNm, from), from };
  }
  runs.set(key, r);
  if (runs.size > RUNS_KEPT) runs.delete(runs.keys().next().value);
  return r;
}
// Top spots: the run to every cell (the page keeps its own copy)
function runField(msg) {
  const r = runFrom(msg.starts, msg.capNm), D = r.D.slice(), from = r.from ? r.from.slice() : null;
  postMessage({ type: 'run', reqId: msg.reqId, D, from }, from ? [D.buffer, from.buffer] : [D.buffer]);
}

// Fish to target now (js/fishrank.js): the best trip for each fish from one inlet, using the same scores
// and closed areas as the map: the shortest run to a spot about equal to the best in reach
// (js/close-calls.js). Only fish that make the map's cut (minScore) come back.
// limitNm: farthest run to consider (the boat's range check, js/boat.js), Infinity when it is off.
function rank(msg) {
  const t0 = performance.now();
  const { D } = runFrom([msg.start], MAX_RUN), env = {};
  const sps = msg.ids.map((id) => C.byId[id]).filter((sp) => sp && !sp.infoOnly).map((sp) => ({
    sp, p: runParams(sp.group), idx: structIdx(sp, msg.month),
    closed: CA ? CA.areas.map((_, k) => areaCloses(CA, k, sp.id, msg.month)) : [],
    near: new Map(), // whole score -> the closest cell with it
    best: 0, // highest score so far
  }));
  for (let y = 0; y < GRID.height; y++) for (let x = 0; x < GRID.width; x++) {
    const i = y * GRID.width + x, d = D[i];
    if (!(d <= MAX_RUN) || d > msg.limitNm || regionCell[i] < 0) continue;
    envAt(i, x, y, env);
    const k = areaCell[i];
    for (const s of sps) {
      if (d > s.p.maxRun || (k >= 0 && s.closed[k])) continue;
      // only the best score and those about equal to it matter: skip water that can't be one, or can't beat a closer spot (inshore water has its own scoring)
      const most = inshore?.covers(s.sp.id, i) ? 100 : scoreCeiling(C, s.sp, env, msg.month);
      if (most < s.best - CLOSE || (most <= s.best && s.near.get(s.best)?.run <= d)) continue;
      const r = cellScore(s.sp, i, env, msg.month, s.idx);
      if (!r || !(r.score >= C.minScore)) continue;
      const score = Math.min(100, r.score);
      if (score < s.best - CLOSE || s.near.get(score)?.run <= d) continue;
      if (STATE_WATERS_ONLY.has(s.sp.id) && !watersOf({ region: C.regions[env.region].id, lon: lonCol[x], lat: latRow[y], shore: shoreNm(depthCell, x, y) }).inState) continue;
      s.best = Math.max(s.best, score);
      s.near.set(score, { id: s.sp.id, group: s.sp.group, score, run: d, conf: r.conf, x, y, lon: lonCol[x], lat: latRow[y],
        season: s.sp.season[env.region][msg.month - 1] || 0, region: C.regions[env.region].id });
    }
  }
  const rows = sps.map((s) => {
    const all = [...s.near.values()], b = pickClose(all);
    if (!b) return null;
    // the pin and the number its card shows, on the reef or the best inshore water (as in snap)
    const best = s.best, i = b.y * GRID.width + b.x, bay = inshore?.covers(b.id, i) ? inshore.bestIn(b.id, i, msg.month, true) : null, reef = bay ? null : onReef(s.sp, evalCell(C, s.sp, envAt(i, b.x, b.y, env), msg.month, s.idx, S, true), i, msg.month);
    const on = reef && reef.score >= best - CLOSE ? reef : null; // a reef that isn't about equal to the best leaves the pin where the score is
    const pin = bay ? { lon: bay.lon, lat: bay.lat, spot: '' } : on ? { lon: S.lon[on.b], lat: S.lat[on.b], spot: S.names?.[on.b] || '', score: on.score } : { spot: '' };
    return { ...b, ...pin, depth: depthCell[i], best, shore: shoreNm(depthCell, b.x, b.y) };
  }).filter(Boolean);
  postMessage({ type: 'ranked', reqId: msg.reqId, rows, ms: Math.round(performance.now() - t0) });
}

// Day planner (js/dayplan.js): for each fish, the spot to run to from one inlet, the best-scoring spot in reach and other
// choices well apart from both. Same scores and closed areas as the map; the pick is the shortest run among those about equal to the best (js/close-calls.js).
const APART_NM = 3;
// msg.long: a fish caught in this area with nothing inside the usual run is looked for out to LONG_RUN too.
function daySpots(msg) {
  const home = regionOf(C, msg.start.lon, msg.start.lat);
  const rows = msg.ids.map((id) => C.byId[id]).filter((sp) => sp && !sp.infoOnly).map((sp) => {
    const usual = runParams(sp.group).maxRun, r = spotsWithin(msg, sp, usual, MAX_RUN);
    return msg.long && !r.spots.length && r.pastNm == null && LONG_GROUPS.has(sp.group) && localSeason(C, sp, home, msg.start.lon, msg.start.lat, msg.month) >= SEASON_GATE
      ? spotsWithin(msg, sp, LONG_RUN, LONG_RUN, coastSide(C.regions[home].id)) : r;
  });
  postMessage({ type: 'dayspots', reqId: msg.reqId, rows });
}
/** coast: set on a long run, to keep it to good water on this coast. weak: the best water it passed over, { score, run }. */
function spotsWithin(msg, sp, maxRun, field, coast = null) {
  let weak = null;
  const { D } = runFrom([msg.start], field), env = {};
  const idx = structIdx(sp, msg.month);
  const closed = CA ? CA.areas.map((_, k) => areaCloses(CA, k, sp.id, msg.month)) : [];
  const cells = [];
  let past = null; // nearest good spot that is past the limit (the boat's range, or how far you said you'll run)
  const farther = []; // and every good one past it
  for (let y = 0; y < GRID.height; y++) for (let x = 0; x < GRID.width; x++) {
    const i = y * GRID.width + x, d = D[i];
    if (!(d <= maxRun) || regionCell[i] < 0 || (areaCell[i] >= 0 && closed[areaCell[i]])) continue;
    const r = cellScore(sp, i, envAt(i, x, y, env), msg.month, idx);
    if (!r || !(r.score >= C.minScore)) continue;
    if (STATE_WATERS_ONLY.has(sp.id) && !watersOf({ region: C.regions[env.region].id, lon: lonCol[x], lat: latRow[y], shore: shoreNm(depthCell, x, y) }).inState) continue;
    if (coast) {
      const side = coastSide(C.regions[env.region].id);
      if (side !== coast && side !== 'keys') continue; // the water off the Keys is next door to both coasts
      if (r.score < LONG_MIN) { if (!(weak?.score >= r.score)) weak = { score: Math.round(r.score), run: d }; continue; }
    }
    if (d > msg.limitNm) { past = past == null ? d : Math.min(past, d); farther.push({ score: Math.min(100, r.score), run: d }); continue; }
    cells.push({ score: Math.min(100, r.score), run: d, x, y });
  }
  const away = (c, o) => Math.hypot((c.x - o.x) * Math.cos(latRow[o.y] * Math.PI / 180), c.y - o.y) * GRID.step * 60 >= APART_NM;
  const picks = [];
  const add = (c) => { if (c && picks.every((o) => away(c, o))) picks.push(c); };
  add(pickClose(cells));
  const top = cells.reduce((a, b) => (!a || b.score > a.score || (b.score === a.score && b.run < a.run) ? b : a), null);
  if (top) add(top);
  while (picks.length && picks.length < 4) {
    const next = pickClose(cells.filter((c) => picks.every((o) => away(c, o))));
    if (!next) break;
    picks.push(next);
  }
  const far = pickClose(farther); // the spot we'd pick if you ran farther
  return { id: sp.id, group: sp.group, weak, pastNm: past, far: far && { score: Math.round(far.score), run: far.run }, top: top && { score: top.score, run: top.run }, spots: picks.map((c) => {
    const i = c.y * GRID.width + c.x, e = envAt(i, c.x, c.y, {});
    if (inshore?.covers(sp.id, i)) {
      const b = inshore.bestIn(sp.id, i, msg.month, true), d = inshore.detailAt(b.lon, b.lat, sp.id, msg.month);
      return { score: Math.round(c.score), run: c.run, lon: b.lon, lat: b.lat, name: '', onReef: false, depth: Number.isFinite(d?.cell.depth) ? d.cell.depth : e.depth,
        region: C.regions[e.region].id, season: d?.season ?? 0, shore: shoreNm(depthCell, c.x, c.y) };
    }
    const r = evalCell(C, sp, e, msg.month, idx, S, true);
    // on the reef or wreck behind the score when it is close and open to this fish
    const reef = onReef(sp, r, i, msg.month), on = reef && reef.score >= Math.min(c.score, top.score - CLOSE) ? reef : null, b = on?.b;
    return { score: Math.round(on ? on.score : c.score), run: c.run, lon: on ? S.lon[b] : lonCol[c.x], lat: on ? S.lat[b] : latRow[c.y], name: on ? S.names?.[b] || '' : '', onReef: !!on,
      depth: e.depth, region: C.regions[e.region].id, season: sp.season[e.region][msg.month - 1] || 0, shore: shoreNm(depthCell, c.x, c.y) };
  }) };
}

// Rough miles by water between the stops of a day: nodes [{ lat, lon }] -> nm[i][j], null where no water route is found.
const LEG_CAP = 200;
function legs(msg) {
  const cell = (n) => {
    const x = Math.round((n.lon - GRID.west) / GRID.step), y = Math.round((GRID.north - n.lat) / GRID.step);
    return x >= 0 && y >= 0 && x < GRID.width && y < GRID.height ? y * GRID.width + x : -1;
  };
  const nm = msg.nodes.map(() => []);
  msg.nodes.forEach((a, i) => {
    if (i === msg.nodes.length - 1) return;
    const D = waterRun(depthCell, a, LEG_CAP);
    for (let j = i + 1; j < msg.nodes.length; j++) {
      const c = cell(msg.nodes[j]);
      let d = Infinity;
      // a point beside the shore can round onto land: take the nearest water cell around it
      if (c >= 0) for (let r = 0; r <= 3 && d === Infinity; r++) for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) d = Math.min(d, D[c + y * GRID.width + x] ?? Infinity);
      nm[i][j] = nm[j][i] = Number.isFinite(d) ? d : null;
    }
  });
  msg.nodes.forEach((_, i) => { nm[i][i] = 0; });
  postMessage({ type: 'legs', reqId: msg.reqId, nm });
}

const HANDLE = {
  inputs: (m) => { setInputs(m); postMessage({ type: 'inputs-ok', reqId: m.reqId }); },
  score, explain, snap, rank, dayspots: daySpots, legs, run: runField,
};
function handle(m) {
  try {
    if (m.type === 'init') { init(m); postMessage({ type: 'ready' }); return; }
    if (m.ids) inshore?.refreshTideNow(m.month);
    HANDLE[m.type]?.(m);
  } catch (err) {
    postMessage({ type: 'error', reqId: m.reqId, message: String(err && err.stack || err) });
  }
}
// One at a time and in order: inshore water is read from a file the first time an inshore fish needs it.
let queue = null;
onmessage = (e) => {
  const m = e.data;
  if (!inshore) return handle(m);
  queue = (queue || Promise.resolve()).then(() => (m.ids ? readyInshore(m.ids, m.start || (m.type === 'explain' ? m : null)) : null)).catch(() => {}).then(() => handle(m));
};
