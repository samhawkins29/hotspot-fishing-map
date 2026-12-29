// Planned trips as the day gets closer, in the app (docs/DAY-PLAN.md): node dev/tripwatch-app-check.mjs   Needs Playwright.
// A pattern runs only the parts it matches: node dev/tripwatch-app-check.mjs "saved|signal"
// A trip saved days ago is opened again with a made-up forecast: the line on the map, what changed, spots that move and can go back,
// spots that must not move, a fish swapped, a saved trip, and no signal.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { createRequire } from 'node:module';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const iso = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toLocaleDateString('en-CA'); }, DAY = 864e5;
// one zone off Mayport: today and four more days, all with the same seas
const names = [...Array(4)].flatMap((_, i) => { const w = new Date(Date.now() + (i + 1) * DAY).toLocaleDateString('en-US', { weekday: 'long' }); return [w, `${w} Night`]; });
const forecast = (seas, wind) => ({ generated: new Date().toISOString(), alerts: [], zones: [{ id: 'T1', name: 'Test waters', lat: 30.4, lon: -80.8, updated: new Date().toISOString().replace(/\.\d+Z/, '+00:00'),
  rings: [[[-82, 29], [-79, 29], [-79, 32], [-82, 32]]], periods: ['Today', 'Tonight', ...names].map((name) => ({ name, text: `East winds ${wind} knots. Seas ${seas} feet. Wave Detail: East ${seas.split(' ').at(-1)} feet at 9 seconds.` })) }] });
let feed = null, water = true;
// satellite water: 76 F everywhere, 66 F around the old spot
const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 501, height: 401, step: 0.02 }, sst = new Uint16Array(G.width * G.height).fill(7600);
for (let y = 0; y < G.height; y++) for (let x = 0; x < G.width; x++) if (Math.hypot(G.west + x * G.step + 80.6, G.north - y * G.step - 30.6) < 0.3) sst[y * G.width + x] = 6600;
const manifest = () => { const time = new Date(Date.now() - 2 * 36e5).toISOString().slice(0, 19) + 'Z'; return { generated: new Date().toISOString(), grids: { sst: G, chl: G }, products: { sst_latest: { kind: 'sst', label: 'Latest', items: [{ date: time.slice(0, 10), time, file: 'sst.bin' }] } } }; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = p === 'data/sat/forecast_latest.json' ? JSON.stringify(feed) : water && p === 'data/sat/manifest.json' ? JSON.stringify(manifest()) : water && p === 'data/sat/sst.bin' ? Buffer.from(sst.buffer) : await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });

const BAD = { lat: 30.6, lon: -80.6 }; // about 100 ft of water: no place for wahoo
const spot = (at, auto, score) => ({ ...at, name: '', score, run: 50, depth: 100, region: 'NE', shore: 30, season: 1, auto });
function trip(n, x = {}) {
  const fish = x.fish || ['wahoo'], date = iso(n), auto = x.own ? false : true, spots = x.spots || { wahoo: { ...spot(BAD, auto, 80), key: `mayport|${Number(date.split('-')[1])}|-1` } };
  const own = Object.values(spots).filter((s) => !s.auto).map((s) => [s.lat, s.lon]);
  return { date, region: 'NE', fish, auto: x.auto || false, picked: x.auto ? `mayport|${Number(date.split('-')[1])}|offshore|-1` : undefined, fishNames: ['Wahoo'], kind: 'offshore', sizes: {}, day: { from: 'mayport', place: null, order: null, mins: {}, spots, text: 'planned', leave: x.leave || null, fromName: 'Mayport' },
    look: { key: JSON.stringify([date, 'mayport', '', 0, [...fish].sort(), own, 3, 15, 0]), at: Date.now() - 3 * DAY, from: 'nws', level: 'go', seas: 2, wind: 10, spots: { wahoo: { ...BAD, sst: 77, score: 80 } }, keep: {}, ...x.look } };
}
async function app(t, { days = null, size = [1280, 800], seas = '5 to 7', wind = '15 to 20', sea = true } = {}) {
  water = sea;
  feed = forecast(seas, wind);
  const ctx = await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: Intl.DateTimeFormat().resolvedOptions().timeZone });
  await ctx.addInitScript(([t, days]) => {
    if (localStorage.getItem('put')) return;
    localStorage.setItem('put', '1'); localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA'));
    if (t) localStorage.setItem('hotspot.tripprep.v1', t); if (days) localStorage.setItem('hotspot.days.v1', days);
  }, [t && JSON.stringify(t), days && JSON.stringify(days)]);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
  await page.locator('button:has-text("I agree")').first().click();
  const bar = (ms = 45000) => page.waitForSelector('#trip-bar:not([hidden])', { timeout: ms }).then((e) => e.innerText(), () => '');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('hotspot.tripprep.v1')));
  const openDay = async () => { await page.click('#trip-bar .td-bar-open'); await page.waitForSelector('.dp-changes', { timeout: 20000 }); await page.waitForFunction(() => !document.querySelector('#trip-sheet .rp-busy')); };
  return { ctx, page, errors, bar, saved, openDay, box: () => page.innerText('.dp-changes') };
}
const moved = (t) => t.day.spots.wahoo && (t.day.spots.wahoo.lat !== BAD.lat || t.day.spots.wahoo.lon !== BAD.lon);

const jobs = {
  async 'a trip in 3 days'() {
    const a = await app(trip(3), { size: [390, 844] }), line = await a.bar();
    ok(/Your trip/.test(line) && /Stay in now, was Go/.test(line) && /Wahoo spot moved/.test(line), `the map says what changed: ${line.replace(/\s+/g, ' ')}`);
    await a.openDay();
    const text = await a.box(), sheet = await a.page.innerText('#trip-sheet');
    ok(/now Stay in\. It was Go/.test(text) && /seas to 7 ft \(were 2\)/.test(text) && /Wahoo moved to/.test(text), 'the trip lists the call, the seas and the spot that moved');
    ok(/reads 66 °F\. It read 77/.test(text), 'and the water that turned cold there');
    ok(/Seas 5 to 7 ft\. Waves 9 seconds apart\. Wind 15 to 20 kt\./.test(sheet), 'wave height, time between waves and wind are in view');
    ok(await a.page.evaluate(() => { const s = document.querySelector('#trip-sheet'); return s.scrollWidth <= s.clientWidth + 1; }), 'nothing runs out of the phone screen');
    await a.page.click('[data-dp-back]'); await a.page.waitForFunction(() => !document.querySelector('[data-dp-back]'));
    let t = await a.saved();
    ok(!moved(t) && t.day.spots.wahoo.auto === false && /It was Go/.test(await a.box()), 'the old spot is one tap back, stays yours, and the other news stays');
    await a.page.click('[data-dp-seen]'); await a.page.waitForSelector('.dp-changes', { state: 'detached', timeout: 15000 });
    t = await a.saved();
    ok(t.look.level === 'stay', 'Got it: from now on changes count from today');
    await a.page.reload(); await a.page.waitForFunction(() => window.hotspot?.tripPrep);
    ok(await a.bar(12000) === '', 'nothing new, no line on the next open');
    ok(!moved(await a.saved()), 'your own spot still has not moved');
    ok(!a.errors.length, `no page errors ${a.errors.join()}`);
    await a.ctx.close();
  },
  async 'your own spot'() {
    const a = await app(trip(3, { own: true })), line = await a.bar();
    ok(/Stay in now/.test(line) && !/moved/.test(line) && !moved(await a.saved()), 'a spot you picked never moves');
    await a.ctx.close();
  },
  async 'after the boat left'() {
    const a = await app(trip(0, { leave: '23:45' }));
    await a.bar();
    ok(!moved(await a.saved()), 'on the day, no spot moves, whatever the leaving time');
    await a.ctx.close();
  },
  async 'more than a week out'() {
    const a = await app(trip(12));
    ok(await a.bar(15000) === '' && !moved(await a.saved()), 'a trip 12 days out is left alone');
    await a.page.click('#btn-plan'); await a.page.click('#tm-trip'); await a.page.waitForSelector('.dp-stop', { timeout: 30000 });
    ok(/no wind or wave forecast for this day yet\. NWS forecasters look about 5 days ahead, so open this again around/.test(await a.page.innerText('#trip-sheet')), 'it says the forecast is not out yet and when to look');
    await a.ctx.close();
  },
  async 'our own fish'() {
    // little tunny in winter off Mayport: not a fish we would pick
    const a = await app(trip(3, { fish: ['little_tunny'], spots: {}, auto: true, look: { spots: {} } })), line = await a.bar();
    ok(/New fish/.test(line), `fish we picked change when the water no longer suits them: ${line.replace(/\s+/g, ' ')}`);
    await a.openDay();
    await a.page.click('[data-tp-unswap]'); await a.page.waitForFunction(() => !document.querySelector('[data-tp-unswap]'));
    const t = await a.saved();
    ok(t.fish.join() === 'little_tunny' && t.auto === false, 'your old fish are one tap back and stay');
    await a.ctx.close();
  },
  async 'a saved trip'() {
    const t = trip(2), a = await app(null, { days: [{ key: 'k1', name: 'Saturday wahoo', saved: '', trip: { ...t, plan: { key: 'k1', name: 'Saturday wahoo' } } }] }), line = await a.bar();
    ok(/Stay in now, was Go/.test(line), 'a saved trip in the coming week is watched too');
    await a.page.click('#trip-bar .td-bar-open'); await a.page.waitForSelector('[data-tp-load]');
    ok(/Planned for/.test(await a.page.innerText('.tp-savedlist')), 'a tap opens the saved trips');
    await a.page.click('[data-tp-load="0"]'); await a.page.waitForSelector('.dp-changes', { timeout: 30000 });
    ok(/It was Go/.test(await a.box()), 'opening it shows what changed');
    await a.ctx.close();
  },
  async 'no signal'() {
    const a = await app(trip(3, { own: true, look: { spots: { wahoo: { ...BAD, sst: null, score: null } } } }), { seas: '1 to 2', wind: '5 to 10' });
    ok(await a.bar(15000) === '', 'same weather, no line');
    await a.ctx.setOffline(true);
    await a.page.click('#btn-plan'); await a.page.click('#tm-trip'); await a.page.waitForSelector('.dp-same', { timeout: 30000 });
    ok(/^No signal\. No big change since .*, by the forecast this device got /.test(await a.page.innerText('.dp-same')), 'with no signal it says so, and when the forecast is from');
    await a.ctx.close();
  },
  async 'no satellite water'() {
    const a = await app(trip(3), { sea: false });
    ok(/Stay in now/.test(await a.bar()) && !moved(await a.saved()), 'with no water readings the call still updates and no spot moves');
    await a.ctx.close();
  },
  async 'a trip planned before this existed'() {
    const t = trip(3); delete t.look;
    const a = await app(t), line = await a.bar();
    ok(/Stay in\./.test(line) && !moved(await a.saved()) && (await a.saved()).look.level === 'stay', 'the first look says Stay in, takes the picture and moves nothing');
    await a.ctx.close();
  },
  async 'your spot, our fish'() {
    const t = trip(3, { fish: ['little_tunny'], auto: true, spots: { little_tunny: spot(BAD, false, 50) }, look: { spots: {} } });
    const a = await app(t); await a.bar();
    const now = await a.saved();
    ok(now.fish.join() === 'little_tunny' && now.day.spots.little_tunny.lat === BAD.lat, 'a fish whose spot you picked is never swapped away');
    await a.ctx.close();
  },
  async 'two trips'() {
    const other = { ...trip(4), plan: { key: 'k2', name: 'Other' } }, older = { ...trip(2, { fish: ['wahoo'] }), plan: { key: 'k3', name: 'Old' } }; delete older.look;
    const a = await app(trip(1, { own: true }), { days: [{ key: 'k2', name: 'Other', trip: other }, { key: 'k3', name: 'Old', trip: older }] });
    const seen = [];
    for (let i = 0; i < 3; i++) { seen.push((await a.bar()).split('\n')[0]); await a.page.click('#trip-bar .td-bar-x'); }
    ok(new Set(seen).size === 3 && await a.page.isHidden('#trip-bar'), `closing one line brings up the next trip: ${seen.join(', ')}`);
    ok(await a.page.evaluate(() => JSON.parse(localStorage.getItem('hotspot.days.v1')).every((d) => d.trip.look?.level)), 'a saved trip never looked at gets its first look');
    await a.ctx.close();
  },
};
const list = Object.entries(jobs).filter(([n]) => !process.argv[2] || new RegExp(process.argv[2]).test(n));
for (let j; (j = list.shift());) try { await j[1](); } catch (e) { ok(false, `${j[0]}: ${e.message.split("\n")[0]}`); }
await browser.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nAll planned trip app checks passed');
process.exit(fails ? 1 : 0);
