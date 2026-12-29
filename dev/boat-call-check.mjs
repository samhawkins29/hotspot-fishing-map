// Your boat on Weather and tides (Playwright): typing it in changes the call, bad numbers are refused, it is kept, it fits every
// screen, and Plan my trip uses the same boat.   node dev/boat-call-check.mjs [--shots DIR]
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml' };
let bad = 0;
const ok = (c, what) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${what}`); if (!c) bad++; };

// NWS Jacksonville's own words for Saturday, Dec 26 2026
const zone = (id, name, west, east, text) => ({ id, name, lat: 30.3, lon: (west + east) / 2, updated: '2026-12-26T05:00:00-05:00', rings: [[[west, 29.9], [east, 29.9], [east, 30.7], [west, 30.7], [west, 29.9]]], periods: [{ name: 'Today', text }] });
const FORECAST = JSON.stringify({ generated: '2026-12-26T10:00:00Z', alerts: [], zones: [
  zone('AMZ452', 'Fernandina Beach to St. Augustine FL out 20 NM', -81.5, -81, 'Northeast winds 10 to 15 knots. Seas 3 to 4 feet, occasionally to 5 feet. Wave Detail: Northeast 4 feet at 7 seconds.'),
  zone('AMZ472', 'Fernandina Beach to St. Augustine FL from 20 to 60 NM', -81, -80.2, 'Northeast winds 10 to 15 knots. Seas 3 to 5 feet, occasionally to 6 feet. Wave Detail: Northeast 4 feet at 8 seconds.')] });
const server = http.createServer(async (q, r) => {
  let p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (p.endsWith('/')) p += 'index.html';
  if (p.endsWith('forecast_latest.json')) { r.writeHead(200, { 'content-type': 'application/json' }).end(FORECAST); return; }
  try { const b = await readFile(join(ROOT, normalize(p))); r.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { r.writeHead(404).end(); }
});
await new Promise((go) => server.listen(0, go));
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }); // no outside servers
if (SHOTS) await mkdir(SHOTS, { recursive: true });

async function run(name, viewport, { text = 1, theme = null } = {}) {
  const say = (c, what) => ok(c, `${name}: ${what}`);
  const ctx = await browser.newContext({ viewport, hasTouch: true, serviceWorkers: 'block', timezoneId: 'America/New_York', deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript((theme) => {
    localStorage.setItem('hotspot.tour.v1', 'done');
    if (theme) localStorage.setItem('hotspot.theme', theme);
    const D = Date, off = D.parse('2026-12-26T12:00:00Z') - D.now(); // Saturday, 7 AM in Jacksonville
    window.Date = class extends D { constructor(...a) { if (a.length) super(...a); else super(D.now() + off); } static now() { return D.now() + off; } };
  }, theme);
  const page = await ctx.newPage(), S = '#today-sheet ';
  page.on('pageerror', (e) => say(false, `page error: ${e.message}`));
  const shot = (n) => (SHOTS ? page.screenshot({ path: join(SHOTS, `${name}-${n}.png`) }) : null);
  const call = () => page.evaluate(() => document.querySelector('#today-sheet .td-call').innerText.replace(/\n/g, ' | '));
  const until = (sel, re) => page.waitForFunction(([s, src]) => new RegExp(src).test(document.querySelector(s)?.innerText || ''), [S + sel, re], { timeout: 8000 }).then(() => true, () => false);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
  await page.locator('button:has-text("I agree")').first().click();
  if (text > 1) await page.addStyleTag({ content: `html{font-size:${text * 100}%!important}` });
  await page.evaluate(() => { hotspot.map.jumpTo({ center: [-80.6, 30.3], zoom: 9 }); document.querySelector('#tm-today').click(); });
  await page.waitForSelector(S + '.td-call');
  say(/^Stay in/.test(await call()), `no boat, 20 to 60 miles: ${await call()}`);
  await shot(1);

  await page.click(S + '[data-act=boat]');
  say(await page.evaluate(() => document.activeElement.dataset.tdBoat === 'lengthFt'), 'Add your boat opens the fields and lands on the length');
  await shot(2);
  await page.keyboard.type('28');
  await page.keyboard.press('Tab');
  say(await until('[data-td-fold=adjust]', 'Both numbers are needed'), 'a length alone asks for the side');
  say(await page.evaluate(() => document.activeElement.dataset.tdBoat === 'sideIn'), 'the next field keeps the focus');
  await page.keyboard.type('2');
  await page.keyboard.press('Tab');
  say(await until('[role=alert]', '4 to 72 inches') && /^Stay in/.test(await call()), 'a side typed in feet is refused, with the reason');
  await page.fill(S + '[data-td-boat=sideIn]', '28');
  await page.keyboard.press('Tab');
  say(await until('.td-boat', '28 ft boat: limit 5\\.1 ft'), `the card says whose limit it is: ${await page.innerText(S + '.td-boat')}`);
  say(/^Think twice/.test(await call()), `28 ft boat, 20 to 60 miles: ${await call()}`);
  await page.click(S + '[data-act=eng1]');
  say(await until('.td-boat', 'no backup') && /^Think twice/.test(await call()), 'one engine: a note, the same call');
  await shot(3);
  const fit = await page.evaluate(() => { const s = document.querySelector('#today-sheet'); return { over: s.scrollWidth - s.clientWidth, small: [...s.querySelectorAll('button:not(.dp-link), input')].filter((x) => x.offsetParent && x.getBoundingClientRect().height < 43).map((x) => x.textContent || x.outerHTML.slice(0, 60)), cut: [...s.querySelectorAll('button, .tp-field, .tp-field span')].filter((x) => x.offsetWidth && x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent) }; });
  say(fit.over <= 0 && !fit.small.length && !fit.cut.length, `everything fits, buttons are big enough ${JSON.stringify(fit)}`);
  // a slip, a map that moves while you type, and a press that lands during a redraw
  await page.fill(S + '[data-td-boat=sideIn]', '1.5');
  await page.keyboard.press('Tab');
  say(await until('[role=alert]', 'Still using 28') && /5\.1 ft/.test(await page.innerText(S + '.td-boat')), 'a slip keeps the last good number');
  await page.fill(S + '[data-td-boat=lengthFt]', '');
  await page.keyboard.type('2');
  await page.evaluate(() => hotspot.map.jumpTo({ center: [-80.55, 30.3] }));
  await page.waitForTimeout(300);
  await page.keyboard.type('6');
  await page.click(S + '[data-act=eng2]', { delay: 200 });
  say(await until('.td-boat', '26 ft boat') && await page.waitForFunction(() => JSON.parse(localStorage['hotspot.boat.v1']).engines === 2, null, { timeout: 5000 }).then(() => true, () => false), 'half-typed numbers survive a map move, and the press after typing counts');
  await page.fill(S + '[data-td-boat=lengthFt]', '28');
  await page.keyboard.press('Tab');
  await until('.td-boat', '28 ft boat');
  await page.click(S + '[data-act="seas+"]');
  say(await until('[data-td-fold=adjust]', 'seas 4 ft or less'), 'the hand numbers cannot go past the boat');
  await page.click(S + '[data-act="seas-"]');
  say(await until('[data-td-fold=adjust]', 'seas 3 ft or less'), 'the hand numbers can make it stricter');
  await page.fill(S + '[data-td-boat=sideIn]', '');
  await page.keyboard.press('Tab');
  await until('.td-boat', 'every boat');
  await page.fill(S + '[data-td-boat=sideIn]', '28');
  await page.keyboard.press('Tab');
  say(await until('.td-boat', '28 ft boat') && await until('[data-td-fold=adjust]', 'seas 3 ft or less'), 'taking the boat out and back keeps the stricter number');
  await page.click(S + '[data-act=reset]');
  say(await until('[data-td-fold=adjust]', 'seas 4 ft or less'), 'Back to your boat\'s numbers');
  await page.evaluate(() => { document.querySelector('#today-sheet').scrollTop = 0; });
  await shot(4);
  await page.evaluate(() => hotspot.map.jumpTo({ center: [-81.25, 30.3] }));
  say(await until('.td-call', '^Go'), `28 ft boat, inside 20 miles: ${await call()}`);
  await shot(5);

  await page.reload();
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
  await page.evaluate(() => { document.querySelector('#today-sheet .close-btn')?.click(); document.dispatchEvent(new CustomEvent('plantrip', { detail: { fish: ['wahoo'] } })); });
  await page.locator('[data-dp-date="2026-12-26"]').click({ timeout: 40000 }).catch(() => {}); // the plan opens on tomorrow
  const plan = await page.waitForFunction(() => /28 ft boat: limit 5\.1 ft/.test(document.querySelector('#trip-sheet')?.innerText || ''), null, { timeout: 40000 }).then(() => true, () => false);
  say(plan, 'the boat is kept, and Plan my trip goes by it');
  await shot(6);
  await ctx.close();
}
await Promise.all([run('tablet', { width: 1280, height: 800 }), run('upright', { width: 800, height: 1280 }), run('phone', { width: 393, height: 852 }), run('large-text', { width: 393, height: 852 }, { text: 1.6 })]);
await browser.close();
server.close();
console.log(bad ? `${bad} failed` : 'all passed');
process.exit(bad ? 1 : 0);
