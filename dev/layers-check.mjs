// Layer order, one picture at a time, and the map views: node dev/layers-check.mjs   (docs/LAYERS.md, docs/VIEWS.md)
// First the rules in js/stack.js, then the app in a browser with every layer on. Needs Playwright.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { STACK, PICTURES, sortStack, unlisted, switchPicture, onePicture } from '../js/stack.js';
import { PRESET_VIEWS } from '../js/views.js';
import { calmOnce } from '../js/calm.js';
import { easternDate } from '../js/ocean.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

{
  const ids = STACK.flatMap(([, x]) => x);
  ok(new Set(ids).size === ids.length, 'every layer is listed once');
  ok(same(sortStack(['me-dot', 'hotspots', 'contours-line', 'chart', 'relief', 'sat-sst']), ['chart', 'sat-sst', 'relief', 'hotspots', 'contours-line', 'me-dot']), 'pictures, relief, fish colors, depth lines, boat');
  ok(same(sortStack(['me-dot', 'brand-new', 'structures-circle']), ['structures-circle', 'brand-new', 'me-dot']) && same(unlisted(['chart', 'brand-new']), ['brand-new']), 'a layer that is not listed yet still shows, under the boat');

  let s = switchPicture('chl', true, ['sst'], null);
  ok(s.show === 'chl' && s.memory.back === 'sst', 'water color takes over from water temp');
  s = switchPicture('depthshade', true, ['chl'], s.memory);
  ok(s.show === 'depthshade' && s.memory.back === 'sst', 'going on to bottom depth still remembers water temp');
  ok(switchPicture('depthshade', false, ['depthshade'], s.memory).show === 'sst', 'turning it off brings water temp back');
  s = switchPicture('sst', true, ['depthshade'], s.memory);
  ok(s.memory === null && switchPicture('sst', false, ['sst'], s.memory).show === null, 'then water temp off leaves none');
  ok(onePicture(['sst', 'chl']) === 'chl' && onePicture([]) === null, 'several on: the one somebody picked stays, not the default water temp');
  for (const p of PRESET_VIEWS) {
    const n = p.on.filter((id) => PICTURES.includes(id)).length;
    ok(n <= 1 && p.shows && p.why, `${p.id}: at most one picture, says what it shows and why`);
  }
}

{
  // js/calm.js: an update opens the map calm once, and keeps everything that is not a layer switch
  const m = new Map(Object.entries({
    'hotspot.settings.v1': { hc: true, layers: { relief: { on: true, opacity: 0.6 }, structures: { on: true, opacity: 1 }, contours: { on: false, opacity: 1 }, gpx: { on: true } } },
    'hotspot.sat.v1': { v: 2, daily: 'blend', sst: { on: true, opacity: 0.8 }, sarg: { on: true } }, 'hotspot.breaks.v1': { on: true, opacity: 1 },
    'hotspot.ocean.v1': { currents: { on: true, opacity: 1 }, height: { on: true } }, 'hotspot.views.active.v1': { id: 'reef' }, 'hotspot.views.v1': [{ id: 'v1', state: { layers: { sst: { on: true } } } }],
  }).map(([k, v]) => [k, JSON.stringify(v)]));
  const store = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }, get = (k) => JSON.parse(m.get(k) || 'null');
  const mine = m.get('hotspot.views.v1');
  ok(calmOnce(store) === true && get('hotspot.sat.v1').sst.on === false && get('hotspot.sat.v1').sarg.on === false && get('hotspot.breaks.v1').on === false && get('hotspot.ocean.v1').height.on === false && get('hotspot.settings.v1').layers.relief.on === false, 'calm: extra layers go off');
  ok(get('hotspot.settings.v1').layers.structures.on && get('hotspot.settings.v1').layers.contours.on && get('hotspot.settings.v1').layers.gpx.on, 'calm: depth lines, reefs and your spots are on');
  ok(get('hotspot.settings.v1').hc === true && get('hotspot.sat.v1').sst.opacity === 0.8 && get('hotspot.sat.v1').daily === 'blend' && m.get('hotspot.views.v1') === mine && !m.has('hotspot.views.active.v1'), 'calm: settings, opacity and saved views are kept');
  store.setItem('hotspot.breaks.v1', JSON.stringify({ on: true }));
  ok(calmOnce(store) === false && get('hotspot.breaks.v1').on === true, 'calm: only once, so what you turn on after stays on');
}

// made-up satellite files, so every layer has something to draw
const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 101, height: 81 }, N = G.width * G.height;
const u16 = (v) => { const b = Buffer.alloc(N * 2); for (let k = 0; k < N; k++) b.writeUInt16LE(v(k), k * 2); return b; };
const day = easternDate(), t = new Date(Date.now() - 2 * 3600e3).toISOString();
const line = (properties) => ({ type: 'Feature', properties, geometry: { type: 'LineString', coordinates: [[-80.5, 29], [-80, 31]] } });
const fc = (...features) => JSON.stringify({ type: 'FeatureCollection', features });
const files = (chlOn) => ({
  'sst.bin': u16(() => 7800), 'chl.bin': u16((k) => (chlOn || k % 10 === 0 ? 20000 : 0)), 'sarg.bin': Buffer.alloc(N, 60),
  'breaks.json': fc(line({ dT: 5, key: true })), 'gs.json': fc(line({ kind: 'edge', sharp: true, name: 'Gulf Stream' })),
  'cur.json': JSON.stringify({ grid: G, u: Array(N).fill(50), v: Array(N).fill(50) }), 'hgt.json': JSON.stringify({ grid: G, in: Array(N).fill(40), features: [line({ kind: 'line', in: 4 })] }),
  'bottom_latest.json': JSON.stringify({ time: t, grid: G, data: Buffer.alloc(N, 160).toString('base64') }),
  'manifest.json': JSON.stringify({ generated: t, grids: { sst: G, chl: G }, errors: [], products: {
    sst_latest: { items: [{ date: day, time: t, file: 'sst.bin' }] }, chl: { items: [{ date: day, time: t, file: 'chl.bin' }] },
    sargassum: { items: [{ date: day, from_date: day, time: t, file: 'sarg.bin', clear_pct: 60 }] },
    breaks: { items: [{ time: t, file: 'breaks.json' }] }, gulfstream: { items: [{ time: t, file: 'gs.json' }] },
    currents: { run: day, items: [{ date: day, file: 'cur.json' }] }, height: { run: day, items: [{ date: day, file: 'hgt.json' }] } } }),
});
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(join('.', p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch();
async function open(viewport, sat, storage = {}, more = {}) {
  const ctx = await browser.newContext({ ...more, viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript((s) => {
    if (localStorage.getItem('hotspot.tour.v1')) return; // a reload keeps what the app saved
    localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.calm.v1', '1'); // js/calm.js has its own check below
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, JSON.stringify(v));
  }, { 'hotspot.sat.v1': { v: 2, sst: { on: true } }, ...storage });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await page.route('**/data/sat/**', (r) => { const b = sat[new URL(r.request().url()).pathname.split('/').pop()]; return b ? r.fulfill({ body: b }) : r.fulfill({ status: 404 }); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await ready(page);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent))?.click());
  return { ctx, page, errors };
}
const ready = (page) => page.waitForFunction(() => window.hotspot?.ocean && window.hotspot.getHotspots() && window.hotspot.getInshore() && window.hotspot.viewState().layers['cobia-run'], null, { timeout: 40000 });
const on = (page) => page.evaluate((ids) => { const L = window.hotspot.viewState().layers; return ids.filter((id) => L[id]?.on); }, PICTURES);
const order = (page) => page.evaluate(() => window.hotspot.map.getLayersOrder());
// the groups below Most used and Fish start folded
const unfold = async (page) => { for (const id of ['water', 'map']) { const h = page.locator(`.sp-section[data-sid="${id}"] .sp-head[aria-expanded="false"]`); if (await h.count()) await h.click(); } };
// a view is on once its message shows; scoring the fish can take a second or two
const useView = async (page, id, how = 'usePreset') => {
  await page.evaluate(([x, h]) => { document.querySelector('.vw-toast').hidden = true; window.hotspot.views[h](x); }, [id, how]);
  await page.waitForFunction(() => !document.querySelector('.vw-toast').hidden, null, { timeout: 20000 });
};

// the switch must show dots at the zoom the app opens at, and try again if the file did not come
async function reefDots() {
  const { ctx, page, errors } = await open({ width: 1280, height: 800 }, files(true));
  const dots = () => page.evaluate(() => window.hotspot.map.queryRenderedFeatures({ layers: ['structures-circle'] }).length);
  await page.waitForTimeout(1500);
  const n = await dots(), z = await page.evaluate(() => window.hotspot.map.getZoom());
  ok(n > 20 && z < 9, `reef and wreck dots show when the app opens (${n} at zoom ${z.toFixed(1)})`);
  await ctx.close();
  const c2 = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  await c2.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const p2 = await c2.newPage();
  await p2.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  let down = true;
  await p2.route('**/data/structures.json', (r) => (down ? r.abort() : r.continue()));
  await p2.goto(`http://localhost:${server.address().port}/`);
  await p2.waitForFunction(() => window.hotspot?.map.getLayer('gpx-icon'), null, { timeout: 40000 });
  await p2.waitForTimeout(6000);
  await p2.evaluate(() => [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent))?.click());
  down = false;
  await p2.click('#btn-layers');
  const sw = p2.locator('#layers-panel .sp-item[data-id="structures"] input[type=checkbox]').first();
  const q = () => p2.evaluate(() => window.hotspot.map.queryRenderedFeatures({ layers: ['structures-circle'] }).length);
  const none = await q();
  await sw.uncheck(); await sw.check();
  await p2.waitForTimeout(3500);
  ok(none === 0 && (await q()) > 20, 'reef file failed at the start: turning the switch off and on loads it');
  ok(!errors.length, 'no page errors');
  await c2.close();
}

async function tablet() {
  const { ctx, page, errors } = await open({ width: 1280, height: 800 }, files(true));
  await page.evaluate(async () => {
    const m = window.hotspot.map, L = {};
    m.jumpTo({ center: [-80.3, 30], zoom: 8 });
    for (const id of Object.keys(window.hotspot.viewState().layers)) if (!['sst', 'chl', 'bottomtemp', 'depthshade'].includes(id)) L[id] = { on: true };
    await window.hotspot.applyViewState({ layers: L, species: ['wahoo', 'cobia'] });
    if (!m.getLayer('relief')) { m.addSource('relief', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }); m.addLayer({ id: 'relief', type: 'fill', source: 'relief' }); } // as a new file would
  });
  for (const id of PICTURES) { await page.evaluate((x) => window.hotspot.applyViewState({ layers: { [x]: { on: true } } }), id); await page.waitForTimeout(700); }
  const now = await order(page), missing = unlisted(now);
  ok(!missing.length, `every layer on the map has a place in js/stack.js${missing.length ? `: add ${missing.join(', ')}` : ` (${now.length} layers)`}`);
  ok(same(now, sortStack(now)), 'and is drawn in that place, whichever file added it');
  ok(['sat-sst', 'sat-chl', 'depthshade', 'bottom-temp', 'hotspots', 'gs-edge', 'cur-arrow', 'ssh-line', 'breaks-line', 'relief'].every((x) => now.includes(x)), 'the check really had them all on');

  const box = (id) => page.locator(`#layers-panel .sp-item[data-id="${id}"] input[type=checkbox]`).first();
  await page.evaluate(() => window.hotspot.applyViewState({ layers: { sst: { on: true } } }));
  const layers = async () => { await page.click('#btn-layers'); await unfold(page); };
  await layers();
  await box('chl').check();
  ok(same(await on(page), ['chl']) && !(await box('sst').isChecked()), 'Layers: water color on, water temp off by itself');
  await box('depthshade').check();
  ok(same(await on(page), ['depthshade']), 'bottom depth takes over from water color');
  await page.reload(); await ready(page); await page.waitForTimeout(800);
  await layers();
  ok(same(await on(page), ['depthshade']), 'still so after a restart');
  await box('depthshade').uncheck();
  ok(same(await on(page), ['sst']), 'off brings back the picture from the start');
  await box('sst').uncheck();
  ok(same(await on(page), []), 'and that one goes off for good');
  await box('sst').check();
  await page.click('#layers-panel .close-btn');

  const before = await page.evaluate(() => JSON.stringify(window.hotspot.viewState().layers));
  for (const p of PRESET_VIEWS) {
    await useView(page, p.id);
    const want = p.on.filter((id) => PICTURES.includes(id));
    ok(same(await on(page), want), `${p.id} view: ${want[0] || 'no picture'}`);
  }
  await useView(page, 'clean');
  ok(await page.evaluate(() => JSON.stringify(window.hotspot.viewState().layers)) === before, 'turning the last view off puts every layer back');
  ok(!errors.length, `no page errors ${errors.join(' | ')}`);
  await ctx.close();
}
async function firstOpen() {
  // a new install: the chart with depth lines, nothing colored over it, in the Day look even on a phone in dark mode
  const { ctx, page, errors } = await open({ width: 1280, height: 800 }, files(true), { 'hotspot.sat.v1': { v: 2 } }, { colorScheme: 'dark' });
  await page.waitForTimeout(800);
  const s = await page.evaluate(() => { const v = window.hotspot.viewState(), m = window.hotspot.map; return { on: Object.keys(v.layers).filter((id) => v.layers[id].on).sort(), look: document.documentElement.dataset.theme, under: m.getLayoutProperty('chart-under', 'visibility') !== 'none' }; });
  ok(same(s.on.filter((id) => id !== 'gpx' && id !== 'route' && id !== 'land'), ['contours', 'structures']), `opens calm: depth lines and reefs only (${s.on})`);
  ok(s.look === 'day' && s.under, `opens in the Day look (${s.look}), with plain land and water under the chart`);
  ok(!errors.length, `no page errors ${errors.join(' | ')}`);
  await ctx.close();
}
async function phone() {
  // a view saved before Dec 24, 2026 with two pictures on, and settings with two on
  const saved = [{ id: 'v1', name: 'Old one', state: { basemap: 'chart', overlay: 0, species: ['wahoo'], layers: { sst: { on: true, opacity: 0.8 }, chl: { on: true, opacity: 0.6 }, reefzones: { on: true, opacity: 0.8 } }, camera: { center: [-80, 29.5], zoom: 9 } } }];
  const { ctx, page, errors } = await open({ width: 393, height: 750 }, files(false), { 'hotspot.views.v1': saved, 'hotspot.settings.v1': { layers: { depthshade: { on: true, opacity: 0.7 } } } });
  ok(same(await on(page), ['depthshade']), 'old settings with bottom depth and water temp both on: bottom depth stays');
  await useView(page, 'v1', 'useSaved');
  const st = await page.evaluate(() => { const s = window.hotspot.viewState(); return { z: s.camera.zoom, sp: s.species, rz: s.layers.reefzones.on, op: s.layers.chl.opacity }; });
  ok(same(await on(page), ['chl']) && st.z === 9 && same(st.sp, ['wahoo']) && st.rz && st.op === 0.6, 'an old saved view opens: same place, fish, layers and opacity, one picture');
  await useView(page, 'mahi');
  ok(same(await on(page), ['sst']) && /Clouds hide the water color/.test(await page.textContent('.vw-toast')), 'mahi view under clouds: water temp stands in, and says so');
  ok(await page.evaluate(() => (document.getElementById('top-card')?.offsetHeight || 0) + (document.getElementById('route-card')?.offsetHeight || 0) < innerHeight / 2), 'phone: the cards leave at least half the screen for the map');
  ok(!errors.length, `no page errors ${errors.join(' | ')}`);
  await ctx.close();
}
await Promise.all([tablet(), phone(), firstOpen(), reefDots()]);
await browser.close();
server.close();
console.log(fails ? `\n${fails} check(s) failed` : '\nAll layer checks passed');
process.exit(fails ? 1 : 0);
