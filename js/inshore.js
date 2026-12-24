// Inshore hot spots: when an inshore fish is picked (trout, redfish, sheepshead ...) and
// the map is zoomed in on a bay, river or the ICW, score every ~200 m cell of inshore
// water on mapped habitat (FWC seagrass, oyster bars, mangrove and salt marsh edges,
// NOAA charted docks, bridges, jetties and seawalls, channel drop-offs, inlets and
// chart depth), the season for the region, and water temperature.
//
// const inshore = await initInshore(map, { hotspots, getSST, beforeLayerId, onChange });
//   hotspots: controller from js/hotspots.js (picked fish, month, on/off, opacity)
//   getSST: async () => grid { north, south, west, east, width, height, data (°F, NaN = none) } or null
//   getModInputs: async () => ({ sstHist, sstDate, redTide }) or null (js/modifiers.js loadModInputs):
//     yesterday's SST for the 2-day cold-stress rule and red tide samples; optional
//   getTides: async () => tides_latest.json or null (optional; default: fetch data/sat/tides_latest.json)
//   now: () => ms (optional, for checks; default Date.now)
//
// Data: data/inshore/index.json + t_<tx>_<ty>.bin tiles (tools/build_inshore.py) and
// data/inshore-rules.json (per-species habitat affinities, depth and seasonal shifts).
// Scores are relative habitat suitability, not catch predictions.
import { GRID, compileRules, regionOf, localTier, trap, seasonWeight, SEASON_GATE, SLOW_MONTH_MAX } from './hotspot-engine.js';
import { compileClosedAreas, areaIndexAt, areaCloses, areaLabel } from './closed-areas.js';
import { modMult, capExtras, redTideMask, maskAt, sstHistoryFields } from './modifiers.js';
import { tideHTML } from './conditions.js';
import { renderMercator, showCanvas, makeLUT } from './raster.js';
import { HEAT_STOPS, seasonPillHTML } from './hotspots.js';
import { rulesFold } from './fishrules.js';
import { loadGuide, lookHTML, guideHTML, catchLines } from './fishguide.js';

const LAYER_ID = 'inshore';
export const INSHORE_MIN_ZOOM = 9;
const FEATURES = ['seagrass', 'oyster', 'marsh_edge', 'docks', 'bridges', 'hard_structure', 'inlet', 'channel_edge'];
const FEATURE_LABEL = {
  seagrass: 'seagrass', oyster: 'oyster bar', marsh_edge: 'marsh or mangrove edge', docks: 'docks',
  bridges: 'bridge', hard_structure: 'jetty, rocks or seawall', inlet: 'inlet', channel_edge: 'drop-off',
};
// distances are between ~200 m cell centers, so a feature in the next cell over is
// about 200 m away even when it touches this cell: count from the near cell edge
const CELL_EDGE_M = 150;
const SHOW_MIN = 15;      // faint blue below the hot spot cut so the cold water reads as cold
const SPOT_MIN = 55;      // top spots must reach this
const SPOT_SEP_NM = 0.6;
const MAX_SPOTS = 5;
const MAX_SAME_REASON = 2; // Top spots: at most this many with the exact same short reason
// Tiles are 1 x 1 degree. At zoom 9 a 1280x800 tablet view touches 4-6 of them, a 2560x1440 desktop
// view up to 13 (Cedar Key; the old cap of 10 hid the layer there with no hint). Over this cap the
// layer asks for a little more zoom instead of loading half the state
const MAX_VIEW_TILES = 16;
const MAX_CACHED_TILES = 20; // decoded tiles kept (LRU), about 1-1.5 MB each at most
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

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
  return { hab, H: Hn, depthR, pull, terms, params: p };
}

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

export async function initInshore(map, opts) {
  const { hotspots } = opts;
  const base = opts.base || 'data/';
  const [index, R, rules, guide] = await Promise.all([
    fetch(base + 'inshore/index.json').then((r) => r.json()),
    fetch(base + 'inshore-rules.json').then((r) => r.json()),
    fetch(base + 'hotspot-rules.json').then((r) => r.json()),
    loadGuide(base),
  ]);
  const C = compileRules(rules);
  // federal and sanctuary closed areas (e.g. Keys no-take zones, Dry Tortugas Research Natural Area):
  // no inshore hot spots for a fish the area closes, same as offshore
  const CA = compileClosedAreas(await fetch(base + 'closed-areas.json').then((r) => r.json()).catch(() => null), rules);
  const G = index.grid;
  const CH = Object.fromEntries(index.channels.map((c, i) => [c, i]));
  const unit = index.dist_unit_m;
  const inshoreIds = new Set(Object.keys(R.species).filter((id) => C.byId[id]));
  const lut = makeLUT(HEAT_STOPS, 255);
  const tiles = new Map(); // key -> Promise<tile>
  const listeners = new Set();
  const restrictedAt = restrictedLookup(R.restricted_areas || []);
  let spots = [];
  let last = null; // { key, x0, y0, w, h, score, best, ids }
  let sstGrid = null;
  let prevGrid = null, rtMask = null; // written modifiers: yesterday's SST, red tide bloom footprint
  const prevCache = new Map();
  const MULLET_INLET_M = 3704; // fall mullet run: within ~2 nm of an inlet or pass
  let lastMs = 0;
  const sstCache = new Map();
  const nowMs = () => (opts.now ? opts.now() : Date.now());
  // tide stage (NOAA CO-OPS high/low predictions): stations, the stage of each at the time in use
  // (null = no tide effect: no data, or the map shows another month), and a key for the score cache
  let tideData = null, tideNow = null, tideSig = '';
  const TIDE_NM = R.tide?.max_station_nm ?? 20;
  let tooMany = false; // more tiles in view than MAX_VIEW_TILES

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
  // keep at most MAX_CACHED_TILES decoded tiles; drop the least recently used
  function touch(key) {
    const p = tiles.get(key);
    if (!p) return;
    tiles.delete(key); tiles.set(key, p);
    while (tiles.size > MAX_CACHED_TILES) tiles.delete(tiles.keys().next().value);
  }
  const tilesIn = (w, s, e, n) => index.tiles.filter((t) => t.bbox[0] < e && t.bbox[2] > w && t.bbox[1] < n && t.bbox[3] > s);

  function cellOf(tile, i) {
    const pl = tile.planes;
    const dq = pl[CH.depth][i];
    const d = {};
    for (const f of FEATURES) {
      const v = pl[CH[f]][i];
      d[f] = v === 255 ? Infinity : v * unit[f];
    }
    return { depth: dq === 255 ? NaN : dq / 4, grass: pl[CH.grass][i], d };
  }
  const lonOf = (gx) => G.west + (gx + 0.5) * G.step;
  const latOf = (gy) => G.north - (gy + 0.5) * G.step;

  // ---- water temperature near the coast: nearest satellite reading within ~15 km ----
  function sstNear(lon, lat, g = sstGrid, cache = sstCache) {
    if (!g) return NaN;
    const key = `${Math.round(lon * 20)},${Math.round(lat * 20)}`;
    if (cache.has(key)) return cache.get(key);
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
  function nearestStation(lon, lat) {
    const st = tideData?.stations;
    if (!st?.length) return -1;
    const cos = Math.cos(lat * Math.PI / 180);
    let best = -1, bd = TIDE_NM;
    for (let s = 0; s < st.length; s++) {
      const d = Math.hypot((st[s].lon - lon) * cos, st[s].lat - lat) * 60;
      if (d <= bd) { bd = d; best = s; }
    }
    return best;
  }
  /** Stage of every station now, only when the map's month is this month (the tide is a today thing). */
  function refreshTideNow() {
    const now = nowMs();
    if (!tideData?.stations?.length || hotspots.month !== new Date(now).getMonth() + 1) { tideNow = null; tideSig = ''; return; }
    tideNow = tideData.stations.map((s) => stationStage(tideData.base, s.e, now));
    // rescore when a station turns or moves a fifth of the way through its half-cycle
    tideSig = tideNow.map((t) => (t ? (t.falling ? 'f' : 'r') + Math.floor(t.p * 5) : '-')).join('');
  }
  const tideFor = (si) => (tideNow && si >= 0 ? tideNow[si] : null);

  // ---- scoring ----
  function evalCell(sp, spRule, month, lon, lat, cell, detail = false, pre = null) {
    // federal restricted areas (e.g. Naval Station Mayport): never a hot spot
    if (pre ? pre.blocked : restrictedAt(lon, lat)) return null;
    const ak = pre ? pre.area : areaIndexAt(CA, lon, lat);
    if (ak >= 0 && areaCloses(CA, ak, sp.id, month)) return null;
    const reg = pre ? pre.reg : regionOf(C, lon, lat);
    // cells outside every scoring region (Georgia, Alabama, inland river tiles) have no season: skip them
    // instead of throwing, which used to stop every inshore cell in view from drawing
    if (reg == null || !sp.season?.[reg]) return null;
    // fish nobody catches around here (rules regional_species "rare") get no inshore hot spots
    if (!localTier(C, sp, reg, lon, lat)) return null;
    // inshore-only season by region (e.g. most flounder leave the creeks for the ocean in winter
    // while the offshore layer still shows them), else the rules-file season
    const season = (spRule.season_by_region?.[C.regions[reg]?.id]?.[month - 1] ?? sp.season[reg]?.[month - 1]) || 0;
    if (season <= 0) return null;
    const sstF = pre ? pre.sstF : sstNear(lon, lat);
    const sstC = Number.isFinite(sstF) ? (sstF - 32) * 5 / 9 : NaN;
    let temp = 1;
    // optional inshore temperature band (°F) by region: e.g. NE Florida trout feed in 55°F creeks
    // once they are on their winter holes, so the statewide grass-flat optimum is too warm there
    const bandF = spRule.sst_f_by_region?.[C.regions[reg]?.id];
    if (sp.sst && Number.isFinite(sstC)) {
      if (sp.lethal != null && sstC <= sp.lethal) temp = 0.3; // cold stress: fish crowd into deep refuges, do not target
      else temp = 0.35 + 0.65 * (bandF ? trap(sstF, bandF, 0) : trap(sstC, sp.sst, 0));
    }
    const cold = spRule.cold_trigger_f != null && Number.isFinite(sstF) && sstF < spRule.cold_trigger_f;
    const h = habitatScore(R, spRule, month, cold, cell, C.regions[reg].id);
    // written modifiers (js/modifiers.js): tarpon arrival, 2-day cold stress, red tide, fall mullet run
    const ctx = { region: reg, sstF, sstPrevF: pre ? pre.sstPrevF : sstNear(lon, lat, prevGrid, prevCache),
      redTide: pre ? pre.rt : maskAt(rtMask, GRID, lon, lat), mullet: cell.d.inlet <= MULLET_INLET_M,
      unknownShallow: unknownIsFlat(cell) };
    const mo = detail ? { notes: [], cold: false } : null;
    // tide stage at the nearest station (within ~20 nm): +-15% at most, inside the extras cap
    const si = pre ? pre.ts : (tideNow ? nearestStation(lon, lat) : -1);
    const tst = tideFor(si);
    const tideK = tideMult(R, sp.id, tst, cell);
    // extras capped at +-30% like offshore; a lasting cold snap on an open flat (0) stays a gate
    const modK = capExtras(modMult(C.mods, sp, ctx, month, sstC, cell.depth, C.coldRefugeFt, mo) * tideK);
    // season: from 0.4 up the shared gentle weight (habitat ranks spots, slow months still show);
    // under 0.4 the old faint multiplier, so out-of-season water reads as cold blue
    const seasonK = season >= SEASON_GATE ? seasonWeight(season) : season;
    let score = Math.round(100 * seasonK * h.hab * temp * modK);
    // slow month (0.4 to under 0.6) tops out at 74 like offshore, never "very good"
    if (season >= SEASON_GATE && season < 0.6) score = Math.min(score, SLOW_MONTH_MAX);
    if (!detail) return score;
    const lethal = sp.lethal != null && Number.isFinite(sstC) && sstC <= sp.lethal;
    const tide = tideK !== 1 ? { k: tideK, falling: tst.falling, next: tst.next, nextKind: tst.nextKind, station: tideData.stations[si] } : null;
    return { score, season, temp, sstF, cold, region: C.regions[reg].id, lethal, modK, coldStress: mo.cold, tide,
      notes: mo.notes.filter((n) => !(lethal && n.id === 'cold')), ...h };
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
      tile.area = new Int8Array(tile.N);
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
      for (let i = 0; i < tile.N; i++) tile.ts[i] = nearestStation(lonOf(tile.ox + tile.lx[i]), latOf(tile.oy + tile.ly[i]));
      tile.tideFor = tideData;
    }
    const pre = { reg: 0, sstF: NaN, sstPrevF: NaN, rt: 0, blocked: 0, area: -1, ts: -1 };
    for (let i = 0; i < tile.N; i++) {
      pre.reg = tile.reg[i]; pre.sstF = tile.sst[i]; pre.sstPrevF = tile.sstPrev[i]; pre.rt = tile.rt[i]; pre.blocked = tile.blocked[i]; pre.area = tile.area[i];
      pre.ts = tideNow ? tile.ts[i] : -1;
      const s = evalCell(sp, spRule, month, lonOf(tile.ox + tile.lx[i]), latOf(tile.oy + tile.ly[i]), cellOf(tile, i), false, pre);
      out[i] = s == null ? 0 : Math.min(100, s);
    }
    tile.scored.set(key, out);
    return out;
  }

  const activeIds = () => (hotspots.item.on ? hotspots.selected.filter((id) => inshoreIds.has(id)) : []);
  const visible = () => map.getZoom() >= INSHORE_MIN_ZOOM && activeIds().length > 0;

  // ---- drawing ----
  let seq = 0;
  async function update() {
    const my = ++seq;
    const t0 = performance.now();
    const ids = activeIds();
    tooMany = false;
    if (!visible()) {
      hide();
      spots = [];
      emit();
      return;
    }
    refreshTideNow();
    const b = map.getBounds();
    const w = Math.max(b.getWest(), G.west), e = Math.min(b.getEast(), G.west + G.width * G.step);
    const s = Math.max(b.getSouth(), G.north - G.height * G.step), n = Math.min(b.getNorth(), G.north);
    const list = tilesIn(w, s, e, n);
    let loaded;
    if (list.length > MAX_VIEW_TILES) { tooMany = true; hide(); last = null; spots = []; emit(); return; }
    try { loaded = await Promise.all(list.map(loadTile)); list.forEach((t) => touch(t.f)); } catch (err) { console.warn('inshore tiles unavailable', err); loaded = []; }
    if (my !== seq) return;
    const x0 = Math.max(0, Math.floor((w - G.west) / G.step)), x1 = Math.min(G.width - 1, Math.ceil((e - G.west) / G.step));
    const y0 = Math.max(0, Math.floor((G.north - n) / G.step)), y1 = Math.min(G.height - 1, Math.ceil((G.north - s) / G.step));
    const W = x1 - x0 + 1, H = y1 - y0 + 1;
    if (W <= 0 || H <= 0 || W * H > 6e6) { hide(); last = null; spots = []; emit(); return; }
    const score = new Uint8Array(W * H), best = new Uint8Array(W * H).fill(255);
    const month = hotspots.month;
    let any = false;
    for (const tile of loaded) {
      ids.forEach((id, si) => {
        const sc = scoreTile(tile, id, month);
        for (let i = 0; i < tile.N; i++) {
          const x = tile.ox + tile.lx[i] - x0, y = tile.oy + tile.ly[i] - y0;
          if (x < 0 || y < 0 || x >= W || y >= H) continue;
          const k = y * W + x;
          if (best[k] === 255 || sc[i] > score[k]) { score[k] = sc[i]; best[k] = si; }
          any = true;
        }
      });
    }
    last = { x0, y0, W, H, score, best, ids };
    if (!any) { hide(); spots = []; emit(); return; }
    const minS = hotspots.minScore ?? 40;
    const color = (k) => {
      const v = score[k];
      if (best[k] === 255 || v < SHOW_MIN) return 0;
      if (v < minS) return ((lut[0] & 0x00ffffff) | (Math.round(80 + 50 * (v - SHOW_MIN) / (minS - SHOW_MIN)) << 24)) >>> 0;
      const t = Math.max(0, Math.min(1, (v - minS) / (100 - minS)));
      return ((lut[Math.round(t * 255)] & 0x00ffffff) | (Math.round(170 + 85 * t) << 24)) >>> 0;
    };
    // cell centers -> grid def for renderMercator (row 0 = north)
    const gdef = { west: lonOf(x0), east: lonOf(x1), north: latOf(y0), south: latOf(y1), width: W, height: H };
    const rendered = renderMercator(gdef, color);
    showCanvas(map, LAYER_ID, rendered, opts.beforeLayerId, { 'raster-opacity': hotspots.item.opacity, 'raster-resampling': 'linear' });
    map.setLayoutProperty(LAYER_ID, 'visibility', 'visible');
    map.setPaintProperty(LAYER_ID, 'raster-opacity', Math.min(1, hotspots.item.opacity + 0.1));
    spots = findSpots(last);
    lastMs = Math.round(performance.now() - t0);
    emit();
  }
  function hide() { if (map.getLayer(LAYER_ID)) map.setLayoutProperty(LAYER_ID, 'visibility', 'none'); }

  /** Tie-break (0..1) for the cell at grid x/y for a fish, from cached tile data; 0 if not loaded. */
  function fineAt(gx, gy, id) {
    const c = cellAt(lonOf(gx), latOf(gy));
    if (!c || !c.tile.reg) return 0;
    const spRule = R.species[id], reg = C.regions[c.tile.reg[c.i]];
    if (!spRule || !reg) return 0;
    const sstF = c.tile.sst ? c.tile.sst[c.i] : NaN;
    const cold = spRule.cold_trigger_f != null && Number.isFinite(sstF) && sstF < spRule.cold_trigger_f;
    return tieBreak(seasonalParams(spRule, hotspots.month, cold, reg.id), cellOf(c.tile, c.i));
  }

  function findSpots(r) {
    const { W, H, score, best, x0, y0, ids } = r;
    // shown scores stay whole numbers; equal scores are ranked by a small tie-break (habitat mix
    // within ~300 m, drop-off close by, depth near the middle of the fish's band)
    const fine = new Map();
    const rank = (k) => {
      let f = fine.get(k);
      if (f === undefined) { f = fineAt(x0 + (k % W), y0 + Math.floor(k / W), ids[best[k]]); fine.set(k, f); }
      return score[k] + f;
    };
    const cand = [];
    const PR = 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const k = y * W + x, v = score[k];
      if (v < SPOT_MIN || best[k] === 255) continue;
      let peak = true;
      for (let dy = -PR; dy <= PR && peak; dy++) for (let dx = -PR; dx <= PR; dx++) {
        const xx = x + dx, yy = y + dy;
        if ((!dx && !dy) || xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
        const kk = yy * W + xx, u = score[kk];
        if (u < v || best[kk] === 255) continue;
        if (u > v) { peak = false; break; }
        const a = rank(k), b = rank(kk);
        if (b > a || (b === a && (dy < 0 || (dy === 0 && dx < 0)))) { peak = false; break; }
      }
      if (peak) cand.push([rank(k), x, y, v]);
    }
    cand.sort((a, c) => c[0] - a[0]);
    const out = [];
    const sameReason = new Map(), skipped = [];
    const cos = Math.cos(map.getCenter().lat * Math.PI / 180);
    for (const [, x, y, v] of cand) {
      const lon = lonOf(x0 + x), lat = latOf(y0 + y);
      if (out.some((z) => Math.hypot((z.lon - lon) * cos, z.lat - lat) * 60 < SPOT_SEP_NM)) continue;
      const id = ids[best[y * W + x]];
      // short reason ("oyster bar, drop-off, ~6 ft"); if ties remain, don't fill the list with one story
      const d = detailAt(lon, lat, id);
      const label = d ? shortReason(d) : '';
      const n = sameReason.get(label) || 0;
      const z = { lon, lat, peak: v, fish: C.byId[id]?.common || id, id, inshore: true, label };
      if (label && n >= MAX_SAME_REASON) { if (skipped.length < MAX_SPOTS) skipped.push(z); continue; }
      sameReason.set(label, n + 1);
      out.push(z);
      if (out.length >= MAX_SPOTS) break;
    }
    // too few different spots in view: fill up with the repeats rather than show a short list
    for (const z of skipped) {
      if (out.length >= MAX_SPOTS) break;
      if (!out.some((o) => Math.hypot((o.lon - z.lon) * cos, o.lat - z.lat) * 60 < SPOT_SEP_NM)) out.push(z);
    }
    out.sort((a, b) => b.peak - a.peak);
    return out;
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

  function detailAt(lon, lat, id) {
    const c = cellAt(lon, lat);
    if (!c) return null;
    const cell = cellOf(c.tile, c.i);
    const r = evalCell(C.byId[id], R.species[id], hotspots.month, c.lon, c.lat, cell, true);
    return r ? { ...r, cell } : null;
  }
  function featureText(t) {
    if (t.inside) return 'on a seagrass bed';
    const m = t.d;
    const dist = !Number.isFinite(m) || m < 150 ? 'right here' : m < 1000 ? `${Math.round(m / 50) * 50} m away` : `${(m / 1852).toFixed(1)} nm away`;
    return `${FEATURE_LABEL[t.f]} ${dist}`;
  }
  function shortReason(d) {
    const parts = d.terms.slice(0, 2).map((t) => (t.inside ? 'seagrass' : FEATURE_LABEL[t.f]));
    if (Number.isFinite(d.cell.depth)) parts.push(`~${Math.max(1, Math.round(d.cell.depth))} ft`);
    return parts.join(', ');
  }

  /** "Falling tide (Mayport, low 2:14 PM): fish pull to channel edges and creek mouths (+8% here)." */
  function tideLine(t) {
    const name = String(t.station.name || 'nearest station').replace(/\s*\([^)]*\)/g, '').trim();
    const time = t.next.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
    const pct = Math.round((t.k - 1) * 100);
    const what = t.falling ? 'fish pull to channel edges, creek mouths and deeper holes' : 'fish push up onto marsh edges, oyster bars and grass flats';
    return `${t.falling ? 'Falling' : 'Rising'} tide (${name}, ${t.nextKind} ${time}): ${what}${pct ? ` (${pct > 0 ? '+' : ''}${pct}% here)` : ''}.`;
  }

  /** Info-sheet HTML for a tap, plus the ids it covered (so the offshore card can skip them). */
  async function explainAt(lon, lat) {
    const ids = activeIds();
    if (!ids.length || !visible()) return null;
    const t = tilesIn(lon - 1e-6, lat - 1e-6, lon + 1e-6, lat + 1e-6)[0];
    if (!t) return null;
    try { await loadTile(t); } catch { return null; }
    const c = cellAt(lon, lat);
    if (!c) return null;
    const cell = cellOf(c.tile, c.i);
    const blockedBy = restrictedAt(c.lon, c.lat);
    if (blockedBy) {
      return { html: `<div class="hs"><div class="hs-card"><h3>Restricted area</h3><p class="hs-warn">${esc(blockedBy.name || 'Restricted area')} (${esc(blockedBy.rule || 'federal rule')}): no entering, anchoring or fishing. No hot spots are shown here.</p></div></div>`, ids };
    }
    const ak = areaIndexAt(CA, c.lon, c.lat);
    if (ak >= 0 && ids.every((id) => areaCloses(CA, ak, id, hotspots.month))) {
      const a = CA.areas[ak];
      return { html: `<div class="hs"><div class="hs-card"><h3>Closed area</h3><p class="hs-warn">${esc(a.name)} is closed to ${esc(a.label || 'fishing')}${a.months?.length && a.months.length < 12 ? ` in ${esc(areaLabel(a).slice(a.name.length + 2, -1))}` : ''}. No hot spots are shown here for the fish you picked.</p></div></div>`, ids };
    }
    refreshTideNow();
    const results = ids.map((id) => ({ id, r: evalCell(C.byId[id], R.species[id], hotspots.month, c.lon, c.lat, cell, true) }))
      .filter((x) => x.r).sort((a, b) => b.r.score - a.r.score);
    if (!results.length) return null;
    const minS = hotspots.minScore ?? 40;
    let h = '<div class="hs">';
    h += await tideHTML(lon, lat).catch(() => ''); // once per card: tide stage at the nearest station
    for (const { id, r } of results) {
      const spRule = R.species[id], raw = C.byId[id].raw;
      const cls = r.score >= 75 ? 'very good' : r.score >= 60 ? 'good' : r.score >= minS ? 'fair' : 'low';
      h += `<div class="hs-card hs-${cls.replace(' ', '-')}">`;
      h += `<h3>${esc(raw.common_name)}: ${r.score}/100 <span class="hs-badge">${esc(cls)}</span> ${seasonPillHTML(r.season)} <span class="hs-conf">${esc(spRule.confidence || 'medium')} confidence</span></h3>`;
      if (r.lethal) h += '<p class="hs-warn">Cold stress: water near here is at or below the cold-kill level for this fish. Leave fish in their deep refuges alone.</p>';
      h += r.notes.map((n) => `<p class="${n.warn ? 'hs-warn' : 'hs-small'}">${esc(n.text)}${n.link ? ` <a href="${esc(n.link)}" target="_blank" rel="noopener">FWC red tide map</a>` : ''}</p>`).join('');
      if (r.tide && !r.lethal && !r.coldStress) h += `<p class="hs-small hs-tide">${esc(tideLine(r.tide))}</p>`;
      const top = r.terms.slice(0, 2);
      if (top.length) {
        h += `<p><strong>Why here:</strong> ${esc(top.map((t) => featureText(t)).join('; '))}. `;
        const whyF = (f) => spRule.why_by_region?.[r.region]?.[f] ?? spRule.why?.[f];
        h += `${esc(top.map((t) => whyF(t.f)).filter(Boolean).join(' '))}</p>`;
      } else {
        h += '<p><strong>Why here:</strong> no mapped grass, oysters, marsh edge, docks, bridges, rocks or drop-offs close by.</p>';
      }
      const lim = [];
      if (r.depthR < 0.6 && Number.isFinite(cell.depth)) lim.push(cell.depth < r.params.depth.opt_min ? `shallower than they like right now (chart depth band about ${Math.max(1, Math.round(cell.depth))} ft)` : `deeper than they like right now (chart depth band about ${Math.round(cell.depth)} ft)`);
      if (r.season < SEASON_GATE) lim.push('not their season in this area');
      else if (r.season < 0.6 && spRule.season_by_region?.[r.region]) lim.push('most of these fish are somewhere else this time of year');
      if (r.pull < 0.85 && r.params.inletPull?.why) lim.push(r.params.inletPull.why);
      if (r.temp < 0.7 && Number.isFinite(r.sstF)) lim.push(`water near ${Math.round(r.sstF)}°F is outside their comfort range`);
      if (lim.length) h += `<p><strong>Holding it back:</strong> ${esc(lim.join('; '))}.</p>`;
      if (!r.lethal && !r.coldStress) h += lookHTML(guide, id, r.region, hotspots.month);
      // same layout as the offshore card: lead in view, the rest folded (docs/CARDS.md)
      let more = '';
      if (r.params.why.length) more += `<p class="hs-small">${esc(r.params.why.join(' '))}${r.cold ? ' (water is cold, so the winter pattern is used)' : ''}</p>`;
      // tiles keep one depth per cell, mostly the middle of the chart's depth band (e.g. 12-18 ft -> ~15 ft)
      more += `<p class="hs-small">Chart depth here: ${Number.isFinite(cell.depth) ? `about ${Math.max(1, Math.round(cell.depth))} ft at low tide (middle of the chart's depth band)` : 'unknown'}. Habitat maps: FWC-FWRI and NOAA charts.</p>`;
      more += guideHTML(guide, id, r.region, hotspots.month, { leadShown: !r.lethal && !r.coldStress }) + cardExtras(raw, r.region, hotspots.month, r.lethal || r.coldStress);
      h += `<details class="hs-more hs-more-fish"><summary>Season, food and how to fish</summary>${more}</details>`;
      if (raw.regulatory_note) h += `<p class="hs-reg">${esc(raw.regulatory_note)}</p>`;
      h += rulesFold(id, r.region);
      h += '</div>';
    }
    const links = (rules.regulations_reminder?.links || []).slice(0, 2);
    h += `<p class="hs-rules">Rules: confirm in the FWC Fish Rules app or with FWC and NOAA before you keep a fish. ${links.map((l) => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}</a>`).join(' · ')}</p>`;
    h += '</div>';
    return { html: h, ids: results.map((x) => x.id) };
  }

  // same extras as the offshore card: what they eat now, how people catch them, releasing
  function cardExtras(raw, region, month, cold = false) {
    const forage = (raw.forage || []).filter((f) => !f.months || f.months.includes(month)).flatMap((f) => f.items || []);
    const tech = (raw.techniques || []).filter((t) => (!t.months || t.months.includes(month)) && (!t.regions || !region || t.regions.includes(region)) && !catchLines(guide, raw.id, region, month).length);
    let h = '';
    if (forage.length) h += `<p><strong>Feeding on now:</strong> ${esc([...new Set(forage)].join(', '))}.</p>`;
    if (tech.length && !cold) h += `<p><strong>How people catch them:</strong> ${esc(tech[0].text)}${tech[0].confidence ? ` <span class="hs-conf">(${esc(tech[0].confidence)} confidence)</span>` : ''}</p>`;
    if (raw.release_tip && !guide?.fish[raw.id]?.release) h += `<p><strong>Releasing:</strong> ${esc(raw.release_tip)}</p>`;
    return h;
  }

  function emit() { listeners.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

  async function refreshSST() {
    try { sstGrid = (await opts.getSST?.()) || null; } catch { sstGrid = null; }
    sstCache.clear();
    let mi = null;
    try { mi = (await opts.getModInputs?.()) || null; } catch { mi = null; }
    prevGrid = sstHistoryFields(mi?.sstHist, mi?.sstDate).prev;
    rtMask = mi?.redTide ? redTideMask(mi.redTide, C.mods, GRID) : null;
    prevCache.clear();
    try {
      tideData = opts.getTides ? await opts.getTides() : await fetch(base + 'sat/tides_latest.json').then((r) => (r.ok ? r.json() : null));
    } catch { tideData = null; }
    if (!tideData?.stations?.length || !Number.isFinite(tideData.base)) tideData = null;
    for (const p of tiles.values()) if (p.resolved) p.resolved.scored.clear();
  }

  let timer = null;
  const schedule = () => { clearTimeout(timer); timer = setTimeout(update, 120); };
  map.on('moveend', schedule);
  hotspots.onChange(schedule);
  await refreshSST();
  schedule();
  // tide shading follows the clock while the map sits still (tablet left on the console):
  // every 10 minutes, redraw only when a station's stage has moved on
  if (typeof document !== 'undefined' && !opts.now) setInterval(() => {
    if (!tideData || document.hidden) return;
    const was = tideSig; refreshTideNow();
    if (tideSig !== was) schedule();
  }, 600000);

  return {
    get spots() { return spots; },
    /** Score histogram of the cells in view (for checks). */
    histogram() { const h = new Array(11).fill(0); if (last) for (let k = 0; k < last.score.length; k++) if (last.best[k] !== 255) h[Math.min(10, Math.floor(last.score[k] / 10))]++; return h; },
    get active() { return visible(); },
    covers: (id) => inshoreIds.has(id),
    /** Chart depth (ft, low tide) of the inshore cell here if its tile is loaded, else null. */
    chartDepthAt(lon, lat) {
      const c = cellAt(lon, lat);
      if (!c) return null;
      const q = c.tile.planes[CH.depth][c.i];
      return q === 255 ? null : q / 4;
    },
    /** One-line hint for the top spots card when an inshore fish is picked but the map is zoomed out. */
    hint() {
      const ids = activeIds();
      if (ids.length && tooMany && map.getZoom() >= INSHORE_MIN_ZOOM) return 'Zoom in a little for inshore spots.';
      if (!ids.length || map.getZoom() >= INSHORE_MIN_ZOOM) return '';
      const names = ids.slice(0, 2).map((id) => (C.byId[id]?.common || id).replace(/\s*\(.*\)$/, '').toLowerCase());
      return `Zoom in on a bay, river or the ICW to see inshore spots for ${names.join(' and ')}${ids.length > 2 ? ' and more' : ''}.`;
    },
    speciesIds: [...inshoreIds],
    explainAt,
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    async refresh() { await refreshSST(); schedule(); },
    update: schedule,
    stats: () => ({ cells: index.cells, tiles: index.tiles.length, cached: tiles.size, ms: lastMs, tooMany }),
    /** Checks and dev scripts only: the real scoring path on cells of a tile. */
    _debug: { evalCell, cellOf, loadTile, tilesIn, lonOf, latOf, fineAt, findSpots, scoreTile, update, refreshTideNow, nearestStation, rules: R, C, MAX_VIEW_TILES },
  };
}
