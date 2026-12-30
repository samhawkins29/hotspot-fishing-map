// Hot spot scoring engine (pure functions, no DOM). Used by js/hotspot-worker.js
// and by the unit checks in dev/hotspots.html.
//
// Implements the Habitat Suitability Index described in data/hotspot-rules.json
// (see hotspot-rules-README.md and docs/SCORING.md): season gate and weight x gates x
// weighted geometric mean of SST, front, chlorophyll, depth, slope and structure
// factors x capped extras, scaled to 0..100.
// Scores are relative habitat suitability, not catch predictions.

import { compileModifiers, modMult, capExtras } from './modifiers.js';
import { surveyTerm, surveyNear, blendSurvey } from './survey.js';
import { TOP_SCORE, MAIN_SHARE, MINOR_SHARE, MINOR_MIN, PLACE_FACTORS, WIDE_MAX, OLD_DAYS, UNSEEN_MAX, OLD_MAX, UNPROVEN_MAX, RARE_MAX, weakestMax, sourceMax, catchMax, holdScore, holdFine } from './score-scale.js';

const FLORIDA_GRID = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, step: 0.01, width: 1001, height: 801 };
export const WEST_GRID = Object.freeze({ ...FLORIDA_GRID, west: -98.5, east: -88.5 });
// a worker started with the name 'west' (js/hotspots-west.js) scores the Gulf west of Florida: same code, its own water
export const GRID = Object.freeze(globalThis.name === 'west' && typeof document === 'undefined' ? WEST_GRID : FLORIDA_GRID);

const CONF_NAMES = ['low', 'medium', 'high'];
const CONF_LEVEL = { low: 0, medium: 1, high: 2 };
const FACTOR_KEYS = ['sst', 'front', 'chl', 'depth', 'struct', 'slope'];
const WHY_KEY = { sst: 'sst', front: 'front', chl: 'chlorophyll', depth: 'depth', struct: 'structure', slope: 'slope' };
const NOTAKE_RE = /no-take|no take|no fishing|fishing is prohibited/i;

export const confName = (lvl) => CONF_NAMES[Math.max(0, Math.min(2, lvl))];

// ---------------------------------------------------------------------------
// Season (biology, not law): a gate plus a gentle weight, so habitat ranks the spots
// ---------------------------------------------------------------------------
/** Below this season value the fish is "not around" and never shows offshore. */
export const SEASON_GATE = 0.4;
/** Badges: "Hot month" at 0.75+, "Slow month" from the gate up to 0.6. */
export const SEASON_HOT = 0.75, SEASON_SLOW_BELOW = 0.6;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
/** Season weight (0.7..1) for season >= SEASON_GATE, else 0. A slow month still shows the
 *  best habitat, a step down from a hot month. */
export function seasonWeight(season) {
  if (!(season >= SEASON_GATE)) return 0;
  return 0.7 + 0.3 * clamp01((season - SEASON_GATE) / (1 - SEASON_GATE));
}
/** A slow-month fish tops out just under "very good" (75): it shows, but never as a top pick color. */
export const SLOW_MONTH_MAX = 74;
/** A fish whose best month in this region is still under 0.6 is only caught here now and then (most of
 *  these were raised to 0.5 on Dec 19 as "caught here occasionally"): it shows, badged "Uncommon here",
 *  and tops out at "fair" (59) so it never looks like a local staple. */
export const UNCOMMON_MAX = 59;
/** 'hot' | 'slow' | 'uncommon' | null for a season value (0..1); peak = the fish's best month in the region. */
export function seasonBadge(season, peak = 1) {
  if (!(season >= SEASON_GATE)) return null;
  if (peak < SEASON_SLOW_BELOW) return 'uncommon';
  if (season >= SEASON_HOT) return 'hot';
  if (season < SEASON_SLOW_BELOW) return 'slow';
  return null;
}
export const SEASON_BADGE_TEXT = { hot: 'Hot month', slow: 'Slow month', uncommon: 'Uncommon here' };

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

// How much a factor counts depends on how good its source is (data/source-grades.json, docs/SOURCE-RATINGS.md):
// full weight with a perfect source, half with none. The weights are averaged, so the better sourced factors gain.
const NO_SOURCE_WEIGHT = 0.5;
const TRUST_KEY = { sst: 'sst', front: 'front', chl: 'chlorophyll', depth: 'depth', struct: 'structure', slope: 'slope' };
const bySource = (w, trust) => (trust
  ? Object.fromEntries(Object.entries(w).map(([k, v]) => [k, v * (NO_SOURCE_WEIGHT + (1 - NO_SOURCE_WEIGHT) * (trust[TRUST_KEY[k]] || 0))]))
  : w);

const bandC = (f) => (f ? Object.fromEntries(['min', 'opt_min', 'opt_max', 'max'].map((k) => [k, (f[k] - 32) * 5 / 9])) : null);

/** Compile the rules file into fast per-species objects. rules.trust (from data/source-grades.json) is optional. */
export function compileRules(rules) {
  const sc = rules.scoring;
  const regions = rules.regions.map((r) => ({ id: r.id, name: r.name, bbox: r.bbox, more: r.more_boxes || [] }));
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
    const wRaw = { sst: usesSst ? (w.sst || 0) : 0, front: w.front || 0, chl: sp.chlorophyll?.preferred_mg_m3 ? (w.chl || 0) : 0, depth: w.depth || 0, struct: w.struct || 0, slope: sp.slope?.target ? (w.slope || 0) : 0 };
    const wSum = FACTOR_KEYS.reduce((a, k) => a + wRaw[k], 0) || 1, trust = rules.trust?.[sp.id];
    return {
      id: sp.id, raw: sp, common: sp.common_name, group: sp.group, zones: sp.zones || [],
      inshore: (sp.zones || []).includes('inshore'),
      w: bySource(wRaw, trust),
      // factors that can hold the score down on their own, by the fish's own weights (before the source ratings lighten them)
      main: FACTOR_KEYS.filter((k) => wRaw[k] / wSum >= MAIN_SHARE),
      minor: FACTOR_KEYS.filter((k) => wRaw[k] / wSum >= MINOR_SHARE - 1e-9 && wRaw[k] / wSum < MAIN_SHARE),
      sourceMax: sourceMax(FACTOR_KEYS.reduce((a, k) => a + wRaw[k] * (trust?.[TRUST_KEY[k]] || 0), 0) / wSum), // ratings not loaded: as unsourced
      wide: !FACTOR_KEYS.some((k) => PLACE_FACTORS.includes(k) && wRaw[k] / wSum >= MAIN_SHARE),
      sst: usesSst ? sp.sst_c : null,
      lethal: sp.sst_c?.lethal_min ?? null,
      coldRule: !!sp.cold_rule,
      depth: sp.depth_ft,
      // optional per-region depth bands (Atlantic and Gulf shelves differ a lot)
      depthByRegion: regions.map((r) => sp.depth_ft_by_region?.[r.id] || null),
      // same idea for surface temperature out here (sst_f_by_region is the inshore map's own)
      sstByRegion: regions.map((r) => (usesSst ? bandC(sp.offshore_sst_f_by_region?.[r.id]) : null)),
      depthGateMax: sp.depth_ft?.gate_max !== false,
      seasonalDepth: sp.seasonal_depth || null,
      frontSide: sp.front?.side || 'any',
      frontFloor: sp.front?.floor ?? 0.5,
      slope: sp.slope?.target ? { target: sp.slope.target, decayNm: sp.slope.decay_nm || 2, maxNm: sp.slope.max_distance_nm || 8, floor: sp.slope.floor ?? 0.4 } : null,
      // boost where a temperature break crosses the shelf-edge ledge (js/ledge.js); env.dLB/sLB from the worker
      ledgeBreak: sp.ledge_break?.bonus > 0 ? { bonus: sp.ledge_break.bonus, maxNm: sp.ledge_break.max_distance_nm ?? 2, decayNm: sp.ledge_break.decay_nm ?? 1 } : null,
      // fish that gather at deep oil and gas platforms (rules rig_bonus), only in the areas where that was shown
      rigBonus: sp.rig_bonus?.bonus > 0 ? { bonus: sp.rig_bonus.bonus, maxNm: sp.rig_bonus.max_distance_nm, decayNm: sp.rig_bonus.decay_nm, regions: regions.map((r) => sp.rig_bonus.regions.includes(r.id)) } : null,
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
      peak: seasonByRegion.map((a) => Math.max(0, ...a)), // best month per region (Uncommon here when under 0.6)
      tier,
      conf: CONF_LEVEL[sp.overall_confidence] ?? 1,
      seasonEstimate: sp.season_basis === 'estimate',
      infoOnly,
    };
  });
  const ra = rules.region_assignment || {};
  const salt = compileSalt(rules.salt, species), far = compileFar(rules.waters, regions, species, rules.bestWater);
  const mods = compileModifiers(rules, regions, species); // written modifiers (js/modifiers.js), sets sp.mod
  // sub-areas override their parent region's tiers inside their bbox (e.g. Treasure Coast, Biscayne)
  const subareas = (rules.regional_species?.subareas || []).map((a) => ({
    id: a.id, name: a.name, parent: regions.findIndex((r) => r.id === a.parent), bbox: a.bbox,
    over: Object.fromEntries(['common', 'occasional', 'rare'].flatMap((k, i) => (a[k] || []).map((id) => [id, 2 - i]))),
  }));
  return {
    salt, far, mods, subareas, localNames: rules.regional_species?.local_names || {},
    exclude: (ra.exclude_boxes || []).map((b) => b.bbox), fallbackDeg: ra.fallback_max_deg ?? Infinity,
    regions, order, species, byId: Object.fromEntries(species.map((s) => [s.id, s])),
    typeQuality: structCfg.type_quality, confFactor: structCfg.point_confidence_factor,
    posErr: structCfg.position_error_nm || {}, density: structCfg.density_bonus || { per_candidate: 0.05, cap: 0.15, min_separation_nm: 0.1 },
    relief: structCfg.relief_scaling || null,
    minScore: sc.display?.min_score_to_show ?? 40,
    classes: sc.display?.classes || [{ min: 40, label: 'fair' }, { min: 60, label: 'good' }, { min: 75, label: 'very good' }, { min: 90, label: 'prime' }],
    coldRefugeFt: sc.gates?.cold_refuge_depth_ft ?? 6,
    chlMaskFt: sc.coastal_chl_mask?.inside_depth_ft ?? 66,
    sargReachNm: sargMod?.reach_nm ?? 2,
  };
}

/** Fresh, mixed and salty water in bays and rivers (data/salinity-zones.json, given as rules.salt; optional). Unpacks the
 *  zone grid and sets sp.saltOut[zone] = 1 where the fish isn't found. How: docs/SCORING.md, "Fresh and salt water". */
function compileSalt(file, species) {
  if (!file?.rle) return null;
  const zone = new Uint8Array(file.grid.width * file.grid.height);
  for (let k = 0, i = 0; k < file.rle.length; k += 2) { zone.fill(file.rle[k], i, i + file.rle[k + 1]); i += file.rle[k + 1]; }
  for (const sp of species) {
    const out = file.species[sp.id]?.zones;
    if (!out) continue;
    sp.saltOut = new Uint8Array(file.zones.length + 1);
    for (const z of out) sp.saltOut[z] = 1;
  }
  return { ...file.grid, zone };
}

/** True where the water is too fresh for this fish, so it is never scored there (cobia up the St. Johns at Palatka). */
export function tooFresh(C, sp, lon, lat) {
  const g = C.salt;
  if (!g || !sp.saltOut) return false;
  const x = Math.round((lon - g.west) / g.step), y = Math.round((g.north - lat) / g.step);
  return x >= 0 && y >= 0 && x < g.width && y < g.height && sp.saltOut[g.zone[y * g.width + x]] === 1;
}

/** Water past the state line (data/fish-waters.json, given as rules.waters; optional). Unpacks the grid and sets
 *  sp.farOut[region] = 1 where boats out there don't catch the fish. How: docs/SCORING.md, "Bay and beach fish far offshore". */
function compileFar(file, regions, species, best) {
  if (!file?.far) return null;
  const far = new Uint8Array(file.grid.width * file.grid.height);
  for (let k = 0, i = 0; k < file.far.length; i += file.far[k++]) if (k % 2) far.fill(1, i, i + file.far[k]);
  for (const sp of species) if (file.species[sp.id]) sp.farOut = Uint8Array.from(regions, (r) => (file.species[sp.id][r.id] ? 1 : 0));
  // and sp.rareOut[region] = { near, off, not_in } where boats out there catch it far less often than closer in
  for (const sp of species) {
    const f = best?.species[sp.id], a = f?.areas && { ...f.areas, ...f.also };
    if (a) sp.rareOut = regions.map((r) => (a[r.id]?.fair ? a[r.id] : null));
  }
  return { ...file.grid, far };
}

/** Past state waters? */
function pastLine(C, lon, lat) {
  const g = C.far, x = Math.round((lon - g.west) / g.step), y = Math.round((g.north - lat) / g.step);
  return x >= 0 && y >= 0 && x < g.width && y < g.height && g.far[y * g.width + x] === 1;
}

/** The catch counts that hold this fish's score down here, or null: water past the state line where boats rarely catch it.
 *  How: docs/SCORING.md, "Fish boats catch closer in". */
export function rareOut(C, sp, region, month, depth, lon, lat) {
  const a = C.far && sp.rareOut?.[region];
  return a && depth >= a.fair && !a.not_in?.includes(month) && pastLine(C, lon, lat) ? a : null;
}

/** True where this fish doesn't live, so it is never scored there: too fresh, or a bay or beach fish too far offshore. */
export function wrongWater(C, sp, region, lon, lat) {
  if (tooFresh(C, sp, lon, lat)) return true;
  return !!C.far && !!sp.farOut?.[region] && pastLine(C, lon, lat);
}

/** Region index for a point: first bbox in priority order, else the nearest bbox edge
 *  within C.fallbackDeg. -1 = not Florida water (inside an exclude box such as the
 *  Bahamas banks, or too far from every region), which is never scored. */
export function regionOf(C, lon, lat) {
  for (const [w, s, e, n] of C.exclude || []) if (lon >= w && lon <= e && lat >= s && lat <= n) return -1;
  for (const i of C.order) {
    // more_boxes: extra water of the same area that its main box leaves out (the deep rigs west of the Panhandle)
    for (const [w, s, e, n] of [C.regions[i].bbox, ...(C.regions[i].more || [])]) if (lon >= w && lon <= e && lat >= s && lat <= n) return i;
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
  charted_coral_bottom: 'patch_reef', survey_reef_exact: 'survey_hardbottom_station', survey_reef_camera: 'survey_hardbottom_station',
  charted_rock_bottom: 'rock', charted_hard_bottom: 'unverified_reef_site',
};

/** Turn the structures GeoJSON into compact arrays (done once, on the main thread). */
export function packStructures(fc, fill = null) {
  // fill (data/reef-fill.json): nameless points spread over the mapped reef and hard bottom areas
  const own = fc.features.length;
  const features = !fill ? fc.features : fc.features.concat(fill.points.map(([x, y, t, d]) => ({
    geometry: { coordinates: [x, y] }, properties: { structure_type: fill.types[t], confidence: 'high', depth_est_ft: d || null } })));
  const n = features.length;
  const lon = new Float32Array(n), lat = new Float32Array(n), depth = new Float32Array(n);
  const type = new Uint8Array(n), conf = new Uint8Array(n), notake = new Uint8Array(n);
  const relief = new Float32Array(n);
  const typeNames = [];
  const typeIdx = new Map();
  // original (pre-alias) type, so per-type settings written for e.g. charted_hard_bottom still apply
  const origType = new Uint8Array(n), origNames = [], origIdx = new Map();
  const names = new Array(n);
  features.forEach((f, i) => {
    const p = f.properties || {};
    const [x, y] = f.geometry.coordinates;
    lon[i] = x; lat[i] = y;
    // a chart sounding over a wreck is its least depth (top of the wreck), not the bottom the
    // fish sit near: use the estimated bottom depth there when we have it
    const sounding = /^NOAA chart sounding/i.test(p.depth_source || '');
    const d = sounding && p.depth_est_ft != null ? p.depth_est_ft : (p.depth_ft ?? p.depth_est_ft);
    depth[i] = d == null ? NaN : d;
    const t0 = p.structure_type || 'other';
    const t = TYPE_ALIAS[t0] || t0;
    if (!typeIdx.has(t)) { typeIdx.set(t, typeNames.length); typeNames.push(t); }
    type[i] = typeIdx.get(t);
    if (!origIdx.has(t0)) { origIdx.set(t0, origNames.length); origNames.push(t0); }
    origType[i] = origIdx.get(t0);
    conf[i] = CONF_LEVEL[p.confidence] ?? 1;
    notake[i] = p.regulation_note && NOTAKE_RE.test(p.regulation_note) ? 1 : 0;
    names[i] = p.name || '';
    relief[i] = Number.isFinite(p.relief_ft) ? p.relief_ft : NaN;
  });
  return { n, lon, lat, depth, type, conf, notake, typeNames, names, relief, origType, origNames, own };
}

const NATURAL = new Set(['ledge', 'coral_reef', 'patch_reef', 'rock', 'hardbottom_polygon', 'survey_hardbottom_station', 'charted_hard_bottom', 'unverified_reef_site']);
const BUCKET = 0.02;
const CELL_HALF_NM = 0.25;
/** Bucket index of the candidate structures for one species. skip(i) (optional) drops more
 *  points, e.g. reefs inside a closed area that closes this fish all year. */
export function buildStructIndex(C, sp, S, skip = null) {
  const st = sp.struct;
  if (!(sp.w.struct > 0) || !(st.maxNm > 0)) return null;
  const confByLevel = [C.confFactor.low ?? 0.6, C.confFactor.medium ?? 0.85, C.confFactor.high ?? 1];
  const keep = [];
  // structure depth filter: the widest band over the species' regional bands
  let dMin = sp.depth.min, dMax = sp.depth.max;
  for (const b of sp.depthByRegion) if (b) { dMin = Math.min(dMin, b.min); dMax = Math.max(dMax, b.max); }
  for (let i = 0; i < S.n; i++) {
    const t = S.typeNames[S.type[i]];
    if (!st.preferred.has(t) || st.avoid.has(t) || st.avoid.has(S.origNames?.[S.origType[i]]) || S.notake[i]) continue; // avoid: by either name
    if (i >= (S.own ?? S.n) && sp.group !== 'reef_bottom') continue; // fill points are only tested on reef fish
    const d = S.depth[i];
    if (Number.isFinite(d) && (d < dMin || d > dMax)) continue;
    if (skip && skip(i)) continue;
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
  // k0 is capped at 1 for the score; kRaw keeps the uncapped value for the tie-break (G)
  const k0 = new Float32Array(S.n), kRaw = new Float32Array(S.n), err = new Float32Array(S.n), trap = new Uint8Array(S.n);
  const rs = C.relief?.[st.relief];  // tall wrecks outrank low modules for species that want relief
  for (const i of keep) {
    const t = S.typeNames[S.type[i]];
    // per-type settings by the original type first (charted_hard_bottom ...), then its alias
    const to = S.origNames ? S.origNames[S.origType[i]] : t;
    let k = (C.typeQuality[to] ?? C.typeQuality[t] ?? 0.5) * confByLevel[S.conf[i]] * (st.typeMult?.[t] ?? 1);
    if (rs) {
      const h = S.relief?.[i];
      const miss = C.relief.missing || {};
      const f = Number.isFinite(h) ? rs.base + (1 - rs.base) * Math.min(1, h / rs.full_at_ft)
        : (miss[t] ?? (NATURAL.has(t) ? miss.natural : miss.other) ?? 0.85);
      k *= f;
    }
    k0[i] = Math.min(1, k);
    kRaw[i] = k;
    trap[i] = to === 'survey_reef_exact' || to === 'survey_reef_camera' ? 1 : 0;
    err[i] = C.posErr[to] ?? C.posErr[t] ?? 0;  // rounded survey positions: allow for their position error
  }
  return { bw, bh, start: counts, items, k0, kRaw, err, trap, keep: Int32Array.from(keep), maxNm: st.maxNm, L: st.decayNm || st.maxNm / 3,
    dPer: C.density.per_candidate ?? 0.05, dCap: C.density.cap ?? 0.15, sepNm: C.density.min_separation_nm ?? 0,
    fullAtFt: rs?.full_at_ft ?? 20 };
}

/** K (0..1) and the best structure index near lon/lat. out.kFine = K without the caps
 *  (tie-break) and out.near = distinct candidates within 0.25 nm of the cell centre. */
const NEAR_NM = 0.25;
export function structK(idx, S, lon, lat, out) {
  out.k = 0; out.kOne = 0; out.best = -1; out.d = Infinity; out.kFine = 0; out.near = 0;
  if (!idx) return 0;
  const cosl = Math.cos(lat * Math.PI / 180);
  const rLat = (idx.maxNm + CELL_HALF_NM) / 60, rLon = rLat / cosl;
  const bx0 = Math.max(0, Math.floor((lon - rLon - GRID.west) / BUCKET)), bx1 = Math.min(idx.bw - 1, Math.floor((lon + rLon - GRID.west) / BUCKET));
  const by0 = Math.max(0, Math.floor((lat - rLat - GRID.south) / BUCKET)), by1 = Math.min(idx.bh - 1, Math.floor((lat + rLat - GRID.south) / BUCKET));
  let kmax = 0, kmaxRaw = 0;
  const own = S.own ?? S.n;
  let kOwn = 0, bestOwn = -1, dOwn = Infinity;
  // density bonus counts only candidates at least sepNm apart (greedy, strongest first), so a
  // reef logged twice a few yards apart counts once
  const hits = [];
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
        const e = Math.exp(-d / idx.L);
        const k = idx.k0[i] * e;
        hits.push(i, k, dx, dy);
        if (k > kmax) { kmax = k; out.best = i; out.d = raw; }
        if (i < own && k > kOwn) { kOwn = k; bestOwn = i; dOwn = raw; }
        const kr = idx.kRaw[i] * e;
        if (kr > kmaxRaw) kmaxRaw = kr;
      }
    }
  }
  if (!hits.length) return 0;
  // point at a real, named spot rather than a fill point when it is nearly as good
  if (out.best >= own && kOwn >= 0.8 * kmax) { out.best = bestOwn; out.d = dOwn; }
  let count = hits.length / 4;
  const sep = idx.sepNm;
  if (sep > 0 && count > 1) {
    const order = [];
    for (let j = 0; j < hits.length; j += 4) order.push(j);
    order.sort((a, b) => hits[b + 1] - hits[a + 1]);
    const kept = [];
    for (const j of order) {
      if (hits[j] >= own) continue; // fill points are area, not separate reefs: they never count toward the bonus
      // crews set several traps on one reef, so extra trap spots don't make it a bigger one
      let ok = !(kept.length && idx.trap[hits[j]]);
      if (ok) for (const q of kept) if (Math.hypot(hits[j + 2] - hits[q + 2], hits[j + 3] - hits[q + 3]) < sep) { ok = false; break; }
      if (ok) kept.push(j);
    }
    count = Math.max(1, kept.length);
    for (const j of kept) if (Math.hypot(hits[j + 2], hits[j + 3]) <= NEAR_NM) out.near++;
  } else {
    for (let j = 0; j < hits.length; j += 4) if (Math.hypot(hits[j + 2], hits[j + 3]) <= NEAR_NM) out.near++;
  }
  const bonus = Math.min(idx.dCap, idx.dPer * (count - 1));
  const K = Math.min(1, kmax + bonus);
  out.k = K;
  out.kOne = kmax; // the best single reef or wreck, without the bonus for others around it
  out.kFine = kmaxRaw + bonus;
  return K;
}

// ---------------------------------------------------------------------------
// One cell, one species
// ---------------------------------------------------------------------------
/**
 * Evaluate one species at one cell. env = {lon, lat, region, depth (ft or NaN),
 * sstF (NaN = none), front (-1..1 signed, NaN = none), chl (mg/m3, NaN = none),
 * edge (0..1 S_edge, NaN = none), chlAgeDays, sarg (0..1 Sargassum within reach, NaN = none),
 * sargDate, hasSst / hasChl (an image is loaded, so a missing reading is a cloud gap),
 * sstBackF (older daily blend here, NaN = none), chlBack (newest older daily chl here, mg/m3, NaN = none;
 * used only in a gap of today's image, see chlBackAdd), chlBackAgeDays (age of that reading), chlBackDate (its date, card only)}.
 * month 1..12.
 * Returns null when gated out, else a detail object. score is 0..100 (rounded); fine is the
 * unrounded value plus a small tie-break, used only to order spots that tie on score.
 */
// ---------------------------------------------------------------------------
// Chlorophyll cloud-gap fill (js/satellite.js builds it, js/hotspot-worker.js uses it):
// for each cell with no reading in today's image, the newest reading from the older daily
// images (data/sat/chl_YYYYMMDD.bin, uint16 (log10+3)*10000, 0 = none; _age.bin uint8 hours
// older than the image, 255 = none). Only dailies up to CHL_BACK_MAX_H (7 days) before today's
// image are read, and only readings up to CHL_BACK_MAX_READ_H (10 days) before it are used: each
// daily is itself already gap-filled from passes up to 6 days older (tools/fetch_satellite.py),
// so a 2-day-old daily can hold an 8-day-old reading. 10 days is an estimate: blue Gulf Stream /
// Loop Current water and green shelf water hold their color for a week or more, while the exact
// color edge moves daily (the edge term stays on today's image only). Fills over 3 days old lose
// one confidence level, the same as an old image.
// acc.lag = hours between that reading and today's image (255 = none); acc.extra = cells a daily
// saw that today's image missed (any age), for the "is today's image clear enough" check.
export const CHL_BACK_MAX_H = 168;
export const CHL_BACK_MAX_READ_H = 240;
export function chlBackInit(latest) {
  const n = latest.length;
  return { data: new Float32Array(n).fill(NaN), lag: new Uint8Array(n).fill(255), seen: new Uint8Array(n), filled: 0, extra: 0 };
}
/** Merge one older daily (raw uint16 values, optional uint8 age, image dayLagH hours before today's). Returns cells newly filled. */
export function chlBackAdd(acc, latest, raw, age, dayLagH) {
  if (!raw || raw.length !== latest.length || !(dayLagH > 0) || dayLagH > CHL_BACK_MAX_H) return 0;
  const dl = Math.round(dayLagH);
  let added = 0;
  for (let i = 0; i < raw.length; i++) {
    const r = raw[i];
    if (!r || latest[i] === latest[i]) continue; // no reading there, or today's image saw this spot
    if (!acc.seen[i]) { acc.seen[i] = 1; acc.extra++; }
    const lag = dl + (age && age[i] !== 255 ? age[i] : 0);
    if (lag > CHL_BACK_MAX_READ_H || lag >= acc.lag[i]) continue;
    if (acc.lag[i] === 255) { acc.filled++; added++; }
    acc.lag[i] = lag;
    acc.data[i] = Math.pow(10, r / 10000 - 3);
  }
  return added;
}

/** The deep oil or gas platform closest to a point, within maxNm: { d, name } or null. There are only a handful. */
export function nearestRig(S, lon, lat, maxNm) {
  if (!S?.typeNames) return null;
  if (!S.rigs) {
    const t = S.typeNames.indexOf('oil_platform');
    S.rigs = [];
    if (t >= 0) for (let i = 0; i < S.n; i++) if (S.type[i] === t) S.rigs.push(i);
  }
  let best = null;
  for (const i of S.rigs) {
    const dy = (lat - S.lat[i]) * 60, dx = (lon - S.lon[i]) * 60 * Math.cos(lat * Math.PI / 180), d = Math.hypot(dx, dy);
    if (d <= maxNm && !(best && best.d <= d)) best = { d, name: S.names?.[i] };
  }
  return best;
}

/** The surface temperature band this fish is scored with in this area. */
export const sstBand = (sp, reg) => sp.sstByRegion?.[reg] || sp.sst;

// a cloud gap in an image we do have: neutral, so it never beats measured, merely-fair water
const GAP_NEUTRAL = 0.6;     // SST cloud gap with no older blend reading: neutral-poor
const SURVEY_CONF_TRUST = 0.5; // survey trust (about 10 visits right here) that earns medium confidence
const SURVEY_FULL_STRUCT = 0.5; // structure match at which survey catches count in full; less on barer bottom no crew has worked
const CHL_GAP_NEUTRAL = 0.7; // chlorophyll gaps cover over half the water on most days: a gap only
                             // beats measured water that is a poor color match, and costs good water little
/** Limit for the time of year: no spot scores past it in a slow month or where the fish is uncommon. */
const seasonMax = (season, peak) => (peak < SEASON_SLOW_BELOW ? UNCOMMON_MAX : season < SEASON_SLOW_BELOW ? SLOW_MONTH_MAX : TOP_SCORE);
/** No spot here can score higher for this fish this month (0 = not shown), whatever the water: lets a search for the best spot skip cells. */
export function scoreCeiling(C, sp, env, month) {
  const season = localSeason(C, sp, env.region, env.lon, env.lat, month);
  if (!(season >= SEASON_GATE)) return 0;
  return holdScore(Math.min(Math.floor(sp.sourceMax), sp.wide ? WIDE_MAX : TOP_SCORE) * seasonWeight(season), seasonMax(season, sp.peak?.[env.region] ?? 1));
}
export function evalCell(C, sp, env, month, structIdx, S, detail = false) {
  if (sp.infoOnly || !(env.region >= 0)) return null;
  const season = localSeason(C, sp, env.region, env.lon, env.lat, month);
  // season gate: under 0.4 (or a fish not caught here) the fish is not shown
  if (!(season >= SEASON_GATE) || wrongWater(C, sp, env.region, env.lon, env.lat)) return null;
  const seasonW = seasonWeight(season);
  const depth = env.depth;
  if (!(depth > 0)) return null;
  const D = sp.depthByRegion[env.region] || sp.depth;
  const gateMax = D.gate_max ?? sp.depthGateMax;
  if (depth < D.min || (gateMax && depth > D.max)) return null;
  // shallowest water right around the cell must also clear the minimum (grid error margin)
  // (offshore fish only: inshore fish with shallow minimums belong right against the shore).
  // Reef fish that live on ledges and walls get a looser margin, or the wall itself is cut off.
  if (D.min >= 60 && Number.isFinite(env.depthMin)) {
    const wallFish = sp.group === 'reef_bottom' && (sp.slope || sp.struct.preferred.has('ledge'));
    // Sailfish: only the spot itself needs the margin (near_shallow_ok). With the water beside it counted too, the steep reef edge of the
    // Keys and southeast Florida was blank, where anglers tagged most of their sailfish. Not proven for wahoo, so wahoo keeps both.
    if (D.near_shallow_ok ? depth < D.min + 10 : wallFish ? env.depthMin < 0.85 * D.min : env.depthMin < D.min + 10) return null; // +10 ft: grid vs chart error near drop-offs
  }
  let conf = sp.conf;
  let dropped = false;
  const how = {}; // factors not measured here today: 'unseen' or 'old'
  const S_ = { sst: NaN, front: NaN, chl: NaN, depth: NaN, struct: NaN, slope: NaN };
  const sstC = Number.isFinite(env.sstF) ? (env.sstF - 32) * 5 / 9 : NaN;

  let gateLethal = 1;
  if (sp.lethal != null && Number.isFinite(sstC) && sstC <= sp.lethal) gateLethal = depth > C.coldRefugeFt ? 0.5 : 0;
  if (gateLethal === 0 && !detail) return null; // the card still explains the cold-kill warning

  if (sp.w.sst > 0) {
    // cloud gap: an older daily blend here if there is one, else neutral; no image at all: term dropped
    const backC = Number.isFinite(env.sstBackF) ? (env.sstBackF - 32) * 5 / 9 : NaN;
    const tC = Number.isFinite(sstC) ? sstC : env.hasSst ? backC : NaN;
    if (Number.isFinite(tC)) {
      let s = trap(tC, sstBand(sp, env.region), 0);
      if (sp.coldRule && depth > C.coldRefugeFt) s = Math.max(s, 0.3);
      // bottom fish deeper than ~60 ft sit below the cold surface layer
      if (sp.group === 'reef_bottom' && depth > 60) s = Math.max(s, 0.4);
      S_.sst = s;
      if (!Number.isFinite(sstC)) dropped = true;
      if (!Number.isFinite(sstC) || env.sstOld) how.sst = 'old';
    } else {
      S_.sst = GAP_NEUTRAL; // unknown water is never better than measured, merely fair water
      how.sst = 'unseen'; dropped = true;
    }
  }
  if (sp.w.front > 0) {
    if (Number.isFinite(env.front)) {
      let F = Math.abs(env.front);
      if ((sp.frontSide === 'warm' && env.front < 0) || (sp.frontSide === 'cold' && env.front > 0)) F *= 0.6;
      S_.front = sp.frontFloor + (1 - sp.frontFloor) * F;
      if (env.sstOld) how.front = 'old';
    } else {
      // unknown (cloud gap): as if there were no break, so not seeing never beats water measured with no front
      S_.front = sp.frontFloor;
      how.front = 'unseen'; dropped = true;
    }
  }
  // weedline seen by satellite at/near this cell (env.sarg 0..1, NaN = none/cloud): no weed = no effect
  let weedLift = false;
  if (sp.weed && sp.w.front > 0 && env.sarg > 0) {
    const s = 0.5 + 0.5 * env.sarg;
    if (s > S_.front) { S_.front = s; weedLift = true; how.front = null; }
  }
  let inMask = false, chlFrom = '';
  if (sp.w.chl > 0) {
    if (depth < C.chlMaskFt) {
      inMask = true; // coastal mask: chlorophyll not trusted, term dropped
      how.chl = 'old';
      if (sp.chlEdgeW > 0) conf--;
    } else if ((Number.isFinite(env.chl) && env.chl > 0) || (env.hasChl && env.chlBack > 0)) {
      // cloud gap in today's image: the newest older daily (up to 7 days back) that saw this spot,
      // with that reading's own age; no reading in any day: the neutral value below
      const back = !(Number.isFinite(env.chl) && env.chl > 0);
      const v = back ? env.chlBack : env.chl;
      const lvl = 0.3 + 0.7 * logTrapR(v, sp.chlPref[0], sp.chlPref[1]);
      const e = sp.chlEdgeW;
      S_.chl = Number.isFinite(env.edge) ? (1 - e) * lvl + e * env.edge : lvl;
      if (sp.w.chl >= 0.1 && (back ? env.chlBackAgeDays : env.chlAgeDays) > 3) conf--;
      if (back) chlFrom = env.chlBackDate || '?';
      // an older day, or color with no reading of its edges, is less than today's full picture
      if (back || !(env.chlAgeDays <= OLD_DAYS) || (e > 0 && !Number.isFinite(env.edge))) how.chl = 'old';
    } else {
      S_.chl = CHL_GAP_NEUTRAL;
      how.chl = 'unseen'; dropped = true;
    }
  }
  let opt = D;
  if (sp.seasonalDepth) {
    const rid = C.regions[env.region]?.id;
    const sd = sp.seasonalDepth.find((x) => x.months.includes(month) && (!x.regions || x.regions.includes(rid)));
    if (sd) opt = { min: D.min, opt_min: sd.opt_min, opt_max: sd.opt_max, max: D.max, seasonal: true };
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
  const so = { k: 0, kOne: 0, best: -1, d: Infinity, kFine: 0, near: 0 };
  let structFine = NaN;
  if (sp.w.struct > 0) {
    const K = structK(structIdx, S, env.lon, env.lat, so);
    S_.struct = sp.struct.floor + (1 - sp.struct.floor) * K;
    structFine = sp.struct.floor + (1 - sp.struct.floor) * so.kFine;
  }
  let W = 0, acc = 0, accFine = 0;
  for (const k of FACTOR_KEYS) {
    const v = S_[k];
    if (!Number.isFinite(v) || !(sp.w[k] > 0)) continue;
    W += sp.w[k];
    const lv = sp.w[k] * Math.log(Math.max(v, 1e-6));
    acc += lv;
    accFine += k === 'struct' ? sp.w[k] * Math.log(Math.max(structFine, 1e-6)) : lv;
  }
  let hsi = W > 0 ? Math.exp(acc / W) : 0;
  let hsiFine = W > 0 ? Math.exp(accFine / W) : 0;
  // what survey crews really caught around here (js/survey.js), for the reef fish it was shown to help
  const habitat = hsi;
  const rid = C.regions[env.region].id;
  let sure = 0; // how far catches stand in for the map's guess at the reef, 0..1
  const caught = C.survey ? surveyTerm(C.survey, sp.id, rid, env.lon, env.lat, depth) : null;
  if (caught) {
    const on = sp.w.struct > 0 ? Math.max(caught.onReef, Math.min(1, so.k / SURVEY_FULL_STRUCT)) : 1;
    sure = caught.trust * on;
    hsi = blendSurvey(hsi, caught, on);
    hsiFine = blendSurvey(hsiFine, caught, on);
  }
  // temperature break over the ledge: an interaction the geometric mean can't express
  // (break and drop each help a little alone; together they are the setup), so it is a
  // capped multiplier, full strength within ~0.25 nm of the line and fading over decayNm
  let ledgeK = 0;
  const lb = sp.ledgeBreak;
  if (lb && env.dLB <= lb.maxNm && env.sLB > 0) ledgeK = env.sLB * Math.exp(-Math.max(0, env.dLB - 0.25) / lb.decayNm);
  let rigK = 0, rig = null;
  if (sp.rigBonus?.regions[env.region]) {
    rig = nearestRig(S, env.lon, env.lat, sp.rigBonus.maxNm);
    if (rig) rigK = Math.exp(-Math.max(0, rig.d - 0.5) / sp.rigBonus.decayNm);
  }
  // written modifiers (tarpon arrival, upwelling, cold snap, red tide, mullet run): 1 when their inputs are missing
  const mo = detail ? { notes: [], cold: false } : null;
  const modK = modMult(C.mods, sp, env, month, sstC, depth, C.coldRefugeFt, mo);
  // cold-snap gate: open shallow flats in lasting cold-stress water (like the cold-kill gate)
  if (modK === 0 && !detail) return null;
  // extras (written modifiers x ledge-break and rig bonus) move the score at most 30% either way
  const extras = capExtras((1 + (lb ? lb.bonus : 0) * ledgeK) * (1 + (rigK > 0 ? sp.rigBonus.bonus : 0) * rigK) * modK);
  const peak = sp.peak?.[env.region] ?? 1;
  // the lowest limit wins (js/score-scale.js); a boost or good neighbors can't lift a spot past it
  let cap = Math.floor(sp.sourceMax), capKind = 'source', capKey = '';
  const limit = (m, kind, k) => { const c = Math.floor(m + 1e-9); if (c < cap) { cap = c; capKind = kind; capKey = k; } }; // whole points, as shown
  // fish caught here outweigh a weak guess about the bottom, by the same share as in the score
  for (const k of sp.main) {
    if (how[k]) limit(how[k] === 'unseen' ? UNSEEN_MAX : OLD_MAX, how[k], k);
    const v = k === 'struct' ? sp.struct.floor + (1 - sp.struct.floor) * so.kOne : S_[k];
    if (Number.isFinite(v)) limit(weakestMax(sure > 0 ? v ** (1 - sure) : v), k, '');
  }
  for (const k of sp.minor) if (how[k] || S_[k] < MINOR_MIN) limit(OLD_MAX, 'minor', k);
  if (sp.wide) limit(WIDE_MAX, 'wide', '');
  const rare = rareOut(C, sp, env.region, month, depth, env.lon, env.lat);
  if (rare) limit(RARE_MAX, 'rare', '');
  if (sp.group === 'reef_bottom') {
    if (caught && caught.trust >= SURVEY_CONF_TRUST) limit(catchMax(caught.rate), 'catch', '');
    else limit(UNPROVEN_MAX, 'unproven', '');
  }
  // the season, a penalty (red tide, upwelling) and cold-kill water take their share after the limit, so they always show
  const lift = 100 * Math.max(1, extras), take = seasonW * gateLethal * Math.min(1, extras);
  const score = holdScore(Math.min(lift * hsi, cap) * take, seasonMax(season, peak));
  // tie-break (under 1 point, never shown): taller relief past full credit (log scale), depth
  // near the middle of the core band, close to steep bottom, more distinct reefs within 0.25 nm
  let tb = 0;
  if (score > 0) {
    const h = so.best >= 0 ? S.relief?.[so.best] : NaN;
    const full = structIdx?.fullAtFt || 20;
    if (h > full) tb += 0.35 * Math.min(1, Math.log2(h / full) / 3);
    const half = (opt.opt_max - opt.opt_min) / 2;
    if (half > 0 && depth >= opt.opt_min && depth <= opt.opt_max) tb += 0.3 * (1 - Math.abs(depth - (opt.opt_min + half)) / half);
    if (Number.isFinite(env.dSteep)) tb += 0.2 * Math.exp(-env.dSteep);
    if (so.near > 0) tb += 0.15 * Math.min(1, so.near / 5);
  }
  const fine = score > 0 ? holdFine(holdFine(lift * hsiFine, cap) * take + tb, seasonMax(season, peak)) : 0;
  if (dropped) conf--;
  if (sp.seasonEstimate) conf--;
  conf = Math.max(0, Math.min(sp.conf, conf));
  if (caught && caught.trust >= SURVEY_CONF_TRUST) conf = Math.max(conf, 1); // real catches nearby: at least medium
  if (!detail) return { score, conf, fine };
  return { score, fine, conf, cap, capBy: capKey ? `${capKind}:${capKey}` : capKind, take, how, rare: capKind === 'rare' ? rare : null, season, seasonW, region: C.regions[env.region]?.id, badge: seasonBadge(season, peak), gateLethal, modK, extras, modNotes: mo.notes, coldStress: mo.cold, S: S_, sstC, sstBand: sstBand(sp, env.region), depth, opt, inMask, structBest: so.best, structDist: so.d, dropped,
    rig, ledgeK, ledgeDist: ledgeK > 0 ? env.dLB : NaN, ledgeDT: ledgeK > 0 ? env.dTLB : NaN,
    weedLift, weedDate: weedLift ? env.sargDate || '' : '',
    chlFrom, // YYYY-MM-DD of an older chlorophyll image used for a cloud gap here, '' = none
    survey: caught ? { ...surveyNear(C.survey, rid, env.lon, env.lat, depth, SURVEY_CARD_NM), effect: habitat > 0 ? hsi / habitat - 1 : 0 } : null,
    slopeDist: sp.slope ? (sp.slope.target === 'shelf_break' ? env.dBreak : env.dSteep) : NaN };
}

// ---------------------------------------------------------------------------
// Explanation text (README "why" panel)
// ---------------------------------------------------------------------------
function limitingText(sp, k, r) {
  switch (k) {
    case 'sst':
      if (!Number.isFinite(r.sstC) || !sp.sst) return 'water temperature unknown';
      return r.sstC < r.sstBand.opt_min ? 'water a bit cool for them' : r.sstC > r.sstBand.opt_max ? 'water a bit warm for them' : 'water temperature';
    case 'depth':
      return r.depth < r.opt.opt_min ? 'shallower than they usually like' : r.depth > r.opt.opt_max ? 'deeper than they usually like' : 'depth';
    case 'struct':
      if (!(r.structBest >= 0)) return 'no mapped reef or wreck right here';
      return r.structDist > 0.55 ? 'the nearest mapped reef or wreck is a short run away' : 'the structure here is a weaker or less certain match for them';
    case 'front': return r.how.front === 'unseen' ? 'no satellite reading of temperature breaks here today' : 'no strong temperature break nearby';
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

function rigText(raw, r) {
  return `${r.rig.d <= 0.5 ? 'Right at' : `${r.rig.d.toFixed(1)} nm from`} ${r.rig.name || 'an oil or gas platform'} (on NOAA's chart; check it's still there). ${raw.rig_bonus?.why || ''}`.trim();
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function chlFromText(date) {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(date || '');
  return `Water color from ${m ? `${MON[+m[1] - 1]} ${+m[2]}` : 'an older image'} (clouds since).`;
}
function weedText(date) {
  const m = /^\d{4}-(\d{2})-(\d{2})/.exec(date || '');
  const when = m ? `, ${MON[+m[1] - 1]} ${+m[2]}` : '';
  return `Weedline/Sargassum nearby (satellite${when}). Fish hang under floating weed. Only big mats show from space and clouds leave gaps; mostly an April to October thing.`;
}

const MIN_W = 0.1;        // factors lighter than this never lead the card
const WHY_MIN_S = 0.7;    // only give a factor as a reason when it is actually good here
const HOLD_MIN_COST = 0.03; // a factor must cut the score by 3%+ to be named as holding it back

const FACTOR_NAME = { sst: 'water temperature', front: 'temperature break', chl: 'water color', depth: 'depth', struct: 'reef or wreck', slope: 'drop-off' };
/** Why a fish is held down past the state line, for the card. n: { near: [boats that caught it, boats asked], off: [...] } */
export const rareText = (n) => `most boats this far out don't catch them: ${n.off[0]} of about ${roundTen(n.off[1])} did, against ${n.near[0]} of about ${roundTen(n.near[1])} closer to shore. Few of those boats were after this fish`;
const roundTen = (n) => (Math.round(n / 10) * 10).toLocaleString('en-US'); // how many boats is our count, not NOAA's
/** What kept a good spot from scoring higher (js/score-scale.js), or null when the factors themselves say it. */
function limitText(sp, r) {
  if (!r.capBy || r.score < Math.floor(r.cap * r.take) - 1) return null; // the limit didn't decide this score
  if (r.rare) return rareText(r.rare);
  if (r.score < 60) return null;
  const [kind, k] = r.capBy.split(':');
  if (kind === 'unseen') return `no satellite reading of the ${FACTOR_NAME[k]} here today, so it can't score as very good water`;
  if (kind === 'old') return `we have no fresh satellite reading of the ${FACTOR_NAME[k]} here`;
  if (kind === 'minor') return `the ${FACTOR_NAME[k]} here is not strong, or could not be seen today`;
  if (kind === 'wide') return `we can only judge this fish by ${sp.main.map((m) => FACTOR_NAME[m]).join(' and ') || 'its season'}, and that fits a lot of water`;
  if (kind === 'unproven') return 'we have no strong catch record for this fish right at this reef';
  if (kind === 'catch') return 'survey crews caught them here less often than on the best reefs in this area';
  if (kind === 'source') return 'part of what we know about this fish has no strong source yet';
  return null;
}

/** Why factor k is good here. The depth reason follows the band that was scored: this month's, then this region's. */
function whyText(raw, r, k) {
  if (k === 'depth' && r.opt?.seasonal) return `This time of year they are most often in about ${r.opt.opt_min}-${r.opt.opt_max} ft here.`;
  return raw.why_by_region?.[r.region]?.[WHY_KEY[k]] ?? raw.why?.[WHY_KEY[k]];
}

export const SURVEY_CARD_NM = 1.5;      // the card counts survey visits this close
const SURVEY_MIN_VISITS = 3;     // fewer than this says nothing
const SURVEY_MIN_EFFECT = 0.03;  // and the catches must move the score 3%+

/** "Survey traps and their cameras within 1.5 nm caught or saw them on 8 of 11 sets (2010-2023), against a usual 27%." and whether that helped. */
function surveyText(sp, r) {
  const v = r.survey;
  if (!v || Math.abs(v.effect) < SURVEY_MIN_EFFECT) return null;
  // few or mixed counts this close: the score leaned on visits a little farther out
  const wider = { good: v.effect > 0, text: `survey crews within 3 nm ${v.effect > 0 ? 'did well on them' : 'did not find many of them'}` };
  if (!(v.visits >= SURVEY_MIN_VISITS)) return wider;
  const hits = v.fish[sp.id] || 0, usual = v.usual[sp.id], good = v.effect > 0;
  // the score fades catches with distance; don't quote a count that points the other way
  if (good !== hits / v.visits > usual) return wider;
  const [who, unit] = { trapcam: ['survey traps and their cameras', 'sets'], camera: ['NOAA reef cameras', 'drops'] }[v.area.kind] || ['survey divers', 'dives'];
  const verb = v.area.kind === 'trapcam' ? 'caught or saw' : 'saw';
  const share = usual >= 0.01 ? `${Math.round(usual * 100)}%` : 'under 1%';
  return { good, text: `${who} within ${SURVEY_CARD_NM} nm ${verb} ${sizedFish(v.area.kind, sp.id)} on ${hits} of ${v.visits} ${unit} (${v.area.years.join('-')}), against a usual ${share}` };
}
// divers' counts of these fish are only the good-sized ones (docs/FOOD-WEB.md)
const DIVER_SIZED = new Set(['yellowtail_snapper', 'gray_snapper', 'mutton_snapper', 'lane_snapper', 'hogfish', 'red_grouper', 'black_grouper', 'gray_triggerfish']);
const sizedFish = (kind, id) => (kind === 'dive' && DIVER_SIZED.has(id) ? 'good-sized ones' : 'them');
const sentence = (t) => `${t[0].toUpperCase()}${t.slice(1)}.`;

/** Plain-language pieces for one evaluated species (no HTML). */
export function explainParts(C, sp, r) {
  const raw = sp.raw;
  const terms = FACTOR_KEYS.filter((k) => Number.isFinite(r.S[k]) && sp.w[k] > 0 && !(k === 'chl' && r.inMask));
  const W = terms.reduce((a, k) => a + sp.w[k], 0) || 1;
  const top = terms.filter((k) => sp.w[k] >= MIN_W && r.S[k] >= WHY_MIN_S && r.how[k] !== 'unseen')
    .sort((a, b) => sp.w[b] * r.S[b] - sp.w[a] * r.S[a]).slice(0, 2);
  // how much each factor lowers the score (fraction): 1 - S^(w/W)
  const cost = (k) => 1 - Math.pow(Math.max(r.S[k], 1e-6), sp.w[k] / W);
  const worst = [...terms].sort((a, b) => cost(b) - cost(a))[0];
  const survey = surveyText(sp, r);
  const limits = [];
  const held = limitText(sp, r), onLedgeBreak = r.ledgeK >= 0.15;
  if (worst && cost(worst) >= HOLD_MIN_COST && !(survey?.good && (worst === 'struct' || worst === 'depth')) && !(onLedgeBreak && (worst === 'front' || worst === 'slope')) && !(held && r.capBy.startsWith('unseen'))) limits.push(limitingText(sp, worst, r));
  if (survey && !survey.good) limits.unshift(survey.text);
  // the same factor is not named twice
  if (held && !(survey && !survey.good && r.capBy === 'catch') && !(limits.length && r.capBy === `minor:${worst}`)) limits.push(held);
  const badge = r.badge ?? seasonBadge(r.season);
  return {
    name: raw.common_name,
    score: r.score,
    // 'hot' | 'slow' | 'uncommon' | null: shown as a small "Hot month" / "Slow month" / "Uncommon here" pill on the card
    badge,
    badgeText: badge ? SEASON_BADGE_TEXT[badge] : '',
    cls: classOf(C, r.score),
    confidence: confName(r.conf),
    why: [
      ...(survey?.good ? [sentence(survey.text)] : []),
      ...(onLedgeBreak ? [ledgeText(raw, r)] : []),
      ...(r.rig ? [rigText(raw, r)] : []),
      ...(r.weedLift ? [weedText(r.weedDate)] : []),
      // a front score lifted by weed is not a temperature break: don't give the break reason
      ...top.filter((k) => !((onLedgeBreak || r.weedLift) && k === 'front')).map((k) => whyText(raw, r, k)),
    ].filter(Boolean),
    weed: !!r.weedLift,
    ledgeBoost: onLedgeBreak ? Math.round(100 * (sp.ledgeBreak?.bonus || 0) * r.ledgeK) : 0,
    limiting: limits.length ? limits.join('; ') : null,
    season: raw.why_by_region?.[r.region]?.season ?? (raw.why?.season || ''),
    cold: r.gateLethal < 1,
    // written modifier notes (js/modifiers.js); the cold-kill warning already covers cold stress
    notes: [
      ...(r.modNotes || []).filter((n) => !(r.gateLethal < 1 && n.id === 'cold')),
      // water color came from an older image (clouds over this spot since)
      ...(r.chlFrom && sp.w.chl > 0 && !r.inMask ? [{ id: 'chlold', text: chlFromText(r.chlFrom) }] : []),
    ],
    coldStress: !!r.coldStress,
  };
}
