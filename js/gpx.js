import { whenReady } from './map-ready.js';
import { IS_IOS } from './geo.js';
// My spots: places saved in the app (js/spots.js) and waypoints from GPX files (Garmin ActiveCaptain style), one list
// in IndexedDB for offline use.
// initGPX(map, { onChange }) -> { importFile, clear, getWaypoints, features, addSpot, updateSpot, removeSpot, item, renderImportButton, ready }
// addSpot / updateSpot resolve to { uid, kept }: kept is false when the device refused to store it.

const DB_NAME = 'hotspot-gpx';
const STORE = 'waypoints';
const KEY = 'current';
const SRC = 'gpx-waypoints';
const LAYER_ICON = 'gpx-icon';
const LAYER_LABEL = 'gpx-label';

// ---- IndexedDB (tiny key/value) ----
function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in self)) { reject(new Error('no IndexedDB')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function dbGet() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const r = db.transaction(STORE, 'readonly').objectStore(STORE).get(KEY);
    r.onsuccess = () => resolve(r.result || null);
    r.onerror = () => reject(r.error);
  });
}
async function dbPut(value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, 'readwrite');
    value === null ? tx.objectStore(STORE).delete(KEY) : tx.objectStore(STORE).put(value, KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// ---- GPX parsing ----
/** Map Garmin symbol names to our icon set. */
export function iconFor(sym = '') {
  const s = sym.toLowerCase();
  if (/fish|fishing|hot spot|hotspot/.test(s)) return 'gpx-fish';
  if (/wreck|ship|anchor/.test(s)) return 'gpx-wreck';
  if (/reef|rock|obstruction|danger|hazard|bottom|ledge/.test(s)) return 'gpx-reef';
  if (/flag|navaid|buoy|marker|pin/.test(s)) return 'gpx-flag';
  return 'gpx-default';
}

export function parseGPX(text, fileName = '') {
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  if (doc.getElementsByTagName('parsererror').length) throw new Error('This file is not valid GPX.');
  const txt = (el, tag) => {
    const n = el.getElementsByTagNameNS('*', tag)[0] || el.getElementsByTagName(tag)[0];
    return n ? n.textContent.trim() : '';
  };
  const pts = [...doc.getElementsByTagNameNS('*', 'wpt'), ...(doc.getElementsByTagNameNS('*', 'wpt').length ? [] : doc.getElementsByTagName('wpt'))];
  const features = [];
  pts.forEach((w, i) => {
    const lat = parseFloat(w.getAttribute('lat'));
    const lon = parseFloat(w.getAttribute('lon'));
    if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;
    const sym = txt(w, 'sym');
    const ele = parseFloat(txt(w, 'ele'));
    features.push({
      type: 'Feature',
      id: i + 1,
      geometry: { type: 'Point', coordinates: [lon, lat] },
      properties: {
        name: txt(w, 'name') || `Waypoint ${i + 1}`,
        sym,
        icon: iconFor(sym),
        desc: txt(w, 'desc') || txt(w, 'cmt'),
        time: txt(w, 'time'),
        // Garmin stores depth as negative elevation in some exports; keep as-is, labelled meters
        ele_m: Number.isFinite(ele) ? ele : null,
      },
    });
  });
  if (!features.length) throw new Error('No waypoints found in this GPX file.');
  return { type: 'FeatureCollection', features, meta: { file: fileName, imported: new Date().toISOString() } };
}

// ---- Icons ----
// Your own spots are purple pins; everything the app knows about is a round dot. Shape and color both differ, so they stand
// apart in every look and for color-blind eyes. Purple is the color farthest from the other dots (docs/ON-THE-WATER.md).
export const SPOT_COLOR = '#6a1b9a';
export const PIN_HEAD = 22; // screen pixels from the tip to the middle of the head
function drawIcon(kind) {
  const W = 56, H = 72; // drawn at 2x; the tip is the spot
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const pin = (r) => { // a round head with its point at the bottom
    g.beginPath(); g.arc(28, 28, r, Math.PI * 0.82, Math.PI * 0.18); g.lineTo(28, 42 + r); g.closePath();
  };
  pin(27); g.fillStyle = '#000'; g.fill();
  pin(25.5); g.fillStyle = '#fff'; g.fill();
  pin(21.5); g.fillStyle = SPOT_COLOR; g.fill();
  g.fillStyle = g.strokeStyle = '#fff'; g.lineWidth = 3.5;
  g.translate(28, 28); g.scale(0.85, 0.85); g.translate(-28, -28);
  if (kind === 'gpx-fish') {
    g.beginPath(); g.ellipse(25, 28, 12, 7, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(35, 28); g.lineTo(45, 20); g.lineTo(45, 36); g.closePath(); g.fill();
    g.fillStyle = SPOT_COLOR; g.beginPath(); g.arc(19, 26, 2, 0, Math.PI * 2); g.fill();
  } else if (kind === 'gpx-wreck') {
    g.beginPath(); g.moveTo(14, 30); g.lineTo(42, 30); g.moveTo(20, 30); g.lineTo(24, 38); g.lineTo(36, 38); g.lineTo(40, 30);
    g.moveTo(28, 30); g.lineTo(28, 16); g.moveTo(22, 21); g.lineTo(34, 21); g.stroke();
  } else if (kind === 'gpx-reef') {
    g.beginPath(); g.moveTo(13, 38); g.lineTo(21, 22); g.lineTo(28, 31); g.lineTo(34, 18); g.lineTo(43, 38); g.closePath(); g.fill();
  } else if (kind === 'gpx-flag') {
    g.beginPath(); g.moveTo(20, 42); g.lineTo(20, 14); g.stroke();
    g.beginPath(); g.moveTo(21, 15); g.lineTo(40, 21); g.lineTo(21, 28); g.closePath(); g.fill();
  } else {
    g.beginPath(); g.arc(28, 28, 8, 0, Math.PI * 2); g.fill();
  }
  return g.getImageData(0, 0, W, H);
}

export function initGPX(map, { onChange, onShow } = {}) {
  let data = { type: 'FeatureCollection', features: [] };
  let visible = true;
  let opacity = 1;
  let statusEl = null;

  function ensureLayers() {
    if (!map.getSource(SRC)) map.addSource(SRC, { type: 'geojson', data });
    for (const k of ['gpx-fish', 'gpx-wreck', 'gpx-reef', 'gpx-flag', 'gpx-default']) {
      if (!map.hasImage(k)) map.addImage(k, drawIcon(k), { pixelRatio: 2 });
    }
    if (!map.getLayer(LAYER_ICON)) {
      map.addLayer({
        id: LAYER_ICON, type: 'symbol', source: SRC,
        layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.75, 12, 1.05], 'icon-anchor': 'bottom', 'icon-allow-overlap': true },
      });
    }
    if (!map.getLayer(LAYER_LABEL)) {
      map.addLayer({
        id: LAYER_LABEL, type: 'symbol', source: SRC, minzoom: 7,
        layout: {
          'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 7, 12, 12, 15],
          'text-offset': [0, 0.3], 'text-anchor': 'top', 'text-max-width': 12, 'text-optional': true,
        },
        paint: { 'text-color': '#0b1f2a', 'text-halo-color': '#ffffff', 'text-halo-width': 2 },
      });
    }
    apply();
  }

  function apply() {
    if (!map.getLayer(LAYER_ICON)) return;
    const vis = visible ? 'visible' : 'none';
    map.setLayoutProperty(LAYER_ICON, 'visibility', vis);
    map.setLayoutProperty(LAYER_LABEL, 'visibility', vis);
    map.setPaintProperty(LAYER_ICON, 'icon-opacity', opacity);
    map.setPaintProperty(LAYER_LABEL, 'text-opacity', opacity);
  }

  const newUid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  function setData(fc) {
    data = fc || { type: 'FeatureCollection', features: [] };
    // every spot has a lasting id, so it can be edited or deleted (files loaded before Dec 24, 2026 had none)
    for (const f of data.features) f.properties.uid ||= newUid();
    map.getSource(SRC)?.setData(data);
    updateStatus();
    onChange?.(data);
  }

  let slotEl = null;
  function updateStatus() {
    const n = data.features.length;
    const rm = slotEl?.querySelector('.gpx-remove');
    if (rm) rm.hidden = !n;
    if (!n) slotEl?.querySelector('.gpx-confirm')?.setAttribute('hidden', '');
    if (!statusEl) return;
    const files = data.meta?.files || (data.meta?.file ? [data.meta.file] : []);
    statusEl.textContent = n
      ? `${n} spot${n === 1 ? '' : 's'} saved${files.length === 1 ? `, some from ${files[0]}` : files.length > 1 ? `, some from ${files.length} files` : ''}`
      : 'No spots yet. Tap the map to save one, or export a GPX file from ActiveCaptain or your Garmin and load it here.';
  }

  whenReady(map, ensureLayers);

  let stored = true; // what's on screen is what's in storage
  const load = () => dbGet().then((saved) => {
    if (!saved?.features?.length) { if (data.features.length) setData(null); return; }
    const old = saved.features.some((f) => !f.properties.uid);
    setData(saved);
    return old ? put() : undefined;
  }).catch(() => {});
  async function put() {
    try { await dbPut(data.features.length ? data : null); stored = true; } catch { stored = false; }
    return stored;
  }
  const ready = load();
  // One change at a time, always after the saved list has loaded, so nothing is written over it.
  let queue = ready;
  function change(fn) {
    const job = queue.then(fn);
    queue = job.catch(() => {});
    return job;
  }
  // The app can be open twice (installed and in a browser tab): pick up spots saved in the other one.
  document.addEventListener('visibilitychange', () => { if (!document.hidden && stored) change(load); });

  const pack = (features, meta = data.meta) => ({ type: 'FeatureCollection', features: features.map((f, i) => ({ ...f, id: i + 1 })), meta });
  function showLayer() { visible = true; apply(); if (!api.item.on) { api.item.on = true; onShow?.(); } }
  const addSpot = (at, props) => change(async () => {
    const uid = newUid();
    setData(pack([...data.features, { type: 'Feature', geometry: { type: 'Point', coordinates: [at.lon, at.lat] },
      properties: { sym: '', icon: 'gpx-default', desc: '', time: new Date().toISOString(), ele_m: null, own: true, ...props, uid } }]));
    showLayer();
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear them when space runs low
    return { uid, kept: await put() };
  });
  const updateSpot = (uid, at, props) => change(async () => {
    setData(pack(data.features.map((f) => (f.properties.uid !== uid ? f
      : { ...f, geometry: { type: 'Point', coordinates: [at.lon, at.lat] }, properties: { ...f.properties, ...props } }))));
    showLayer();
    return { uid, kept: await put() };
  });
  const removeSpot = (uid) => change(async () => { setData(pack(data.features.filter((f) => f.properties.uid !== uid))); return put(); });

  // A second file ADDS to the saved waypoints; the same name at the same spot (to about 1 m) is skipped.
  const wkey = (f) => `${String(f.properties?.name || '').trim().toLowerCase()}|${f.geometry.coordinates[0].toFixed(5)}|${f.geometry.coordinates[1].toFixed(5)}`;
  const importFile = (file) => change(async () => {
    const text = await file.text();
    const got = parseGPX(text, file.name);
    const seen = new Set(data.features.map(wkey));
    const add = got.features.filter((f) => { const k = wkey(f); if (seen.has(k)) return false; seen.add(k); return true; });
    const files = [...new Set([...(data.meta?.files || (data.meta?.file ? [data.meta.file] : [])), file.name])];
    const features = [...data.features, ...add];
    setData(pack(features, { file: files.length === 1 ? files[0] : '', files, imported: got.meta.imported }));
    const kept = await put();
    const fc = add.length ? { features: add } : got; // fit to what was added (or the file, if all were already saved)
    showLayer();
    // fit to the imported points
    const xs = fc.features.map((f) => f.geometry.coordinates[0]);
    const ys = fc.features.map((f) => f.geometry.coordinates[1]);
    if (xs.length === 1) map.easeTo({ center: [xs[0], ys[0]], zoom: Math.max(map.getZoom(), 11) });
    else map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 80, maxZoom: 12, duration: 600 });
    return { added: add.length, skipped: got.features.length - add.length, total: features.length, kept };
  });

  const clear = () => change(() => { setData(null); return put(); });

  function renderImportButton(el) {
    el.innerHTML = `
      <button type="button" class="tool-btn gpx-import">⇪ Import waypoints (GPX)</button>
      <input type="file"${IS_IOS ? '' : ' accept=".gpx,application/gpx+xml,application/xml,text/xml"'} hidden>
      <button type="button" class="tool-btn gpx-remove" hidden>🗑 Remove waypoints</button>
      <div class="gpx-confirm" role="group" aria-label="Remove all spots?" hidden>
        <p class="gpx-confirm-q"></p>
        <div class="gpx-confirm-btns">
          <button type="button" class="gpx-keep">Keep them</button>
          <button type="button" class="gpx-yes">Remove all</button>
        </div>
      </div>
      <div class="gpx-status"></div>`;
    slotEl = el;
    const btn = el.querySelector('.gpx-import');
    const input = el.querySelector('input[type=file]');
    statusEl = el.querySelector('.gpx-status');
    updateStatus();
    btn.addEventListener('click', () => input.click());
    // Remove waypoints: confirm right here in the menu (no browser pop-up)
    const confirmEl = el.querySelector('.gpx-confirm');
    el.querySelector('.gpx-remove').addEventListener('click', () => {
      const n = data.features.length, own = data.features.filter((f) => f.properties.own).length;
      confirmEl.querySelector('.gpx-confirm-q').textContent = `Remove all ${n} spot${n === 1 ? '' : 's'} from this device? Your GPX files are not touched.${own ? ` ${own === 1 ? '1 was' : `${own} were`} saved in the app: to keep a copy, save a GPX file from Me > My spots first.` : ''}`;
      confirmEl.hidden = false;
      confirmEl.querySelector('.gpx-keep').focus();
    });
    el.querySelector('.gpx-keep').addEventListener('click', () => { confirmEl.hidden = true; });
    el.querySelector('.gpx-yes').addEventListener('click', async () => {
      confirmEl.hidden = true;
      await clear();
      statusEl.textContent = 'Spots removed from this device.';
    });
    input.addEventListener('change', async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        const r = await importFile(f);
        statusEl.textContent = `Added ${r.added} waypoint${r.added === 1 ? '' : 's'} from ${f.name}${r.skipped ? ` (${r.skipped} already saved)` : ''}. ${r.kept ? `${r.total} saved in all.` : 'This device would not store them, so they will be gone when you close the app.'}`;
      } catch (e) {
        statusEl.textContent = e.message || 'Could not read that file.';
      }
      input.value = '';
    });
  }

  const api = {
    importFile,
    clear,
    getWaypoints: () => data.features.map((f) => ({ name: f.properties.name, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], sym: f.properties.sym, desc: f.properties.desc, uid: f.properties.uid })),
    features: () => data.features,
    addSpot,
    updateSpot,
    removeSpot,
    renderImportButton,
    ready,
    layerIds: [LAYER_ICON, LAYER_LABEL],
    item: {
      id: 'gpx', label: 'My spots', keywords: ['spots', 'waypoints', 'marks', 'gpx', 'garmin', 'activecaptain'],
      on: true, opacity: 1,
      hint: 'Your own saved spots, as purple pins',
      swatches: [{ label: 'Your spot', color: SPOT_COLOR }],
      note: 'Tap the map and choose Save spot, or add one by coordinates in Me > My spots. Load a GPX file from Me. Saved on this device for offline use.',
      onToggle: (on) => { visible = on; apply(); },
      onOpacity: (x) => { opacity = x; apply(); },
    },
  };
  return api;
}
