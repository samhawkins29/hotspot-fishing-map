// New satellite data reaches an app that is already open: node dev/freshness-check.mjs [--root dir] [--shots dir] [--part label|buttons]
// Serves the app with made-up satellite data whose "site" can publish an update, go slow (weak signal)
// or drop out, and checks what the label at the top of the map says. Needs Playwright.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg('--root', '.'), SHOTS = arg('--shots', ''), PART = arg('--part', ''); // --part label (1-5) or buttons (6)
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const H = 3600e3, iso = (t) => new Date(t).toISOString().slice(0, 19) + 'Z';

// ---- made-up site ----
const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 101, height: 81, step: 0.1 };
let site = null, mode = 'good', stuck = null;
const asked = []; // every file the app asks for, in order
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
  asked.push(p);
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
    const b = await readFile(join(ROOT, p)); // first, so a missing file is a plain 404 (data/files.json is only made by the deploy)
    res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b);
  } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const URL0 = `http://localhost:${server.address().port}/`;

// no outside servers: a slow NOAA chart server used to hold up the map, and these checks with it
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const TAP = { timeout: 5000 };
async function open(size = { width: 1280, height: 800 }) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: SHOTS ? 2 : 1 });
  // skip the first-run tips and the once-a-day Today card: both cover the label
  await ctx.addInitScript(() => {
    localStorage.setItem('hotspot.calm.v1', '1'); if (!localStorage.getItem('hotspot.sat.v1')) localStorage.setItem('hotspot.sat.v1', JSON.stringify({ v: 2, sst: { on: true } })); // water temp on, as if switched on before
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

if (PART !== 'buttons') {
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
ok(await refresh(a.page).isVisible(), 'Refresh stays on the label with a fresh picture');
ok(await temp(a.page) === 70, 'the new picture is saved for offline');
await shot(a.page, 'fresh');

// 2. The button's answers
publish({ built: 60000, ageH: 7, f: 71 });
await wake(a.page);
await until(a.page, / 7 h old/, 15000);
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
await until(b.page, /Temp 8 h/, 30000);
const fit = await b.page.evaluate(() => { const r = document.querySelector('.sat-badge-refresh')?.getBoundingClientRect(); return r && r.left >= 0 && r.right <= innerWidth && r.width >= 44 && r.height >= 44; });
ok(fit, 'phone: Refresh fits on screen and is at least 44 px');
await shot(b.page, 'phone');
const oneLine = await b.page.evaluate(() => document.querySelector('#sat-badge').getBoundingClientRect().height < 60);
ok(oneLine, 'phone: label and button share one line');
if (SHOTS) { const c = await open({ width: 800, height: 1280 }); await until(c.page, /8 h old/, 30000); await shot(c.page, 'portrait'); await c.ctx.close(); }

// 5. Reopen on weak signal: a new list arrives but only the old picture is on the device. Keep its old age.
for (let i = 0; i < 80 && await temp(b.page) !== 66; i++) await wait(250); // saved for offline (takes 4 to 7 s)
publish({ built: 60000, ageH: 1, f: 77 });
stuck = /sst_latest/;
await b.page.reload();
const s5 = await until(b.page, /Temp \d+ h/, 30000);
ok(/Temp 8 h/.test(s5), `a leftover picture is not passed off as the new one (label "${s5}")`);
stuck = null;
ok(/Temp 1 h/.test(await until(b.page, /Temp 1 h/, 40000)) && await temp(b.page) === 77, 'and it is replaced once signal allows');
await b.ctx.close();

// 5b. Offline pack: today's satellite files are saved before the hundreds of shaded relief pictures, so a quick look
// at the dock is enough. Water color is a file nothing on screen asks for here, only the offline pack.
publish({ built: 1 * H, ageH: 3, f: 70 });
const man = JSON.parse(site.files['manifest.json']);
man.products.chl_latest = { items: [{ ...man.products.sst_latest.items[0], file: 'chl_latest.bin', age: 'chl_latest_age.bin' }] };
Object.assign(site.files, { 'manifest.json': JSON.stringify(man), 'chl_latest.bin': site.files['sst_latest.bin'], 'chl_latest_age.bin': site.files['sst_latest_age.bin'] });
asked.length = 0;
const p5 = await open();
const isRelief = (f) => /^data\/relief\/.*\.webp$/.test(f);
for (let t = 0; t < 60 && !asked.some(isRelief); t++) await wait(500);
const sat5 = asked.indexOf('data/sat/chl_latest_age.bin'), relief5 = asked.findIndex(isRelief);
ok(sat5 >= 0 && relief5 > sat5, `newest satellite files are saved before the relief pictures (asked for as no. ${sat5} and ${relief5})`);
await p5.ctx.close();
}

if (PART !== 'label') {
// 6. Refresh buttons on the trolling route card, Top spots and the Maps menu: new data is picked up, the scores
// and the line are worked out again, and each says so. Icon only: no words on the button.
publish({ built: 2 * H, ageH: 4, f: 75 });
const c = await open();
await until(c.page, /4 h old/, 30000);
await c.page.waitForFunction(() => window.hotspot.getHotspots?.(), null, { timeout: 60000 });
await c.page.evaluate(() => { window.hotspot.map.jumpTo({ center: [-80.4, 30.2], zoom: 8.2 }); return window.hotspot.getHotspots().setSelected(['wahoo']); });
await c.page.waitForFunction(() => window.hotspot.route.plan?.stops > 1, null, { timeout: 60000 });
const text = (sel) => c.page.locator(sel).innerText();
const textUntil = async (sel, re, ms = 20000) => { const t = Date.now(); let s = ''; while (Date.now() - t < ms) { s = await text(sel); if (re.test(s)) return s; await wait(100); } return `(timed out) ${s}`; };
const best = () => c.page.evaluate(() => window.hotspot.getHotspots().scoreGrid().score.reduce((a, v) => Math.max(a, v), 0));
ok(/^Updated .*temps 4 h old/.test(await textUntil('#route-card .rt-upd', /4 h old/)), 'route card says when it was worked out and how old the temps are');
ok(/temps 4 h old/.test(await textUntil('#top-card .ts-upd', /4 h old/)), 'Top spots says the same');
await wait(1500); // the line redraws once more when the scores settle
for (const sel of ['#route-card .refresh-btn', '#top-card .refresh-btn', '#sat-badge .refresh-btn']) {
  const q = await c.page.locator(sel).evaluate((e) => ({ t: e.textContent.trim(), tip: e.title, w: e.offsetWidth, h: e.offsetHeight }));
  ok(!q.t && /^Refresh/.test(q.tip) && q.w >= 44 && q.h >= 44, `${sel}: icon only, tooltip "${q.tip}", ${q.w}x${q.h}`);
}
await shot(c.page, 'cards');
await c.page.locator('#route-card .refresh-btn').click(TAP);
ok(/No newer satellite data yet, water temps 4 h old/.test(await textUntil('#route-card .rt-upd', /^Recalculated/)), 'route: nothing newer says so');
await shot(c.page, 'route-same');
const before = await best();
publish({ built: 0, ageH: 1, f: 60 });
site.published = Date.now() + 1000;
await c.page.locator('#route-card .refresh-btn').click(TAP);
ok(/water temps 1 h old/.test(await textUntil('#route-card .rt-upd', /^New satellite data/)), 'route: newer data is picked up');
const after = await best();
ok(after < before, `route: hot spots were scored again on the new water (75 F best ${before}, 60 F best ${after})`);
publish({ built: 0, ageH: 1, f: 75 });
site.files['manifest.json'] = site.files['manifest.json'].replace(/"generated":"[^"]+"/, `"generated":"${iso(Date.now() + 5000)}"`);
site.published = Date.now() + 10000;
await c.page.locator('#top-card .refresh-btn').click(TAP);
ok(/water temps 1 h old/.test(await textUntil('#top-card .ts-upd', /^New satellite data/)) && await best() === before, 'Top spots: newer data is picked up and scored');
ok(await c.page.waitForFunction(() => window.hotspot.route.plan?.stops > 1, null, { timeout: 10000 }).then(() => true, () => false), 'and the trolling line follows');
// moved map: one tap brings both to the view on screen
await c.page.evaluate(() => window.hotspot.map.jumpTo({ center: [-79.9, 28.6], zoom: 8.2 }));
await wait(600);
await c.page.locator('#top-card .refresh-btn').click(TAP);
await textUntil('#top-card .ts-upd', /^Recalculated/);
ok(await c.page.evaluate(() => { const w = window.hotspot.map.getBounds(); const l = [...document.querySelectorAll('#top-card .ts-list li')].length; return l > 0 && !document.querySelector('#top-card .ts-refresh') && w.getSouth() > 27; }), 'Top spots: list is for the view on screen after a tap');
await c.page.locator('#route-card .refresh-btn').click(TAP);
await textUntil('#route-card .rt-upd', /^Recalculated/);
ok(await c.page.evaluate(() => { const b = window.hotspot.map.getBounds(), p = window.hotspot.route.plan; return p && p.points.every((q) => b.contains([q.lon, q.lat])); }), 'route: line is in the view on screen after a tap');
mode = 'drop';
await c.page.locator('#route-card .refresh-btn').click(TAP);
ok(/^(Weak|No) signal\. Recalculated with the saved data/.test(await textUntil('#route-card .rt-upd', /signal/)), 'route: no answer says so and keeps the line');
mode = 'good';
// Maps menu and the opened label: last refreshed, next to the picture times
await c.page.locator('#btn-maps').click(TAP);
ok(/Last refreshed \d+:\d\d [AP]M[\s\S]*1 h old/.test(await text('.tm-refresh')), `Maps menu: "${(await text('.tm-refresh')).replace(/\n/g, ' / ')}"`);
await shot(c.page, 'maps-menu');
await c.page.locator('#maps-refresh').click(TAP);
ok(/Checking/.test(await textUntil('.tm-refresh', /Checking/, 3000)) && /Last refreshed/.test(await textUntil('.tm-refresh', /Last refreshed/)), 'Maps menu: refresh runs and finishes');
await c.page.keyboard.press('Escape');
await c.page.locator('.sat-badge-main').click(TAP);
ok(/Newest picture\s+1 h old[\s\S]*Last refreshed\s+\d+:\d\d [AP]M/.test(await text('#sat-badge')), 'opened label: picture time and last refreshed');
await shot(c.page, 'label-open');
ok(!c.errors.length, `no page errors ${c.errors.join('; ')}`);
await c.ctx.close();
}
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
