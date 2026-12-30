// The NOAA chart picture: which size to ask for, and what to do when a piece doesn't come.
//
// The numbers and symbols are part of the picture, so they only have the right size when the picture was made for
// the zoom on screen. When a piece is missing, MapLibre stretches one from a wider zoom over the hole, which makes
// the depths huge and blurry (2.7 times too big one zoom out, 5 times two zooms out), and never asks again. So:
// 0. A piece from a wider zoom is never shown (Samuel, Dec 24: "No stretched pictures"). Until the right piece is
//    there, a plain background shows: land and water from the water outline, saved on the device (addChartUnder).
// 1. Sharp screens (phones, the tablet) ask for the same picture with twice the pixels. DPI=192 makes NOAA draw the
//    text and lines twice as large in it, so they keep their size on screen. Without DPI the text comes out half size.
// 2. A piece that didn't come is asked for again, with more patience, until it is there or off the screen.
// See docs/OFFLINE.md ("Chart pictures").

import { clipTile } from './watermask.js';
import { MAP_BOUNDS } from './west.js';

const WMS =
  'https://gis.charttools.noaa.gov/arcgis/rest/services/MCS/NOAAChartDisplay/MapServer/exts/MaritimeChartService/WMSServer' +
  '?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&FORMAT=image/png&TRANSPARENT=false&STYLES=' +
  '&LAYERS=0,1,2,3,4,5,6,7&CRS=EPSG:3857';
// sw.js smallChart() turns the sharp address into the plain one, to use areas saved before Dec 24: keep them alike
export const CHART_PLAIN = `${WMS}&WIDTH=256&HEIGHT=256&BBOX={bbox-epsg-3857}`;
export const CHART_SHARP = `${WMS}&WIDTH=512&HEIGHT=512&DPI=192&BBOX={bbox-epsg-3857}`;
export const isSharp = () => (globalThis.devicePixelRatio || 1) >= 1.5;
export const chartTemplate = () => (isSharp() ? CHART_SHARP : CHART_PLAIN);

const PARALLEL = 8;             // easy on NOAA's server, but a screen is about 20 pieces and half of the answers hang (sw.js chartFromNet)
const WAIT_MS = 60000;          // it has taken 13 to 40 s a piece on a bad day
const PAUSES_S = [1, 5, 15, 30, 60, 120]; // before try 1, 2, 3...; the last one repeats

/**
 * Keep asking for chart pieces that failed. tileURL(template, {x, y, z}) gives a piece's address.
 * The piece is fetched first and only then handed to the map, so the plain background stays up until it is ready.
 */
export function initChartRetry(map, tileURL, source = 'chart') {
  const missing = new Map(); // 'z/x/y' -> { tile, id, tries, at, busy }
  let timer = 0;
  // still a hole on screen? MapLibre drops pieces that leave the screen, and asks again itself if they come back
  const wanted = (m) => m.tile.state === 'errored' && m.tile.uses > 0;
  const shown = () => map.getLayer(source) && map.getLayoutProperty(source, 'visibility') !== 'none';

  function plan() {
    clearTimeout(timer);
    for (const [k, m] of missing) if (!m.busy && !wanted(m)) missing.delete(k);
    if (navigator.onLine === false || document.hidden || !shown()) return; // the listeners below start it again
    const waiting = [...missing.values()].filter((m) => !m.busy);
    let free = PARALLEL - (missing.size - waiting.length);
    waiting.sort((a, b) => a.at - b.at);
    for (const m of waiting) if (free > 0 && m.at <= Date.now()) { free--; ask(m); }
    const next = waiting.find((m) => !m.busy);
    if (next && free > 0) timer = setTimeout(plan, Math.max(200, next.at - Date.now()));
  }

  async function ask(m) {
    m.busy = true;
    try {
      // cache: 'reload' tells sw.js this one may take its time (chartTile); it saves the piece for the map to pick up
      const url = tileURL(map.getSource(source).tiles[0], m.id);
      const res = await fetch(url, { cache: 'reload', signal: AbortSignal.timeout?.(WAIT_MS) });
      if (!res.ok || !(res.headers.get('Content-Type') || '').startsWith('image/')) throw new Error('not a picture');
      await res.blob();
      if (wanted(m)) {
        map.refreshTiles(source, [m.id]);
        // MapLibre now calls the piece 'expired' and draws it as if it had a picture. It has none yet, and every frame crashed until it came
        if (m.tile.state === 'expired' && !m.tile.texture) m.tile.state = 'loading';
      }
      missing.delete(`${m.id.z}/${m.id.x}/${m.id.y}`);
    } catch {
      m.tries++;
      m.at = Date.now() + 1000 * PAUSES_S[Math.min(m.tries, PAUSES_S.length - 1)];
    }
    m.busy = false;
    plan();
  }

  map.on('error', (e) => {
    const c = e.sourceId === source && e.tile?.tileID?.canonical;
    if (!c) return;
    const key = `${c.z}/${c.x}/${c.y}`, old = missing.get(key);
    if (old) old.tile = e.tile; // same piece asked for again: keep its place in line
    else missing.set(key, { tile: e.tile, id: { x: c.x, y: c.y, z: c.z }, tries: 0, at: Date.now() + 1000 * PAUSES_S[0], busy: false });
    plan();
  });
  const again = () => { for (const m of missing.values()) m.at = Math.min(m.at, Date.now()); plan(); };
  window.addEventListener('online', again);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) again(); });
  map.on('moveend', plan);
  // say so while the plain background stands in for chart pieces that are late, so nobody takes it for the chart
  const wait = Object.assign(document.createElement('div'), { className: 'chart-wait', hidden: true });
  wait.setAttribute('role', 'status');
  map.getContainer().after(wait);
  let since = 0;
  // For js/chart-backup.js: how long has this chart been incomplete? A new view starts the clock again, but only while pieces keep
  // coming: with a server that is silent it runs on, however much the map is moved.
  let lateSince = 0, came = false;
  map.on('data', (e) => { if (e.sourceId === source && e.tile?.state === 'loaded') came = true; });
  map.on('moveend', () => { if (came && lateSince) lateSince = Date.now(); came = false; });
  setInterval(() => {
    const late = !document.hidden && shown() && (!map.isSourceLoaded(source) || [...missing.values()].some(wanted));
    since = late ? since || Date.now() : 0;
    lateSince = late ? lateSince || Date.now() : 0;
    const show = !!since && Date.now() - since > 1500;
    if (show) { const t = navigator.onLine === false ? 'Chart not saved for this spot and zoom' : 'Chart loading…'; if (wait.textContent !== t) wait.textContent = t; }
    if (wait.hidden === show) wait.hidden = !show;
    if (show) placeNote(wait);
  }, 500);
  return { missing: () => missing.size, late: () => (lateSince ? Date.now() - lateSince : 0) }; // late: ms this chart has been incomplete on screen
}

/**
 * Put a note about the chart under whatever stands along the top (Go To bar, today's call, water temp label), clear of the
 * cards at the bottom. Also for the sharp chart's note (js/chart-sharp.js).
 */
export function placeNote(wait) {
  wait.classList.toggle('is-loading', wait.textContent === 'Chart loading…'); // a phone draws this one as a thin line (css/layouts.css)
  let y = 0;
  for (const el of document.querySelectorAll('.onw-bar, .measure-box, .sat-badge')) {
    const r = el.getBoundingClientRect();
    if (r.height && r.top < window.innerHeight / 3) y = Math.max(y, r.bottom);
  }
  wait.style.top = `max(var(--top-h), ${Math.round(y) + 8}px)`;
  // never on the Man overboard button: left of it, on two lines if it must, or under it where that is too narrow
  wait.style.left = wait.style.maxWidth = '';
  const mob = document.getElementById('mob-quick')?.getBoundingClientRect(), w = wait.getBoundingClientRect();
  if (!mob?.height || w.right + 8 <= mob.left || w.left >= mob.right + 8 || w.bottom + 8 <= mob.top || w.top >= mob.bottom + 8) return;
  const from = Math.max(0, w.left + w.right - window.innerWidth) + 8, room = mob.left - 8 - from; // from: past the left bar
  if (room >= 120) {
    if (w.width > room) wait.style.maxWidth = `${Math.floor(room)}px`;
    wait.style.left = `${Math.round(mob.left - 8 - Math.min(w.width, room) / 2)}px`;
  } else wait.style.top = `${Math.round(mob.bottom) + 8}px`;
}

/**
 * Keep MapLibre from filling a hole with a piece made for a wider zoom. It has no setting for this, so its list of
 * pieces to draw is trimmed here. Pieces from closer in (zooming out) stay: they get smaller, never blown up.
 * If a new MapLibre renames the function, nothing breaks but the stretching is back: dev/chart-text-check.mjs fails.
 */
export function neverStretch(map, source = 'chart') {
  const tiles = map.style?.tileManagers?.[source];
  if (typeof tiles?._updateRetainedTiles !== 'function') { console.warn('chart: cannot stop stretched pieces'); return false; }
  const retained = tiles._updateRetainedTiles.bind(tiles);
  tiles._updateRetainedTiles = (ideal, zoom) => {
    const keep = retained(ideal, zoom);
    for (const [key, id] of Object.entries(keep)) if (id.overscaledZ < zoom) delete keep[key];
    return keep;
  };
  return true;
}

const LAND = '#f4e8c2', WATER = '#dfebf3'; // close to the chart's own land and shallow water, so a piece coming in is no jolt
const SIZE = 256;
/** Plain land and water under the chart, made on the device from the water outline, so it works offline too. */
export function addChartUnder(maplibregl, map, beforeId = 'chart') {
  if (map.getSource('chart-under')) return;
  const RAD = Math.PI / 180, lon = (x, n) => x / n * 360 - 180, lat = (y, n) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / n))) / RAD;
  maplibregl.addProtocol('under', async ({ url }) => {
    const [z, x, y] = url.slice('under://'.length).split('/').map(Number), n = 2 ** z;
    const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE }), ctx = canvas.getContext('2d');
    ctx.fillStyle = WATER; ctx.fillRect(0, 0, SIZE, SIZE);
    await clipTile(ctx, SIZE, z, lon(x, n), lat(y + 1, n), lon(x + 1, n), lat(y, n));
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = LAND; ctx.fillRect(0, 0, SIZE, SIZE);
    return { data: await createImageBitmap(canvas) };
  });
  map.addSource('chart-under', { type: 'raster', tiles: ['under://{z}/{x}/{y}'], tileSize: SIZE, minzoom: 4, maxzoom: 12, bounds: MAP_BOUNDS });
  map.addLayer({ id: 'chart-under', type: 'raster', source: 'chart-under', paint: { 'raster-fade-duration': 0 } }, beforeId);
}
