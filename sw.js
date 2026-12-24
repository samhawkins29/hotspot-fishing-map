// Service worker: keeps the app and its data working offline.
// Data files: network first, but if the network has not answered in NET_WAIT_MS and a saved copy exists,
// the saved copy is used (weak signal offshore used to leave the map empty for a minute or more).
// "Download this area" (js/offline.js) saves chart tiles in caches named area-*; chartTile() reads them first.
// js/offline.js also saves the optional data (hard bottom, fish havens, inshore tiles, latest satellite)
// in the background after the app opens with signal, through networkFirst() below.
const VERSION = 'v105-weather-1';
const SHELL = `shell-${VERSION}`;
const DATA = 'data-v1';     // data files: network first, cached copy when offline
const SAT = 'sat-v1';       // satellite grids (data/sat): network first, cached copy when offline
const CHARTS = 'charts-v1'; // chart tiles viewed so far
const MAX_CHART_TILES = 4000;
const IMAGERY = 'imagery-v1'; // satellite / aerial photo tiles viewed so far (base map picker)
const MAX_IMAGERY_TILES = 3000;
const NET_WAIT_MS = 3500;   // weak signal: use the saved copy after this long
const NET_GIVE_UP_MS = 20000; // nothing saved and still no answer: give up so the app can say so
const TILE_WAIT_MS = 5000;    // a chart or photo tile that isn't saved: give up after this (the map waits for its first tiles)
const IMAGERY_HOSTS = new Set(['tiles.maps.eox.at', 'imagery.nationalmap.gov', 'gibs.earthdata.nasa.gov']);

const SHELL_FILES = [
  './',
  'index.html',
  'terms.html',
  'privacy.html',
  'css/app.css',
  'js/app.js',
  'js/geo.js',
  'js/depth.js',
  'js/bathy.js',
  'js/relief.js',
  'js/depthband.js',
  'js/map-ready.js',
  'js/raster.js',
  'js/basemap.js',
  'js/satellite.js',
  'js/gapmap.js',
  'js/hotspots.js',
  'js/hotspot-worker.js',
  'js/panel.js',
  'js/gpx.js',
  'js/spots.js',
  'js/measure.js',
  'js/breaks.js',
  'js/gulfstream.js',
  'js/bottomtemp.js',
  'js/ocean.js',
  'js/radar.js', 'js/radar-worker.js', 'js/radar-colors.js', 'js/mrms.js', 'js/warnings.js',
  'js/ledge.js',
  'js/refresh.js', 'js/route.js',
  'js/route-plan.js',
  'js/stack.js',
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
  'js/survey.js',
  'js/foodweb.js',
  'js/fishguide.js',
  'js/modifiers.js',
  'js/inshore.js',
  'js/cobia-run.js',
  'js/moon.js',
  'js/solunar.js',
  'js/tidetable.js',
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
  'js/sun.js',
  'js/theme-boot.js',
  'js/map-theme.js',
  'js/icons.js',
  'js/notes.js',
  'js/ramps.js',
  'js/ramps-engine.js',
  'js/fishrank.js',
  'js/fishrank-engine.js',
  'js/close-calls.js',
  'js/tripprep.js',
  'js/dayplan.js',
  'js/dayplan-engine.js',
  'js/boat.js',
  'js/tripprep-engine.js',
  'js/rig-art.js',
  'js/rig-premium.js',
  'css/tripprep.css',
  'js/rigs.js',
  'js/longtrip.js',
  'js/longtrip-engine.js',
  'css/longtrip.css',
  'js/guides.js',
  'js/cards.js',
  'css/guides.css',
  'css/rig-art.css',
  'js/watermask.js',
  'js/offline.js',
  'js/install.js',
  'css/offline.css',
  'css/hotspots.css',
  'js/onwater.js',
  'js/forecast.js',
  'js/today.js',
  'js/goto.js',
  'js/mob.js',
  'js/share.js',
  'js/tour.js',
  'js/beep.js',
  'css/onwater.css',
  'css/tides.css',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
  'icons/icon-maskable-192.png',
  'icons/icon-maskable-512.png',
  'vendor/maplibre/maplibre-gl.mjs',
  'vendor/maplibre/maplibre-gl-worker.mjs',
  'vendor/maplibre/maplibre-gl.css',
  'vendor/fonts/Noto Sans Regular/0-255.pbf',
];
const CORE_DATA = [
  'data/slow-bite.json',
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
  'data/reef-survey.json',
  'data/reef-fill.json',
  'data/food-web.json',
  'data/fish-guide.json',
  'data/source-grades.json',
  'data/inshore/index.json',
  'data/ramps.json',
  'data/angler-odds.json',
  'data/ramps-sea.bin',
  'data/tackle.json',
  'data/long-trip.json',
  'data/rig-parts.json',
  'data/rig-premium.json',
  'data/rig-knots.json',
  'data/guides/index.json',
  'data/guides/live-bait.json',
  'data/guides/fishing-styles.json',
  'data/guides/slow-pitch.json',
  'data/guides/jigging-styles.json',
  'data/guides/bottom-fishing.json',
  'data/guides/deep-dropping.json',
  'data/guides/trolling.json',
  'data/guides/kite-fishing.json',
  'data/guides/sailfish.json',
  'data/guides/marlin.json',
  'data/guides/swordfish.json',
  'data/expert-tips.json',
  'data/community-tips.json',
  'data/tip-grades.json',
  'data/rigbook.json',
  'data/cobia-run.json',
  'data/cobia-run.png',
  'data/sat/manifest.json',
  'data/sat/wind_latest.json',
  'data/sat/tides_latest.json',
  'data/sat/forecast_latest.json',
  'data/sat/bottom_latest.json',
  'data/sat/outlook_latest.json',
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
    // cache: 'no-store' = js/satellite.js asking "is there anything newer?": only a live answer will do,
    // never the saved copy. The page saves the files itself once it has the whole set.
    if (req.cache === 'no-store') { event.respondWith(fetch(req.url, { cache: 'no-cache', signal: req.signal })); return; }
    event.respondWith(networkFirst(req, SAT, event));
    return;
  }
  if (url.pathname.includes('/data/')) {
    event.respondWith(networkFirst(req, DATA, event));
    return;
  }
  // app shell: cache first, refresh in the background
  event.respondWith(staleWhileRevalidate(req, SHELL));
});

// After one slow answer, the next requests use saved copies right away for a while (each one would
// otherwise wait NET_WAIT_MS again), still refreshing them in the background.
let slowUntil = 0;
async function networkFirst(req, cacheName, event) {
  const cache = await caches.open(cacheName);
  // data/sat files precached at install sit in DATA, not SAT: look in every cache
  const saved = async () => (await cache.match(req, { ignoreSearch: true })) || caches.match(req, { ignoreSearch: true });
  const started = Date.now();
  const net = fetch(req, { cache: 'no-cache' }).then((res) => {
    if (res.ok) cache.put(req, res.clone()).catch(() => {}); // storage full: still return the data
    if (Date.now() - started < NET_WAIT_MS) slowUntil = 0; // signal is back
    return res;
  });
  // keep the service worker alive until the background refresh lands
  const refreshLater = () => { const p = net.catch(() => {}); try { event?.waitUntil(p); } catch { /* event already done */ } };
  if (Date.now() < slowUntil) {
    const hit = await saved();
    if (hit) { refreshLater(); return hit; }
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
    if (hit) { refreshLater(); return hit; }
    // nothing saved: wait for the network after all, but not forever
    return await Promise.race([net, new Promise((_, reject) => setTimeout(() => reject(new Error('no answer')), NET_GIVE_UP_MS - NET_WAIT_MS))]);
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
  const net = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()).catch(() => {}); return res; }).catch(() => null);
  if (hit) return hit;
  const res = await net;
  if (res) return res;
  if (req.mode === 'navigate') {
    const index = await cache.match('index.html');
    if (index) return index;
  }
  return new Response('Offline', { status: 503 });
}

// After a tile times out, tiles that aren't saved answer "not here" at once for a while: MapLibre asks for
// tiles 16 at a time and waits for its first view, so waiting 5 s per wave kept the map (and every layer
// drawn after it loads) empty for 15 s or more on weak signal. One tile per wave still tries the network.
let tilesSlowUntil = 0;
async function chartTile(req, cacheName = CHARTS, max = MAX_CHART_TILES) {
  // area downloads (step 4) live in caches named area-*
  const hit = await caches.match(req);
  if (hit) return hit;
  const cache = await caches.open(cacheName);
  const tryNet = async () => {
    const started = Date.now();
    // weak signal: a tile that never answers would hold up the whole map (it waits for its first tiles)
    const res = await fetch(req, { signal: AbortSignal.timeout?.(TILE_WAIT_MS) });
    if (Date.now() - started < TILE_WAIT_MS / 2) tilesSlowUntil = 0; // signal is back
    if (res.ok) {
      // storage full: still show the tile, just don't save it
      try { await cache.put(req, res.clone()); trimCache(cache, max); } catch { /* quota */ }
    }
    return res;
  };
  if (Date.now() < tilesSlowUntil) {
    if (!probing) { probing = true; tryNet().catch(() => {}).finally(() => { probing = false; }); }
    return new Response('', { status: 504 });
  }
  try {
    return await tryNet();
  } catch {
    tilesSlowUntil = Date.now() + 30000;
    return new Response('', { status: 504 });
  }
}
let probing = false;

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
