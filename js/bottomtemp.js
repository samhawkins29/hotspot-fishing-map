// Bottom water temperature: NOAA's RTOFS ocean model at the sea floor (data/sat/bottom_latest.json, built by
// tools/fetch_bottom_temp.py). A model estimate: how well it does against real thermometers is in docs/BOTTOM-TEMP.md.
// Shown on the map (its own layer), the tap card and the reef card. It never changes a hot spot score.
// const bt = initBottomTemp(map, { beforeLayerId, base });
//   bt.item             panel row (toggle + opacity)       bt.swatches   its color key
//   bt.refresh()        load, or reload when there is a newer file
//   bt.at(lon, lat)     { f, time, ageH, old } or null      bt.setDim(f)  fade while fish hot spots show
import { joinWest, onWest, westSat } from './west.js';
import { cellIndex, renderMercator, makeLUT, showCanvas } from './raster.js';

const LAYER = 'bottom-temp', KEY = 'hotspot.bottomtemp.v1';
const STOPS = [[0, '#2b0a6b'], [0.15, '#1f3fbf'], [0.32, '#1aa3d9'], [0.48, '#2fcf8a'], [0.62, '#c8e63c'], [0.76, '#ffc21a'], [0.88, '#ff6a00'], [1, '#c8102e']];
const LUT = makeLUT(STOPS);
// Bottom water off Canaveral dropped 7 to 11 F in 3 to 5 days in summer (Leming 1979), so an old estimate says little
export const OLD_H = 72, HIDE_H = 168;

/** File -> grid with the values as bytes (0 = none, else F = 30 + v / 4), or null when it isn't usable. */
export function parseBottom(j) {
  const g = j?.grid, time = Date.parse(j?.time);
  if (!g || !j.data || !Number.isFinite(time)) return null;
  const s = atob(j.data);
  if (s.length !== g.width * g.height) return null;
  const bytes = (b) => Uint8Array.from(b, (c) => c.charCodeAt(0));
  return { ...g, time, data: bytes(s), cold: j.cold ? bytes(atob(j.cold)) : null };
}
/** Florida's estimate with the western one in front of it. The cold flags (one bit a cell) are only set off northeast Florida. */
export function joinBottom(f, w) {
  if (w && Date.now() - w.time > HIDE_H * 3600000 && w.time < f.time) return f; // too old to show: it must not hide Florida's
  const g = w ? joinWest(f, w) : f, skip = g.width - f.width;
  if (!skip) return f;
  g.time = Math.min(f.time, w.time);
  if (f.cold) {
    g.cold = new Uint8Array(Math.ceil(g.data.length / 8));
    for (let i = 0; i < f.data.length; i++) if ((f.cold[i >> 3] >> (7 - (i & 7))) & 1) { const j = i + (Math.floor(i / f.width) + 1) * skip; g.cold[j >> 3] |= 128 >> (j & 7); }
  }
  return g;
}
export const toF = (v) => 30 + v / 4;

/** Temperature at a spot, or null (no data, or too old to mean anything). */
export function bottomAt(grid, lon, lat, now = Date.now()) {
  if (!grid) return null;
  const i = cellIndex(grid, lon, lat), v = i < 0 ? 0 : grid.data[i], ageH = Math.max(0, (now - grid.time) / 3600000);
  return v && ageH <= HIDE_H ? { f: toF(v), time: grid.time, ageH, old: ageH > OLD_H, cold: !!((grid.cold?.[i >> 3] >> (7 - (i & 7))) & 1) } : null;
}

/** Color scale ends in whole F: the middle 96% of the map. */
export function bottomRange(grid) {
  const v = grid.data.filter(Boolean).sort();
  if (!v.length) return [50, 85];
  const q = (p) => toF(v[Math.round(p * (v.length - 1))]), lo = Math.floor(q(0.02));
  return [lo, Math.max(lo + 4, Math.ceil(q(0.98)))];
}

const when = (t) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric' });

/** Tap card row and notes from bottomAt. -> { row, notes } */
export function bottomHTML(b) {
  if (!b) return { row: '', notes: '' };
  const row = `<dt>Bottom temp</dt><dd>~${Math.round(b.f)} °F <span class="small muted">(NOAA model, ${when(b.time)})</span></dd>`;
  let notes = '';
  if (b.old) notes += `<p class="hs-small sst-warn">This bottom temp is ${Math.round(b.ageH / 24)} days old. Bottom water can change by 7 °F or more in under a week.</p>`;
  // flagged by tools/fetch_bottom_temp.py, only where it was measured: northeast Florida, 40 to 200 ft
  if (b.cold) notes += '<p class="hs-small"><strong>Cold water on the bottom.</strong> It is likely colder than this: on days like it, thermometers read about 3 °F below the model, often 2 to 5.</p>';
  return { row, notes };
}

// How bottom temperature changed trap catches of six reef fish: Bacheler & Shertzer 2020, Mar Ecol Prog Ser 642:179-190
const LIKES = { warmer: { red_snapper: 'red snapper', vermilion_snapper: 'vermilion snapper', gray_triggerfish: 'gray triggerfish', white_grunt: 'white grunt' }, cooler: { black_sea_bass: 'black sea bass' } };
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a.at(-1)}`);

/** What that study found for the fish listed on a reef card, or ''. */
export function bottomBite(ids) {
  const parts = Object.entries(LIKES).map(([how, names]) => [how, ids.filter((id) => names[id]).map((id) => names[id])]).filter(([, n]) => n.length)
    .map(([how, n]) => `${list(n)} in ${how} bottom water`);
  return parts.length ? `Survey traps caught ${parts.join(', and ')} more readily (Bacheler and Shertzer 2020).` : '';
}

export function initBottomTemp(map, opts = {}) {
  const url = `${opts.base || 'data/sat/'}bottom_latest.json`;
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  const state = { on: saved.on ?? false, opacity: saved.opacity ?? 0.8, grid: null, own: null, range: null, drawn: null, dim: 1 };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: state.on, opacity: state.opacity })); } catch { /* full */ } };
  let loading = null;

  function apply() {
    const show = state.on && state.grid && Date.now() - state.grid.time <= HIDE_H * 3600000;
    if (show && state.drawn !== state.grid) {
      const [lo, hi] = state.range, { data } = state.grid;
      const colors = Uint32Array.from({ length: 256 }, (_, v) => (v ? LUT[Math.round(255 * Math.max(0, Math.min(1, (toF(v) - lo) / (hi - lo))))] : 0));
      showCanvas(map, LAYER, renderMercator(state.grid, (i) => colors[data[i]]), opts.beforeLayerId, { 'raster-opacity': state.opacity * state.dim, 'raster-resampling': 'linear' });
      state.drawn = state.grid;
    }
    if (!map.getLayer(LAYER)) return;
    map.setLayoutProperty(LAYER, 'visibility', show ? 'visible' : 'none');
    map.setPaintProperty(LAYER, 'raster-opacity', state.opacity * state.dim);
  }

  function use(g) { state.grid = g; state.range = bottomRange(g); opts.onChange?.(); }
  // west of Florida (js/west.js), once somebody looks there
  async function widen() {
    const f = state.own, w = f && parseBottom(await westSat('bottom_latest.json'));
    if (w && f === state.own) { const g = joinBottom(f, w); if (g !== f) { use(g); apply(); } }
  }
  onWest(widen);

  function refresh() {
    loading ??= (async () => {
      try {
        const res = await fetch(url, { cache: 'no-cache' });
        if (!res.ok) throw new Error(res.status);
        const g = parseBottom(await res.json());
        if (!g) throw new Error('unreadable file');
        if (g.time !== state.own?.time) { state.own = g; use(g); widen(); }
        apply();
      } catch (e) { console.warn('bottom temperature unavailable', e); } finally { loading = null; }
    })();
    return loading;
  }

  setInterval(apply, 600000); // take it off the map when it gets too old while the app stays open

  return {
    refresh,
    at: (lon, lat) => bottomAt(state.grid, lon, lat),
    setDim(f) { if (f !== state.dim) { state.dim = f; apply(); } },
    get swatches() {
      if (!state.range) return [];
      const [lo, hi] = state.range;
      return [0, 0.25, 0.5, 0.75, 1].map((t) => ({ label: `${Math.round(lo + t * (hi - lo))}°F`, color: `#${[0, 8, 16].map((s) => ((LUT[Math.round(t * 255)] >> s) & 255).toString(16).padStart(2, '0')).join('')}` }));
    },
    /** One line for the row when the estimate is old or missing. */
    get alert() {
      if (!state.grid) return 'Not loaded yet';
      const h = (Date.now() - state.grid.time) / 3600000;
      return h > HIDE_H ? 'Hidden: the last estimate is over a week old' : h > OLD_H ? `Estimate is ${Math.round(h / 24)} days old` : '';
    },
    item: {
      id: 'bottomtemp', label: 'Bottom temperature',
      get on() { return state.on; },
      get opacity() { return state.opacity; },
      setOn(v) { state.on = !!v; save(); if (v && !state.grid) refresh(); apply(); },
      setOpacity(v) { state.opacity = Math.max(0, Math.min(1, v)); save(); apply(); },
    },
  };
}
