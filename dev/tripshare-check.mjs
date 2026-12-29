// How was the trip? (Playwright, the real server code behind it): hidden with no report address, nothing sent before a
// yes and a Send, a report with no fish, rounding, no signal, delete, stop, catches filling it in, fits every screen.
// node dev/tripshare-check.mjs [--only "phone"] [--shots folder]   (--only runs one screen; --shots takes the chart and water data from the live site)
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import worker from '../server/reports/worker.js';
import { makeEnv } from './d1-stand-in.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url)), LIVE = 'https://samhawkins29.github.io/hotspot-fishing-map/';
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
const ONLY = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
let bad = 0;
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) bad++; };
const server = http.createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(ROOT, normalize(p))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch {
    if (SHOTS && /^\/data\/(sat|chart)\//.test(p)) { const x = await fetch(LIVE + p.slice(1)).catch(() => null); if (x?.ok) { r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(Buffer.from(await x.arrayBuffer())); return; } }
    r.writeHead(404); r.end();
  }
});
await new Promise((go) => server.listen(0, go));
const HOME = `http://localhost:${server.address().port}`, REPORTS = 'https://reports.example';
const browser = await chromium.launch();
if (SHOTS) await mkdir(SHOTS, { recursive: true });

async function start(size, on, extra = {}) {
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, deviceScaleFactor: SHOTS ? 2 : 1, serviceWorkers: 'block', permissions: ['geolocation'], geolocation: { longitude: -80.9123456, latitude: 30.3456789, accuracy: 5 }, ...extra });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); });
  const env = makeEnv({ ALLOWED_ORIGINS: HOME }), net = { up: true, calls: [] };
  if (on) await ctx.route('**/js/reports-url.js', (r) => r.fulfill({ contentType: 'text/javascript', body: `export const REPORTS_URL = '${REPORTS}';` }));
  await ctx.route(`${REPORTS}/**`, async (r) => {
    if (!net.up) return r.abort('internetdisconnected');
    const q = r.request();
    net.calls.push({ url: q.url(), body: q.postData() });
    if (net.hold && /trips$/.test(q.url())) await new Promise((go) => setTimeout(go, net.hold));
    const a = await worker.fetch(new Request(q.url(), { method: q.method(), headers: q.headers(), body: q.postData() ?? undefined }), env);
    return r.fulfill({ status: a.status, headers: Object.fromEntries(a.headers), body: await a.text() });
  });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  if (process.env.DEBUG) page.on('console', (m) => console.log(m.text().slice(0, 200)));
  await page.goto(`${HOME}/`);
  await page.waitForFunction(() => window.hotspot?.getHotspots?.() && window.hotspot?.getInshore?.(), null, { timeout: 60000 });
  const kept = async () => (await (await worker.fetch(new Request(`${REPORTS}/v1/export`, { headers: { authorization: 'Bearer read-me' } }), env)).json()).trips;
  return { ctx, page, net, errors, kept };
}
const openTrip = async (page) => { await page.evaluate(() => { document.querySelector('#catch-sheet').hidden = true; document.querySelector('#btn-trip').click(); }); };
const tap = (page, act, v) => page.locator(`#catch-sheet [data-trip="${act}"]${v == null ? '' : `[data-v="${v}"]`}`).first().click();
const fish = async (page, id) => { const chip = page.locator(`#catch-sheet [data-trip="fish"][data-v="${id}"]`); if (await chip.count()) await chip.click(); else await page.selectOption('.ts-more >> nth=0', id); };
const title = (page) => page.locator('#catch-sheet h2').innerText();

// ---- no report address: nothing to see ----
if (!ONLY || ONLY === 'off') {
  const { ctx, page, errors } = await start({ width: 412, height: 915 }, false);
  ok(await page.locator('.safety-new').count() === 0, 'off: the launch note says nothing about reports');
  await page.locator('.safety-ok').click();
  await page.click('#btn-tools');
  ok(await page.locator('#btn-catch').isVisible() && await page.locator('#btn-trip').isHidden(), 'off: no row in Tools');
  if (SHOTS) { await page.waitForTimeout(6000); await page.screenshot({ path: `${SHOTS}/before-tools-phone.png` }); }
  ok(!errors.length, `off: no page errors ${errors}`);
  await ctx.close();
}

// ---- the whole way through, on each screen ----
for (const [name, size] of [['phone', { width: 412, height: 915 }], ['small phone', { width: 360, height: 640 }], ['tablet upright', { width: 800, height: 1280 }], ['tablet sideways', { width: 1280, height: 800 }]]) {
  if (ONLY && ONLY !== name) continue;
  const { ctx, page, net, errors, kept } = await start(size, true), say = (c, w) => ok(c, `${name}: ${w}`);
  const shot = (n) => (SHOTS ? page.screenshot({ path: `${SHOTS}/${n}-${name.replace(/ /g, '-')}.png` }) : null);
  const fits = async (what) => say(await page.evaluate(() => { const s = document.querySelector('#catch-sheet'), r = s.getBoundingClientRect(); return s.scrollWidth <= s.clientWidth + 1 && r.left >= 0 && r.right <= innerWidth + 1 && r.top >= 0 && r.bottom <= innerHeight + 1; }), `${what} fits`);
  say(/with help from AI/.test(await page.locator('.safety-new').innerText()), 'the launch note says how reports and AI are used');
  await shot('1-launch');
  await page.locator('.safety-ok').click();
  if (SHOTS) { await page.waitForTimeout(6000); await page.click('#btn-tools'); await page.waitForTimeout(600); await shot('2-tools'); await page.keyboard.press('Escape'); }
  await openTrip(page);
  say(/make the hot spots better/.test(await title(page)), 'asks first'); await fits('the ask'); await shot('3-ask');
  await tap(page, 'close');
  say(!net.calls.length && await page.evaluate(() => !localStorage.getItem('hotspot.trips.key')), 'no thanks: no code made, nothing sent');
  await openTrip(page); await tap(page, 'yes');
  say(await title(page) === 'How was the trip?', 'yes opens the report'); await fits('the report'); await shot('4-report');
  await tap(page, 'send');
  say(/Pick the fish/.test(await page.locator('.ts-note').innerText()), 'says what is missing');
  await fish(page, 'red_snapper'); await tap(page, 'method', 'bottom');
  await tap(page, 'gps'); await page.waitForFunction(() => /30°/.test(document.querySelector('.ts-where')?.innerText));
  await tap(page, 'hours', 2); await tap(page, 'picked', 'app');
  await page.locator('.ts-spot').scrollIntoViewIfNeeded(); await shot('5-filled'); await fits('the filled report');
  say(!net.calls.length, 'nothing sent before Send');
  await tap(page, 'peek'); await page.waitForSelector('.ts-raw');
  const peeked = JSON.parse(await page.locator('.ts-raw').innerText()); await shot('6-exactly');
  await tap(page, 'form');
  net.up = false;
  await tap(page, 'send'); await page.waitForSelector('.ts-thanks');
  await page.waitForTimeout(400);
  say(/Saved/.test(await title(page)) && (await kept()).length === 0, 'no signal: saved on the phone'); await shot('7-no-signal');
  net.up = true;
  await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.waitForTimeout(600);
  let got = await kept();
  say(got.length === 1 && got[0].places[0].fish[0].caught === 0 && got[0].places[0].fish[0].target, 'signal back: sent by itself, with its zero');
  say(got[0].places[0].lat === 30.344 && got[0].places[0].lon === -80.912 && !net.calls.some((c) => /30\.3456|80\.9123/.test(c.body)), 'the exact spot never leaves the phone');
  const { sender, received, ...rest } = got[0];
  say(JSON.stringify(rest) === JSON.stringify(peeked), 'what was shown is what was sent');
  say(rest.rules?.length === 12 && rest.places[0].fish[0].score != null && rest.places[0].depth_ft > 20, `score, depth and rules version filled in (${rest.places[0].fish[0].score}, ${rest.places[0].depth_ft} ft)`);

  // a second trip: trolling, two spots, picked on the map
  await openTrip(page); say(/already sent a trip/.test(await page.locator('#catch-sheet').innerText()), 'a second trip that day: says one was sent'); await fish(page, 'wahoo'); await tap(page, 'method', 'troll');
  for (const end of ['', '1']) {
    await page.locator(`[data-trip="map"][data-end="${end}"]`).first().click();
    await page.evaluate((e) => window.hotspot.map.jumpTo({ center: [-80.3 - (e ? 0.05 : 0), 30.2], zoom: 10 }), end);
    if (!end) { await page.waitForTimeout(SHOTS ? 3000 : 100); await shot('8-pick'); }
    await page.locator('.ts-bar button').first().click();
  }
  await tap(page, 'hours', 4); await tap(page, 'picked', 'own'); await tap(page, 'more', 'wahoo'); await tap(page, 'more', 'wahoo');
  await tap(page, 'send'); await page.waitForFunction(() => /Sent/.test(document.querySelector('#catch-sheet h2').innerText));
  got = (await kept()).find((t) => t.places[0].method === 'troll');
  say(got?.places[0].fish[0].caught === 2 && got.places[0].lon2 < got.places[0].lon && got.places[0].grid === 0.008, 'trolling: both ends, rounded to half a mile');

  await tap(page, 'mine'); await fits('the list'); await shot('9-sent');
  await tap(page, 'del'); await page.waitForTimeout(500);
  say((await kept()).length === 1, 'delete one: gone from the server too');
  net.up = false; await tap(page, 'delall'); await tap(page, 'delall'); await page.waitForTimeout(300);
  say(/removed from our records/.test(await page.locator('#catch-sheet').innerText()), 'delete all with no signal: says it still has to go');
  net.up = true; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await page.waitForTimeout(600);
  say((await kept()).length === 0 && await page.evaluate(() => !localStorage.getItem('hotspot.trips.v1')), '...and it does');

  // today's logged catches fill it in, also one logged after the form was opened
  const log = async () => { await page.evaluate(() => { document.querySelector('#catch-sheet').hidden = true; document.querySelector('#btn-catch').click(); }); await page.waitForSelector('.cl-fish'); await page.locator('.cl-fish').first().click(); await page.waitForSelector('#cl-n'); await page.locator('[data-catch="done"]').click(); };
  const count = () => page.locator('.ts-spot .cl-count strong').first().innerText();
  await openTrip(page); await log(); await openTrip(page);
  say(await count() === '1' && /✓/.test(await page.locator('.ts-where').first().innerText()), 'a logged catch fills in the fish and the spot');
  say(await page.locator('.ts-spot [data-trip="fish"][aria-pressed="true"]').count() === 0, 'never guesses what they were after');
  const got1 = await page.locator('.ts-spot [data-trip="fish"]').first().getAttribute('data-v');
  await tap(page, 'fish'); await tap(page, 'method', 'bottom'); await tap(page, 'hours', 1); await tap(page, 'picked', 'own');
  await log(); await openTrip(page);
  say(await count() === '2', 'a catch logged later is added to a half-filled report');
  await tap(page, 'add');
  say(await page.locator('.ts-spot').nth(1).locator('[aria-pressed="true"][data-trip="fish"]').count() === 0 && await page.locator('.ts-spot').nth(1).locator('.cl-count').count() === 0, 'another spot has its own fish');
  await page.locator('[data-trip="drop"][data-i="1"]').click();

  // stuck downloads don't stop it from being saved; Delete while it is on its way; another tab
  await page.evaluate(() => { const h = window.hotspot.getHotspots(); h.scoreAt = () => new Promise(() => {}); });
  net.hold = 2500;
  await tap(page, 'send'); await page.waitForSelector('.ts-thanks', { timeout: 15000 });
  say(true, 'saved although the scores never came');
  await tap(page, 'mine'); await tap(page, 'del');
  await page.waitForFunction(() => !localStorage.getItem('hotspot.trips.v1'), null, { timeout: 15000 }); net.hold = 0; await page.waitForTimeout(300);
  say((await kept()).length === 0, 'deleted while it was being sent: gone from the server');
  await page.evaluate(() => { document.querySelector('#catch-sheet').hidden = true; });

  await openTrip(page); await tap(page, 'fish', got1); await tap(page, 'method', 'bottom'); await tap(page, 'hours', 1); await tap(page, 'picked', 'own'); await tap(page, 'send');
  await page.waitForFunction(() => /Sent/.test(document.querySelector('#catch-sheet h2').innerText), null, { timeout: 15000 });
  await openTrip(page);
  say(await page.locator('.ts-spot .cl-count').count() === 0, 'catches already sent are not filled in again');
  await tap(page, 'mine'); await tap(page, 'stop'); await page.waitForTimeout(200); const n = net.calls.length;
  await openTrip(page);
  say(/make the hot spots better/.test(await title(page)) && net.calls.length === n, 'stop: asks again next time, sends nothing'); await shot('10-ask-again');
  await tap(page, 'mine'); await tap(page, 'del'); await page.waitForTimeout(500);
  say((await kept()).length === 0, 'after Stop, sent trips can still be deleted without a new yes');
  say(!errors.length, `no page errors ${errors}`);
  await ctx.close();
}
await browser.close(); server.close();
console.log(bad ? `${bad} FAILED` : 'trip report checks passed');
process.exit(bad ? 1 : 0);
