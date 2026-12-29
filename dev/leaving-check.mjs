// Leaving from (docs/LEAVING.md): node dev/leaving-check.mjs   Needs Playwright.
// The data: every ramp and marina goes out of an inlet we know, never a closed one. Then the app: pick, search, switch back, one
// choice for every screen, the map follows, the choice survives a reload, and the button touches nothing at any size.
import { startGps } from './map-button.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { createRequire } from 'node:module';
import { INLETS } from '../js/inlets.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const L = JSON.parse(await readFile('data/launches.json', 'utf8')), R = JSON.parse(await readFile('data/ramps.json', 'utf8')).ramps;
const ids = new Set(INLETS.map((i) => i.id)), outs = [...L.marinas.map((m) => m.out), ...Object.values(L.rampOut)];
ok(outs.every((o) => o.length && o.every(([id, nm]) => ids.has(id) && nm >= 0 && nm <= 40)), `${L.marinas.length} marinas and ${Object.keys(L.rampOut).length} ramps go out of an inlet we know`);
ok(outs.every((o) => o.every(([id]) => id !== 'matanzas')), 'none goes out Matanzas Inlet (closed to boats)');
ok(outs.every((o) => o.length === 1 || o[0][0] !== 'nassau'), 'Nassau Sound (go_last) is never the first pick when there is another');
ok(L.caution.destin && L.caution.nassau, 'East Pass and Nassau Sound carry their warning');
ok(Object.keys(L.rampOut).every((id) => R.some((r) => r.id === id)) && new Set(L.marinas.map((m) => m.id)).size === L.marinas.length, 'ramp ids match data/ramps.json, marina ids are unique');
// checked by hand against the chart: a wrong side of an island or a missing canal makes these jump
for (const [name, inlet, lo, hi] of [['Morningstar Marinas at Mayport', 'mayport', 2, 4], ['John Pennekamp Coral Reef State Park - Public Marina & Boat Ramp', 'largo', 6, 10], ['Marina Del Mar Resort and Marina', 'largo', 5, 9]]) {
  const o = L.marinas.find((m) => m.name === name)?.out[0];
  ok(o?.[0] === inlet && o[1] >= lo && o[1] <= hi, `${name}: ${o?.[1]} nm to ${o?.[0]}`);
}
ok(L.rampOut[R.find((r) => r.name === 'Kennedy Point').id][0][1] < 20, 'Titusville goes through the Canaveral barge canal, not around Merritt Island');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
// a made-up water temperature picture, so the label at the top of the map shows
const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 101, height: 81, step: 0.1 }, n = G.width * G.height, time = new Date(Date.now() - 3 * 3600e3).toISOString();
const SAT = { 'data/sat/sst_latest.bin': Buffer.from(new Uint16Array(n).fill(7000).buffer), 'data/sat/sst_latest_age.bin': Buffer.alloc(n),
  'data/sat/manifest.json': JSON.stringify({ generated: time, grids: { sst: G, chl: G }, errors: [], products: { sst_latest: { items: [{ date: time.slice(0, 10), time, file: 'sst_latest.bin', age: 'sst_latest_age.bin' }] } } }) };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = SAT[p] || await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const OPTS = { proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }; // no outside servers
// the second one has the text turned up to 150% with the screen left as wide as it is, which a zoomed page doesn't show
const browser = await chromium.launch(OPTS), bigText = await chromium.launch({ ...OPTS, args: ['--blink-settings=defaultFontSize=24'] });

async function app(width, height, { touch = true, store = {}, on = browser } = {}) {
  const ctx = await on.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: Math.min(width, height) < 500, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York',
    geolocation: { latitude: 30.396, longitude: -81.429 }, permissions: ['geolocation'] });
  await ctx.addInitScript((s) => {
    localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    localStorage.setItem('hotspot.calm.v1', '1'); localStorage.setItem('hotspot.sat.v1', JSON.stringify({ v: 2, sst: { on: true } }));
    for (const [k, v] of Object.entries(s)) if (!localStorage.getItem(k)) localStorage.setItem(k, v);
  }, store);
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(20000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await ready(page);
  return { ctx, page, errors };
}
async function ready(page, first = true) {
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
  if (first) { await page.waitForSelector('.safety-ok'); await page.evaluate(() => document.querySelector('.safety-ok').click()); }
}
const btn = (page) => page.innerText('#btn-from');
const place = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('hotspot.from.place.v1')));

async function flow() {
  const { ctx, page, errors } = await app(393, 852);
  ok(/Nearest inlet/.test(await btn(page)), 'nothing picked: the button says what is used');
  await page.click('#btn-from');
  await page.waitForSelector('.lv-row');
  await page.fill('.lv-search', 'zzzz');
  ok(/Nothing by that name/.test(await page.innerText('.lv-results')), 'a name we do not have says so');
  await page.fill('.lv-search', 'morningstar mayport');
  await page.click('.lv-row');
  const p = await place(page);
  ok(/Morningstar/.test(await btn(page)) && p.kind === 'marina' && p.inlet === 'mayport' && await page.locator('#leaving-sheet').isHidden(), 'one tap picks a marina, closes the list and shows on the button');
  await page.click('#btn-from');
  await page.fill('.lv-search', 'destin');
  await page.click('.lv-row >> text=Destin (East Pass)');
  ok(/Destin/.test(await btn(page)) && await place(page) === null, 'an inlet on its own works too');
  ok(await page.evaluate(() => window.hotspot.map.getBounds().contains([-86.515, 30.38])), 'the map moves to the new inlet');
  await page.click('#btn-from');
  await page.click('.lv-recent button');
  ok(/Morningstar/.test(await btn(page)) && await page.evaluate(() => window.hotspot.map.getBounds().contains([-81.375, 30.4])), 'switching back is two taps, and the map comes along');
  // the same choice in the trip, with the miles from the dock
  await page.click('#btn-plan'); await page.click('#tm-trip');
  const settled = () => page.waitForFunction(() => !document.querySelector('#trip-sheet .rp-busy') && document.querySelector('#trip-sheet .dp-next'));
  await settled();
  ok(/Morningstar/.test(await page.innerText('#trip-sheet .from-pick')), 'Plan my trip leaves from the marina');
  // picked before the trip was ever opened: it still knows whose seasons to use
  const seasons = () => page.evaluate(() => [JSON.parse(localStorage.getItem('hotspot.tripprep.v1'))?.region, document.querySelectorAll('.tp-fish-chip .tp-dot-peak, .tp-fish-chip .tp-dot-fair').length]);
  const [region, inSeason] = await seasons(); ok(region === 'NE' && inSeason > 0, `and shows that water's seasons (${region}, ${inSeason} fish in season)`);
  await page.waitForFunction(() => JSON.parse(localStorage.getItem('hotspot.tripprep.v1'))?.day?.fromName);
  const trip = () => page.evaluate(() => JSON.parse(localStorage.getItem('hotspot.tripprep.v1')).day);
  const far = (d) => Number(/Farthest out: about ([\d.]+) nm/.exec(d.text)?.[1]), t1 = await trip();
  ok(/Morningstar/.test(t1.fromName) && far(t1) >= Math.round(Object.values(t1.spots)[0].run), `the day leaves from the dock (${t1.fromName}, farthest ${far(t1)} nm)`);
  await page.click('#trip-sheet .from-pick');
  await page.fill('.lv-search', 'amelia island yacht');
  await page.click('.lv-row');
  await settled();
  ok(await page.locator('#trip-sheet').isVisible() && /Amelia/.test(await page.innerText('#trip-sheet .from-pick')), 'changing it from the trip comes back to the trip');
  await page.waitForFunction(() => /Amelia/.test(JSON.parse(localStorage.getItem('hotspot.tripprep.v1'))?.day?.fromName));
  ok((await trip()).from === 'stmarys', 'and the day goes out St. Marys');
  await page.click('#trip-sheet .close-btn');
  await page.click('#btn-from');
  await page.click('[data-lv-out="nassau"]');
  ok((await place(page)).inlet === 'nassau' && /shifting, unmarked bar/.test(await page.innerText('.lv-now')), 'you can choose the other inlet, and Nassau Sound warns');
  await page.click('[data-lv-out="stmarys"]');
  await page.click('#leaving-sheet .close-btn');
  for (const [id, sheet] of [['tm-fishrank', 'fishrank-sheet'], ['tm-ramps', 'ramps-sheet']]) {
    await page.evaluate((x) => document.getElementById(x).click(), id);
    ok(/Amelia/.test(await page.innerText(`#${sheet} .from-pick`)), `${sheet} has the same place`);
    await page.click(`#${sheet} .from-pick`); await page.click('#leaving-sheet .close-btn');
    ok(await page.locator(`#${sheet}`).isVisible(), `closing the list goes back to ${sheet}`);
    await page.click(`#${sheet} .close-btn`);
  }
  // the trolling line: from the same place, also with Mayport on screen, and changing it there comes back to the card
  await page.click('#btn-from'); await page.fill('.lv-search', 'vilano'); await page.click('.lv-row >> text=Vilano Public');
  await page.evaluate(() => document.getElementById('btn-route').click());
  const line = (name) => page.waitForFunction((n) => new RegExp(`${n}[\\s\\S]*nm run`).test(document.querySelector('#route-card .rt-title')?.innerText), name, { timeout: 60000 }).then(() => true, () => false);
  ok(await line('Vilano') && /Run out from St. Augustine Inlet/.test(await page.textContent('#route-card .rt-legs')), 'the trolling line runs out of St. Augustine for Vilano');
  await page.evaluate(() => document.querySelector('#route-card .rt-gear').click());
  await page.evaluate(() => document.querySelector('#route-card [data-leaving]').click());
  await page.fill('.lv-search', 'amelia island yacht'); await page.click('.lv-row');
  ok(await line('Amelia') && await page.locator('#route-card .rt-legs').isVisible(), 'changing it from the line comes back to the line');
  await page.evaluate(() => document.getElementById('btn-route').click());
  await page.reload(); await ready(page, false);
  ok(/Amelia/.test(await btn(page)), 'it is remembered');
  ok(!errors.length, `no errors ${errors.join(' | ')}`);
  await ctx.close();
}
// a trip saved with a ramp before this list existed keeps its ramp
async function oldTrip() {
  const ramp = R.find((r) => /Scanlon Mayport/.test(r.name)), date = new Date(Date.now() + 864e5).toLocaleDateString('en-CA');
  const { ctx, page, errors } = await app(800, 1280, { store: { 'hotspot.fishrank.from.v1': 'mayport', 'hotspot.tripprep.v1': JSON.stringify({ date, region: 'NE', fish: ['wahoo'], kind: 'offshore', auto: false, day: { from: 'mayport', ramp: ramp.id } }) } });
  await page.click('#btn-plan'); await page.click('#tm-trip');
  await page.waitForFunction(() => /Scanlon/.test(document.querySelector('#trip-sheet .from-pick')?.innerText)).catch(() => {});
  ok(/Scanlon/.test(await page.innerText('#trip-sheet .from-pick')) && /Scanlon/.test(await btn(page)), 'an older saved trip keeps its boat ramp');
  ok(!errors.length, `older trip: no errors ${errors.join(' | ')}`);
  await ctx.close();
}
const LONG = JSON.stringify({ kind: 'marina', id: 'FWC-2177', name: 'Morningstar Marinas at Mayport', lat: 30.39616, lon: -81.42881, inlet: 'mayport', nm: 2.9 });
async function fits(name, width, height, opt = {}) {
  const { ctx, page, errors } = await app(width, height, { ...opt, store: { 'hotspot.fishrank.from.v1': 'mayport', 'hotspot.from.place.v1': LONG } });
  await page.waitForFunction(() => { const b = document.querySelector('#sat-badge'); return b && !b.hidden; }).catch(() => {});
  const clash = () => page.evaluate(() => {
    const box = (e) => e.getBoundingClientRect(), a = box(document.querySelector('#btn-from')), out = [];
    if (a.width < 5 * parseFloat(getComputedStyle(document.documentElement).fontSize) || a.left < 0 || a.right > innerWidth) out.push(`button ${Math.round(a.width)} px wide`);
    for (const s of ['#sat-badge', '#btn-settings', '#gps-readout', '#rail', '#mob-quick', '#top-card', '.chart-wait', '.maplibregl-ctrl-group']) {
      const e = document.querySelector(s), b = e && box(e);
      if (b?.width && getComputedStyle(e).display !== 'none' && a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) out.push(s);
    }
    const l = document.querySelector('#sat-badge'), q = box(l);
    for (const s of ['.chart-wait', '#mob-quick', '#top-right', '.maplibregl-ctrl-group']) {
      const e = document.querySelector(s), p = e && box(e);
      if (p?.width && q.width && p.left < q.right && q.left < p.right && p.top < q.bottom && q.top < p.bottom) out.push(`${s} on the water temp label`);
    }
    return [...out, ...(l.hidden ? ['no water temp label'] : [])].join(', ');
  });
  // with and without the water temp label: "Chart loading" moves
  const pill = await page.evaluate(() => {
    const box = (e) => e.getBoundingClientRect(), l = document.querySelector('#sat-badge'), was = l.hidden, w = document.createElement('div');
    w.className = 'chart-wait'; w.textContent = 'Chart loading…'; l.hidden = true;
    (document.querySelector('.chart-wait')?.parentNode || document.body).append(w);
    const a = box(document.querySelector('#btn-from')), b = box(w);
    l.hidden = was; w.remove();
    return !b.width || (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom);
  });
  ok(!pill, `${name}: "Chart loading" stays off the button`);
  let c = await clash(); ok(!c, `${name}: the button touches nothing ${c}`);
  await startGps(page);
  await page.waitForFunction(() => /°/.test(document.querySelector('#gps-readout').innerText)).catch(() => {});
  await page.waitForTimeout(400);
  c = await clash(); ok(!c, `${name}, GPS on: the button touches nothing ${c}`);
  await page.click('#btn-from');
  await page.waitForSelector('.lv-row');
  const bad = await page.evaluate(() => {
    const s = document.querySelector('#leaving-sheet'), r = s.getBoundingClientRect();
    return [s.scrollWidth > s.clientWidth + 1 && 'scrolls sideways', (r.left < 0 || r.right > innerWidth + 1 || r.top < 0) && 'off the screen',
      ...[...s.querySelectorAll('button')].filter((b) => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map((b) => b.innerText.slice(0, 30)),
      ...[...s.querySelectorAll('.lv-row, .lv-kinds button')].filter((b) => b.offsetHeight < 44).map((b) => `${b.innerText.slice(0, 20)} is ${b.offsetHeight} px tall`)].filter(Boolean).join(', ');
  });
  ok(!bad, `${name}: the list fits ${bad}`);
  ok(/Nearest to you first/.test(await page.innerText('.lv-results')), `${name}: GPS on, the nearest to you comes first`);
  ok(!errors.length, `${name}: no errors ${errors.join(' | ')}`);
  await ctx.close();
}
const all = (jobs) => Promise.all(jobs.map((j) => j.catch((e) => ok(false, e.message.split('\n').slice(0, 3).join(' ')))));
await all([flow(), oldTrip(), fits('phone', 393, 852)]);
await all([fits('narrow phone', 360, 740), fits('phone on its side', 852, 393), fits('tablet upright', 800, 1280)]);
await all([fits('tablet sideways', 1280, 800), fits('desktop', 1440, 900, { touch: false }), fits('tablet, 150% text', 853, 533)]);
await all([fits('phone, 150% text', 262, 568), fits('upright tablet, 150% text', 533, 853), fits('phone, large text setting', 393, 852, { on: bigText })]);
await browser.close(); await bigText.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);
