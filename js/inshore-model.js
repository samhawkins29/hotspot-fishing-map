// Inshore scoring: every ~200 m cell of bay, river and beach water, on mapped habitat, chart depth, season, water
// temperature and tide. No map and no page here, so both the inshore layer and card (js/inshore.js) and the hot spot
// worker (js/hotspot-worker.js) use the same numbers: one spot, one score. How it works: docs/SCORING.md, "Inshore species".
//
// const m = createInshoreModel({ index, R, C, CA, base, now, maxTiles });
//   index, R: data/inshore/index.json and data/inshore-rules.json (R.survey: data/inshore-survey.json, optional); C, CA: compiled rules and closed areas
//   base: where data/ is; now: () => ms (checks only); maxTiles: decoded tiles to keep
// m.setInputs({ sst, modInputs, tides }) before scoring; m.refreshTideNow(month) when the clock or month moves.
import { GRID, regionOf, localTier, trap, seasonWeight, SEASON_GATE, SLOW_MONTH_MAX, wrongWater, rareOut } from './hotspot-engine.js';
import { TOP_SCORE, UNSEEN_MAX, OLD_MAX, RARE_MAX, isOld, weakestMax, sourceMax, holdScore } from './score-scale.js';
import { areaIndexAt, areaCloses } from './closed-areas.js';
import { compileInshoreSurvey, netWater, withCatches, unprovenScore } from './inshore-survey.js';
import { modMult, capExtras, redTideMask, maskAt, sstHistoryFields } from './modifiers.js';

export const FEATURES = ['seagrass', 'oyster', 'marsh_edge', 'docks', 'bridges', 'hard_structure', 'inlet', 'channel_edge'];
export const FEATURE_LABEL = {
  seagrass: 'seagrass', oyster: 'oyster bar', marsh_edge: 'marsh or mangrove edge', docks: 'docks',
  bridges: 'bridge', hard_structure: 'jetty, rocks or seawall', inlet: 'inlet', channel_edge: 'drop-off',
};
// distances are between ~200 m cell centers, so a feature in the next cell over is
// about 200 m away even when it touches this cell: count from the near cell edge
const CELL_EDGE_M = 150;

/** Habitat score (0..1) and parts for one cell. cell = { depth ft|NaN, grass 0..2, d: {feature: meters} } */
export function habitatScore(R, spRule, month, cold, cell, region = null) {
  const p = seasonalParams(spRule, month, cold, region);
  const terms = [];
  for (const f of FEATURES) {
    const a = p.affinity[f] || 0;
    if (!(a > 0)) continue;
    const fr = R.features[f];
    const d = cell.d[f];
    let k = 0;
    if (f === 'seagrass' && cell.grass > 0) k = (spRule.seagrass_inside || {})[cell.grass === 2 ? 'dense' : 'patchy'] ?? 1;
    else if (Number.isFinite(d) && d <= fr.max_effect_m) k = Math.exp(-Math.max(0, d - CELL_EDGE_M) / fr.distance_scale_m);
    if (k > 0) terms.push({ f, v: a * k, d, inside: f === 'seagrass' && cell.grass > 0 });
  }
  if (terms.length > 1) terms.sort((x, y) => y.v - x.v);
  // best feature counts most, but where two or three habitats meet (grass by a drop-off,
  // oysters by a marsh point) the spot is better than either alone
  const H = terms.length ? 0.55 * terms[0].v + 0.3 * (terms[1]?.v || 0) + 0.15 * (terms[2]?.v || 0) : 0;
  // scaled so the best possible mix of habitat for this fish this month scores 1
  const Hn = p.Hmax > 0 ? Math.min(1, H / p.Hmax) : 0;
  const depthR = Number.isFinite(cell.depth) ? trap(cell.depth, p.depth, 0) : 0.5;
  // some fish crowd toward the inlet at times (winter spawning runs): full credit within near_m
  // of an inlet, fading to floor at far_m and beyond
  let pull = 1;
  if (p.inletPull) {
    const { near_m: n0, far_m: f0, floor } = p.inletPull;
    const d = Number.isFinite(cell.d.inlet) ? cell.d.inlet : f0;
    pull = d <= n0 ? 1 : d >= f0 ? floor : 1 - (1 - floor) * (d - n0) / (f0 - n0);
  }
  const hab = Hn * (0.25 + 0.75 * depthR) * pull;
  return { hab, max: habitatMax(Hn * pull, depthR, Number.isFinite(cell.depth)), H: Hn, depthR, pull, terms, params: p };
}

// highest score with this habitat mix and depth fit (js/score-scale.js); no chart depth can't count as the right depth
const habitatMax = (H, depthR, charted) => Math.min(weakestMax(H), charted ? weakestMax(depthR) : UNSEEN_MAX);
/** Water temperature nobody could read: neutral, so it never beats measured, merely fair water. */
const TEMP_UNSEEN = 0.6;

/** Ranking tie-break for Top spots only (0..1, never shown): habitats this fish uses within ~300 m,
 *  nearness to a drop-off, and how close the chart depth sits to the middle of the fish's best band.
 *  Many cells reach full habitat credit with the same chart depth band, so without this the
 *  top spots tied on score and reason (Dec 2026 review). p = seasonalParams(...). */
export function tieBreak(p, cell) {
  let n = 0, tot = 0;
  for (const f of FEATURES) {
    if (f === 'inlet' || !((p.affinity[f] || 0) >= 0.3)) continue;
    tot++;
    if ((f === 'seagrass' && cell.grass > 0) || cell.d[f] <= 300) n++;
  }
  const habN = tot ? n / tot : 0;
  const ce = cell.d.channel_edge;
  const ch = Number.isFinite(ce) ? Math.exp(-Math.max(0, ce - CELL_EDGE_M) / 300) : 0;
  const mid = (p.depth.opt_min + p.depth.opt_max) / 2, half = Math.max(1, (p.depth.opt_max - p.depth.opt_min) / 2);
  const dep = Number.isFinite(cell.depth) ? Math.max(0, 1 - Math.abs(cell.depth - mid) / (2 * half)) : 0.3;
  return Math.min(0.999, 0.45 * habN + 0.3 * ch + 0.25 * dep);
}

/** Inshore cells with no chart depth that were added only because they sit on a mapped seagrass
 *  bed or oyster bar (tools/build_inshore.py): shallow flats. The other unknown-depth cells are
 *  charted river and canal areas with no depth area. */
export const unknownIsFlat = (cell) => !Number.isFinite(cell.depth) && (cell.grass > 0 || cell.d.oyster === 0);

/** Stage of one tide station at time `now` (ms): { falling, p (0..1 through this half-cycle),
 *  next: Date of the next high or low, nextKind 'high'|'low' } or null outside the predictions. */
export function stationStage(base, events, now) {
  if (!Number.isFinite(base) || !events?.length) return null;
  const t = now / 60000 - base;
  const i = events.findIndex((e) => e[0] > t);
  if (i <= 0) return null;
  const a = events[i - 1], b = events[i];
  return { falling: a[2] === 1, p: Math.max(0, Math.min(1, (t - a[0]) / (b[0] - a[0]))), next: new Date((base + b[0]) * 60000), nextKind: b[2] === 1 ? 'high' : 'low' };
}

/** Where a cell sits between the low-tide side (channel edges, creek mouths, holes) and the
 *  high-tide side (marsh edges, oyster bars, grass flats). Returns the signed position T (-1..1)
 *  for the stage: > 0 = this stage favors the cell. Estimates (docs/SCORING.md, Tide). */
export function tidePosition(R, cell, falling) {
  const fr = R.features;
  const ker = (f) => {
    const d = cell.d[f];
    return Number.isFinite(d) && d <= fr[f].max_effect_m ? Math.exp(-Math.max(0, d - CELL_EDGE_M) / fr[f].distance_scale_m) : 0;
  };
  const kChan = ker('channel_edge'), kMarsh = ker('marsh_edge'), kOy = ker('oyster');
  const dep = cell.depth;
  // shallow: 1 at 4 ft or less, 0 at 10 ft or more; unknown depth: flats added for habitat count as shallow
  const shallow = Number.isFinite(dep) ? Math.max(0, Math.min(1, (10 - dep) / 6)) : unknownIsFlat(cell) ? 1 : 0.5;
  const hole = Number.isFinite(dep) ? Math.max(0, Math.min(1, (dep - 5) / 7)) : 0; // 5 ft -> 0, 12 ft+ -> 1
  const F = Math.max(kMarsh, kOy, cell.grass > 0 ? 1 : 0) * shallow;
  const D = Math.max(kChan, hole);
  const M = Math.min(kMarsh, kChan); // creek mouth: marsh edge right on a drop-off
  const T = falling ? Math.max(D, M) - F * (1 - D) : F - D * (1 - F);
  return Math.max(-1, Math.min(1, T));
}

/** Tide multiplier for one species at one cell given a station stage (or null). */
export function tideMult(R, id, st, cell) {
  const tp = R.tide, sp = tp?.species?.[id];
  if (!st || !sp || !(sp.amp > 0)) return 1;
  const amp = Math.min(sp.amp, tp.max_effect ?? 0.15);
  const w = 0.4 + 0.6 * st.p;
  return 1 + amp * w * tidePosition(R, cell, st.falling);
}

/** Compile restricted areas (no entering, anchoring or fishing; GeoJSON features with Polygon or
 *  MultiPolygon geometry) into rings with bounding boxes. Returns (lon, lat) => feature properties or null. */
export function restrictedLookup(features = []) {
  const areas = features.map((f) => {
    const g = f.geometry || {};
    const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (const p of polys) for (const [x, y] of p[0]) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
    return { polys, bbox: [w, s, e, n], props: f.properties || {} };
  }).filter((a) => a.polys.length);
  const inRing = (x, y, ring) => {
    let inside = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i], [xj, yj] = ring[j];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
    return inside;
  };
  return (x, y) => {
    for (const a of areas) {
      const [w, s, e, n] = a.bbox;
      if (x < w || x > e || y < s || y > n) continue;
      for (const p of a.polys) if (inRing(x, y, p[0]) && !p.slice(1).some((h) => inRing(x, y, h))) return a.props;
    }
    return null;
  };
}

/** Affinity, depth and the reason text for this month (later seasonal entries override earlier ones). */
const paramCache = new WeakMap();
export function seasonalParams(spRule, month, cold, region = null) {
  const m = cold ? 1 : month;
  let byM = paramCache.get(spRule);
  if (!byM) paramCache.set(spRule, (byM = new Map()));
  const key = `${region}|${m}`;
  if (!byM.has(key)) byM.set(key, buildParams(spRule, m, region));
  return byM.get(key);
}
function buildParams(spRule, m, region) {
  const affinity = { ...spRule.affinity };
  let depth = { ...spRule.depth_ft };
  let why = [];
  let inletPull = null;
  for (const e of spRule.seasonal || []) {
    if (!e.months.includes(m)) continue;
    if (region && e.regions && !e.regions.includes(region)) continue; // some patterns are regional
    Object.assign(affinity, e.affinity_override || {});
    if (e.depth_ft_override) depth = { ...depth, ...e.depth_ft_override };
    if (e.inlet_pull !== undefined) inletPull = e.inlet_pull; // null switches it off again
    if (e.replace_why) why = []; // a local pattern can replace the statewide wording
    if (e.why) why.push(e.why);
  }
  const aff = FEATURES.map((f) => affinity[f] || 0).sort((x, y) => y - x);
  const Hmax = 0.55 * aff[0] + 0.3 * aff[1] + 0.15 * aff[2];
  return { affinity, depth: { min: depth.min, opt_min: depth.opt_min, opt_max: depth.opt_max, max: depth.max }, why, Hmax, inletPull };
}

export function createInshoreModel({ index, R, C, CA, base = 'data/', now = () => Date.now(), maxTiles = 20 }) {
  const G = index.grid;
  const CH = Object.fromEntries(index.channels.map((c, i) => [c, i]));
  const unit = index.dist_unit_m;
  const ids = new Set(Object.keys(R.species).filter((id) => C.byId[id]));
  const tiles = new Map(); // key -> Promise<tile>
  const restrictedAt = restrictedLookup(R.restricted_areas || []);
  const survey = compileInshoreSurvey(R.survey); // where FWC nets caught each fish
  let sstGrid = null, sstOld = false;
  let prevGrid = null, rtMask = null; // written modifiers: yesterday's SST, red tide bloom footprint
  const prevCache = new Map();
  const MULLET_INLET_M = 3704; // fall mullet run: within ~2 nm of an inlet or pass
  const sstCache = new Map();
  const nowMs = now;
  // tide stage (NOAA CO-OPS high/low predictions): stations, the stage of each at the time in use
  // (null = no tide effect: no data, or the map shows another month), and a key for the score cache
  let tideData = null, tideNow = null, tideSig = '';
  const TIDE_NM = R.tide?.max_station_nm ?? 20;

  // ---- tiles ----
  function loadTile(t) {
    const key = t.f;
    if (!tiles.has(key)) {
      tiles.set(key, fetch(base + 'inshore/' + t.f).then((r) => {
        if (!r.ok) throw new Error(`${t.f}: ${r.status}`);
        return r.arrayBuffer();
      }).then((buf) => { const v = decodeTile(t, buf); p.resolved = v; return v; }).catch((e) => { tiles.delete(key); throw e; }));
      const p = tiles.get(key);
    }
    return tiles.get(key);
  }
  function decodeTile(t, buf) {
    const dv = new DataView(buf);
    const R_ = dv.getUint32(0, true), N = dv.getUint32(4, true);
    // tile-local column/row per cell (Uint16 keeps memory low on a tablet)
    const lx = new Uint16Array(N), ly = new Uint16Array(N);
    const runs = new Uint16Array(R_ * 3), runStart = new Uint32Array(R_), rowRun = new Int32Array(G.tile + 1).fill(-1);
    let k = 0;
    for (let r = 0; r < R_; r++) {
      const o = 8 + r * 6;
      const row = dv.getUint16(o, true), c0 = dv.getUint16(o + 2, true), n = dv.getUint16(o + 4, true);
      runs[r * 3] = row; runs[r * 3 + 1] = c0; runs[r * 3 + 2] = n; runStart[r] = k;
      if (rowRun[row] < 0) rowRun[row] = r;
      for (let j = 0; j < n; j++) { lx[k] = c0 + j; ly[k] = row; k++; }
    }
    const off = 8 + R_ * 6;
    const planes = index.channels.map((_, i) => new Uint8Array(buf, off + i * N, N));
    const ox = t.tx * G.tile, oy = t.ty * G.tile;
    /** cell index for global grid x/y, or -1 */
    const find = (gx, gy) => {
      const row = gy - oy, col = gx - ox;
      if (row < 0 || row >= G.tile || col < 0 || col >= G.tile) return -1;
      for (let r = rowRun[row]; r >= 0 && r < R_ && runs[r * 3] === row; r++) {
        const c0 = runs[r * 3 + 1];
        if (col >= c0 && col < c0 + runs[r * 3 + 2]) return runStart[r] + col - c0;
      }
      return -1;
    };
    return { t, N, ox, oy, lx, ly, planes, find, scored: new Map() };
  }
  // keep at most maxTiles decoded tiles; drop the least recently used
  function touch(key) {
    const p = tiles.get(key);
    if (!p) return;
    tiles.delete(key); tiles.set(key, p);
    while (tiles.size > maxTiles) tiles.delete(tiles.keys().next().value);
  }
  const tilesIn = (w, s, e, n) => index.tiles.filter((t) => t.bbox[0] < e && t.bbox[2] > w && t.bbox[1] < n && t.bbox[3] > s);

  const featCh = FEATURES.map((f) => CH[f]), featUnit = FEATURES.map((f) => unit[f]);
  /** Depth, grass and distances of one cell. `into`: a cell to fill again, when going through a whole tile. */
  function cellOf(tile, i, into = { depth: NaN, grass: 0, d: {} }) {
    const pl = tile.planes, dq = pl[CH.depth][i], d = into.d;
    for (let k = 0; k < FEATURES.length; k++) {
      const v = pl[featCh[k]][i];
      d[FEATURES[k]] = v === 255 ? Infinity : v * featUnit[k];
    }
    into.depth = dq === 255 ? NaN : dq / 4; into.grass = pl[CH.grass][i];
    return into;
  }
  const lonOf = (gx) => G.west + (gx + 0.5) * G.step;
  const latOf = (gy) => G.north - (gy + 0.5) * G.step;

  // ---- water temperature near the coast: nearest satellite reading within ~15 km ----
  function sstNear(lon, lat, g = sstGrid, cache = sstCache) {
    if (!g) return NaN;
    // looked up from the middle of a 0.02 degree square, so the answer never depends on which cell asked first
    const kx = Math.round(lon * 50), ky = Math.round(lat * 50), key = `${kx},${ky}`;
    if (cache.has(key)) return cache.get(key);
    lon = kx / 50; lat = ky / 50;
    const dx = (g.east - g.west) / (g.width - 1), dy = (g.north - g.south) / (g.height - 1);
    const cx = Math.round((lon - g.west) / dx), cy = Math.round((g.north - lat) / dy);
    const rMax = Math.ceil(0.15 / dx);
    let v = NaN;
    outer: for (let r = 0; r <= rMax; r++) {
      let best = NaN, bd = Infinity;
      for (let yy = cy - r; yy <= cy + r; yy++) for (let xx = cx - r; xx <= cx + r; xx++) {
        if (Math.max(Math.abs(xx - cx), Math.abs(yy - cy)) !== r) continue;
        if (xx < 0 || yy < 0 || xx >= g.width || yy >= g.height) continue;
        const s = g.data[yy * g.width + xx];
        if (Number.isFinite(s)) { const dd = (xx - cx) ** 2 + (yy - cy) ** 2; if (dd < bd) { bd = dd; best = s; } }
      }
      if (Number.isFinite(best)) { v = best; break outer; }
    }
    cache.set(key, v);
    return v;
  }

  // ---- tide ----
  /** Index of the nearest tide station within TIDE_NM of a place, or -1. */
  function nearestStation(lon, lat, among = null) {
    const st = tideData?.stations;
    if (!st?.length) return -1;
    const cos = Math.cos(lat * Math.PI / 180);
    let best = -1, bd = TIDE_NM;
    for (let j = 0, n = among ? among.length : st.length; j < n; j++) {
      const s = among ? among[j] : j, d = Math.hypot((st[s].lon - lon) * cos, st[s].lat - lat) * 60;
      if (d <= bd) { bd = d; best = s; }
    }
    return best;
  }
  /** Stations that could be the nearest one for any place within `slack` nm of here. */
  function stationsNear(lon, lat, slack) {
    const cos = Math.cos(lat * Math.PI / 180);
    const d = tideData.stations.map((q) => Math.hypot((q.lon - lon) * cos, q.lat - lat) * 60), min = Math.min(...d);
    return d.flatMap((v, s) => (v <= Math.min(min, TIDE_NM) + 2 * slack ? [s] : []));
  }
  /** Stage of every station now, only when the map's month is this month (the tide is a today thing). */
  function refreshTideNow(month) {
    const now = nowMs();
    if (!tideData?.stations?.length || month !== new Date(now).getMonth() + 1) { tideNow = null; tideSig = ''; return; }
    tideNow = tideData.stations.map((s) => stationStage(tideData.base, s.e, now));
    // rescore when a station turns or moves a fifth of the way through its half-cycle
    tideSig = tideNow.map((t) => (t ? (t.falling ? 'f' : 'r') + Math.floor(t.p * 5) : '-')).join('');
  }
  const tideFor = (si) => (tideNow && si >= 0 ? tideNow[si] : null);

  // ---- scoring ----
  // habitatScore() for a whole tile: the tiles keep each distance and depth as one byte, so every value is worked out once per
  // fish, month and region and then looked up. Same numbers, about ten times faster. -> (tile, cell index) => { hab, max }
  const fastHab = new WeakMap();
  function habitatOf(spRule, month, cold, region) {
    const p = seasonalParams(spRule, month, cold, region);
    if (fastHab.has(p)) return fastHab.get(p);
    const table = (fn) => Float64Array.from({ length: 256 }, (_, q) => fn(q));
    const used = FEATURES.filter((f) => p.affinity[f] > 0);
    const kernel = used.map((f) => table((q) => {
      const d = q === 255 ? Infinity : q * unit[f], fr = R.features[f];
      return Number.isFinite(d) && d <= fr.max_effect_m ? p.affinity[f] * Math.exp(-Math.max(0, d - CELL_EDGE_M) / fr.distance_scale_m) : 0;
    }));
    const grassAt = used.indexOf('seagrass'), inside = spRule.seagrass_inside || {};
    const onGrass = grassAt < 0 ? null : [0, p.affinity.seagrass * (inside.patchy ?? 1), p.affinity.seagrass * (inside.dense ?? 1)];
    const depthK = table((q) => 0.25 + 0.75 * (q === 255 ? 0.5 : trap(q / 4, p.depth, 0)));
    const pull = table((q) => {
      if (!p.inletPull) return 1;
      const { near_m: n0, far_m: f0, floor } = p.inletPull, d = q === 255 ? f0 : q * unit.inlet;
      return d <= n0 ? 1 : d >= f0 ? floor : 1 - (1 - floor) * (d - n0) / (f0 - n0);
    });
    const chans = used.map((f) => CH[f]), n = used.length;
    const depthMax = table((q) => (q === 255 ? UNSEEN_MAX : weakestMax(trap(q / 4, p.depth, 0))));
    const out = { hab: 0, max: 0 }; // filled again for every cell
    const fn = (planes, i) => {
      let a = 0, b = 0, c = 0; // the three habitats that count most
      const g = planes[CH.grass][i];
      for (let k = 0; k < n; k++) {
        const v = k === grassAt && g > 0 ? onGrass[g === 2 ? 2 : 1] : kernel[k][planes[chans[k]][i]];
        if (v > a) { c = b; b = a; a = v; } else if (v > b) { c = b; b = v; } else if (v > c) c = v;
      }
      const H = 0.55 * a + 0.3 * b + 0.15 * c;
      const near = (p.Hmax > 0 ? Math.min(1, H / p.Hmax) : 0) * pull[planes[CH.inlet][i]];
      out.hab = near * depthK[planes[CH.depth][i]];
      out.max = Math.min(weakestMax(near), depthMax[planes[CH.depth][i]]);
      return out;
    };
    fastHab.set(p, fn);
    return fn;
  }

  function evalCell(sp, spRule, month, lon, lat, cell, detail = false, pre = null) {
    // federal restricted areas (e.g. Naval Station Mayport): never a hot spot
    if (pre ? pre.blocked : restrictedAt(lon, lat)) return null;
    const ak = pre ? pre.area : areaIndexAt(CA, lon, lat);
    if (ak >= 0 && areaCloses(CA, ak, sp.id, month)) return null;
    const reg = pre ? pre.reg : regionOf(C, lon, lat);
    // cells outside every scoring region (Georgia, Alabama, inland river tiles) have no season: skip them
    // instead of throwing, which used to stop every inshore cell in view from drawing
    if (reg == null || !sp.season?.[reg]) return null;
    if (wrongWater(C, sp, reg, lon, lat)) return null;
    // fish nobody catches around here (rules regional_species "rare") get no inshore hot spots
    if (!localTier(C, sp, reg, lon, lat)) return null;
    // inshore-only season by region (e.g. most flounder leave the creeks for the ocean in winter
    // while the offshore layer still shows them), else the rules-file season
    const season = (spRule.season_by_region?.[C.regions[reg]?.id]?.[month - 1] ?? sp.season[reg]?.[month - 1]) || 0;
    if (season <= 0) return null;
    const sstF = pre ? pre.sstF : sstNear(lon, lat);
    const sstC = Number.isFinite(sstF) ? (sstF - 32) * 5 / 9 : NaN;
    let temp = 1, tempFit = 1; // fish with no temperature range in the rules: not held against the spot
    // optional inshore temperature band (°F) by region: e.g. NE Florida trout feed in 55°F creeks
    // once they are on their winter holes, so the statewide grass-flat optimum is too warm there
    const bandF = spRule.sst_f_by_region?.[C.regions[reg]?.id];
    if (sp.sst && Number.isFinite(sstC)) {
      if (sp.lethal != null && sstC <= sp.lethal) temp = 0.3; // cold stress: fish crowd into deep refuges, do not target
      else temp = 0.35 + 0.65 * (tempFit = bandF ? trap(sstF, bandF, 0) : trap(sstC, sp.sst, 0));
    } else if (sp.sst) temp = 0.35 + 0.65 * TEMP_UNSEEN;
    const cold = spRule.cold_trigger_f != null && Number.isFinite(sstF) && sstF < spRule.cold_trigger_f;
    const h = pre ? pre.habitat(reg, cold)(pre.tile.planes, pre.i) : habitatScore(R, spRule, month, cold, cell, C.regions[reg].id);
    if (pre) { // most of a tile is water with nothing for this fish: done
      if (!(h.hab > 0)) return 0;
      if (sp.mod || (tideNow && R.tide?.species?.[sp.id]?.amp > 0)) cell = cellOf(pre.tile, pre.i, pre.cell);
    }
    // where FWC nets caught this fish (js/inshore-survey.js) counts next to the habitat
    const netted = survey && (pre ? netWater(unit.bridges * pre.tile.planes[CH.bridges][pre.i], pre.tile.planes[CH.depth][pre.i] === 255 ? NaN : pre.tile.planes[CH.depth][pre.i] / 4) : netWater(cell.d.bridges, cell.depth));
    const sv = netted ? survey.read(sp.id, pre ? pre.sv : survey.at(lon, lat), C.regions[reg].id) : null;
    const { hab, max: habMax, proven } = withCatches(h.hab, h.max, sv);
    // written modifiers (js/modifiers.js): tarpon arrival, 2-day cold stress, red tide, fall mullet run
    const ctx = { region: reg, sstF, sstPrevF: pre ? pre.sstPrevF : sstNear(lon, lat, prevGrid, prevCache),
      redTide: pre ? pre.rt : maskAt(rtMask, GRID, lon, lat), mullet: !!cell && cell.d.inlet <= MULLET_INLET_M,
      unknownShallow: !!cell && unknownIsFlat(cell) };
    const mo = detail ? { notes: [], cold: false } : null;
    // tide stage at the nearest station (within ~20 nm): +-15% at most, inside the extras cap
    const si = pre ? pre.ts : (tideNow ? nearestStation(lon, lat) : -1);
    const tst = tideFor(si);
    const tideK = cell ? tideMult(R, sp.id, tst, cell) : 1;
    // extras capped at +-30% like offshore; a lasting cold snap on an open flat (0) stays a gate
    const modK = capExtras(modMult(C.mods, sp, ctx, month, sstC, cell?.depth, C.coldRefugeFt, mo) * tideK);
    // season: from 0.4 up the shared gentle weight (habitat ranks spots, slow months still show);
    // under 0.4 the old faint multiplier, so out-of-season water reads as cold blue
    const seasonK = season >= SEASON_GATE ? seasonWeight(season) : season;
    // the lowest limit wins: habitat, chart depth, water temperature, how well sourced the fish's values are
    // past state waters, a fish boats catch closer in is fair at best, as offshore
    const held = rareOut(C, sp, reg, month, Infinity, lon, lat);
    const rare = held && (held.fair <= 1 || (cell || cellOf(pre.tile, pre.i, pre.cell)).depth >= held.fair) ? held : null;
    const max = Math.floor(Math.min(rare ? RARE_MAX : TOP_SCORE, habMax, sp.sourceMax, sp.sst ? (Number.isFinite(sstC) ? Math.min(weakestMax(tempFit), sstOld ? OLD_MAX : TOP_SCORE) : UNSEEN_MAX) : TOP_SCORE) + 1e-9);
    // slow month (0.4 to under 0.6) tops out at 74 like offshore, never "very good"
    // the season and any penalty take their share after the limit, as offshore
    const raw = 100 * hab * temp * Math.max(1, modK);
    const fit = Math.min(raw, max), score = holdScore((proven ? fit : unprovenScore(fit)) * seasonK * Math.min(1, modK),
      season >= SEASON_GATE && season < 0.6 ? SLOW_MONTH_MAX : TOP_SCORE);
    if (!detail) return score;
    const lethal = sp.lethal != null && Number.isFinite(sstC) && sstC <= sp.lethal;
    const tide = tideK !== 1 ? { k: tideK, falling: tst.falling, next: tst.next, nextKind: tst.nextKind, station: tideData.stations[si] } : null;
    return { score, season, temp, sstF, cold, region: C.regions[reg].id, lethal, modK, coldStress: mo.cold, tide,
      rare: raw > max && max === RARE_MAX ? rare : null, // only when it decided the score
      notes: mo.notes.filter((n) => !(lethal && n.id === 'cold')), ...h, catches: sv, catchYears: survey?.years };
  }

  function scoreTile(tile, id, month) {
    const key = `${id}|${month}|${sstGrid ? 1 : 0}|${R.tide?.species?.[id]?.amp > 0 ? tideSig : ''}`;
    if (tile.scored.has(key)) return tile.scored.get(key);
    const sp = C.byId[id], spRule = R.species[id];
    const out = new Uint8Array(tile.N);
    // region and nearby water temperature per cell, worked out once per tile (and per SST image)
    if (!tile.reg) {
      tile.reg = new Uint8Array(tile.N);
      for (let i = 0; i < tile.N; i++) tile.reg[i] = regionOf(C, lonOf(tile.ox + tile.lx[i]), latOf(tile.oy + tile.ly[i]));
    }
    if (tile.sstFor !== sstGrid) {
      tile.sst = new Float32Array(tile.N);
      for (let i = 0; i < tile.N; i++) tile.sst[i] = sstNear(lonOf(tile.ox + tile.lx[i]), latOf(tile.oy + tile.ly[i]));
      tile.sstFor = sstGrid;
    }
    if (!tile.blocked) {
      tile.blocked = new Uint8Array(tile.N);
      tile.area = new Int16Array(tile.N); // more than 127 closed areas
      for (let i = 0; i < tile.N; i++) {
        const lon = lonOf(tile.ox + tile.lx[i]), lat = latOf(tile.oy + tile.ly[i]);
        tile.blocked[i] = restrictedAt(lon, lat) ? 1 : 0;
        tile.area[i] = areaIndexAt(CA, lon, lat);
      }
    }
    if (tile.modFor !== prevGrid || tile.rtFor !== rtMask) {
      tile.sstPrev = new Float32Array(tile.N).fill(NaN);
      tile.rt = new Uint8Array(tile.N);
      for (let i = 0; i < tile.N; i++) {
        const lon = lonOf(tile.ox + tile.lx[i]), lat = latOf(tile.oy + tile.ly[i]);
        if (prevGrid) tile.sstPrev[i] = sstNear(lon, lat, prevGrid, prevCache);
        if (rtMask) tile.rt[i] = maskAt(rtMask, GRID, lon, lat);
      }
      tile.modFor = prevGrid; tile.rtFor = rtMask;
    }
    if (tideNow && tile.tideFor !== tideData) {
      tile.ts = new Int16Array(tile.N);
      const near = new Map(); // only the stations that can be nearest anywhere in a block of cells
      for (let i = 0; i < tile.N; i++) {
        const lon = lonOf(tile.ox + tile.lx[i]), lat = latOf(tile.oy + tile.ly[i]), bk = (tile.ly[i] >> 4) * 1000 + (tile.lx[i] >> 4);
        if (!near.has(bk)) near.set(bk, stationsNear(lon, lat, 17 * 1.5 * G.step * 60));
        tile.ts[i] = nearestStation(lon, lat, near.get(bk));
      }
      tile.tideFor = tideData;
    }
    if (survey && !tile.sv) {
      tile.sv = new Int32Array(tile.N);
      for (let i = 0; i < tile.N; i++) tile.sv[i] = survey.at(lonOf(tile.ox + tile.lx[i]), latOf(tile.oy + tile.ly[i]));
    }
    const pre = { reg: 0, sv: -1, sstF: NaN, sstPrevF: NaN, rt: 0, blocked: 0, area: -1, ts: -1, tile, i: 0, cell: { depth: NaN, grass: 0, d: {} } };
    const byReg = []; // habitat tables by region, warm and cold
    pre.habitat = (reg, cold) => (byReg[reg * 2 + (cold ? 1 : 0)] ??= habitatOf(spRule, month, cold, C.regions[reg].id));
    for (let i = 0; i < tile.N; i++) {
      pre.reg = tile.reg[i]; pre.sstF = tile.sst[i]; pre.sstPrevF = tile.sstPrev[i]; pre.rt = tile.rt[i]; pre.blocked = tile.blocked[i]; pre.area = tile.area[i];
      if (survey) pre.sv = tile.sv[i];
      pre.ts = tideNow ? tile.ts[i] : -1; pre.i = i;
      const s = evalCell(sp, spRule, month, lonOf(tile.ox + tile.lx[i]), latOf(tile.oy + tile.ly[i]), null, false, pre);
      out[i] = s == null ? 0 : Math.min(100, s);
    }
    tile.scored.set(key, out);
    return out;
  }

  /** Tie-break (0..1) for the cell at grid x/y for a fish, from cached tile data; 0 if not loaded. */
  function fineAt(gx, gy, id, month) {
    const c = cellAt(lonOf(gx), latOf(gy));
    if (!c || !c.tile.reg) return 0;
    const spRule = R.species[id], reg = C.regions[c.tile.reg[c.i]];
    if (!spRule || !reg) return 0;
    const sstF = c.tile.sst ? c.tile.sst[c.i] : NaN;
    const cold = spRule.cold_trigger_f != null && Number.isFinite(sstF) && sstF < spRule.cold_trigger_f;
    return tieBreak(seasonalParams(spRule, month, cold, reg.id), cellOf(c.tile, c.i));
  }

  function cellAt(lon, lat) {
    const gx = Math.floor((lon - G.west) / G.step), gy = Math.floor((G.north - lat) / G.step);
    for (const t of tilesIn(lon - 1e-6, lat - 1e-6, lon + 1e-6, lat + 1e-6)) {
      const p = tiles.get(t.f);
      if (!p || !p.resolved) continue;
      const i = p.resolved.find(gx, gy);
      if (i >= 0) return { tile: p.resolved, i, lon: lonOf(gx), lat: latOf(gy) };
    }
    return null;
  }


  /** Short reason for a spot: "oyster bar, drop-off, ~5 ft". */
  function shortReason(d) {
    const parts = d.terms.slice(0, 2).map((t) => (t.inside ? 'seagrass' : FEATURE_LABEL[t.f]));
    if (Number.isFinite(d.cell.depth)) parts.push(`~${Math.max(1, Math.round(d.cell.depth))} ft`);
    return parts.join(', ');
  }

  /** Water temperature (raw satellite grid), yesterday's temperature and red tide, tide times. */
  function setInputs({ sst = null, modInputs: mi = null, tides = null }) {
    sstGrid = sst;
    sstOld = !!sst && isOld(mi?.sstDate);
    sstCache.clear();
    prevGrid = sstHistoryFields(mi?.sstHist, mi?.sstDate).prev;
    rtMask = mi?.redTide ? redTideMask(mi.redTide, C.mods, GRID) : null;
    prevCache.clear();
    tideData = tides?.stations?.length && Number.isFinite(tides.base) ? tides : null;
    for (const p of tiles.values()) if (p.resolved) p.resolved.scored.clear();
  }

  // ---- the half-mile hot spot grid ----
  let cover = null, coverTiles = 0; // GRID cell -> 1 when its middle is in inshore water
  /** Load the tiles touching a box (default all of Florida). A tile that can't be read is left out: no signal, never saved. */
  async function load(w = -Infinity, s = -Infinity, e = Infinity, n = Infinity) {
    await Promise.all(tilesIn(w, s, e, n).map((t) => loadTile(t).catch(() => null)));
    const got = [...tiles.values()].filter((p) => p.resolved).map((p) => p.resolved);
    if (got.length === coverTiles) return;
    cover = new Uint8Array(GRID.width * GRID.height);
    coverTiles = got.length;
    // the middle of a hot spot cell is a corner between inshore cells: any of the four counts
    const at = (gx, gy) => { const t = resolvedTile(gx, gy); return !!t && t.find(gx, gy) >= 0; };
    for (const t of got) eachGridCell(t, (k, gx, gy) => { if (at(gx, gy) || at(gx - 1, gy) || at(gx, gy - 1) || at(gx - 1, gy - 1)) cover[k] = 1; });
  }
  // hot spot grid cells whose middle is inside this tile
  function eachGridCell(tile, fn) {
    const w = G.west + tile.ox * G.step, n = G.north - tile.oy * G.step, span = G.tile * G.step;
    const x0 = Math.max(0, Math.ceil((w - GRID.west) / GRID.step - 1e-6)), x1 = Math.min(GRID.width - 1, Math.floor((w + span - GRID.west) / GRID.step));
    const y0 = Math.max(0, Math.ceil((GRID.north - n) / GRID.step - 1e-6)), y1 = Math.min(GRID.height - 1, Math.floor((GRID.north - n + span) / GRID.step));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) fn(y * GRID.width + x, ...gridXY(GRID.west + x * GRID.step, GRID.north - y * GRID.step));
  }
  const gridXY = (lon, lat) => [Math.floor((lon - G.west) / G.step + 1e-6), Math.floor((G.north - lat) / G.step + 1e-6)];
  /** Is the middle of hot spot grid cell k in inshore water (so the inshore score is the one that counts there)? */
  const covers = (id, k) => !!(cover && cover[k] && ids.has(id));

  /** The best inshore cell inside hot spot grid cell k: { score, lon, lat, conf } (score 0 when nothing there suits the fish).
   *  withFine: also settle ties by habitat, for the few cells that get a pin. */
  const CONF = { high: 2, medium: 1, low: 0 }, HALF = Math.ceil(GRID.step / G.step / 2);
  function bestIn(id, k, month, withFine = false) {
    const x = k % GRID.width, y = (k / GRID.width) | 0;
    const [cx, cy] = gridXY(GRID.west + x * GRID.step, GRID.north - y * GRID.step);
    let score = -1, fine = 0, bx = cx, by = cy, t = null, tx = NaN, ty = NaN, sc = null;
    for (let gy = cy - HALF; gy < cy + HALF; gy++) for (let gx = cx - HALF; gx < cx + HALF; gx++) {
      const qx = Math.floor(gx / G.tile), qy = Math.floor(gy / G.tile);
      if (qx !== tx || qy !== ty) { tx = qx; ty = qy; t = resolvedTile(gx, gy); sc = t && scoreTile(t, id, month); }
      const i = t ? t.find(gx, gy) : -1;
      if (i < 0) continue;
      const v = sc[i];
      if (v < score || (v === score && !withFine)) continue;
      const f = withFine && v > 0 ? fineAt(gx, gy, id, month) : 0;
      if (v > score || f > fine) { score = v; fine = f; bx = gx; by = gy; }
    }
    return { score: Math.max(0, score), fine, lon: lonOf(bx), lat: latOf(by), conf: CONF[R.species[id].confidence] ?? 1 };
  }
  const byXY = new Map(index.tiles.map((t) => [t.ty * 1000 + t.tx, t.f]));
  function resolvedTile(gx, gy) {
    const f = byXY.get(Math.floor(gy / G.tile) * 1000 + Math.floor(gx / G.tile));
    return f ? tiles.get(f)?.resolved : null;
  }

  /** Everything about one fish at one point: { score, season, terms, cell, ... }, or null off inshore water. */
  function detailAt(lon, lat, id, month) {
    const c = cellAt(lon, lat);
    if (!c) return null;
    const cell = cellOf(c.tile, c.i);
    const r = evalCell(C.byId[id], R.species[id], month, c.lon, c.lat, cell, true);
    return r ? { ...r, cell } : null;
  }

  const fineOf = (lon, lat, id, month) => fineAt(...gridXY(lon, lat), id, month);

  return {
    ids, index, load, fineOf, covers, bestIn, detailAt, shortReason, setInputs, refreshTideNow, loadTile, touch, tilesIn, cellOf, cellAt, evalCell, scoreTile, fineAt,
    nearestStation, restrictedAt, lonOf, latOf, tiles,
    get tideSig() { return tideSig; }, get hasTides() { return !!tideData; },
  };
}
