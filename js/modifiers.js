// Written score modifiers from data/hotspot-rules.json scoring.optional_modifiers
// (pure functions, no DOM). Used by js/hotspot-engine.js (evalCell), js/hotspot-worker.js
// (per-cell inputs) and js/inshore.js (inshore map).
//
//   arrival_cue      migrating tarpon in NE/ECF/BIGBEND/PAN only once water reaches 26 C (x0.3, x0.7 after the cap)
//   upwelling        NE/ECF Jun-Sep: nearshore SST fell >= 8 F in 1-3 days -> x0.6 (x0.7 after the cap)
//   cold_snap        SST <= species cold_rule.stress_c for 2+ days: warning, shallow ~0
//   red_tide         Gulf coast bloom (>= 100,000 cells/L within ~5 nm) -> x0.2 (x0.7 after the cap)
//   fall_mullet_run  Sep-Nov near inlets and beaches -> x1.15 for mullet-run predators
//
// Every modifier needs its own input (SST history, red tide samples, month and place);
// when an input is missing the multiplier is 1, so scores never change without data.
//
// Cap (docs/SCORING.md): the combined extras (these modifiers times the ledge-break bonus)
// move a score by at most 30% either way, so x0.2 red tide, x0.3 tarpon arrival and x0.6
// upwelling all end up as x0.7. The one exception is a gate, not a factor: a lasting cold
// snap zeroes open shallow flats (modMult returns exactly 0), like the cold-kill gate.

const DEF = {
  arrival_cue: { factor: 0.3 },
  upwelling: { factor: 0.6, drop_f: 8, max_days: 3, months: [6, 7, 8, 9], regions: ['NE', 'ECF'], max_depth_ft: 66, groups: ['coastal_pelagic', 'inshore'] },
  cold_snap: { min_days: 2 },
  red_tide: { factor: 0.2, bloom_cells_per_l: 100000, footprint_nm: 5, max_age_days: 21, regions: ['SW', 'BIGBEND', 'PAN'], groups: ['reef_bottom', 'inshore'] },
  fall_mullet_run: {
    factor: 1.15, months: [9, 10, 11], regions: ['NE', 'ECF', 'SE', 'SW', 'BIGBEND', 'PAN'],
    species: ['common_snook', 'tarpon', 'red_drum', 'bluefish', 'crevalle_jack'],
    inlet_nm: 2, beach_depth_ft: 20, beach_nm: 2,
  },
};

export const EXTRAS_CAP = Object.freeze({ min: 0.7, max: 1.3 });

/** Clamp the combined extras multiplier to the cap; exactly 0 (cold-snap gate) stays 0. */
export function capExtras(k) {
  if (k === 0) return 0;
  if (!Number.isFinite(k)) return 1;
  return Math.min(EXTRAS_CAP.max, Math.max(EXTRAS_CAP.min, k));
}

const F2C = (f) => (f - 32) * 5 / 9;
const C2F = (c) => c * 9 / 5 + 32;

/** Compile the modifier settings and attach sp.mod to each compiled species. */
export function compileModifiers(rules, regions, species = []) {
  const byId = Object.fromEntries((rules.scoring?.optional_modifiers || []).map((m) => [m.id, m]));
  const P = (id) => ({ ...DEF[id], ...(byId[id]?.params || {}) });
  const ridx = (ids) => new Set((ids || []).map((id) => regions.findIndex((r) => r.id === id)).filter((i) => i >= 0));
  const ar = P('arrival_cue'), up = P('upwelling'), cs = P('cold_snap'), rt = P('red_tide'), mr = P('fall_mullet_run');
  const M = {
    ar: { factor: ar.factor },
    up: { ...up, regions: ridx(up.regions), months: new Set(up.months), groups: new Set(up.groups) },
    cs: { minDays: cs.min_days },
    rt: { ...rt, regions: ridx(rt.regions), groups: new Set(rt.groups) },
    mr: { ...mr, regions: ridx(mr.regions), months: new Set(mr.months), species: new Set(mr.species) },
  };
  for (const sp of species) {
    const raw = sp.raw || {};
    const ac = raw.arrival_cue;
    sp.mod = {
      name: raw.common_name || sp.id,
      stressC: Number.isFinite(raw.cold_rule?.stress_c) ? raw.cold_rule.stress_c : null,
      arrival: ac && Number.isFinite(ac.sst_c) ? { c: ac.sst_c, regions: ridx(ac.regions) } : null,
      up: M.up.groups.has(sp.group),
      rt: M.rt.groups.has(sp.group),
      mullet: M.mr.species.has(sp.id),
    };
  }
  return M;
}

/**
 * Score multiplier for one species at one place. ctx = { region (index), sstF,
 * sstPrevF (yesterday's daily blend, NaN/undefined = none), sstDropF (largest SST drop
 * over the last 1-3 days, °F), redTide (truthy inside a bloom footprint), mullet
 * (truthy near an inlet or beach), unknownShallow (truthy: treat NaN depth as a
 * shallow flat in a cold snap) }. sstC = water temperature here (°C, NaN = none),
 * depth in ft (NaN = unknown). out (optional) gets .notes [{id, text, warn}] and .cold.
 */
export function modMult(M, sp, ctx, month, sstC, depth, refugeFt, out = null) {
  const m = sp.mod;
  if (!M || !m) return 1;
  let k = 1;
  const reg = ctx.region;
  // cold snap: water at the cold-stress level, ideally for 2+ days (daily blend history)
  if (m.stressC != null && sstC <= m.stressC) {
    const prevC = F2C(ctx.sstPrevF);
    const lasting = M.cs.minDays <= 1 || !Number.isFinite(prevC) || prevC <= m.stressC;
    if (lasting) {
      // open shallow flats: fish have left or are stunned. Unknown chart depth counts as shallow
      // when the caller says so (inshore cells added only because they sit on a mapped seagrass
      // bed or oyster bar); unknown depth elsewhere (charted rivers and canals) stays a refuge
      if (depth <= refugeFt || (ctx.unknownShallow && !Number.isFinite(depth))) k = 0;
      if (out) {
        out.cold = true;
        out.notes.push({ id: 'cold', warn: true, text: `Cold-stress water (about ${Math.round(C2F(sstC))}°F): fish crowd into deep canals, rivers, creeks and deep holes until it warms. Please don't target cold-stunned fish.` });
      }
    }
  }
  // migrating tarpon follow the 26 C isotherm north (Luo et al. 2020)
  if (m.arrival && m.arrival.regions.has(reg) && sstC < m.arrival.c) {
    k *= M.ar.factor;
    if (out) out.notes.push({ id: 'arrival', text: `Migrating ${m.name.toLowerCase()} arrive here once the water near shore reaches about ${Math.round(C2F(m.arrival.c))}°F; it's ${Math.round(C2F(sstC))}°F now.` });
  }
  // summer upwelling: cold bottom water pushed to the beach
  if (m.up && ctx.sstDropF >= M.up.drop_f && M.up.regions.has(reg) && M.up.months.has(month) && depth < M.up.max_depth_ft) {
    k *= M.up.factor;
    if (out) out.notes.push({ id: 'upwelling', text: 'Cold upwelling water near shore: fish such as kings and cobia often slide deeper until it warms.' });
  }
  if (m.rt && ctx.redTide && M.rt.regions.has(reg)) {
    k *= M.rt.factor;
    if (out) out.notes.push({ id: 'redtide', warn: true, text: "Red tide reported near here: fish often leave or die off. Check FWC's red tide map.", link: 'https://myfwc.com/research/redtide/statewide/' });
  }
  if (m.mullet && ctx.mullet && M.mr.months.has(month) && M.mr.regions.has(reg)) {
    k *= M.mr.factor;
    if (out) out.notes.push({ id: 'mullet', text: 'Fall mullet run: predators often follow the mullet schools along beaches and inlets.' });
  }
  return k;
}

// ---------------------------------------------------------------------------
// Grids (grid = { north, west, step, width, height }, row 0 = north)
// ---------------------------------------------------------------------------
function stamp(mask, grid, lon, lat, rNm) {
  const ry = Math.ceil(rNm / (grid.step * 60));
  const cosl = Math.cos(lat * Math.PI / 180);
  const rx = Math.ceil(ry / cosl);
  const cx = Math.round((lon - grid.west) / grid.step), cy = Math.round((grid.north - lat) / grid.step);
  for (let y = Math.max(0, cy - ry); y <= Math.min(grid.height - 1, cy + ry); y++) {
    const dy = (grid.north - y * grid.step - lat) * 60;
    for (let x = Math.max(0, cx - rx); x <= Math.min(grid.width - 1, cx + rx); x++) {
      const dx = (grid.west + x * grid.step - lon) * 60 * cosl;
      if (dx * dx + dy * dy <= rNm * rNm) mask[y * grid.width + x] = 1;
    }
  }
}

/** Bloom footprint (Uint8 per grid cell, 1 = within footprint_nm of a bloom-level sample) or null. */
export function redTideMask(data, M, grid, now = Date.now()) {
  const pts = data?.points;
  if (!Array.isArray(pts) || !pts.length || !M) return null;
  const thr = data.bloom_cells_per_l ?? M.rt.bloom_cells_per_l;
  const t = Date.parse(data.window?.to || data.generated || '');
  if (Number.isFinite(t) && now - t > M.rt.max_age_days * 864e5) return null; // stale file: no penalty
  const mask = new Uint8Array(grid.width * grid.height);
  let any = false;
  for (const p of pts) {
    const [lon, lat, cells] = p;
    if (!(cells >= Math.max(thr, M.rt.bloom_cells_per_l))) continue;
    stamp(mask, grid, lon, lat, M.rt.footprint_nm);
    any = true;
  }
  return any ? mask : null;
}

export function maskAt(mask, grid, lon, lat) {
  if (!mask) return 0;
  const x = Math.round((lon - grid.west) / grid.step), y = Math.round((grid.north - lat) / grid.step);
  return x < 0 || y < 0 || x >= grid.width || y >= grid.height ? 0 : mask[y * grid.width + x];
}

/** Chamfer distance (nm) from every cell to the nearest masked cell, Infinity past capNm. */
export function distanceField(mask, grid, capNm) {
  const W = grid.width, H = grid.height, N = W * H, dyNm = grid.step * 60;
  const D = new Float32Array(N).fill(Infinity);
  for (let i = 0; i < N; i++) if (mask[i]) D[i] = 0;
  const pass = (y0, y1, ys, x0, x1, xs) => {
    for (let y = y0; y !== y1; y += ys) {
      const dx = dyNm * Math.cos((grid.north - y * grid.step) * Math.PI / 180), dg = Math.hypot(dx, dyNm);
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
}

/** Fall mullet run zone: within inlet_nm of an inlet, or beach water (< beach_depth_ft within beach_nm of land). */
export function mulletZone(M, grid, depthCell, inlets) {
  const N = grid.width * grid.height;
  const land = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (!(depthCell[i] > 0)) land[i] = 1;
  const dShore = distanceField(land, grid, M.mr.beach_nm);
  const zone = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (depthCell[i] > 0 && depthCell[i] < M.mr.beach_depth_ft && dShore[i] <= M.mr.beach_nm) zone[i] = 1;
  for (const p of inlets || []) stamp(zone, grid, p.lon, p.lat, M.mr.inlet_nm);
  for (let i = 0; i < N; i++) if (land[i]) zone[i] = 0;
  return zone;
}

const dayOf = (d) => Date.parse(String(d).slice(0, 10) + 'T00:00:00Z') / 864e5;

/**
 * From a daily SST history [{date 'YYYY-MM-DD', grid {data °F}}] (any order) and the date
 * of the SST in use: { prev: grid from the day before that SST (for "2+ days" cold
 * stress), drop: Float32Array on the same grid with the largest fall (°F) from the
 * 1..maxDays earlier days to the newest day }. Either can be null.
 */
export function sstHistoryFields(hist, curDate, maxDays = 3) {
  const items = (hist || []).filter((h) => h?.grid?.data && h.date).sort((a, b) => (a.date < b.date ? -1 : 1));
  if (!items.length) return { prev: null, drop: null };
  const cur = curDate ? dayOf(curDate) : Infinity;
  const before = items.filter((h) => dayOf(h.date) < cur);
  const prev = before.length ? before.at(-1).grid : null;
  const last = items.at(-1), n = last.grid.data.length;
  const older = items.filter((h) => h !== last && h.grid.data.length === n && dayOf(last.date) - dayOf(h.date) >= 1 && dayOf(last.date) - dayOf(h.date) <= maxDays);
  let drop = null;
  if (older.length) {
    drop = new Float32Array(n).fill(NaN);
    const a = last.grid.data;
    for (let i = 0; i < n; i++) {
      if (!Number.isFinite(a[i])) continue;
      let best = NaN;
      for (const h of older) { const d = h.grid.data[i] - a[i]; if (Number.isFinite(d) && !(d <= best)) best = d; }
      drop[i] = best;
    }
  }
  return { prev, drop, grid: last.grid };
}

// ---------------------------------------------------------------------------
// Main thread: load the daily SST blend history and the red tide samples
// ---------------------------------------------------------------------------
const cache = new Map();
async function bin(url) {
  if (!cache.has(url)) {
    cache.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(url); return r.arrayBuffer(); }).then((buf) => {
      const dv = new DataView(buf), n = buf.byteLength >> 1, out = new Float32Array(n);
      for (let i = 0; i < n; i++) { const v = dv.getUint16(i * 2, true); out[i] = v === 0 ? NaN : v / 100; }
      return out;
    }).catch((e) => { cache.delete(url); throw e; }));
    while (cache.size > 8) cache.delete(cache.keys().next().value);
  }
  return cache.get(url);
}
let rtCache = { key: null, p: null };

/** { sstHist: [{date, grid}] (newest daily blends, up to 4) | null, redTide: json | null }. Never throws. */
export async function loadModInputs(manifest, base = 'data/sat/') {
  const out = { sstHist: null, redTide: null };
  if (!manifest) return out;
  const items = manifest.products?.sst_blend?.items || [];
  const g = manifest.grids?.sst;
  if (items.length && g) {
    const got = await Promise.all(items.slice(-4).map((it) => bin(base + it.file).then((data) => ({ date: it.date, grid: { ...g, data } })).catch(() => null)));
    out.sstHist = got.filter(Boolean);
    if (!out.sstHist.length) out.sstHist = null;
  }
  const key = base + '|' + (manifest.generated || '');
  if (rtCache.key !== key) {
    rtCache = { key, p: fetch(base + 'redtide_latest.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).catch(() => null) };
  }
  out.redTide = await rtCache.p;
  return out;
}
