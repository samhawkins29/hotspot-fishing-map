// Service worker: keeps the app and its data working offline.
// Data files: network first, but if the network has not answered in NET_WAIT_MS and a saved copy exists,
// the saved copy is used (weak signal offshore used to leave the map empty for a minute or more).
// "Download this area" (js/offline.js) saves chart tiles in caches named area-*; chartTile() reads them first.
// js/offline.js also saves the optional data (hard bottom, fish havens, inshore tiles, latest satellite)
// in the background after the app opens with signal, through networkFirst() below.
const VERSION = 'v50-offline-3';
const SHELL = `shell-${VERSION}`;
const DATA = 'data-v1';     // data files: network first, cached copy when offline
const SAT = 'sat-v1';       // satellite grids (data/sat): network first, cached copy when offline
const CHARTS = 'charts-v1'; // chart tiles viewed so far
const MAX_CHART_TILES = 4000;
const IMAGERY = 'imagery-v1'; // satellite / aerial photo tiles viewed so far (base map picker)
const MAX_IMAGERY_TILES = 3000;
const NET_WAIT_MS = 3500; // weak signal: use the saved copy after this long
const IMAGERY_HOSTS = new Set(['tiles.maps.eox.at', 'imagery.nationalmap.gov', 'gibs.earthdata.nasa.gov']);

const SHELL_FILES = [
  './',
  'index.html',
  'terms.html',
  'css/app.css',
  'js/app.js',
  'js/geo.js',
  'js/depth.js',
  'js/raster.js',
  'js/basemap.js',
  'js/satellite.js',
  'js/hotspots.js',
  'js/hotspot-worker.js',
  'js/panel.js',
  'js/gpx.js',
  'js/measure.js',
  'js/breaks.js',
  'js/gulfstream.js',
  'js/ledge.js',
  'js/route.js',
  'js/route-plan.js',
  'js/inlets.js',
  'css/route.css',
  'css/satellite.css',
  'css/panel.css',
  'css/topspots.css',
  'js/topspots.js',
  'js/catchlog.js',
  'js/floatplan.js',
  'js/checklist.js',
  'css/trip.css',
  'css/catchlog.css',
  'js/safety.js',
  'js/hotspot-engine.js',
  'js/modifiers.js',
  'js/inshore.js',
  'js/cobia-run.js',
  'js/moon.js',
  'js/conditions.js',
  'js/closed-seasons.js',
  'js/closed-areas.js',
  'js/fishrules.js',
  'js/views.js',
  'js/restore.js',
  'js/rail.js',
  'css/rail.css',
  'css/theme.css',
  'js/theme.js',
  'js/theme-boot.js',
  'js/map-theme.js',
  'js/icons.js',
  'js/ramps.js',
  'js/ramps-engine.js',
  'js/tripprep.js',
  'js/tripprep-engine.js',
  'js/rigbook-diagram.js',
  'css/tripprep.css',
  'js/guides.js',
  'css/guides.css',
  'js/watermask.js',
  'js/offline.js',
  'css/offline.css',
  'css/hotspots.css',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'vendor/maplibre/maplibre-gl.mjs',
  'vendor/maplibre/maplibre-gl-worker.mjs',
  'vendor/maplibre/maplibre-gl.css',
  'vendor/fonts/Noto Sans Regular/0-255.pbf',
];
const CORE_DATA = [
  'data/contours.json',
  'data/land.json',
  'data/structures.json',
  'data/structure_types.json',
  'data/depth.json',
  'data/depth.bin',
  'data/regulations.json',
  'data/closed-seasons.json',
  'data/closed-areas.json',
  'data/fish-rules.json',
  'data/hotspot-rules.json',
  'data/inshore-rules.json',
  'data/inshore/index.json',
  'data/ramps.json',
  'data/ramps-sea.bin',
  'data/tackle.json',
  'data/guides/index.json',
  'data/guides/live-bait.json',
  'data/guides/fishing-styles.json',
  'data/guides/slow-pitch.json',
  'data/guides/jigging-styles.json',
  'data/guides/bottom-fishing.json',
  'data/guides/deep-dropping.json',
  'data/guides/trolling.json',
  'data/guides/kite-fishing.json',
  'data/expert-tips.json',
  'data/community-tips.json',
  'data/tip-grades.json',
  'data/rigbook.json',
  'data/cobia-run.json',
  'data/cobia-run.png',
  'data/sat/manifest.json',
  'data/sat/wind_latest.json',
  'data/sat/tides_latest.json',
];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL);
    // allSettled: one missing optional file must not break installing the app
    // cache: 'reload' skips the browser HTTP cache so an update never installs stale files
    await Promise.allSettled(SHELL_FILES.map((u) => shell.add(new Request(u, { cache: 'reload' }))));
    const data = await caches.open(DATA);
    await Promise.allSettled(CORE_DATA.map((u) => data.add(u)));
    await cacheWaterOutline(data);
    await self.skipWaiting();
  })());
});

// The water outline that clips color layers to water (data/water/, ~0.8 MB): all of it, so
// rivers and lagoons look right offline anywhere in Florida.
async function cacheWaterOutline(cache) {
  try {
    const res = await fetch('data/water/index.json', { cache: 'reload' });
    if (!res.ok) return;
    const idx = await res.clone().json();
    await cache.put('data/water/index.json', res);
    const files = [idx.coarse?.f, ...idx.tiles.map((t) => t.f)].filter(Boolean).map((f) => 'data/water/' + f);
    await Promise.allSettled(files.map((u) => cache.add(u)));
  } catch { /* optional: layers show unclipped without it */ }
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL, DATA, SAT, CHARTS, IMAGERY]);
    for (const k of await caches.keys()) if (!keep.has(k) && !k.startsWith('area-')) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // "Download this area" fetches tiles itself with cache: 'no-store' and saves them in its own area-* cache;
  // let those go straight to the network so they don't also fill (and trim) the viewed-tiles cache.
  if (req.cache === 'no-store' && url.origin !== self.location.origin) return;
  if (url.hostname === 'gis.charttools.noaa.gov') {
    event.respondWith(chartTile(req));
    return;
  }
  if (IMAGERY_HOSTS.has(url.hostname)) {
    event.respondWith(chartTile(req, IMAGERY, MAX_IMAGERY_TILES));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes('/data/sat/')) {
    event.respondWith(networkFirst(req, SAT));
    return;
  }
  if (url.pathname.includes('/data/')) {
    event.respondWith(networkFirst(req, DATA));
    return;
  }
  // app shell: cache first, refresh in the background
  event.respondWith(staleWhileRevalidate(req, SHELL));
});

// After one slow answer, the next requests use saved copies right away for a while (each one would
// otherwise wait NET_WAIT_MS again), still refreshing them in the background.
let slowUntil = 0;
async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const saved = () => cache.match(req, { ignoreSearch: true });
  const started = Date.now();
  const net = fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok) cache.put(req, res.clone()).catch(() => {});
    if (Date.now() - started < NET_WAIT_MS) slowUntil = 0; // signal is back
    return res;
  });
  if (Date.now() < slowUntil) {
    const hit = await saved();
    if (hit) { net.catch(() => {}); return hit; }
  }
  // Weak signal: if the network is slow and there is a saved copy, use it. The download keeps going
  // in the background and refreshes the saved copy for next time.
  let timer;
  const slow = new Promise((resolve) => { timer = setTimeout(resolve, NET_WAIT_MS, 'slow'); });
  try {
    const first = await Promise.race([net, slow]);
    if (first === 'slow') slowUntil = Date.now() + 30000;
    if (first !== 'slow') {
      if (first.ok) return first;
      return (await saved()) || first; // server error: the saved copy beats an error page
    }
    const hit = await saved();
    if (hit) { net.catch(() => {}); return hit; }
    return await net; // nothing saved: wait for the network after all
  } catch (e) {
    const hit = await saved();
    if (hit) return hit;
    throw e;
  } finally {
    clearTimeout(timer);
  }
}

async function staleWhileRevalidate(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreSearch: true });
  const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
  if (hit) return hit;
  const res = await net;
  if (res) return res;
  if (req.mode === 'navigate') {
    const index = await cache.match('index.html');
    if (index) return index;
  }
  return new Response('Offline', { status: 503 });
}

async function chartTile(req, cacheName = CHARTS, max = MAX_CHART_TILES) {
  // area downloads (step 4) live in caches named area-*
  const hit = await caches.match(req);
  if (hit) return hit;
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res.ok) {
      await cache.put(req, res.clone());
      trimCache(cache, max);
    }
    return res;
  } catch {
    return new Response('', { status: 504 });
  }
}

let trimming = false;
async function trimCache(cache, max) {
  if (trimming) return;
  trimming = true;
  try {
    const keys = await cache.keys();
    for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
  } finally {
    trimming = false;
  }
}
