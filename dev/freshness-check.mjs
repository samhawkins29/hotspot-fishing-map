// New satellite data reaches an app that is already open: node dev/freshness-check.mjs [--root dir] [--shots dir]
// Serves the app with made-up satellite data whose "site" can publish an update, go slow (weak signal)
// or drop out, and checks what the label at the top of the map says. Needs Playwright.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg('--root', '.'), SHOTS = arg('--shots', '');
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const H = 3600e3, iso = (t) => new Date(t).toISOString().slice(0, 19) + 'Z';

// ---- made-up site ----
const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 101, height: 81, step: 0.1 };
let site = null, mode = 'good', stuck = null;
/** Publish an update built `built` ms ago whose picture is `age` hours old and reads `f` °F everywhere. */
function publish({ built, ageH, f }) {
  const at = Date.now() - built, time = iso(Date.now() - ageH * H);
  const sst = Buffer.alloc(G.width * G.height * 2);
  for (let i = 0; i < sst.length; i += 2) sst.writeUInt16LE(f * 100, i);
  site = {
    published: at + 60000, // the site goes live after the build starts
    files: {
      'manifest.json': JSON.stringify({ generated: iso(at), grids: { sst: G, chl: G }, errors: [], products: {
        sst_latest: { items: [{ date: time.slice(0, 10), time, file: 'sst_latest.bin', age: 'sst_latest_age.bin', outline: 'sst_latest_fill.json' }] } } }),
      'sst_latest.bin': sst, 'sst_latest_age.bin': Buffer.alloc(G.width * G.height), 'sst_latest_fill.json': '{"type":"FeatureCollection","features":[]}',
    },
  };
}
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try {
    if (p.startsWith('data/sat/')) {
      const name = p.slice(9), s = stuck?.test(name) ? null : site;
      if (mode === 'drop' || !s) { req.socket.destroy(); return; }
      if (mode === 'slow') await wait(6000);
      const b = site.files[name];
      if (!b) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream', 'last-modified': new Date(site.published).toUTCString(), 'cache-control': 'max-age=600' }).end(b);
      return;
    }
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(await readFile(join(ROOT, p)));
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const TAP = { timeout: 5000 };
async function open(size = { width: 1280, height: 800 }) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: SHOTS ? 2 : 1 });
  // skip the first-run tips and the once-a-day Today card: both cover the label
  await ctx.addInitScript(() => {
    localStorage.setItem('hotspot.tour.v1', 'done');
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(URL0);
  await page.waitForFunction(() => navigator.serviceWorker?.controller && window.hotspot?.map, null, { timeout: 60000 });
  await page.locator('button:has-text("I agree")').first().click({ timeout: 5000 }).catch(() => {});
  return { ctx, page, errors };
}
const label = (page) => page.evaluate(() => [...document.querySelectorAll('#sat-badge .sat-badge-text')].filter((e) => getComputedStyle(e).display !== 'none').map((e) => e.textContent).join(' '));
const until = async (page, re, ms) => { const t = Date.now(); let s = ''; while (Date.now() - t < ms) { s = await label(page); if (re.test(s)) return s; await wait(150); } return `(timed out) ${s}`; };
const temp = (page) => page.evaluate(async () => { const c = await caches.open('sat-v1'); const r = await c.match(new URL('data/sat/sst_latest.bin', location.href).href); return r ? new DataView(await r.arrayBuffer()).getUint16(0, true) / 100 : null; });
const refresh = (page) => page.locator('.sat-badge-refresh');
const wake = (page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
const shot = async (page, n) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${n}.png`) }); };

// 1. The Dec 22 2026 case: old picture saved, weak signal when the tablet wakes, then signal is fine.
publish({ built: 23.5 * H, ageH: 25, f: 60 });
const a = await open();
ok(/25 h old/.test(await until(a.page, /h old/, 30000)), 'opens on the 25 h old picture');
ok(await refresh(a.page).isVisible(), 'Refresh shows when the picture is old');
await wait(6000); // let the offline pack save it
await shot(a.page, 'old-with-refresh');
publish({ built: 5 * 60000, ageH: 2, f: 70 });
mode = 'slow';
await wake(a.page);
await wait(4500);
mode = 'good';
ok(/ 2 h old/.test(await until(a.page, / 2 h old/, 30000)), 'weak signal on waking: the new picture still arrives within 30 s');
ok(!(await refresh(a.page).count()), 'Refresh is gone once the picture is fresh');
ok(await temp(a.page) === 70, 'the new picture is saved for offline');
await shot(a.page, 'fresh');

// 2. The button's answers
if (await refresh(a.page).count() === 0) {
  publish({ built: 60000, ageH: 7, f: 71 });
  await wake(a.page);
  await until(a.page, / 7 h old/, 15000);
}
if (await refresh(a.page).count()) {
  await refresh(a.page).click(TAP);
  ok(/Nothing newer yet/.test(await until(a.page, /Nothing newer/, 10000)), 'tap with nothing newer says so');
  await shot(a.page, 'nothing-newer');
  await until(a.page, /7 h old$/, 9000);
  mode = 'drop';
  await refresh(a.page).click(TAP);
  ok(/Weak signal|No signal/.test(await until(a.page, /signal/, 10000)), 'tap with no answer says so');
  await shot(a.page, 'no-signal');
  ok(await temp(a.page) === 71, 'the saved picture is kept');
  mode = 'good';
  publish({ built: 0, ageH: 1.4, f: 72 });
  site.published = Date.now() + 1000;
  await refresh(a.page).click(TAP);
  ok(/Updated\. Water temps now 1 h old/.test(await until(a.page, /Updated/, 10000)), 'tap with something newer updates and says so');
  await shot(a.page, 'updated');
} else ok(false, 'Refresh button present');

// 3. New list arrives but the picture itself doesn't: the old picture keeps its old age
publish({ built: 60000, ageH: 5, f: 75 });
site.files['manifest.json'] = site.files['manifest.json'].replace(/"generated":"[^"]+"/, `"generated":"${iso(Date.now() + 5000)}"`);
site.published = Date.now() + 10000;
stuck = /sst_latest\.bin/;
await wake(a.page);
await wait(3000);
ok(/ 1 h old/.test(await label(a.page)) && await temp(a.page) === 72, 'half an update changes nothing on screen or saved');
stuck = null;
ok(/ 5 h old/.test(await until(a.page, / 5 h old/, 25000)) && await temp(a.page) === 75, 'the rest arrives on the next try');
ok(!a.errors.length, `no page errors ${a.errors.join('; ')}`);

await a.ctx.close();

// 4. Phone size: short label and the button fit
publish({ built: 6 * H, ageH: 8, f: 66 });
const b = await open({ width: 390, height: 844 });
await until(b.page, /SST 8 h/, 30000);
const fit = await b.page.evaluate(() => { const r = document.querySelector('.sat-badge-refresh')?.getBoundingClientRect(); return r && r.left >= 0 && r.right <= innerWidth && r.width >= 44 && r.height >= 44; });
ok(fit, 'phone: Refresh fits on screen and is at least 44 px');
await shot(b.page, 'phone');
const oneLine = await b.page.evaluate(() => document.querySelector('#sat-badge').getBoundingClientRect().height < 60);
ok(oneLine, 'phone: label and button share one line');
if (SHOTS) { const c = await open({ width: 800, height: 1280 }); await until(c.page, /8 h old/, 30000); await shot(c.page, 'portrait'); await c.ctx.close(); }

// 5. Reopen on weak signal: a new list arrives but only the old picture is on the device. Keep its old age.
await wait(4000); // saved for offline
publish({ built: 60000, ageH: 1, f: 77 });
stuck = /sst_latest/;
await b.page.reload();
const s5 = await until(b.page, /SST \d+ h/, 30000);
ok(/SST 8 h/.test(s5), `a leftover picture is not passed off as the new one (label "${s5}")`);
stuck = null;
ok(/SST 1 h/.test(await until(b.page, /SST 1 h/, 40000)) && await temp(b.page) === 77, 'and it is replaced once signal allows');
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
