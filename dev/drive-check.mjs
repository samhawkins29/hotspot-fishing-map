// The drive to the ramp and home (docs/ROAD-STOPS.md): node dev/drive-check.mjs [--data] [--shots DIR] [--only upright]   The app part needs Playwright.
// Road lengths against known drives, the stops picked for a few trips, bad data, then the app: a town typed once, a stop added, the store
// search, a trip saved, changed, renamed and used again, nothing wider than its box, and all of it with no signal.
import http from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname } from 'node:path';
import { createRequire } from 'node:module';
import { floridaZone } from '../js/solunar.js';
import { readNet, readStops, planDrive, picks, washes, findStops } from '../js/drive-engine.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const json = async (f) => JSON.parse(await readFile(`data/${f}`));
const d = await json('road-stops.json'), head = await json('drive-net.json'), b = await readFile('data/drive-net.bin');
ok(d.release === head.release && b.length === head.points * 8 + head.pieces * 20 + head.bends * 4, 'the three files belong together');
const net = readNet(head, b.buffer.slice(b.byteOffset, b.byteOffset + b.length)), stops = readStops(d);
const town = (n) => ({ node: d.towns.find((t) => t[0] === n)[3], mi: 0, min: 0 });
const go = (from, id) => planDrive(net, stops, from && town(from), d.ends[id]);

// miles from online maps, rounded; ours may be 4% off
for (const [a, z, want] of [['Jacksonville', 'Destin', 322], ['Jacksonville', 'Miami', 345], ['Jacksonville', 'Key West', 503], ['Jacksonville', 'Tampa', 201], ['Pensacola', 'Jacksonville', 358]]) {
  const t = town(z).node, w = planDrive(net, [], town(a), [t, 0]).way;
  ok(w && Math.abs(w.mi - want) < want * 0.04, `${a} to ${z}: ${w && Math.round(w.mi)} miles, about ${want} wanted`);
}
const D = go('Jacksonville', 'OL00008CW'), p = picks(D);
ok(D.way.roads[0] === 'I-10', `Jacksonville to Destin runs on ${D.way.roads.join(', ')}`);
ok(p.onWay.length >= 5 && p.onWay.every((r, i, a) => !i || r.mile >= a[i - 1].mile), `${p.onWay.length} truck stops on the way, in driving order`);
ok(p.ice[0].toEndMin < 15 && p.ice[0].extra <= 8, `last ice: ${p.ice[0].s.name}, ${p.ice[0].s.city}, ${Math.round(p.ice[0].toEndMin)} minutes before the ramp`);
ok(p.fuel.s.kind === 'truck' && (!p.closer || p.closer.toEndMin < p.fuel.toEndMin), 'the last truck stop, and a closer big station after it');
ok(D.stops.every((r) => r.extra >= 0 && r.toEndMin >= 0 && r.homeExtra >= 0), 'no stop saves time');
ok(findStops(D, { words: 'west marine' }).every((r) => /west marine/i.test(`${r.s.name} ${r.s.chain} ${r.s.city} ${r.s.addr}`) || /west/i.test(JSON.stringify(r.s))) && findStops(D, { words: 'west marine destin' }).length > 0, 'search finds West Marine in Destin');
ok(findStops(D, { kinds: ['trailer'], where: 'way' }).length > 3, 'trailer shops along the drive');
ok(washes(D).near.every((r) => r.fromEndMi <= 15), 'washes near the ramp are within 15 miles');
const near = go(null, 'OL00008CW');
ok(!near.way && picks(near).ice.length && picks(near).fuel == null | picks(near).fuel?.toEndMin <= 45, 'no town given: only what is near the ramp');
// ice that is hours away is no use, and nearer ice must not be hidden behind it
for (const [a, r] of [['Valdosta, GA', 'BY00208ZY'], ['Gainesville', 'CI00006HV'], ['Jacksonville', 'OL00008CW']]) { const i = picks(go(a, r)).ice; ok(i.length && i.every((x) => x.toEndMin <= 45), `${a} to ${r}: ice ${i.map((x) => Math.round(x.toEndMin)).join(', ')} minutes from the ramp`); }
for (const [n, z] of [['Mexico Beach', 'Chicago'], ['Sneads', 'Chicago'], ['Port St. Joe', 'New_York'], ['Chattahoochee', 'New_York'], ['Bristol', 'New_York'], ['Blountstown', 'Chicago']]) { const t = d.towns.find((x) => x[0] === n); ok(t && floridaZone(t[1], t[2]).endsWith(z), `${n} keeps ${z} time`); }
// every ramp and marina has a road to it from Orlando and back
const all = Object.entries(d.ends), F = planDrive(net, [], town('Orlando'), all[0][1]);
ok(all.length > 1250 && all.every(([, [n]]) => Number.isFinite(F.fromEnd(n).min)), `${all.length} ramps and marinas can be driven to`);
// what is in the list
const bad = stops.filter((s) => !s.name || !(s.lat > 24.4 && s.lat < 31.5) || s.way.length % 6 || s.way.some((v) => !(v >= 0)) || (s.tel && !/^\d{3}-\d{3}-\d{4}$/.test(s.tel)));
ok(!bad.length, `every stop has a name, a place and a road ${bad.slice(0, 3).map((s) => s.name)}`);
ok(new Set(stops.map((s) => s.key)).size === stops.length, 'no stop is listed twice');
const facts = Object.values(d.facts).flatMap((f) => f.src);
ok(facts.every((k) => d.sources[k]?.url && /^[A-C]$/.test(d.sources[k].grade)), 'every fact about a chain has a graded source');
for (const [n, c] of [['Buc-ee\'s', 2], ['Turnpike plaza', 8]]) ok(stops.filter((s) => s.chain === n && s.lat < 30.7 && s.lon > -87.6).length === c, `${c} of ${n} in Florida`);

if (process.argv.includes('--data')) { console.log(fails ? `${fails} failed` : 'all passed'); process.exit(fails ? 1 : 0); }
// ---- the app ----
const shots = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
if (shots) await mkdir(shots, { recursive: true });
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const f = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const x = await readFile(f); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }).end(x); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
const PLACE = { kind: 'ramp', id: 'OL00008CW', name: 'Joe\'s Bayou Boat Launch', lat: 30.41087, lon: -86.48967, inlet: 'destin', nm: 3.3 };

async function run(name, width, height, { full = false, zoom = 1 } = {}) {
  const ctx = await browser.newContext({ viewport: { width: Math.round(width / zoom), height: Math.round(height / zoom) }, deviceScaleFactor: shots ? 2 * zoom : 1, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
  await ctx.addInitScript(([place]) => {
    localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    if (!localStorage.getItem('hotspot.boat.v1')) localStorage.setItem('hotspot.boat.v1', JSON.stringify({ cruiseKn: 26 }));
    if (!localStorage.getItem('hotspot.fishrank.from.v1')) { localStorage.setItem('hotspot.fishrank.from.v1', place.inlet); localStorage.setItem('hotspot.from.place.v1', JSON.stringify(place)); }
  }, [PLACE]);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => { errors.push(e.message); console.log('page error', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|AJAXError|fetch/i.test(m.text())) errors.push(m.text()); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 20000 });
  await page.locator('button:has-text("I agree")').first().click();
  const S = '#trip-sheet', text = () => page.$eval(S, (e) => e.innerText);
  const ready = () => page.waitForFunction(() => !document.querySelector('#trip-sheet .rp-busy') && document.querySelector('#trip-sheet .dp-next, #trip-sheet .tp-savename'), null, { timeout: 40000 });
  const fits = async (what) => {
    const w = await page.evaluate(() => { const s = document.querySelector('#trip-sheet'); return [...(s.scrollWidth > s.clientWidth + 1 ? ['sideways'] : []), ...[...s.querySelectorAll('button, summary, a.tp-btn, .dv-stop, .tp-field')].filter((b) => b.offsetWidth && b.scrollWidth > b.clientWidth + 1).map((b) => b.textContent.trim().slice(0, 30))]; });
    ok(!w.length, `${name}: ${what} fits ${w.join(' | ')}`);
  };
  const shot = async (n, sel) => { if (!shots) return; if (sel) await page.locator(sel).first().evaluate((e) => e.scrollIntoView({ block: 'start' })); await page.evaluate(() => { const s = document.querySelector('#trip-sheet'); s.scrollTop = Math.max(0, s.scrollTop - 90); }); await page.screenshot({ path: `${shots}/${name}-${n}.png` }); };
  await page.click('#btn-plan'); await page.click('#tm-trip'); await ready();
  await page.click(`${S} .dp-tabs [data-tp-tab="day"]`); await ready();
  ok(/Drive to the ramp/.test(await text()) && !/Last truck stop/.test(await text()), `${name}: the drive is one line until you open it`);
  await shot('1-folded', '[data-tp-fold="drive"]');
  await page.click(`${S} [data-tp-fold="drive"] > summary`);
  await page.waitForSelector(`${S} [data-dv-home]`);
  await page.fill(`${S} [data-dv-home]`, 'Nowhereville'); await page.press(`${S} [data-dv-home]`, 'Tab');
  ok(/Pick a town from the list/.test(await text()), `${name}: a town we don't know says so`);
  await page.fill(`${S} [data-dv-home]`, 'jacksonville'); await page.press(`${S} [data-dv-home]`, 'Tab');
  await page.waitForFunction(() => /miles, about/.test(document.querySelector('#trip-sheet').innerText));
  const t = await text();
  ok(/leave Jacksonville by \d+:\d\d (AM|PM) Eastern/.test(t), `${name}: when to leave home, in home's own time: ${t.match(/To be there.*?\./)?.[0]}`);
  await fits('the open drive'); await shot('2-drive', '[data-tp-fold="drive"]');
  await page.locator(`${S} [data-tp-fold="drive"] .dv-list .dv-stop [data-dv-add]`).first().click();
  ok(await page.locator(`${S} .dv-mine li`).count() === 1, `${name}: a stop is added to the trip`);
  await page.click(`${S} [data-tp-fold="dv-find"] > summary`);
  await page.fill(`${S} .dv-search`, 'west marine');
  ok(await page.locator(`${S} .dv-results .dv-stop`).count() > 0 && await page.$eval(`${S} .dv-search`, (e) => e === document.activeElement), `${name}: search as you type`);
  await page.click(`${S} [data-dv-kind="trailer"]`);
  await fits('the store search'); await shot('3-find', '[data-tp-fold="dv-find"]');
  await page.click(`${S} [data-tp-fold="wash"] > summary`);
  await page.waitForFunction(() => /No public record of a washdown|has a washdown/.test(document.querySelector('#trip-sheet').innerText));
  await fits('the washdown'); await shot('4-wash', '[data-tp-fold="wash"]');
  if (full) {
    await page.click(`${S} [data-dv-mark]`);
    ok(/You marked a washdown/.test(await text()), `${name}: your own washdown mark shows`);
    const days = () => page.evaluate(() => JSON.parse(localStorage.getItem('hotspot.days.v1')) || []);
    const trip = () => page.evaluate(() => JSON.parse(localStorage.getItem('hotspot.tripprep.v1')));
    await page.click(`${S} [data-tp-fold="save"] > summary`);
    await page.fill(`${S} .tp-savename`, 'Destin weekend'); await page.click(`${S} [data-tp-save="new"]`);
    let list = await days();
    ok(list.length === 1 && list[0].name === 'Destin weekend' && list[0].trip.drive.stops.length === 1 && list[0].trip.drive.home === 'Jacksonville', `${name}: saved with its name, town and stop`);
    await page.click(`${S} .dv-mine [data-dv-off]`); await page.click(`${S} [data-tp-save="over"]`);
    list = await days();
    ok(list.length === 1 && !list[0].trip.drive.stops.length, `${name}: changes saved over the same trip`);
    await page.click(`${S} [data-tp-save="new"]`);
    list = await days();
    ok(list.length === 2 && list[0].name === 'Destin weekend (copy)', `${name}: saved as another trip`);
    await shot('5-save', '.tp-savename');
    await page.click(`${S} [data-tp-clear]`); await ready();
    ok(!(await trip()).plan, `${name}: start over lets go of the saved trip`);
    await page.click(`${S} [data-tp-fold="saved"] > summary`); await fits('the saved trips');
    await page.locator(`${S} [data-tp-name]`).first().click(); await page.fill(`${S} .tp-rename`, 'Wahoo run'); await page.click(`${S} [data-tp-named]`);
    ok((await days())[0].name === 'Wahoo run', `${name}: a saved trip renamed`);
    await shot('6-saved', '[data-tp-fold="saved"]');
    // a trip from last month opens on tomorrow with everything in it
    await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('hotspot.days.v1')); l[1].trip.date = '2026-01-05'; l[1].trip.goal = 'box'; l[1].trip.crew = 5; localStorage.setItem('hotspot.days.v1', JSON.stringify(l)); });
    await page.locator(`${S} [data-tp-load="1"]`).click(); await ready();
    const T = await trip();
    ok(T.date > new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' }) && T.day.place.id === PLACE.id && T.plan.name === 'Destin weekend' && T.drive.home === 'Jacksonville', `${name}: used again on ${T.date} with the same place, fish and town`);
    ok(T.goal === 'box' && T.crew === 5, `${name}: the way you picked fish and the number of people come back too`);
    ok((await days())[1].trip.date === '2026-01-05', `${name}: the saved one is untouched until you save changes`);
    // start over keeps only the remembered town: saving puts it in the trip. A full list says so and drops nothing
    await page.evaluate(() => { const l = JSON.parse(localStorage.getItem('hotspot.days.v1')); while (l.length < 39) l.push({ ...l[0], key: `x${l.length}` }); localStorage.setItem('hotspot.days.v1', JSON.stringify(l)); });
    await page.click(`${S} [data-tp-clear]`); await ready();
    await page.click(`${S} .dp-tabs [data-tp-tab="day"]`); await page.waitForSelector(`${S} [data-tp-fold="save"]`, { timeout: 40000 }); await page.click(`${S} [data-tp-fold="save"] > summary`);
    await page.click(`${S} [data-tp-save="new"]`);
    list = await days();
    ok(list.length === 40 && list[0].trip.drive.home === 'Jacksonville', `${name}: a remembered town is saved with the trip`);
    await page.click(`${S} [data-tp-save="new"]`);
    ok((await days()).length === 40 && (await days())[39].key === list[39].key && /Delete one/.test(await text()), `${name}: a full list says so and drops nothing`);
    // the same with no signal: files the app keeps are listed for saving
    const off = await readFile('js/offline.js', 'utf8'), sw = await readFile('sw.js', 'utf8');
    ok(['data/road-stops.json', 'data/drive-net.json', 'data/drive-net.bin'].every((f) => off.includes(`'${f}'`)) && ['js/drive.js', 'js/drive-engine.js'].every((f) => sw.includes(`'${f}'`)), 'the drive is saved for no signal');
  }
  ok(!errors.length, `${name}: no errors ${errors.slice(0, 3).join(' | ')}`);
  await ctx.close();
}
const only = process.argv.includes('--only') ? process.argv[process.argv.indexOf('--only') + 1] : null;
for (const [n, w, h, o] of [['upright', 800, 1280, { full: true }], ['phone', 390, 844], ['sideways', 1280, 800], ['largetext', 800, 1280, { zoom: 1.5 }]]) if (!only || only === n) await run(n, w, h, o);
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
