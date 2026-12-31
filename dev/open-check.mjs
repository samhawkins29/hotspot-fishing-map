// The app opens with no signal even when Chrome drops one of its saved files: node dev/open-check.mjs [--shots dir]   (needs Playwright, about 60 s)
// Chrome does this by itself about once in 200 to 300 opens on a busy computer (docs/OFFLINE.md, "When a file is dropped"). Here the service worker
// does it on purpose, so several kinds of file can be tried (one of each kind, not all 130): the answer starts as normal and then breaks off, or never comes.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const ROOT = arg('--root') || '.', SHOTS = arg('--shots');
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const put = (text, from, to) => { if (!text.includes(from)) throw new Error(`not found any more, fix this check: ${from}`); return text.replace(from, to); };
let signal = true, cut = false; // cut: the map's own file does not come from the network
const server = http.createServer(async (req, res) => {
  if (!signal || (cut && /maplibre-gl-worker/.test(req.url))) { req.socket.destroy(); return; }
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try {
    let b = await readFile(join(ROOT, p));
    if (p === 'index.html') b = Buffer.from(put(b.toString(), 'HANG_MS = 20000', 'HANG_MS = 4000'));
    if (p === 'sw.js') b = Buffer.from(put(b.toString(), 'event.respondWith(appFile(req));', `
      const d = self.DROP;
      if (d && d.times > 0 && url.pathname === d.path) {
        d.times--;
        if (d.how === 'slow') { event.respondWith(new Promise((r) => setTimeout(r, 8000)).then(() => appFile(req))); return; }
        if (d.how === 'hang') { event.respondWith(new Promise(() => {})); return; }
        event.respondWith(appFile(req).then((r) => new Response(new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode('/* ')); setTimeout(() => c.error(new Error('dropped')), 20); } }), { headers: r.headers })));
        return;
      }
      event.respondWith(appFile(req));`));
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b);
  } catch (e) { if (/fix this check/.test(e.message)) { console.error(e.message); process.exit(1); } res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
const ctx = await browser.newContext({ viewport: { width: 800, height: 1280 } });
let page = await ctx.newPage();
await page.goto(URL0);
await page.waitForFunction(() => navigator.serviceWorker.controller && window.hotspot, null, { timeout: 60000 });
signal = false;

const sw = () => ctx.serviceWorkers().at(-1);
const up = (ms = 20000) => page.waitForFunction(() => window.hotspot && document.readyState === 'complete', null, { timeout: ms }).then(() => true, () => false);
/** Open the app while `path` is dropped `times` times; how many times the page loaded. */
async function open(path, times, how = 'drop') {
  await page.close();
  await sw().evaluate((d) => { self.DROP = d; }, { path, times, how });
  page = await ctx.newPage();
  let loads = 0;
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) loads++; });
  await page.goto(URL0, { waitUntil: 'commit' });
  return () => loads;
}
const left = () => sw().evaluate(() => self.DROP.times);
const card = () => page.locator('#not-open');

const drawn = () => page.waitForFunction(() => window.hotspot?.map.isStyleLoaded() && hotspot.map.queryRenderedFeatures().length > 0, null, { timeout: 20000 }).then(() => true, () => false);
const toast = () => page.locator('.update-toast');
const settle = async (loads, n, ms = 15000) => { for (const until = Date.now() + ms; loads() < n && Date.now() < until;) await page.waitForTimeout(100); };
let loads, reopened = 0;
// now and then Chrome asks for a dropped file again by itself: then the first load is enough
for (const [f, times] of [['js/app.js', 1], ['js/dangers.js', 1], ['js/geo.js', 1], ['js/theme-boot.js', 1], ['vendor/maplibre/maplibre-gl.mjs', 1], ['js/dangers.js', 3]]) {
  loads = await open(`/${f}`, times);
  const good = await up() && await drawn();
  if (loads() > 1) reopened++;
  ok(good && await left() === 0 && loads() <= times + 1 && !await card().count(), `${f} dropped ${times}x: the app opens by itself and the map is drawn (${loads()} loads)`);
}
ok(reopened > 0, `and that was the app's own doing (${reopened} of 6 opened again)`);

// the app starts these two by itself, after it is up: without the first the chart stays empty, without the second there are no hot spots
for (const f of ['vendor/maplibre/maplibre-gl-worker.mjs', 'js/hotspot-worker.js']) {
  loads = await open(`/${f}`, 1);
  await settle(loads, 2);
  ok(loads() === 2 && await up() && await drawn(), `${f} dropped once: opens again by itself, and the map is drawn (${loads()} loads)`);
}
const MAPFILE = '/vendor/maplibre/maplibre-gl-worker.mjs';
loads = await open(MAPFILE, 99);
await toast().waitFor({ timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2000);
ok(loads() === 4 && /The map did not load/.test(await toast().textContent().catch(() => '')), `the map file always dropped: stops after 3 more tries, with a button (${loads()} loads)`);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/map-missing.png` });

// never under someone's hands, a keyboard's too: they may have just pressed Man overboard
for (const [how, does] of [['a key press', () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))], ['Man overboard on', () => document.body.classList.add('mob-on')]]) {
  loads = await open('/none', 0);
  await up(); await drawn();
  await page.evaluate(() => sessionStorage.setItem('hotspot.reopen', JSON.stringify([Date.now()]))); // one try used: the next waits 0.7 s
  const n = loads();
  await page.evaluate(() => helperMissing('The map'));
  await page.evaluate(does);
  await toast().waitFor({ timeout: 5000 }).catch(() => {});
  await page.waitForTimeout(1500);
  ok(loads() === n && await toast().count() === 1, `${how} while it waits to open again: it stays, with a button`);
}
loads = await open('/none', 0);
await up(); await drawn();
await page.evaluate(() => hotspot.map.fire('error', { error: new Error('Worker failed to load. Check that the worker URL is correct.') }));
await page.waitForTimeout(2000);
ok(loads() === 1 && !await toast().count(), 'an error after the map is drawn changes nothing');

for (const n of [1, 3]) {
  loads = await open('/css/app.css', n);
  ok(await up() && await page.waitForFunction(() => document.getElementById('map').clientHeight > 300, null, { timeout: 8000 }).then(() => true, () => false) && loads() === 1, `a style file dropped ${n}x: asked for again, no new start`);
}

loads = await open('/js/dangers.js', 1, 'slow');
await card().waitFor({ timeout: 9000 }).catch(() => {});
ok(/Still opening/.test(await card().textContent({ timeout: 1000 }).catch(() => '')), 'a very slow file: says it is still opening');
ok(await up() && loads() === 1 && !await card().count(), `and opens when the file comes, without starting over (${loads()} load)`);
loads = await open('/js/dangers.js', 1, 'hang');
await card().getByRole('button').click({ timeout: 9000 }).catch(() => {});
ok(await up() && loads() === 2 && !await card().count(), 'a file that never comes: "Try again" opens it');

loads = await open('/js/dangers.js', 99);
await card().waitFor({ timeout: 20000 }).catch(() => {});
ok(await card().count() === 1 && loads() === 4 && /did not open/.test(await card().textContent()), `a file that is always dropped: it stops after 3 more tries and says so (${loads()} loads)`);
if (SHOTS) for (const [n, width, height] of [['tablet', 800, 1280], ['phone', 390, 844]]) { await page.setViewportSize({ width, height }); await page.screenshot({ path: `${SHOTS}/not-open-${n}.png` }); }
await sw().evaluate(() => { self.DROP = null; });
await card().getByRole('button').click();
ok(await page.waitForFunction(() => window.hotspot && document.readyState === 'complete', null, { timeout: 20000 }).then(() => true, () => false) && !await card().count(), '"Try again" opens it');


// first visit, nothing saved yet, and the signal dies half way: opening again would end on the browser's error page
signal = true; cut = true;
const ctx2 = await browser.newContext({ serviceWorkers: 'block' });
page = await ctx2.newPage();
loads = 0;
page.on('framenavigated', (f) => { if (f === page.mainFrame()) loads++; });
await page.goto(URL0);
await toast().waitFor({ timeout: 15000 }).catch(() => {});
ok(loads === 1 && await toast().count() === 1 && await page.evaluate(() => !!window.hotspot), `first visit, the map file lost: the app stays up, with a button (${loads} load)`);

await browser.close();
server.closeAllConnections(); server.close();
console.log(fails ? `\n${fails} FAILED` : '\nall opening checks passed');
process.exit(fails ? 1 : 0);
