// When the chart you picked doesn't come, the other one stands in (js/chart-backup.js): node dev/chart-backup-check.mjs   Needs Playwright.
// A made-up NOAA server that answers, hangs or is gone, and the small sharp chart of Mayport in dev/sharp-chart/. About a minute.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const { chromium } = createRequire(import.meta.url)('playwright');
const at = process.argv.indexOf('--root'), ROOT = at > 0 ? process.argv[at + 1] : '.';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
const NOAA = 'https://gis.charttools.noaa.gov', wait = (ms) => new Promise((r) => { setTimeout(r, ms); });
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const port = (s) => new Promise((r) => { s.listen(0, '127.0.0.1', () => r(s.address().port)); });
const PNG = await readFile(join(ROOT, 'icons', 'icon-192.png')); // any picture that isn't see-through
const browser = await chromium.launch();

/** Each case has its own two servers, so they can run side by side. */
async function open({ noaa = 'fast', sharp = 'fast', basemap, center = [-81.40, 30.395], zoom = 12, sw = 'allow' } = {}) {
  const s = { noaa, sharp, asked: 0, errors: [] };
  const chart = http.createServer((req, res) => {
    s.asked++;
    if (s.noaa === 'hang') return; // what NOAA did on Dec 27: takes the call, says nothing
    if (s.noaa === 'down') { req.socket.destroy(); return; }
    res.writeHead(200, { 'access-control-allow-origin': '*', 'content-type': 'image/png' }).end(PNG);
  });
  const chartPort = await port(chart);
  const app = http.createServer(async (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
    if (p.startsWith('data/chart/')) {
      if (s.sharp === 'hang') return;
      p = s.sharp === 'gone' ? 'nope' : p.replace('data/chart/', 'dev/sharp-chart/');
    }
    try {
      let b = await readFile(join(ROOT, p));
      if (/\.js$/.test(p)) b = b.toString().replaceAll(NOAA, `http://127.0.0.1:${chartPort}`).replaceAll("'gis.charttools.noaa.gov'", "'127.0.0.1'");
      res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b);
    } catch { res.writeHead(404).end(); }
  });
  const url = `http://localhost:${await port(app)}/`;
  const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, serviceWorkers: sw });
  await ctx.addInitScript((b) => {
    if (localStorage.getItem('hotspot.tour.v1')) return;
    localStorage.setItem('hotspot.tour.v1', 'done');
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    if (b) localStorage.setItem('hotspot.settings.v1', JSON.stringify({ basemap: b }));
  }, basemap);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => s.errors.push(e.message));
  const up = async () => {
    await page.waitForFunction(() => window.hotspot?.map?.getSource('chart')?.tiles?.[0]?.startsWith('http'), null, { timeout: 30000 });
    await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => /^\s*I agree/i.test(b.textContent))?.click());
    await page.evaluate((c) => window.hotspot.map.jumpTo(c), { center, zoom });
  };
  await page.goto(url); await up();
  return { s, ctx, page, up, close: async () => { await ctx.close(); for (const x of [chart, app]) { x.closeAllConnections(); x.close(); } } };
}
/** 'sharp', 'noaa' or 'none', and whether it is really drawn. */
const showing = (page) => page.evaluate(() => {
  const m = window.hotspot.map, on = (id) => m.getLayer(id) && m.getLayoutProperty(id, 'visibility') !== 'none';
  if (on('enc-water')) return m.isSourceLoaded('seachart') && m.queryRenderedFeatures({ layers: ['enc-water'] }).length ? 'sharp' : 'sharp, not drawn';
  return on('chart') ? (m.isSourceLoaded('chart') ? 'noaa' : 'noaa, not drawn') : 'none';
});
async function until(page, want, ms) {
  const t = Date.now(); let now;
  do { now = await showing(page); if (now === want) return (Date.now() - t) / 1000; await wait(100); } while (Date.now() - t < ms);
  return Infinity;
}
const note = (page) => page.evaluate(() => [...document.querySelectorAll('.chart-wait')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.textContent).join('|'));
const pick = async (page, sharp) => {
  await page.evaluate((v) => document.querySelector(`#maps-choices [data-map="chart"][data-sharp="${v}"]`).click(), sharp ? '1' : '');
};
const menu = (page) => page.evaluate(() => [...document.querySelectorAll('#maps-choices [data-map="chart"]')].map((b) => `${b.getAttribute('aria-pressed') === 'true' ? '*' : ''}${b.innerText || b.textContent}`).join(' / '));
const PICKED_NOAA = { mode: 'chart', sharp: false, sharpFirst: true };

const cases = {
  async 'first choice'() {
    const { s, page, up, close } = await open({ basemap: { mode: 'chart', sharp: false }, noaa: 'hang' }); // what every device had saved before Dec 28
    const t = await until(page, 'sharp', 15000);
    ok(t < 15 && s.asked === 0, `the sharp chart comes first, also for people who had the app, and NOAA isn't asked (${t} s, ${s.asked} asked)`);
    s.noaa = 'fast'; await pick(page, false);
    ok(await until(page, 'noaa', 10000) < 10, 'the NOAA chart can still be picked');
    await page.reload(); await up();
    ok(await until(page, 'noaa', 10000) < 10, 'and that choice is kept after a restart');
    ok(!s.errors.length, `no errors ${s.errors.join(' | ')}`); await close();
  },
  async 'NOAA hangs'() {
    const { s, page, close } = await open({ basemap: PICKED_NOAA, noaa: 'hang' });
    await page.evaluate(() => { let k = 0; window.__pan = setInterval(() => window.hotspot.map.easeTo({ center: [-81.4 + (k++ % 2) * 0.05, 30.395], duration: 300 }), 900); }); // also while you move the map
    const t = await until(page, 'sharp', 20000);
    await page.evaluate(() => clearInterval(window.__pan));
    ok(t < 12, `NOAA takes the call and says nothing: the sharp chart is up after ${t.toFixed(1)} s`);
    await wait(700);
    ok(/isn't answering/.test(await note(page)), `it says so: "${await note(page)}"`);
    const apart = await page.evaluate(async () => {
      const mob = document.getElementById('mob-quick'); mob.hidden = false; mob.style.display = 'block';
      await new Promise((r) => { setTimeout(r, 700); });
      const n = document.querySelector('.chart-swap').getBoundingClientRect(), m = mob.getBoundingClientRect();
      mob.hidden = true; mob.style.display = '';
      return m.height > 0 && n.left >= 0 && n.right <= innerWidth && (n.right <= m.left || n.left >= m.right || n.bottom <= m.top || n.top >= m.bottom);
    });
    ok(apart, 'the note is on the screen and off the Man overboard button');
    ok(/\*NOAA chart.*Not coming in right now/s.test(await menu(page)), 'the Maps menu still has NOAA picked, and says why it is not showing');
    await wait(9000);
    ok(await note(page) === '' && await showing(page) === 'sharp', 'the note goes away and the chart stays');
    s.noaa = 'fast'; await pick(page, false);
    ok(await until(page, 'noaa', 12000) < 12, 'NOAA is back: a tap on NOAA chart shows it');
    ok(!s.errors.length, `no errors ${s.errors.join(' | ')}`); await close();
  },
  async 'NOAA well'() {
    const { s, page, close } = await open({ basemap: PICKED_NOAA });
    await until(page, 'noaa', 10000);
    for (let i = 0; i < 5; i++) { await page.evaluate((k) => window.hotspot.map.easeTo({ center: [-81.4 + k * 0.3, 30.4], zoom: 9 + (k % 3), duration: 300 }), i); await wait(2200); }
    ok(await showing(page) === 'noaa' && !s.errors.length, 'NOAA answers: its chart stays, wherever you go'); await close();
  },
  async 'both gone'() {
    const { s, page, close } = await open({ basemap: PICKED_NOAA, noaa: 'down', sharp: 'gone' });
    await wait(12000);
    ok((await showing(page)).startsWith('noaa') && /Chart loading/.test(await note(page)), `neither is to be had: no swapping, and it says it is loading (${await note(page)})`);
    s.sharp = 'fast';
    const t = await until(page, 'sharp', 25000);
    ok(t < 25 && !s.errors.length, `as soon as one can be had it shows, without a tap (${t.toFixed(1)} s) ${s.errors.join(' | ')}`); await close();
  },
  async 'saved NOAA chart, no signal'() {
    const { s, ctx, page, up, close } = await open({ basemap: PICKED_NOAA });
    await page.waitForFunction(() => navigator.serviceWorker.controller, null, { timeout: 30000 });
    await page.reload(); await up(); await until(page, 'noaa', 10000); await wait(1000); // looked at, so saved
    await pick(page, true); await until(page, 'sharp', 10000);
    await page.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('sharp-')) await caches.delete(k); });
    s.sharp = 'gone'; s.noaa = 'down'; await ctx.setOffline(true);
    await page.reload(); await up();
    ok(await until(page, 'noaa', 15000) < 15, `the sharp chart isn't saved here but the NOAA chart is: that one shows (${await showing(page)}, "${await note(page)}")`);
    s.sharp = 'fast'; s.noaa = 'fast'; await ctx.setOffline(false);
    ok(await until(page, 'sharp', 25000) < 25, 'signal is back: the sharp chart, the one picked, comes back by itself');
    await wait(4000); ok(await showing(page) === 'sharp', 'and stays');
    ok(!s.errors.length, `no errors ${s.errors.join(' | ')}`); await close();
  },
  async 'our own site hangs'() {
    const { s, page, close } = await open({ sharp: 'hang', sw: 'block' });
    await wait(3500);
    ok(/Chart loading/.test(await note(page)), `the sharp chart's list doesn't come: it says it is loading ("${await note(page)}")`);
    ok(await until(page, 'noaa', 30000) < 30 && !s.errors.length, 'and then the NOAA chart shows'); await close();
  },
};
const only = process.argv.includes('--case') ? process.argv[process.argv.indexOf('--case') + 1] : '';
const list = Object.entries(cases).filter(([n]) => !only || n === only);
for (let i = 0; i < list.length; i += 3) await Promise.all(list.slice(i, i + 3).map(([n, f]) => f().catch((e) => ok(false, `${n}: ${e.message.split('\n')[0]}`))));
await browser.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
