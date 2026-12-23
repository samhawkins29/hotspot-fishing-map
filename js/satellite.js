// Sea surface temperature, chlorophyll and weedline (Sargassum) layers.
// Data come from data/sat/ (built by tools/fetch_satellite.py in GitHub Actions),
// so the browser never talks to NOAA directly and everything works offline once cached.
import { fetchArray, cellIndex, renderMercator, makeLUT, showCanvas, rgba } from './raster.js';
import { satFiles } from './offline.js';
import { CHL_BACK_MAX_H, chlBackInit, chlBackAdd } from './hotspot-engine.js';

const SST_IDS = { latest: 'sst_latest', pass: 'sst_pass', blend: 'sst_blend' };
const SST_NAMES = { sst_latest: 'Latest hourly', sst_pass: 'single pass', sst_blend: 'cloud-free blend' };

// Fishing-style SST ramp: purple/blue (cold) -> green -> yellow -> red (warm)
const SST_STOPS = [[0, '#2b0a6b'], [0.15, '#1f3fbf'], [0.32, '#1aa3d9'], [0.48, '#2fcf8a'], [0.62, '#c8e63c'], [0.76, '#ffc21a'], [0.88, '#ff6a00'], [1, '#c8102e']];
// Chlorophyll ramp: deep blue (clear) -> teal -> green -> olive/brown (turbid)
const CHL_STOPS = [[0, '#081d58'], [0.25, '#225ea8'], [0.45, '#1d91c0'], [0.6, '#41b6c4'], [0.72, '#7fcdbb'], [0.84, '#9ccc3c'], [0.93, '#a8a032'], [1, '#7a4f1e']];
const CHL_MIN_LOG = -2, CHL_MAX_LOG = 1; // 0.01 .. 10 mg/m3
const SARG_MIN_CLEAR_PCT = 25; // weed image with less clear water than this is not shown or scored (estimate)

const SST_LUT = makeLUT(SST_STOPS);
const CHL_LUT = makeLUT(CHL_STOPS);
const emptyFC = { type: 'FeatureCollection', features: [] };

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function fmtAge(h) {
  if (h == null || !isFinite(h)) return '';
  if (h < 1) return 'under 1 h old';
  if (h < 48) return `${Math.round(h)} h old`;
  return `${Math.round(h / 24)} days old`;
}
function fmtDay(dateStr) {
  const d = new Date(dateStr + 'T12:00:00Z');
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
}
// "Dec 16-18" (same month) or "Nov 30 - Dec 2"; one day when from is missing
function fmtDays(from, to) {
  if (!from || from === to) return fmtDay(to);
  if (from.slice(0, 7) === to.slice(0, 7)) return `${fmtDay(from)}–${Number(to.slice(8, 10))}`;
  return `${fmtDay(from)} – ${fmtDay(to)}`;
}

export function initSatellite(map, opts = {}) {
  const beforeId = opts.beforeLayerId;
  const BASE = opts.base || 'data/sat/';
  const saved = loadSaved();
  const state = {
    manifest: null,
    choice: saved.choice || 'latest', // 'latest' or a YYYY-MM-DD date
    daily: saved.daily || 'pass',      // 'pass' | 'blend' when a date is chosen
    range: { auto: true, min: 60, max: 80 },
    sst: null,  // {grid, age, item, productId}
    chl: null,  // {grid, age, item}
    outline: null,
  };
  const cache = new Map();
  const badges = new Set();
  const controlEls = new Set();

  const layerState = {
    // v2: more see-through default so contours, reefs and chart detail show through
    sst: { on: saved.sst?.on ?? true, opacity: saved.v === 2 ? (saved.sst?.opacity ?? 0.55) : 0.55 },
    chl: { on: saved.chl?.on ?? false, opacity: saved.v === 2 ? (saved.chl?.opacity ?? 0.55) : 0.55 },
    filled: { on: saved.filled?.on ?? false, opacity: saved.filled?.opacity ?? 1 },
    sarg: { on: saved.sarg?.on ?? false, opacity: saved.sarg?.opacity ?? 1 },
  };

  function loadSaved() {
    try { return JSON.parse(localStorage.getItem('hotspot.sat.v1')) || {}; } catch { return {}; }
  }
  function save() {
    try {
      localStorage.setItem('hotspot.sat.v1', JSON.stringify({ v: 2, choice: state.choice === 'latest' ? 'latest' : undefined, daily: state.daily, ...layerState }));
    } catch { /* ignore */ }
  }

  // ---------- data loading ----------
  function get(url, Type) {
    if (!cache.has(url)) cache.set(url, fetchArray(BASE + url, Type).catch((e) => { cache.delete(url); throw e; }));
    return cache.get(url);
  }
  async function getJSON(url) {
    const key = 'json:' + url;
    if (!cache.has(key)) cache.set(key, fetch(BASE + url).then((r) => { if (!r.ok) throw new Error(url); return r.json(); }).catch((e) => { cache.delete(key); throw e; }));
    return cache.get(key);
  }
  function gridDef(kind) {
    return state.manifest.grids[kind === 'chl' ? 'chl' : 'sst'];
  }
  async function loadSST(productId, item) {
    const raw = await get(item.file, Uint16Array);
    const data = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) data[i] = raw[i] === 0 ? NaN : raw[i] / 100;
    const age = item.age ? await get(item.age, Uint8Array) : null;
    // Weak signal can pair a new list with the picture saved from an earlier update. Label it by when
    // that picture was published, or its own time when remembered, not by the new list's time, and let the next check replace it.
    const made = Date.parse(state.manifest.generated);
    if (productId === 'sst_latest' && raw.published && raw.published < made) {
      leftover = true;
      let was = null;
      try { was = JSON.parse(localStorage.getItem('hotspot.sst.saved')); } catch { /* private mode */ }
      const t = was?.published === raw.published ? was.time : new Date(Math.min(Date.parse(item.time), raw.published)).toISOString();
      item = { ...item, time: t, date: t.slice(0, 10) };
    } else if (productId === 'sst_latest' && raw.published) {
      try { localStorage.setItem('hotspot.sst.saved', JSON.stringify({ published: raw.published, time: item.time })); } catch { /* ignore */ }
    }
    return { grid: { ...gridDef('sst'), data }, age, item, productId };
  }
  async function loadCHL(item) {
    const raw = await get(item.file, Uint16Array);
    const data = new Float32Array(raw.length);
    for (let i = 0; i < raw.length; i++) data[i] = raw[i] === 0 ? NaN : Math.pow(10, raw[i] / 10000 - 3);
    const age = item.age ? await get(item.age, Uint8Array) : null;
    return { grid: { ...gridDef('chl'), data }, age, item };
  }

  // Older daily chlorophyll for cloud gaps in today's image (hot spot scoring only): newest older
  // reading per spot from the dailies up to 7 days back (chlBackAdd in js/hotspot-engine.js). Built
  // once per data build and kept (one Float32 + one Uint8 grid, ~1.6 MB); each older file is read,
  // merged and dropped. Offline, days the service worker never cached are skipped quietly.
  // Skipped when today's image already covers 95%+ of the most water the dailies have ever shown
  // (remembered on this device after the first full pass), so a clear day costs nothing extra.
  const CHL_BACK_MIN_GAP = 0.05;
  let chlBackMemo = null; // { key, promise }
  function loadChlBack(items, latest) {
    const last = items.at(-1);
    const key = `${last.file}|${state.manifest?.generated || ''}`;
    if (chlBackMemo?.key === key) return chlBackMemo.promise;
    const promise = (async () => {
      const t0 = Date.parse(last.time);
      const lagOf = (it) => (t0 - Date.parse(it.time)) / 36e5;
      const older = items.slice(0, -1).filter((it) => lagOf(it) > 0 && lagOf(it) <= CHL_BACK_MAX_H).sort((a, b) => lagOf(a) - lagOf(b));
      if (!older.length) return null;
      const L = latest.data;
      let have = 0;
      for (let i = 0; i < L.length; i++) if (L[i] === L[i]) have++;
      const waterKey = `hs-chl-water-v1:${latest.width}x${latest.height}`;
      let water = 0;
      try { water = +localStorage.getItem(waterKey) || 0; } catch { /* private mode */ }
      if (water && have >= (1 - CHL_BACK_MIN_GAP) * water) return null;
      const acc = chlBackInit(L);
      for (const it of older) {
        let raw, age = null;
        try {
          raw = await fetchArray(BASE + it.file, Uint16Array);
          if (!it.age) continue; // without it the reading's age is unknown: skip the day
          age = await fetchArray(BASE + it.age, Uint8Array);
        } catch { continue; }
        chlBackAdd(acc, L, raw, age, lagOf(it));
      }
      try { if (have + acc.extra > water) localStorage.setItem(waterKey, String(have + acc.extra)); } catch { /* ignore */ }
      return acc.filled ? { grid: { ...latest, data: acc.data }, lag: acc.lag, filled: acc.filled } : null;
    })().catch(() => null);
    chlBackMemo = { key, promise };
    return promise;
  }

  // Weedlines: newest Sargassum grid (uint8 0..100, 255 none), skipped once older than
  // max_age_days because the weed drifts (tools/fetch_sargassum.py).
  // Newest image even when the latest download failed: shown with an "out of date" label, but a
  // stale one (older than max_age_days) is not used for hot spot scores because weed drifts.
  function pickSarg(forScoring = false) {
    const p = products().sargassum;
    const it = p?.items?.at(-1);
    if (!it?.date) return null;
    const ageDays = (Date.now() - Date.parse(it.date + 'T12:00:00Z')) / 864e5;
    const stale = ageDays > (p.max_age_days || 10);
    // mostly cloud: the few clear patches give square blobs and cloud-edge false weed, so show nothing
    const cloudy = Number.isFinite(it.clear_pct) && it.clear_pct < (p.min_clear_pct ?? SARG_MIN_CLEAR_PCT);
    if (forScoring && (stale || cloudy)) return null;
    // newer day(s) NOAA had but too cloudy: the build fell back to this older clear one
    const newer = p.newest?.date > it.date ? p.newest : null;
    return { ...it, ageDays, stale, cloudy, newer };
  }
  // Weed marks in water colder than this are dropped: Sargassum is a warm-water weed and winter
  // "weed" on the cold shelf is sensor noise (captain back-check, Dec 2026: blobs in 63-66 F water).
  // Estimate: Sargassum growth stops near 18-20 C (64-68 F); 68 F keeps the Gulf Stream edge.
  const SARG_MIN_F = 68;
  async function loadSarg(item) {
    if (item.cloudy) return { grid: { ...gridDef('chl'), data: new Uint8Array(0) }, item, empty: true };
    const data = (await get(item.file, Uint8Array)).slice();
    // newest daily blended water temp (no cloud gaps) to mask cold-water marks
    const blend = products().sst_blend?.items?.at(-1);
    const sst = blend ? await get(blend.file, Uint16Array).catch(() => null) : null;
    if (sst) {
      const cg = gridDef('chl'), sg = gridDef('sst');
      const cdx = (cg.east - cg.west) / (cg.width - 1), cdy = (cg.north - cg.south) / (cg.height - 1);
      const sdx = (sg.east - sg.west) / (sg.width - 1), sdy = (sg.north - sg.south) / (sg.height - 1);
      for (let y = 0; y < cg.height; y++) {
        const sy = Math.round((sg.north - (cg.north - y * cdy)) / sdy);
        if (sy < 0 || sy >= sg.height) continue;
        for (let x = 0; x < cg.width; x++) {
          const i = y * cg.width + x, v = data[i];
          if (!v || v === 255) continue;
          const sx = Math.round((cg.west + x * cdx - sg.west) / sdx);
          if (sx < 0 || sx >= sg.width) continue;
          const t = sst[sy * sg.width + sx];
          if (t && t / 100 < SARG_MIN_F) data[i] = 0;
        }
      }
    }
    return { grid: { ...gridDef('chl'), data }, item };
  }

  function products() { return state.manifest?.products || {}; }
  function dates() {
    const p = products();
    const set = new Set();
    for (const id of ['sst_pass', 'sst_blend', 'chl']) for (const it of p[id]?.items || []) set.add(it.date);
    return [...set].sort().reverse().slice(0, 7);
  }
  function pickSST() {
    const p = products();
    if (state.choice === 'latest') {
      if (p.sst_latest?.items?.length) return ['sst_latest', p.sst_latest.items[0]];
      // fall back to newest daily
      for (const id of ['sst_pass', 'sst_blend']) { const it = p[id]?.items; if (it?.length) return [id, it[it.length - 1]]; }
      return [null, null];
    }
    const order = state.daily === 'blend' ? ['sst_blend', 'sst_pass'] : ['sst_pass', 'sst_blend'];
    for (const id of order) {
      const it = (p[id]?.items || []).find((x) => x.date === state.choice);
      if (it) return [id, it];
    }
    return [null, null];
  }
  function pickCHL() {
    const items = products().chl?.items || [];
    if (!items.length) return null;
    if (state.choice === 'latest') return items[items.length - 1];
    // same day, else the newest earlier day
    let best = null;
    for (const it of items) if (it.date <= state.choice) best = it;
    return best || items[0];
  }

  // ---------- rendering ----------
  function autoRange() {
    if (!state.sst) return;
    const g = state.sst.grid;
    const b = map.getBounds();
    const vals = [];
    const x0 = Math.max(0, Math.floor((b.getWest() - g.west) / (g.east - g.west) * (g.width - 1)));
    const x1 = Math.min(g.width - 1, Math.ceil((b.getEast() - g.west) / (g.east - g.west) * (g.width - 1)));
    const y0 = Math.max(0, Math.floor((g.north - b.getNorth()) / (g.north - g.south) * (g.height - 1)));
    const y1 = Math.min(g.height - 1, Math.ceil((g.north - b.getSouth()) / (g.north - g.south) * (g.height - 1)));
    const step = Math.max(1, Math.floor(Math.sqrt(((x1 - x0 + 1) * (y1 - y0 + 1)) / 40000)));
    for (let y = y0; y <= y1; y += step) for (let x = x0; x <= x1; x += step) {
      const v = g.data[y * g.width + x];
      if (v === v) vals.push(v);
    }
    if (vals.length < 50) { // view has little water data: use the whole grid
      for (let i = 0; i < g.data.length; i += 7) { const v = g.data[i]; if (v === v) vals.push(v); }
    }
    if (!vals.length) return;
    vals.sort((a, b) => a - b);
    let lo = Math.floor(vals[Math.floor(vals.length * 0.02)]);
    let hi = Math.ceil(vals[Math.floor(vals.length * 0.98)]);
    if (hi - lo < 4) { const m = (hi + lo) / 2; lo = Math.floor(m - 2); hi = Math.ceil(m + 2); }
    state.range.min = lo; state.range.max = hi;
  }

  function renderSST() {
    if (!state.sst) { removeLayer('sat-sst'); return; }
    const { min, max } = state.range;
    const g = state.sst.grid, span = max - min || 1;
    const r = renderMercator(g, (i) => {
      const v = g.data[i];
      if (v !== v) return 0;
      const t = Math.max(0, Math.min(255, Math.round((v - min) / span * 255)));
      return SST_LUT[t];
    });
    showCanvas(map, 'sat-sst', r, beforeId, { 'raster-opacity': layerState.sst.opacity * dim, 'raster-resampling': 'linear' });
    applyVisibility();
  }
  function renderCHL() {
    if (!state.chl) { removeLayer('sat-chl'); return; }
    const g = state.chl.grid;
    const r = renderMercator(g, (i) => {
      const v = g.data[i];
      if (v !== v) return 0;
      const t = Math.max(0, Math.min(255, Math.round((Math.log10(v) - CHL_MIN_LOG) / (CHL_MAX_LOG - CHL_MIN_LOG) * 255)));
      return CHL_LUT[t];
    });
    showCanvas(map, 'sat-chl', r, map.getLayer('sat-sst') ? 'sat-sst' : beforeId, { 'raster-opacity': layerState.chl.opacity * dim, 'raster-resampling': 'linear' });
    applyVisibility();
  }
  function renderSarg() {
    if (!state.sarg || state.sarg.empty || !layerState.sarg.on) { removeLayer('sat-sarg'); return; }
    const d = state.sarg.grid.data;
    // yellow-green pixels, stronger where the mat is denser
    const r = renderMercator(state.sarg.grid, (i) => { const v = d[i]; return v && v !== 255 ? rgba(198, 255, 0, Math.round(150 + v)) : 0; });
    showCanvas(map, 'sat-sarg', r, beforeId, { 'raster-opacity': layerState.sarg.opacity });
    applyVisibility();
  }
  function removeLayer(id) {
    if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(id)) map.removeSource(id);
  }

  function ensureOutlineLayers() {
    if (map.getSource('sat-filled')) return;
    map.addSource('sat-filled', { type: 'geojson', data: emptyFC });
    const b = map.getLayer(beforeId) ? beforeId : undefined;
    map.addLayer({
      id: 'sat-filled-line', type: 'line', source: 'sat-filled',
      paint: { 'line-color': '#111111', 'line-width': 2, 'line-dasharray': [2, 2], 'line-opacity': layerState.filled.opacity },
    }, b);
    map.addLayer({
      id: 'sat-filled-label', type: 'symbol', source: 'sat-filled', minzoom: 6,
      layout: {
        'symbol-placement': 'line', 'symbol-spacing': 400, 'text-font': ['Noto Sans Regular'], 'text-size': 12,
        'text-field': ['case', ['<', ['get', 'age_h'], 48],
          ['concat', 'filled · ', ['to-string', ['get', 'age_h']], ' h old'],
          ['concat', 'filled · ', ['to-string', ['round', ['/', ['get', 'age_h'], 24]]], ' days old']],
      },
      paint: { 'text-color': '#111111', 'text-halo-color': '#ffffff', 'text-halo-width': 2, 'text-opacity': layerState.filled.opacity },
    }, b);
  }
  async function renderOutline() {
    ensureOutlineLayers();
    const src = state.sst?.item?.outline ? state.sst.item.outline : (layerState.chl.on && state.chl?.item?.outline) || null;
    let data = emptyFC;
    if (src && layerState.filled.on) {
      try { data = await getJSON(src); } catch { data = emptyFC; }
    }
    map.getSource('sat-filled')?.setData(data);
    applyVisibility();
  }

  // Fade water temp and chlorophyll while fish hot spots are showing: both use rainbow-like colors,
  // and at full strength you can't tell warm water from a high hot spot score (captain back-check).
  let dim = 1;
  function applyVisibility() {
    const vis = (id, on) => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'); };
    vis('sat-sst', layerState.sst.on);
    vis('sat-chl', layerState.chl.on);
    vis('sat-sarg', layerState.sarg.on);
    if (map.getLayer('sat-sarg')) map.setPaintProperty('sat-sarg', 'raster-opacity', layerState.sarg.opacity);
    vis('sat-filled-line', layerState.filled.on);
    vis('sat-filled-label', layerState.filled.on);
    if (map.getLayer('sat-sst')) map.setPaintProperty('sat-sst', 'raster-opacity', layerState.sst.opacity * dim);
    if (map.getLayer('sat-chl')) map.setPaintProperty('sat-chl', 'raster-opacity', layerState.chl.opacity * dim);
    if (map.getLayer('sat-filled-line')) map.setPaintProperty('sat-filled-line', 'line-opacity', layerState.filled.opacity);
    if (map.getLayer('sat-filled-label')) map.setPaintProperty('sat-filled-label', 'text-opacity', layerState.filled.opacity);
  }

  // Which past days are saved on this device, so the date chips can grey out the rest when offline.
  let savedDays = null;
  let dayNote = '';
  async function checkSaved() {
    if (!state.manifest || typeof caches === 'undefined') return;
    const p = products();
    const out = new Set();
    for (const d of dates()) {
      // saved = every file of the single pass or of the blend for that day is saved (grid and its age file)
      for (const id of ['sst_pass', 'sst_blend']) {
        const it = (p[id]?.items || []).find((x) => x.date === d);
        if (!it) continue;
        const files = [it.file, it.age].filter(Boolean);
        let all = true;
        for (const f of files) if (!(await caches.match(new URL(BASE + f, location.href).href, { ignoreSearch: true }).catch(() => null))) { all = false; break; }
        if (all) { out.add(d); break; }
      }
    }
    const changed = !savedDays || savedDays.size !== out.size || [...out].some((d) => !savedDays.has(d));
    savedDays = out;
    if (changed) refreshUI();
  }
  window.addEventListener('offline', () => { checkSaved(); refreshUI(); });
  window.addEventListener('online', () => refreshUI());

  let loadSeq = 0;
  async function loadView({ keepRange = false, triedOther = false } = {}) {
    if (!state.manifest) return;
    const seq = ++loadSeq;
    const [pid, item] = pickSST();
    const chlItem = pickCHL();
    try {
      const sst = pid && layerState.sst.on ? await loadSST(pid, item) : (pid ? { lazy: true, productId: pid, item } : null);
      // a water color day that isn't saved (offline) must not stop the water temp from showing
      const chl = chlItem && layerState.chl.on ? await loadCHL(chlItem).catch(() => null) : (chlItem ? { lazy: true, item: chlItem } : null);
      if (seq !== loadSeq) return;
      state.sst = sst && !sst.lazy ? sst : null;
      state.sstPick = pid ? { productId: pid, item: sst?.item || item } : null;
      state.chl = chl && !chl.lazy ? chl : null;
      state.chlPick = chlItem;
      if (state.range.auto && !keepRange) autoRange();
      renderSST();
      renderCHL();
      await renderOutline();
    } catch (e) {
      console.warn('satellite load failed', e);
      // a past day that isn't saved on this device (offline or weak signal): go back to the latest
      if (seq === loadSeq && state.choice !== 'latest') {
        // the single pass isn't saved but the cloud-free blend is (or the other way round): show that one
        const other = state.daily === 'blend' ? 'pass' : 'blend';
        if (!triedOther && (products()[`sst_${other}`]?.items || []).some((x) => x.date === state.choice)) {
          state.daily = other; save();
          return loadView({ keepRange, triedOther: true });
        }
        dayNote = `${fmtDay(state.choice)} isn't saved on this device, so the latest is shown.`;
        state.choice = 'latest'; save();
        return loadView({ keepRange });
      }
    }
    // weedlines on their own so an SST/chlorophyll failure never hides them (and vice versa)
    const sargItem = pickSarg();
    const sarg = sargItem && layerState.sarg.on ? await loadSarg(sargItem).catch(() => null) : null;
    if (seq !== loadSeq) return;
    state.sargPick = sargItem;
    state.sarg = sarg;
    renderSarg();
    refreshUI();
    checkSaved();
  }

  // ---------- manifest / auto refresh ----------
  // First load: whatever answers first (sw.js gives the saved copy after a few seconds of weak signal),
  // so the map is never empty. Every check after that must be a live answer (checkLive), because a saved
  // copy looks exactly like "nothing new" (Dec 22 2026: a tablet sat on a 25 h old picture all day).
  let lastGenerated = null;
  let leftover = false; // the picture on screen is older than its list (see loadSST)
  async function firstLoad() {
    try {
      const res = await fetch(BASE + 'manifest.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      await useManifest(await res.json());
    } catch (e) {
      if (!state.manifest) refreshUI('Satellite data not available offline yet.');
    }
  }
  async function useManifest(m) {
    const first = lastGenerated === null;
    lastGenerated = m.generated;
    state.manifest = m;
    cache.clear();
    leftover = false;
    if (state.choice !== 'latest' && !dates().includes(state.choice)) state.choice = 'latest';
    await loadView();
    opts.onChange?.(first ? 'init' : 'refresh');
  }

  async function live(file, ms) {
    const res = await fetch(BASE + file, { cache: 'no-store', signal: AbortSignal.timeout?.(ms) });
    if (!res.ok) return null;
    return { res, body: await res.arrayBuffer() };
  }
  /**
   * Ask the site itself for newer data. Downloads the whole new set before switching to it, so a
   * dropped signal leaves the old picture with its own (old) age, on screen and saved.
   * Returns 'new', 'same' or 'fail'.
   */
  async function checkLive() {
    try {
      const head = await live('manifest.json', 20000);
      if (!head) return 'fail';
      const m = JSON.parse(new TextDecoder().decode(head.body));
      if (lastGenerated && (m.generated < lastGenerated || (m.generated === lastGenerated && !leftover))) return 'same';
      const made = Date.parse(m.generated);
      const got = [['manifest.json', head]];
      await Promise.all(satFiles(m, { latestOnly: true }).map(async (f) => {
        const r = await live(f, 60000);
        if (!r) return; // not on the site: its layer copes on its own
        const published = Date.parse(r.res.headers.get('last-modified') || '');
        if (published < made) throw new Error(`${f} is not updated yet`); // the web host is mid-switch
        got.unshift([f, r]);
      }));
      if (typeof caches !== 'undefined') {
        try {
          const c = await caches.open('sat-v1'); // SAT in sw.js
          for (const [f, { res, body }] of got) await c.put(new URL(BASE + f, location.href).href, new Response(body, { headers: res.headers }));
        } catch { /* storage full or private mode: still show it */ }
      }
      await useManifest(m);
      return leftover ? 'fail' : 'new';
    } catch { return 'fail'; }
  }

  // Look again every 10 min while on screen (a tablet left open on the console never hides the page),
  // and soon after a miss: the tablet often wakes up a moment before its Wi-Fi does.
  const CHECK_MS = 10 * 60000, RETRY_MS = [15000, 45000, 120000, 300000];
  let firstLoading = null, checking = null, checkTimer = null, misses = 0;
  function refreshManifest() {
    checking ||= (async () => {
      if (!state.manifest) await (firstLoading = firstLoad());
      const r = await checkLive();
      misses = r === 'fail' ? misses + 1 : 0;
      return r;
    })().finally(() => {
      checking = null;
      clearTimeout(checkTimer);
      checkTimer = setTimeout(autoCheck, misses ? RETRY_MS[misses - 1] || CHECK_MS : CHECK_MS);
    });
    return checking;
  }
  function autoCheck() {
    if (document.visibilityState === 'visible' && navigator.onLine !== false) refreshManifest();
    else { clearTimeout(checkTimer); checkTimer = setTimeout(autoCheck, CHECK_MS); }
  }
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { misses = 0; refreshManifest(); } });
  window.addEventListener('online', () => { misses = 0; refreshManifest(); });

  // Refresh button on the top label, only when the hourly picture is older than NOAA's usual 1-2 h delay.
  const OLD_H = 3;
  let refreshMsg = '', refreshBusy = false, msgTimer = null;
  const sstAgeH = () => (state.sstPick ? (Date.now() - Date.parse(state.sstPick.item.time)) / 3600000 : null);
  const canRefresh = () => layerState.sst.on && state.sstPick?.productId === 'sst_latest' && sstAgeH() >= OLD_H;
  async function tapRefresh() {
    if (refreshBusy) return;
    clearTimeout(msgTimer);
    refreshBusy = true; refreshMsg = 'Checking for newer water temps…'; renderBadges();
    const r = await refreshManifest();
    refreshBusy = false;
    const age = fmtAge(sstAgeH());
    refreshMsg = r === 'new' ? `Updated. Water temps now ${age}`
      : r === 'same' ? `Nothing newer yet. The newest is ${age}`
        : navigator.onLine === false ? 'No signal. Still showing the saved one' : 'Weak signal. Will keep trying';
    renderBadges();
    msgTimer = setTimeout(() => { refreshMsg = ''; renderBadges(); }, 6000);
  }

  let moveTimer = null;
  map.on('moveend', () => {
    if (!state.range.auto || !state.sst) return;
    clearTimeout(moveTimer);
    moveTimer = setTimeout(() => {
      const { min, max } = state.range;
      autoRange();
      if (min !== state.range.min || max !== state.range.max) { renderSST(); refreshUI(); }
    }, 350);
  });

  // Share of the latest SST filled from older readings (cloud gaps) and how old the oldest
  // fill is, so the badge doesn't read "2 h old" when much of the map is a day or two old.
  let fillCache = null;
  function fillInfo() {
    const age = state.sst?.age;
    if (!age) return null;
    if (fillCache?.age === age) return fillCache.info;
    let n = 0, filled = 0, oldest = 0;
    const hist = new Uint32Array(256);
    for (let i = 0; i < age.length; i++) {
      const a = age[i];
      if (a === 255) continue;
      n++;
      if (a > 3) { filled++; hist[a]++; if (a > oldest) oldest = a; }
    }
    // median age of the filled cells: on a cloudy day most of the map is one older reading
    let median = 0;
    for (let a = 0, seen = 0; a < 256; a++) { seen += hist[a]; if (seen * 2 >= filled) { median = a; break; } }
    const info = n && filled / n > 0.05 ? { share: filled / n, oldest, median } : null;
    fillCache = { age, info };
    return info;
  }

  // ---------- UI ----------
  function badgeText() {
    if (!state.manifest) return '';
    const parts = [];
    if (layerState.sst.on && state.sstPick) {
      const { productId, item } = state.sstPick;
      const ageH = (Date.now() - Date.parse(item.time)) / 3600000;
      const fi = productId === 'sst_latest' ? fillInfo() : null;
      // When clouds hide most of the water, most of "latest" is an older reading: say so up front
      // instead of "2 h old" (Dec 21 2026 back-check: 99% of the map was 2 days old, 1-8 F warm).
      parts.push(productId === 'sst_latest'
        ? (fi && fi.share >= 0.5
          ? `SST: ${Math.floor(fi.share * 100)}% filled in for clouds, about ${fmtAge(fi.median + ageH)} · newest ${fmtAge(ageH)}`
          : `SST: Latest hourly · ${fmtAge(ageH)}${fi ? ` · gaps ${fmtAge(fi.oldest + ageH)}` : ''}`)
        : `SST: ${fmtDay(item.date)} ${SST_NAMES[productId]} · ${fmtAge(ageH)}${ageH > 72 ? ' · out of date' : ''}`);
    }
    if (layerState.chl.on && state.chlPick) {
      const ageH = (Date.now() - Date.parse(state.chlPick.time)) / 3600000;
      parts.push(`Chlorophyll: ${fmtDay(state.chlPick.date)} · ${fmtAge(ageH)}${ageH > 96 ? ' · out of date' : ''}`);
    }
    if (layerState.sarg.on) parts.push(sargBadge(state.sargPick));
    return parts.join('   |   ');
  }

  // Short form for narrow screens (phones): "SST 8 h · Chl 2 d" so it never cuts off to "SST: Latest..."
  const ageShort = (h) => (h == null || !isFinite(h) ? '' : h < 1 ? '<1 h' : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`);
  function badgeShort() {
    if (!state.manifest) return '';
    const parts = [];
    if (layerState.sst.on && state.sstPick) {
      const ageH = (Date.now() - Date.parse(state.sstPick.item.time)) / 3600000;
      parts.push(`SST ${ageShort(ageH)}${ageH > 72 ? ' (old)' : ''}`);
    }
    if (layerState.chl.on && state.chlPick) parts.push(`Chl ${ageShort((Date.now() - Date.parse(state.chlPick.time)) / 3600000)}`);
    if (layerState.sarg.on) {
      const sp = state.sargPick;
      parts.push(!sp ? 'Weed: none yet' : sp.cloudy ? 'Weed: cloudy' : `Weed ${ageShort((sp.ageDays || 0) * 24) || fmtDay(sp.date)}`);
    }
    return parts.join(' · ');
  }

  // Short weedline label for the top of the map (Samuel's wording: "old image, too cloudy,
  // no new image from NOAA"); the why sits behind "More info" (sargInfo).
  function sargBadge(sp) {
    if (!sp) return 'Weedlines: no image yet';
    if (sp.cloudy) return 'Weedlines: too cloudy, no new NOAA image';
    const days = fmtDays(sp.from_date, sp.date);
    if (sp.newer) return `Weedlines: old image (${days}) · too cloudy, no new NOAA image`;
    if (sp.ageDays > 3) return `Weedlines: old image (${days}) · no new NOAA image`;
    return `Weedlines: ${days}`;
  }
  // Longer explanation, only when the weed image is not today's normal one
  function sargInfo(sp) {
    if (!sp || !(sp.cloudy || sp.newer || sp.ageDays > 3)) return '';
    const days = fmtDays(sp.from_date, sp.date);
    const fill = sp.from_date && sp.from_date !== sp.date ? ` Cloud gaps in it were filled from passes back to ${fmtDay(sp.from_date)}.` : '';
    if (sp.cloudy) return `NOAA's weed satellite picture for ${fmtDay(sp.date)} was mostly cloud (only ${sp.clear_pct}% of the water could be seen), ${products().sargassum?.min_clear_pct ? `and no clear day in the last ${products().sargassum.max_age_days || 10} days was found, ` : ''}so no weed is shown.`;
    if (sp.newer) return `NOAA's weed satellite picture for ${fmtDay(sp.newer.date)} was mostly cloud (only ${sp.newer.clear_pct}% of the water could be seen), so there is no new one. The map shows the last clear picture, from ${fmtDay(sp.date)}.${fill} Weed drifts with wind and current, so treat older lines as a rough guide${sp.stale ? '; it is not used in hot spot scores' : ''}.`;
    if (sp.ageDays > 3) return `The newest weed picture is from ${days} (${Math.round(sp.ageDays)} days old), because newer downloads failed or were too cloudy. Weed drifts, so treat it as a rough guide${sp.stale ? '; it is not used in hot spot scores' : ''}.`;
    return '';
  }
  let badgeInfoOpen = false;
  function renderBadges() {
    const t = badgeText();
    const info = layerState.sarg.on ? sargInfo(state.sargPick) : '';
    if (!info) badgeInfoOpen = false;
    const again = refreshMsg || canRefresh();
    for (const el of badges) {
      el.hidden = !t && !refreshMsg;
      el.innerHTML = `${refreshMsg ? `<span class="sat-badge-text" role="status">${esc(refreshMsg)}</span>`
        : `<span class="sat-badge-text sat-long">${esc(t)}</span><span class="sat-badge-text sat-short">${esc(badgeShort() || t)}</span>`}${again
        ? `<button type="button" class="sat-badge-more sat-badge-refresh" aria-label="Refresh water temperature" ${refreshBusy ? 'disabled' : ''}>↻<span class="sat-long"> Refresh</span></button>` : ''}${info
        ? `<button type="button" class="sat-badge-more" aria-expanded="${badgeInfoOpen}">${badgeInfoOpen ? 'Close' : 'More info'}</button>` : ''}${info && badgeInfoOpen
        ? `<p class="sat-badge-info">${esc(info)}</p>` : ''}`;
      el.querySelector('.sat-badge-refresh')?.addEventListener('click', tapRefresh);
      el.querySelector('.sat-badge-more[aria-expanded]')?.addEventListener('click', () => { badgeInfoOpen = !badgeInfoOpen; renderBadges(); });
    }
  }

  function legendGradient(stops) {
    return `linear-gradient(to right, ${stops.map(([t, c]) => `${c} ${Math.round(t * 100)}%`).join(', ')})`;
  }

  function controlsHTML(note) {
    if (!state.manifest) return `<p class="sat-note">${esc(note || 'Loading satellite data…')}</p>`;
    const ds = dates();
    // offline: days that aren't saved on this device are greyed out (they can't load)
    const off = (d) => typeof navigator !== 'undefined' && navigator.onLine === false && savedDays && !savedDays.has(d) && state.choice !== d;
    const anyOff = ds.some(off);
    const chips = [`<button class="sat-chip" data-choice="latest" aria-pressed="${state.choice === 'latest'}">Latest</button>`]
      .concat(ds.map((d) => off(d)
        ? `<button class="sat-chip sat-chip-off" data-choice="${d}" aria-pressed="false" disabled title="Not saved on this device">${esc(fmtDay(d))}</button>`
        : `<button class="sat-chip" data-choice="${d}" aria-pressed="${state.choice === d}">${esc(fmtDay(d))}</button>`)).join('');
    const offNote = dayNote || anyOff
      ? `<p class="sat-note">${esc(dayNote)}${dayNote && anyOff ? ' ' : ''}${anyOff ? 'Grey days aren\'t saved on this device. Next time you have signal, save them with Tools &gt; Download this area.' : ''}</p>` : '';
    const p = products();
    const hasPass = (p.sst_pass?.items || []).some((x) => x.date === state.choice);
    const hasBlend = (p.sst_blend?.items || []).some((x) => x.date === state.choice);
    const dailyToggle = state.choice !== 'latest' && (hasPass || hasBlend) ? `
      <div class="sat-seg" role="group" aria-label="SST product">
        <button data-daily="pass" aria-pressed="${state.daily === 'pass' || !hasBlend}" ${hasPass ? '' : 'disabled'}>Single pass</button>
        <button data-daily="blend" aria-pressed="${state.daily === 'blend' || !hasPass}" ${hasBlend ? '' : 'disabled'}>Cloud-free</button>
      </div>` : '';
    const { min, max } = state.range;
    const mid = Math.round((min + max) / 2);
    const sstLegend = `
      <div class="sat-legend">
        <div class="sat-bar" style="background:${legendGradient(SST_STOPS)}"></div>
        <div class="sat-ticks"><span>${min}°F</span><span>${mid}°F</span><span>${max}°F</span></div>
      </div>
      <details class="sat-adjust" ${state.range.auto ? '' : 'open'}>
        <summary>Adjust colors</summary>
        <div class="sat-range">
          <label>Min <input type="number" inputmode="numeric" data-r="min" value="${min}" step="1"></label>
          <label>Max <input type="number" inputmode="numeric" data-r="max" value="${max}" step="1"></label>
          <button data-r="auto" ${state.range.auto ? 'disabled' : ''}>Auto</button>
        </div>
        <p class="sat-note">Narrow the range to make temperature breaks stand out.</p>
      </details>`;
    const chlLegend = layerState.chl.on ? `
      <div class="sat-legend">
        <div class="sat-bar" style="background:${legendGradient(CHL_STOPS)}"></div>
        <div class="sat-ticks"><span>0.01</span><span>0.1</span><span>1</span><span>10 mg/m³</span></div>
        <p class="sat-note">Blue = clear offshore water, green/brown = greener coastal water.</p>
      </div>` : '';
    const sp = state.sargPick;
    const sargNote = layerState.sarg.on ? `<p class="sat-note">${!sp
      ? 'No weedline image yet.'
      : sp.cloudy || sp.newer || sp.ageDays > 3
        ? `<strong>${esc(sargBadge(sp).replace(/^Weedlines: /, ''))}.</strong> ${esc(sargInfo(sp))}`
        : `Yellow-green = floating weed (Sargassum) the satellite saw on ${esc(fmtDays(sp.from_date, sp.date))}. Only big mats in 68°F+ water show (${esc(sp.clear_pct ?? '?')}% of the water was clear). Mostly April to October.`}</p>` : '';
    return `
      <div class="sat-chips" role="group" aria-label="Satellite date">${chips}</div>
      ${offNote}
      ${dailyToggle}
      ${layerState.sst.on ? sstLegend : ''}
      ${chlLegend}
      ${sargNote}
      <p class="sat-note">${esc(badgeText())}</p>`;
  }

  function wire(el) {
    el.querySelectorAll('[data-choice]').forEach((b) => b.addEventListener('click', () => {
      dayNote = '';
      state.choice = b.dataset.choice; save(); loadView(); opts.onChange?.('choice');
    }));
    el.querySelectorAll('[data-daily]').forEach((b) => b.addEventListener('click', () => {
      state.daily = b.dataset.daily; save(); loadView(); opts.onChange?.('choice');
    }));
    el.querySelectorAll('input[data-r]').forEach((inp) => inp.addEventListener('change', () => {
      const v = Number(inp.value);
      if (!isFinite(v)) return;
      state.range.auto = false;
      state.range[inp.dataset.r] = v;
      if (state.range.max <= state.range.min) state.range.max = state.range.min + 1;
      renderSST(); refreshUI();
    }));
    el.querySelector('button[data-r="auto"]')?.addEventListener('click', () => {
      state.range.auto = true; autoRange(); renderSST(); refreshUI();
    });
  }

  function refreshUI(note) {
    for (const el of controlEls) {
      const openAdjust = el.querySelector('details.sat-adjust')?.open;
      el.innerHTML = controlsHTML(note);
      if (openAdjust) { const d = el.querySelector('details.sat-adjust'); if (d) d.open = true; }
      wire(el);
    }
    renderBadges();
  }

  setInterval(renderBadges, 60000);

  // ---------- public API ----------
  function item(id, label) {
    return {
      id, label,
      get on() { return layerState[id].on; },
      get opacity() { return layerState[id].opacity; },
      setOn(b) {
        layerState[id].on = !!b; save();
        if (b && ((id === 'sst' && !state.sst) || (id === 'chl' && !state.chl) || (id === 'sarg' && !state.sarg))) loadView({ keepRange: false });
        else if (id === 'sarg') { renderSarg(); refreshUI(); }
        else if (id === 'filled') renderOutline();
        else { applyVisibility(); refreshUI(); }
        if (id === 'chl' || id === 'sst') renderOutline();
      },
      setOpacity(x) { layerState[id].opacity = Math.max(0, Math.min(1, x)); save(); applyVisibility(); },
    };
  }

  const controller = {
    /** 1 = normal; below 1 fades water temp and chlorophyll (used while fish hot spots show). */
    setDim(f) { const v = Math.max(0.1, Math.min(1, f)); if (v !== dim) { dim = v; applyVisibility(); } },
    items: [
      item('sst', 'Sea surface temperature'),
      item('chl', 'Chlorophyll (water color)'),
      item('filled', 'Cloud-filled areas (outline)'),
      item('sarg', 'Weedlines (Sargassum)'),
    ],
    renderControls(el) { controlEls.add(el); refreshUI(); },
    renderAgeBadge(el) { badges.add(el); refreshUI(); },
    valueAt(lon, lat) {
      const out = { sstF: null, sstAgeH: null, sstFilled: false, sstProduct: null, sstDate: null, chl: null, chlAgeH: null };
      if (state.sst) {
        const i = cellIndex(state.sst.grid, lon, lat);
        if (i >= 0) {
          const v = state.sst.grid.data[i];
          if (v === v) {
            out.sstF = Math.round(v * 10) / 10;
            const itemAgeH = (Date.now() - Date.parse(state.sst.item.time)) / 3600000;
            const a = state.sst.age ? state.sst.age[i] : 0;
            out.sstAgeH = a === 255 ? null : Math.round(itemAgeH + a);
            out.sstFilled = a > 0 && a !== 255; // cloudy here: this spot's reading is older than the image
            out.sstProduct = SST_NAMES[state.sst.productId];
            out.sstDate = state.sst.item.date;
          }
        }
      }
      if (state.chl) {
        const i = cellIndex(state.chl.grid, lon, lat);
        if (i >= 0) {
          const v = state.chl.grid.data[i];
          if (v === v) {
            out.chl = v < 1 ? Math.round(v * 1000) / 1000 : Math.round(v * 100) / 100;
            const itemAgeH = (Date.now() - Date.parse(state.chl.item.time)) / 3600000;
            const a = state.chl.age ? state.chl.age[i] : 0;
            out.chlAgeH = a === 255 ? null : Math.round(itemAgeH + a);
          }
        }
      }
      return out;
    },
    async getHotspotInputs() {
      if (!state.manifest) { refreshManifest(); await firstLoading; } // the live check goes on behind it
      const m = state.manifest;
      if (!m) return { manifest: null, sst: null, front: null, chl: null, edge: null };
      const p = m.products;
      const safe = (pr) => pr.catch(() => null);
      let sstPick = null;
      if (p.sst_latest?.items?.length) sstPick = ['sst_latest', p.sst_latest.items[0]];
      else if (p.sst_pass?.items?.length) sstPick = ['sst_pass', p.sst_pass.items.at(-1)];
      else if (p.sst_blend?.items?.length) sstPick = ['sst_blend', p.sst_blend.items.at(-1)];
      const chlItems = p.chl?.items || [];
      const sargItem = pickSarg(true);
      const [sst, chl, front, edge, sarg] = await Promise.all([
        sstPick ? safe(loadSST(...sstPick).then((x) => ({ grid: x.grid, time: x.item.time, product: x.productId }))) : null,
        chlItems.length ? safe(loadCHL(chlItems.at(-1)).then((x) => ({ grid: x.grid, time: x.item.time }))) : null,
        p.front?.items?.length ? safe(get(p.front.items[0].file, Int8Array).then((data) => ({ grid: { ...m.grids.sst, data } }))) : null,
        p.chledge?.items?.length ? safe(get(p.chledge.items[0].file, Uint8Array).then((data) => ({ grid: { ...m.grids.chl, data }, date: p.chledge.items[0].date }))) : null,
        sargItem ? safe(loadSarg(sargItem).then((x) => ({ grid: x.grid, date: sargItem.date }))) : null,
      ]);
      // cloud gaps in today's chlorophyll: older dailies (null when there are none or offline)
      const chlBack = chl ? await loadChlBack(chlItems, chl.grid) : null;
      return { manifest: m, sst, front, chl, edge, sarg, chlBack };
    },
    refresh: refreshManifest,
    get manifest() { return state.manifest; },
  };

  const start = () => refreshManifest();
  if (map.isStyleLoaded()) start(); else map.once('load', start);
  return controller;
}

// re-export for convenience
export { rgba };
