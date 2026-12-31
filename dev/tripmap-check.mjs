// Plan > My trip on the map, the switch that hides or shows the planned trip: node dev/tripmap-check.mjs   Needs Playwright.
// Off and on again keeps the same trip, it is as you left it after a reload and with no signal, a saved trip shows its own stops, a
// trolling line the planner drew goes away with what it turned on, and a day that has passed starts clear. --shots <folder> saves pictures.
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
const at = process.argv.indexOf('--shots'), dir = at > 0 ? process.argv[at + 1] : null;
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }); // no outside servers
const url = `http://localhost:${server.address().port}/`;

async function run(name, width, height, full) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: full ? 'allow' : 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  const ready = async () => {
    await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
    const agree = page.locator('button:has-text("I agree")').first();
    if (await agree.isVisible().catch(() => false)) await agree.click();
  };
  const settled = () => page.waitForFunction(() => !document.querySelector('#trip-sheet .rp-busy') && document.querySelector('#trip-sheet .dp-next'), null, { timeout: 60000 });
  const stops = () => page.evaluate(async () => { const s = window.hotspot.map.getSource('dayplan'); if (!s) return ''; const d = await s.getData(); return d.features.map((f) => f.properties.who ? `${f.properties.n} ${f.properties.who} ${f.geometry.coordinates}` : `line of ${f.geometry.coordinates.length}`).join('; '); });
  const row = () => page.getAttribute('#tm-tripmap', 'aria-pressed');
  const press = async () => { if (await page.locator('#plan-menu').isHidden()) await page.click('#btn-plan'); await page.click('#tm-tripmap'); };
  const trip = () => page.evaluate(() => { const t = JSON.parse(localStorage.getItem('hotspot.tripprep.v1')); return JSON.stringify([t.date, t.fish, t.day.spots, t.day.order, t.day.text]); });
  const shot = async (n) => { if (dir) { await page.waitForTimeout(1500); await page.screenshot({ path: `${dir}/${name}-${n}.png` }); } };
  const state = () => page.evaluate(() => { const v = window.hotspot.viewState(); delete v.camera; return JSON.stringify(v); });

  await page.goto(url); await ready();
  await page.click('#btn-plan');
  ok(await row() === null && await page.isVisible('#tm-tripmap-hint'), `${name}: no trip yet, so the row says to plan one first`);
  await shot('no-trip');
  await page.click('#tm-tripmap'); await settled();
  ok(await page.isVisible('#trip-sheet'), `${name}: and a tap opens Plan my trip`);
  await page.evaluate(() => document.dispatchEvent(new CustomEvent('plantrip', { detail: { fish: ['vermilion_snapper', 'wahoo'] } }))); await settled(); // two stops, so there is an order
  await page.click('.dp-tabs [data-tp-tab="day"]'); await settled(); await page.waitForSelector('.dp-stop', { timeout: 40000 });
  await page.click('#trip-sheet .close-btn');
  ok(await stops() === '' && await row() === 'false', `${name}: a planned trip stays off the map until you ask`);
  const kept = await trip(), calm = await state();
  await page.click('#btn-plan'); await shot('off'); await page.click('#tm-tripmap');
  const first = await stops();
  ok(/^1 .*; 2 /.test(first) && await row() === 'true' && await page.locator('#plan-menu').isHidden() && await page.isVisible('#dp-pick'), `${name}: on shows the stops (${first.slice(0, 70)})`);
  await shot('on');
  await page.click('#btn-plan');
  ok(await page.locator('#dp-pick').isHidden(), `${name}: the bar over the map makes room for the menu`);
  await shot('on-menu');
  const cam = () => page.evaluate(() => { const c = window.hotspot.map.getCenter(); return `${c.lng.toFixed(3)},${c.lat.toFixed(3)},${window.hotspot.map.getZoom().toFixed(1)}`; });
  const here = await cam();
  await page.click('#tm-tripmap');
  ok(await stops() === '' && await row() === 'false', `${name}: off takes them away`);
  ok(await trip() === kept && await state() === calm, `${name}: the trip is untouched, and so is everything else on the map`);
  await page.click('#tm-tripmap');
  ok(await stops() === first && await cam() === here, `${name}: on again brings the same trip back, without moving the map`);
  await page.click('#dp-pick [data-off]');
  ok(await row() === 'false', `${name}: Take them off is the same switch`);
  await press();
  await page.reload(); await ready();
  await page.waitForFunction(() => window.hotspot.map.getSource('dayplan'), null, { timeout: 20000 }).catch(() => {});
  ok(await stops() === first && await row() === 'true' && await page.locator('#dp-pick').isHidden(), `${name}: still on after the app is closed and opened, quietly`);
  if (full) {
    // the bar works before anything else of the trip has loaded
    const p = await page.evaluate(async () => { const m = window.hotspot.map, f = (await m.getSource('dayplan').getData()).features[0]; m.jumpTo({ center: f.geometry.coordinates }); const r = m.getContainer().getBoundingClientRect(), q = m.project(f.geometry.coordinates); return { x: r.left + q.x, y: r.top + q.y }; });
    await page.mouse.click(p.x, p.y);
    await page.click('#dp-pick [data-back]'); await settled();
    ok(await page.isVisible('.dp-stop'), 'Back to my day opens the day right after a reload');
    // the stops follow the trip while it changes
    const ids = await page.$$eval('.dp-stop [data-dp-go]', (x) => x.map((e) => e.dataset.dpGo));
    {
      const swapped = await page.evaluate((id) => { const b = document.querySelector(`[data-dp-down="${id}"]`); if (!b) return false; b.click(); return true; }, ids[0]);
      await page.waitForTimeout(500);
      const now = await stops();
      ok(swapped && now !== first && now.split('; ').length === first.split('; ').length, `a new order renumbers them (${now.replace(/ -?[\d.,-]+(;|$)/g, '$1')})`);
    }
    // a saved trip shows its own stops
    await page.click('[data-tp-fold="save"] > summary'); await page.fill('.tp-savename', 'First'); await page.click('[data-tp-save="new"]');
    const one = await stops();
    await page.click('[data-tp-clear]'); await settled();
    for (const id of await page.$$eval('.tp-mine button', (x) => x.slice(1).map((e) => e.dataset.tpFish))) { await page.click(`.tp-mine [data-tp-fish="${id}"]`); await settled(); }
    await page.click('.dp-tabs [data-tp-tab="day"]'); await settled(); await page.waitForTimeout(1500);
    ok(await stops() !== one, 'another trip shows its own stops');
    await page.click('.dp-tabs [data-tp-tab="fish"]');
    await page.click('[data-tp-fold="saved"] > summary'); await page.click('[data-tp-load="0"]'); await settled(); await page.waitForTimeout(500);
    ok(await stops() === one, 'the saved trip brings its stops back');
    await page.click('#trip-sheet .close-btn');
    // a trolling line drawn by the planner
    await press();
    const before = await state();
    await page.evaluate(() => document.dispatchEvent(new CustomEvent('plantrip', { detail: { fish: ['wahoo'] } })));
    await settled(); await page.waitForSelector('[data-dp-map="wahoo"]', { state: 'attached', timeout: 30000 });
    const draw = page.locator('[data-dp-draw="wahoo"]');
    ok(await draw.count() === 1, 'a trolled fish offers a line');
    await draw.evaluate((b) => b.click());
    await page.waitForFunction(() => !/Drawing a trolling line/.test(document.querySelector('#trip-sheet').textContent), null, { timeout: 30000 });
    await settled(); await page.waitForTimeout(1000);
    const drawn = await stops();
    ok(/line of \d+/.test(drawn) && await row() === 'true', `the line belongs to the trip and the switch is on (${drawn.match(/line of \d+/)?.[0] || await page.locator('.dp-note').first().innerText().catch(() => 'no line')})`);
    await page.click('#trip-sheet .close-btn'); await shot('line');
    await press(); await page.waitForTimeout(1500);
    ok(await stops() === '' && await state() === before, 'off takes the line off and puts back the fish and layers from before');
    await press();
    ok(await stops() === drawn && await state() === before, 'on again shows the same line, and nothing else changes');
    // no signal: close the app and open it again
    await page.evaluate(() => navigator.serviceWorker.ready); await page.waitForTimeout(6000);
    await ctx.setOffline(true);
    await page.reload(); await ready();
    await page.waitForFunction(() => window.hotspot.map.getSource('dayplan'), null, { timeout: 20000 }).catch(() => {});
    ok(await stops() === drawn, 'no signal: the trip is still there');
    await press(); ok(await stops() === '', 'no signal: off works');
    await press(); ok(await stops() === drawn, 'no signal: on works');
    await ctx.setOffline(false);
    // the day has passed
    await page.evaluate(() => { const t = JSON.parse(localStorage.getItem('hotspot.tripprep.v1')); t.date = '2020-01-02'; localStorage.setItem('hotspot.tripprep.v1', JSON.stringify(t)); });
    await page.reload(); await ready(); await page.waitForTimeout(1500);
    ok(await stops() === '' && await row() === null, 'a day that has passed starts with a clear map');
  }
  ok(!errors.length, `${name}: no errors ${errors.join(' | ')}`);
  await ctx.close();
}
const went = await Promise.allSettled([run('tablet', 1280, 800, true), run('upright', 800, 1280), run('phone', 393, 852)]);
for (const w of went) if (w.reason) ok(false, w.reason.message.split('\n').slice(0, 4).join(' '));
await browser.close(); server.close();
console.log(fails ? `\n${fails} check(s) failed` : '\nAll trip on the map checks passed');
process.exit(fails ? 1 : 0);
