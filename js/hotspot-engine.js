// Hot spot scoring engine (pure functions, no DOM). Used by js/hotspot-worker.js
// and by the unit checks in dev/hotspots.html.
//
// Implements the Habitat Suitability Index described in data/hotspot-rules.json
// (see hotspot-rules-README.md): season x gates x weighted geometric mean of
// SST, front, chlorophyll, depth and structure factors, scaled to 0..100.
// Scores are relative habitat suitability, not catch predictions.

import { compileModifiers, modMult } from './modifiers.js';

export const GRID = Object.freeze({ north: 31.5, south: 23.5, west: -88.5, east: -78.5, step: 0.01, width: 1001, height: 801 });

const CONF_NAMES = ['low', 'medium', 'high'];
const CONF_LEVEL = { low: 0, medium: 1, high: 2 };
const FACTOR_KEYS = ['sst', 'front', 'chl', 'depth', 'struct', 'slope'];
const WHY_KEY = { sst: 'sst', front: 'front', chl: 'chlorophyll', depth: 'depth', struct: 'structure', slope: 'slope' };
const NOTAKE_RE = /no-take|no take|no fishing|fishing is prohibited/i;

export const confName = (lvl) => CONF_NAMES[Math.max(0, Math.min(2, lvl))];

/** Linear trapezoid r in 0..1 (README trap without the edge scaling). */
export function trapR(x, min, optMin, optMax, max) {
  if (!(x > min) || !(x < max)) {
    // x exactly at an open edge with a zero-width ramp counts as inside
    if (x === min && optMin === min) return 1;
    if (x === max && optMax === max) return 1;
    return 0;
  }
  if (x < optMin) return (x - min) / (optMin - min);
  if (x <= optMax) return 1;
  return (max - x) / (max - optMax);
}
export function trap(x, p, edge) {
  return edge + (1 - edge) * trapR(x, p.min, p.opt_min, p.opt_max, p.max);
}

/** README logTrap: 1 inside [lo, hi]; linear in log10 down to 0 at lo/4 and hi*4. Returns r (0..1). */
export function logTrapR(chl, lo, hi) {
  if (chl >= lo && chl <= hi) return 1;
  const x = Math.log10(chl);
  if (chl < lo) {
    const a = Math.log10(lo / 4), b = Math.log10(lo);
    return Math.max(0, (x - a) / (b - a));
  }
  const a = Math.log10(hi), b = Math.log10(hi * 4);
  return Math.max(0, (b - x) / (b - a));
}

/** Compile the rules file into fast per-species objects. */
export function compileRules(rules) {
  const sc = rules.scoring;
  const regions = rules.regions.map((r) => ({ id: r.id, name: r.name, bbox: r.bbox }));
  const order = (rules.region_assignment?.priority_order || regions.map((r) => r.id)).map((id) => regions.findIndex((r) => r.id === id)).filter((i) => i >= 0);
  const structCfg = sc.structure_scoring;
  // weedlines: satellite Sargassum lifts S_front for open-water weed fish (rules optional_modifiers "sargassum")
  const sargMod = (sc.optional_modifiers || []).find((m) => m.id === 'sargassum' && m.implemented);
  const sargSet = new Set(sargMod?.species || []);
  const species = rules.species.map((sp) => {
    const w = { ...(sc.group_default_weights?.[sp.group] || {}), ...(sp.weights || {}) };
    const usesSst = sp.uses_sst_for_scoring !== false && sp.sst_c && sp.sst_c.min != null;
    const st = sp.structure || {};
    const seasonByRegion = regions.map((r) => (sp.season && sp.season[r.id]) || new Array(12).fill(0));
    const infoOnly = !!sp.info_only_note;
    // caught-here tier per region (2 common, 1 occasional, 0 rare = hidden and not scored); 1 if no list
    const tier = regions.map((r) => localTierOf(rules.regional_species?.regions?.[r.id], sp.id));
    return {
      id: sp.id, raw: sp, common: sp.common_name, group: sp.group, zones: sp.zones || [],
      inshore: (sp.zones || []).includes('inshore'),
      w: { sst: usesSst ? (w.sst || 0) : 0, front: w.front || 0, chl: sp.chlorophyll?.preferred_mg_m3 ? (w.chl || 0) : 0, depth: w.depth || 0, struct: w.struct || 0, slope: sp.slope?.target ? (w.slope || 0) : 0 },
      sst: usesSst ? sp.sst_c : null,
      lethal: sp.sst_c?.lethal_min ?? null,
      coldRule: !!sp.cold_rule,
      depth: sp.depth_ft,
      // optional per-region depth bands (Atlantic and Gulf shelves differ a lot)
      depthByRegion: regions.map((r) => sp.depth_ft_by_region?.[r.id] || null),
      depthGateMax: sp.depth_ft?.gate_max !== false,
      seasonalDepth: sp.seasonal_depth || null,
      frontSide: sp.front?.side || 'any',
      frontFloor: sp.front?.floor ?? 0.5,
      slope: sp.slope?.target ? { target: sp.slope.target, decayNm: sp.slope.decay_nm || 2, maxNm: sp.slope.max_distance_nm || 8, floor: sp.slope.floor ?? 0.4 } : null,
      // boost where a temperature break crosses the shelf-edge ledge (js/ledge.js); env.dLB/sLB from the worker
      ledgeBreak: sp.ledge_break?.bonus > 0 ? { bonus: sp.ledge_break.bonus, maxNm: sp.ledge_break.max_distance_nm ?? 2, decayNm: sp.ledge_break.decay_nm ?? 1 } : null,
      weed: sargSet.has(sp.id),
      chlPref: sp.chlorophyll?.preferred_mg_m3 || null,
      chlEdgeW: sp.chlorophyll?.edge_weight || 0,
      struct: {
        preferred: new Set(st.preferred_types || []), avoid: new Set(st.avoid_types || []),
        maxNm: st.max_distance_nm || 0, decayNm: st.decay_nm || (st.max_distance_nm ? st.max_distance_nm / 3 : 0),
        floor: st.floor ?? 0.3,
        relief: st.relief_pref || 'none',
        typeMult: st.type_multiplier || null,  // e.g. natural hard bottom over modules for red grouper
      },
      season: seasonByRegion,
      tier,
      conf: CONF_LEVEL[sp.overall_confidence] ?? 1,
      seasonEstimate: sp.season_basis === 'estimate',
      infoOnly,
    };
  });
  const ra = rules.region_assignment || {};
  const mods = compileModifiers(rules, regions, species); // written modifiers (js/modifiers.js), sets sp.mod
  // sub-areas override their parent region's tiers inside their bbox (e.g. Treasure Coast, Biscayne)
  const subareas = (rules.regional_species?.subareas || []).map((a) => ({
    id: a.id, name: a.name, parent: regions.findIndex((r) => r.id === a.parent), bbox: a.bbox,
    over: Object.fromEntries(['common', 'occasional', 'rare'].flatMap((k, i) => (a[k] || []).map((id) => [id, 2 - i]))),
  }));
  return {
    mods, subareas, localNames: rules.regional_species?.local_names || {},
    exclude: (ra.exclude_boxes || []).map((b) => b.bbox), fallbackDeg: ra.fallback_max_deg ?? Infinity,
    regions, order, species, byId: Object.fromEntries(species.map((s) => [s.id, s])),
    typeQuality: structCfg.type_quality, confFactor: structCfg.point_confidence_factor,
    posErr: structCfg.position_error_nm || {}, density: structCfg.density_bonus || { per_candidate: 0.05, cap: 0.15 },
    relief: structCfg.relief_scaling || null,
    minScore: sc.display?.min_score_to_show ?? 40,
    classes: sc.display?.classes || [{ min: 40, label: 'fair' }, { min: 60, label: 'good' }, { min: 75, label: 'very good' }],
    coldRefugeFt: sc.gates?.cold_refuge_depth_ft ?? 6,
    chlMaskFt: sc.coastal_chl_mask?.inside_depth_ft ?? 66,
    sargReachNm: sargMod?.reach_nm ?? 2,
  };
}

/** Region index for a point: first bbox in priority order, else the nearest bbox edge
 *  within C.fallbackDeg. -1 = not Florida water (inside an exclude box such as the
 *  Bahamas banks, or too far from every region), which is never scored. */
export function regionOf(C, lon, lat) {
  for (const [w, s, e, n] of C.exclude || []) if (lon >= w && lon <= e && lat >= s && lat <= n) return -1;
  for (const i of C.order) {
    const [w, s, e, n] = C.regions[i].bbox;
    if (lon >= w && lon <= e && lat >= s && lat <= n) return i;
  }
  let best = 0, bd = Infinity;
  C.regions.forEach((r, i) => {
    const [w, s, e, n] = r.bbox;
    const dx = lon < w ? w - lon : lon > e ? lon - e : 0;
    const dy = lat < s ? s - lat : lat > n ? lat - n : 0;
    const d = dx * dx + dy * dy;
    if (d < bd) { bd = d; best = i; }
  });
  const lim = C.fallbackDeg ?? Infinity;
  return bd <= lim * lim ? best : -1;
}

// ---------------------------------------------------------------------------
// Region fish lists (rules.regional_species): which fish people actually catch in each area
// ---------------------------------------------------------------------------
function localTierOf(lists, id) {
  if (!lists) return 1;
  if (lists.common?.includes(id)) return 2;
  if (lists.occasional?.includes(id)) return 1;
  if (lists.rare?.includes(id)) return 0;
  return 1; // not listed: don't hide
}

/** Sub-area (or null) containing a point in region reg. */
export function subareaOf(C, reg, lon, lat) {
  for (const a of C.subareas || []) {
    if (a.parent !== reg) continue;
    const [w, s, e, n] = a.bbox;
    if (lon >= w && lon <= e && lat >= s && lat <= n) return a;
  }
  return null;
}

/** Caught-here tier for a fish at a point in region reg: 2 common, 1 occasional, 0 rare (hidden, not scored). */
export function localTier(C, sp, reg, lon, lat) {
  if (!(reg >= 0)) return 0;
  if (lon != null && lat != null) {
    for (const a of C.subareas || []) {
      if (a.parent !== reg || !(sp.id in a.over)) continue;
      const [w, s, e, n] = a.bbox;
      if (lon >= w && lon <= e && lat >= s && lat <= n) return a.over[sp.id];
    }
  }
  return sp.tier ? sp.tier[reg] : 1;
}

/** Season weight (0..1) for a fish at a point; 0 where it isn't caught (rare tier). */
export function localSeason(C, sp, reg, lon, lat, month) {
  if (!(reg >= 0) || !localTier(C, sp, reg, lon, lat)) return 0;
  return sp.season[reg][month - 1] || 0;
}

export function classOf(C, score) {
  let label = null;
  for (const c of C.classes) if (score >= c.min) label = c.label;
  return label;
}

// ---------------------------------------------------------------------------
// Structures
// ---------------------------------------------------------------------------
// v2 structure types score like their closest rated type (chart notes are also down-weighted by confidence)
const TYPE_ALIAS = {
  mapped_hardbottom: 'hardbottom_polygon', mapped_coral_reef: 'coral_reef',
  charted_coral_bottom: 'patch_reef',
  charted_rock_bottom: 'rock', charted_hard_bottom: 'unverified_reef_site',
};

/** Turn the structures GeoJSON into compact arrays (done once, on the main thread). */
export function packStructures(fc) {
  const n = fc.features.length;
  const lon = new Float32Array(n), lat = new Float32Array(n), depth = new Float32Array(n);
  const type = new Uint8Array(n), conf = new Uint8Array(n), notake = new Uint8Array(n);
  const relief = new Float32Array(n);
  const typeNames = [];
  const typeIdx = new Map();
  const names = new Array(n);
  fc.features.forEach((f, i) => {
    const p = f.properties || {};
    const [x, y] = f.geometry.coordinates;
    lon[i] = x; lat[i] = y;
    const d = p.depth_ft ?? p.depth_est_ft;
    depth[i] = d == null ? NaN : d;
    const t = TYPE_ALIAS[p.structure_type] || p.structure_type || 'other';
    if (!typeIdx.has(t)) { typeIdx.set(t, typeNames.length); typeNames.push(t); }
    type[i] = typeIdx.get(t);
    conf[i] = CONF_LEVEL[p.confidence] ?? 1;
    notake[i] = p.regulation_note && NOTAKE_RE.test(p.regulation_note) ? 1 : 0;
    names[i] = p.name || '';
    relief[i] = Number.isFinite(p.relief_ft) ? p.relief_ft : NaN;
  });
  return { n, lon, lat, depth, type, conf, notake, typeNames, names, relief };
}

const NATURAL = new Set(['ledge', 'coral_reef', 'patch_reef', 'rock', 'hardbottom_polygon', 'survey_hardbottom_station', 'charted_hard_bottom', 'unverified_reef_site']);
const BUCKET = 0.02;
const CELL_HALF_NM = 0.25;
/** Bucket index of the candidate structures for one species. */
export function buildStructIndex(C, sp, S) {
  const st = sp.struct;
  if (!(sp.w.struct > 0) || !(st.maxNm > 0)) return null;
  const confByLevel = [C.confFactor.low ?? 0.6, C.confFactor.medium ?? 0.85, C.confFactor.high ?? 1];
  const keep = [];
  // structure depth filter: the widest band over the species' regional bands
  let dMin = sp.depth.min, dMax = sp.depth.max;
  for (const b of sp.depthByRegion) if (b) { dMin = Math.min(dMin, b.min); dMax = Math.max(dMax, b.max); }
  for (let i = 0; i < S.n; i++) {
    const t = S.typeNames[S.type[i]];
    if (!st.preferred.has(t) || st.avoid.has(t) || S.notake[i]) continue;
    const d = S.depth[i];
    if (Number.isFinite(d) && (d < dMin || d > dMax)) continue;
    keep.push(i);
  }
  const bw = Math.ceil((GRID.east - GRID.west) / BUCKET) + 1, bh = Math.ceil((GRID.north - GRID.south) / BUCKET) + 1;
  const counts = new Uint32Array(bw * bh + 1);
  const key = new Int32Array(keep.length);
  keep.forEach((i, j) => {
    const bx = Math.floor((S.lon[i] - GRID.west) / BUCKET), by = Math.floor((S.lat[i] - GRID.south) / BUCKET);
    key[j] = bx < 0 || by < 0 || bx >= bw || by >= bh ? -1 : by * bw + bx;
    if (key[j] >= 0) counts[key[j] + 1]++;
  });
  for (let k = 1; k < counts.length; k++) counts[k] += counts[k - 1];
  const fill = counts.slice(0, -1);
  const items = new Int32Array(keep.length);
  keep.forEach((i, j) => { if (key[j] >= 0) items[fill[key[j]]++] = i; });
  const k0 = new Float32Array(S.n), err = new Float32Array(S.n);
  const rs = C.relief?.[st.relief];  // tall wrecks outrank low modules for species that want relief
  for (const i of keep) {
    const t = S.typeNames[S.type[i]];
    let k = (C.typeQuality[t] ?? 0.5) * confByLevel[S.conf[i]] * (st.typeMult?.[t] ?? 1);
    if (rs) {
      const h = S.relief?.[i];
      const miss = C.relief.missing || {};
      const f = Number.isFinite(h) ? rs.base + (1 - rs.base) * Math.min(1, h / rs.full_at_ft)
        : (miss[t] ?? (NATURAL.has(t) ? miss.natural : miss.other) ?? 0.85);
      k *= f;
    }
    k0[i] = Math.min(1, k);
    err[i] = C.posErr[t] || 0;  // rounded survey positions: allow for their position error
  }
  return { bw, bh, start: counts, items, k0, err, maxNm: st.maxNm, L: st.decayNm || st.maxNm / 3,
    dPer: C.density.per_candidate ?? 0.05, dCap: C.density.cap ?? 0.15 };
}

/** K (0..1) and the best structure index near lon/lat. */
export function structK(idx, S, lon, lat, out) {
  out.k = 0; out.best = -1; out.d = Infinity;
  if (!idx) return 0;
  const cosl = Math.cos(lat * Math.PI / 180);
  const rLat = (idx.maxNm + CELL_HALF_NM) / 60, rLon = rLat / cosl;
  const bx0 = Math.max(0, Math.floor((lon - rLon - GRID.west) / BUCKET)), bx1 = Math.min(idx.bw - 1, Math.floor((lon + rLon - GRID.west) / BUCKET));
  const by0 = Math.max(0, Math.floor((lat - rLat - GRID.south) / BUCKET)), by1 = Math.min(idx.bh - 1, Math.floor((lat + rLat - GRID.south) / BUCKET));
  let kmax = 0, count = 0;
  for (let by = by0; by <= by1; by++) {
    for (let bx = bx0; bx <= bx1; bx++) {
      const b = by * idx.bw + bx;
      for (let p = idx.start[b]; p < idx.start[b + 1]; p++) {
        const i = idx.items[p];
        const dy = (S.lat[i] - lat) * 60, dx = (S.lon[i] - lon) * 60 * cosl;
        // distance to the cell's footprint, not its centre: a reef anywhere inside a
        // ~0.6 nm cell counts as on it (half a cell is about 0.25 nm)
        const raw = Math.sqrt(dx * dx + dy * dy);
        const d = Math.max(0, raw - CELL_HALF_NM - idx.err[i]);
        if (d > idx.maxNm) continue;
        count++;
        const k = idx.k0[i] * Math.exp(-d / idx.L);
        if (k > kmax) { kmax = k; out.best = i; out.d = raw; }
      }
    }
  }
  const K = count ? Math.min(1, kmax + Math.min(idx.dCap, idx.dPer * (count - 1))) : 0;
  out.k = K;
  return K;
}

// ---------------------------------------------------------------------------
// One cell, one species
// ---------------------------------------------------------------------------
/**
 * Evaluate one species at one cell. env = {lon, lat, region, depth (ft or NaN),
 * sstF (NaN = none), front (-1..1 signed, NaN = none), chl (mg/m3, NaN = none),
 * edge (0..1 S_edge, NaN = none), chlAgeDays, sarg (0..1 Sargassum within reach, NaN = none),
 * sargDate}. month 1..12.
 * Returns null when gated out, else a detail object.
 */
export function evalCell(C, sp, env, month, structIdx, S, detail = false) {
  if (sp.infoOnly || !(env.region >= 0)) return null;
  const season = localSeason(C, sp, env.region, env.lon, env.lat, month);
  if (season <= 0) return null;
  const depth = env.depth;
  if (!(depth > 0)) return null;
  const D = sp.depthByRegion[env.region] || sp.depth;
  const gateMax = D.gate_max ?? sp.depthGateMax;
  if (depth < D.min || (gateMax && depth > D.max)) return null;
  // shallowest water right around the cell must also clear the minimum (grid error margin)
  // (offshore fish only: inshore fish with shallow minimums belong right against the shore)
  if (D.min >= 60 && Number.isFinite(env.depthMin) && env.depthMin < D.min + 10) return null; // +10 ft: grid vs chart error near drop-offs
  let conf = sp.conf;
  let dropped = false;
  const S_ = { sst: NaN, front: NaN, chl: NaN, depth: NaN, struct: NaN, slope: NaN };
  const sstC = Number.isFinite(env.sstF) ? (env.sstF - 32) * 5 / 9 : NaN;

  let gateLethal = 1;
  if (sp.lethal != null && Number.isFinite(sstC) && sstC <= sp.lethal) gateLethal = depth > C.coldRefugeFt ? 0.5 : 0;
  if (gateLethal === 0 && !detail) return null; // the card still explains the cold-kill warning

  if (sp.w.sst > 0) {
    if (Number.isFinite(sstC)) {
      let s = trap(sstC, sp.sst, 0);
      if (sp.coldRule && depth > C.coldRefugeFt) s = Math.max(s, 0.3);
      // bottom fish deeper than ~60 ft sit below the cold surface layer
      if (sp.group === 'reef_bottom' && depth > 60) s = Math.max(s, 0.4);
      S_.sst = s;
    } else dropped = true;
  }
  if (sp.w.front > 0) {
    if (Number.isFinite(env.front)) {
      let F = Math.abs(env.front);
      if ((sp.frontSide === 'warm' && env.front < 0) || (sp.frontSide === 'cold' && env.front > 0)) F *= 0.6;
      S_.front = sp.frontFloor + (1 - sp.frontFloor) * F;
    } else {
      // unknown (cloud gap): the old neutral 0.5, so a gap never beats water measured with no front
      S_.front = Math.max(sp.frontFloor, 0.5);
      dropped = true;
    }
  }
  // weedline seen by satellite at/near this cell (env.sarg 0..1, NaN = none/cloud): no weed = no effect
  let weedLift = false;
  if (sp.weed && sp.w.front > 0 && env.sarg > 0) {
    const s = 0.5 + 0.5 * env.sarg;
    if (s > S_.front) { S_.front = s; weedLift = true; }
  }
  let inMask = false;
  if (sp.w.chl > 0) {
    if (depth < C.chlMaskFt) {
      inMask = true; // coastal mask: chlorophyll not trusted, term dropped
      if (sp.chlEdgeW > 0) conf--;
    } else if (Number.isFinite(env.chl) && env.chl > 0) {
      const lvl = 0.3 + 0.7 * logTrapR(env.chl, sp.chlPref[0], sp.chlPref[1]);
      const e = sp.chlEdgeW;
      S_.chl = Number.isFinite(env.edge) ? (1 - e) * lvl + e * env.edge : lvl;
      if (sp.w.chl >= 0.1 && env.chlAgeDays > 3) conf--;
    } else dropped = true;
  }
  let opt = D;
  if (sp.seasonalDepth) {
    const rid = C.regions[env.region]?.id;
    const sd = sp.seasonalDepth.find((x) => x.months.includes(month) && (!x.regions || x.regions.includes(rid)));
    if (sd) opt = { min: D.min, opt_min: sd.opt_min, opt_max: sd.opt_max, max: D.max };
  }
  if (sp.w.depth > 0) S_.depth = depth > D.max ? 0.2 : trap(depth, opt, 0.2);
  if (sp.w.slope > 0) {
    // distance (nm) to steep bottom / the shelf break, precomputed from the depth grid
    const d = sp.slope.target === 'shelf_break' ? env.dBreak : env.dSteep;
    if (Number.isFinite(d)) {
      const K = d <= sp.slope.maxNm ? Math.exp(-d / sp.slope.decayNm) : 0;
      S_.slope = sp.slope.floor + (1 - sp.slope.floor) * K;
    } else S_.slope = sp.slope.floor;
  }
  const so = { k: 0, best: -1, d: Infinity };
  if (sp.w.struct > 0) {
    const K = structK(structIdx, S, env.lon, env.lat, so);
    S_.struct = sp.struct.floor + (1 - sp.struct.floor) * K;
  }
  let W = 0, acc = 0;
  for (const k of FACTOR_KEYS) {
    const v = S_[k];
    if (!Number.isFinite(v) || !(sp.w[k] > 0)) continue;
    W += sp.w[k];
    acc += sp.w[k] * Math.log(Math.max(v, 1e-6));
  }
  const hsi = W > 0 ? Math.exp(acc / W) : 0;
  // temperature break over the ledge: an interaction the geometric mean can't express
  // (break and drop each help a little alone; together they are the setup), so it is a
  // capped multiplier, full strength within ~0.25 nm of the line and fading over decayNm
  let ledgeK = 0;
  const lb = sp.ledgeBreak;
  if (lb && env.dLB <= lb.maxNm && env.sLB > 0) ledgeK = env.sLB * Math.exp(-Math.max(0, env.dLB - 0.25) / lb.decayNm);
  // written modifiers (tarpon arrival, upwelling, cold snap, red tide, mullet run): 1 when their inputs are missing
  const mo = detail ? { notes: [], cold: false } : null;
  const modK = modMult(C.mods, sp, env, month, sstC, depth, C.coldRefugeFt, mo);
  const score = Math.min(100, Math.round(100 * season * gateLethal * hsi * (1 + (lb ? lb.bonus : 0) * ledgeK) * modK));
  if (dropped) conf--;
  if (sp.seasonEstimate) conf--;
  conf = Math.max(0, Math.min(sp.conf, conf));
  if (!detail) return { score, conf };
  return { score, conf, season, gateLethal, modK, modNotes: mo.notes, coldStress: mo.cold, S: S_, sstC, depth, opt, inMask, structBest: so.best, structDist: so.d, dropped,
    ledgeK, ledgeDist: ledgeK > 0 ? env.dLB : NaN, ledgeDT: ledgeK > 0 ? env.dTLB : NaN,
    weedLift, weedDate: weedLift ? env.sargDate || '' : '',
    slopeDist: sp.slope ? (sp.slope.target === 'shelf_break' ? env.dBreak : env.dSteep) : NaN };
}

// ---------------------------------------------------------------------------
// Explanation text (README "why" panel)
// ---------------------------------------------------------------------------
function limitingText(sp, k, r) {
  switch (k) {
    case 'sst':
      if (!Number.isFinite(r.sstC) || !sp.sst) return 'water temperature unknown';
      return r.sstC < sp.sst.opt_min ? 'water a bit cool for them' : r.sstC > sp.sst.opt_max ? 'water a bit warm for them' : 'water temperature';
    case 'depth':
      return r.depth < r.opt.opt_min ? 'shallower than they usually like' : r.depth > r.opt.opt_max ? 'deeper than they usually like' : 'depth';
    case 'struct':
      if (!(r.structBest >= 0)) return 'no mapped reef or wreck right here';
      return r.structDist > 0.55 ? 'the nearest mapped reef or wreck is a short run away' : 'the structure here is a weaker or less certain match for them';
    case 'front': return 'no strong temperature break nearby';
    case 'chl': return 'water color not ideal for them';
    case 'slope': return 'well away from the drop-off they like';
    default: return k;
  }
}

function ledgeText(raw, r) {
  const dT = Number.isFinite(r.ledgeDT) && r.ledgeDT > 0 ? `${Math.round(r.ledgeDT)}°F ` : '';
  const where = r.ledgeDist <= 0.5 ? 'right here' : `about ${r.ledgeDist.toFixed(1)} nm from here`;
  return `A ${dT}temperature break crosses the ledge ${where} (magenta on the map). ${raw.ledge_break?.why || ''}`.trim();
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function weedText(date) {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(date || '');
  const when = m ? `, ${MON[+m[1] - 1]} ${+m[2]}` : '';
  return `Weedline/Sargassum nearby (satellite${when}). Fish hang under floating weed. Only big mats show from space and clouds leave gaps; mostly an April to October thing.`;
}

const MIN_W = 0.1;        // factors lighter than this never lead the card
const WHY_MIN_S = 0.7;    // only give a factor as a reason when it is actually good here
const HOLD_MIN_COST = 0.03; // a factor must cut the score by 3%+ to be named as holding it back

/** Plain-language pieces for one evaluated species (no HTML). */
export function explainParts(C, sp, r) {
  const raw = sp.raw;
  const terms = FACTOR_KEYS.filter((k) => Number.isFinite(r.S[k]) && sp.w[k] > 0 && !(k === 'chl' && r.inMask));
  const W = terms.reduce((a, k) => a + sp.w[k], 0) || 1;
  const top = terms.filter((k) => sp.w[k] >= MIN_W && r.S[k] >= WHY_MIN_S)
    .sort((a, b) => sp.w[b] * r.S[b] - sp.w[a] * r.S[a]).slice(0, 2);
  // how much each factor lowers the score (fraction): 1 - S^(w/W)
  const cost = (k) => 1 - Math.pow(Math.max(r.S[k], 1e-6), sp.w[k] / W);
  const worst = [...terms].sort((a, b) => cost(b) - cost(a))[0];
  const limits = [];
  const onLedgeBreak = r.ledgeK >= 0.15;
  if (worst && cost(worst) >= HOLD_MIN_COST && !(onLedgeBreak && (worst === 'front' || worst === 'slope'))) limits.push(limitingText(sp, worst, r));
  if (r.season > 0 && r.season <= 0.6) limits.push('not their peak season in this area');
  return {
    name: raw.common_name,
    score: r.score,
    cls: classOf(C, r.score),
    confidence: confName(r.conf),
    why: [
      ...(onLedgeBreak ? [ledgeText(raw, r)] : []),
      ...(r.weedLift ? [weedText(r.weedDate)] : []),
      // a front score lifted by weed is not a temperature break: don't give the break reason
      ...top.filter((k) => !((onLedgeBreak || r.weedLift) && k === 'front')).map((k) => raw.why?.[WHY_KEY[k]]),
    ].filter(Boolean),
    weed: !!r.weedLift,
    ledgeBoost: onLedgeBreak ? Math.round(100 * (sp.ledgeBreak?.bonus || 0) * r.ledgeK) : 0,
    limiting: limits.length ? limits.join('; ') : null,
    season: raw.why?.season || '',
    cold: r.gateLethal < 1,
    // written modifier notes (js/modifiers.js); the cold-kill warning already covers cold stress
    notes: (r.modNotes || []).filter((n) => !(r.gateLethal < 1 && n.id === 'cold')),
    coldStress: !!r.coldStress,
  };
}
