// A NOAA chart server that never answers must not hold up the other layers. node dev/chart-wait-check.mjs [--root dir]
// First visit (no service worker) and a second visit (service worker). Needs Playwright.
import http from 'node:http';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = process.argv.indexOf('--root'), ROOT = at > 0 ? process.argv[at + 1] : '.';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
const LIMIT_S = 10;
let fails = 0, asked = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const port = (s) => new Promise((r) => { s.listen(0, '127.0.0.1', () => r(s.address().port)); });
const app = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
// stands in for every outside server: takes the connection and never answers
const dead = http.createServer(() => {}).on('connect', () => {});
const url = `http://localhost:${await port(app)}/`, proxy = { server: `http://127.0.0.1:${await port(dead)}`, bypass: 'localhost' };
const dir = await mkdtemp(join(tmpdir(), 'chartwait-'));
const ctx = await chromium.launchPersistentContext(dir, { proxy, viewport: { width: 1280, height: 800 } });
await ctx.addInitScript(() => {
  localStorage.setItem('hotspot.tour.v1', 'done');
  if (!localStorage.getItem('hotspot.settings.v1')) localStorage.setItem('hotspot.settings.v1', JSON.stringify({ basemap: { mode: 'chart', sharp: false, sharpFirst: true } })); // the NOAA chart, picked
});
for (const visit of ['first visit', 'second visit']) {
  const page = await ctx.newPage(), start = Date.now(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  asked = 0;
  page.on('request', (r) => { if (/charttools/.test(r.url())) asked++; });
  await page.goto(url);
  const sw = await page.evaluate(() => !!navigator.serviceWorker.controller);
  ok(sw === (visit === 'second visit'), `${visit}: service worker ${sw ? 'on' : 'not yet on'}`);
  const up = await page.waitForFunction(() => document.querySelectorAll('#layer-list label.sp-toggle').length > 5 && window.hotspot.getHotspots?.(), null, { timeout: 40000 }).then(() => true, () => false);
  const s = (Date.now() - start) / 1000;
  await page.locator('button:has-text("I agree")').first().click().catch(() => {});
  if (up) { // a layer drawn on the device, switched on while the chart hangs
    await page.evaluate(() => document.querySelector('.sp-section[data-sid="map"] .sp-head[aria-expanded="false"]')?.click()); // starts folded
    await page.evaluate(() => [...document.querySelectorAll('#layer-list label.sp-toggle')].find((l) => /Bottom depth/.test(l.textContent)).querySelector('input').click());
    const drawn = await page.waitForFunction(() => window.hotspot.map.getLayer('depthshade') && window.hotspot.map.isSourceLoaded('depthshade'), null, { timeout: 15000 }).then(() => true, () => false);
    ok(drawn, `${visit}: Bottom depth draws while the chart hangs`);
  }
  ok(up && s < LIMIT_S, `${visit}: hot spots and the other layers start ${up ? `after ${s.toFixed(1)} s` : 'never'} with no answer from the chart server`);
  ok(asked > 0, `${visit}: the chart was asked for`);
  const blank = await page.evaluate(async () => {
    const { BLANK_TILE } = await import('./js/map-ready.js'), img = new Image();
    img.src = BLANK_TILE; await img.decode();
    const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d');
    g.drawImage(img, 0, 0); return g.getImageData(0, 0, 1, 1).data[3];
  });
  ok(blank === 0, `${visit}: the stand-in chart picture is see-through, so it can't tint the map (${blank})`);
  ok(await page.locator('.chart-wait:not([hidden])').first().isVisible(), `${visit}: a note says the chart is loading`);
  ok(!errors.length, `${visit}: no page errors ${errors.join('; ')}`);
  if (!sw) await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForTimeout(1500);
  if (sw) for (const [name, width, height] of [['phone', 393, 760], ['upright tablet', 800, 1280], ['tablet', 1280, 800]]) {
    // the fish cards, the route card and the Go To bar must not hide the note
    await page.setViewportSize({ width, height });
    for (const step of ['wahoo view', 'Go To on']) {
      if (step === 'wahoo view') await page.evaluate(() => window.hotspot.views.usePreset('wahoo'));
      else {
        await page.evaluate(() => { const m = window.hotspot.map, lngLat = { lng: -80.6, lat: 30.2 }; m.fire('click', { point: m.project(lngLat), lngLat }); });
        await page.locator('#info-sheet button:has-text("Go to")').first().click({ timeout: 15000 });
      }
      await page.waitForTimeout(3000);
      const seen = await page.evaluate(() => {
        const el = document.querySelector('.chart-wait:not([hidden])'), r = el.getBoundingClientRect(); el.style.pointerEvents = 'auto';
        const at = [.02, .25, .5, .75, .98].map((f) => document.elementFromPoint(r.left + r.width * f, r.top + r.height / 2)); el.style.pointerEvents = '';
        return { covered: at.filter((x) => x !== el).map((x) => x?.id || x?.className || 'off screen'), on: r.height > 0 && r.left >= 0 && r.right <= innerWidth };
      });
      ok(seen.on && !seen.covered.length, `${name}, ${step}: nothing covers the chart note ${seen.covered.join(', ')}`);
    }
    await page.locator('#goto-bar .onw-stop').click();
  }
  if (sw) { // with GPS on, the note must stay off the Man overboard button, large text too
    await ctx.grantPermissions(['geolocation']);
    await ctx.setGeolocation({ latitude: 30.38, longitude: -81.2 });
    await page.evaluate(() => document.getElementById('btn-gps').click());
    await page.locator('#mob-quick').waitFor({ timeout: 15000 });
    for (const [width, height] of [[393, 760], [360, 640], [760, 393], [800, 1280], [1280, 800]]) for (const px of [16, 24]) {
      await page.setViewportSize({ width, height });
      await page.evaluate((v) => { document.documentElement.style.fontSize = v; }, px === 16 ? '' : `${px}px`);
      await page.waitForTimeout(1500);
      const r = await page.evaluate(() => {
        const a = document.querySelector('.chart-wait:not([hidden])').getBoundingClientRect(), b = document.getElementById('mob-quick').getBoundingClientRect();
        return { shown: a.height > 0 && b.height > 0, on: a.left >= 0 && a.right <= innerWidth && a.bottom <= innerHeight, apart: a.right <= b.left || a.left >= b.right || a.bottom <= b.top || a.top >= b.bottom, a: [a.left, a.top, a.right, a.bottom].map(Math.round), b: [b.left, b.top, b.right, b.bottom].map(Math.round) };
      });
      ok(r.shown && r.on && r.apart, `${width}x${height}, ${px} px text: the chart note is clear of the Man overboard button (${r.a} / ${r.b})`);
      if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/note-${width}-${px}.png` });
    }
  }
  await page.close();
}
await ctx.close();
await rm(dir, { recursive: true, force: true });
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
