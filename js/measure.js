// Measure tool: tap points to build a route; legs and total in nautical miles with true bearings.
// initMeasure(map, { getMyPosition }) -> { start, stop, isActive, renderButton, distanceFromMe }
import { distanceNM, bearingDeg, formatLatLon } from './geo.js';

const SRC = 'measure';
const brg = (b) => `${String(Math.round(b) % 360).padStart(3, '0')}°T`;
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function initMeasure(map, { getMyPosition = () => null, container = document.body } = {}) {
  let active = false;
  let pts = []; // [{lon, lat, me?}]
  let box = null;
  const buttons = [];

  function ensureLayers() {
    if (!map.getSource(SRC)) map.addSource(SRC, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    if (!map.getLayer('measure-line-casing')) {
      map.addLayer({ id: 'measure-line-casing', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 7 } });
      map.addLayer({ id: 'measure-line', type: 'line', source: SRC, filter: ['==', ['geometry-type'], 'LineString'],
        layout: { 'line-cap': 'round', 'line-join': 'round' }, paint: { 'line-color': '#e65100', 'line-width': 3.5, 'line-dasharray': [2, 1.2] } });
      map.addLayer({ id: 'measure-pts', type: 'circle', source: SRC, filter: ['==', ['geometry-type'], 'Point'],
        paint: { 'circle-radius': 8, 'circle-color': ['case', ['get', 'me'], '#1e88e5', '#e65100'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 3 } });
      map.addLayer({ id: 'measure-labels', type: 'symbol', source: SRC, filter: ['has', 'label'],
        layout: { 'symbol-placement': 'line-center', 'text-field': ['get', 'label'], 'text-font': ['Noto Sans Regular'], 'text-size': 14, 'text-allow-overlap': true },
        paint: { 'text-color': '#000', 'text-halo-color': '#fff', 'text-halo-width': 2.5 } });
    }
  }

  function legs() {
    const out = [];
    for (let i = 1; i < pts.length; i++) out.push({ nm: distanceNM(pts[i - 1], pts[i]), bearing: bearingDeg(pts[i - 1], pts[i]) });
    return out;
  }

  function redraw() {
    ensureLayers();
    const L = legs();
    const features = pts.map((p, i) => ({ type: 'Feature', properties: { i, me: !!p.me }, geometry: { type: 'Point', coordinates: [p.lon, p.lat] } }));
    L.forEach((l, i) => features.push({
      type: 'Feature', properties: { label: `${l.nm.toFixed(1)} nm  ${brg(l.bearing)}` },
      geometry: { type: 'LineString', coordinates: [[pts[i].lon, pts[i].lat], [pts[i + 1].lon, pts[i + 1].lat]] },
    }));
    map.getSource(SRC).setData({ type: 'FeatureCollection', features });
    if (!box) return;
    const total = L.reduce((s, l) => s + l.nm, 0);
    const me = getMyPosition();
    box.querySelector('.m-total').textContent = pts.length < 2 ? 'Measure' : `${total.toFixed(2)} nm${L.length === 1 ? `  ·  ${brg(L[0].bearing)}` : ''}`;
    box.querySelector('.m-hint').textContent = pts.length === 0
      ? (me ? 'Tap the map to measure, or start from your position.' : 'Tap the map to drop the first point.')
      : pts.length === 1 ? 'Tap the next point.' : `${L.length} leg${L.length === 1 ? '' : 's'}. Keep tapping to add more.`;
    box.querySelector('.m-legs').innerHTML = L.length > 1
      ? L.map((l, i) => `<div>Leg ${i + 1}: ${l.nm.toFixed(2)} nm at ${brg(l.bearing)}</div>`).join('')
      : (pts.length ? `<div>${esc(formatLatLon(pts[pts.length - 1].lat, pts[pts.length - 1].lon))}</div>` : '');
    const fromMe = box.querySelector('.m-fromme');
    fromMe.hidden = !(me && pts.length === 0);
    box.querySelector('.m-undo').disabled = !pts.length;
    box.querySelector('.m-clear').disabled = !pts.length;
  }

  function onClick(e) {
    if (!active) return;
    // stop the app's own tap-to-read from also firing
    e.preventDefault?.();
    if (e.originalEvent) e.originalEvent._measureHandled = true;
    pts.push({ lon: e.lngLat.lng, lat: e.lngLat.lat });
    redraw();
  }

  function buildBox() {
    box = document.createElement('div');
    box.className = 'measure-box';
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'Measure distance');
    box.innerHTML = `
      <div class="m-total">Measure</div>
      <div class="m-hint"></div>
      <div class="m-legs"></div>
      <div class="m-actions">
        <button type="button" class="m-fromme">◎ From my position</button>
        <button type="button" class="m-undo">↶ Undo</button>
        <button type="button" class="m-clear">Clear</button>
        <button type="button" class="m-done primary">Done</button>
      </div>`;
    box.querySelector('.m-fromme').addEventListener('click', () => {
      const me = getMyPosition();
      if (me) { pts.unshift({ lon: me.lon, lat: me.lat, me: true }); redraw(); }
    });
    box.querySelector('.m-undo').addEventListener('click', () => { pts.pop(); redraw(); });
    box.querySelector('.m-clear').addEventListener('click', () => { pts = []; redraw(); });
    box.querySelector('.m-done').addEventListener('click', stop);
    container.appendChild(box);
  }

  function start() {
    if (active) return;
    active = true;
    pts = [];
    buildBox();
    map.getCanvas().style.cursor = 'crosshair';
    // run before other click handlers
    map.on('click', onClick);
    redraw();
    buttons.forEach((b) => b.setAttribute('aria-pressed', 'true'));
  }

  function stop() {
    if (!active) return;
    active = false;
    map.off('click', onClick);
    map.getCanvas().style.cursor = '';
    pts = [];
    if (map.getSource(SRC)) map.getSource(SRC).setData({ type: 'FeatureCollection', features: [] });
    box?.remove(); box = null;
    buttons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
  }

  function renderButton(el) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'tool-btn measure-btn';
    b.setAttribute('aria-pressed', String(active));
    b.textContent = '📏 Measure';
    b.addEventListener('click', () => (active ? stop() : start()));
    el.appendChild(b);
    buttons.push(b);
    return b;
  }

  function distanceFromMe(lon, lat) {
    const me = getMyPosition();
    if (!me) return null;
    return { nm: distanceNM(me, { lon, lat }), bearing: bearingDeg(me, { lon, lat }) };
  }

  if (map.isStyleLoaded()) ensureLayers(); else map.once('load', ensureLayers);

  return { start, stop, isActive: () => active, renderButton, distanceFromMe };
}
