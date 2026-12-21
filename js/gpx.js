import { IS_IOS } from './geo.js';
// GPX waypoint import (Garmin ActiveCaptain style), saved in IndexedDB for offline use.
// initGPX(map, { onChange }) -> { importFile, clear, getWaypoints, item, renderImportButton, ready }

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
function drawIcon(kind) {
  const S = 56; // drawn at 2x
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  const ring = (fill) => {
    g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 4, 0, Math.PI * 2);
    g.fillStyle = fill; g.fill(); g.lineWidth = 4; g.strokeStyle = '#ffffff'; g.stroke();
    g.lineWidth = 1.5; g.strokeStyle = '#000'; g.beginPath(); g.arc(S / 2, S / 2, S / 2 - 1.5, 0, Math.PI * 2); g.stroke();
  };
  g.save();
  if (kind === 'gpx-fish') {
    ring('#0277bd');
    g.fillStyle = '#fff';
    g.beginPath(); g.ellipse(25, 28, 12, 7, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.moveTo(35, 28); g.lineTo(45, 20); g.lineTo(45, 36); g.closePath(); g.fill();
    g.fillStyle = '#0277bd'; g.beginPath(); g.arc(19, 26, 2, 0, Math.PI * 2); g.fill();
  } else if (kind === 'gpx-wreck') {
    ring('#b71c1c');
    g.strokeStyle = '#fff'; g.lineWidth = 4;
    g.beginPath(); g.moveTo(14, 30); g.lineTo(42, 30); g.moveTo(20, 30); g.lineTo(24, 38); g.lineTo(36, 38); g.lineTo(40, 30);
    g.moveTo(28, 30); g.lineTo(28, 16); g.moveTo(22, 21); g.lineTo(34, 21); g.stroke();
  } else if (kind === 'gpx-reef') {
    ring('#6d4c41');
    g.fillStyle = '#fff';
    g.beginPath(); g.moveTo(13, 38); g.lineTo(21, 22); g.lineTo(28, 31); g.lineTo(34, 18); g.lineTo(43, 38); g.closePath(); g.fill();
  } else if (kind === 'gpx-flag') {
    ring('#2e7d32');
    g.strokeStyle = '#fff'; g.lineWidth = 4; g.beginPath(); g.moveTo(20, 42); g.lineTo(20, 14); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(21, 15); g.lineTo(40, 21); g.lineTo(21, 28); g.closePath(); g.fill();
  } else {
    ring('#6a1b9a');
    g.fillStyle = '#fff'; g.beginPath(); g.arc(S / 2, S / 2, 7, 0, Math.PI * 2); g.fill();
  }
  g.restore();
  return g.getImageData(0, 0, S, S);
}

export function initGPX(map, { onChange } = {}) {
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
        layout: { 'icon-image': ['get', 'icon'], 'icon-size': ['interpolate', ['linear'], ['zoom'], 6, 0.75, 12, 1.05], 'icon-allow-overlap': true },
      });
    }
    if (!map.getLayer(LAYER_LABEL)) {
      map.addLayer({
        id: LAYER_LABEL, type: 'symbol', source: SRC, minzoom: 7,
        layout: {
          'text-field': ['get', 'name'], 'text-font': ['Noto Sans Regular'], 'text-size': ['interpolate', ['linear'], ['zoom'], 7, 12, 12, 15],
          'text-offset': [0, 1.3], 'text-anchor': 'top', 'text-max-width': 12, 'text-optional': true,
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

  function setData(fc) {
    data = fc || { type: 'FeatureCollection', features: [] };
    map.getSource(SRC)?.setData(data);
    updateStatus();
    onChange?.(data);
  }

  function updateStatus() {
    if (!statusEl) return;
    const n = data.features.length;
    statusEl.textContent = n
      ? `${n} waypoint${n === 1 ? '' : 's'}${data.meta?.file ? ` from ${data.meta.file}` : ''}`
      : 'No waypoints yet. Export a GPX file from ActiveCaptain or your Garmin, then import it here.';
  }

  if (map.isStyleLoaded()) ensureLayers(); else map.once('load', ensureLayers);

  const ready = dbGet().then((saved) => { if (saved?.features?.length) setData(saved); }).catch(() => {});

  async function importFile(file) {
    const text = await file.text();
    const fc = parseGPX(text, file.name);
    setData(fc);
    try { await dbPut(fc); } catch { /* storage blocked: keep in memory */ }
    visible = true; apply();
    api.item.on = true;
    // fit to the imported points
    const xs = fc.features.map((f) => f.geometry.coordinates[0]);
    const ys = fc.features.map((f) => f.geometry.coordinates[1]);
    if (xs.length === 1) map.easeTo({ center: [xs[0], ys[0]], zoom: Math.max(map.getZoom(), 11) });
    else map.fitBounds([[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]], { padding: 80, maxZoom: 12, duration: 600 });
    return fc.features.length;
  }

  async function clear() {
    setData(null);
    try { await dbPut(null); } catch { /* ignore */ }
  }

  function renderImportButton(el) {
    el.innerHTML = `
      <button type="button" class="tool-btn gpx-import">⇪ Import waypoints (GPX)</button>
      <input type="file"${IS_IOS ? '' : ' accept=".gpx,application/gpx+xml,application/xml,text/xml"'} hidden>
      <div class="gpx-status"></div>`;
    const btn = el.querySelector('.gpx-import');
    const input = el.querySelector('input[type=file]');
    statusEl = el.querySelector('.gpx-status');
    updateStatus();
    btn.addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      const f = input.files?.[0];
      if (!f) return;
      try {
        const n = await importFile(f);
        statusEl.textContent = `Imported ${n} waypoint${n === 1 ? '' : 's'} from ${f.name}.`;
      } catch (e) {
        statusEl.textContent = e.message || 'Could not read that file.';
      }
      input.value = '';
    });
  }

  const api = {
    importFile,
    clear,
    getWaypoints: () => data.features.map((f) => ({ name: f.properties.name, lon: f.geometry.coordinates[0], lat: f.geometry.coordinates[1], sym: f.properties.sym })),
    renderImportButton,
    ready,
    layerIds: [LAYER_ICON, LAYER_LABEL],
    item: {
      id: 'gpx', label: 'My waypoints (GPX)', keywords: ['waypoints', 'marks', 'gpx', 'garmin', 'activecaptain'],
      on: true, opacity: 1,
      note: 'Load them from Me (bottom of the left bar). Saved on this device for offline use.',
      onToggle: (on) => { visible = on; apply(); },
      onOpacity: (x) => { opacity = x; apply(); },
    },
  };
  return api;
}
