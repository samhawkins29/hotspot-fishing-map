// Trolling breaks: lines where the water temperature changes 3 °F or more within
// about 5 nm, built in CI by tools/sst_breaks.py (data/sat/breaks_latest.json).
// Each line carries age_h (median reading age along it); lines on readings older than
// a day draw dashed and faded and the card says how old they are. soft = true lines are
// 2 °F over ~10 nm on old blended readings over 100 ft+ water (thin, dashed).
// const br = initBreaks(map, { beforeLayerId, base });
//   br.item       panel row (toggle + opacity)
//   br.refresh(manifest)  reload when the satellite manifest changes
//   br.features   current GeoJSON features
//   br.describe(props)    HTML for the tap sheet
//   br.ledgeSegments      break pieces that run over the shelf-edge ledge (js/ledge.js),
//                         drawn with a magenta glow and fed to the wahoo hot spot boost
import { loadDepthGrid } from './depth.js';
import { onWest, westItem, westSat } from './west.js';
import { buildLedge, splitLedgeBreaks, LEDGE, LEDGE_BOOST_MAX_AGE_H } from './ledge.js';

const SRC = 'breaks';
const SRC_LEDGE = 'breaks-ledge';
const LEDGE_COLOR = '#ff2bd6';
const KEY_F = 77;
const STALE_H = 24; // readings older than this: dashed, faded, "readings about N days old"
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initBreaks(map, opts = {}) {
  const base = opts.base || 'data/sat/';
  const saved = (() => { try { return JSON.parse(localStorage.getItem('hotspot.breaks.v1')) || {}; } catch { return {}; } })();
  const state = { on: saved.on ?? false, opacity: saved.opacity ?? 1, fc: { type: 'FeatureCollection', features: [] }, file: null, info: null, west: [],
    ledgeFc: { type: 'FeatureCollection', features: [] } };
  let ledge = null;
  async function getLedge() {
    if (!ledge) {
      // the Bahamas boxes from the hot spot rules get no ledge (they are not scored either)
      const boxes = fetch('data/hotspot-rules.json').then((r) => (r.ok ? r.json() : null))
        .then((r) => r?.region_assignment?.exclude_boxes || null).catch(() => null);
      ledge = Promise.all([loadDepthGrid(), boxes]).then(([g, b]) => buildLedge(g, LEDGE, b)).catch((e) => { ledge = null; throw e; });
    }
    return ledge;
  }
  const listeners = new Set();
  const save = () => { try { localStorage.setItem('hotspot.breaks.v1', JSON.stringify({ on: state.on, opacity: state.opacity })); } catch { /* full */ } };

  const color = ['interpolate', ['linear'], ['get', 'dT'], 3, '#ffe100', 4, '#ff9d00', 5, '#ff2d00', 7, '#b0003a'];
  // old readings (age_h > 24) or soft breaks: dashed and faded; files without age_h draw as before
  const stale = ['>', ['coalesce', ['get', 'age_h'], 0], STALE_H];
  const soft = ['==', ['get', 'soft'], true];
  const fade = ['case', stale, 0.6, 1];
  const dash = (solid) => ['case', soft, ['literal', [1.5, 1.5]], stale, ['literal', [3, 1.5]], solid];
  const thin = (w) => ['case', soft, w * 0.6, w];
  function ensureLayers() {
    if (map.getSource(SRC)) return;
    map.addSource(SRC, { type: 'geojson', data: state.fc });
    map.addSource(SRC_LEDGE, { type: 'geojson', data: state.ledgeFc });
    const before = opts.beforeLayerId && map.getLayer(opts.beforeLayerId) ? opts.beforeLayerId : undefined;
    // breaks that cross the ledge: a wide magenta glow under the line, so they jump out
    map.addLayer({ id: 'breaks-ledge-glow', type: 'line', source: SRC_LEDGE, layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': LEDGE_COLOR, 'line-opacity': ['*', 0.85, fade], 'line-blur': 2,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, 9, 9, 14, 12, 20] } }, before);
    const lineFilter = (minor) => (minor
      ? ['all', ['!', ['get', 'key']], ['!=', ['%', ['get', 't'], 2], 0]]
      : ['any', ['get', 'key'], ['==', ['%', ['get', 't'], 2], 0]]);
    // dark casing so the lines read over SST colors and in sunlight
    map.addLayer({ id: 'breaks-casing', type: 'line', source: SRC, layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': '#000', 'line-opacity': ['*', 0.55, fade], 'line-width': ['interpolate', ['linear'], ['zoom'], 6, ['case', ['get', 'key'], 6, soft, 2, 3], 10, ['case', ['get', 'key'], 8, soft, 3, 5]] } }, before);
    // odd degrees only from zoom 8 so a tight break doesn't turn into a solid band when zoomed out
    map.addLayer({ id: 'breaks-line-minor', type: 'line', source: SRC, minzoom: 8, filter: lineFilter(true), layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': color, 'line-opacity': fade, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, thin(1.8), 11, thin(3)],
        'line-dasharray': dash(['literal', [1, 0]]) } }, before);
    map.addLayer({ id: 'breaks-line', type: 'line', source: SRC, filter: lineFilter(false), layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': ['case', ['get', 'key'], '#ffffff', color], 'line-opacity': fade,
        'line-width': ['interpolate', ['linear'], ['zoom'], 6, ['case', ['get', 'key'], 3, soft, 1, 1.6], 10, ['case', ['get', 'key'], 4.5, soft, 1.8, 3]],
        'line-dasharray': ['case', ['get', 'key'], ['literal', [2, 1]], dash(['literal', [1, 0]])] } }, before);
    map.addLayer({ id: 'breaks-label', type: 'symbol', source: SRC, minzoom: 7.5, filter: ['any', ['get', 'key'], ['>=', ['zoom'], 9.5]],
      layout: { 'symbol-placement': 'line', 'symbol-spacing': 300, 'text-field': ['concat', ['to-string', ['get', 't']], '°'],
        'text-font': ['Noto Sans Regular'], 'text-size': ['case', ['get', 'key'], 16, 13], 'text-max-angle': 40 },
      paint: { 'text-color': '#000', 'text-halo-color': ['case', ['get', 'key'], '#ffffff', '#ffe9a8'], 'text-halo-width': 2.2 } }, before);
    map.addLayer({ id: 'breaks-ledge-label', type: 'symbol', source: SRC_LEDGE, minzoom: 8,
      layout: { 'symbol-placement': 'line', 'symbol-spacing': 400, 'text-field': 'LEDGE BREAK', 'text-font': ['Noto Sans Regular'],
        'text-size': 13, 'text-offset': [0, 1.3], 'text-max-angle': 40, 'text-letter-spacing': 0.08 },
      paint: { 'text-color': '#fff', 'text-halo-color': '#7a0066', 'text-halo-width': 2.4 } }, before);
    apply();
  }
  const LAYERS = [['breaks-ledge-glow', 'line-opacity', 0.85], ['breaks-ledge-label', 'text-opacity', 1], ['breaks-casing', 'line-opacity', 0.55], ['breaks-line-minor', 'line-opacity', 1], ['breaks-line', 'line-opacity', 1], ['breaks-label', 'text-opacity', 1]];
  function apply() {
    for (const [id, prop, f] of LAYERS) {
      if (!map.getLayer(id)) continue;
      map.setLayoutProperty(id, 'visibility', state.on ? 'visible' : 'none');
      map.setPaintProperty(id, prop, ['*', state.opacity * f, fade]); // old-reading lines stay faded
    }
  }

  // west of Florida (js/west.js) the lines are only drawn: scores and the trolling route read state.fc, Florida's own
  const draw = () => map.getSource(SRC)?.setData({ type: 'FeatureCollection', features: [...state.fc.features, ...state.west] });
  let stamp = null;
  async function widen(manifest) {
    stamp = manifest?.generated || stamp;
    const it = await westItem(stamp, 'breaks'), w = it && await westSat(it.file);
    if (!w) return;
    // the card counts a line's age from when Florida's file was built
    const late = Math.max(0, (Date.parse(state.info?.time) - Date.parse(it.time)) / 36e5) || 0;
    state.west = w.features.map((f) => (late && Number.isFinite(f.properties.age_h) ? { ...f, properties: { ...f.properties, age_h: f.properties.age_h + late } } : f));
    draw();
  }
  onWest(() => { if (stamp) widen(); });

  async function refresh(manifest, force = false) {
    const p = manifest?.products?.breaks;
    const it = p?.items?.[0];
    if (!it?.file) return;
    if (!force && it.file === state.file && it.time === state.info?.time && state.fc.features.length) return;
    try {
      const res = await fetch(base + it.file, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      state.fc = await res.json();
      state.file = it.file; state.info = it;
      ensureLayers();
      draw();
      widen(manifest);
      try {
        state.ledgeFc = { type: 'FeatureCollection', features: splitLedgeBreaks(state.fc.features, await getLedge()) };
      } catch (e) { console.warn('ledge breaks unavailable', e); state.ledgeFc = { type: 'FeatureCollection', features: [] }; }
      map.getSource(SRC_LEDGE).setData(state.ledgeFc);
      listeners.forEach((fn) => fn());
    } catch (e) { console.warn('breaks unavailable', e); }
  }

  /** Hours since the breaks file was built (its readings have aged that much more). */
  const sinceBuildH = () => { const t = Date.parse(state.info?.time || ''); return Number.isFinite(t) ? Math.max(0, (Date.now() - t) / 36e5) : 0; };

  /** Plain words for a reading age in hours: "about 2 days old", "about 18 hours old". */
  const ageWords = (h) => (h >= 36 ? `about ${Math.round(h / 24)} days old` : h >= 20 ? 'about a day old' : `about ${Math.max(1, Math.round(h))} hours old`);

  /** p = break properties; at = {lon, lat} of the tap (to tell if this part of the line is on the ledge). */
  function describe(p, at = null) {
    const soft = !!p.soft;
    const age = Number.isFinite(p.age_h) ? p.age_h + sinceBuildH() : null; // age now, not at build time
    const stale = age != null && age > STALE_H;
    const kind = soft ? 'Soft break (blended satellite data)' : p.dT >= 5 ? 'Strong break' : 'Break';
    const onLedge = !!p.ledge || (at && ledgeAt(at.lon, at.lat));
    let h = `<h3>🌡 ${kind}${onLedge ? ' on the ledge' : ''}: ${esc(p.t)}°F line</h3>`;
    if (soft) {
      h += `<p>Water changes about <strong>${esc(p.dT)}°F within ~10 nm</strong> here. Clouds hid the fresh satellite passes, so this comes from the smoother blended product, which softens edges. `
        + 'A real break is likely close by but may be sharper and a few miles off; check your water temp gauge when you get there.</p>';
    } else {
      h += `<p>Water changes about <strong>${esc(p.dT)}°F within ~5 nm</strong> here. Bait and pelagics stack up along edges like this; troll along it and weave across it.</p>`;
    }
    if (onLedge) {
      h += `<p class="ledge-note"><strong>This break crosses the ledge</strong> (the ${LEDGE.minFt}-${LEDGE.maxFt} ft water at the top of the shelf-edge drop). `
        + 'A temperature break over the drop is the classic wahoo setup: bait gets pinned between the edge and the ledge. '
        + 'Work the magenta stretch, S-turning across the break and the drop.</p>';
      if (age != null && age > LEDGE_BOOST_MAX_AGE_H) h += '<p class="small">The readings are too old to boost the wahoo hot spots here; use it as a place to start looking.</p>';
    }
    if (p.key) h += `<p><strong>This is the ${KEY_F}°F line.</strong> Local captains key wahoo and other blue-water fish on water right around ${KEY_F}°F.</p>`;
    if (stale) {
      h += `<p class="small"><strong>Readings ${esc(ageWords(age))}.</strong> No clear satellite pass since then, so the line is dashed. Breaks move a few miles a day; expect it to have shifted.</p>`;
    } else if (age != null) {
      h += `<p class="small muted">Readings ${esc(ageWords(age))}. Breaks move a few miles a day.</p>`;
    } else if (state.info?.time) {
      h += `<p class="small muted">From the latest satellite temperature (${esc(new Date(state.info.time).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}). Breaks move a few miles a day.</p>`;
    }
    return h;
  }

  let ledgeSync = null;
  getLedge().then((L) => { ledgeSync = L; }).catch(() => {});
  const ledgeAt = (lon, lat) => !!ledgeSync?.at(lon, lat);

  const item = {
    id: 'breaks', label: 'Temperature breaks',
    get on() { return state.on; },
    get opacity() { return state.opacity; },
    setOn(v) { state.on = !!v; save(); ensureLayers(); apply(); },
    setOpacity(v) { state.opacity = Math.max(0, Math.min(1, v)); save(); apply(); },
  };

  return {
    item, refresh, describe,
    get features() { return state.fc.features; },
    get ledgeSegments() { return state.ledgeFc.features; },
    ledgeAt, sinceBuildH,
    get info() { return state.info; },
    onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    swatches: [{ label: '3°F', color: '#ffe100', line: true }, { label: '5°F+', color: '#ff2d00', line: true }, { label: '77° line', color: '#ffffff', line: true }, { label: 'On the ledge', color: LEDGE_COLOR, line: true },
      { label: 'Dashed = day-old data or soft break', color: '#b8b8b8', line: true }],
  };
}
