// Catch log ("Fish on!"): one tap logs a fish at your GPS spot or at a mark you tapped.
// Saves species, time, position and the conditions at that moment (depth, water temp,
// chlorophyll, moon, tide, wind, nearest structure, the hot spot score for that fish) so the
// logs can later be checked against the hot spot map. Stored on the device (IndexedDB), works
// offline, exports CSV, GPX and a JSON file for the shared catch log (tools/merge_catches.py).
//
// const log = initCatchLog(map, { getMyPosition, getContext, getSpecies, getSuggested, onChange });
//   getMyPosition() -> { lon, lat, acc, t } | null   (latest GPS fix)
//   getContext(lon, lat, speciesId) -> Promise<{ conditions, structure, hotspot }>
//   getSpecies() -> [{ id, name }]                    (every fish the app knows)
//   getSuggested(lon, lat) -> [id]                    (fish picked on the map, then in season here)
// Call it after the map's 'load' event (it adds its layer right away).
// log.open(where?)  where = { lon, lat, source: 'gps'|'mark'|'map', markName }
// log.openList(), log.describe(props) (tap card HTML), log.tapLayer, log.records
//
// Record format: docs/CATCH-LOG.md (schema "hotspot-catch/1"). Keep it stable: the shared log merges files by id.
import { formatLatLon } from './geo.js';
import { moonPhase } from './moon.js';

export const SCHEMA = 'hotspot-catch/1';
const DB_NAME = 'hotspot-catches';
const STORE = 'catches';
const SRC = 'catches';
const LAYER = 'catches-dot';
const ANGLER_KEY = 'hotspot.catch.angler';
const DEVICE_KEY = 'hotspot.catch.device';
const GPS_FRESH_MS = 2 * 60 * 1000;
const UNDO_MS = 8000;

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad2 = (n) => String(n).padStart(2, '0');
const uuid = () => (crypto.randomUUID ? crypto.randomUUID() : 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10));

// ---- storage (IndexedDB; deleted catches stay as small "deleted" markers so the shared log drops them too) ----
function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in self)) { reject(new Error('no IndexedDB')); return; }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
let dbp = null;
const db = () => (dbp ||= openDB());
async function dbAll() {
  const d = await db();
  return new Promise((resolve, reject) => {
    const r = d.transaction(STORE, 'readonly').objectStore(STORE).getAll();
    r.onsuccess = () => resolve(r.result || []);
    r.onerror = () => reject(r.error);
  });
}
async function dbPut(rec) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(STORE, 'readwrite');
    tx.objectStore(STORE).put(rec);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

function deviceId() {
  let id = localStorage.getItem(DEVICE_KEY);
  if (!id) { id = uuid().slice(0, 8); localStorage.setItem(DEVICE_KEY, id); }
  return id;
}
const angler = () => localStorage.getItem(ANGLER_KEY) || '';

// ---- export formats (pure, tested in dev/catchlog-check.mjs) ----
export const CSV_COLUMNS = [
  'id', 'angler', 'time_local', 'time_utc', 'species_id', 'species_name', 'count', 'kept', 'length_in',
  'lat', 'lon', 'lat_dm', 'lon_dm', 'position_source', 'mark_name', 'gps_accuracy_m',
  'depth_ft', 'depth_source', 'sst_f', 'sst_source', 'sst_age_h', 'chl_mg_m3',
  'moon_phase', 'moon_lit_pct', 'tide_stage', 'tide', 'wind',
  'structure_name', 'structure_type', 'structure_dist_nm',
  'hotspot_score', 'hotspot_region', 'hotspot_month', 'hotspot_fish_on_map', 'notes', 'device', 'updated_utc',
];

export function flatten(r) {
  const c = r.conditions || {}, s = r.structure || {}, h = r.hotspot || {};
  return {
    id: r.id, angler: r.angler, time_local: r.time_local, time_utc: r.time_utc, species_id: r.species_id, species_name: r.species_name,
    count: r.count, kept: r.kept === true ? 'kept' : r.kept === false ? 'released' : '', length_in: r.length_in,
    lat: r.lat, lon: r.lon, lat_dm: r.lat_dm, lon_dm: r.lon_dm, position_source: r.position_source, mark_name: r.mark_name, gps_accuracy_m: r.gps_accuracy_m,
    depth_ft: c.depth_ft, depth_source: c.depth_source, sst_f: c.sst_f, sst_source: c.sst_source, sst_age_h: c.sst_age_h, chl_mg_m3: c.chl_mg_m3,
    moon_phase: c.moon_phase, moon_lit_pct: c.moon_lit_pct, tide_stage: c.tide_stage, tide: c.tide, wind: c.wind,
    structure_name: s.name, structure_type: s.type, structure_dist_nm: s.dist_nm,
    hotspot_score: h.score, hotspot_region: h.region, hotspot_month: h.month, hotspot_fish_on_map: (h.fish_on_map || []).join(' '),
    notes: r.notes, device: r.device, updated_utc: r.updated_utc,
  };
}

const csvCell = (v) => {
  if (v === null || v === undefined) return '';
  const s = String(v);
  return /[",\r\n]/.test(s) || /^[=+\-@]/.test(s) && Number.isNaN(Number(s)) ? `"${s.replace(/"/g, '""')}"` : s;
};
export function toCSV(records) {
  const rows = records.filter((r) => !r.deleted).map(flatten);
  return [CSV_COLUMNS.join(','), ...rows.map((r) => CSV_COLUMNS.map((k) => csvCell(r[k])).join(','))].join('\r\n') + '\r\n';
}

const xml = (v) => esc(v);
export function catchLine(r) {
  const c = r.conditions || {};
  return [
    c.depth_ft != null ? `${c.depth_ft} ft` : '',
    c.sst_f != null ? `${c.sst_f} °F` : '',
    r.hotspot?.score != null ? `hot spot ${r.hotspot.score}/100` : '',
    c.tide_stage ? `${c.tide_stage} tide` : '',
    c.moon_phase || '',
    r.structure?.name ? `${r.structure.name} (${r.structure.dist_nm} nm)` : '',
  ].filter(Boolean).join(' · ');
}
export function toGPX(records, now = new Date()) {
  const pts = records.filter((r) => !r.deleted).map((r) => {
    const name = `${r.species_name}${r.count > 1 ? ` x${r.count}` : ''} ${r.time_local.slice(5, 16)}`;
    const desc = [catchLine(r), r.kept === true ? 'kept' : r.kept === false ? 'released' : '', r.length_in ? `${r.length_in} in` : '', r.notes, r.angler ? `by ${r.angler}` : ''].filter(Boolean).join('. ');
    return `  <wpt lat="${Number(r.lat).toFixed(6)}" lon="${Number(r.lon).toFixed(6)}"><time>${xml(r.time_utc)}</time><name>${xml(name)}</name><desc>${xml(desc)}</desc><sym>Fishing Hot Spot Facility</sym><type>catch</type></wpt>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>
<gpx version="1.1" creator="Hotspot Fishing Map" xmlns="http://www.topografix.com/GPX/1/1">
 <metadata><name>Hotspot catch log ${now.toISOString().slice(0, 10)}</name><desc>Fishing aid only. Not for navigation. Catches logged in Hotspot Fishing Map.</desc><time>${now.toISOString()}</time></metadata>
${pts}
</gpx>
`;
}
export function toJSON(records, meta = {}) {
  return JSON.stringify({ schema: SCHEMA, exported_utc: new Date().toISOString(), ...meta, catches: records }, null, 1);
}

// ---- the record ----
function localStamp(d) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
export function newRecord({ lon, lat, source, markName, acc, speciesId, speciesName }, now = new Date()) {
  const dm = formatLatLon(lat, lon).split(/\s{2,}/);
  const mp = moonPhase(now);
  return {
    schema: SCHEMA, id: uuid(), angler: angler() || null, device: deviceId(),
    time_utc: now.toISOString(), time_local: localStamp(now), tz_offset_min: -now.getTimezoneOffset(),
    lat: Math.round(lat * 1e6) / 1e6, lon: Math.round(lon * 1e6) / 1e6, lat_dm: dm[0] || '', lon_dm: dm[1] || '',
    position_source: source || 'map', mark_name: markName || null, gps_accuracy_m: Number.isFinite(acc) ? Math.round(acc) : null,
    species_id: speciesId, species_name: speciesName, count: 1, kept: null, length_in: null, notes: '',
    conditions: { moon_phase: mp.name, moon_lit_pct: Math.round(mp.lit * 100) },
    structure: null, hotspot: null, updated_utc: now.toISOString(),
  };
}

// ---------------------------------------------------------------------------
export function initCatchLog(map, opts = {}) {
  const getMyPosition = opts.getMyPosition || (() => null);
  const getContext = opts.getContext || (async () => ({}));
  const getSpecies = opts.getSpecies || (() => []);
  const getSuggested = opts.getSuggested || (() => []);
  let all = [];           // every record, deleted markers too
  let where = null;       // spot for the next catch
  let current = null;     // record being edited
  let undoTimer = null;

  const sheet = document.createElement('section');
  sheet.id = 'catch-sheet';
  sheet.className = 'sheet catch-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Catch log');
  document.body.appendChild(sheet);

  const live = () => all.filter((r) => !r.deleted).sort((a, b) => b.time_utc.localeCompare(a.time_utc));
  const speciesName = (id) => getSpecies().find((s) => s.id === id)?.name || id;

  // ---- map dots ----
  function draw() {
    const data = { type: 'FeatureCollection', features: live().map((r) => ({
      type: 'Feature', geometry: { type: 'Point', coordinates: [r.lon, r.lat] },
      properties: { id: r.id, name: r.species_name, t: r.time_local },
    })) };
    if (!map.getSource(SRC)) {
      map.addSource(SRC, { type: 'geojson', data });
      map.addLayer({ id: LAYER, type: 'circle', source: SRC, paint: {
        'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 4, 10, 7, 14, 10],
        'circle-color': '#ffd400', 'circle-stroke-color': '#111', 'circle-stroke-width': 2,
      } }, map.getLayer('tap-point') ? 'tap-point' : undefined);
    } else map.getSource(SRC).setData(data);
  }

  async function save(rec) {
    rec.updated_utc = new Date().toISOString();
    const i = all.findIndex((r) => r.id === rec.id);
    if (i >= 0) all[i] = rec; else all.push(rec);
    draw();
    try { await dbPut(rec); } catch (e) { console.warn('catch log: could not save', e); }
    opts.onChange?.(live().length);
  }
  async function remove(rec) {
    await save({ schema: SCHEMA, id: rec.id, deleted: true, device: rec.device, angler: rec.angler, time_utc: rec.time_utc });
  }
  async function restore(rec) { await save(rec); }

  // ---- where ----
  function gpsWhere() {
    const p = getMyPosition();
    if (p && (!p.t || Date.now() - p.t < GPS_FRESH_MS)) return { lon: p.lon, lat: p.lat, acc: p.acc, source: 'gps' };
    return null;
  }
  function askGPS() {
    return new Promise((resolve) => {
      if (!('geolocation' in navigator)) { resolve(null); return; }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lon: pos.coords.longitude, lat: pos.coords.latitude, acc: pos.coords.accuracy, source: 'gps' }),
        () => resolve(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    });
  }
  function mapCenterWhere() { const c = map.getCenter(); return { lon: c.lng, lat: c.lat, source: 'map', markName: null }; }
  const whereText = (w) => (w.source === 'gps' ? `At your GPS spot${Number.isFinite(w.acc) && w.acc >= 1 ? ` (±${Math.round(w.acc * 3.28084)} ft)` : ''}`
    : w.markName ? `At ${w.markName}` : w.source === 'map' && w.center ? 'At the middle of the map' : 'At the spot you tapped');

  // ---- views ----
  const head = (title) => `<button class="close-btn" data-catch="close" aria-label="Close">✕</button><h2>${title}</h2>`;
  function show(html) {
    sheet.innerHTML = html;
    sheet.hidden = false;
    document.getElementById('info-sheet')?.setAttribute('hidden', '');
    sheet.scrollTop = 0;
  }
  function close() { sheet.hidden = true; current = null; }

  function pickView() {
    const ids = [];
    const add = (id) => { if (id && !ids.includes(id) && ids.length < 9) ids.push(id); };
    for (const r of live()) add(r.species_id);          // the fish you've been catching
    ids.splice(4);
    for (const id of getSuggested(where.lon, where.lat)) add(id); // picked on the map, then in season here
    const btns = ids.map((id) => `<button class="cl-fish" data-catch="log" data-id="${esc(id)}">${esc(speciesName(id))}</button>`).join('');
    const options = getSpecies().map((s) => `<option value="${esc(s.name)}"></option>`).join('');
    show(`${head('Fish on!')}
      <p class="cl-where"><strong>${esc(whereText(where))}</strong><br><span class="small muted">${esc(formatLatLon(where.lat, where.lon))}</span></p>
      ${where.source !== 'gps' ? '<button class="cl-small" data-catch="usegps">Use my GPS spot instead</button>' : ''}
      <help-note class="small muted">Tap the fish to log it. Time, spot and conditions fill in by themselves.</help-note>
      <div class="cl-grid">${btns}</div>
      <div class="cl-other">
        <input id="cl-other-in" list="cl-species" placeholder="Other fish: type a name" autocomplete="off" aria-label="Other fish">
        <datalist id="cl-species">${options}</datalist>
        <button class="cl-go" data-catch="logother">Log it</button>
      </div>
      <button class="wide-btn cl-list-btn" data-catch="list">My catches (${live().length})</button>`);
  }

  function detailView(rec, justLogged) {
    current = rec;
    const k = rec.kept;
    show(`${head(justLogged ? `✓ Logged: ${esc(rec.species_name)}` : esc(rec.species_name))}
      <p class="cl-where">${esc(new Date(rec.time_utc).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }))} ${justLogged ? '' : `<span class="small muted">${esc(new Date(rec.time_utc).toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' }))}</span>`} · ${esc(rec.mark_name || (rec.position_source === 'gps' ? 'GPS spot' : 'map spot'))}<br>
        <span class="small muted">${esc(rec.lat_dm)}  ${esc(rec.lon_dm)}</span></p>
      <p class="cl-cond" id="cl-cond">${esc(catchLine(rec)) || '<span class="muted">Reading conditions…</span>'}</p>
      <div class="cl-row">
        <button class="cl-opt" data-catch="kept" aria-pressed="${k === true}">Kept</button>
        <button class="cl-opt" data-catch="released" aria-pressed="${k === false}">Released</button>
      </div>
      <div class="cl-row cl-count">
        <span>How many</span>
        <button class="cl-step" data-catch="minus" aria-label="One less">−</button>
        <strong id="cl-n">${rec.count}</strong>
        <button class="cl-step" data-catch="plus" aria-label="One more">+</button>
      </div>
      <label class="cl-field">Length (inches, optional)<input id="cl-len" type="number" inputmode="decimal" min="0" max="200" step="0.5" value="${rec.length_in ?? ''}"></label>
      <label class="cl-field">Notes (bait, lure, depth fished, anything)<textarea id="cl-notes" rows="2">${esc(rec.notes)}</textarea></label>
      <button class="wide-btn cl-done" data-catch="done">Done</button>
      <div class="cl-row">
        <button class="cl-small" data-catch="${justLogged ? 'undo' : 'delete'}">${justLogged ? 'Undo (not a catch)' : 'Delete this catch'}</button>
        <button class="cl-small" data-catch="list">My catches (${live().length})</button>
      </div>
      <p class="small muted">Kept a fish? Check size, bag and season in the FWC Fish Rules app or with FWC/NOAA first.</p>`);
  }

  function listView() {
    const rows = live();
    const n = rows.length;
    const items = rows.slice(0, 200).map((r) => `<li><button class="cl-item" data-catch="open" data-id="${esc(r.id)}">
        <strong>${esc(r.species_name)}${r.count > 1 ? ` ×${r.count}` : ''}</strong> <span class="small muted">${esc(r.time_local)}</span><br>
        <span class="small">${esc(catchLine(r) || r.lat_dm + '  ' + r.lon_dm)}</span></button></li>`).join('');
    const canShare = (() => { try { return !!navigator.canShare && navigator.canShare({ files: [new File(['x'], 'a.json', { type: 'application/json' })] }); } catch { return false; } })();
    show(`${head(`My catches (${n})`)}
      <button class="wide-btn" data-catch="new">Log a catch</button>
      ${opts.tripButton?.() || ''}
      ${n ? `<div class="cl-export">
        <label class="cl-field">Your name on shared catches<input id="cl-angler" value="${esc(angler())}" placeholder="e.g. Samuel" autocomplete="name"></label>
        <button class="wide-btn" data-catch="share">${canShare ? 'Send to our catch log' : 'Save file for our catch log'}</button>
        <div class="cl-row"><button class="cl-small" data-catch="csv">Save spreadsheet (CSV)</button><button class="cl-small" data-catch="gpx">Save waypoints (GPX)</button></div>
        ${navigator.onLine === false ? '<p class="small" role="note">You\'re offline. Catches are saved on this device. Sending them to the shared folder needs signal, so send them when you\'re back in range.</p>' : ''}
        <help-note class="small muted">Catches stay on this device until you send or save them. Send it to the shared Google Drive folder (pick Drive in the share list). It holds every catch with its spot and conditions, so we can check the hot spots against real fish.</help-note>
      </div>` : '<p class="muted">No catches yet. Tap “Log a catch” when a fish hits.</p>'}
      <ul class="cl-list">${items}</ul>`);
  }

  // ---- logging ----
  async function logFish(id, name) {
    if (!where) return;
    const rec = newRecord({ ...where, speciesId: id, speciesName: name || speciesName(id) });
    await save(rec);
    detailView(rec, true);
    clearTimeout(undoTimer);
    undoTimer = setTimeout(() => { undoTimer = null; }, UNDO_MS);
    // conditions fill in a moment later (worker, tide file); the catch is already saved
    try {
      const ctx = await getContext(rec.lon, rec.lat, rec.species_id);
      const latest = all.find((r) => r.id === rec.id);
      if (!latest || latest.deleted) return;
      latest.conditions = { ...latest.conditions, ...(ctx.conditions || {}) };
      latest.structure = ctx.structure || null;
      latest.hotspot = ctx.hotspot || null;
      await save(latest);
      const el = sheet.querySelector('#cl-cond');
      if (el && current?.id === latest.id) el.textContent = catchLine(latest) || 'No conditions for this spot.';
    } catch (e) { console.warn('catch log: conditions failed', e); }
  }

  function commitFields() {
    if (!current) return;
    const len = sheet.querySelector('#cl-len'), notes = sheet.querySelector('#cl-notes');
    let changed = false;
    if (len) { const v = len.value === '' ? null : Math.round(parseFloat(len.value) * 10) / 10; const nv = Number.isFinite(v) ? v : null; if (nv !== current.length_in) { current.length_in = nv; changed = true; } }
    if (notes && notes.value !== current.notes) { current.notes = notes.value.slice(0, 2000); changed = true; }
    if (changed) save(current);
  }

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }
  // catches logged on this device before the name was typed get the name now
  const named = (rows) => { const me = deviceId(), n = angler() || null; return rows.map((r) => (!r.angler && n && r.device === me ? { ...r, angler: n } : r)); };
  const stamp = () => { const d = new Date(); return `${d.getFullYear()}${pad2(d.getMonth() + 1)}${pad2(d.getDate())}-${pad2(d.getHours())}${pad2(d.getMinutes())}`; };
  const who = () => (angler() || 'angler').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'angler';

  async function shareLog() {
    const name = `catches-${who()}-${stamp()}.json`;
    const text = toJSON(named(all), { angler: angler() || null, device: deviceId() }); // deleted markers included so the shared log drops them too
    const file = new File([text], name, { type: 'application/json' });
    try {
      if (navigator.canShare?.({ files: [file] })) { await navigator.share({ files: [file], title: 'Hotspot catch log', text: 'Catch log from Hotspot Fishing Map.' }); return; }
    } catch (e) { if (e?.name === 'AbortError') return; }
    download(name, text, 'application/json');
  }

  sheet.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-catch]');
    if (!b) return;
    const act = b.dataset.catch;
    commitFields();
    if (act === 'close' || act === 'done') close();
    else if (act === 'log') logFish(b.dataset.id);
    else if (act === 'logother') {
      const v = sheet.querySelector('#cl-other-in').value.trim();
      if (!v) { sheet.querySelector('#cl-other-in').focus(); return; }
      const sp = getSpecies().find((s) => s.name.toLowerCase() === v.toLowerCase());
      logFish(sp ? sp.id : 'other:' + v.toLowerCase().replace(/[^a-z0-9]+/g, '_'), sp ? sp.name : v);
    } else if (act === 'usegps') {
      const g = gpsWhere() || await askGPS();
      if (g) { where = g; pickView(); } else b.textContent = 'No GPS fix. Check location is allowed.';
    } else if (act === 'kept' || act === 'released') {
      const v = act === 'kept';
      current.kept = current.kept === v ? null : v;
      sheet.querySelectorAll('.cl-opt').forEach((x) => x.setAttribute('aria-pressed', String(current.kept === (x.dataset.catch === 'kept'))));
      save(current);
    } else if (act === 'plus' || act === 'minus') {
      current.count = Math.max(1, Math.min(99, current.count + (act === 'plus' ? 1 : -1)));
      sheet.querySelector('#cl-n').textContent = current.count;
      save(current);
    } else if (act === 'undo' || act === 'delete') {
      const rec = current;
      await remove(rec);
      current = null;
      if (act === 'undo') pickView(); else listView();
      toast(`${rec.species_name} removed.`, 'Bring back', () => restore(rec));
    } else if (act === 'list') listView();
    else if (act === 'new') open();
    else if (act === 'open') { const r = all.find((x) => x.id === b.dataset.id); if (r) detailView(r, false); }
    else if (act === 'share') shareLog();
    else if (act === 'csv') download(`catches-${who()}-${stamp()}.csv`, toCSV(named(all)), 'text/csv');
    else if (act === 'gpx') download(`catches-${who()}-${stamp()}.gpx`, toGPX(named(live())), 'application/gpx+xml');
  });
  sheet.addEventListener('change', (e) => {
    if (e.target.id === 'cl-angler') { localStorage.setItem(ANGLER_KEY, e.target.value.trim().slice(0, 40)); return; }
    commitFields();
  });
  sheet.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.id === 'cl-other-in') sheet.querySelector('[data-catch="logother"]').click(); });

  function toast(text, action, fn) {
    document.querySelector('.cl-toast')?.remove();
    const t = document.createElement('div');
    t.className = 'cl-toast';
    t.innerHTML = `<span>${esc(text)}</span>${action ? `<button>${esc(action)}</button>` : ''}`;
    t.querySelector('button')?.addEventListener('click', () => { fn(); t.remove(); });
    document.body.appendChild(t);
    setTimeout(() => t.remove(), UNDO_MS);
  }

  /** Open the logger. With no spot: your GPS spot (asks for a fix if GPS is off), else the middle of the map. */
  async function open(w) {
    if (w) { where = w; pickView(); return; }
    where = gpsWhere();
    if (where) { pickView(); return; }
    show(`${head('Fish on!')}<p class="cl-where">Finding your GPS spot…</p>
      <button class="wide-btn" data-catch="center">Use the middle of the map</button>`);
    sheet.querySelector('[data-catch="center"]').addEventListener('click', () => { where = { ...mapCenterWhere(), center: true }; pickView(); }, { once: true });
    const g = await askGPS();
    if (sheet.hidden || where) return; // closed, or picked the map center meanwhile
    if (g) { where = g; pickView(); } else {
      sheet.querySelector('.cl-where').textContent = 'No GPS fix. Allow location for this site, or log it at the middle of the map (move the map to the spot first).';
    }
  }

  function describe(p) {
    const r = all.find((x) => x.id === p.id);
    if (!r || r.deleted) return '';
    return `<h3>${esc(r.species_name)}${r.count > 1 ? ` ×${r.count}` : ''}</h3><p class="small">${esc(r.time_local)}${r.kept === true ? ', kept' : r.kept === false ? ', released' : ''}${r.length_in ? `, ${esc(r.length_in)} in` : ''}${r.angler ? `, ${esc(r.angler)}` : ''}</p>`
      + `<p class="small">${esc(catchLine(r))}</p>${r.notes ? `<p class="small">${esc(r.notes)}</p>` : ''}`
      + `<button class="cl-small" data-catch-open="${esc(r.id)}">Edit this catch</button>`;
  }
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-catch-open]');
    if (!b) return;
    const r = all.find((x) => x.id === b.dataset.catchOpen);
    if (r) detailView(r, false);
  });

  const ready = dbAll().then((rows) => { all = rows; draw(); opts.onChange?.(live().length); })
    .catch((e) => { console.warn('catch log storage unavailable', e); draw(); });

  return {
    sheet, open, openList: listView, close, describe, ready, tapLayer: LAYER,
    get records() { return live(); },
    get isOpen() { return !sheet.hidden; },
  };
}
