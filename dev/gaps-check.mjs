// Cloud gaps layer and the water temp label at the top of the map: node dev/gaps-check.mjs [--root dir]
// First the gap math on small made-up grids, then the app in a browser with a made-up satellite picture. Needs Playwright.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { gapCells, gapLabels, gapStats } from '../js/gapmap.js';

const i = process.argv.indexOf('--root'), ROOT = i > 0 ? process.argv[i + 1] : '.';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

// ---- gap math: 20 x 20, clear on the left, 30 h patch on the right, one lone speck, land in a corner ----
{
  const W = 20, age = new Uint8Array(W * W);
  for (let y = 0; y < W; y++) for (let x = 10; x < W; x++) age[y * W + x] = 30;
  age[5 * W + 3] = 40; age[0] = 255;
  const c = gapCells(age, W, W);
  ok(c[5 * W + 15] === 2 && c[5 * W + 8] === 0, 'a 30 h reading is a 1-2 day gap, fresh water is not');
  ok(c[5 * W + 3] === 0 && c[0] === 0, 'lone specks and land are left out');
  ok(gapCells(age, W, W, { pictureH: 20 })[5 * W + 15] === 3, 'the band counts the age of the picture too (30 + 20 h = over 2 days)');
  ok(gapCells(age, W, W, { over: 35 })[5 * W + 15] === 0, 'readings inside the fresh window are not gaps');
  const l = gapLabels(c, age, W, W, { pictureH: 2 });
  ok(l.length === 1 && l[0].ageH === 32 && l[0].x > 12 && l[0].x < 17, 'one label, in the middle of the patch, with its age now');
  const s = gapStats(age);
  ok(Math.abs(s.share - 201 / 399) < 1e-9 && s.newest === 30 && s.oldest === 40 && s.median === 30, 'share and ages of the fill');
  ok(gapStats(new Uint8Array(9)).share === 0 && gapStats(new Uint8Array(9).fill(255)).share === 0, 'no gaps or no data: 0');
}

// ---- the app ----
const { chromium } = createRequire(import.meta.url)('playwright');
const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 101, height: 81, step: 0.1 };
/** A picture `ageH` hours old; `cloud` = share of each row (from the east) filled with readings `fill` h older. */
function sat({ ageH, cloud, fill }) {
  const time = new Date(Date.now() - ageH * 3600e3).toISOString(), n = G.width * G.height;
  const sst = Buffer.alloc(n * 2), age = Buffer.alloc(n);
  for (let k = 0; k < n; k++) { sst.writeUInt16LE(7000, k * 2); if (k % G.width >= G.width * (1 - cloud)) age[k] = fill; }
  return { 'sst_latest.bin': sst, 'sst_latest_age.bin': age,
    'manifest.json': JSON.stringify({ generated: new Date(Date.now() - 60000).toISOString(), grids: { sst: G, chl: G }, errors: [], products: {
      sst_latest: { items: [{ date: time.slice(0, 10), time, file: 'sst_latest.bin', age: 'sst_latest_age.bin' }] } } }) };
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
// no outside servers: a slow NOAA chart server used to hold up the map, and these checks with it
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
async function open(viewport, files) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => {
    localStorage.setItem('hotspot.calm.v1', '1'); if (!localStorage.getItem('hotspot.sat.v1')) localStorage.setItem('hotspot.sat.v1', JSON.stringify({ v: 2, sst: { on: true } })); // water temp on, as if switched on before
    localStorage.setItem('hotspot.tour.v1', 'done');
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
  });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/data/sat/**', (r) => { const b = files[new URL(r.request().url()).pathname.split('/').pop()]; return b ? r.fulfill({ body: b }) : r.fulfill({ status: 404 }); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForSelector('.sat-badge-main', { state: 'attached', timeout: 30000 });
  return { page, errors };
}
const text = (page) => page.evaluate(() => document.querySelector('#sat-badge').innerText.replace(/\s+/g, ' '));
const agree = (page) => page.locator('button:has-text("I agree")').first().click({ timeout: 8000 });
const chip = (page) => page.waitForFunction(() => /^Water temp/.test(document.querySelector('.sat-badge-main .sat-long')?.textContent || ''), null, { timeout: 20000 });
const layerOn = (page) => page.evaluate(() => { const m = window.hotspot.map; return !!m.getLayer('sat-gaps') && m.getLayoutProperty('sat-gaps', 'visibility') !== 'none'; });

async function tablet() {
  const { page, errors } = await open({ width: 1280, height: 800 }, sat({ ageH: 2, cloud: 0.3, fill: 30 }));
  await page.waitForTimeout(7500);
  ok(/^Water temp 2 h old/.test(await text(page)), 'the full line waits while the start screen covers it');
  await agree(page);
  await page.waitForTimeout(2000);
  ok(/^Water temp 2 h old/.test(await text(page)), 'then it shows in full');
  await chip(page);
  ok(/Water temp 2 h old/.test(await text(page)), 'and slides in to a small button that keeps the age');
  await page.click('.sat-badge-main');
  const t = await text(page);
  ok(/Newest picture 2 h old/.test(t) && /(29|30)% of the water, filled with readings 32 h old/.test(t), `tap opens the box (${t.slice(0, 110)})`);
  ok(/can't read water temp through clouds/.test(t), 'and says why: clouds');
  ok(!(await layerOn(page)), 'cloud gaps are off to start');
  await page.click('.sat-pop-switch');
  await page.waitForFunction(() => window.hotspot.map.getLayer('sat-gaps-age'));
  ok(await layerOn(page), 'the switch turns the gaps on');
  await page.click('#btn-layers');
  const row = page.locator('#layers-panel label:has-text("Cloud gaps") input[type=checkbox]').first();
  ok(await row.isChecked(), 'the row in Layers agrees');
  await row.uncheck();
  ok(!(await layerOn(page)), 'turning it off in Layers hides the gaps');
  await page.click('#layers-panel .close-btn');
  if (!(await page.locator('.sat-pop-x').count())) await page.click('.sat-badge-main');
  ok(!(await page.locator('.sat-pop-switch input').isChecked()), 'and the switch in the box agrees');
  await page.waitForTimeout(7000);
  ok(await page.locator('.sat-pop-x').count() === 1, 'the open box stays until you close it');
  await page.click('.sat-pop-x');
  ok(/^Water temp 2 h old/.test(await text(page)), 'X folds it back to the button');
  ok(!errors.length, `no page errors ${errors.join('; ')}`);
}
async function cloudy() {
  const { page } = await open({ width: 1280, height: 800 }, sat({ ageH: 2, cloud: 0.9, fill: 50 }));
  await agree(page); await chip(page);
  ok(/about 2 days old · clouds/.test(await text(page)), 'mostly cloud: the button gives the age of the older readings');
  ok(await page.evaluate(() => document.querySelector('#sat-badge').classList.contains('is-old')), 'and turns amber');
}
async function clear() {
  const { page } = await open({ width: 1280, height: 800 }, sat({ ageH: 2, cloud: 0, fill: 0 }));
  await agree(page); await chip(page); await page.click('.sat-badge-main');
  const t = await text(page);
  ok(/Almost none/.test(t) && !/cloud(s|y spots)/i.test(t.replace('Cloud gaps', '').replace('Show cloud gaps', '')), 'a clear day: no cloud note');
}
async function phone() {
  const { page, errors } = await open({ width: 390, height: 844 }, sat({ ageH: 26, cloud: 0.3, fill: 30 }));
  await agree(page);
  await page.waitForTimeout(7000);
  ok(/Temp 26 h/.test(await text(page)) && await page.locator('.sat-badge-refresh').isVisible(), 'phone: old picture keeps its age and Refresh on the button');
  await page.click('.sat-badge-main');
  const fit = () => page.evaluate(() => { const r = document.querySelector('#sat-badge').getBoundingClientRect(), x = document.querySelector('.sat-pop-x').getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && x.width >= 44 && x.height >= 44; });
  ok(await fit(), 'phone: the box fits and X is at least 44 px');
  await page.click('.sat-pop-switch');
  await page.mouse.click(300, 620);
  await page.waitForSelector('#info-sheet:not([hidden])');
  await page.waitForTimeout(2500);
  const clash = await page.evaluate(() => { const b = document.querySelector('#sat-badge'), a = b.getBoundingClientRect(), c = document.querySelector('#info-sheet').getBoundingClientRect(); return b.classList.contains('is-open') && a.bottom > c.top; });
  ok(!clash, 'phone: the box folds when the tap card would cover it');
  ok(!errors.length, `phone: no page errors ${errors.join('; ')}`);
}
await Promise.all([tablet(), cloudy(), clear(), phone()].map((p) => p.catch((e) => ok(false, e.message))));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
