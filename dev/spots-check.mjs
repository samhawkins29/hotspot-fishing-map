// My spots: reading typed positions, the GPX file, then the app in a browser (save, edit, delete, reload, search).
// node dev/spots-check.mjs [--root dir] [--shots dir]   Needs Playwright.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { parseLatLon, spotsGPX, nextName, farAway } from '../js/spots.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg('--root', '.'), SHOTS = arg('--shots', '');
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };

const near = (t, lat, lon) => { const p = parseLatLon(t); ok(p && Math.abs(p.lat - lat) < 2e-6 && Math.abs(p.lon - lon) < 2e-6, `reads "${t}"${p ? '' : ' (got nothing)'}`); };
for (const t of ['30 12.5 N 80 45.0 W', '30 12.5 80 45', "30° 12.500' N  080° 45.000' W", 'N30 12.500 W080 45.000', 'n30 12.5, w80 45.0', '30-12.5 / 80-45.0', '30-12.5N 80-45.0W',
  '30 12 30 N 80 45 00 W', `30°12'30"N 80°45'00"W`, 'Lat 30 12.5 Lon -80 45.0', 'W80 45.0 N30 12.5', '30 12.5N, 80 45.0W']) near(t, 30.2083333, -80.75);
for (const t of ['30.2, -80.75', '30.2 80.75', '30.2N 80.75W', '-80.75, 30.2', '30.2,-80.75', '+30.2 -80.75', '80.75W 30.2N']) near(t, 30.2, -80.75);
near('29 00.0 N 10 30.0 E', 29, 10.5);
for (const t of ['', 'mahi', 'reef 12', '30', '30 12.5', '30 72.5 N 80 45.0 W', '30.5 12.5 N 80 45.0 W', '30 N 80 45.0 W', '30 N 80 S', '30.2 -', '1 2 3', '100 200', '30..2 80.75', '30 12.5 N 80 45.0', '-30 N 80 W', 'buoy 41112'])
  ok(parseLatLon(t) === null, `refuses "${t}"`);
ok(!farAway({ lat: 30, lon: -80 }) && farAway({ lat: 30, lon: 80 }) && farAway({ lat: 36, lon: -80 }), 'flags a position outside Florida waters');
ok(nextName([]) === 'Spot 1' && nextName(['Spot 2', 'spot 9', 'Reef 40']) === 'Spot 10', 'default names count up');
const gpx = spotsGPX([{ geometry: { coordinates: [-80.75, 30.2083333] }, properties: { name: 'A & B <1>', desc: '"x"\u0001', sym: 'Fishing Area', time: '2026-12-24T00:00:00Z', ele_m: null } }]);
ok(/lat="30.2083333" lon="-80.7500000"/.test(gpx) && gpx.includes('A &amp; B &lt;1&gt;') && !gpx.includes('\u0001') && /Not for navigation/.test(gpx), 'GPX file: position, safe names, the not-for-navigation line');

const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), f = p === '/' ? '/index.html' : p;
  try { const body = await readFile(join(ROOT, f)); res.writeHead(200, { 'content-type': TYPES[extname(f)] || 'application/octet-stream' }); res.end(body); } catch { res.writeHead(404); res.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
async function run(name, viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', deviceScaleFactor: SHOTS ? 2 : 1, hasTouch: true, acceptDownloads: true });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(15000);
  page.on('pageerror', (e) => errors.push(e.message));
  const shot = async (n) => { if (SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/${name}-${n}.png` }); } };
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.locator('button:has-text("I agree")').first().click();
  const booted = () => page.waitForFunction(() => window.hotspot?.map.getLayer('gpx-icon') && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 30000 });
  await booted();
  const saved = () => page.evaluate(() => new Promise((r) => { const q = indexedDB.open('hotspot-gpx', 1); q.onsuccess = () => { const g = q.result.transaction('waypoints').objectStore('waypoints').get('current'); g.onsuccess = () => { q.result.close(); r((g.result?.features || []).map((f) => ({ ...f.properties, at: f.geometry.coordinates }))); }; }; }));
  const sheet = page.locator('#spots-sheet'), card = page.locator('#info-sheet');

  // from the map
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-80.6, 30.3], zoom: 9 }));
  await page.mouse.click(viewport.width / 2 + 60, 260);
  await card.locator('[data-onw="spot"]').click();
  ok(await sheet.isVisible() && !(await card.isVisible()), `${name}: Save spot on a tap card opens the form, alone`);
  const first = await sheet.locator('[name=name]').inputValue();
  ok(first.length > 0, `${name}: with a name ready (${first})`);
  await sheet.locator('[name=name]').fill('Honey hole');
  await sheet.locator('[data-icon="gpx-fish"]').click();
  await shot('form');
  await sheet.locator('[type=submit]').click();
  await card.locator('h3:has-text("Honey hole")').waitFor();
  let s = await saved();
  ok(s.length === 1 && s[0].name === 'Honey hole' && s[0].icon === 'gpx-fish', `${name}: it is stored`);
  ok(/Edit spot/.test(await card.innerText()), `${name}: its card offers Edit spot`);
  await shot('card');
  await card.locator('.close-btn').click();

  // by coordinates
  const openSpots = async () => { await page.click('#btn-tools'); await page.click('#tm-spots'); await sheet.waitFor(); };
  await openSpots();
  await sheet.locator('[data-new]').click();
  await sheet.locator('[type=submit]').click();
  ok(await sheet.locator('.sp-err').isVisible(), `${name}: an empty position is refused`);
  await sheet.locator('[name=pos]').fill('30 12.5 N 80 95 W');
  ok(/can't read/.test(await sheet.innerText()), `${name}: bad minutes are caught while typing`);
  await sheet.locator('[name=pos]').fill('30 12.5 N 80 15.0 W');
  ok(/ft deep/.test(await sheet.locator('.sp-preview').innerText()), `${name}: the preview gives the depth`);
  await sheet.locator('[name=name]').fill("Bob's <b>wreck</b>");
  await sheet.locator('[type=submit]').click();
  await card.locator('h3:has-text("Bob")').waitFor();
  s = await saved();
  ok(s.length === 2 && Math.abs(s[1].at[1] - 30.2083333) < 1e-6 && Math.abs(s[1].at[0] + 80.25) < 1e-6, `${name}: typed coordinates land in the right place`);

  // reload, list, edit, delete
  await page.reload(); await booted();
  await page.waitForFunction(() => /2 spots/.test(document.querySelector('.gpx-status').textContent));
  await openSpots();
  ok(await sheet.locator('.sp-row').count() === 2, `${name}: both are still there after a restart`);
  await shot('list');
  const before = (await saved())[0].at.join();
  await sheet.locator('.sp-row:has-text("Honey hole") [data-edit]').click();
  await sheet.locator('[name=name]').fill('Honey hole 2');
  await sheet.locator('[type=submit]').click();
  await card.locator('h3:has-text("Honey hole 2")').waitFor();
  ok((await saved())[0].at.join() === before, `${name}: renaming does not move the spot`);
  await openSpots();
  const [dl] = await Promise.all([page.waitForEvent('download'), sheet.locator('[data-gpx]').click()]);
  const file = await dl.path();
  ok(((await readFile(file, 'utf8')).match(/<wpt /g) || []).length === 2, `${name}: the GPX file has both`);
  await page.setInputFiles('#gpx-slot input[type=file]', { name: 'my-spots.gpx', mimeType: 'application/gpx+xml', buffer: await readFile(file) });
  await page.waitForFunction(() => /2 already saved/.test(document.querySelector('.gpx-status').textContent));
  ok((await saved()).length === 2, `${name}: loading that file back adds no doubles`);
  await sheet.locator('.sp-row:has-text("Bob") [data-edit]').click();
  await sheet.locator('[data-del]').click();
  ok((await saved()).length === 2, `${name}: one tap on Delete only asks`);
  await sheet.locator('[data-del]').click();
  await page.waitForFunction(() => document.querySelectorAll('#spots-sheet .sp-row').length === 1);
  ok((await saved()).length === 1, `${name}: the second tap deletes it`);
  await sheet.locator('[data-x]').click();

  // search
  await page.click('#btn-search');
  await page.fill('#search-input', '29.9, -80.3');
  ok(/Go to 29° 54.000' N/.test(await page.locator('#search-results .srch-row').first().innerText()), `${name}: Search reads coordinates`);
  await shot('search');
  await page.locator('#search-results .srch-go').first().click();
  await page.waitForFunction(() => /29° 54\.000/.test(document.querySelector('#info-sheet:not([hidden]) #info-body')?.textContent || ''));
  ok(/Save spot/.test(await card.innerText()), `${name}: and the card can save it`);
  await card.locator('.close-btn').click();
  if (!(await page.locator('#search-panel').isVisible())) await page.click('#btn-search');
  await page.fill('#search-input', 'honey');
  ok(/Honey hole 2/.test(await page.locator('#search-results').innerText()), `${name}: Search finds a saved spot`);
  const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok(wide <= 0, `${name}: nothing runs off the side`);
  ok(!errors.length, `${name}: no page errors ${errors.join('; ')}`);
}
await Promise.all([run('tablet', { width: 1280, height: 800 }), run('phone', { width: 390, height: 844 })].map((p) => p.catch((e) => ok(false, e.message.slice(0, 400)))));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
