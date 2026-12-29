// The sharp chart (docs/SHARP-CHART.md): node dev/sharp-chart-check.mjs        Needs Playwright.
// Uses a small chart of Mayport kept in dev/sharp-chart/ (made with tools/chart/, --box), not the live one.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { chartLayers } from '../js/chart-draw.js';
import { fileFor, filesFor } from '../js/chart-tilefiles.js';
import { STACK, sortStack, unlisted } from '../js/stack.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// ---- the drawing rules that keep it safe
{
  const all = chartLayers('day'), least = chartLayers('day', ['depths', 'zones', 'extras']);
  const by = (list, id) => list.find((l) => l.id === id);
  for (const id of ['encm-danger', 'encm-buoy', 'encm-light']) ok(by(all, id).layout['icon-allow-overlap'] === true, `${id}: never hidden by other marks`);
  for (const id of ['enc-water', 'encm-contour', 'encm-danger', 'encm-danger-area', 'encm-danger-edge', 'encm-danger-line', 'encm-buoy', 'encm-light', 'encm-overhead', 'encm-shore', 'encm-bridge']) {
    ok(JSON.stringify(by(all, id)) === JSON.stringify(by(least, id)), `${id}: stays with every detail switched off`);
  }
  ok(JSON.stringify(by(all, 'encm-depth').layout['symbol-sort-key']) === '["get","ft"]', 'depth numbers: the shallowest is placed first');
  // US waters (IALA region B): CATLAM 1 green can, 2 red nun, 3 green over red can, 4 red over green nun
  const icon = JSON.stringify(by(all, 'encm-buoy').layout['icon-image']);
  ok(icon.includes('["get","CATLAM"],3]],"sc-can-GR"') && icon.includes('["get","CATLAM"],4]],"sc-nun-RG"'), 'marks where channels split: can with green on top, nun with red on top');
  // NOAA's service cuts words off at 30 letters ("wreck showing any portion of h"), so the drawing may only trust the harmless ones
  const haz = JSON.stringify(by(all, 'encm-danger').layout['icon-image']);
  ok(haz.split('"sc-wreck"').length === 2 && /"non-dangerous wreck \(test\)"[^\]]*\]\]\],\["!".{0,120}"sc-wreck","?\[?/.test(haz) && !haz.includes('wreck showing'), 'a wreck is drawn as a danger unless NOAA says it is harmless and it stays under water');
  const ids = all.map((l) => l.id);
  ok(new Set(ids).size === ids.length && !unlisted(ids).length, 'every chart layer has its place in the drawing order');
  const o = sortStack([...STACK.flatMap(([, x]) => x), ...ids]), at = (id) => o.indexOf(id);
  ok(at('enc-water') < at('sat-sst') && at('sat-sst') < at('encm-danger') && at('hotspots') < at('encm-danger') && at('encm-buoy') < at('route-pts') && at('encm-buoy') < at('me-dot'), 'shading under the colors, dangers over them, your route points and boat on top');
  ok(['encm-danger', 'encm-light', 'encm-buoy'].every((id) => at(id) > at('structures-label') && at(id) > at('piers-label')), 'our own reef, wreck and pier dots never cover a danger, light or buoy');
  ok(ids.filter((x) => x.startsWith('encm-')).every((x, i, a) => !i || at(a[i - 1]) < at(x)), 'chart layers keep their own order');
}
{
  const files = { '0-0-0': ['a', 1], '5-8-13': ['b', 1], '8-70-105': ['c', 1], '8-71-105': ['d', 1, 1], '11-561-841': ['e', 1] };
  ok(fileFor(files, 3, 1, 1) === '0-0-0' && fileFor(files, 7, 35, 52) === '5-8-13' && fileFor(files, 10, 281, 421) === '8-70-105', 'wide zooms find their file');
  ok(fileFor(files, 13, 2247, 3365) === '11-561-841' && fileFor(files, 13, 2280, 3365) === '8-71-105' && fileFor(files, 13, 0, 0) === null, 'close zooms: own file, or inside the wider one at sea');
}

// ---- the app
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
let chartThere = true;
const server = http.createServer(async (req, res) => {
  let p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  if (p.startsWith('data/chart/')) p = chartThere ? p.replace('data/chart/', 'dev/sharp-chart/') : 'nope';
  try { const b = await readFile(join('.', p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const base = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

async function open({ sw = 'block', settings, viewport = { width: 1280, height: 800 } } = {}) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: sw, reducedMotion: 'reduce' });
  const errors = [], noaa = [], asked = [];
  await ctx.route((u) => u.hostname !== 'localhost', (r) => {
    if (r.request().url().includes('NOAAChartDisplay')) { noaa.push(1); return r.fulfill({ contentType: 'image/png', body: PNG }); }
    return r.abort();
  });
  await ctx.addInitScript((s) => {
    if (localStorage.getItem('hotspot.tour.v1')) return;
    localStorage.setItem('hotspot.tour.v1', 'done');
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    if (s) localStorage.setItem('hotspot.settings.v1', JSON.stringify(s));
  }, settings);
  const page = await ctx.newPage();
  page.on('request', (r) => { if (r.url().includes('/data/chart/')) asked.push(r.url()); });
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base);
  await ready(page);
  await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent))?.click());
  return { ctx, page, errors, noaa, asked };
}
const ready = (page) => page.waitForFunction(() => window.hotspot?.map?.getLayer('chart') && window.hotspot.getHotspots?.(), null, { timeout: 40000 });
const shown = (page, id) => page.evaluate((x) => { const m = window.hotspot.map; return !!m.getLayer(x) && m.getLayoutProperty(x, 'visibility') !== 'none'; }, id);
const pick = async (page, sel) => { if (!await page.locator('#maps-menu').isVisible()) await page.click('#btn-maps'); await page.click(`#maps-menu ${sel}`); };
const drawn = (page) => page.waitForFunction(() => { const m = window.hotspot.map; return m.getLayer('enc-water') && m.isSourceLoaded('seachart') && m.queryRenderedFeatures({ layers: ['enc-water'] }).length > 0; }, null, { timeout: 20000 });
const SHARP = '[data-map="chart"][data-sharp="1"]', CLASSIC = '[data-map="chart"][data-sharp=""]';
const MAYPORT = { center: [-81.40, 30.395], zoom: 13 };

async function picking() {
  const { ctx, page, errors, noaa, asked } = await open({ settings: { basemap: { mode: 'chart', sharp: false, sharpFirst: true } } });
  await page.evaluate((c) => window.hotspot.map.jumpTo(c), MAYPORT);
  ok(await shown(page, 'chart') && !asked.length, 'NOAA chart picked: it shows, and nothing of the sharp chart is downloaded');
  await pick(page, SHARP);
  await drawn(page);
  ok(!await shown(page, 'chart') && !await shown(page, 'chart-under') && await shown(page, 'encm-danger'), 'Maps > Sharp chart: it shows, the picture chart and its stand-in are gone');
  const before = noaa.length;
  await page.evaluate(() => window.hotspot.map.jumpTo({ zoom: 14 }));
  await page.waitForTimeout(800);
  ok(noaa.length === before, 'and no more chart pictures are asked for');
  await page.evaluate((c) => window.hotspot.map.jumpTo(c), MAYPORT);
  const order = await page.evaluate(() => window.hotspot.map.getLayersOrder());
  ok(JSON.stringify(order) === JSON.stringify(sortStack(order)), 'every layer is drawn in its place');

  const marks = () => page.evaluate(() => window.hotspot.map.queryRenderedFeatures({ layers: ['encm-danger', 'encm-buoy'] }).length);
  const n = await marks();
  for (const d of ['depths', 'zones', 'extras']) await pick(page, `[data-detail="${d}"]`);
  await page.waitForTimeout(500);
  ok(n > 5 && await marks() === n && !await shown(page, 'encm-depth') && await shown(page, 'encm-buoy'), `details off: depth numbers gone, all ${n} dangers and buoys still there`);
  for (const theme of ['night', 'sun', 'day']) {
    await page.evaluate(async (t) => (await import('./js/theme.js')).setTheme(t), theme);
    await page.waitForTimeout(300);
    const c = await page.evaluate(() => window.hotspot.map.getPaintProperty('enc-land', 'fill-color'));
    ok(c === chartLayers(theme).find((l) => l.id === 'enc-land').paint['fill-color'], `${theme} look`);
  }

  await page.keyboard.press('Escape');
  const at = await page.evaluate(() => { const m = window.hotspot.map, f = m.queryRenderedFeatures({ layers: ['encm-buoy'] }).find((x) => x.properties.c === 'boylat' && x.properties.no); const p = m.project(f.geometry.coordinates); return { x: p.x, y: p.y, name: f.properties.OBJNAM, c: f.geometry.coordinates }; });
  await page.evaluate((c) => window.hotspot.map.jumpTo({ center: c }), at.c);
  await page.waitForTimeout(600);
  await page.mouse.click(640, 400);
  await page.waitForSelector('#info-body .sc-here', { timeout: 10000 });
  const card = await page.locator('#info-body .sc-here').innerText();
  ok(card.includes(at.name) && /You are inside/i.test(card) && /Not for navigation/i.test(card), `tap on ${at.name}: says what it is, and the zones, also with zones switched off`);

  await page.reload(); await ready(page); await page.waitForTimeout(500);
  await page.evaluate((c) => window.hotspot.map.jumpTo(c), MAYPORT);
  await drawn(page);
  ok(!await shown(page, 'chart') && !await shown(page, 'encm-depth'), 'still so after a restart');
  await page.evaluate(() => window.hotspot.applyViewState({ basemap: 'chart', layers: {} }));
  ok(!await shown(page, 'chart'), 'a map view with the chart keeps your kind of chart');
  await pick(page, CLASSIC);
  ok(await shown(page, 'chart') && !await shown(page, 'enc-water') && !await shown(page, 'encm-buoy'), 'back to the NOAA chart');
  ok(!errors.length, `no errors ${errors.join(' | ')}`);
  await ctx.close();
}

async function missing() {
  const { ctx, page, errors } = await open({ settings: { basemap: { mode: 'chart', sharp: true } } });
  await page.route('**/data/chart/**', (r) => r.fulfill({ status: 404 }));
  await page.reload(); await ready(page); await page.waitForTimeout(1500);
  ok(await shown(page, 'chart') && !await shown(page, 'enc-water') && !errors.length, 'sharp chart not to be had: the NOAA chart shows instead');
  await ctx.close();
}

async function offline() {
  const { ctx, page, errors } = await open({ sw: 'allow', settings: { basemap: { mode: 'chart', sharp: true } } });
  await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
  await page.evaluate((c) => window.hotspot.map.jumpTo(c), { ...MAYPORT, zoom: 11 });
  await drawn(page);
  await page.click('#btn-plan'); await page.click('#plan-more summary'); await page.click('#tm-offline');
  await page.click('[data-off-go-dl]');
  await page.waitForFunction(() => /^Saved/.test(document.querySelector('#offline-sheet [role=status]')?.textContent || ''), null, { timeout: 40000 });
  const area = await page.evaluate(async () => { const n = (await caches.keys()).filter((k) => k.startsWith('area-')); return (await (await caches.open(n[0])).keys()).map((r) => new URL(r.url).pathname.split('/').pop()); });
  ok(area.length > 1 && area.every((f) => /\.[0-9a-f]{8}\.(bin|json)$/.test(f)), `Download this area saves the sharp chart (${area.length} files)`);
  await page.evaluate(async () => { await caches.delete('sharp-v1'); });
  await ctx.setOffline(true); chartThere = false;
  await page.reload(); await ready(page);
  await page.evaluate((c) => window.hotspot.map.jumpTo(c), MAYPORT);
  await drawn(page);
  ok(true, 'with no signal the downloaded area draws, zoomed in too');
  const old = await page.evaluate(async () => { const c = await caches.open((await caches.keys()).find((k) => k.startsWith('area-'))); const f = (await c.keys()).find((r) => r.url.endsWith('.bin')).url; const r = await fetch(f.replace(/[0-9a-f]{8}\.bin$/, '00000000.bin')); return r.ok; });
  ok(old, 'after a chart update, the older saved piece still shows until the new one is there');
  // a place that isn't saved must never look like open water
  const hole = () => page.evaluate(() => { const m = window.hotspot.map, p = document.querySelector('.chart-hole'); return `${p && !p.hidden ? p.textContent : ''}|${m.getLayer('chart-hole') && m.getLayoutProperty('chart-hole', 'visibility') !== 'none' ? 'grey' : ''}`; });
  ok(await hole() === '|', 'a saved place: no message');
  await page.evaluate(async () => { for (const k of await caches.keys()) if (/^(area-|sharp-)/.test(k)) await caches.delete(k); });
  await page.reload(); await ready(page);
  await page.evaluate((c) => window.hotspot.map.jumpTo(c), MAYPORT);
  await page.waitForFunction(() => { const p = document.querySelector('.chart-hole'); return p && !p.hidden && !p.textContent.startsWith('Chart loading'); }, null, { timeout: 15000 }).catch(() => {});
  ok(await hole() === 'Chart not saved for this spot and zoom|grey', `not saved, no signal: it says so, on grey instead of water blue (${await hole()})`);
  await pick(page, CLASSIC); await page.waitForTimeout(600);
  ok(await hole() === '|', 'and that goes away with the NOAA chart'); // which has its own message
  await pick(page, SHARP); await page.keyboard.press('Escape');
  chartThere = true; await ctx.setOffline(false);
  await drawn(page); await page.waitForFunction(() => document.querySelector('.chart-hole').hidden, null, { timeout: 15000 });
  ok(await hole() === '|', 'signal back: the chart comes by itself and the message goes');
  // a piece asked for again counts as drawable before it is there (js/chart-tiles.js crashed on that): this chart must take it
  const empty = await page.evaluate(async () => {
    const m = window.hotspot.map, tm = m.style.tileManagers.seachart, all = tm._inViewTiles, t = all.getTileById(tm.getRenderableIds()[0]);
    const kept = { state: t.state, buckets: t.buckets, latestFeatureIndex: t.latestFeatureIndex };
    Object.assign(t, { state: 'expired', buckets: {}, latestFeatureIndex: undefined });
    let frames = 0; const f = () => frames++; m.on('render', f);
    for (let i = 0; i < 15; i++) { m.triggerRepaint(); await new Promise((r) => setTimeout(r, 60)); }
    m.off('render', f); Object.assign(t, kept); return frames;
  });
  ok(empty > 5 && !errors.length, `a piece still on its way does not stop the map (${empty} frames) ${[...new Set(errors)].join(' | ')}`);
  await ctx.close();
}

try { await Promise.all([picking(), missing()]); /* last: it makes the server lose the chart */ await offline(); } catch (e) { ok(false, e.message.split('\n')[0]); }
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all good');
process.exit(fails ? 1 : 0);
