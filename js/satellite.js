// Sea surface temperature, chlorophyll and weedline (Sargassum) layers.
// Data come from data/sat/ (built by tools/fetch_satellite.py in GitHub Actions),
// so the browser never talks to NOAA directly and everything works offline once cached.
import { whenReady } from './map-ready.js';
import { refreshBtnHTML, clockText } from './refresh.js';
import { fetchArray, cellIndex, renderMercator, makeLUT, showCanvas, rgba } from './raster.js';
import { satFiles } from './offline.js';
import { GAP_BANDS, gapCells, gapLabels, gapStats } from './gapmap.js';
import { joinWest, onWest, westManifest, westOn } from './west.js';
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
  };
  const cache = new Map();
  const badges = new Set();
  const controlEls = new Set();

  const layerState = {
    // v2: more see-through default so contours, reefs and chart detail show through
    sst: { on: saved.sst?.on ?? false, opacity: saved.v === 2 ? (saved.sst?.opacity ?? 0.55) : 0.55 },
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
  // Opening with a list saved on this device: read the pictures saved with it instead of waiting for the network
  // (sw.js answers force-cache from the saved copy). The live check right after swaps in anything newer.
  let fromSaved = false;
  const how = () => (fromSaved ? { cache: 'force-cache' } : undefined);
  function get(url, Type) {
    if (!cache.has(url)) cache.set(url, fetchArray(BASE + url, Type, how()).catch((e) => { cache.delete(url); throw e; }));
    return cache.get(url);
  }
  async function getJSON(url) {
    const key = 'json:' + url;
    if (!cache.has(key)) cache.set(key, fetch(BASE + url, how()).then((r) => { if (!r.ok) throw new Error(url); return r.json(); }).catch((e) => { cache.delete(key); throw e; }));
    return cache.get(key);
  }
  function gridDef(kind) {
    return state.manifest.grids[kind === 'chl' ? 'chl' : 'sst'];
  }
  const toFloat = (raw, f) => { const data = new Float32Array(raw.length); for (let i = 0; i < raw.length; i++) data[i] = raw[i] === 0 ? NaN : f(raw[i]); return data; };
  const toF = (v) => v / 100, toChl = (v) => Math.pow(10, v / 10000 - 3);
  async function loadSST(productId, item) {
    const raw = await get(item.file, Uint16Array);
    const data = toFloat(raw, toF);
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
    const data = toFloat(raw, toChl);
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
      // asked for side by side (one after another this was 12 waits in a row, and the fish list waits for it),
      // merged newest first. Without its age file a reading's age is unknown: skip the day.
      const days = older.map((it) => (!it.age ? null : Promise.all([fetchArray(BASE + it.file, Uint16Array, how()), fetchArray(BASE + it.age, Uint8Array, how())]).catch(() => null)));
      for (let k = 0; k < older.length; k++) {
        const d = await days[k];
        days[k] = null; // merged: let it go
        if (d) chlBackAdd(acc, L, d[0], d[1], lagOf(older[k]));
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
  async function loadSarg(item, m = state.manifest, at = '') {
    if (item.cloudy) return { grid: { ...m.grids.chl, data: new Uint8Array(0) }, item, empty: true };
    const data = (await get(at + item.file, Uint8Array)).slice();
    // newest daily blended water temp (no cloud gaps) to mask cold-water marks
    const blend = m.products.sst_blend?.items?.at(-1);
    const sst = blend ? await get(at + blend.file, Uint16Array).catch(() => null) : null;
    if (sst) {
      const cg = m.grids.chl, sg = m.grids.sst;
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
    return { grid: { ...m.grids.chl, data }, item };
  }

  // West of Florida (js/west.js): the same pictures, read once somebody looks there and joined to Florida's for the map and the tap card.
  // The hot spot scores never see them (getHotspotInputs below reads Florida's own).
  const shown = (s) => (s?.wide ? { ...s, ...s.wide } : s);
  async function loadWest(seq) {
    if (!westOn() || !state.manifest) return;
    const m = await westManifest(state.manifest.generated);
    if (!m) return;
    const add = async (s, id, kind, f) => {
      const items = m.products[id]?.items || [], it = id === 'sst_latest' ? items[0] : items.find((x) => x.date === s?.item.date);
      if (!s || s.wide || !it) return;
      const [raw, old] = await Promise.all([get(`w/${it.file}`, Uint16Array), it.age ? get(`w/${it.age}`, Uint8Array) : null]);
      // ages count from each picture's own time: put both on Florida's
      const late = Math.round((Date.parse(s.item.time) - Math.min(Date.parse(it.time), raw.published || Infinity)) / 36e5);
      const age = s.age && Uint8Array.from(old || raw, (v) => (old ? (v === 255 ? 255 : Math.max(0, Math.min(254, v + late))) : v ? Math.max(0, late) : 255));
      const grid = joinWest({ ...s.grid, age: s.age }, { ...m.grids[kind], data: toFloat(raw, f), age }, ['data', 'age']);
      if (grid.width !== s.grid.width) s.wide = { grid, age: s.age ? grid.age : null };
    };
    const { sst, chl, sarg } = state;
    const weed = async () => {
      const it = (m.products.sargassum?.items || []).find((x) => x.date === sarg?.item.date);
      if (!sarg || sarg.empty || sarg.wide || !it || it.clear_pct < SARG_MIN_CLEAR_PCT) return;
      sarg.wide = { grid: joinWest(sarg.grid, (await loadSarg(it, m, 'w/')).grid) };
    };
    await Promise.all([sst && add(sst, sst.productId, 'sst', toF), add(chl, 'chl', 'chl', toChl), weed()].map((p) => Promise.resolve(p).catch((e) => console.warn('western satellite picture', e))));
    if (seq !== loadSeq) return;
    if (state.range.auto) autoRange();
    renderSST(); renderCHL(); renderGaps(); renderSarg(); refreshUI();
  }
  onWest(() => loadWest(loadSeq));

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
    const g = shown(state.sst).grid;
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
    const g = shown(state.sst).grid, span = max - min || 1;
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
    const g = shown(state.chl).grid;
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
    const { grid } = shown(state.sarg), d = grid.data;
    // yellow-green pixels, stronger where the mat is denser
    const r = renderMercator(grid, (i) => { const v = d[i]; return v && v !== 255 ? rgba(198, 255, 0, Math.round(150 + v)) : 0; });
    showCanvas(map, 'sat-sarg', r, beforeId, { 'raster-opacity': layerState.sarg.opacity });
    applyVisibility();
  }
  function removeLayer(id) {
    if (map.getLayer(id)) map.removeLayer(id);
    if (map.getSource(id)) map.removeSource(id);
  }

  // Cloud gaps: a gray veil over water the picture couldn't see (filled with an older reading), heavier the
  // older it is, with the age written in each patch. Follows the picture on screen: water temp, else chlorophyll.
  function gapPicture() {
    const hrs = (item) => (Date.now() - Date.parse(item.time)) / 3600000;
    // the data job calls a reading fresh within 3 h for the hourly picture, 12 h for the daily ones
    if (layerState.sst.on && state.sst) return { ...shown(state.sst), over: state.sst.productId === 'sst_latest' ? 3 : 12, pictureH: hrs(state.sst.item) };
    if (layerState.chl.on && state.chl) return { ...shown(state.chl), over: 12, pictureH: hrs(state.chl.item) };
    return null;
  }
  let gapsDrawn = '';
  function renderGaps() {
    const g = layerState.filled.on ? gapPicture() : null;
    gapsDrawn = g ? `${Math.floor(g.pictureH)}` : '';
    if (!g?.age) {
      removeLayer('sat-gaps');
      map.getSource('sat-gaps-age')?.setData(emptyFC);
      return;
    }
    const { width, height, west, east, north, south } = g.grid;
    const cells = gapCells(g.age, width, height, g);
    const veil = [0, ...GAP_BANDS.map((b) => rgba(70, 78, 88, b.alpha))];
    showCanvas(map, 'sat-gaps', renderMercator(g.grid, (i) => veil[cells[i]]), beforeId, { 'raster-opacity': layerState.filled.opacity, 'raster-resampling': 'nearest' });
    const features = gapLabels(cells, g.age, width, height, g).map((l) => ({
      type: 'Feature', properties: { text: fmtAge(l.ageH), room: l.room },
      geometry: { type: 'Point', coordinates: [west + l.x / (width - 1) * (east - west), north - l.y / (height - 1) * (north - south)] },
    }));
    if (!map.getSource('sat-gaps-age')) {
      map.addSource('sat-gaps-age', { type: 'geojson', data: emptyFC });
      map.addLayer({
        id: 'sat-gaps-age', type: 'symbol', source: 'sat-gaps-age', minzoom: 5,
        // small patches get their age only once zoomed in far enough for the words to fit
        filter: ['>=', ['get', 'room'], ['step', ['zoom'], 14, 6, 9, 7, 6, 8, 4, 9, 3]],
        layout: {
          'text-field': ['get', 'text'], 'text-font': ['Noto Sans Regular'], 'text-size': 14, 'text-max-width': 6,
          'text-padding': 6, 'symbol-sort-key': ['-', 0, ['get', 'room']],
        },
        paint: { 'text-color': '#111111', 'text-halo-color': '#ffffff', 'text-halo-width': 2, 'text-opacity': layerState.filled.opacity },
      });
    }
    map.getSource('sat-gaps-age').setData({ type: 'FeatureCollection', features });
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
    vis('sat-gaps', layerState.filled.on);
    vis('sat-gaps-age', layerState.filled.on);
    if (map.getLayer('sat-sst')) map.setPaintProperty('sat-sst', 'raster-opacity', layerState.sst.opacity * dim);
    if (map.getLayer('sat-chl')) map.setPaintProperty('sat-chl', 'raster-opacity', layerState.chl.opacity * dim);
    if (map.getLayer('sat-gaps')) map.setPaintProperty('sat-gaps', 'raster-opacity', layerState.filled.opacity);
    if (map.getLayer('sat-gaps-age')) map.setPaintProperty('sat-gaps-age', 'text-opacity', layerState.filled.opacity);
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
      // loaded even while another picture is showing, so a tap still reads the water temp
      const sst = !pid ? null : layerState.sst.on ? await loadSST(pid, item) : await loadSST(pid, item).catch(() => ({ lazy: true, productId: pid, item }));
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
      renderGaps();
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
    loadWest(seq);
  }

  // ---------- manifest / auto refresh ----------
  // First load: whatever answers first (sw.js gives the saved copy after a few seconds of weak signal),
  // so the map is never empty. Every check after that must be a live answer (checkLive), because a saved
  // copy looks exactly like "nothing new" (Dec 22 2026: a tablet sat on a 25 h old picture all day).
  let lastGenerated = null;
  let leftover = false; // the picture on screen is older than its list (see loadSST)
  async function firstLoad() {
    const saved = await savedList();
    if (saved) {
      fromSaved = true;
      await useManifest(saved);
      if (state.sst) return;
      state.manifest = null; // the list was saved but its picture wasn't
      fromSaved = false;
    }
    try {
      const res = await fetch(BASE + 'manifest.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      await useManifest(await res.json());
    } catch (e) {
      if (!state.manifest) refreshUI('Satellite data not available offline yet.');
    }
  }
  /** The list saved with the last complete set of pictures, or null. */
  async function savedList() {
    try {
      if (!navigator.serviceWorker?.controller) return null;
      const r = await (await caches.open('sat-v1')).match(new URL(BASE + 'manifest.json', location.href).href);
      const m = r ? await r.json() : null;
      return m?.generated && m.products && m.grids ? m : null;
    } catch { return null; }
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

  // "Last refreshed": the last time the site itself answered and this device had its newest data. Kept across restarts.
  const CHECKED_KEY = 'hotspot.sat.checked';
  let checkedAt = 0;
  try { checkedAt = Number(localStorage.getItem(CHECKED_KEY)) || 0; } catch { /* private mode */ }
  function markChecked() {
    checkedAt = Date.now();
    try { localStorage.setItem(CHECKED_KEY, String(checkedAt)); } catch { /* private mode */ }
    renderBadges();
    opts.onChecked?.();
  }

  async function live(file, ms) {
    const res = await fetch(BASE + file, { cache: 'no-store', signal: AbortSignal.timeout?.(ms) });
    if (!res.ok) return null;
    return { res, body: await res.arrayBuffer() };
  }
  const published = (r) => Date.parse(r.res.headers.get('last-modified') || '');
  /**
   * Most of an hourly update is the same as before (older days of water temp and color). The site lists a fingerprint
   * of each file (data/files.json, tools/data_files.py): a saved file that matches is used again, dated like the update.
   * -> f => { res, body } or null (changed, not saved, or no list: download it)
   */
  async function unchanged(at) {
    try {
      const r = await live('../files.json', 20000);
      if (!r || !(published(r) >= at - 60000)) return () => null; // a list from before this update says nothing about it
      const list = JSON.parse(new TextDecoder().decode(r.body)), c = await caches.open('sat-v1');
      return async (f) => {
        const hit = await c.match(new URL(BASE + f, location.href).href);
        if (!hit) return null;
        const body = await hit.arrayBuffer(), h = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
        if (Array.from(h.subarray(0, 5), (b) => b.toString(16).padStart(2, '0')).join('') !== list[`data/sat/${f}`]) return null;
        const headers = new Headers(hit.headers);
        headers.set('last-modified', r.res.headers.get('last-modified'));
        return { res: { headers }, body };
      };
    } catch { return () => null; }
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
      if (lastGenerated && (m.generated < lastGenerated || (m.generated === lastGenerated && !leftover))) { markChecked(); return 'same'; }
      const made = Date.parse(m.generated);
      const got = [['manifest.json', head]];
      const same = await unchanged(published(head));
      await Promise.all(satFiles(m, { latestOnly: true }).map(async (f) => {
        const kept = await same(f);
        if (kept) { got.unshift([f, kept]); return; }
        const r = await live(f, 60000);
        if (!r) return; // not on the site: its layer copes on its own
        if (published(r) < made) throw new Error(`${f} is not updated yet`); // the web host is mid-switch
        got.unshift([f, r]);
      }));
      if (typeof caches !== 'undefined') {
        try {
          const c = await caches.open('sat-v1'); // SAT in sw.js
          for (const [f, { res, body }] of got) await c.put(new URL(BASE + f, location.href).href, new Response(body, { headers: res.headers }));
        } catch { /* storage full or private mode: still show it */ }
      }
      fromSaved = false;
      await useManifest(m);
      if (leftover) return 'fail';
      markChecked();
      return 'new';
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

  // Refresh button on the top label: checks for newer data and recalculates (opts.refreshAll, app.js).
  let refreshMsg = '', refreshBusy = false, msgTimer = null;
  const sstAgeH = () => (state.sstPick ? (Date.now() - Date.parse(state.sstPick.item.time)) / 3600000 : null);
  async function tapRefresh() {
    if (refreshBusy) return;
    clearTimeout(msgTimer);
    refreshBusy = true; refreshMsg = 'Checking for newer satellite data…'; renderBadges();
    let r = 'fail';
    try { r = opts.refreshAll ? (await opts.refreshAll()).how : await refreshManifest(); } catch (e) { console.warn('refresh', e); }
    refreshBusy = false;
    const age = layerState.sst.on && state.sstPick?.productId === 'sst_latest' ? fmtAge(sstAgeH()) : '';
    refreshMsg = r === 'new' ? `Updated.${age ? ` Water temps now ${age}` : ''}`
      : r === 'same' ? `Nothing newer yet.${age ? ` The newest is ${age}` : ''}`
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
  let inputSST = null; // the water temps last handed to the hot spot scores
  function fillInfo() {
    const age = shown(state.sst)?.age;
    if (!age) return null;
    if (fillCache?.age === age) return fillCache.info;
    const g = gapStats(age);
    const info = g.share > 0.05 ? g : null;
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
          ? `Water temp about ${fmtAge(fi.median + ageH)} · clouds`
          : `Water temp ${fmtAge(ageH)}`)
        : `Water temp: ${fmtDay(item.date)} ${SST_NAMES[productId]} · ${fmtAge(ageH)}${ageH > 72 ? ' · out of date' : ''}`);
    }
    if (layerState.chl.on && state.chlPick) {
      const ageH = (Date.now() - Date.parse(state.chlPick.time)) / 3600000;
      parts.push(`Chlorophyll: ${fmtDay(state.chlPick.date)} · ${fmtAge(ageH)}${ageH > 96 ? ' · out of date' : ''}`);
    }
    if (layerState.sarg.on) parts.push(sargBadge(state.sargPick));
    return parts.join('   |   ');
  }

  // The hourly picture when clouds hid at least half of it: its real age is the age of the fill
  const mostlyFill = () => { const fi = state.sstPick?.productId === 'sst_latest' ? fillInfo() : null; return fi?.share >= 0.5 ? fi : null; };

  // Short form for narrow screens (phones): "Temp 8 h · Color 2 d" so it never cuts off
  const ageShort = (h) => (h == null || !isFinite(h) ? '' : h < 1 ? '<1 h' : h < 48 ? `${Math.round(h)} h` : `${Math.round(h / 24)} d`);
  function badgeShort() {
    if (!state.manifest) return '';
    const parts = [];
    if (layerState.sst.on && state.sstPick) {
      const ageH = (Date.now() - Date.parse(state.sstPick.item.time)) / 3600000;
      const fi = mostlyFill();
      parts.push(fi ? `Temp ~${ageShort(fi.median + ageH)}` : `Temp ${ageShort(ageH)}${ageH > 72 ? ' (old)' : ''}`);
    }
    if (layerState.chl.on && state.chlPick) parts.push(`Color ${ageShort((Date.now() - Date.parse(state.chlPick.time)) / 3600000)}`);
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
  // The label at the top of the map. It opens as one line, slides in to a small button after a few seconds
  // (Samuel, Dec 23), opens into a box when tapped, and X folds the box again. The small button always
  // keeps the picture's age, and turns amber when that is a day or more, so old data can't hide in it.
  const PEEK_MS = 6000, AMBER_H = 24;
  let badgeMode = 'peek'; // 'peek' | 'chip' | 'open'
  const sstRealAgeH = () => (sstAgeH() ?? 0) + (mostlyFill()?.median ?? 0);
  function chipText() {
    const rest = badgeShort().split(' · ');
    if (!layerState.sst.on || !state.sstPick) return rest.join(' · ').replace(/^Color /, 'Water color ');
    return [`Water temp ${mostlyFill() ? 'about ' : ''}${fmtAge(sstRealAgeH())}${mostlyFill() ? ' · clouds' : ''}`, ...rest.slice(1)].join(' · ');
  }
  function setBadgeMode(m) {
    if (badgeMode === m) return;
    const from = [...badges].map((el) => [el, el.getBoundingClientRect()]);
    badgeMode = m;
    renderBadges();
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    for (const [el, r] of from) {
      if (el.hidden || !r.width) continue;
      const to = el.getBoundingClientRect();
      const size = (q) => ({ width: `${q.width}px`, height: `${q.height}px`, maxWidth: 'none' });
      el.animate?.([size(r), size(to)], { duration: 260, easing: 'ease-out' });
    }
  }
  // Count down only while the label can be seen: not under the start screen, the tips or an open panel
  let peeked = 0;
  const peekTimer = setInterval(() => {
    if (badgeMode !== 'peek') { clearInterval(peekTimer); return; }
    const seen = [...badges].some((el) => {
      if (el.hidden || document.visibilityState !== 'visible') return false;
      const r = el.getBoundingClientRect();
      return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
    });
    if (seen && !refreshMsg && (peeked += 500) >= PEEK_MS) setBadgeMode('chip');
  }, 500);

  function openHTML(refreshBtn, info) {
    const rows = [];
    let why = ''; // why part of the picture is old (source: docs/HELP-NOTES.md)
    const g = gapPicture();
    if (layerState.sst.on && state.sstPick) {
      const { productId, item } = state.sstPick, h = sstAgeH();
      const when = new Date(item.time).toLocaleString(undefined, h < 20 ? { hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
      rows.push(productId === 'sst_latest' ? ['Newest picture', `${fmtAge(h)} (${when})`]
        : ['Picture', `${fmtDay(item.date)} ${SST_NAMES[productId]}, ${fmtAge(h)}`]);
      if (g?.age) {
        const st = gapStats(g.age, g.over);
        const a = fmtAge(st.newest + h), b = fmtAge(st.oldest + h);
        const pct = Math.floor(st.share * 100);
        if (st.share >= 0.05) why = `${productId === 'sst_latest' ? 'The satellite looks every hour, but it can\'t' : 'The satellite can\'t'} read water temp through clouds. Cloudy spots keep an older temp until it clears.`;
        rows.push(['Cloud gaps', st.share < 0.01 ? 'Almost none' : `${pct}% of the water, filled with readings ${a === b ? a : `${a.replace(/ old$/, '')} to ${b}`}`]);
      }
    }
    if (layerState.chl.on && state.chlPick) rows.push(['Chlorophyll', badgeText().split('   |   ').find((x) => x.startsWith('Chlorophyll')).replace('Chlorophyll: ', '')]);
    if (layerState.sarg.on) rows.push(['Weedlines', sargBadge(state.sargPick).replace('Weedlines: ', '')]);
    if (checkedAt) rows.push(['Last refreshed', clockText(checkedAt)]);
    const on = layerState.filled.on;
    const gaps = !g ? '' : !g.age ? '<p class="sat-pop-note">This picture is a cloud-free blend, so it has no gaps to show.</p>'
      : `<label class="sat-pop-switch"><input type="checkbox" role="switch" ${on ? 'checked' : ''}><span>Show cloud gaps and their age</span></label>${on
        ? `<div class="sat-pop-key">${GAP_BANDS.map((b) => `<span><i style="--veil:${(b.alpha / 255).toFixed(2)}"></i>${b.label}</span>`).join('')}</div>
        <help-note class="sat-pop-note">Gray = cloudy, so the color there is an older reading. Tap the map for a spot's exact age.</help-note>` : ''}`;
    return `<div class="sat-pop-head"><strong>${layerState.sst.on ? 'Water temperature' : 'Satellite picture'}</strong>${refreshBtn}<button type="button" class="sat-pop-x" aria-label="Fold water temperature box">✕</button></div>
      ${refreshMsg ? `<p class="sat-pop-msg" role="status">${esc(refreshMsg)}</p>` : ''}
      <dl>${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>
      ${why ? `<p class="sat-pop-note sat-pop-why">${esc(why)}</p>` : ''}
      ${gaps}${info ? `<p class="sat-pop-note">${esc(info)}</p>` : ''}`;
  }

  const badgeHTML = new WeakMap();
  function renderBadges() {
    const t = badgeText();
    const info = layerState.sarg.on ? sargInfo(state.sargPick) : '';
    const refreshBtn = refreshBtnHTML({ cls: 'sat-badge-refresh', tip: `Refresh the map${checkedAt ? ` (last refreshed ${clockText(checkedAt)})` : ''}`, busy: refreshBusy });
    const line = refreshMsg ? `<span class="sat-badge-text" role="status">${esc(refreshMsg)}</span>`
      : `<span class="sat-badge-text sat-long">${esc(badgeMode === 'chip' ? chipText() : t)}</span><span class="sat-badge-text sat-short">${esc(badgeShort() || t)}</span>`;
    const html = badgeMode === 'open' ? openHTML(refreshBtn, info)
      : `<button type="button" class="sat-badge-main" aria-expanded="false">${line}<span class="sat-badge-chev" aria-hidden="true">▾</span></button>${refreshBtn}`;
    for (const el of badges) {
      el.hidden = !t && !refreshMsg;
      el.classList.toggle('is-open', badgeMode === 'open');
      el.classList.toggle('is-old', badgeMode !== 'open' && layerState.sst.on && !!state.sstPick && state.choice === 'latest' && sstRealAgeH() >= AMBER_H);
      if (badgeHTML.get(el) === html) continue; // nothing new: keep the buttons (and the finger on them)
      badgeHTML.set(el, html);
      const had = el.contains(document.activeElement) ? document.activeElement.className || document.activeElement.type : '';
      el.innerHTML = html;
      el.querySelector('.sat-badge-refresh')?.addEventListener('click', tapRefresh);
      el.querySelector('.sat-badge-main')?.addEventListener('click', () => { setBadgeMode('open'); el.dispatchEvent(new CustomEvent('cardopen', { bubbles: true, detail: { id: 'sat-badge' } })); el.querySelector('.sat-pop-x')?.focus({ preventScroll: true }); });
      el.querySelector('.sat-pop-x')?.addEventListener('click', () => { setBadgeMode('chip'); el.dispatchEvent(new CustomEvent('cardclose', { bubbles: true, detail: { id: 'sat-badge' } })); el.querySelector('.sat-badge-main')?.focus({ preventScroll: true }); });
      const sw = el.querySelector('.sat-pop-switch input');
      sw?.addEventListener('change', () => { controller.items.find((x) => x.id === 'filled').setOn(sw.checked); opts.onGaps?.(sw.checked); });
      if (had === 'checkbox') sw?.focus({ preventScroll: true });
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
      ? `<p class="sat-note">${esc(dayNote)}${dayNote && anyOff ? ' ' : ''}${anyOff ? 'Grey days aren\'t saved on this device. Next time you have signal, save them with Plan &gt; Download this area.' : ''}</p>` : '';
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
        <help-note class="sat-note">Narrow the range to make temperature breaks stand out.</help-note>
      </details>`;
    const chlLegend = layerState.chl.on ? `
      <div class="sat-legend">
        <div class="sat-bar" style="background:${legendGradient(CHL_STOPS)}"></div>
        <div class="sat-ticks"><span>0.01</span><span>0.1</span><span>1</span><span>10 mg/m³</span></div>
        <help-note class="sat-note">Blue = clear offshore water, green/brown = greener coastal water.</help-note>
      </div>` : '';
    const sp = state.sargPick;
    const sargOdd = sp && (sp.cloudy || sp.newer || sp.ageDays > 3);
    const sargNote = !layerState.sarg.on ? ''
      : !sp ? '<p class="sat-note">No weedline image yet.</p>'
      : sargOdd ? `<p class="sat-note"><strong>${esc(sargBadge(sp).replace(/^Weedlines: /, ''))}.</strong> ${esc(sargInfo(sp))}</p>`
      : `<p class="sat-note">Weedlines seen ${esc(fmtDays(sp.from_date, sp.date))}; ${esc(sp.clear_pct ?? '?')}% of the water was clear.</p>
        <help-note class="sat-note">Yellow-green = floating weed (Sargassum). Only big mats in 68°F+ water show.</help-note>`;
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

  setInterval(() => {
    renderBadges();
    // the ages on the map keep counting while the app stays open
    const g = gapsDrawn !== '' ? gapPicture() : null;
    if (g && `${Math.floor(g.pictureH)}` !== gapsDrawn) renderGaps();
  }, 60000);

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
        else if (id === 'filled') { renderGaps(); refreshUI(); }
        else { applyVisibility(); refreshUI(); }
        if (id === 'chl' || id === 'sst') renderGaps();
      },
      setOpacity(x) { layerState[id].opacity = Math.max(0, Math.min(1, x)); save(); applyVisibility(); },
    };
  }

  const controller = {
    /** Share (0..1) of the water inside `bounds` that has a water color reading today; clouds leave the rest blank. */
    async chlShare(bounds) {
      const it = pickCHL(), [pid, sstItem] = pickSST();
      if (!it || !pid) return 0;
      const [c, t] = await Promise.all([loadCHL(it), loadSST(pid, sstItem)]);
      let water = 0, seen = 0;
      const g = c.grid, dx = (g.east - g.west) / (g.width - 1), dy = (g.north - g.south) / (g.height - 1);
      for (let y = 0; y < g.height; y += 3) for (let x = 0; x < g.width; x += 3) {
        const lon = g.west + x * dx, lat = g.north - y * dy;
        if (lon < bounds.getWest() || lon > bounds.getEast() || lat < bounds.getSouth() || lat > bounds.getNorth()) continue;
        const i = cellIndex(t.grid, lon, lat);
        if (i < 0 || Number.isNaN(t.grid.data[i])) continue; // land
        water++;
        if (!Number.isNaN(g.data[y * g.width + x])) seen++;
      }
      return water ? seen / water : 0;
    },
    /** 1 = normal; below 1 fades water temp and chlorophyll (used while fish hot spots show). */
    setDim(f) { const v = Math.max(0.1, Math.min(1, f)); if (v !== dim) { dim = v; applyVisibility(); } },
    items: [
      item('sst', 'Water temperature'),
      item('chl', 'Water color (chlorophyll)'),
      item('filled', 'Cloud gaps'),
      item('sarg', 'Weedlines (Sargassum)'),
    ],
    renderControls(el) { controlEls.add(el); refreshUI(); },
    renderAgeBadge(el) { badges.add(el); refreshUI(); },
    valueAt(lon, lat) {
      const out = { sstF: null, sstAgeH: null, sstFilled: false, sstProduct: null, sstDate: null, chl: null, chlAgeH: null };
      const sst = shown(state.sst), chl = shown(state.chl);
      if (sst) {
        const i = cellIndex(sst.grid, lon, lat);
        if (i >= 0) {
          const v = sst.grid.data[i];
          if (v === v) {
            out.sstF = Math.round(v * 10) / 10;
            const itemAgeH = (Date.now() - Date.parse(state.sst.item.time)) / 3600000;
            const a = sst.age ? sst.age[i] : 0;
            out.sstAgeH = a === 255 ? null : Math.round(itemAgeH + a);
            out.sstFilled = a > 0 && a !== 255; // cloudy here: this spot's reading is older than the image
            out.sstProduct = SST_NAMES[state.sst.productId];
            out.sstDate = state.sst.item.date;
          }
        }
      }
      if (chl) {
        const i = cellIndex(chl.grid, lon, lat);
        if (i >= 0) {
          const v = chl.grid.data[i];
          if (v === v) {
            out.chl = v < 1 ? Math.round(v * 1000) / 1000 : Math.round(v * 100) / 100;
            const itemAgeH = (Date.now() - Date.parse(state.chl.item.time)) / 3600000;
            const a = chl.age ? chl.age[i] : 0;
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
        sstPick ? safe(loadSST(...sstPick).then((x) => ({ grid: x.grid, time: x.item.time, product: x.productId, age: x.age }))) : null,
        chlItems.length ? safe(loadCHL(chlItems.at(-1)).then((x) => ({ grid: x.grid, time: x.item.time }))) : null,
        p.front?.items?.length ? safe(get(p.front.items[0].file, Int8Array).then((data) => ({ grid: { ...m.grids.sst, data } }))) : null,
        p.chledge?.items?.length ? safe(get(p.chledge.items[0].file, Uint8Array).then((data) => ({ grid: { ...m.grids.chl, data }, date: p.chledge.items[0].date }))) : null,
        sargItem ? safe(loadSarg(sargItem).then((x) => ({ grid: x.grid, date: sargItem.date }))) : null,
      ]);
      // cloud gaps in today's chlorophyll: older dailies (null when there are none or offline)
      inputSST = sst;
      const chlBack = chl ? await loadChlBack(chlItems, chl.grid) : null;
      return { manifest: m, sst, front, chl, edge, sarg, chlBack };
    },
    refresh: refreshManifest,
    get checkedAt() { return checkedAt; },
    /** Age of the water temps the scores use ("2 h old"), whatever day is picked on the map. '' when none. */
    inputAge() {
      if (!inputSST) return '';
      const h = (Date.now() - Date.parse(inputSST.time)) / 3600000;
      if (inputSST.fill === undefined) { const g = inputSST.product === 'sst_latest' && inputSST.age ? gapStats(inputSST.age) : null; inputSST.fill = g?.share >= 0.5 ? g.median : null; }
      return inputSST.fill == null ? fmtAge(h) : `about ${fmtAge(h + inputSST.fill)}`;
    },
    /** When the satellite last read the water the scores use (ISO), or null. */
    get inputTime() { return inputSST?.time || null; },
    /** Picture times for the layers that are on, one line ('' when none are). */
    timesText: () => badgeText(),
    /** Fold the opened water temp box at the top back to its small button. */
    foldLabel() { if (badgeMode === 'open') setBadgeMode('chip'); },
    get manifest() { return state.manifest; },
  };

  const start = () => refreshManifest();
  whenReady(map, start);
  return controller;
}

// re-export for convenience
export { rgba };
