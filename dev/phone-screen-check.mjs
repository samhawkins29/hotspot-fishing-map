// The phone held upright (docs/UI-CHECK.md, "The phone screen"): node dev/phone-screen-check.mjs   Needs Playwright.
// The map keeps most of the screen, nothing overlaps, and everything that left the map is still one tap away.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { createRequire } from 'node:module';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const OPTS = { proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }; // no outside servers
const PARTS = ['#btn-from', '#gps-readout', '#rail', '#dock', '#find-me', '#mob-quick', '#top-card', '#route-card', '#info-sheet', '#goto-bar', '#sat-badge:not([hidden])', '.maplibregl-ctrl-group'];

async function app(browser, width, height, { deny = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: true, serviceWorkers: 'block', reducedMotion: 'reduce', ...(deny ? {} : { geolocation: { latitude: 30.38, longitude: -81.2 }, permissions: ['geolocation'] }) });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 40000 });
  await page.click('.safety-ok');
  return { ctx, page, errors };
}
// what stands on the map: which parts touch each other or the edge, and how much of the screen is left as map
const look = (page) => page.evaluate((parts) => {
  const seen = parts.map((s) => [s, document.querySelector(s)]).filter(([, e]) => e?.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map(([s, e]) => [s, e.getBoundingClientRect()]);
  const bad = [];
  for (const [s, r] of seen) if (r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1) bad.push(`${s} off the screen`);
  for (const [a, p] of seen) for (const [b, q] of seen) if (a < b && p.left < q.right - 1 && q.left < p.right - 1 && p.top < q.bottom - 1 && q.top < p.bottom - 1) bad.push(`${a} on ${b}`);
  let free = 0, all = 0;
  for (let x = 5; x < innerWidth; x += 10) for (let y = 5; y < innerHeight; y += 10) { all++; if (document.elementFromPoint(x, y)?.closest('#map')) free++; }
  return { seen: seen.map(([s]) => s), bad, map: Math.round(100 * free / all) };
}, PARTS);
const expanded = (page) => page.evaluate(() => [...document.querySelectorAll('.dock-half')].map((b) => b.getAttribute('aria-expanded')).join());

async function run(browser, name, w, h, { map = 70 } = {}) {
  const { ctx, page, errors } = await app(browser, w, h);
  const clean = async (what, least) => { await page.waitForTimeout(500); const r = await look(page); ok(!r.bad.length && r.map >= least, `${name}, ${what}: nothing overlaps, the map has ${r.map}% of the screen (at least ${least}) ${r.bad.join('; ')}`); return r; };
  const first = await clean('just opened', map);
  ok(first.seen.join() === '#btn-from,#rail,#find-me', `${name}: only the top bar, the bottom bar and Find me (${first.seen})`);

  await page.evaluate(() => { window.hotspot.map.jumpTo({ center: [-80.6, 30.3], zoom: 7.6 }); return window.hotspot.applyViewState({ basemap: 'chart', layers: {}, species: ['wahoo'] }); });
  await page.waitForFunction(() => /No\. 1/.test(document.querySelector('[data-dock="top-card"]')?.textContent || '') && document.querySelector('[data-dock="route-card"]'), null, { timeout: 60000 });
  await page.waitForFunction(() => /\d nm/.test(document.querySelector('[data-dock="route-card"]')?.textContent || ''), null, { timeout: 30000 }).catch(() => {});
  await clean('fish and route on', map - 8);
  const cut = await page.evaluate(() => [...document.querySelectorAll('.dock-half')].filter((b) => b.scrollWidth > b.clientWidth + 1 || b.querySelector('b').scrollWidth > b.querySelector('b').clientWidth + 1).map((b) => b.innerText));
  ok(!cut.length, `${name}: the line shows the fish and the route in full ${cut}`);
  await page.click('[data-dock="route-card"]'); await page.waitForTimeout(300);
  const a = await expanded(page), rt = await page.locator('#route-card').isVisible();
  await page.click('[data-dock="top-card"]'); await page.waitForTimeout(300);
  ok(a === 'false,true' && rt && await expanded(page) === 'true,false' && await page.locator('#route-card').isHidden(), `${name}: the route and the list open one at a time`);
  await clean('list open', 20);
  await page.click('[data-dock="top-card"]'); await page.waitForTimeout(300);
  ok(await page.locator('#top-card').isHidden(), `${name}: a second tap gives the map back`);

  await page.click('#find-me');
  await page.waitForSelector('#gps-readout .ro-pos');
  const gps = () => page.evaluate(() => ['btn-gps', 'btn-follow'].map((i) => document.getElementById(i).getAttribute('aria-pressed')).join());
  const on = await gps(); await page.click('#find-me');
  ok(on === 'true,true' && await gps() === 'true,false', `${name}: Find me turns GPS on and follows; again lets go and GPS stays on (${on})`);
  const m = (await clean('GPS on', map - 16)).seen;
  ok(m.includes('#mob-quick') && m.includes('#gps-readout'), `${name}: Man overboard and the position show`);

  await page.click('[data-dock="top-card"]'); await clean('list open with GPS on', 12);
  await page.locator('.ts-list button').first().click();
  await page.waitForSelector('#info-sheet:not([hidden])'); await page.waitForTimeout(2500);
  const low = (await clean('spot card', 12)) && (await page.locator('#info-sheet').boundingBox()).height;
  await page.click('.grip'); await page.waitForTimeout(300);
  const tall = (await page.locator('#info-sheet').boundingBox()).height;
  ok(tall >= low && (h < 640 || tall > low + 60), `${name}: the handle makes the spot card taller (${Math.round(low)} to ${Math.round(tall)} px)`);
  await clean('tall spot card', 0);
  await page.locator('#info-sheet [data-onw="goto"]').click(); await page.waitForTimeout(900);
  const go = await clean('on the way to a spot', 25);
  ok(go.seen.includes('#goto-bar') && go.seen.includes('#mob-quick'), `${name}: the Go To bar and Man overboard show together`);
  await page.click('.onw-stop');

  await page.click('#btn-me'); await page.click('#me-settings'); await page.waitForTimeout(200);
  ok(await page.locator('#settings-menu').isVisible() && await page.locator('#me-menu').isHidden(), `${name}: Me > Settings opens Settings`);
  await page.click('#btn-zoom'); await page.locator('#settings-menu .close-btn').click();
  ok(await page.locator('.maplibregl-ctrl-zoom-in').isVisible(), `${name}: Settings > Zoom buttons brings them back`);
  if (h >= 640) await clean('zoom buttons on', 0);
  ok(!errors.length, `${name}: no page errors ${errors.slice(0, 2)}`);
  await ctx.close();
}

async function closedAndDenied(browser) {
  const { ctx, page } = await app(browser, 384, 740, { deny: true });
  await page.click('#find-me');
  await page.waitForFunction(() => /permission|unavailable/i.test(document.getElementById('gps-readout').textContent), null, { timeout: 15000 }).catch(() => {});
  ok(await page.locator('#gps-readout').isVisible(), `no permission: the top bar says so (${await page.locator('#gps-readout').innerText()})`);
  // the words next to a closed fish are never folded away
  const id = await page.evaluate(async () => {
    for (const f of ['gag', 'red_snapper', 'snook', 'black_grouper', 'red_grouper', 'greater_amberjack']) {
      await window.hotspot.applyViewState({ basemap: 'chart', layers: {}, species: [f] });
      await new Promise((r) => setTimeout(r, 2500));
      if (document.querySelector('#dock .dock-closed')?.getClientRects().length) return f;
    }
    return '';
  });
  ok(id, `a closed fish says Closed on the folded line (${id || 'none found: is every one of them open today?'})`);
  await ctx.close();
}

const a = await chromium.launch(OPTS), b = await chromium.launch({ ...OPTS, args: ['--blink-settings=defaultFontSize=24'] });
const jobs = [() => run(a, 'Galaxy phone', 384, 740), () => run(b, 'large text', 393, 760, { map: 64 }), () => run(a, 'small phone', 320, 568, { map: 66 }), () => closedAndDenied(a)];
const next = async () => { for (let j; (j = jobs.shift());) await j().catch((e) => ok(false, e.message.slice(0, 300))); };
await Promise.all([next(), next(), next()]);
await a.close(); await b.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);
