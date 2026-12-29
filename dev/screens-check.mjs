// What every screen size must keep (docs/UI-CHECK.md, "Man overboard stays in reach"): node dev/screens-check.mjs   Needs Playwright.
// A real finger press, not a scripted click: opening or closing a menu can move the button between finger down and finger up.
// Also: the picked spot stays in sight when the screen turns, Go to shows you and the spot, and a map you dragged stays put.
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
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }); // no outside servers
const OPEN = ['btn-search', 'btn-layers', 'btn-views', 'btn-maps', 'btn-plan', 'btn-tools', 'btn-me', 'btn-settings', 'gps-readout', 'tm-today', 'tm-anchor', 'btn-rules', 'btn-catch', 'tm-trip', 'tm-rigs', 'tm-tides', 'tm-spots', 'tm-guides', 'btn-from'];

async function run(name, width, height, isMobile) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile, serviceWorkers: 'block', reducedMotion: 'reduce', geolocation: { latitude: 30.38, longitude: -81.2 }, permissions: ['geolocation'] });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [], cdp = await ctx.newCDPSession(page);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('dialog', (d) => d.accept()); // "Stop steering back?"
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
  await page.click('.safety-ok');
  await page.evaluate(() => document.getElementById('btn-gps').click());
  await page.waitForSelector('#mob-quick:not([hidden])', { timeout: 15000 });
  const press = async (x, y) => { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] }); await page.waitForTimeout(120); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); };
  let n = 0; const sail = setInterval(() => ctx.setGeolocation({ latitude: 30.38 + (n++ % 2) * 1e-5, longitude: -81.2 }).catch(() => {}), 400); // a boat's GPS never stands still
  const missed = [], left = [], tried = [];
  for (const id of OPEN) {
    if (!(await page.evaluate((i) => { const b = document.getElementById(i); b?.click(); return !!b; }, id))) continue;
    await page.waitForTimeout(350);
    tried.push(id);
    const at = await page.evaluate(() => { const r = document.getElementById('mob-quick').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await press(...at);
    const on = await page.waitForFunction(() => document.body.classList.contains('mob-on'), null, { timeout: 2500 }).then(() => true, () => false);
    if (!on) missed.push(id);
    await page.waitForTimeout(150);
    const open = await page.evaluate(() => [...document.querySelectorAll('.sheet, .panel, .tools-menu')].filter((e) => !e.hidden && e.getClientRects().length).map((e) => e.id));
    if (on && open.length) left.push(`${id}: ${open}`);
    if (on) { // it steers back once it has a fix; then stop, for the next one
      await page.waitForSelector('#goto-bar:not([hidden]) .onw-stop', { timeout: 14000 });
      await page.waitForTimeout(100);
      const late = await page.evaluate(() => [...document.querySelectorAll('.sheet, .panel, .tools-menu')].filter((e) => !e.hidden && e.getClientRects().length).map((e) => e.id));
      if (late.length) left.push(`${id}, later: ${late}`);
      await page.evaluate(() => document.querySelector('#goto-bar .onw-stop').click());
    }
    await page.evaluate(() => document.querySelectorAll('.sheet:not([hidden]) .close-btn, .panel:not([hidden]) .close-btn, .tools-menu:not([hidden]) [data-close-menu]').forEach((b) => b.click()));
    await page.waitForSelector('#mob-quick:not([hidden])', { timeout: 5000 });
    await page.waitForSelector('#mob-shield', { state: 'detached' }); // this script presses Stop sooner than a hand can: a second tap counts again after 0.7 s
  }
  ok(!missed.length && tried.length >= 17, `${name}: a finger on Man overboard starts it over each of ${tried.length} sheets and menus ${missed}`);
  ok(!left.length, `${name}: and nothing stays open over the map ${left.join('; ')}`);

  // presses the browser itself would not call a tap. down, what happens meanwhile, up
  const odd = async (what, { during = async () => {}, slide = 0, mouse = false, twice = false, want = true }) => {
    const [x, y] = await page.evaluate(() => { const r = document.getElementById('mob-quick').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    const touch = (type, dy = 0) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y + dy }] });
    if (mouse) { await page.mouse.move(x, y); await page.mouse.down(); } else await touch('touchStart');
    await during();
    for (let i = 1; slide && i <= 5; i++) { if (mouse) await page.mouse.move(x, y + slide * i / 5); else await touch('touchMove', slide * i / 5); }
    if (mouse) await page.mouse.up(); else await touch('touchEnd');
    if (twice) { await page.waitForTimeout(200); await press(x, y); }
    const on = await page.waitForFunction(() => document.body.classList.contains('mob-on'), null, { timeout: want ? 2500 : 800 }).then(() => true, () => false);
    let over = '';
    if (on) {
      await page.waitForSelector('#goto-bar:not([hidden]) .onw-stop', { timeout: 14000 });
      await page.waitForTimeout(400); // a stray tap would have opened a card by now
      over = (await page.evaluate(() => [...document.querySelectorAll('.sheet, .panel, .tools-menu')].filter((e) => !e.hidden && e.getClientRects().length).map((e) => e.id))).join();
      await page.evaluate(() => document.querySelector('#goto-bar .onw-stop').click());
    }
    ok(on === want && !over, `${name}: ${what} ${on ? 'starts' : 'does not start'} Man overboard ${over}`);
    await page.evaluate(() => document.querySelectorAll('.sheet:not([hidden]) .close-btn, .panel:not([hidden]) .close-btn').forEach((b) => b.click()));
    await page.waitForSelector('#mob-quick:not([hidden])', { timeout: 5000 }); await page.waitForSelector('#mob-shield', { state: 'detached' }); await page.waitForTimeout(300);
  };
  const sheetOpens = async () => { await page.evaluate(() => document.getElementById('tm-tides').click()); await page.waitForTimeout(150); };
  await odd('a finger down while a sheet opens and moves the button', { during: sheetOpens });
  await odd('a mouse held down while a sheet opens and moves the button', { during: sheetOpens, mouse: true });
  await odd('a finger held down for 1.5 seconds', { during: () => page.waitForTimeout(1500) });
  await odd('a shaky finger that slides 30 px', { slide: 30 });
  await odd('a finger that slides well away', { slide: 160, want: false });
  await odd('a mouse dragged well away', { slide: 160, mouse: true, want: false });
  await odd('a finger tapping twice', { twice: true });
  await odd('a finger tapping while a palm rests on the button', { during: async () => {
    const r = await page.evaluate(() => { const b = document.getElementById('mob-quick').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; });
    const palm = { x: r[0], y: r[1], id: 0 }, finger = { x: r[0] + 20, y: r[1] - 10, id: 1 };
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [palm, finger] }); await page.waitForTimeout(80);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [palm] }); await page.waitForTimeout(100);
    if (!(await page.evaluate(() => document.body.classList.contains('mob-on')))) ok(false, `${name}: it waited for the palm to lift`);
  } });
  // no sheet may wait for its text before it opens: that is how the button moved by surprise
  await page.route('**/data/regulations.json', async (r) => { await new Promise((z) => setTimeout(z, 1500)); r.continue().catch(() => {}); });
  const late = await page.evaluate(async () => { document.getElementById('btn-rules').click(); await new Promise((z) => setTimeout(z, 100)); return document.getElementById('rules-sheet').hidden; });
  ok(!late, `${name}: Fishing rules opens right away on a weak signal`);
  await page.waitForSelector('#rules-body .rl-where', { timeout: 8000 });
  await page.evaluate(() => document.querySelector('#rules-sheet .close-btn').click());
  await page.waitForTimeout(700);

  // a spot, the screen turned, Go to
  const spot = [-81.12, 30.31];
  const seen = (c) => page.evaluate((k) => { const q = window.hotspot.map.project(k), e = document.elementFromPoint(q.x, q.y); return { ok: !!e?.closest('#map'), at: `${Math.round(q.x)},${Math.round(q.y)} ${e?.id || e?.className || ''}` }; }, c);
  await page.evaluate((k) => { const m = window.hotspot.map; m.jumpTo({ center: k, zoom: 10 }); const p = m.project(k); m.fire('click', { point: p, lngLat: m.unproject(p), originalEvent: new MouseEvent('click') }); }, spot);
  await page.waitForSelector('#info-sheet:not([hidden])'); await page.waitForTimeout(1500);
  let s = await seen(spot);
  ok(s.ok, `${name}: the tapped spot is in sight beside its card (${s.at})`);
  await page.setViewportSize({ width: height, height: width }); await page.waitForTimeout(1500);
  s = await seen(spot);
  ok(s.ok, `${name}: and still is after the screen turns (${s.at})`);
  await page.setViewportSize({ width, height }); await page.waitForTimeout(1500);
  await page.evaluate(() => document.querySelector('#info-sheet [data-onw="goto"]').click()); await page.waitForTimeout(1800);
  s = await seen(spot); const me = await seen([-81.2, 30.38]);
  ok(s.ok && me.ok, `${name}: Go to shows you and the spot (${me.at} and ${s.at})`);
  ok(!errors.length, `${name}: no errors ${errors.join('; ')}`);
  clearInterval(sail); await ctx.close();
}

const only = process.argv[2];
const SIZES = [['phone', 393, 760, true], ['small phone', 375, 553, true], ['phone on its side', 780, 360, true], ['tablet upright', 800, 1280, false], ['tablet sideways', 1280, 800, false]].filter(([n]) => !only || only.split(',').includes(n));
for (let i = 0; i < SIZES.length; i += 3) await Promise.all(SIZES.slice(i, i + 3).map((a) => run(...a).catch((e) => ok(false, `${a[0]}: ${e.message.split('\n')[0]}`))));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'All good');
process.exit(fails ? 1 : 0);
