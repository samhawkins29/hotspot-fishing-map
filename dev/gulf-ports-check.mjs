// Ports from Alabama to Texas (docs/LEAVING.md): node dev/gulf-ports-check.mjs [data | phone | tablet] [--shots DIR]   Needs Playwright (not for data).
// The data: every place goes out of a pass we offer, on water. Then the app: Florida is never offered another state's ports, a port over there never
// shows Florida's scores or seasons, and the weather, tides and trip follow it.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { createRequire } from 'node:module';
import { INLETS, GULF_INLETS, PORTS, nearestInlet, nearInlets, outAtSea, waterOff, wayIn } from '../js/inlets.js';
import { tipsFor } from '../js/tripprep-engine.js';
import { stateAt, noScores } from '../js/staterules.js';

const args = process.argv.slice(2), shots = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : '', only = args.find((a) => ['data', 'phone', 'tablet'].includes(a));
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

if (!only || only === 'data') {
  const G = JSON.parse(await readFile('data/gulf-launches.json', 'utf8')), all = [...G.ramps, ...G.marinas], ids = new Set(GULF_INLETS.map((i) => i.id));
  ok(new Set(PORTS.map((i) => i.id)).size === PORTS.length, `${PORTS.length} ports, no id twice`);
  ok(all.every((x) => x.out.length && x.out.every(([id, nm]) => ids.has(id) && nm >= 0 && nm <= 40)), `${G.ramps.length} ramps and ${G.marinas.length} marinas go out of a pass we offer`);
  ok(new Set(all.map((x) => x.id)).size === all.length && all.every((x) => x.name && G.sources[x.src]), 'every place has its own id, a name and a source');
  ok(!/\d{3}[-. )]*\d{3}[-. ]*\d{4}/.test(JSON.stringify(all)), 'no phone numbers');
  ok(GULF_INLETS.every((i) => stateAt(i.lon, i.lat) === i.state), 'each pass is off the state it says');
  ok(Object.keys(G.caution).every((id) => ids.has(id)), 'every warning belongs to a pass we offer');
  ok(GULF_INLETS.every((i) => G.caution[i.id]), 'every pass has a warning from the Coast Pilot');
  ok(INLETS.every((i) => !i.state && !noScores(i)) && GULF_INLETS.every((i) => /real catches/.test(noScores(i))), 'only the new ports say they have no scores');
  ok(nearestInlet(30.2, -87.4).id === 'pensacola' && nearestInlet(30.2, -87.6).id === 'perdido', 'the nearest port stays on its own side of the Florida line');
  ok(nearInlets({ lat: 30.1, lon: -87.45 }).some((p) => p.id === 'perdido'), 'Head in offers the closest pass on either side: that one is about safety');
  const box = [[-81.9, 29.9], [-80.4, 30.9]], inside = (b, i) => i.lon > b[0][0] && i.lon < b[1][0] && i.lat > b[0][1] && i.lat < b[1][1];
  ok(GULF_INLETS.every((i) => inside(waterOff(i, box), i)), 'the map box off each pass holds the pass');
  const off = (i, nm) => { const a = (i.sea ?? 180) * Math.PI / 180; return { lat: i.lat + nm / 60 * Math.cos(a), lon: i.lon + nm / 60 * Math.sin(a) / Math.cos(i.lat * Math.PI / 180) }; };
  ok(GULF_INLETS.every((i) => outAtSea(off(i, 4), 60) && !outAtSea(off(i, -4), 10)), '4 nm outside each pass counts as out, 4 nm inside does not');
  const near = JSON.parse(await readFile('data/guides/live-bait.json', 'utf8')), baits = JSON.stringify(near).match(/"near":\[[^\]]*\]/g).join('');
  ok(GULF_INLETS.every((i) => baits.includes(`"${i.id}"`)), 'the live bait guide has a part for every pass');
  const tips = JSON.parse(await readFile('data/expert-tips.json', 'utf8')); tips.grades = JSON.parse(await readFile('data/tip-grades.json', 'utf8'));
  ok(tipsFor(tips, 'cobia', 'MS', 7).some((t) => t.regions.includes('MS')) && !tipsFor(tips, 'cobia', 'NE', 7).some((t) => t.regions.includes('MS')), "a Biloxi captain's July cobia tip shows in Mississippi, not in Jacksonville");
  ok(wayIn({ lat: 29.0, lon: -94.4 }, GULF_INLETS.find((i) => i.id === 'galveston')).nm < 30, 'Head in works to Galveston');
}

if (only !== 'data') {
  const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
  const server = http.createServer(async (req, res) => {
    const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
    try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
  });
  await new Promise((r) => server.listen(0, r));
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
  for (const [name, width, height] of [['phone', 412, 915], ['tablet', 1205, 800]]) {
    if (only && only !== name) continue;
    const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 500, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York', deviceScaleFactor: shots ? 2 : 1 });
    await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); localStorage.setItem('hotspot.calm.v1', '1'); });
    const page = await ctx.newPage(), errors = [], asked = [];
    page.setDefaultTimeout(20000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => { if (/^western data/.test(m.text())) errors.push(m.text()); }); // a part of the app that broke when the west was on before it was ready
    page.on('request', (r) => asked.push(new URL(r.url()).pathname));
    const snap = async (n) => { if (shots) await page.screenshot({ path: `${shots}/${name}-${n}.png` }); };
    await page.goto(`http://localhost:${server.address().port}/`);
    await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
    await page.waitForSelector('.safety-ok'); await page.evaluate(() => document.querySelector('.safety-ok').click());
    const text = (s) => page.evaluate((q) => document.querySelector(q)?.innerText || '', s);
    const press = (s) => page.evaluate((q) => document.querySelector(q).click(), s);
    ok(!asked.some((p) => p.includes('gulf-launches')), `${name}: opening in Florida reads none of it`);

    const openFrom = async () => { await press('#btn-from'); await page.waitForSelector('#leaving-sheet .lv-row'); };
    await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-87.2, 30.3], zoom: 9 }));
    await openFrom();
    for (const k of ['ramp', 'marina', 'inlet']) { await press(`#leaving-sheet [data-lv-kind="${k}"]`); ok(!/Alabama|Perdido Pass/.test(await text('#leaving-sheet .lv-results')), `${name}: at Pensacola the ${k} list is Florida's only`); }
    await page.fill('#leaving-sheet .lv-search', 'mississippi biloxi');
    await page.waitForTimeout(150);
    ok(/Mississippi/.test(await text('#leaving-sheet .lv-results')), `${name}: a search finds them from Florida`);
    await snap('1-search');
    await page.fill('#leaving-sheet .lv-search', 'Kuhn St');
    await page.waitForTimeout(150);
    await press('#leaving-sheet .lv-row');
    await page.waitForFunction(() => window.hotspot.map.getCenter().lng < -88);
    await page.waitForTimeout(1500);
    ok(/Kuhn St/.test(await text('#btn-from')), `${name}: the button says the ramp in Biloxi`);
    await snap('2-map');
    await openFrom();
    const now = await text('#leaving-sheet .lv-now');
    ok(/NOAA's register.*2026/.test(now) && /Coast Pilot/.test(now), `${name}: it says where the ramp comes from and gives the pass's warning`);
    ok(!/Pensacola|Destin/.test(await text('#leaving-sheet .lv-results')) && /Mississippi/.test(await text('#leaving-sheet .lv-results')), `${name}: the list there is that side's only`);
    await snap('3-leaving');
    await press('#leaving-sheet [data-lv-close]');

    await page.waitForTimeout(4000); // the scores load
    await page.evaluate(() => window.hotspot.fishRank.open()); await page.waitForTimeout(1500);
    let t = await text('#fishrank-sheet');
    ok(/No list of best fish or spots off Mississippi yet/.test(t) && !/\/100/.test(t), `${name}: Fish to target now says there are no scores there`);
    await snap('4-target'); await press('#fishrank-sheet [data-fk-close]');
    await page.evaluate(() => window.hotspot.ramps.open()); await page.waitForTimeout(800);
    t = await text('#ramps-sheet');
    ok(/No list of best fish or spots off Mississippi yet/.test(t), `${name}: Best ramp says so too`);
    await press('#ramps-sheet [data-rp-close]');

    await page.evaluate(() => (document.querySelector('#tm-trip') || document.querySelector('#btn-trip')).click()); await page.waitForTimeout(2500); await snap('5-trip'); await page.waitForSelector('#trip-sheet .tp-fish-chip');
    await page.waitForTimeout(1000);
    t = await text('#trip-sheet');
    ok(/No list of best fish or spots off Mississippi yet/.test(t) && !/peak|slow this month|Best scores/.test(t) && !(await page.$('#trip-sheet .tp-fish-chip.on')), `${name}: Plan my trip picks nothing and calls no month good or slow`);
    await snap('5-trip');
    await press('#trip-sheet [data-tp-kind="reef_bottom"], #trip-sheet [data-tp-kind="reef"]'); await page.waitForTimeout(600); await press('#trip-sheet [data-tp-fish="greater_amberjack"]'); await page.waitForTimeout(600);
    await press('#trip-sheet [data-tp-tab="day"]'); await page.waitForTimeout(2500);
    t = await text('#trip-sheet');
    ok(/Pick a spot on the map/.test(t) && !/of 100/.test(t), `${name}: the day asks for your own spot`);
    await snap('6-day');
    // your own spot: a reef 12 nm out
    await page.evaluate(() => document.querySelector('#trip-sheet [data-dp-map]').click()); await page.waitForTimeout(500);
    await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-88.75, 30.05], zoom: 11 })); await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelector('.dp-pickbar [data-ok]').click()); await page.waitForTimeout(4000);
    t = await text('#trip-sheet');
    ok(/\d+ nm run · \d+ ft/.test(t) && !/of 100|MyFWC|FWC Fish Rules/.test(t), `${name}: a spot you pick makes a day plan, with no score and not Florida's rules`);
    if (process.env.SHOW) console.log(t);
    await snap('6b-day');
    // looked at again later, as the day comes nearer (js/tripwatch.js)
    await press('#trip-sheet [data-tp-close]'); await page.waitForTimeout(500);
    const checked = await page.evaluate(() => window.hotspot.tripPrep.check().then(() => window.hotspot.tripPrep.trip.day.spots.greater_amberjack, (e) => ({ err: e.message })));
    ok(checked && !checked.err && !checked.score && checked.auto === false, `${name}: looked at again, your spot stays put and still has no score${checked?.err ? `: ${checked.err}` : ''}`);
    await page.evaluate(() => document.querySelector('#tm-trip').click()); await page.waitForTimeout(2000);
    await press('#trip-sheet [data-tp-tab="ready"]'); await page.waitForTimeout(800);
    await page.evaluate(() => { for (const d of document.querySelectorAll('#trip-sheet .tp-gearfold')) if (!d.open) d.querySelector('summary').click(); }); await page.waitForTimeout(1200);
    t = await text('#trip-sheet');
    ok(/Mississippi/.test(t) && /Season not tested here yet/.test(t) && !/Best here|Water \d+.\d+ °F|Bottom \d/.test(t), `${name}: gear and tips for Mississippi, no Florida season, depth or temperature`);
    ok(!/FWC/.test(await text('#trip-sheet .tp-rules')) && !/confirm with FWC|FWC Fish Rules/.test(t), `${name}: its rules are not Florida's`);
    await snap('7-ready');
    await press('#trip-sheet [data-tp-close]');

    // a guide's rules are the state's, not Florida's
    await press('#tm-guides'); await page.waitForSelector('#guides-sheet [data-gd-open="grouper"]', { state: 'attached' }); await press('#guides-sheet [data-gd-open="grouper"]'); await page.waitForTimeout(2500);
    t = await page.evaluate(() => [...document.querySelectorAll('#guides-sheet .gd-rules')].map((e) => e.textContent).join(' '));
    ok(/Mississippi/.test(t) && !/Atlantic side|MyFWC/.test(t), `${name}: the grouper guide gives Mississippi's rules`);
    await press('#guides-sheet .close-btn');
    // the trolling route and the top spots don't bring Florida's scores along
    await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-88.0, 29.6], zoom: 8 })); await press('#btn-route'); await page.waitForTimeout(3000);
    t = await page.evaluate(() => document.body.innerText);
    ok(/there is no line to draw/.test(t) || !/Trolling route/.test(t), `${name}: no trolling line out of Biloxi`);
    await press('#btn-route');
    await page.evaluate(() => (document.querySelector('#tm-today') || document.querySelector('#tm-weather')).click()); await page.waitForTimeout(2500);
    t = await text('#today-sheet');
    ok(/Little Dog Keys Pass/.test(t), `${name}: Weather and tides is for the pass`);
    await snap('8-weather');
    await page.reload(); await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 }); await page.waitForTimeout(500);
    ok(await page.evaluate(() => window.hotspot.map.getCenter().lng < -87.9) && /Kuhn St/.test(await text('#btn-from')), `${name}: the app opens there next time`);
    ok(!errors.length, `${name}: no errors on the page${errors.length ? `: ${errors.slice(0, 3).join(' | ')}` : ''}`);
    await ctx.close();
    // the other states' file missing: Florida's own list still opens
    const c2 = await browser.newContext({ viewport: { width, height }, serviceWorkers: 'block' }), p2 = await c2.newPage();
    await c2.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
    await p2.route('**/gulf-launches.json', (r) => r.abort());
    await p2.goto(`http://localhost:${server.address().port}/`); await p2.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
    await p2.evaluate(() => { document.querySelector('.safety-ok')?.click(); document.querySelector('#btn-from').click(); });
    ok(await p2.waitForSelector('#leaving-sheet .lv-row', { timeout: 15000 }).then(() => true, () => false), `${name}: without the other states' file Florida's list still opens`);
    await c2.close();
  }
  await browser.close(); server.close();
}
console.log(fails ? `${fails} FAILED` : 'All good'); process.exit(fails ? 1 : 0);
