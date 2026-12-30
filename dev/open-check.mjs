// The app opens with no signal even when Chrome drops one of its saved files: node dev/open-check.mjs [--shots dir]   (needs Playwright, about 40 s)
// Chrome does this by itself about once in 200 to 300 opens on a busy computer (docs/OFFLINE.md, "When a file is dropped"). Here the service worker
// does it on purpose, so every kind of file can be tried: the answer starts as normal and then breaks off, or never comes.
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
let signal = true;
const server = http.createServer(async (req, res) => {
  if (!signal) { req.socket.destroy(); return; }
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try {
    let b = await readFile(join(ROOT, p));
    if (p === 'index.html') b = Buffer.from(put(b.toString(), 'HANG_MS = 20000', 'HANG_MS = 4000'));
    if (p === 'sw.js') b = Buffer.from(put(b.toString(), 'event.respondWith(appFile(req));', `
      const d = self.DROP;
      if (d && d.times > 0 && url.pathname === d.path) {
        d.times--;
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

for (const f of ['js/app.js', 'js/dangers.js', 'js/geo.js', 'js/theme-boot.js', 'vendor/maplibre/maplibre-gl.mjs']) {
  const loads = await open(`/${f}`, 1);
  const good = await up();
  ok(good && await left() === 0 && loads() === 2 && !await card().count(), `${f} dropped once: the app opens again by itself (${loads()} loads)`);
}
let loads = await open('/js/dangers.js', 3);
ok(await up() && loads() === 4, `the same file dropped three times in a row: still opens (${loads()} loads)`);


// the app starts these two by itself, after it is up: without the first the chart stays empty, without the second there are no hot spots
const drawn = () => page.waitForFunction(() => window.hotspot?.map.isStyleLoaded() && hotspot.map.queryRenderedFeatures().length > 0, null, { timeout: 20000 }).then(() => true, () => false);
for (const f of ['vendor/maplibre/maplibre-gl-worker.mjs', 'js/hotspot-worker.js']) {
  loads = await open(`/${f}`, 1);
  for (const until = Date.now() + 15000; loads() < 2 && Date.now() < until;) await page.waitForTimeout(100);
  ok(loads() === 2 && await up() && await drawn(), `${f} dropped once: opens again by itself, and the map is drawn (${loads()} loads)`);
}
loads = await open('/vendor/maplibre/maplibre-gl-worker.mjs', 99);
await page.locator('.update-toast').waitFor({ timeout: 20000 }).catch(() => {});
await page.waitForTimeout(2000);
ok(loads() === 4 && /The map did not load/.test(await page.locator('.update-toast').textContent().catch(() => '')), `the map file always dropped: stops after 3 more tries, with a button (${loads()} loads)`);
if (SHOTS) await page.screenshot({ path: `${SHOTS}/map-missing.png` });

loads = await open('/css/app.css', 1);
ok(await up() && loads() === 1 && await page.waitForFunction(() => getComputedStyle(document.getElementById('map')).position === 'absolute' || [...document.styleSheets].filter((s) => /css\/app\.css/.test(s.href)).some((s) => s.cssRules.length > 20), null, { timeout: 5000 }).then(() => true, () => false), 'a style file dropped once: asked for again, no new start');

loads = await open('/js/dangers.js', 1, 'hang');
ok(await up() && loads() === 2, `a file that never comes: the app opens again by itself (${loads()} loads)`);

loads = await open('/js/dangers.js', 99);
await card().waitFor({ timeout: 20000 }).catch(() => {});
ok(await card().count() === 1 && loads() === 4, `a file that is always dropped: it stops after 3 more tries and says so (${loads()} loads)`);
if (SHOTS) for (const [n, width, height] of [['tablet', 800, 1280], ['phone', 390, 844]]) { await page.setViewportSize({ width, height }); await page.screenshot({ path: `${SHOTS}/not-open-${n}.png` }); }
await sw().evaluate(() => { self.DROP = null; });
await card().getByRole('button').click();
ok(await page.waitForFunction(() => window.hotspot && document.readyState === 'complete', null, { timeout: 20000 }).then(() => true, () => false) && !await card().count(), '"Try again" opens it');

await browser.close();
server.closeAllConnections(); server.close();
console.log(fails ? `\n${fails} FAILED` : '\nthe app opens every time');
process.exit(fails ? 1 : 0);
