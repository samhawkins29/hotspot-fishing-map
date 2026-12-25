// The app opens from what is saved on the device, and downloads only what changed: node dev/speed-check.mjs [--root dir]
// Serves the app the way GitHub Pages does (every update marks every file as new) with a list of fingerprints
// (tools/data_files.py), and counts what is asked for. No NOAA or satellite data needed. Needs Playwright.
import http from 'node:http';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readFile, readdir, mkdtemp, cp, rm } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg('--root', '.');
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const print10 = (b) => createHash('sha256').update(b).digest('hex').slice(0, 10);

// the list the deploy makes
const tmp = await mkdtemp(join(tmpdir(), 'speed-'));
await cp(join(ROOT, 'data'), join(tmp, 'data'), { recursive: true });
execFileSync('python3', ['-I', join(ROOT, 'tools/data_files.py'), tmp]);
const files = JSON.parse(await readFile(join(tmp, 'data/files.json')));
const size = (await readFile(join(tmp, 'data/files.json'))).length;
await rm(tmp, { recursive: true, force: true });
ok(size < 15000, `the list stays small (${size} bytes, ${Object.keys(files).length} files)`);
const inName = [...(await readdir(join(ROOT, 'data/relief'))).map((f) => `data/relief/${f}`), ...(await readdir(join(ROOT, 'data/bathy'))).map((f) => `data/bathy/${f}`)].filter((f) => !files[f]);
const hashed = await Promise.all(inName.map(async (f) => f.includes(createHash('sha1').update(await readFile(join(ROOT, f))).digest('hex').slice(0, 6))));
ok(hashed.length > 100 && hashed.every(Boolean), `files left off the list have their real fingerprint in the name (${hashed.length})`);

// ---- the site ----
let deploy = 1, haveList = true, asked = [];
const changed = {}; // file -> new contents
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  const etag = `W/"${deploy}-${p}"`;
  const type = { 'content-type': TYPES[extname(p)] || 'application/octet-stream', etag };
  try {
    if (p === 'data/files.json') {
      asked.push(p);
      if (!haveList) { res.writeHead(404).end(); return; }
      res.writeHead(200, type).end(JSON.stringify({ ...files, ...Object.fromEntries(Object.entries(changed).map(([f, b]) => [f, print10(b)])) }));
      return;
    }
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, { etag }).end(); return; }
    const b = changed[p] || await readFile(join(ROOT, p));
    if (p.startsWith('data/')) asked.push(p);
    res.writeHead(200, type).end(b);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const url = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch({ args: ['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'] });
const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
// waitForFunction does not wait for a promise's answer, so anything that looks in the caches is asked for here
async function until(page, fn, arg, ms = 60000) {
  for (const end = Date.now() + ms; Date.now() < end;) { if (await page.evaluate(fn, arg).catch(() => false)) return true; await wait(300); }
  return false;
}
const errors = [];
async function open() {
  asked = [];
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url);
  await page.waitForFunction(() => window.hotspot?.getHotspots?.() && window.hotspot.map.getSource('structures')?._data, null, { timeout: 60000 });
  return page;
}
const saved = (page, f) => page.evaluate(async (u) => (await (await caches.open('data-v1')).match(u))?.text(), url + f);
const counted = () => [...new Set(asked)].filter((f) => !/fish-rules|closed-seasons|closed-areas|regulations|files\.json/.test(f)); // these are always asked for

// 1. first visit: everything needed is saved, with its fingerprint
let page = await open();
await until(page, async () => { const c = await caches.open('data-v1'); return navigator.serviceWorker.controller && await c.match('data/structures.json') && !!await c.match('data/water/index.json'); }, null, 60000);
await until(page, async () => (await (await caches.open('data-v1')).keys()).some((r) => /\/data\/relief\/.*webp/.test(r.url)), null, 60000); // the big pack is on its last part; wait for the end of it
let last = -1;
while (last !== asked.length) { last = asked.length; await wait(2500); }
ok(await page.evaluate(async () => !!(await (await caches.open('data-v1')).match('data/structures.json')).headers.get('X-Fingerprint')), 'first visit: data is saved with its fingerprint');
await page.close();

// 2. the site is published again with nothing changed: nothing big is downloaded, rules are still asked for
deploy++;
page = await open();
await wait(5000);
ok(counted().length === 0, `hourly update, nothing changed: no data downloaded again (${counted().slice(0, 5).join(', ') || 'none'})`);
ok(asked.includes('data/fish-rules.json'), 'size, bag and season rules are still asked for every time');

// 3. a dot on the map still opens the full record
const shown = await page.evaluate(async () => {
  const all = (await (await fetch('data/structures.json')).json()).features, i = all.findIndex((f) => f.properties.depth_ft && f.properties.name && !f.properties.hide), f = all[i];
  const dots = window.hotspot.map.getSource('structures')._data, d = (dots.geojson || dots).features[i];
  return { same: d.properties.name === f.properties.name && String(d.geometry.coordinates) === String(f.geometry.coordinates), at: f.geometry.coordinates, name: f.properties.name };
});
ok(shown.same, 'reef dots line up with their full records');
await page.locator('button:has-text("I agree")').click({ timeout: 5000 }).catch(() => {});
await page.evaluate((c) => window.hotspot.map.jumpTo({ center: c, zoom: 15 }), shown.at);
await page.waitForFunction(() => window.hotspot.map.queryRenderedFeatures({ layers: ['structures-circle'] }).length, null, { timeout: 20000 });
await wait(800);
const pt = await page.evaluate((c) => { const m = window.hotspot.map, p = m.project(c), r = m.getCanvas().getBoundingClientRect(); return [p.x + r.left, p.y + r.top]; }, shown.at);
await page.mouse.click(...pt);
await wait(2500);
const card = await page.evaluate(() => document.querySelector('#info')?.innerText || document.body.innerText);
ok(card.includes(shown.name) && /\d+\s*ft/.test(card), `tapping a reef shows its card with name and depth (${shown.name})`);
await page.close();

// 4. one file changed: only that one is downloaded, and it is there next time
const F = 'data/contours.json';
await wait(10500); // sw.js looks at the list at most every 10 seconds
changed[F] = Buffer.from((await readFile(join(ROOT, F), 'utf8')).replace(/^\{/, '{"changed":1,'));
deploy++;
page = await open();
await until(page, async (u) => (await (await (await caches.open('data-v1')).match(u)).text()).startsWith('{"changed":1'), F, 30000);
ok((await saved(page, F)).startsWith('{"changed":1'), 'a changed file is saved while the app is open');
ok(counted().join() === F, `and nothing else is downloaded (${counted().join(', ')})`);
await page.close();
page = await open();
await wait(4500);
ok(counted().length === 0, 'the open after that uses the new copy without downloading it again');
await page.close();

// 5. no list on the site (a deploy without it): data is asked for first, as it was before
haveList = false; deploy++;
page = await open(); await wait(5000); await page.close(); // finds out that the list is gone
page = await open(); await wait(1500);
delete changed[F]; deploy++;
await page.close(); page = await open(); await wait(3000);
ok(!(await saved(page, F)).startsWith('{"changed":1'), 'no list: data comes from the network first');
await page.close();

// 6. no signal at all: still opens
await new Promise((r) => { server.close(r); server.closeAllConnections(); });
page = await open();
ok(true, 'site gone: opens from the saved copies');

ok(!errors.length, `no page errors (${errors.slice(0, 2).join(' | ')})`);
await browser.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
