// Pick up where you left off, Back closes the card, and the position box (Playwright): the fish, map and Follow me come back
// after the app is closed; a new day opens calm; one Back closes one card (Escape stands in for Android's Back, both are
// close requests); Save this spot, Follow me and Head in; Top spots clear of the Go To bar.   node dev/pickup-check.mjs
import { startGps, openTop } from './map-button.mjs';
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { usable } from '../js/resume.js';
import { INLETS, nearInlets, wayIn } from '../js/inlets.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
let bad = 0;
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) bad++; };

// ---- the rules on their own ----
const at = (d, h) => new Date(2026, 11, d, h).getTime(), place = { center: [-80, 30], zoom: 9, picked: ['wahoo'] };
ok(usable({ ...place, at: at(25, 6) }, at(25, 23))?.picked[0] === 'wahoo', 'the same day: comes back');
ok(usable({ ...place, at: at(25, 23) }, at(26, 3)), 'a trip through the night: comes back');
ok(!usable({ ...place, at: at(25, 18) }, at(26, 5)), 'the next morning: starts calm');
ok(!usable(null) && !usable({ picked: ['wahoo'] }) && !usable({ ...place, at: at(26, 5) }, at(25, 5)), 'nothing saved, half saved or a clock set back: starts calm');
ok(usable({ at: at(25, 6), center: ['x', 1], zoom: 9 }, at(25, 7)).center === null, 'a damaged place is ignored');
const inlet = (id) => INLETS.find((i) => i.id === id), off = { lat: 30.21, lon: -80.75 };
ok(wayIn(off, inlet('mayport')).id === 'mayport', 'Head in: the inlet you picked, also where another one is closer');
ok(wayIn(off, null) === null && nearInlets(off).map((x) => x.id).join() === 'staug,mayport,nassau', `Head in with none picked: asks, nearest first (${nearInlets(off).map((x) => x.id)})`);
ok(wayIn(off, inlet('destin')) === null, 'Head in: a picked inlet on the other coast asks again');
ok(wayIn({ lat: 25.0, lon: -80.2 }, inlet('largo')).lat === inlet('largo').exit.lat, 'Head in at Key Largo: the reef gap, not a line over the reef');
ok(wayIn(null, inlet('staug')).nm === null && !nearInlets(null).length, 'Head in without a position');

// ---- in the app ----
const server = http.createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  try { const b = await readFile(join(ROOT, normalize(p))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }); r.end(b); } catch { r.writeHead(404); r.end(); }
});
await new Promise((go) => server.listen(0, go));
const URL0 = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch();
if (SHOTS) await mkdir(SHOTS, { recursive: true });

async function run(name, size, extra = {}) {
  const say = (c, what) => ok(c, `${name}: ${what}`);
  const ctx = await browser.newContext({ viewport: size, hasTouch: true, serviceWorkers: 'block', permissions: ['geolocation'], geolocation: { longitude: off.lon, latitude: off.lat, accuracy: 5 }, ...extra });
  await ctx.addInitScript(() => localStorage.setItem('hotspot.tour.v1', 'done'));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => say(false, `page error: ${e.message}`));
  const ready = async () => { await page.waitForFunction(() => window.hotspot?.getHotspots?.() && window.hotspot?.getInshore?.(), null, { timeout: 60000 }); await page.waitForTimeout(1500); };
  const state = () => page.evaluate(() => ({ c: hotspot.map.getCenter(), z: hotspot.map.getZoom(), fish: hotspot.getHotspots().selected, follow: document.querySelector('#btn-follow').getAttribute('aria-pressed') === 'true' }));
  const open = () => page.evaluate(() => [...document.querySelectorAll('.sheet, .panel, .tools-menu')].filter((e) => !e.hidden && e.getClientRects().length).map((e) => e.id));
  const back = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); };
  const shot = (n) => SHOTS && page.screenshot({ path: join(SHOTS, `${name}-${n}.png`) });

  await page.goto(URL0);
  await page.locator('.safety-ok').click({ timeout: 60000 });
  await ready();
  const first = await state();
  await page.evaluate(() => { hotspot.map.jumpTo({ center: [-80.6, 30.1], zoom: 10.3 }); hotspot.getHotspots().setSelected(['red_snapper']); });
  await page.waitForTimeout(1200);
  await page.reload(); await ready();
  let s = await state();
  say(Math.abs(s.c.lng + 80.6) < 0.01 && Math.abs(s.c.lat - 30.1) < 0.01 && Math.abs(s.z - 10.3) < 0.05 && s.fish.join() === 'red_snapper', `the fish and the map come back (${s.fish}, zoom ${s.z.toFixed(1)})`);
  await openTop(page);
  await page.waitForFunction(() => document.querySelectorAll('.ts-list li').length > 0, null, { timeout: 30000 }).then(() => say(true, 'and Top spots lists that fish'), () => say(false, 'Top spots stays empty'));
  await shot('1-reopened');

  // the position box
  await startGps(page);
  await page.waitForFunction(() => document.querySelector('#gps-readout .ro-pos'), null, { timeout: 15000 });
  await page.click('#gps-readout'); await page.waitForTimeout(400);
  say((await open()).join() === 'here-menu', 'a tap on the position box opens Where you are');
  say(/^Pick your inlet once/.test(await page.locator('#here-in-now').innerText()), 'Head in asks for your inlet the first time');
  const box = await page.locator('#here-menu').boundingBox();
  say(box.x >= 0 && box.y >= 0 && box.x + box.width <= size.width && box.y + box.height <= size.height, 'the menu fits on the screen');
  const red = await page.locator('#mob-quick').boundingBox();
  say(box.x + box.width <= red.x || red.x + red.width <= box.x || box.y >= red.y + red.height || box.y + box.height <= red.y, 'and leaves the Man overboard button in sight');
  await shot('2-box');
  await page.click('#here-save');
  await page.waitForFunction(() => /Saved: Spot 1/.test(document.querySelector('.onw-toast:not([hidden])')?.textContent || ''), null, { timeout: 12000 }).then(() => say(true, 'Save this spot: two taps, saved'), () => say(false, 'Save this spot did not save'));
  say((await open()).length === 0, 'and the map stays in sight');
  await shot('3-saved');
  await page.locator('.onw-toast button').click(); await page.waitForTimeout(400);
  const form = await page.evaluate(() => ({ name: document.querySelector('#spots-sheet [name=name]')?.value, pos: document.querySelector('#spots-sheet [name=pos]')?.value }));
  say(form.name === 'Spot 1' && /30° 12\.600/.test(form.pos), `Name it opens that spot (${form.name}, ${form.pos})`);
  await back();
  say((await open()).length === 0, 'Back closes the form');

  // Back: one card at a time
  await page.click('#btn-tools'); await page.waitForTimeout(300); await back();
  say((await open()).length === 0, 'Back closes a menu');
  await page.evaluate(() => hotspot.map.jumpTo({ center: [-80.6, 30.1], zoom: 10 }));
  await page.mouse.click(Math.round(size.width * 0.6), Math.round(size.height * 0.35)); await page.waitForTimeout(1200);
  const had = await open(); await back();
  say(had.join() === 'info-sheet' && (await open()).length === 0, `Back closes the spot card (${had})`);
  if (size.width > 1000) { // room for two cards: one Back each
    await page.click('#btn-layers'); await page.waitForTimeout(500);
    await page.mouse.click(Math.round(size.width * 0.75), 200); await page.waitForTimeout(1200);
    const two = await open(); await back(); const one = await open(); await back();
    say(two.length === 2 && one.length === 1 && (await open()).length === 0, `with two cards open, one Back each (${two} > ${one} > none)`);
  }

  // Follow me, kept over a restart
  await page.click('#gps-readout'); await page.click('#here-follow'); await page.waitForTimeout(1200);
  say((await state()).follow, 'Follow me goes on from the box');
  await page.reload(); await ready(); await page.waitForTimeout(1500);
  s = await state();
  say(s.follow && Math.abs(s.c.lng - off.lon) < 0.02, 'and is still on after the app was closed');

  // Head in, and Top spots out of its way
  await openTop(page);
  await page.waitForFunction(() => document.querySelectorAll('.ts-list li').length > 0, null, { timeout: 30000 }).catch(() => {});
  await page.waitForFunction(() => document.querySelector('#gps-readout .ro-pos'), null, { timeout: 15000 });
  await page.click('#gps-readout'); await page.click('#here-in'); await page.waitForTimeout(300);
  const asks = await page.locator('#here-inlets button').allInnerTexts();
  const ask = await page.locator('#here-menu').boundingBox();
  say(asks.length === 3 && ask.y >= 0 && ask.y + ask.height <= size.height, `Head in offers the three nearest inlets, all on the screen (${asks.map((t) => t.replace(/\n/g, ' '))})`);
  await shot('4a-pick-inlet');
  await page.click('#here-inlets [data-inlet="mayport"]'); await page.waitForTimeout(800);
  const go = await page.evaluate(() => ({ t: document.querySelector('#goto-bar:not([hidden]) .onw-to')?.textContent || '', bar: document.querySelector('#goto-bar').getBoundingClientRect().bottom, top: document.querySelector('#top-card').getBoundingClientRect(), list: !!document.querySelector('.ts-list') }));
  say(/Mayport/.test(go.t), `Head in steers to the inlet ("${go.t}")`);
  say(/steer around land and shoals/.test(await page.locator('.onw-toast:not([hidden])').innerText()), 'and says it is a straight line');
  say(!go.list && (!go.top.height || go.top.top >= go.bar), 'Top spots folds clear of the Go To bar');
  await shot('4-head-in');
  if (await page.evaluate(() => document.documentElement.dataset.layout) === 'phone') await openTop(page); else await page.locator('#top-card .ts-head button, #top-card .ts-head').first().click(); await page.waitForTimeout(800);
  const again = await page.evaluate(() => ({ list: !!document.querySelector('.ts-list'), top: document.querySelector('#top-card').getBoundingClientRect().top, bar: document.querySelector('#goto-bar').getBoundingClientRect().bottom }));
  say(again.list && again.top >= again.bar, `opened again, it stays under the bar (${Math.round(again.top)} under ${Math.round(again.bar)})`);
  await shot('5-list-under-bar');
  await page.locator('.onw-stop').click();

  await page.click('#gps-readout'); await page.waitForTimeout(300);
  const inText = await page.locator('#here-in-now').innerText();
  say(/^Mayport, 34\.\d nm at 2\d\d°T/.test(inText), `next time it knows the inlet ("${inText}")`);
  await shot('6-knows-inlet');
  await back();
  // a new day
  await page.evaluate(() => { const k = 'hotspot.resume.v1', v = JSON.parse(localStorage.getItem(k)); const old = () => localStorage.setItem(k, JSON.stringify({ ...v, at: Date.now() - 30 * 3600e3 })); window.addEventListener('pagehide', old); document.addEventListener('visibilitychange', old); });
  await page.reload(); await ready();
  s = await state();
  say(!s.fish.length && !s.follow && Math.abs(s.z - first.z) < 0.05, 'a new day opens calm on your own water');
  // a new inlet moves the map there next time
  await page.evaluate(() => { localStorage.setItem('hotspot.fishrank.from.v1', 'destin'); document.dispatchEvent(new CustomEvent('inletchange', { detail: 'destin' })); });
  await page.waitForTimeout(800); await page.reload(); await ready();
  s = await state();
  say(s.c.lng < -84, 'picking another inlet still opens on that water');
  await ctx.close();
}
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : '';
const sizes = { tablet: [{ width: 1280, height: 800 }], upright: [{ width: 800, height: 1280 }], phone: [{ width: 412, height: 915 }, { isMobile: true }], desktop: [{ width: 1600, height: 900 }, { hasTouch: false }] };
await Promise.all(Object.entries(sizes).filter(([n]) => !only || n === only).map(([n, a]) => run(n, ...a).catch((e) => ok(false, `${n}: ${e.message.split('\n')[0]}`))));
await browser.close(); server.close();
console.log(bad ? `${bad} failed` : 'All good.');
process.exit(bad ? 1 : 0);
