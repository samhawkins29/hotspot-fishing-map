// Long trip checks: node dev/longtrip-check.mjs [--shots dir]
// Fuel math against hand-worked numbers and the boat tests, every line sourced or marked as ours, no Florida limits typed,
// then the sheet and the day plan card in a browser (Playwright).
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { longTripExtra, tripKind, currentFactor, fullTankFor, SLOW_X, SLOW_KN, CURRENT_KN, LONG_NM } from '../js/longtrip-engine.js';
import { sectionsFor, fuelHTML } from '../js/longtrip.js';
import { check } from '../js/boat.js';
import { INLETS } from '../js/inlets.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const data = JSON.parse(readFileSync('data/long-trip.json', 'utf8'));
const inlet = (id) => INLETS.find((i) => i.id === id);
const place = (id) => data.places.find((p) => p.id === id);

// ---- the numbers behind the fuel figure ----
const f = data.fuel, ratios = f.tests.map((t) => t.best_mpg / t.slow_mpg);
ok(f.slow_x === SLOW_X && f.slow_kn === SLOW_KN && f.current_kn === CURRENT_KN, 'code and data file use the same fuel numbers');
ok(Math.max(...ratios) <= SLOW_X && Math.max(...ratios) > SLOW_X - 0.15, `no tested boat burned more than ${SLOW_X} times (worst ${Math.max(...ratios).toFixed(2)})`);
ok(Math.min(...f.tests.map((t) => t.slow_mph / 1.15078)) >= SLOW_KN - 0.15, 'no tested boat had its worst mileage slower than the speed used');

// ---- when it shows ----
const mayport = inlet('mayport');
ok(longTripExtra({ dayNm: 120, farthestNm: 55, points: [mayport, { lat: 30.3, lon: -80.3 }], cruiseKn: 25 }) === null, 'a normal ledge day from Mayport shows nothing');
ok(tripKind([], LONG_NM) === 'long' && tripKind([], LONG_NM - 1) === null, `a run of ${LONG_NM} nm out counts as long`);
ok(tripKind([place('bimini')]) === 'bahamas' && tripKind([place('west_end')]) === 'bahamas' && tripKind([place('garden_key')]) === 'tortugas', 'both places are recognized');
ok(INLETS.every((i) => tripKind([i]) === null), 'no Florida inlet counts as the Bahamas or the Tortugas');

// ---- fuel, worked by hand ----
ok(Math.abs(currentFactor(180, 0, 8) - 8 / 5.5) < 1e-9, 'straight into the current: 8 kt makes 5.5');
ok(currentFactor(0, 0, 8) === 1, 'a current that helps is not counted');
ok(Math.abs(currentFactor(90, 0, 8) - 8 / Math.sqrt(64 - 6.25)) < 1e-9, 'straight across it: a little longer');
const go = (from, to, cruiseKn = 25) => { const nm = 100; return longTripExtra({ dayNm: nm, farthestNm: nm / 2, points: [from, to, from], cruiseKn }); };
{ // due east and back at 25.7 N: 50 out at 25 kt across, 50 home at 8 kt across, 2.1 times the fuel
  const e = longTripExtra({ dayNm: 100, farthestNm: 50, points: [{ lat: 25.7, lon: -80.2 }, { lat: 25.7, lon: -79.29 }, { lat: 25.7, lon: -80.2 }], cruiseKn: 25 });
  const hand = 50 * 25 / Math.sqrt(625 - 6.25) + 50 * 2.1 * 8 / Math.sqrt(64 - 6.25);
  ok(Math.abs(e.addNm + 100 - hand) <= 1, `Bimini-like crossing: ${e.addNm + 100} nm, by hand ${hand.toFixed(1)}`);
  ok(Math.abs(e.homeHours - 50 / Math.sqrt(64 - 6.25)) < 0.05, 'hours to come home slowly');
}
{
  const e = go(inlet('keywest'), place('garden_key'));
  const hand = 50 * 25 / 22.5 + 50 * 2.1;
  ok(Math.abs(e.addNm + 100 - hand) <= 1.5, `Tortugas: current against you out, not counted as help home (${e.addNm + 100}, by hand ${hand.toFixed(1)})`);
}
ok(longTripExtra({ dayNm: 160, farthestNm: 80 }).addNm > longTripExtra({ dayNm: 160, farthestNm: 80, points: [mayport, { lat: 30.4, lon: -79.85 }, mayport] }).addNm, 'with no positions it assumes the worst');
ok(longTripExtra({ dayNm: 160, farthestNm: 80, points: [inlet('tampa'), { lat: 27.6, lon: -84.3 }, inlet('tampa')] }).currentNm === 0, 'no Gulf Stream added off the Gulf coast');
ok(fullTankFor(200) === 300, 'two thirds of the tank has to cover it');
{ // the shortfall is in the same miles as the full-tank figure above it: 285 needed, 200 in the boat, 85 short
  const extra = longTripExtra({ dayNm: 118, farthestNm: 59, points: [inlet('keywest'), place('garden_key'), inlet('keywest')], cruiseKn: 25 });
  const words = (rangeNm) => fuelHTML(118, extra, check(118, extra, { rangeOn: true, rangeNm }), data);
  const need = fullTankFor(118 + extra.addNm);
  ok(words(200).includes(`200 nm range is ${need - 200} nm short`), `a 200 nm boat is ${need - 200} nm short of ${need}`);
  ok(words(need).includes('covers this') && words(need - 1).includes('is 1 nm short'), 'the verdict turns at the figure shown');
}
ok(['garden_key', 'bimini', 'west_end'].every((id) => place(id).start.every((s) => inlet(s))), 'every starting inlet exists');
ok(longTripExtra({ dayNm: 0, farthestNm: 90 }) === null, 'no miles, no answer');

// ---- the words ----
const used = new Set(['yamaha', 'cp4', 'thirds']);
for (const s of data.sections) for (const l of s.lines) {
  (l.src || []).forEach((id) => used.add(id));
  if (!(l.src || []).every((id) => data.sources[id])) ok(false, `unknown source: ${l.text}`);
  if (!l.src?.length && !l.own) ok(false, `no source: ${l.text}`);
  if (l.src?.some((id) => 'DF'.includes(data.sources[id].grade))) ok(false, `source under C: ${l.text}`);
  if (/\b\d+\s*(inch|inches|in\.)|per person per day|bag limit of/i.test(l.text)) ok(false, `a fish limit is typed in: ${l.text}`);
}
const spare = Object.keys(data.sources).filter((id) => !used.has(id));
ok(!spare.length, `every source is used ${spare.join(', ')}`);
const text = (k) => JSON.stringify(sectionsFor(data, k));
ok(!/Bahama|passport/i.test(text('tortugas')) && !/Tortugas|Garden Key/.test(text('bahamas')) && !/Tortugas|Bahama/.test(text('long')), 'each trip only shows its own lines');

// ---- the app ----
const pw = createRequire(import.meta.url)('playwright');
const i = process.argv.indexOf('--shots'), SHOTS = i > 0 ? process.argv[i + 1] : null;
if (SHOTS) await mkdir(SHOTS, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  const body = await readFile(join('.', p)).catch(() => null);
  if (body) res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(body); else res.writeHead(404).end();
});
await new Promise((r) => server.listen(0, r));
const browser = await pw.chromium.launch();
for (const [name, opts] of [['tablet', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 2 }], ['phone', pw.devices['iPhone 15']]]) {
  const { defaultBrowserType, ...o } = opts;
  const ctx = await browser.newContext({ ...o, serviceWorkers: 'block', reducedMotion: 'reduce' });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = (n) => (SHOTS ? page.screenshot({ path: join(SHOTS, `${name}-${n}.png`) }) : null);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => document.querySelectorAll('.sp-item').length > 20, null, { timeout: 60000 });
  await page.locator('button:has-text("I agree")').first().click({ timeout: 8000 });
  await page.click('#btn-plan'); await page.click('#plan-more summary'); await page.click('#tm-longtrip');
  await page.waitForSelector('#longtrip-sheet .lt-big');
  const txt = () => page.innerText('#longtrip-sheet');
  ok(/small craft should not try/i.test(await txt()) && /No fuel, water or food/.test(await txt()), `${name}: Tortugas opens with NOAA's warning and "no fuel" in plain view`);
  await shot('tortugas');
  await page.click('[data-lt-place="bimini"]');
  ok(/north wind/i.test(await txt()) && !/Rebecca Shoal/.test(await txt()), `${name}: Bimini shows the north wind warning instead`);
  await shot('bimini');
  const n = async () => Number((await page.innerText('.lt-big b')).replace(/\D/g, ''));
  const before = await n();
  await page.fill('[data-lt="oneWay"]', '80');
  ok(await n() > before && await page.inputValue('[data-lt="oneWay"]') === '80', `${name}: a longer route raises the fuel figure while you type`);
  await page.click('[data-lt-sec="papers_b"] summary');
  ok(/port of entry/.test(await txt()), `${name}: entry papers open`);
  await page.locator('[data-lt-sec="papers_b"]').scrollIntoViewIfNeeded(); await shot('papers');
  ok(await page.evaluate(() => { const s = document.querySelector('#longtrip-sheet'); return s.scrollWidth <= s.clientWidth + 1; }), `${name}: nothing runs off the side`);
  await page.click('[data-lt-sec="plan"] summary'); await page.click('[data-lt-act="floatplan"]');
  ok(await page.isVisible('#floatplan-sheet') && !(await page.isVisible('#longtrip-sheet')), `${name}: the float plan button swaps sheets`);
  // the day plan's empty box
  const card = await page.evaluate(async () => {
    const send = async (d) => { const el = document.createElement('div'); document.body.append(el); document.dispatchEvent(new CustomEvent('dayplan', { detail: { ...d, el } })); await new Promise((r) => setTimeout(r, 300)); const t = el.innerText; el.remove(); return t; };
    const s = { lat: 30.4, lon: -81.375 };
    return [await send({ dayNm: 90, farthestNm: 40, points: [s, { lat: 30.4, lon: -80.6 }], cruiseKn: 25 }), await send({ dayNm: 170, farthestNm: 80, points: [s, { lat: 30.4, lon: -79.83 }], cruiseKn: 25 })];
  });
  ok(card[0] === '' && /long trip/i.test(card[1]), `${name}: the day plan card stays empty on a normal day and fills on a long one`);
  ok(!errors.length, `${name}: no page errors ${errors.join('; ')}`);
  await ctx.close();
}
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all good');
process.exit(fails ? 1 : 0);
