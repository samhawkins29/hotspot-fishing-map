// Cobia beach run: a band along the beach showing where to sight-fish for cobia
// riding with manta rays, cownose rays and turtles, for the month and region.
//
// const run = await initCobiaRun(map, { beforeLayerId, getMonth, getSST });
//   data/cobia-run.png  region code per depth-grid cell (1..7 = hotspot-rules regions, 0 = outside)
//   data/cobia-run.json per-region monthly status, depth band, distance, timing, notes, sources
//   getMonth() -> 1..12, getSST() -> async sst grid ({north,south,west,east,width,height,data °F}) or null
//
// Returns { item, describeAt(lon, lat), statusAt(regionId, month), render(), info }
import { renderMercator, showCanvas, cellIndex, rgba } from './raster.js';

const LAYER_ID = 'cobia-run';
const KEY = 'hotspot.cobiaRun.v1';
const REGION_ORDER = ['NE', 'ECF', 'SE', 'KEYS', 'SW', 'BIGBEND', 'PAN']; // codes 1..7, order of hotspot-rules.json regions
const MIN_SHOW = 0.2; // months below this status are not drawn

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function statusWord(v) {
  return v >= 0.75 ? 'peak' : v >= 0.4 ? 'fair' : 'slow';
}

async function loadCodes(url, grid) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const bmp = await createImageBitmap(await res.blob());
  if (bmp.width !== grid.width || bmp.height !== grid.height) throw new Error('cobia-run.png does not match the depth grid');
  let c;
  if (typeof OffscreenCanvas !== 'undefined') c = new OffscreenCanvas(bmp.width, bmp.height);
  else { c = document.createElement('canvas'); c.width = bmp.width; c.height = bmp.height; }
  const ctx = c.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0);
  const px = ctx.getImageData(0, 0, bmp.width, bmp.height).data;
  const codes = new Uint8Array(bmp.width * bmp.height);
  for (let i = 0; i < codes.length; i++) codes[i] = px[i * 4];
  return codes;
}

export async function initCobiaRun(map, opts = {}) {
  const base = opts.base || 'data/';
  const [info, hdr] = await Promise.all([
    fetch(base + 'cobia-run.json').then((r) => { if (!r.ok) throw new Error('cobia-run.json'); return r.json(); }),
    fetch(base + 'depth.json').then((r) => { if (!r.ok) throw new Error('depth.json'); return r.json(); }),
  ]);
  const grid = { north: hdr.north, south: hdr.south, west: hdr.west, east: hdr.east, width: hdr.width, height: hdr.height };
  const codes = await loadCodes(base + 'cobia-run.png', grid);

  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { saved = {}; }
  const state = { on: !!saved.on, opacity: saved.opacity ?? 0.85, month: 0, sstKey: null };
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify({ on: state.on, opacity: state.opacity })); } catch { /* private mode */ } };

  const hex = info.colors?.fill || '#ff2fa8';
  const [R, G, B] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

  const statusAt = (regionId, month) => info.regions[regionId]?.status?.[month - 1] ?? 0;
  const month = () => (opts.getMonth?.() || new Date().getMonth() + 1);

  let renderTicket = 0;
  async function render() {
    if (!state.on) {
      renderTicket++;
      if (map.getLayer(LAYER_ID)) map.setLayoutProperty(LAYER_ID, 'visibility', 'none');
      return;
    }
    const m = month();
    let sst = null;
    const ticket = ++renderTicket;
    try { sst = await opts.getSST?.(); } catch { sst = null; }
    if (!state.on || ticket !== renderTicket) return; // turned off or superseded while waiting
    const lut = REGION_ORDER.map((id) => statusAt(id, m));
    const T = info.sst_f || {};
    const colorFn = (i) => {
      const c = codes[i];
      if (!c) return 0;
      const s = lut[c - 1];
      if (s < MIN_SHOW) return 0;
      let a = 0.3 + 0.7 * s;
      if (sst) {
        // dim the band where today's satellite water temp is outside the run window
        const lon = grid.west + (i % grid.width) * (grid.east - grid.west) / (grid.width - 1);
        const lat = grid.north - Math.floor(i / grid.width) * (grid.north - grid.south) / (grid.height - 1);
        const k = cellIndex(sst, lon, lat);
        const t = k >= 0 ? sst.data[k] : NaN;
        if (Number.isFinite(t) && (t < (T.off_below ?? 66) || t > (T.leave_above ?? 80) + 2)) a *= 0.3;
      }
      return rgba(R, G, B, Math.round(255 * a));
    };
    const rendered = renderMercator(grid, colorFn);
    showCanvas(map, LAYER_ID, rendered, opts.beforeLayerId, { 'raster-opacity': state.opacity, 'raster-resampling': 'linear' });
    map.setLayoutProperty(LAYER_ID, 'visibility', 'visible');
    state.month = m;
  }

  /** Code of the band cell at or next to lon/lat (taps are fat fingers), 0 if none. */
  function codeNear(lon, lat) {
    const k = cellIndex(grid, lon, lat);
    if (k < 0) return 0;
    const x0 = k % grid.width, y0 = Math.floor(k / grid.width);
    for (let r = 0; r <= 2; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          const x = x0 + dx, y = y0 + dy;
          if (x < 0 || y < 0 || x >= grid.width || y >= grid.height) continue;
          const c = codes[y * grid.width + x];
          if (c) return c;
        }
      }
    }
    return 0;
  }

  function describeAt(lon, lat) {
    if (!state.on) return '';
    const c = codeNear(lon, lat);
    if (!c) return '';
    const id = REGION_ORDER[c - 1];
    const p = info.regions[id];
    if (!p) return '';
    const m = month();
    const s = statusAt(id, m);
    const best = p.status.map((v, i) => [v, i]).filter(([v]) => v >= 0.75).map(([, i]) => MONTHS[i].slice(0, 3));
    const T = info.sst_f || {};
    return `<div class="hs-card cr-card">
      <h3>Cobia beach run: ${esc(statusWord(s))} in ${esc(MONTHS[m - 1])}${s < MIN_SHOW ? ' (band hidden this month)' : ''}</h3>
      <p class="small"><b>Look:</b> ${esc(p.typical)} (band ${esc(p.depth_ft[0])}-${esc(p.depth_ft[1])} ft, out to ${esc(p.dist_nm)} nm).
        <b>Water:</b> starts at ${esc(p.sst_start_f ?? T.start)}°F, best ${esc(T.best_min)}-${esc(T.best_max)}°F, they leave the beach above about ${esc(T.leave_above)}°F.</p>
      <p class="small"><b>When:</b> ${esc(p.timing)}${best.length ? ` Best months: ${esc(best.join(', '))}.` : ''}</p>
      <p class="small"><b>Rays:</b> ${esc(p.rays)}</p>
      <p class="small"><b>Conditions:</b> ${esc(info.conditions)}</p>
      <p class="small"><b>Be kind to rays:</b> ${esc(info.etiquette)}</p>
      <p class="small muted">Confidence: ${esc(p.confidence)}. Based on FWC, NOAA, UF/IFAS, tagging studies and angler reports. Not legal season: check FWC and NOAA rules.</p>
    </div>`;
  }

  const item = {
    id: 'cobia-run',
    label: 'Cobia beach run (sight-fish with rays)',
    get on() { return state.on; },
    get opacity() { return state.opacity; },
    setOn(v) { state.on = !!v; save(); render(); },
    setOpacity(x) { state.opacity = x; save(); if (map.getLayer(LAYER_ID)) map.setPaintProperty(LAYER_ID, 'raster-opacity', x); },
  };

  if (state.on) render();
  return {
    item, info, describeAt, statusAt, render,
    /** Re-render when the month (or satellite water temp) changed. */
    refresh() { if (state.on) render(); },
    get month() { return state.month; },
  };
}
