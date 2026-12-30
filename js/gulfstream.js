// Gulf Stream: today's position of the Gulf Stream (and the Loop Current in the Gulf),
// built in CI by tools/gulf_stream.py (data/sat/gulfstream_latest.json).
// Display only: it does not change hot spot scores.
// const gs = initGulfStream(map, { beforeLayerId: ['breaks-ledge-glow', 'tap-point'], base });
//   gs.item               panel row (toggle + opacity)
//   gs.refresh(manifest)  reload when the satellite job publishes new data
//   gs.describe(hit, at)  HTML for the tap sheet (hit = rendered feature from a gs-* layer)
//   gs.tapLayers          layer ids to query on tap
//   gs.setArrows(on)      hide or show the flow arrows (off while the Currents layer draws its own)
import { WEST_LINE, onWest, westItem, westSat } from './west.js';

const SRC = 'gulfstream';
const COLOR = '#4d7cff'; // blue, kept apart from the cyan trolling route and magenta ledge
const CASING = '#0a1a40';
const ICON = 'gs-arrow';
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const compass = (deg) => DIRS[Math.round(((deg % 360) + 360) % 360 / 22.5) % 16];
const fmtTime = (t, withHour) => new Date(t).toLocaleString(undefined, withHour
  ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric', timeZone: 'UTC' });

function arrowImage() {
  const size = 48;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  g.translate(size / 2, size / 2);
  g.beginPath(); // open chevron pointing up (north); MapLibre rotates it to the flow
  g.moveTo(-12, 8); g.lineTo(0, -10); g.lineTo(12, 8);
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.strokeStyle = CASING; g.lineWidth = 11; g.stroke();
  g.strokeStyle = COLOR; g.lineWidth = 5.5; g.stroke();
  return g.getImageData(0, 0, size, size);
}

export function initGulfStream(map, opts = {}) {
  const base = opts.base || 'data/sat/';
  const saved = (() => { try { return JSON.parse(localStorage.getItem('hotspot.gulfstream.v1')) || {}; } catch { return {}; } })();
  const state = { on: saved.on ?? false, opacity: saved.opacity ?? 1, fc: { type: 'FeatureCollection', features: [] }, info: null };
  let arrows = true;
  const save = () => { try { localStorage.setItem('hotspot.gulfstream.v1', JSON.stringify({ on: state.on, opacity: state.opacity })); } catch { /* full */ } };

  function ensureLayers() {
    if (map.getSource(SRC)) return;
    if (!map.hasImage(ICON)) map.addImage(ICON, arrowImage(), { pixelRatio: 2 });
    map.addSource(SRC, { type: 'geojson', data: state.fc });
    // under the trolling breaks when they are already drawn, so break lines stay on top
    const before = [].concat(opts.beforeLayerId || []).find((id) => map.getLayer(id));
    const kind = (k) => ['==', ['get', 'kind'], k];
    // a light tint for the band, so the stream reads at a glance without hiding the water temp colors
    map.addLayer({ id: 'gs-fill', type: 'fill', source: SRC, filter: kind('band'),
      paint: { 'fill-color': COLOR, 'fill-opacity': 0.12 } }, before);
    map.addLayer({ id: 'gs-edge-casing', type: 'line', source: SRC, filter: kind('edge'), layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': CASING, 'line-opacity': 0.7,
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['get', 'sharp'], 5, 3.5], 10, ['case', ['get', 'sharp'], 8, 5]] } }, before);
    // sharp edge (a real temperature wall) = bold solid line; soft edge (from currents only) = thinner dashes
    map.addLayer({ id: 'gs-edge', type: 'line', source: SRC, filter: kind('edge'), layout: { 'line-join': 'round', 'line-cap': 'round' },
      paint: { 'line-color': COLOR,
        'line-width': ['interpolate', ['linear'], ['zoom'], 5, ['case', ['get', 'sharp'], 2.8, 1.6], 10, ['case', ['get', 'sharp'], 4.5, 2.5]],
        'line-dasharray': ['case', ['get', 'sharp'], ['literal', [1, 0]], ['literal', [3, 2]]] } }, before);
    map.addLayer({ id: 'gs-arrow', type: 'symbol', source: SRC, filter: kind('arrow'), minzoom: 5.5,
      layout: { 'icon-image': ICON, 'icon-rotate': ['get', 'brg'], 'icon-rotation-alignment': 'map', 'icon-allow-overlap': false,
        'icon-size': ['interpolate', ['linear'], ['get', 'kt'], 1, 0.55, 2, 0.75, 3.5, 1],
        'text-field': ['step', ['zoom'], '', 8.5, ['concat', ['to-string', ['get', 'kt']], ' kt']],
        'text-font': ['Noto Sans Regular'], 'text-size': 12, 'text-offset': [0, 1.4], 'text-optional': true },
      paint: { 'text-color': '#ffffff', 'text-halo-color': CASING, 'text-halo-width': 2 } }, before);
    map.addLayer({ id: 'gs-label', type: 'symbol', source: SRC, filter: kind('edge'), minzoom: 5,
      layout: { 'symbol-placement': 'line', 'symbol-spacing': 450, 'text-field': ['upcase', ['get', 'name']],
        'text-font': ['Noto Sans Regular'], 'text-size': 13, 'text-letter-spacing': 0.12, 'text-offset': [0, -1.1], 'text-max-angle': 35 },
      paint: { 'text-color': '#ffffff', 'text-halo-color': CASING, 'text-halo-width': 2.4 } }, before);
    apply();
  }
  const LAYERS = [['gs-fill', 'fill-opacity', 0.12], ['gs-edge-casing', 'line-opacity', 0.7], ['gs-edge', 'line-opacity', 1],
    ['gs-arrow', 'icon-opacity', 1], ['gs-arrow', 'text-opacity', 1], ['gs-label', 'text-opacity', 1]];
  function apply() {
    for (const [id, prop, f] of LAYERS) {
      if (!map.getLayer(id)) continue;
      map.setLayoutProperty(id, 'visibility', state.on && (arrows || id !== 'gs-arrow') ? 'visible' : 'none');
      map.setPaintProperty(id, prop, state.opacity * f);
    }
  }

  // west of Florida (js/west.js), once somebody looks there
  let stamp = null;
  async function widen(manifest) {
    stamp = manifest?.generated || stamp;
    const own = state.fc, it = await westItem(stamp, 'gulfstream'), w = it && await westSat(it.file);
    if (!w || own !== state.fc) return;
    state.fc = { ...own, features: [...own.features, ...w.features] }; state.west = it;
    map.getSource(SRC).setData(state.fc);
  }
  onWest(() => { if (stamp) widen(); });

  async function refresh(manifest, force = false) {
    const it = manifest?.products?.gulfstream?.items?.[0];
    if (!it?.file) return;
    if (!force && state.info && it.time === state.info.time && it.sst_time === state.info.sst_time && state.fc.features.length) return;
    try {
      const res = await fetch(base + it.file, { cache: 'no-cache' });
      if (!res.ok) throw new Error(res.status);
      state.fc = await res.json();
      state.info = it;
      ensureLayers();
      map.getSource(SRC).setData(state.fc);
      widen(manifest);
    } catch (e) { console.warn('gulf stream unavailable', e); }
  }

  // nearest flow arrow to a spot (for "how fast, which way" on tap)
  function flowAt(lon, lat) {
    let best = null, bd = Infinity;
    const k = Math.cos(lat * Math.PI / 180);
    for (const f of state.fc.features) {
      if (f.properties.kind !== 'arrow') continue;
      const [x, y] = f.geometry.coordinates;
      const d = ((x - lon) * k) ** 2 + (y - lat) ** 2;
      if (d < bd) { bd = d; best = f.properties; }
    }
    return best && bd < 0.5 * 0.5 ? best : null;
  }

  function describe(hit, at) {
    const p = hit.properties || {}, info = at.lon < WEST_LINE && state.west ? { ...state.info, time: state.west.time, sst_time: state.west.sst_time } : state.info;
    const name = p.name || 'Gulf Stream';
    const flow = arrows ? flowAt(at.lon, at.lat) : null; // the Currents row on the card has it, for the day picked
    let h;
    if (p.kind === 'edge') {
      h = `<h3>🌊 Edge of the ${esc(name)}</h3>`;
      h += p.sharp
        ? `<p>A <strong>sharp edge</strong>: the water warms about <strong>${esc(p.dT)}°F within ~5 nm</strong> as you cross into the stream. Bait and blue-water fish often work right along a wall like this.</p>`
        : '<p>A <strong>soft edge</strong> (dashed): there is no sharp temperature step here today, so the edge is placed from ' + (state.info?.model ? "NOAA's ocean model" : 'satellite current readings') + ' and is good to about 10 nm.</p>';
    } else {
      h = `<h3>🌊 In the ${esc(name)}</h3>`;
    }
    if (flow) h += `<p>Current here about <strong>${esc(flow.kt)} kt toward ${compass(flow.brg)}</strong> (${String(flow.brg).padStart(3, '0')}°T). Expect to drift that way and plan your troll with or against it.</p>`;
    const src = [];
    if (info?.sst_time) src.push(`water temp ${esc(fmtTime(info.sst_time, true))}`);
    if (info?.time) src.push(`${info.model ? 'ocean model currents' : 'currents'} ${esc(fmtTime(info.time, false))}`);
    h += `<p class="small muted">From NOAA satellite ${src.join(' and ')}${state.info?.model ? ' (the satellite currents had a gap)' : ''}.</p><help-note class="small muted">The stream shifts a few miles a day. Display only: it does not change hot spot scores.</help-note>`;
    const ageD = state.info?.time ? (Date.now() - Date.parse(state.info.time)) / 864e5 : 0;
    // NOAA's blended currents normally run 2-3 days behind, so only call it out of date past 4 days
    if (ageD > 4) h += `<p class="small"><strong>Older than usual:</strong> the newest NOAA current map is ${Math.round(ageD)} days old (it normally runs 2-3 days behind). The stream may have moved several miles since.</p>`;
    return h;
  }

  const item = {
    id: 'gulfstream', label: 'Gulf Stream',
    get on() { return state.on; },
    get opacity() { return state.opacity; },
    setOn(v) { state.on = !!v; save(); ensureLayers(); apply(); },
    setOpacity(v) { state.opacity = Math.max(0, Math.min(1, v)); save(); apply(); },
  };

  return {
    item, refresh, describe, flowAt,
    setArrows(on) { if (arrows !== on) { arrows = on; apply(); } },
    tapLayers: ['gs-edge', 'gs-fill'],
    get info() { return state.info; },
    swatches: [{ label: 'Sharp edge', color: COLOR, line: true }, { label: 'Soft edge (dashed)', color: '#9db5ff', line: true }, { label: 'Inside the stream', color: 'rgba(77,124,255,0.35)' }],
  };
}
