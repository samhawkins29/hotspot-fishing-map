// Offline: Plan > Download this area, the background "offline pack", and the Offline badge.
//
// initOffline({ map, getManifest, beforeOpen }) -> { open(), close(), toggle(), warm(), isOpen() }
//   getManifest() -> data/sat/manifest.json (from the satellite layer) or null
//   sharpFiles(bbox) -> files of the sharp chart for a box, [{ url, bytes }], or null when the NOAA picture chart is in use
//   beforeOpen()  -> closes the other panels and sheets (app.js)
//
// 1. Offline pack (no button): after the app opens with signal it quietly saves what the app needs with
//    no signal but only loads on demand: hard bottom, fish havens, ramp barriers, every guide, every inshore
//    hot spot tile and the newest satellite files. It goes through the service worker (sw.js networkFirst),
//    which keeps the saved copies. Big files that rarely change are only fetched once; the newest satellite
//    files again only when the data job has made new ones. Old satellite days are dropped to save space.
// 2. Download this area: pick a box (the map on screen by default, or draw one), pick the detail, see the
//    size, save it. Chart tiles go in their own cache (area-<id>), which sw.js reads first; all 7 days of
//    water temp and water color are saved too. Saved areas are listed with date and size, and can be deleted.
// 3. Offline badge (top right) when the tablet has no connection; tap it for what works offline.
//
// See docs/OFFLINE.md.
import { placeName } from './ramps.js';
import { isInstalled } from './install.js';
import { isSharp } from './chart-tiles.js';
import { WEST_LINE, onWest, westManifest, westOn } from './west.js';

const AREAS_KEY = 'hotspot.areas.v1';
const WARM_KEY = 'hotspot.offlinePack.v1';
// Detail = the closest map zoom that stays sharp. The chart is 256 px tiles on MapLibre's 512 px grid, so
// map zoom 12 shows tile zoom 13: tiles are saved to detail + 1.
const AREA_ZMIN = 6;
const DETAIL = { normal: 12, high: 13 };
const tileZ = (d) => DETAIL[d] + 1;
const MAX_TILES = 8000;
// Average NOAA chart tile off NE Florida: 13 KB measured (Dec 2026: 435 tiles, 5.4 MB). The sharp ones for phones and
// tablets (js/chart-tiles.js) came out about 2.4 times that on the tiles measured both ways.
const tileKB = () => (isSharp() ? 31 : 13);
const PARALLEL = 4;
// Files the app only loads when a layer or tool is used. The core files are saved by sw.js on install.
const PACK_STATIC = ['data/state-rules.json', 'data/gulf-waters.json', 'data/road-stops.json', 'data/drive-net.json', 'data/drive-net.bin', 'data/hardbottom.json', 'data/reef_zones.json', 'data/old-grounds.json', 'data/gulf-places.json', 'data/gulf-launches.json', 'data/gulf-piers.json', 'data/no-anchor.json', 'data/ramp-barriers.json', 'data/guides/index.json', 'data/inshore/index.json', 'data/bathy/index.json', 'data/charted-dangers.json', 'data/relief/index.json'];
// West of Florida (js/west.js): saved once somebody looked there, or when a downloaded area reaches it
const PACK_WEST = ['depth.json', 'depth.bin', 'contours.json', 'land.json', 'charted-dangers.json', 'bathy/index.json', 'relief/index.json', 'water/index.json', 'inshore/index.json'].map((f) => `data/west/${f}`);
const PACK_WEST_FIXED = ['wind_latest.json', 'tides_latest.json', 'bottom_latest.json', 'forecast_latest.json', 'outlook_latest.json', 'manifest.json'];
// Satellite files with fixed names that are not in the manifest
const PACK_SAT_FIXED = ['redtide_latest.json', 'wind_latest.json', 'tides_latest.json', 'bottom_latest.json'];
const SAT_BASE = 'data/sat/';

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const abs = (u) => new URL(u, document.baseURI).href;
const mb = (bytes) => (bytes >= 1e6 ? `${(bytes / 1e6).toFixed(bytes >= 1e7 ? 0 : 1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} KB`);
const online = () => navigator.onLine !== false;
const hasCaches = () => typeof caches !== 'undefined';

// ---------------------------------------------------------------------------
// Tile math (Web Mercator, same tiles and bbox text as MapLibre asks the NOAA chart server for)
// ---------------------------------------------------------------------------
const R = 6378137, ORIGIN_X = -Math.PI * R, EXTENT = 2 * Math.PI * R, ORIGIN_Y = Math.PI * R - EXTENT;
/** Same text as MapLibre's {bbox-epsg-3857} for tile x, y, z (so the saved tile is the one the map asks for). */
export function tileBBox(x, y, z) {
  const n = 2 ** z, a = EXTENT / n, l = n - y - 1;
  return `${ORIGIN_X + x * a},${ORIGIN_Y + l * a},${ORIGIN_X + (x + 1) * a},${ORIGIN_Y + (l + 1) * a}`;
}
/** The see-through empty picture NOAA's chart server sends when it is overloaded (sw.js has the same test). */
async function isEmpty(blob) {
  if (blob.size > 1500) return false;
  try {
    const g = new OffscreenCanvas(8, 8).getContext('2d');
    g.drawImage(await createImageBitmap(blob), 0, 0, 8, 8);
    return g.getImageData(0, 0, 8, 8).data.every((v) => v === 0);
  } catch { return false; }
}
const lonToX = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const latToY = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
/** Tiles covering bbox [west, south, east, north] from zmin to zmax. */
export function tilesFor(bbox, zmin, zmax) {
  const out = [];
  const [w, s, e, n] = bbox;
  for (let z = zmin; z <= zmax; z++) {
    const max = 2 ** z - 1;
    const x0 = Math.max(0, lonToX(w, z)), x1 = Math.min(max, lonToX(e, z));
    const y0 = Math.max(0, latToY(n, z)), y1 = Math.min(max, latToY(s, z));
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) out.push({ x, y, z });
  }
  return out;
}
export function countTiles(bbox, zmin, zmax) {
  let c = 0;
  const [w, s, e, n] = bbox;
  for (let z = zmin; z <= zmax; z++) c += (lonToX(e, z) - lonToX(w, z) + 1) * (latToY(s, z) - latToY(n, z) + 1);
  return c;
}
export function tileURL(template, t) {
  return template.replace('{bbox-epsg-3857}', tileBBox(t.x, t.y, t.z)).replace('{z}', t.z).replace('{x}', t.x).replace('{y}', t.y);
}

/** Closest-in shaded relief pictures that touch bbox [west, south, east, north] (a level 14 picture is a tile of zoom 12). */
export function reliefFiles(files, [w, s, e, n]) {
  return files.filter((f) => {
    const [level, x, y] = f.split('_').map(Number);
    return level === 14 && x >= lonToX(w, 12) && x <= lonToX(e, 12) && y >= latToY(n, 12) && y <= latToY(s, 12);
  });
}

/** Every satellite file the manifest lists (all days, all products). */
export function satFiles(manifest, { latestOnly = false } = {}) {
  const out = new Set();
  for (const [id, p] of Object.entries(manifest?.products || {})) {
    let items = p.items || [];
    // hot spots use the last 4 blends; currents and sea height are forecasts, so every day is wanted
    if (latestOnly && id !== 'currents' && id !== 'height') items = id === 'sst_blend' ? items.slice(-4) : items.slice(-1);
    // the cloud-fill outline isn't drawn any more: the gaps come from the age grid (js/gapmap.js)
    for (const it of items) for (const [k, v] of Object.entries(it)) if (k !== 'outline' && typeof v === 'string' && /\.(bin|json|png)$/.test(v)) out.add(v);
  }
  return [...out];
}
/** Bytes a satellite file takes (from the grid size; json files guessed small). */
function satBytes(manifest, f) {
  const g = manifest?.grids || {};
  const grid = /^(chl|sarg|chledge)/.test(f) ? g.chl : g.sst;
  if (/^(currents|height)_/.test(f)) return 95e3;
  if (!grid || !f.endsWith('.bin')) return 30e3;
  const cells = grid.width * grid.height;
  return /_age\.bin$|^sarg|^front|^chledge/.test(f) ? cells : cells * 2;
}

async function poolRun(items, worker, { parallel = PARALLEL, stop = () => false } = {}) {
  let i = 0;
  const run = async () => { while (i < items.length && !stop()) { const it = items[i++]; await worker(it); } };
  await Promise.all(Array.from({ length: Math.min(parallel, items.length) }, run));
}

function loadAreas() { try { return JSON.parse(localStorage.getItem(AREAS_KEY)) || []; } catch { return []; } }
function saveAreas(a) { try { localStorage.setItem(AREAS_KEY, JSON.stringify(a)); } catch { /* storage blocked */ } }
function loadWarm() { try { return JSON.parse(localStorage.getItem(WARM_KEY)) || {}; } catch { return {}; } }
function saveWarm(w) { try { localStorage.setItem(WARM_KEY, JSON.stringify(w)); } catch { /* storage blocked */ } }

function nmBetween(lat1, lon1, lat2, lon2) {
  const toR = Math.PI / 180, dLat = (lat2 - lat1) * toR, dLon = (lon2 - lon1) * toR;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * toR) * Math.cos(lat2 * toR) * Math.sin(dLon / 2) ** 2;
  return 3440.065 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}
const boxSize = ([w, s, e, n]) => {
  const mid = (s + n) / 2;
  return `${Math.round(nmBetween(mid, w, mid, e))} × ${Math.round(nmBetween(s, w, n, w))} nm`;
};
const fmtDate = (t) => new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });

// What needs internet, said once in the sheet and the Offline badge.
export const ONLINE_ONLY = [
  'Rain radar, lightning and new storm warnings: keep a VHF weather radio on',
  'Satellite photo and Today base maps: only places you looked at with signal are kept',
  'New water temp, water color, weed and Gulf Stream pictures (the last saved ones keep working)',
  'Sending the float plan or catch log: your email or text app sends it when you get signal',
  'Source links to FWC, NOAA and other websites',
];

export function initOffline({ map, getManifest = () => null, isOpening = () => false, beforeOpen = () => {}, sharpFiles = () => null, sharpRefresh = () => {} } = {}) {
  // ---------- keep saved data from being cleared ----------
  navigator.storage?.persist?.().catch(() => {});

  // ---------- offline pack ----------
  const fetchOK = async (u) => { try { const r = await fetch(u); if (r.ok) await r.arrayBuffer(); return r.ok; } catch { return false; } };
  // Newest satellite files: again only when the data job has made new ones. They change every few hours and the rest
  // of the pack hardly ever does, so they go first: someone may open the app at the dock and lose signal a minute later.
  const westArea = () => loadAreas().some((a) => a.bbox[0] < WEST_LINE);
  const wantWest = () => westOn() || westArea();
  /** Files of the west to save: the newest pictures, or every day's. [] when nobody goes there. */
  async function westSatFiles(manifest, opt) {
    if (!wantWest()) return [];
    const m = westOn() ? await westManifest(manifest.generated) : await fetch(`${SAT_BASE}w/manifest.json`).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    return m ? [...satFiles(m, opt), ...PACK_WEST_FIXED].map((f) => `w/${f}`) : [];
  }
  onWest(() => setTimeout(() => warm(), 4000));
  let satSaving = Promise.resolve({ tried: 0, ok: 0 });
  function saveSat(force) {
    satSaving = satSaving.then(async () => {
      const manifest = getManifest();
      const west = wantWest(), was = loadWarm();
      if (!manifest || (!force && was.generated === manifest.generated && (was.west || !west))) return { tried: 0, ok: 0 };
      const files = [...satFiles(manifest, { latestOnly: true }), ...PACK_SAT_FIXED, ...await westSatFiles(manifest, { latestOnly: true })];
      let ok = 0;
      await poolRun(files, async (f) => { if (await fetchOK(SAT_BASE + f)) ok++; }, { parallel: 3 });
      saveWarm({ ...loadWarm(), ...(ok === files.length && { generated: manifest.generated, west }), at: Date.now() });
      return { tried: files.length, ok };
    });
    return satSaving;
  }
  // The rest of the pack is about 20 MB the first time. It gives way to the person: nothing new is started while the app
  // is still opening, or while the map is moving or was touched in the last moment. Never held up for over a minute.
  let touched = 0;
  for (const ev of ['pointerdown', 'wheel', 'keydown']) window.addEventListener(ev, () => { touched = Date.now(); }, { passive: true, capture: true });
  const HOLD_MS = 60000, CALM_MS = 1500;
  const calm = async () => {
    const until = Date.now() + HOLD_MS;
    while (Date.now() < until && (isOpening() || map.isMoving() || Date.now() - touched < CALM_MS)) await new Promise((r) => { setTimeout(r, 300); });
  };
  let warming = null, warmAgain = false;
  async function warm({ force = false } = {}) {
    // e.g. the satellite list arrived mid-way: save those files now (the pack waits for them), and run once more after
    if (warming) { saveSat(force); warmAgain = true; return warming; }
    if (!hasCaches() || !online() || !navigator.serviceWorker?.controller) return null;
    warming = (async () => {
      const sat = await saveSat(force);
      if (!force) await calm();
      // one list of what is saved, instead of asking for 900 files one by one
      const saved = new Set((await (await caches.open('data-v1')).keys()).map((q) => q.url.split('?')[0]));
      const missing = (u) => !saved.has(abs(u));
      // index files tell us which guides and inshore tiles exist
      const list = [...PACK_STATIC];
      const west = wantWest();
      if (west) list.push(...PACK_WEST);
      let depths = [], westDepths = [];
      const idx = async (u, f) => { try { const r = await fetch(u); if (r.ok) list.push(...f(await r.json())); } catch { /* next time */ } };
      await idx('data/guides/index.json', (j) => (j.guides || []).map((g) => `data/guides/${g.file || g.id + '.json'}`));
      await idx('data/inshore/index.json', (j) => (j.tiles || []).map((t) => `data/inshore/${t.f}`));
      await idx('data/bathy/index.json', (j) => (depths = [...(j.tiles || []), ...(j.safe || [])].map((t) => `data/bathy/${t.f}`)));
      await idx('data/relief/index.json', (j) => [...(j.files || []).filter((f) => !f.startsWith('14_')), j.survey.file].map((f) => `data/relief/${f}`));
      if (west) {
        await idx('data/west/bathy/index.json', (j) => (westDepths = [...(j.tiles || []), ...(j.safe || [])].map((t) => `data/west/bathy/${t.f}`)));
        await idx('data/west/relief/index.json', (j) => [...(j.files || []).filter((f) => !f.startsWith('14_')), j.survey.file].map((f) => `data/west/relief/${f}`));
        await idx('data/west/inshore/index.json', (j) => j.tiles.map((t) => `data/west/inshore/${t.f}`));
        await idx('data/west/water/index.json', (j) => [j.coarse.f, ...j.tiles.map((t) => t.f)].filter(Boolean).map((f) => `data/west/water/${f}`));
      }
      const todo = [];
      for (const u of new Set(list)) if (force || missing(u)) todo.push(u);
      let ok = 0;
      await poolRun(todo, async (u) => { await satSaving; if (!force) await calm(); if (await fetchOK(u)) ok++; }, { parallel: 3 });
      await satSaving;
      if (depths.length && ok === todo.length) await pruneDepths(depths, 'data/bathy/');
      if (westDepths.length && ok === todo.length) await pruneDepths(westDepths, 'data/west/bathy/');
      // the sharp chart's list of files: on a first visit it was read before sw.js was there to save it
      if (missing('data/chart/index.json')) await fetchOK('data/chart/index.json');
      await updateAreas();
      await pruneSat(getManifest());
      return { tried: sat.tried + todo.length, ok: sat.ok + ok };
    })().finally(() => {
      warming = null;
      render();
      if (warmAgain) { warmAgain = false; setTimeout(() => warm(), 0); }
    });
    return warming;
  }
  const placeOf = (url) => url.replace(/[0-9a-f]{8}\.\w+$/, '');
  const waitFor = (bytes = 0) => FETCH_WAIT_MS + bytes / 12; // a big sharp chart file (up to 1.6 MB) needs longer: 12 KB a second, 4 at a time on 0.4 Mbit/s
  // Saved sharp chart areas follow NOAA's updates: fetch the files that changed, then drop the ones they replace.
  async function updateAreas() {
    for (const a of loadAreas().filter((x) => x.sharp)) {
      if (job) return; // a download is running: it saves what is new itself
      const files = sharpFiles(a.bbox);
      if (!files) return;
      try {
        const c = await caches.open(`area-${a.id}`), want = new Set(files.map((f) => f.url));
        const have = new Set((await c.keys()).map((r) => r.url));
        let ok = true;
        try {
          await poolRun(files.filter((f) => !have.has(f.url)), async ({ url, bytes }) => {
            const r = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout?.(waitFor(bytes)) }).catch(() => null);
            if (r?.ok) await c.put(url, r); else ok = false;
          }, { parallel: 2, stop: () => !ok });
        } finally {
          // what the list says: a place counts as saved with the older piece too, that one still shows
          const now = (await c.keys()).map((r) => r.url), places = new Set(now.map(placeOf)), saved = new Set(now);
          if (!loadAreas().some((x) => x.id === a.id)) await caches.delete(`area-${a.id}`); // deleted meanwhile
          else saveAreas(loadAreas().map((x) => (x.id === a.id ? { ...x, tiles: files.length, missing: files.filter((f) => !places.has(placeOf(f.url))).length, bytes: files.reduce((s, f) => s + (saved.has(f.url) ? f.bytes : 0), 0) || x.bytes } : x)));
        }
        if (ok) for (const url of have) if (!want.has(url)) await c.delete(url);
      } catch { /* storage full or no signal: the older chart stays */ }
    }
  }
  // depth tiles get a new name when NOAA's chart changes: once all the new ones are saved, drop the old
  async function pruneDepths(files, dir) {
    try {
      const c = await caches.open('data-v1'), keep = new Set([...files, `${dir}index.json`].map(abs));
      for (const q of await c.keys()) { const u = q.url.split('?')[0]; if (u.startsWith(abs(dir)) && !keep.has(u)) await c.delete(q); }
    } catch { /* tried again next time */ }
  }
  // drop satellite days the data job no longer lists (older than about a week)
  async function pruneSat(manifest) {
    if (!manifest || !hasCaches()) return;
    const base = abs(SAT_BASE), west = await westSatFiles(manifest, {});
    const keep = new Set([...satFiles(manifest), ...PACK_SAT_FIXED, 'manifest.json', ...west]);
    try {
      const c = await caches.open('sat-v1');
      for (const req of await c.keys()) {
        const name = decodeURIComponent(req.url.split('?')[0].slice(base.length));
        if (!keep.has(name) && (west.length || !name.startsWith('w/'))) await c.delete(req);
      }
    } catch { /* nothing saved yet */ }
  }
  const warmSoon = () => setTimeout(() => warm(), 4000);
  if (navigator.serviceWorker) {
    if (navigator.serviceWorker.controller) warmSoon();
    // first visit: the service worker takes over a moment after the page loads
    else navigator.serviceWorker.addEventListener('controllerchange', warmSoon, { once: true });
  }
  window.addEventListener('online', warmSoon);

  // ---------- Offline badge ----------
  const pill = document.createElement('button');
  pill.type = 'button';
  pill.id = 'offline-pill';
  pill.className = 'offline-pill';
  pill.hidden = online();
  pill.innerHTML = '<span aria-hidden="true">⦸</span> Offline · saved maps';
  pill.setAttribute('aria-label', 'Offline. Using maps and data saved on this device. Tap for what works offline.');
  pill.addEventListener('click', () => toggle());
  (document.getElementById('top-right') || document.body).prepend(pill);
  const syncPill = () => { pill.hidden = online(); if (isOpen()) render(); };
  window.addEventListener('online', syncPill);
  window.addEventListener('offline', syncPill);

  // ---------- Download this area sheet ----------
  const sheet = document.createElement('section');
  sheet.id = 'offline-sheet';
  sheet.className = 'sheet views-sheet offline-sheet';
  sheet.hidden = true;
  sheet.setAttribute('aria-label', 'Download this area');
  document.body.appendChild(sheet);

  const hint = document.createElement('div');
  hint.className = 'offline-draw-hint';
  hint.hidden = true;
  hint.innerHTML = '<span>Drag on the map to draw the box you want saved.</span><button type="button" data-off-cancel>Cancel</button>';
  document.body.appendChild(hint);

  let box = null;          // [w, s, e, n]
  let boxFromScreen = true;
  let detail = 'normal';
  let job = null;          // { id, done, total, bytes, failed, stop }
  let storage = null;

  // The part of the map you can see: right of this sheet when it sits beside the rail, so the box is what's in view.
  function screenBox() {
    const c = map.getCanvas().getBoundingClientRect();
    let left = 0;
    if (!sheet.hidden) {
      const r = sheet.getBoundingClientRect();
      if (r.right < c.left + c.width * 0.7 && r.bottom > c.top + c.height * 0.5) left = r.right - c.left + 12;
    }
    const pad = 12;
    const nw = map.unproject([left + pad, pad]), se = map.unproject([c.width - pad, c.height - pad]);
    return [nw.lng, se.lat, se.lng, nw.lat].map((v) => Math.round(v * 1000) / 1000);
  }
  function ensureLayers() {
    if (map.getSource('offline-box')) return;
    map.addSource('offline-box', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    map.addLayer({ id: 'offline-box-fill', type: 'fill', source: 'offline-box', paint: { 'fill-color': '#0a62c9', 'fill-opacity': 0.08 } });
    map.addLayer({ id: 'offline-box-line', type: 'line', source: 'offline-box', paint: { 'line-color': '#0a62c9', 'line-width': 3, 'line-dasharray': [2, 1.5] } });
  }
  function drawBox(b) {
    ensureLayers();
    const data = b ? { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [[[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]]] } }
      : { type: 'FeatureCollection', features: [] };
    map.getSource('offline-box').setData(data);
  }
  function moved() { if (isOpen() && boxFromScreen && !job) { box = screenBox(); drawBox(box); render(); } }

  function estimate() {
    if (!box) return null;
    const m = getManifest(), sharp = sharpFiles(box);
    const tiles = sharp ? sharp.length : countTiles(box, AREA_ZMIN, tileZ(detail));
    const chartBytes = sharp ? sharp.reduce((s, f) => s + f.bytes, 0) : tiles * tileKB() * 1e3;
    const sat = m ? satFiles(m).reduce((s, f) => s + satBytes(m, f), 0) * (box[0] < WEST_LINE ? 2 : 1) : 0; // the western pictures are as big as Florida's
    return { tiles, sharp, chartBytes, satBytes: sat, bytes: chartBytes + sat, satDays: m?.products?.sst_blend?.items?.length || 0, tooBig: !sharp && tiles > MAX_TILES };
  }

  async function refreshStorage() {
    try {
      const est = await navigator.storage?.estimate?.();
      const persisted = await navigator.storage?.persisted?.();
      storage = est ? { usage: est.usage, quota: est.quota, persisted } : null;
    } catch { storage = null; }
    if (isOpen()) render();
  }

  function statusHTML() {
    const w = loadWarm();
    const areas = loadAreas();
    const lines = [];
    lines.push(`<li>✓ The app, reefs and wrecks, depth, hot spots, guides, rigs, trip prep and ramps</li>`);
    lines.push(w.at
      ? `<li>✓ Hard bottom, fish havens, inshore spots and the newest satellite pictures (saved ${esc(fmtDate(w.at))})</li>`
      : `<li>… Hard bottom, fish havens, inshore spots and satellite pictures save by themselves the next time the app is open with signal</li>`);
    lines.push(areas.length
      ? `<li>✓ ${areas.length} chart area${areas.length > 1 ? 's' : ''} downloaded (below)</li>`
      : `<li>Charts: only places you've looked at. Download an area below to be sure.</li>`);
    const notInstalled = !isInstalled();
    if (notInstalled) lines.push('<li>Tip: <button type="button" class="off-link" data-off-install>install the app</button> so this device keeps these saved maps.</li>');
    return `<ul class="off-status">${lines.join('')}</ul>${storage ? `<p class="small muted">Using ${esc(mb(storage.usage || 0))} on this device${storage.persisted ? ', kept safe from clean-up' : ''}.</p>` : ''}`;
  }

  const sameArea = (b, z) => loadAreas().find((a) => !!a.sharp === !!sharpFiles(b) && a.zmax >= z && a.bbox[0] <= b[0] + 1e-3 && a.bbox[1] <= b[1] + 1e-3 && a.bbox[2] >= b[2] - 1e-3 && a.bbox[3] >= b[3] - 1e-3);
  function areasHTML() {
    const areas = loadAreas();
    if (!areas.length) return '';
    return `<h4>Downloaded areas</h4><div class="off-areas">${areas.map((a) => `
      <div class="off-area">
        <button type="button" class="off-area-go" data-off-go="${esc(a.id)}"><b>${esc(a.name)}</b>
          <small>${esc(boxSize(a.bbox))} · ${a.sharp ? 'sharp chart' : `to zoom ${a.zmax}`} · ${esc(mb(a.bytes))} · ${esc(fmtDate(a.at))}${a.missing ? ` · not complete, ${a.missing} pieces missing` : ''}</small></button>
        <button type="button" class="off-area-del" data-off-del="${esc(a.id)}" aria-label="Delete ${esc(a.name)}">Delete</button>
      </div>`).join('')}</div>`;
  }

  function render() {
    if (!isOpen()) return;
    const est = estimate();
    const off = !online(), already = box && sameArea(box, DETAIL[detail]);
    let action;
    if (job) {
      const pct = job.total ? Math.round(job.done / job.total * 100) : 0;
      action = `<div class="off-progress" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><div style="width:${pct}%"></div></div>
        <p class="small off-prog-text">${esc(progressText())}</p>
        <button type="button" class="off-btn" data-off-stop>Stop</button>`;
    } else if (off) {
      action = '<p class="warn">You\'re offline. Downloading needs signal: do it at the dock or at home.</p>';
    } else if (!box) {
      action = '';
    } else if (est.tooBig) {
      action = `<p class="warn">That box is too big at this detail (${est.tiles.toLocaleString()} chart pieces). Zoom in, draw a smaller box, or pick Normal detail.</p>`;
    } else {
      action = `<p class="off-est">Chart: about <b>${esc(mb(est.chartBytes))}</b> (${est.tiles.toLocaleString()} ${est.sharp ? 'files, every zoom' : `pieces, sharp to zoom ${DETAIL[detail]}`}). Water temp and water color for ${est.satDays} days: up to ${esc(mb(est.satBytes))} (less if already saved).</p>
        <button type="button" class="off-btn off-btn-go" data-off-go-dl>Download</button>`;
    }
    sheet.innerHTML = `<button type="button" class="close-btn" data-off-close aria-label="Close">✕</button>
      <h3>Download this area</h3>
      <help-note class="small muted">Save the chart and satellite pictures for where you'll fish, so the map works with no signal.</help-note>
      ${statusHTML()}
      <h4>Area</h4>
      <p class="off-box">${box ? `${boxFromScreen ? 'The map on screen' : 'Your box'}: ${esc(boxSize(box))}, ${esc(placeName({ lat: (box[1] + box[3]) / 2, lon: (box[0] + box[2]) / 2 }))}` : 'No area picked'}</p>
      <div class="off-row">
        <button type="button" class="off-btn" data-off-draw ${job ? 'disabled' : ''}>✎ Draw a box</button>
        <button type="button" class="off-btn" data-off-screen ${job || boxFromScreen ? 'disabled' : ''}>▢ Use the map on screen</button>
      </div>
      <div class="off-row" role="group" aria-label="Detail"${est?.sharp ? ' hidden' : ''}>
        <button type="button" class="off-seg" data-off-detail="normal" aria-pressed="${detail === 'normal'}" ${job ? 'disabled' : ''}>Normal detail</button>
        <button type="button" class="off-seg" data-off-detail="high" aria-pressed="${detail === 'high'}" ${job ? 'disabled' : ''}>Close-in detail (bigger)</button>
      </div>
      ${lastResult && !job ? `<p class="${/^Saved: /.test(lastResult) ? 'off-done' : 'warn'}" role="status">${esc(lastResult)}</p>` : ''}
      ${!job && already ? `<p class="small muted">${already.missing ? `This box is only partly downloaded (${esc(already.name)}): ${already.missing} pieces are missing. Download again to get them.` : `This box is already downloaded (${esc(already.name)}). Download again to refresh it.`}</p>` : ''}
      ${action}
      ${areasHTML()}
      <details class="off-more"><summary>What needs internet</summary>
        <p class="small">Everything else works offline. These need signal, and the app says so when you use them:</p>
        <ul class="small">${ONLINE_ONLY.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
        <help-note class="small muted">With weak signal the app uses saved copies after a few seconds instead of waiting.</help-note>
        <p class="small muted">Fishing aid only. Not for navigation.</p>
      </details>`;
  }

  sheet.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.matches('[data-off-close]')) { close(); return; }
    if (b.matches('[data-off-install]')) { document.getElementById('me-install')?.click(); return; }
    if (b.matches('[data-off-draw]')) { startDraw(); return; }
    if (b.matches('[data-off-screen]')) { boxFromScreen = true; box = screenBox(); drawBox(box); render(); return; }
    if (b.dataset.offDetail) { detail = b.dataset.offDetail; render(); return; }
    if (b.matches('[data-off-go-dl]')) { download(); return; }
    if (b.matches('[data-off-stop]')) { if (job) { job.stop = true; job.ctrl.abort(); renderProgress(); } return; }
    if (b.dataset.offDel) { await deleteArea(b.dataset.offDel); return; }
    if (b.dataset.offGo) {
      const a = loadAreas().find((x) => x.id === b.dataset.offGo);
      if (a) { boxFromScreen = false; box = a.bbox; drawBox(box); map.fitBounds([[a.bbox[0], a.bbox[1]], [a.bbox[2], a.bbox[3]]], { padding: 40, duration: 800 }); render(); }
    }
  });

  // ---------- draw a box ----------
  let drawing = null;
  function startDraw() {
    drawing = { start: null };
    sheet.hidden = true;
    hint.hidden = false;
    map.getCanvas().style.cursor = 'crosshair';
  }
  function endDraw(keep) {
    if (!drawing) return;
    drawing = null;
    hint.hidden = true;
    map.getCanvas().style.cursor = '';
    if (!keep) { box = boxFromScreen ? screenBox() : box; drawBox(box); }
    sheet.hidden = false;
    render();
  }
  hint.querySelector('[data-off-cancel]').addEventListener('click', () => endDraw(false));
  // While drawing, the map itself must not see the finger (no panning, no tap card): listen in the capture
  // phase on the map's outer element and stop every pointer, mouse, touch and click event there.
  const canvas = map.getCanvasContainer();
  const outer = map.getContainer();
  let swallowUntil = 0;
  const lngLatOf = (ev) => {
    const r = canvas.getBoundingClientRect();
    const pt = ev.touches?.[0] || ev.changedTouches?.[0] || ev;
    return map.unproject([pt.clientX - r.left, pt.clientY - r.top]);
  };
  function onDown(ev) {
    drawing.start = lngLatOf(ev);
    drawing.box = null;
  }
  function onMove(ev) {
    if (!drawing.start) return;
    const p = lngLatOf(ev), st = drawing.start;
    drawing.box = [Math.min(st.lng, p.lng), Math.min(st.lat, p.lat), Math.max(st.lng, p.lng), Math.max(st.lat, p.lat)];
    drawBox(drawing.box);
  }
  function onUp() {
    if (!drawing.start) return;
    const b = drawing.box;
    swallowUntil = Date.now() + 500; // the click that follows the finger lifting
    // a tap or a sliver is not a box
    if (b && b[2] - b[0] > 0.01 && b[3] - b[1] > 0.01) {
      box = b.map((v) => Math.round(v * 1000) / 1000);
      boxFromScreen = false;
      drawBox(box);
      endDraw(true);
    } else {
      drawing.start = null;
    }
  }
  const DRAW_EVENTS = ['pointerdown', 'pointermove', 'pointerup', 'mousedown', 'mousemove', 'mouseup', 'touchstart', 'touchmove', 'touchend', 'click', 'dblclick', 'contextmenu'];
  for (const type of DRAW_EVENTS) {
    outer.addEventListener(type, (ev) => {
      const onMap = canvas.contains(ev.target);
      if (!drawing) {
        if (onMap && Date.now() < swallowUntil && (type === 'click' || type === 'dblclick' || type === 'mouseup' || type === 'touchend')) { ev.stopPropagation(); ev.preventDefault(); }
        return;
      }
      if (!onMap) return;
      ev.stopPropagation();
      if (ev.cancelable) ev.preventDefault();
      if (type === 'pointerdown') onDown(ev);
      else if (type === 'pointermove') onMove(ev);
      else if (type === 'pointerup') onUp(ev);
    }, { capture: true, passive: false });
  }

  // ---------- download ----------
  const FETCH_WAIT_MS = 30000;   // one tile or file that doesn't answer in this long counts as failed
  const GIVE_UP_AFTER = 12;      // this many failures in a row: the signal is too weak, stop and say so
  let lastResult = '';           // shown once after a download ends
  function toast(text) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'update-toast off-toast'; b.textContent = text;
    b.addEventListener('click', () => { b.remove(); open(); });
    document.body.appendChild(b);
    setTimeout(() => b.remove(), 8000);
  }
  async function download() {
    if (job || !box || !online()) return;
    await sharpRefresh(); // the app may have been open since before a chart update
    if (job || !box) return;
    const est = estimate();
    if (!est || est.tooBig) return;
    const template = map.getSource('chart')?.tiles?.[0];
    if (!template || !hasCaches()) return;
    // the sharp chart for a box that is already there: go on with that one, don't save it all twice
    const again = est.sharp && sameArea(box, DETAIL[detail]);
    const jobBox = [...(again ? again.bbox : box)], jobDetail = detail; // the sheet can move on while this runs
    const id = again ? again.id : String(Date.now());
    const cacheName = `area-${id}`;
    const tiles = est.sharp ? sharpFiles(jobBox) : tilesFor(jobBox, AREA_ZMIN, tileZ(jobDetail));
    const have = new Set(again ? (await (await caches.open(cacheName)).keys()).map((r) => r.url) : []);
    const need = est.sharp ? est.satBytes + tiles.reduce((s, t) => s + (have.has(t.url) ? 0 : t.bytes), 0) : est.bytes;
    // room on the device?
    try {
      const q = await navigator.storage?.estimate?.();
      if (q?.quota && q.quota - (q.usage || 0) < need * 1.2) {
        lastResult = `Not enough room on this device: this area needs about ${mb(need)} and about ${mb(Math.max(0, q.quota - (q.usage || 0)))} is free. Delete an area or pick a smaller box.`;
        render(); return;
      }
    } catch { /* no estimate: go ahead */ }
    const m = getManifest();
    const extra = (m ? satFiles(m) : []).map((f) => SAT_BASE + f), west = jobBox[0] < WEST_LINE;
    const ctrl = new AbortController();
    job = { id, stage: 'Chart:', done: 0, total: tiles.length, bytes: 0, saved: 0, failed: 0, inARow: 0, stop: false, weak: false, full: false, ctrl };
    lastResult = '';
    const signal = (bytes) => (AbortSignal.any && AbortSignal.timeout ? AbortSignal.any([ctrl.signal, AbortSignal.timeout(waitFor(bytes))]) : ctrl.signal);
    // too many failures in a row, or nothing downloaded at all after 45 s: the signal is too weak
    const giveUp = () => { job.weak = true; job.stop = true; ctrl.abort(); renderProgress(); };
    const failed = () => { job.failed++; if (++job.inARow >= GIVE_UP_AFTER) giveUp(); };
    const watchdog = setTimeout(() => { if (job && job.id === id && !job.netOK) giveUp(); }, 45000);
    const wake = await navigator.wakeLock?.request?.('screen').catch(() => null);
    render();
    const cache = await caches.open(cacheName);
    await poolRun(tiles, async (t) => {
      const url = t.url || tileURL(template, t);
      if (have.has(url)) { job.saved++; job.bytes += t.bytes; job.done++; return; }
      try {
        // a tile another area already saved: copy it, no download
        let res = await caches.match(url), empty = false;
        const isImage = async (r) => {
          if (t.url) return r.ok;
          if (!r.ok || !(r.headers.get('Content-Type') || '').startsWith('image/')) return false;
          empty = await isEmpty(await r.clone().blob());
          return !empty;
        };
        if (res && !await isImage(res)) res = null;
        const fromNet = !res;
        if (!res) {
          res = await fetch(url, { cache: 'no-store', mode: 'cors', signal: signal(t.bytes) });
          if (!await isImage(res) && !job.stop) res = await fetch(url, { cache: 'no-store', mode: 'cors', signal: signal(t.bytes) }); // one retry
        }
        // the chart server sometimes answers 200 with an error page: only keep real pictures
        if (await isImage(res)) {
          const blob = await res.blob();
          await cache.put(url, new Response(blob, { headers: { 'Content-Type': res.headers.get('Content-Type') } }));
          job.bytes += blob.size; job.saved++;
          if (fromNet) { job.netOK = true; job.inARow = 0; }
        } else if (empty) { job.netOK = true; job.failed++; } // the server answered: not a weak signal
        else failed();
      } catch (e) {
        if (e?.name === 'QuotaExceededError') { job.full = true; job.stop = true; ctrl.abort(); }
        else if (!job.stop) failed();
      }
      job.done++;
      if (job.done % 4 === 0 || job.done === job.total) renderProgress();
    }, { stop: () => job.stop });
    const tileBytes = job.bytes, missing = tiles.length - job.saved; // also the ones on their way when it stopped
    // all days of water temp and water color, and close-in relief (go through sw.js, which keeps them)
    if (!job.stop && west) try { const wm = await (await fetch(`${SAT_BASE}w/manifest.json`, { signal: signal() })).json(); extra.push(...[...satFiles(wm), ...PACK_WEST_FIXED].map((f) => `${SAT_BASE}w/${f}`)); } catch { /* Florida's part is saved */ }
    for (const dir of west ? ['data/relief/', 'data/west/relief/'] : ['data/relief/']) {
      if (!job.stop) try { extra.push(...reliefFiles((await (await fetch(`${dir}index.json`, { signal: signal() })).json()).files, jobBox).map((f) => dir + f)); } catch { /* relief stays at pack detail */ }
    }
    if (!job.stop && extra.length) {
      Object.assign(job, { stage: 'Satellite and relief:', done: 0, total: extra.length, failed: 0, inARow: 0 });
      render();
      await poolRun(extra, async (f) => {
        try { const r = await fetch(f, { signal: signal() }); if (r.ok) { job.bytes += (await r.arrayBuffer()).byteLength; job.netOK = true; job.inARow = 0; } else failed(); } catch { if (!job.stop) failed(); }
        job.done++; renderProgress();
      }, { stop: () => job.stop, parallel: 3 });
    }
    clearTimeout(watchdog);
    const savedTiles = tiles.length - missing;
    const name = placeName({ lat: (jobBox[1] + jobBox[3]) / 2, lon: (jobBox[0] + jobBox[2]) / 2 });
    const Name = name.charAt(0).toUpperCase() + name.slice(1);
    const enough = est.sharp ? 1 : 20;
    if (savedTiles < enough) {
      if (!again) await caches.delete(cacheName);
    } else {
      if (again && !missing) { const want = new Set(tiles.map((t) => t.url)); for (const url of have) if (!want.has(url)) await cache.delete(url); } // from before a chart update
      const areas = loadAreas().filter((a) => a.id !== id);
      areas.unshift({ id, name: Name, bbox: jobBox, zmax: est.sharp ? 17 : DETAIL[jobDetail], ...(est.sharp && { sharp: true }), tiles: tiles.length, bytes: tileBytes, missing, at: Date.now() });
      saveAreas(areas);
    }
    lastResult = job.full ? `The device ran out of room${savedTiles >= enough ? `: ${missing.toLocaleString()} of ${tiles.length.toLocaleString()} chart pieces are missing (what loaded is kept)` : ''}. Delete an area or free up space, then try again.`
      : job.weak ? `The signal is too weak to download right now${savedTiles >= enough ? ' (what loaded is kept)' : ''}. Try again at the dock or at home.`
        : job.stop ? (savedTiles >= enough ? 'Stopped. What loaded is kept.' : 'Stopped.')
          : job.failed || missing ? `Saved, but ${missing.toLocaleString()} chart pieces didn't load. Download again with better signal to fill them in.`
            : `Saved: ${Name}.`;
    job = null;
    wake?.release?.().catch(() => {});
    warm(); // and make sure the rest of the offline pack is there too
    refreshStorage();
    if (isOpen()) render(); else toast(`Download: ${lastResult}`);
  }
  // progress without redrawing the sheet (keeps "What needs internet" open and the scroll where it is)
  function renderProgress() {
    if (!isOpen() || !job) return;
    const bar = sheet.querySelector('.off-progress'), txt = sheet.querySelector('.off-prog-text');
    if (!bar || !txt) { render(); return; }
    const pct = job.total ? Math.round(job.done / job.total * 100) : 0;
    bar.setAttribute('aria-valuenow', String(pct));
    bar.firstElementChild.style.width = `${pct}%`;
    txt.textContent = progressText();
  }
  const progressText = () => `${job.stage} ${job.done.toLocaleString()} of ${job.total.toLocaleString()} · ${mb(job.bytes)}${job.failed ? ` · ${job.failed} didn't load` : ''}${job.stop ? ' · stopping…' : ''}`;

  async function deleteArea(id) {
    try { await caches.delete(`area-${id}`); } catch { /* gone */ }
    saveAreas(loadAreas().filter((a) => a.id !== id));
    refreshStorage();
    render();
  }

  // ---------- open / close ----------
  function isOpen() { return !sheet.hidden || !!drawing; }
  function open() {
    beforeOpen();
    sheet.hidden = false;
    if (!job && (boxFromScreen || !box)) { boxFromScreen = true; box = screenBox(); }
    drawBox(box);
    map.on('moveend', moved);
    refreshStorage();
    render();
  }
  function close() {
    if (drawing) endDraw(false);
    if (!job) lastResult = '';
    sheet.hidden = true;
    map.off('moveend', moved);
    // the box is only on the map while the sheet is open
    if (map.getSource('offline-box')) drawBox(null);
  }
  function toggle() { if (isOpen()) close(); else open(); }

  return { open, close, toggle, warm, isOpen, get downloading() { return !!job; } };
}
