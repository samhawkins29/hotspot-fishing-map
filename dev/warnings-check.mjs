// Storm warnings: the alert reader, then the layer in a browser: right place, GPS warning, expiry, no signal.
// node dev/warnings-check.mjs [--shots dir]   Needs Playwright.
import { pressMap, startGps } from './map-button.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { summary, parseAlerts, activeAt, shapes } from '../js/warnings.js';

const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : '';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const MIN = 60000, H = 60 * MIN;
const box = (w, s, e, n) => [[w, s], [e, s], [e, n], [w, n], [w, s]];
const ZONES = [{ id: 'AMZ452', name: 'A', rings: [box(-81.4, 30, -80.9, 30.7)] }, { id: 'AMZ472', name: 'B', rings: [box(-80.9, 30, -80.3, 30.7)] }, { id: 'GMZ056', name: 'C', offshore: true, rings: [box(-91, 26, -87, 29.3)] }];
// same shape as api.weather.gov on Dec 24 2026
function alert(event, now, { ugc = [], ring = null, from = -10 * MIN, to = H, ends, status = 'Actual', messageType = 'Alert' } = {}) {
  const iso = (d) => new Date(now + d).toISOString();
  return { id: event + ugc.join(), geometry: ring && { type: 'Polygon', coordinates: [ring] }, properties: { id: event + ugc.join(), event, status, messageType, geocode: { UGC: ugc }, sent: iso(from), onset: iso(from), expires: iso(to), ends: ends === undefined ? iso(to) : ends, description: `<b>${event}</b> text`, instruction: 'Return to port.' } };
}
const SMW = box(-81.2, 30.2, -80.8, 30.6);
const now = Date.now();
const list = (at) => ({ features: [
  alert('Special Marine Warning', at, { ring: SMW, ugc: ['AMZ452'], to: 50 * MIN }),
  alert('Gale Warning', at, { ugc: ['AMZ452'] }), alert('Small Craft Advisory', at, { ugc: ['AMZ452', 'AMZ472'] }),
  alert('Storm Watch', at, { ugc: ['AMZ472'], from: 5 * H, to: 20 * H }), alert('Freeze Warning', at, { ugc: ['FLZ025'] }),
  alert('Tornado Warning', at, { ring: SMW, status: 'Test' }), alert('Special Marine Warning', at, { ring: box(-80.7, 30.2, -80.5, 30.4), messageType: 'Cancel' }),
  alert('Gale Warning', at, { ugc: ['AMZ472'], to: 10 * H, ends: new Date(at - MIN).toISOString() }),
] });
const got = parseAlerts(list(now), ZONES);
ok(got.length === 5, `keeps what matters to a boat; drops freezes, tests and cancelled ones (${got.map((a) => a.event).join(', ')})`);
const inIt = activeAt(got, -81, 30.4, now).map((a) => a.event);
ok(inIt.join() === 'Special Marine Warning,Gale Warning,Small Craft Advisory', 'a spot lists all of its alerts, worst first');
ok(activeAt(got, -80.6, 30.3, now).map((a) => a.event).join() === 'Small Craft Advisory,Storm Watch', 'the event end counts, not the later bulletin time; a watch for tonight is listed');
ok(activeAt(got, -79, 29, now).length === 0 && activeAt(got, -81, 30.4, now + 55 * MIN)[0].event === 'Gale Warning', 'nothing outside, and a warning ends on time');
const fc = shapes(got, now);
ok(fc.features.length === 2 && fc.features.at(-1).properties.level === 2 && fc.features[0].properties.event === 'Gale Warning', 'draws the storm and the gale zone, not advisories or watches');
let threw = false; try { parseAlerts({ title: 'busy' }, ZONES); } catch { threw = true; }
ok(threw, 'an error page is not read as "no warnings"');

const say = (alerts, zones = ZONES) => summary(parseAlerts({ features: alerts }, zones), now), NONE = /^No storm or wind warnings/;
ok(NONE.test(say([])) && NONE.test(say([alert('Small Craft Advisory', now, { ugc: ['AMZ452'] }), alert('Gale Warning', now, { ugc: ['AMZ182'] })])), 'says none only when no warning is out near Florida or the northern Gulf');
for (const e of ['Hurricane Warning', 'Storm Warning', 'Tropical Storm Warning', 'Gale Warning']) ok(say([alert(e, now, { ugc: ['AMZ452'] })]) === `Out now: ${e}.`, `${e} is named, never "none"`);
ok(/^Later: Gale Warning, from /.test(say([alert('Gale Warning', now, { ugc: ['AMZ452'], from: 3 * H, to: 9 * H })])), 'a warning that starts later is named');
ok(/ from /.test(shapes(parseAlerts({ features: [alert('Gale Warning', now, { ugc: ['AMZ452'], from: 3 * H, to: 9 * H })] }, ZONES), now).features[0].properties.event), 'and drawn, with its time');
ok(/^Not on the map, no outline: Gale Warning/.test(say([alert('Gale Warning', now, { ugc: ['GMZ631'] })])) && /Gale/.test(say([alert('Gale Warning', now, { ugc: ['AMZ452'] })], [])), 'one we cannot draw is still named, also without the zone file');
ok(/Tsunami Warning/.test(say([alert('Tsunami Warning', now, { ugc: ['FLZ202'] })])) && parseAlerts({ features: [alert('Winter Storm Watch', now, { ugc: ['FLZ202'] })] }, ZONES).length === 0, 'tsunami warnings count, winter storms do not');

const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = p === '/' ? '/index.html' : p;
  try { const b = await readFile(join('.', f)); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });

async function run(name, viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', deviceScaleFactor: SHOTS ? 2 : 1, geolocation: { latitude: 30.4, longitude: -81.0 }, permissions: ['geolocation'] });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const t0 = Date.now(); let up = true, urls = [];
  await ctx.route('https://api.weather.gov/**', async (rt) => { urls.push(rt.request().url()); if (up) await rt.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: list(t0) }); else await rt.abort(); });
  await ctx.route('**/data/sat/forecast_latest.json*', (rt) => rt.fulfill({ json: { generated: new Date(t0).toISOString(), zones: ZONES.map((z) => ({ ...z, lat: 30.4, lon: -81, periods: [] })), alerts: [] } }));
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install();
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.locator('button:has-text("I agree")').first().click();
  await page.waitForFunction(() => window.hotspot?.warnings && window.hotspot.map.getLayer('warnings-fill'), null, { timeout: 40000 });
  ok(urls.length && urls.every((u) => !/point|lat|30\.4/.test(u)), `${name}: on by default, and your position is not sent`);
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-81, 30.4], zoom: 8 }));
  const chip = page.locator('.warn-chip'), says = page.locator('#layers-panel .sp-item[data-id="warnings"] .rd-now');
  ok(!(await chip.isVisible()), `${name}: no banner while GPS is off`);
  await page.waitForFunction(() => window.hotspot.map.queryRenderedFeatures({ layers: ['warnings-fill'] }).length >= 2);
  const hit = await page.evaluate(() => { const m = window.hotspot.map, at = (p) => m.queryRenderedFeatures(m.project(p), { layers: ['warnings-fill'] }).map((f) => f.properties.event).join(); return [at([-81, 30.4]), at([-81.3, 30.1]), at([-80.6, 30.3])]; });
  ok(/Special Marine/.test(hit[0]) && hit[1] === 'Gale Warning' && hit[2] === '', `${name}: drawn in the right places`);
  await pressMap(page, 'btn-layers');
  ok(/^Out now: Special Marine Warning, Gale Warning\. Checked/.test(await says.innerText()), `${name}: the row counts them (${await says.innerText()})`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-warn-row.png` });
  await page.click('#layers-panel .close-btn');
  // tap inside it
  const xy = await page.evaluate(() => { const m = window.hotspot.map, q = m.project([-81, 30.42]), r = m.getCanvas().getBoundingClientRect(); return [q.x + r.left, q.y + r.top]; });
  await page.mouse.click(...xy);
  const card = page.locator('#info-sheet .wx-alert');
  await card.first().waitFor();
  ok(await card.count() === 3 && /Special Marine Warning until/.test(await card.first().innerText()) && /<b>Special/.test(await card.first().locator('.wx-text').textContent()), `${name}: a tap lists all three, and their text is shown as text`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-warn-tap.png` });
  await page.click('#info-sheet .close-btn');
  const far = await page.evaluate(() => [window.hotspot.warnings.tapHTML(-88, 28.6), window.hotspot.warnings.tapHTML(-81, 30.42)].map((h) => /Past 60 nm/.test(h)));
  ok(far[0] && !far[1], `${name}: past 60 nm a tap says wind warnings may not reach the map`);
  // GPS on, inside the storm warning
  await startGps(page);
  await page.clock.fastForward(16000);
  await chip.waitFor({ state: 'visible' });
  ok(/^⚠ Special Marine Warning where you are, until/.test(await chip.innerText()), `${name}: GPS inside the warning says so on the map (${await chip.innerText()})`);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-warn-gps.png` });
  ok(await page.evaluate(() => {
    const r = (id) => document.getElementById(id).getBoundingClientRect(), a = r('map-chips'), hits = (b) => b.width && b.left < a.right && b.right > a.left && b.top < a.bottom && b.bottom > a.top;
    return a.height > 0 && !['mob-quick', 'btn-from', 'gps-readout'].some((id) => hits(r(id)));
  }), `${name}: the banner is clear of Man overboard, Leaving from and the position box`);
  // no signal: it still ends on time, and silence isn't safety
  up = false;
  await page.clock.fastForward(40 * MIN);
  await page.waitForFunction(() => /not checked since/i.test(document.querySelector('.sp-item[data-id="warnings"] .rd-now').textContent));
  ok(/where you are/.test(await chip.innerText()), `${name}: no signal, the warning stays up until it ends`);
  await page.clock.fastForward(15 * MIN);
  await page.waitForFunction(() => /^⚠ Gale Warning where you are.* Last checked/.test(document.querySelector('.warn-chip').textContent));
  ok(true, `${name}: a gale warning where you are is named too, with when it was last checked`);
  await page.clock.fastForward(10 * MIN);
  await page.waitForFunction(() => /not checked/.test(document.querySelector('.warn-chip').textContent));
  ok(!(await page.evaluate(() => window.hotspot.map.querySourceFeatures('warnings').some((f) => f.properties.level === 2))), `${name}: it goes when it ends, and the map says warnings aren't being checked (${await chip.innerText()})`);
  await pressMap(page, 'btn-layers');
  ok(/Not checked since .* There may be new warnings/.test(await says.innerText()), `${name}: the row never says "none" without a fresh check`);
  await page.locator('#layers-panel .sp-item[data-id="warnings"] input[type=checkbox]').uncheck();
  const n = urls.length; await page.clock.fastForward(12 * MIN);
  ok(urls.length === n && !(await chip.isVisible()), `${name}: off is off`);
  ok(!errors.length, `${name}: no page errors ${errors.join(' | ')}`);
  await ctx.close();
}
await Promise.all([run('tablet', { width: 1280, height: 800 }), run('phone', { width: 390, height: 844 })]);
// a wrong clock, and a zone file that never comes
async function odd(name, { clock = 0, stall = false }) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block', geolocation: { latitude: 30.4, longitude: -81.0 }, permissions: ['geolocation'] });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); });
  const t0 = Date.now();
  await ctx.route('https://api.weather.gov/**', (rt) => rt.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { updated: new Date(t0).toISOString(), features: [alert('Special Marine Warning', t0, { ring: SMW, ugc: ['AMZ452'], from: -MIN, to: 45 * MIN })] } }));
  await ctx.route('**/data/sat/forecast_latest.json*', (rt) => (stall ? null : rt.fulfill({ json: { zones: ZONES, alerts: [] } })));
  const page = await ctx.newPage(); page.setDefaultTimeout(40000);
  await page.clock.install({ time: t0 + clock });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.locator('button:has-text("I agree")').first().click();
  await page.waitForFunction(() => window.hotspot?.warnings); await startGps(page);
  const t = page.locator('.sp-item[data-id="warnings"] .rd-now');
  for (let i = 0; i < 6 && !/Out now/.test(await t.textContent()); i++) { await page.clock.fastForward(16000); await page.waitForTimeout(700); }
  await page.clock.fastForward(16000);
  ok(/^Out now: Special Marine Warning/.test(await t.textContent()) && /where you are/.test(await page.locator('.warn-chip').textContent()), `${name}: the warning still shows (${await t.textContent()})`);
  await ctx.close();
}
await odd('clock an hour slow', { clock: -H }); await odd('clock 70 minutes fast', { clock: 70 * MIN }); await odd('zone file never comes', { stall: true });
await browser.close(); server.close();
console.log(fails ? `${fails} FAILED` : 'all good');
process.exit(fails ? 1 : 0);
