// Service worker: keeps the app and its data working offline.
// Data files that only change when we change them (reefs, depths, rules for scoring...): the saved copy at once, and
// only files whose fingerprint changed are downloaded again (dataFile() below, data/files.json from the deploy).
// Everything else (satellite, forecasts, FWC rules): network first, but if the network has not answered in NET_WAIT_MS
// and a saved copy exists, the saved copy is used (weak signal offshore used to leave the map empty for a minute or more).
// "Download this area" (js/offline.js) saves chart tiles in caches named area-*; chartTile() reads them first.
// js/offline.js also saves the optional data (hard bottom, fish havens, inshore tiles, latest satellite)
// in the background after the app opens with signal, through networkFirst() below.
// The deploy adds a code made from the app files to VERSION, e.g. 'v115-screens-1-3f9a2c41' (tools/stamp_sw.py).
const VERSION = 'v119-waters-1';
const SHELL = `shell-${VERSION}`;
const DATA = 'data-v1';     // data files: network first, cached copy when offline
const SAT = 'sat-v1';       // satellite grids (data/sat): network first, cached copy when offline
const CHARTS = 'charts-v1'; // chart tiles viewed so far
const MAX_CHART_TILES = 4000;
const IMAGERY = 'imagery-v1'; // satellite / aerial photo tiles viewed so far (base map picker)
const MAX_IMAGERY_TILES = 3000;
const SHARP = 'sharp-v1';     // sharp chart files looked at so far (data/chart/); downloaded areas keep their own
const MAX_SHARP_FILES = 500;
const SHARP_GIVE_UP_MS = 180000; // a sharp chart file that has started to come: this long for all of it
const NET_WAIT_MS = 3500;   // weak signal: use the saved copy after this long
const NET_GIVE_UP_MS = 20000; // nothing saved and still no answer: give up so the app can say so
const SHELL_GIVE_UP_MS = 60000; // an app file in an update that started and then hangs: ask again after this
const TILE_WAIT_MS = 5000;    // a chart or photo tile that isn't saved: tell the map "not here" after this
const TILE_GIVE_UP_MS = 60000; // but keep asking this long, and save it for when the map asks again (js/chart-tiles.js)
const IMAGERY_HOSTS = new Set(['tiles.maps.eox.at', 'imagery.nationalmap.gov', 'gibs.earthdata.nasa.gov']);

const SHELL_FILES = [
  './',
  'index.html',
  'terms.html',
  'privacy.html',
  'css/app.css',
  'js/app.js',
  'js/a11y.js',
  'js/back.js',
  'js/resume.js',
  'js/rules-sheet.js',
  'js/phone-screen.js',
  'css/screens.css',
  'css/layouts.css',
  'js/layout-boot.js',
  'js/map-tabs.js',
  'js/geo.js',
  'js/depth.js',
  'js/bathy.js',
  'js/dangers.js',
  'js/relief.js',
  'js/depthband.js', 'js/map-chips.js',
  'js/map-ready.js',
  'js/chart-tiles.js', 'js/chart-backup.js',
  'js/chart-sharp.js', 'js/chart-draw.js', 'js/chart-tilefiles.js', 'js/chart-explain.js',
  'js/calm.js',
  'js/raster.js',
  'js/basemap.js',
  'js/satellite.js',
  'js/gapmap.js',
  'js/hotspots.js', 'js/hotspots-west.js',
  'js/hotspot-worker.js',
  'js/panel.js',
  'js/gpx.js',
  'js/dots.js',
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
  'js/inlets.js', 'js/leaving.js',
  'css/route.css',
  'css/satellite.css',
  'css/panel.css',
  'css/topspots.css',
  'js/topspots.js',
  'js/catchlog.js', 'js/tripshare.js', 'js/trip-format.js', 'js/reports-url.js',
  'js/floatplan.js',
  'js/checklist.js',
  'css/trip.css',
  'css/catchlog.css',
  'js/safety.js',
  'js/hotspot-engine.js',
  'js/survey.js',
  'js/foodweb.js',
  'js/fishguide.js',
  'js/fishcard.js',
  'js/more.js',
  'js/modifiers.js',
  'js/inshore.js',
  'js/inshore-model.js',
  'js/inshore-survey.js',
  'js/cobia-run.js',
  'js/moon.js',
  'js/solunar.js',
  'js/tidetable.js',
  'js/conditions.js',
  'js/closed-seasons.js',
  'js/closed-areas.js',
  'js/no-anchor.js',
  'js/motor-zones.js',
  'js/fishrules.js',
  'js/staterules.js',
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
  'js/fish-water.js',
  'js/fishrank-engine.js', 'js/box-limits.js', 'js/yourbox.js',
  'js/close-calls.js',
  'js/alsocaught.js',
  'js/score-scale.js',
  'js/tripprep.js',
  'js/dayplan.js', 'js/drive.js', 'js/drive-engine.js',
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
  'js/piers.js',
  'css/piers.css',
  'js/guides.js',
  'js/cards.js',
  'css/guides.css',
  'js/boathelp.js', 'css/boathelp.css',
  'css/rig-art.css',
  'js/watermask.js', 'js/west.js', 'js/baybottom.js',
  'js/offline.js',
  'js/install.js',
  'css/offline.css',
  'css/hotspots.css',
  'js/onwater.js',
  'js/forecast.js',
  'js/today.js',
  'js/tripbar.js',
  'js/tripwatch.js',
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
  'data/land.json', 'data/land-near.json',
  'data/structures.json',
  'data/structure_types.json',
  'data/depth.json',
  'data/depth.bin',
  'data/regulations.json',
  'data/closed-seasons.json',
  'data/closed-areas.json', 'data/motor-zones.json',
  'data/fish-rules.json',
  'data/hotspot-rules.json',
  'data/inshore-rules.json',
  'data/inshore-survey.json',
  'data/salinity-zones.json',
  'data/fish-waters.json',
  'data/fish-best-water.json',
  'data/reef-survey.json',
  'data/reef-fill.json',
  'data/food-web.json',
  'data/fish-guide.json',
  'data/shared-howto.json',
  'data/source-grades.json',
  'data/inshore/index.json',
  'data/ramps.json', 'data/launches.json',
  'data/angler-odds.json', 'data/most-wanted.json',
  'data/also-caught.json', 'data/two-fish.json',
  'data/ramps-sea.bin',
  'data/tackle.json',
  'data/long-trip.json',
  'data/piers.json',
  'data/rig-parts.json',
  'data/rig-premium.json',
  'data/rig-knots.json',
  'data/boat-help.json',
  'data/guides/index.json',
  'data/guides/live-bait.json',
  'data/guides/destin-offshore.json',
  'data/guides/fishing-styles.json',
  'data/guides/slow-pitch.json',
  'data/guides/jigging-styles.json',
  'data/guides/bottom-fishing.json',
  'data/guides/deep-dropping.json',
  'data/guides/trolling.json',
  'data/guides/kite-fishing.json',
  'data/guides/sailfish.json',
  'data/guides/marlin.json',
  'data/guides/grouper.json',
  'data/guides/fish-families.json',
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
    await saveShell();
    await saveCoreData();
    await self.skipWaiting();
  })());
});

// Every app file, or no update at all: one that didn't come makes the install fail, the browser throws this
// version away and the tablet keeps the old one, which still works offline. The files that did come stay, so the
// next try only needs the rest. (Until Dec 24 2026 missing files were let through: a weak-signal update deleted
// the good copy and the app would not open offline.)
async function saveShell() {
  const shell = await caches.open(SHELL);
  const save = async (u) => {
    if (await shell.match(u)) return;
    for (let i = 0; ; i++) {
      // cache: 'reload' skips the browser HTTP cache so an update never installs stale files
      try { await shell.add(new Request(u, { cache: 'reload', signal: AbortSignal.timeout?.(SHELL_GIVE_UP_MS) })); return; } catch (e) { if (i === 2) throw e; }
      await new Promise((r) => setTimeout(r, 1000 * (i + 1)));
    }
  };
  const failed = (await Promise.allSettled(SHELL_FILES.map(save))).filter((r) => r.status === 'rejected');
  if (failed.length) throw new Error(`${failed.length} app files did not download; keeping the version that works`);
}

// A data file that hangs must not hold up the update.
const getData = (u) => fetch(u, { cache: 'no-cache', signal: AbortSignal.timeout?.(SHELL_GIVE_UP_MS) });
// An update downloads only the data files that changed since they were saved here.
async function saveCoreData() {
  const data = await caches.open(DATA);
  await checkFiles({ force: true, refresh: false });
  const core = CORE_DATA.map((u) => new URL(u, self.location.href).href);
  await Promise.allSettled(core.map(async (u) => {
    if (!await isCurrent(data, u)) await saveData(data, u, await getData(u));
  }));
  await cacheWaterOutline(data);
}

// The water outline that clips color layers to water (data/water/, ~0.8 MB): all of it, so
// rivers and lagoons look right offline anywhere in Florida.
async function cacheWaterOutline(cache) {
  try {
    const at = (f) => new URL('data/water/' + f, self.location.href).href;
    const get = async (u) => { if (!await isCurrent(cache, u)) await saveData(cache, u, await getData(u)); };
    await get(at('index.json'));
    const idx = await (await cache.match(at('index.json'))).json();
    await Promise.allSettled([idx.coarse?.f, ...idx.tiles.map((t) => t.f)].filter(Boolean).map((f) => get(at(f))));
  } catch { /* optional: layers show unclipped without it */ }
}

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL, DATA, SAT, CHARTS, SHARP, IMAGERY]);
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
    event.respondWith(chartTile(req, event));
    return;
  }
  if (IMAGERY_HOSTS.has(url.hostname)) {
    event.respondWith(chartTile(req, event, IMAGERY, MAX_IMAGERY_TILES));
    return;
  }
  if (url.origin !== self.location.origin) return;

  if (url.pathname.includes('/data/sat/')) {
    // cache: 'no-store' = js/satellite.js asking "is there anything newer?": only a live answer will do,
    // never the saved copy. The page saves the files itself once it has the whole set.
    if (req.cache === 'no-store') { event.respondWith(fetch(req.url, { cache: 'no-cache', signal: req.signal })); return; }
    // cache: 'force-cache' = js/satellite.js opening with the set saved on this device; its live check follows
    event.respondWith(req.cache === 'force-cache' ? savedFirst(req, SAT, event) : networkFirst(req, SAT, event));
    return;
  }
  if (/\/data\/chart\/.+\.[0-9a-f]{8}\.(bin|json)$/.test(url.pathname)) {
    event.respondWith(sharpFile(req, event));
    return;
  }
  // cache: 'force-cache' = the sharp chart opening with its saved list of files (js/chart-tilefiles.js); it asks for a newer one itself
  if (req.cache === 'force-cache' && url.pathname.endsWith('/data/chart/index.json')) { event.respondWith(savedFirst(req, DATA, event)); return; }
  if (url.pathname.includes('/data/')) {
    event.respondWith(ALWAYS_ASK.test(url.pathname) ? networkFirst(req, DATA, event) : dataFile(req, event));
    return;
  }
  event.respondWith(appFile(req));
});

async function savedFirst(req, cacheName, event) {
  return (await (await caches.open(cacheName)).match(req.url, { ignoreSearch: true })) || networkFirst(req, cacheName, event);
}

// ---------------------------------------------------------------------------
// Data files that change only when we change them
// ---------------------------------------------------------------------------
// The site is published again every hour or so for new satellite pictures, and GitHub Pages then calls every file new.
// Asking the network first meant downloading over 2 MB of reefs, depths and rules again on most opens, and waiting for
// it. The deploy lists a fingerprint of each file (data/files.json, tools/data_files.py), so:
//   - fingerprint matches the saved copy: use the saved copy, no network
//   - it doesn't, or there is no list: network first, as for everything else
//   - the list itself is looked at once per open, behind the map; files that changed are saved for next time
// Closed areas and size, bag and season rules never take the short way.
const ALWAYS_ASK = /\/data\/(fish-rules|state-rules|closed-seasons|closed-areas|regulations|files|chart\/index)\.json$/;
// Relief pictures and depth tiles have a fingerprint in the name: a saved one is always right.
const NAMED = /\/data\/(west\/)?(relief|bathy)\/\w+_[0-9a-f]{6}\.(webp|bin)$/;
const LIST = new URL('data/files.json', self.location.href).href;
const SITE = new URL('./', self.location.href).href;
const MARK = 'X-Fingerprint';
const LIST_EVERY_MS = 10000;
let list = null, listAt = 0, listJob = null; // { 'data/contours.json': '3f9a2c41d0', ... }
const keyOf = (url) => decodeURIComponent(url.split('?')[0].slice(SITE.length));

async function fingerprint(buf) {
  const h = new Uint8Array(await crypto.subtle.digest('SHA-256', buf));
  return Array.from(h.subarray(0, 5), (b) => b.toString(16).padStart(2, '0')).join('');
}
/** Save a data file with the fingerprint of what actually arrived (the site can be mid-switch, so never trust the list). */
async function saveData(cache, url, res) {
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  const body = await res.arrayBuffer(), headers = new Headers(res.headers);
  headers.delete('Content-Encoding'); headers.delete('Content-Length'); // the body here is already unpacked
  headers.set(MARK, await fingerprint(body));
  await cache.put(url.split('?')[0], new Response(body, { headers }));
}
/** Is the saved copy the one in the list? A copy saved before Dec 25 2026 has no mark yet: work it out once. */
async function isCurrent(cache, url, hit) {
  const want = list?.[keyOf(url)];
  if (!want) return false;
  hit ||= await cache.match(url, { ignoreSearch: true });
  if (!hit) return false;
  if (hit.headers.has(MARK)) return hit.headers.get(MARK) === want;
  await saveData(cache, url, hit.clone());
  return (await cache.match(url)).headers.get(MARK) === want;
}
async function loadList() {
  if (!list) list = await (await caches.open(DATA)).match(LIST).then((r) => r?.json()).catch(() => null) || null;
  return list;
}
/** Look at the site's list; when it changed, download the saved files that are out of date. */
function checkFiles({ force = false, refresh = true } = {}) {
  if (listJob) return force ? listJob.then(() => checkFiles({ force, refresh })) : listJob;
  if (!force && Date.now() - listAt < LIST_EVERY_MS) return Promise.resolve();
  listAt = Date.now();
  listJob = (async () => {
    const old = await loadList();
    const res = await fetch(LIST, { cache: 'no-cache', signal: AbortSignal.timeout?.(NET_GIVE_UP_MS) });
    const cache = await caches.open(DATA);
    if (res.status === 404) { list = null; await cache.delete(LIST); return; } // a site without a list: network first
    if (!res.ok) return;
    const now = await res.clone().json();
    await cache.put(LIST, res);
    list = now;
    if (!refresh || !old) return;
    for (const f of Object.keys(now)) {
      if (now[f] === old[f] || f.startsWith('data/sat/')) continue;
      const url = SITE + f;
      if (await cache.match(url)) await getData(url).then((r) => saveData(cache, url, r)).catch(() => {}); // asked for again when it is next used
    }
  })().catch(() => {}).finally(() => { listJob = null; });
  return listJob;
}

async function dataFile(req, event) {
  const cache = await caches.open(DATA);
  if (NAMED.test(req.url)) return (await cache.match(req.url)) || networkFirst(req, DATA, event);
  const known = await loadList();
  // behind the map, and never before the files the map is waiting for
  event.waitUntil(new Promise((r) => { setTimeout(r, 3000); }).then(() => checkFiles()));
  if (known) {
    const hit = await cache.match(req.url, { ignoreSearch: true });
    if (hit && await isCurrent(cache, req.url, hit)) return hit;
  }
  return networkFirst(req, DATA, event);
}

// After one slow answer, the next requests use saved copies right away for a while (each one would
// otherwise wait NET_WAIT_MS again), still refreshing them in the background.
let slowUntil = 0;
async function networkFirst(req, cacheName, event) {
  const cache = await caches.open(cacheName);
  // data/sat files precached at install sit in DATA, not SAT: look in every cache
  const saved = async () => (await cache.match(req, { ignoreSearch: true })) || caches.match(req, { ignoreSearch: true });
  const started = Date.now();
  const net = fetch(req, { cache: 'no-cache' }).then((res) => {
    // storage full: still return the data
    if (res.ok) (cacheName === DATA ? saveData(cache, req.url, res.clone()) : cache.put(req, res.clone())).catch(() => {});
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

// App files come from this version's saved set and are never swapped one by one, so old and new code can't mix.
// New code arrives as a whole new version: the deploy puts a code made from the app files in VERSION (tools/stamp_sw.py).
async function appFile(req) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  try { return await fetch(req); } catch { /* offline */ }
  if (req.mode === 'navigate') {
    const index = await cache.match('index.html');
    if (index) return index;
  }
  return new Response('Offline', { status: 503 });
}

// Sharp chart files have a hash of their contents in the name: a saved one is always right, so never ask the network for it.
// No signal, and only the same place from before a chart update is saved: that one beats a hole in the chart. It is marked
// X-Older-Chart (js/chart-tilefiles.js reads that), and never given to an area download, which would save it as the new one.
const chartPlace = (url) => url.replace(/[0-9a-f]{8}\.(bin|json)$/, '');
async function sharpFile(req, event) {
  const hit = await caches.match(req.url);
  if (hit) return hit;
  // the area download (js/offline.js) saves it itself and has its own time limit
  if (req.cache === 'no-store' && !req.headers.has('range')) return fetch(req.url, { cache: 'no-store', signal: req.signal }).catch(() => new Response('', { status: 504 }));
  const older = await olderPiece(chartPlace(req.url));
  if (req.headers.has('range')) { // js/chart-tilefiles.js wants only the pieces on screen, and asks for the whole file afterwards
    const stop = new AbortController(), wait = setTimeout(() => stop.abort(), older ? NET_WAIT_MS : NET_GIVE_UP_MS);
    try { const res = await fetch(req, { signal: stop.signal }); return res.ok ? res : older || res; } catch { return older || new Response('', { status: 504 }); } finally { clearTimeout(wait); }
  }
  // no answer at all: give up soon. Once it is coming, the big files (1.6 MB) get time on a slow signal
  const ctrl = new AbortController();
  let timer = setTimeout(() => ctrl.abort(), older ? NET_WAIT_MS : NET_GIVE_UP_MS);
  try {
    const res = await fetch(req.url, { signal: ctrl.signal });
    clearTimeout(timer);
    if (res.ok) {
      timer = setTimeout(() => ctrl.abort(), SHARP_GIVE_UP_MS);
      const copy = res.clone();
      event.waitUntil(saveSharp(req.url, copy).catch(() => {}).finally(() => clearTimeout(timer)));
      return res;
    }
    if (res.status !== 404) return older || res;
  } catch { clearTimeout(timer); /* no signal */ }
  return older || new Response('', { status: 504 });
}
async function olderPiece(place) {
  for (const name of await caches.keys()) {
    if (name !== SHARP && !name.startsWith('area-')) continue;
    const c = await caches.open(name), old = (await c.keys()).find((k) => k.url.startsWith(place));
    if (old) return new Response(await (await c.match(old)).blob(), { headers: { 'X-Older-Chart': '1' } });
  }
  return null;
}
async function saveSharp(url, res) {
  // a wifi login page also answers "200 OK": keep only what the name promises (it starts with the SHA-1 of what is inside)
  const buf = await res.arrayBuffer(), sum = new Uint8Array(await crypto.subtle.digest('SHA-1', buf));
  if (!url.includes(`.${[...sum.slice(0, 4)].map((x) => x.toString(16).padStart(2, '0')).join('')}.`)) return;
  const c = await caches.open(SHARP);
  await c.put(url, new Response(buf, { headers: { 'Content-Type': res.headers.get('Content-Type') || 'application/octet-stream' } }));
  for (const k of await c.keys()) if (k.url !== url && k.url.startsWith(chartPlace(url))) await c.delete(k); // the one it replaces
  await trimCache(c, MAX_SHARP_FILES, /\/(0-0-0|zones)\./); // the whole-state piece and the zone notes always stay
}

// After a tile times out, tiles that aren't saved answer "not here" at once for a while: MapLibre asks for
// tiles 16 at a time, and slow ones hold up the rest. One tile per wave still tries the network. For the chart,
// js/chart-tiles.js asks again for each missing tile with cache: 'reload', and that request waits for the answer.
let tilesSlowUntil = 0, probing = false, lastTile = 0;

const tilesOnTheWay = new Map(); // address -> promise, so a tile is never asked for twice at the same time
const isPicture = (res) => res.ok && (res.headers.get('Content-Type') || '').startsWith('image/');

// When it is overloaded, NOAA's chart server answers with a see-through empty picture (seen Dec 24, for places that do
// have a chart). Real chart pieces are never see-through, so an empty one counts as "didn't come". Same test in js/offline.js.
async function isEmpty(blob) {
  if (blob.size > 1500) return false; // the empty ones are 363 and 1,125 bytes
  try {
    const g = new OffscreenCanvas(8, 8).getContext('2d');
    g.drawImage(await createImageBitmap(blob), 0, 0, 8, 8);
    return g.getImageData(0, 0, 8, 8).data.every((v) => v === 0);
  } catch { return false; } // can't look inside here: take it as it is
}
/** A saved piece, unless it is an error page or an empty picture saved by an earlier version. */
async function savedTile(url) {
  const hit = await caches.match(url);
  if (!hit || !isPicture(hit)) return null;
  return url.includes('/NOAAChartDisplay/') && await isEmpty(await hit.clone().blob()) ? null : hit;
}

// NOAA's chart server leaves about 4 in 10 requests hanging for 42 seconds and answers the others in a tenth of a second
// (measured Dec 24 2026: 15 of 36). A hanging one also takes up one of the few connections a browser opens to a server, so
// a handful of them stop the whole chart. So: give up early and ask again. The waits grow, for when it is really slow.
const TRY_MS = [2500, 2500, 2500, 6000, 15000, TILE_GIVE_UP_MS];
async function chartFromNet(req) {
  for (let i = 0; ; i++) {
    try {
      // no-store from the second try on: otherwise the browser may hold it back for the first one
      const res = await fetch(req, { ...(i && { cache: 'no-store' }), signal: AbortSignal.timeout(TRY_MS[i]) });
      return { res, body: await res.blob() }; // all of it, or this throws
    } catch (e) {
      if (e.name !== 'TimeoutError' || i === TRY_MS.length - 1) throw e; // no signal, or the server is down
    }
  }
}

function tileFromNet(req, cacheName, max) {
  const going = tilesOnTheWay.get(req.url);
  if (going) return going;
  const started = Date.now();
  const p = (async () => {
    const { res, body } = cacheName === CHARTS ? await chartFromNet(req)
      : await fetch(req, { signal: AbortSignal.timeout?.(TILE_GIVE_UP_MS) }).then(async (r) => ({ res: r, body: await r.blob() }));
    // the chart server sometimes answers 200 with an error page: never save that as if it were the chart
    if (!isPicture(res)) return new Response('', { status: 502 });
    if (cacheName === CHARTS && await isEmpty(body)) return new Response('', { status: 502 });
    lastTile = Date.now();
    if (Date.now() - started < TILE_WAIT_MS / 2) tilesSlowUntil = 0; // signal is back
    // storage full: still show the tile, just don't save it
    try { const cache = await caches.open(cacheName); await cache.put(req.url, new Response(body, { headers: res.headers })); trimCache(cache, max); } catch { /* quota */ }
    return new Response(body, { headers: { 'Content-Type': res.headers.get('Content-Type') } });
  })().finally(() => tilesOnTheWay.delete(req.url));
  tilesOnTheWay.set(req.url, p);
  return p;
}

// Areas saved before Dec 24 hold the plain chart picture, not the sharp one phones and tablets ask for now.
// It shows the same place at the same zoom, so it stands in when the sharp one can't be had.
async function smallChart(url) {
  const plain = url.replace('&WIDTH=512&HEIGHT=512&DPI=192&', '&WIDTH=256&HEIGHT=256&');
  return plain !== url ? savedTile(plain) : null;
}

async function chartTile(req, event, cacheName = CHARTS, max = MAX_CHART_TILES) {
  // area downloads (step 4) live in caches named area-*
  const hit = await savedTile(req.url);
  if (hit) return hit;
  const notHere = async () => (await smallChart(req.url)) || new Response('', { status: 504 });
  // a copy each: two requests can share one answer
  const net = () => { const p = tileFromNet(req, cacheName, max); return p.then((r) => r.clone()); };
  const patient = req.cache === 'reload';
  if (!patient && Date.now() < tilesSlowUntil) {
    if (!probing) { probing = true; event.waitUntil(net().catch(() => {}).finally(() => { probing = false; })); }
    return notHere();
  }
  const answer = net();
  event.waitUntil(answer.catch(() => {})); // finish and save it even if the map stopped waiting
  let timer;
  try {
    const res = patient ? await answer
      : await Promise.race([answer, new Promise((_, no) => { timer = setTimeout(no, TILE_WAIT_MS, new Error('slow')); })]);
    return res.ok ? res : (await smallChart(req.url)) || res;
  } catch {
    // others are still coming in: only this piece is late, so keep asking for the rest
    if (!patient && Date.now() - lastTile > TILE_WAIT_MS) tilesSlowUntil = Date.now() + 30000;
    return patient ? new Response('', { status: 504 }) : notHere();
  } finally {
    clearTimeout(timer);
  }
}

let trimming = false;
async function trimCache(cache, max, keep) {
  if (trimming) return;
  trimming = true;
  try {
    const keys = (await cache.keys()).filter((k) => !keep?.test(k.url));
    for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
  } finally {
    trimming = false;
  }
}
