// Currents and Sea surface height: two separate layers from NOAA's Global RTOFS ocean model, built in CI by
// tools/fetch_ocean.py (data/sat/currents_YYYYMMDD.json, height_YYYYMMDD.json; today and the next two days).
// Display only: neither changes hot spot scores.
// const ocean = initOcean(map, { beforeLayerId, onShow });
//   ocean.items               [currents item, height item] for the Layers panel (each with .attach: day buttons + data date)
//   ocean.refresh(manifest)   reload when the data job publishes
//   ocean.tapRows(lon, lat)   rows for the tap card's list, only for layers that are on
//   ocean.currentsShown       true while current arrows are drawn (the Gulf Stream layer hides its own arrows then)
import { joinWest, onWest, westItem, westSat } from './west.js';

const KEY = 'hotspot.ocean.v1';
const CASING = '#10151a';
const KT = 0.01943844;       // cm/s -> knots
export const SLACK_KT = 0.3; // under this the model's direction is not worth drawing (checked against shore radar)
const STEEP = 0.27;          // inches of height change per nm that goes with about 1 kt of current
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compass = (deg) => DIRS[Math.round(deg / 22.5) % 16];
const emptyFC = () => ({ type: 'FeatureCollection', features: [] });
const fmtDay = (d, opts = { month: 'short', day: 'numeric' }) => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { ...opts, timeZone: 'UTC' });
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');

/** Today's date (YYYY-MM-DD) on the water: Florida's Eastern date, the same one the data job uses. */
export const easternDate = (now = new Date()) => now.toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

/** Days to offer: today and later. When all are past, only the last one, marked old. */
export function dayChoices(items, today) {
  const list = (items || []).filter((i) => i.date >= today);
  if (list.length) return list.map((i) => ({ ...i, old: false, label: i.date === today ? 'Today' : fmtDay(i.date, { weekday: 'short', month: 'short', day: 'numeric' }) }));
  return (items || []).slice(-1).map((i) => ({ ...i, old: true, label: fmtDay(i.date) }));
}

/**
 * Why a switched-on Currents layer shows no arrow on this screen, or '' when it does show one.
 * box: [west, south, east, north]; zoom: the map's, which decides how thinned out the arrows are.
 */
export function noArrows(features, box, zoom) {
  const here = features.filter(({ geometry: { coordinates: [x, y] } }) => x >= box[0] && x <= box[2] && y >= box[1] && y <= box[3]);
  if (here.some((f) => f.properties.z <= Math.floor(zoom))) return '';
  return here.length ? '<strong>Weak current here.</strong> Zoom in to see its arrows.'
    : `<strong>No arrows here:</strong> the current is under ${SLACK_KT} kt, or the water is under 40 ft deep. Look farther offshore.`;
}

/** Nearest cell with data to lon/lat, or -1. */
function cellAt(g, data, lon, lat) {
  const x = Math.round((lon - g.west) / (g.east - g.west) * (g.width - 1));
  const y = Math.round((g.north - lat) / (g.north - g.south) * (g.height - 1));
  if (x < 0 || y < 0 || x >= g.width || y >= g.height) return -1;
  const i = y * g.width + x;
  return data[i] == null ? -1 : i;
}

/** Speed (kt) and the direction it flows TOWARD (degrees true) at a spot, or null. */
export function currentAt(d, lon, lat) {
  const i = d ? cellAt(d.grid, d.u, lon, lat) : -1;
  if (i < 0) return null;
  return { kt: Math.hypot(d.u[i], d.v[i]) * KT, brg: (Math.atan2(d.u[i], d.v[i]) * 180 / Math.PI + 360) % 360 };
}

/** Height (inches) and slope (inches per nm) at a spot, or null. */
export function heightAt(d, lon, lat) {
  const i = d ? cellAt(d.grid, d.in, lon, lat) : -1;
  if (i < 0) return null;
  const g = d.grid, h = d.in, x = i % g.width, y = (i - x) / g.width, nm = (g.north - g.south) / (g.height - 1) * 60;
  const diff = (a, b, span) => (h[a] == null || h[b] == null ? 0 : (h[a] - h[b]) / 10 / span);
  const dx = x > 0 && x < g.width - 1 ? diff(i + 1, i - 1, 2 * nm * Math.cos(lat * Math.PI / 180)) : 0;
  const dy = y > 0 && y < g.height - 1 ? diff(i - g.width, i + g.width, 2 * nm) : 0;
  return { inches: h[i] / 10, slope: Math.hypot(dx, dy) };
}

/** One arrow per model cell; `z` = zoom it starts showing at, so arrows stay about a thumb apart (map filters only see whole zooms). */
export function arrowFeatures(d) {
  const g = d.grid, out = [];
  for (let y = 0; y < g.height; y++) for (let x = 0; x < g.width; x++) {
    const i = y * g.width + x;
    if (d.u[i] == null) continue;
    const kt = Math.hypot(d.u[i], d.v[i]) * KT;
    if (kt < SLACK_KT) continue;
    const z = x % 8 === 4 && y % 8 === 4 ? 0 : x % 4 === 0 && y % 4 === 0 ? 7 : x % 2 === 0 && y % 2 === 0 ? 8 : 9;
    out.push({ type: 'Feature', properties: { kt: +kt.toFixed(1), brg: Math.round(Math.atan2(d.u[i], d.v[i]) * 180 / Math.PI + 360) % 360, z },
      geometry: { type: 'Point', coordinates: [+(g.west + x * (g.east - g.west) / (g.width - 1)).toFixed(4), +(g.north - y * (g.north - g.south) / (g.height - 1)).toFixed(4)] } });
  }
  return out;
}

// Dark blue arrows with a white edge: white ones got lost on the pale chart. The edge keeps them readable on the photo map,
// the water temp colors and the night look; longer = faster.
const ARROW = '#12337f';
const SIZES = [[0, 30], [1, 42], [2, 54], [3, 66]]; // from this many knots, shaft length in px at 2x
function arrowImage(len) {
  const w = 40, h = len + 14, c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  const path = () => { g.beginPath(); g.moveTo(w / 2, h - 7); g.lineTo(w / 2, 8); g.moveTo(w / 2 - 10, 18); g.lineTo(w / 2, 7); g.lineTo(w / 2 + 10, 18); };
  g.lineJoin = 'round'; g.lineCap = 'round';
  path(); g.strokeStyle = '#ffffff'; g.lineWidth = 11; g.stroke();
  path(); g.strokeStyle = ARROW; g.lineWidth = 6; g.stroke();
  return g.getImageData(0, 0, w, h);
}

const HEIGHT_COLOR = ['interpolate', ['linear'], ['get', 'in'], -16, '#a78bfa', 0, '#f2f2f2', 16, '#ff9e5e'];
export const HEIGHT_SWATCHES = [{ label: 'Low water', color: '#a78bfa', line: true }, { label: 'Level', color: '#cfcfcf', line: true }, { label: 'High water', color: '#ff9e5e', line: true }];

export function initOcean(map, opts = {}) {
  const base = opts.base || 'data/sat/';
  const saved = (() => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } })();
  let date = null; // picked day, shared by both layers so they always match; not saved, so the app opens on today
  let manifest = null;
  let arrows = []; // the ones on the map
  const L = {
    currents: { product: 'currents', label: 'Currents', layers: [['cur-arrow', 'icon-opacity', 1], ['cur-arrow', 'text-opacity', 1]] },
    height: { product: 'height', label: 'Sea surface height', layers: [['ssh-casing', 'line-opacity', 0.55], ['ssh-line', 'line-opacity', 1], ['ssh-label', 'text-opacity', 1], ['ssh-center', 'text-opacity', 1]] },
  };
  for (const [id, l] of Object.entries(L)) {
    Object.assign(l, { id, on: saved[id]?.on ?? false, opacity: saved[id]?.opacity ?? 1, data: null, shown: '', failed: false, want: 0 });
    l.el = document.createElement('div');
    l.el.className = 'oc-days';
    l.el.addEventListener('click', (e) => { const b = e.target.closest('[data-date]'); if (b) pick(b.dataset.date); });
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.values(L).map((l) => [l.id, { on: l.on, opacity: l.opacity }])))); } catch { /* storage blocked */ } };
  const product = (l) => manifest?.products?.[l.product];
  const days = (l) => dayChoices(product(l)?.items, easternDate());
  const current = (l) => { const d = days(l); return d.find((x) => x.date === date) || d[0] || null; };

  function pick(d) {
    date = d;
    for (const l of Object.values(L)) load(l);
  }

  function ensureLayers(l) {
    const before = [].concat(opts.beforeLayerId || []).find((id) => map.getLayer(id));
    if (l.id === 'currents' && !map.getSource('currents')) {
      SIZES.forEach(([, len], i) => { if (!map.hasImage(`cur-${i}`)) map.addImage(`cur-${i}`, arrowImage(len), { pixelRatio: 2 }); });
      map.addSource('currents', { type: 'geojson', data: emptyFC() });
      map.addLayer({ id: 'cur-arrow', type: 'symbol', source: 'currents', filter: ['>=', ['zoom'], ['get', 'z']],
        layout: { 'icon-image': ['step', ['get', 'kt'], 'cur-0', 1, 'cur-1', 2, 'cur-2', 3, 'cur-3'], 'icon-rotate': ['get', 'brg'],
          'icon-rotation-alignment': 'map', 'icon-allow-overlap': true, 'icon-ignore-placement': true,
          'text-field': ['step', ['zoom'], '', 9, ['concat', ['to-string', ['get', 'kt']], ' kt']], 'text-font': ['Noto Sans Regular'],
          'text-size': 13, 'text-offset': [0, 1.7], 'text-optional': true },
        paint: { 'text-color': '#ffffff', 'text-halo-color': CASING, 'text-halo-width': 2 } }, before);
    }
    if (l.id === 'height' && !map.getSource('height')) {
      map.addSource('height', { type: 'geojson', data: emptyFC() });
      const line = ['==', ['get', 'kind'], 'line'], layout = { 'line-join': 'round', 'line-cap': 'round' };
      map.addLayer({ id: 'ssh-casing', type: 'line', source: 'height', filter: line, layout, paint: { 'line-color': CASING, 'line-width': 4.6 } }, before);
      map.addLayer({ id: 'ssh-line', type: 'line', source: 'height', filter: line, layout, paint: { 'line-color': HEIGHT_COLOR, 'line-width': 2.2 } }, before);
      map.addLayer({ id: 'ssh-label', type: 'symbol', source: 'height', filter: line,
        layout: { 'symbol-placement': 'line', 'symbol-spacing': 260, 'text-field': ['concat', ['case', ['>', ['get', 'in'], 0], '+', ['<', ['get', 'in'], 0], '−', ''], ['to-string', ['abs', ['get', 'in']]], ' in'],
          'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-max-angle': 35 },
        paint: { 'text-color': '#ffffff', 'text-halo-color': CASING, 'text-halo-width': 2.2 } }, before);
      map.addLayer({ id: 'ssh-center', type: 'symbol', source: 'height', filter: ['!=', ['get', 'kind'], 'line'],
        layout: { 'text-field': ['case', ['==', ['get', 'kind'], 'high'], 'HIGH', 'LOW'], 'text-font': ['Noto Sans Regular'], 'text-size': 19,
          'text-letter-spacing': 0.1, 'text-allow-overlap': true },
        paint: { 'text-color': ['case', ['==', ['get', 'kind'], 'high'], '#ffb27d', '#c4b0ff'], 'text-halo-color': CASING, 'text-halo-width': 2.6 } }, before);
    }
  }

  function draw(l) {
    if (l.on && l.data) {
      ensureLayers(l);
      if (l.drawn !== l.data) {
        l.drawn = l.data;
        if (l.id === 'currents') arrows = arrowFeatures(l.data);
        map.getSource(l.id).setData({ type: 'FeatureCollection', features: l.id === 'currents' ? arrows : l.data.features });
      }
    }
    for (const [id, prop, f] of l.layers) {
      if (!map.getLayer(id)) continue;
      map.setLayoutProperty(id, 'visibility', l.on && l.data ? 'visible' : 'none');
      map.setPaintProperty(id, prop, l.opacity * f);
    }
    controls(l);
    if (l.id === 'currents') opts.onShow?.(shown());
  }
  const shown = () => !!(L.currents.on && L.currents.data);
  // slack water draws nothing, which looks like a broken switch: say so under it
  function emptyNote() {
    if (!shown()) return '';
    const b = map.getBounds(), t = noArrows(arrows, [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], map.getZoom());
    return t && `<p class="oc-from oc-none" role="status">${t}</p>`;
  }
  map.on('moveend', () => {
    if (!shown()) return;
    const el = L.currents.el, now = emptyNote();
    if ((el.querySelector('.oc-none')?.outerHTML || '') !== now) controls(L.currents);
  });

  function controls(l) {
    l.el.hidden = !l.on;
    const it = current(l), p = product(l);
    if (!it) { l.el.innerHTML = '<p class="oc-from">No data yet. It loads when you have signal.</p>'; return; }
    const d = days(l);
    l.el.innerHTML = (l.id === 'currents' ? emptyNote() : '') + (d.length > 1 ? `<div class="sp-seg" role="radiogroup" aria-label="${esc(l.label)} day">${d.map((x) =>
      `<button type="button" class="sp-seg-btn" role="radio" data-date="${esc(x.date)}" aria-checked="${x.date === it.date}">${esc(x.label)}</button>`).join('')}</div>` : '')
      + (l.failed ? '<p class="oc-from"><strong>Could not load this day.</strong> Try again with signal.</p>'
        : it.old ? `<p class="oc-from"><strong>Out of date:</strong> this is for ${esc(fmtDay(it.date))}. Newer data loads when you have signal.</p>`
          : `<p class="oc-from">NOAA ocean model run ${esc(fmtDay(p.run))}</p>`);
  }

  // Files keep their name through the day, so the model run is part of "is this the one on screen?"
  async function load(l) {
    const it = current(l), key = it ? `${it.date}|${product(l).run}` : '';
    if (!l.on || !it) { draw(l); return; }
    if (l.data && l.shown === key) { l.failed = false; l.want++; draw(l); return; } // also drops a slower request for another day
    const turn = ++l.want;
    try {
      const res = await fetch(base + it.file, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      const data = await res.json();
      if (turn !== l.want) return;
      Object.assign(l, { data, shown: key, failed: false });
      widen(l, it, turn);
    } catch (e) {
      if (turn !== l.want) return;
      // never leave one day's arrows on the map under another day's name
      if (!l.shown.startsWith(`${it.date}|`)) Object.assign(l, { data: null, shown: '', failed: true });
      console.warn(`${l.id} unavailable`, e);
    }
    draw(l);
  }

  // west of Florida (js/west.js): the same model day, joined on once somebody looks there
  async function widen(l, it, turn) {
    const w = await westItem(manifest.generated, l.product, it.date).then((i) => i && westSat(i.file));
    if (!w || turn !== l.want || !l.data || l.data.wide) return;
    const keys = ['u', 'v', 'in'], pick = (d) => ({ ...d.grid, ...Object.fromEntries(keys.map((k) => [k, d[k]])) }), g = joinWest(pick(l.data), pick(w), keys);
    if (g.width === l.data.grid.width) return;
    l.data = { ...l.data, ...Object.fromEntries(keys.filter((k) => g[k]).map((k) => [k, g[k]])), grid: { ...l.data.grid, west: g.west, width: g.width }, features: [...(l.data.features || []), ...(w.features || [])], wide: true };
    draw(l);
  }
  onWest(() => { for (const l of Object.values(L)) if (l.data && !l.data.wide) widen(l, current(l), l.want); });

  const item = (l) => ({
    id: l.id, label: l.label, attach: l.el,
    get on() { return l.on; },
    get opacity() { return l.opacity; },
    setOn(v) { l.on = !!v; save(); load(l); },
    setOpacity(v) { l.opacity = Math.max(0, Math.min(1, v)); save(); draw(l); },
  });

  function when(l) {
    const it = current(l);
    return it.old ? `<strong>out of date, for ${esc(fmtDay(it.date))}</strong>` : it.label === 'Today' ? 'today' : `forecast for ${esc(it.label)}`;
  }
  function tapRows(lon, lat, depthFt) {
    let h = '';
    if (shown()) {
      const c = currentAt(L.currents.data, lon, lat);
      const txt = !c ? '<span class="muted">No reading (land, or water under 40 ft)</span>'
        : c.kt < SLACK_KT ? `Slack, under ${SLACK_KT} kt`
          : `${c.kt.toFixed(1)} kt toward ${compass(c.brg)} (${String(Math.round(c.brg) % 360).padStart(3, '0')}°T)`;
      h += `<dt>Current</dt><dd class="oc-cur">${txt} <span class="small muted">(NOAA model, ${when(L.currents)}${c && depthFt != null && depthFt < 100 ? '; tide not included' : ''})</span></dd>`;
    }
    if (L.height.on && L.height.data) {
      const s = heightAt(L.height.data, lon, lat);
      const n = s && Math.round(s.inches);
      h += `<dt>Sea height</dt><dd class="oc-ssh">${!s ? '<span class="muted">No reading (land, or water under 100 ft)</span>'
        : `${signed(n)} in${s.slope >= STEEP ? ', <strong>steep here</strong>: strong current' : ''}`} <span class="small muted">(NOAA model, ${when(L.height)})</span></dd>`;
    }
    return h;
  }

  for (const l of Object.values(L)) controls(l);
  return {
    items: [item(L.currents), item(L.height)],
    refresh(m) { manifest = m; for (const l of Object.values(L)) load(l); },
    tapRows,
    get currentsShown() { return shown(); },
  };
}
