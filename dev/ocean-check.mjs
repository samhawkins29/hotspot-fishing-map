// Currents and Sea surface height: node dev/ocean-check.mjs [--root dir]
// First the math on made-up grids, then the two layers in a browser with made-up data. Needs Playwright.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { currentAt, heightAt, arrowFeatures, dayChoices, easternDate, noArrows } from '../js/ocean.js';
import { satFiles } from '../js/offline.js';

const i = process.argv.indexOf('--root'), ROOT = i > 0 ? process.argv[i + 1] : '.';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 126, height: 101 }, N = G.width * G.height;
/** Everywhere the same current (cm/s) with one blank column block, and a height that climbs to the east. */
const cur = (u, v) => ({ grid: G, u: Array.from({ length: N }, (_, k) => (k % G.width < 10 ? null : u)), v: Array.from({ length: N }, (_, k) => (k % G.width < 10 ? null : v)) });
const hgt = (perCell) => ({ grid: G, in: Array.from({ length: N }, (_, k) => (k % G.width < 10 ? null : (k % G.width) * perCell)),
  features: [{ type: 'Feature', properties: { kind: 'line', in: 4 }, geometry: { type: 'LineString', coordinates: [[-80, 29], [-80, 31]] } },
    { type: 'Feature', properties: { kind: 'high', in: 12 }, geometry: { type: 'Point', coordinates: [-79.5, 30] } }] });

{
  const e = currentAt(cur(100, 0), -80, 30), n = currentAt(cur(0, 51.444), -80, 30), sw = currentAt(cur(-30, -30), -80, 30);
  ok(Math.abs(e.kt - 1.94) < 0.01 && e.brg === 90, '1 m/s to the east reads 1.94 kt toward 090');
  ok(Math.abs(n.kt - 1) < 0.001 && n.brg === 0, '0.51 m/s to the north reads 1.0 kt toward 000');
  ok(Math.round(sw.brg) === 225, 'south-west flow reads 225');
  ok(currentAt(cur(100, 0), -88.4, 30) === null && currentAt(cur(100, 0), -70, 30) === null && currentAt(null, -80, 30) === null, 'blank water, off the map and no data: null');
  ok(arrowFeatures(cur(10, 0)).length === 0, 'no arrows under 0.3 kt');
  const a = arrowFeatures(cur(0, 100));
  ok(a.length === (G.width - 10) * G.height && a.every((f) => f.properties.brg === 0 && f.properties.kt === 1.9), 'one arrow per cell with water');
  const far = a.filter((f) => f.properties.z === 0).length;
  ok(far > 100 && far < 250, `zoomed out only a few arrows show (${far})`);
  const box = [-81, 29, -79, 31];
  ok(noArrows(a, box, 8) === '' && /under 0\.3 kt/.test(noArrows([], box, 8)) && /under 0\.3 kt/.test(noArrows(a, [-70, 29, -69, 31], 8)), 'no arrows on screen: it says why');
  ok(/Zoom in/.test(noArrows(a.filter((f) => f.properties.z === 9), box, 8)) && noArrows(a.filter((f) => f.properties.z === 9), box, 9.2) === '', 'arrows that only show closer in: it says to zoom in');
  const s = heightAt(hgt(20), -80, 30), flat = heightAt(hgt(0), -80, 30); // 2 in per cell, 0.08 degree = 4.2 nm at 30N
  ok(Math.abs(s.slope - 2 / (4.8 * Math.cos(Math.PI / 6))) < 0.01 && flat.slope === 0, 'slope is inches per nm');
  const items = ['2026-12-23', '2026-12-24', '2026-12-25'].map((date) => ({ date, file: `currents_${date}.json` }));
  ok(dayChoices(items, '2026-12-23')[0].label === 'Today' && dayChoices(items, '2026-12-24').length === 2, 'days start at today; past days drop off');
  ok(dayChoices(items, '2026-12-28').length === 1 && dayChoices(items, '2026-12-28')[0].old, 'when every day is past, the last one is kept and marked old');
  ok(dayChoices(undefined, '2026-12-23').length === 0, 'no data: no days');
  ok(easternDate(new Date('2026-12-24T03:00:00Z')) === '2026-12-23', '10 PM Eastern is still the same day');
  const m = { products: { currents: { items }, height: { items: items.map((x) => ({ ...x, file: x.file.replace('currents', 'height') })) } } };
  ok(satFiles(m, { latestOnly: true }).length === 6, 'the offline pack saves all three days of both layers');
}

const day = (n) => easternDate(new Date(Date.now() + n * 864e5));
const files = {}, items = { currents: [], height: [] };
for (const n of [0, 1, 2]) for (const [id, d] of [['currents', cur(0, 51.444 * (n + 1))], ['height', hgt(20)]]) {
  const file = `${id}_${day(n).replaceAll('-', '')}.json`;
  files[file] = JSON.stringify(d); items[id].push({ date: day(n), file });
}
const manifest = (it) => JSON.stringify({ generated: new Date().toISOString(), grids: { sst: G, chl: G }, errors: [],
  products: { currents: { run: day(0), items: it.currents }, height: { run: day(0), items: it.height } } });
files['manifest.json'] = manifest(items);

const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  let body;
  try { body = await readFile(join(ROOT, p)); } catch { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(body);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch();
async function open(sat) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hotspot.tour.v1', 'done');
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
  });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await page.route('**/data/sat/**', (r) => { const b = sat[new URL(r.request().url()).pathname.split('/').pop()]; return b ? r.fulfill({ body: b }) : r.fulfill({ status: 404 }); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.ocean && window.hotspot.getHotspots(), null, { timeout: 40000 });
  await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => /agree/i.test(b.textContent))?.click(); window.hotspot.map.jumpTo({ center: [-80, 30], zoom: 8 }); });
  await page.click('#btn-layers');
  ok(await page.locator('.sp-item[data-id="currents"] .sp-toggle').isVisible(), 'Currents is in view as soon as Layers opens, nothing to unfold');
  for (const id of ['water', 'map']) { const h = page.locator(`.sp-section[data-sid="${id}"] .sp-head[aria-expanded="false"]`); if (await h.count()) await h.click(); } // these groups start folded
  return { ctx, page, errors };
}
const row = (id) => `.sp-item[data-id="${id}"]`;
const vis = (page, id) => page.evaluate((x) => { const m = window.hotspot.map; return !!m.getLayer(x) && m.getLayoutProperty(x, 'visibility') !== 'none'; }, id);
const rows = (page) => page.evaluate(() => window.hotspot.ocean.tapRows(-80, 30, 500));
const flip = (page, id) => page.click(`${row(id)} .sp-toggle`);

try {
  const { ctx, page, errors } = await open(files);
  ok(!(await vis(page, 'cur-arrow')) && !(await vis(page, 'ssh-line')) && (await rows(page)) === '', 'both layers start off');
  await flip(page, 'currents');
  await page.waitForFunction(() => window.hotspot.ocean.currentsShown);
  ok(await vis(page, 'cur-arrow') && !(await vis(page, 'ssh-line')), 'Currents on by itself');
  let t = await rows(page);
  ok(/1\.0 kt toward N \(000/.test(t) && !/Sea height/.test(t), 'tap card gives the current, not the height');
  const none = page.locator(`${row('currents')} .oc-none`);
  ok(await none.count() === 0, 'arrows on screen: no extra line');
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-88.2, 30], zoom: 11 })); // the blank strip
  await none.waitFor();
  ok(/No arrows here/.test(await none.textContent()), 'nothing to draw on this screen: the switch says why');
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-80, 30], zoom: 8 }));
  await none.waitFor({ state: 'detached' });
  await flip(page, 'height');
  await page.waitForFunction(() => window.hotspot.map.getLayer('ssh-line'));
  ok(/steep here/.test(await rows(page)), 'steep height is called out');
  await flip(page, 'currents');
  ok(!(await vis(page, 'cur-arrow')) && await vis(page, 'ssh-line'), 'Currents off leaves the height lines on');
  await flip(page, 'currents');
  await page.click(`${row('height')} [data-date="${day(1)}"]`);
  await page.waitForFunction(() => /2\.0 kt/.test(window.hotspot.ocean.tapRows(-80, 30, 500)));
  t = await rows(page);
  ok((t.match(/forecast for/g) || []).length === 2, 'picking tomorrow moves both layers and the card says so');
  await page.click(`${row('currents')} .sp-more`);
  ok(/Limits:/.test(await page.textContent(`${row('currents')} .sp-extra`)), 'the explanation is behind the ⋯ button');
  // a day that can't be loaded must not leave another day's arrows up
  delete files[items.currents[2].file];
  await page.click(`${row('currents')} [data-date="${day(2)}"]`);
  await page.waitForFunction(() => /Could not load/.test(document.querySelector('.sp-item[data-id="currents"] .oc-days').textContent));
  ok(!(await vis(page, 'cur-arrow')) && !/kt/.test(await rows(page)), "a day that won't load shows nothing, not the wrong day");
  await page.click(`${row('currents')} [data-date="${day(0)}"]`);
  await page.waitForFunction(() => window.hotspot.ocean.currentsShown);
  ok(/1\.0 kt/.test(await rows(page)), 'back to today works');
  ok(errors.length === 0, `no page errors ${errors.join('; ')}`);
  await ctx.close();

  const past = { ...files, 'manifest.json': manifest({ currents: [{ date: day(-4), file: items.currents[0].file }], height: [] }) };
  const o = await open(past);
  await flip(o.page, 'currents');
  await o.page.waitForFunction(() => window.hotspot.ocean.currentsShown);
  ok(/Out of date/.test(await o.page.textContent(`${row('currents')} .oc-days`)) && /out of date/.test(await rows(o.page)), 'old data is marked out of date in the panel and on the card');
  await flip(o.page, 'height');
  ok(/No data yet/.test(await o.page.textContent(`${row('height')} .oc-days`)), 'missing height data says so');
  ok(o.errors.length === 0, `no page errors ${o.errors.join('; ')}`);
} catch (e) { ok(false, e.message); }
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all good');
process.exit(fails ? 1 : 0);
