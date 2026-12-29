// Tides and solunar (Plan > Tides and solunar): node dev/tides-check.mjs [--shots DIR]
// The sun and moon math against an astronomy library, tide and clock helpers, then the sheet in a browser with saved
// NOAA tide times and the clock set to Dec 23, 2026. The browser part needs Playwright.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname } from 'node:path';
import { createRequire } from 'node:module';
import { skyEvents, solunarPeriods, solunarStrength, tideHeight, tidesBetween, floridaZone, dayBounds } from '../js/solunar.js';
import { dayTable } from '../js/tidetable.js';
import { nextMoon } from '../js/moon.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const MIN = 60000, HOUR = 60 * MIN;
const ref = JSON.parse(readFileSync('dev/samples/tides/sky-reference.json'));
const raw = readFileSync('dev/samples/tides/tides_latest.json'), tides = JSON.parse(raw);
const station = (id) => tides.stations.find((s) => s.id === id);

// ---- sun and moon ----
{
  const worst = {};
  let counts = true;
  for (const s of ref.sites) {
    const mine = skyEvents(s.t0 * MIN, s.t1 * MIN, s.lat, s.lon);
    if (mine.length !== s.ev.length) counts = false;
    for (const [kind, t] of s.ev) worst[kind] = Math.max(worst[kind] || 0, Math.min(...mine.filter((e) => e.kind === kind).map((e) => Math.abs(e.t / MIN - t))));
  }
  ok(counts, 'same number of rises, sets and moon passes as the library, 3 places x 3 months');
  for (const [k, v] of Object.entries(worst)) ok(v < 2, `${k} within 2 minutes (worst ${v.toFixed(1)})`);
  const off = Math.max(...ref.moons.map(([k, t]) => Math.abs(nextMoon(k, new Date((t - 5 * 1440) * MIN)) / MIN - t)));
  ok(off < 15, `new and full moons for 14 months within 15 minutes (worst ${off.toFixed(0)})`);
}
// ---- solunar periods ----
{
  const t0 = Date.parse('2026-12-23T05:00Z'), p = solunarPeriods(skyEvents(t0, t0 + 24 * HOUR, 30.39, -81.43));
  ok(p.length >= 3 && p.every((x) => x.end - x.start === (x.type === 'major' ? 2 : 1) * HOUR && Math.abs((x.start + x.end) / 2 - x.t) < 1), 'majors are 2 h, minors 1 h, centered on the moon event');
  const days = Array.from({ length: 15 }, (_, k) => dayTable(tides, station('8720220'), Date.parse('2026-12-23T17:00Z'), k));
  ok(days.every((d) => d.periods.filter((x) => x.type === 'major').length >= 2), 'every day lists its majors, also when one runs over midnight');
  const starts = days.flatMap((d) => d.starts.map((x) => x.t));
  ok(new Set(starts).size === starts.length && starts.length >= 56, 'the two-week table counts each period once');
  ok(solunarStrength(Date.parse('2026-12-24T17:00Z')) === 'strong' && solunarStrength(Date.parse('2026-12-17T17:00Z')) === 'weak' && solunarStrength(Date.parse('2026-12-20T17:00Z')) === 'medium', 'strong at the full moon, weak at the quarter, medium between');
}
// ---- tides ----
{
  const s = station('8720220'), [a, b] = s.e;
  const at = (m) => tideHeight(tides.base, s.e, (tides.base + m) * MIN);
  ok(at(a[0]) === a[1] && Math.abs(at((a[0] + b[0]) / 2) - (a[1] + b[1]) / 2) < 1e-6, 'curve passes through the NOAA heights');
  ok(at(a[0] - 5) === null && at(s.e.at(-1)[0] + 5) === null, 'no height outside the NOAA times');
  const list = tidesBetween(tides.base, s.e, (tides.base + a[0]) * MIN, (tides.base + b[0]) * MIN);
  ok(list.length === 1 && !list[0].high && list[0].ft === a[1], 'day list: the start counts, the end does not');
}
// ---- clock ----
{
  const E = 'America/New_York', C = 'America/Chicago';
  const zones = { 'Pensacola': [30.4, -87.21, C], 'Panama City': [30.15, -85.66, C], 'Blountstown': [30.44, -85.04, C], 'Port St. Joe': [29.87, -85.39, E], 'Indian Pass': [29.69, -85.22, E], 'Apalachicola': [29.72, -84.98, E], 'Mayport': [30.4, -81.4, E], 'Key West': [24.55, -81.8, E] };
  for (const [n, [la, lo, z]] of Object.entries(zones)) ok(floridaZone(la, lo) === z, `${n} is on ${z}`);
  const h = (now, add) => { const b = dayBounds(Date.parse(now), E, add); return [new Date(b.start).toISOString().slice(0, 16), (b.end - b.start) / HOUR].join(' '); };
  ok(h('2026-12-24T03:00Z', 0) === '2026-12-23T05:00 24', '10 PM Eastern is still today');
  ok(h('2027-03-13T17:00Z', 1) === '2027-03-14T05:00 23' && h('2027-11-06T17:00Z', 1) === '2027-11-07T04:00 25', 'days the clocks change are 23 and 25 hours');
}

// ---- the sheet ----
const shots = process.argv.indexOf('--shots') > 0 ? process.argv[process.argv.indexOf('--shots') + 1] : null;
const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch();
async function open(viewport, { theme, body = raw } = {}) {
  // the tablet is on Pacific time on purpose: the table must still show the time at the tide station
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/Los_Angeles', deviceScaleFactor: shots ? 2 : 1 });
  await ctx.addInitScript((th) => {
    localStorage.setItem('hotspot.tour.v1', 'done');
    localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    if (th) localStorage.setItem('hotspot.theme.v1', th);
  }, theme);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date('2026-12-23T21:30:00Z') });
  await page.route('**/data/sat/**', (r) => (body && r.request().url().endsWith('tides_latest.json') ? r.fulfill({ body }) : r.fulfill({ status: 404 })));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot, null, { timeout: 30000 });
  await page.locator('button:has-text("I agree")').first().click({ timeout: 8000 });
  if (await page.locator('#today-sheet .close-btn').isVisible()) await page.click('#today-sheet .close-btn');
  await page.click('#btn-plan');
  await page.click('#plan-more summary');
  await page.click('#tm-tides');
  await page.waitForFunction(() => /\S/.test(document.querySelector('#tides-sheet').innerText));
  return { page, errors };
}
const text = (page) => page.evaluate(() => document.querySelector('#tides-sheet').innerText.replace(/\s+/g, ' '));
const wide = (page) => page.evaluate(() => { const s = document.querySelector('#tides-sheet'); return s.scrollWidth > s.clientWidth + 1; });
{
  const { page, errors } = await open({ width: 1280, height: 800 });
  let t = await text(page);
  ok(/Nearest to the map: Mayport/.test(t), 'opens on the station nearest the map');
  ok(/Falling now, about [\d.-]+ ft\. Low -0\.4 ft at 5:\d\d PM|(Rising|Falling) now/.test(t), `says what the water is doing now (${t.match(/(Rising|Falling) now[^.]*\.\d* ?[^.]*/)?.[0]})`);
  const want = tidesBetween(tides.base, station('8720220').e, Date.parse('2026-12-23T05:00Z'), Date.parse('2026-12-24T05:00Z'))
    .map((e) => `${e.high ? 'High' : 'Low'} ${new Date(e.t).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: 'numeric', minute: '2-digit' })} ${e.ft.toFixed(1)} ft`.replace(/\s+/g, ' '));
  ok(want.length >= 3 && want.every((w) => t.includes(w)), `the day's NOAA highs and lows in Eastern time (${want.join('; ')})`);
  ok((t.match(/Moon (overhead|underfoot)/g) || []).length >= 2 && /not proven/.test(t), 'the majors are listed, and it says solunar is not proven');
  ok(/Full moon/i.test(t), 'full moon on Dec 23 (8:28 PM Eastern)');
  ok(await page.locator('.tt-weeks tbody tr').count() === 15, '15 days in the table');
  const box = await page.locator('.tt-chart').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  ok(/^\d+:\d\d (AM|PM): about/.test(await page.locator('.tt-read').innerText()), 'touching the curve reads the height');
  if (shots) await page.screenshot({ path: `${shots}/tablet-day.png` });
  await page.click('[data-tt-weeks] > summary');
  await page.locator('.tt-weeks [data-day="3"]').click();
  ok(/Sat, Dec 26/.test(await page.locator('.tt-day b').innerText()), 'tapping a day opens it');
  if (shots) { await page.evaluate(() => { document.querySelector('.tt-weeks').scrollIntoView(); }); await page.screenshot({ path: `${shots}/tablet-weeks.png` }); }
  await page.click('[data-act="help"]');
  ok(/printed depth plus the height/.test(await text(page)), 'the explanation opens');
  if (shots) { await page.evaluate(() => { document.querySelector('.tt-help').scrollIntoView(); }); await page.screenshot({ path: `${shots}/tablet-help.png` }); }
  await page.selectOption('[data-place]', '8729840');
  await page.waitForFunction(() => /Central time/.test(document.querySelector('#tides-sheet').innerText));
  t = await text(page);
  ok(/Tides: NOAA CO-OPS predictions for Pensacola/.test(t), 'picking Pensacola switches to Central time');
  await page.click('#btn-layers');
  ok(await page.locator('#tides-sheet').isHidden(), 'opening Layers closes it (one sheet at a time)');
  await page.click('#btn-plan'); await page.click('#tm-today');
  await page.click('#today-sheet [data-act="tides"]');
  ok(await page.locator('#tides-sheet').isVisible() && await page.locator('#today-sheet').isHidden(), 'the Today card opens it');
  await page.click('#tides-sheet .close-btn');
  ok(await page.locator('#tides-sheet').isHidden() && !errors.length, `X closes it, no page errors ${errors.join('; ')}`);
}
for (const [name, vp, o] of [['phone', { width: 390, height: 844 }], ['narrow phone', { width: 360, height: 740 }], ['upright', { width: 800, height: 1280 }, { theme: 'night' }], ['sun', { width: 1280, height: 800 }, { theme: 'sun' }]]) {
  const { page, errors } = await open(vp, o);
  await page.click('[data-tt-weeks] > summary');
  ok(!(await wide(page)) && !errors.length, `${name}: fits, nothing runs off the side`);
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
  if (shots && name === 'phone') { await page.evaluate(() => document.querySelector('.tt-weeks').scrollIntoView()); await page.screenshot({ path: `${shots}/phone-weeks.png` }); }
}
{
  const { page, errors } = await open({ width: 1280, height: 800 }, { body: null });
  await page.waitForFunction(() => /No tide times saved/.test(document.querySelector('#tides-sheet').innerText));
  ok(!errors.length, 'no saved tide times: says so plainly');
  const old = structuredClone(tides);
  for (const s of old.stations) s.e = s.e.filter((e) => e[0] < 2 * 1440);
  const b = await open({ width: 1280, height: 800 }, { body: JSON.stringify(old) });
  await b.page.click('[data-tt-weeks] > summary');
  await b.page.locator('.tt-weeks [data-day="5"]').click();
  ok(/No NOAA tide times for this day yet/.test(await text(b.page)) && /Moon overhead/.test(await text(b.page)) && !b.errors.length, 'past the saved tides: says so, solunar still works');
}
await browser.close();
server.close();
console.log(fails ? `\n${fails} FAILED` : '\nAll tide and solunar checks passed');
process.exit(fails ? 1 : 0);
