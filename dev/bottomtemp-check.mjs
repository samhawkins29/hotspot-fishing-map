// Bottom temperature: the file, the tap card and the layer switch. node dev/bottomtemp-check.mjs [--root dir] [--shots dir]
// First the reading rules on a made-up grid, then the app in a browser with a made-up file. Needs Playwright.
import { pressMap } from './map-button.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { parseBottom, bottomAt, bottomRange, bottomHTML, bottomBite, toF } from '../js/bottomtemp.js';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROOT = arg('--root', '.'), SHOTS = arg('--shots', '');
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const H = 3600e3;

/** A file `ageH` hours old: 60 F in the north to 80 F in the south, nothing west of 88 W. */
function file(ageH) {
  const g = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 101, height: 81 }, b = Buffer.alloc(g.width * g.height);
  for (let y = 0; y < g.height; y++) for (let x = 5; x < g.width; x++) b[y * g.width + x] = (60 + y / 4 - 30) * 4;
  const cold = Buffer.alloc(Math.ceil(b.length / 8)); // cold bottom water flagged everywhere north of 27.5 N
  for (let k = 0; k < 40 * g.width; k++) cold[k >> 3] |= 128 >> (k & 7);
  return JSON.stringify({ time: new Date(Date.now() - ageH * H).toISOString(), grid: g, data: b.toString('base64'), cold: cold.toString('base64') });
}
{
  const g = parseBottom(JSON.parse(file(5)));
  ok(Math.abs(bottomAt(g, -80, 31.5).f - 60) < 0.01 && Math.abs(bottomAt(g, -80, 23.5).f - 80) < 0.01, 'rows run north to south, F = 30 + v / 4');
  ok(bottomAt(g, -88.4, 29) === null && bottomAt(g, -70, 29) === null && bottomAt(null, -80, 29) === null, 'no value, off the map or no file: null');
  const [lo, hi] = bottomRange(g);
  ok(lo === 60 && hi === 80, `color scale spans the map (${lo} to ${hi})`);
  ok(!bottomAt(g, -80, 30).old && bottomAt(g, -80, 30, Date.now() + 80 * H).old, 'over 3 days old is flagged');
  ok(bottomAt(g, -80, 30, Date.now() + 170 * H) === null, 'over a week old is not shown');
  ok(parseBottom({ ...JSON.parse(file(1)), data: 'AAAA' }) === null && parseBottom({}) === null, 'a cut-off file is refused');
  const b = { f: 72.25, time: Date.now(), ageH: 1, old: false };
  ok(/~72 °F/.test(bottomHTML(b).row) && /model/.test(bottomHTML(b).row) && !bottomHTML(b).notes, 'the row says it is a model');
  ok(/likely colder/.test(bottomHTML({ ...b, cold: true }).notes), 'flagged cold water adds the "likely colder" note');
  ok(bottomAt(g, -80, 30).cold && !bottomAt(g, -80, 25).cold, 'the cold flags line up with the grid');
  ok(/5 days old/.test(bottomHTML({ ...b, ageH: 120, old: true }).notes) && bottomHTML(null).row === '', 'an old one says so; none, no row');
  ok(/red snapper in warmer/.test(bottomBite(['red_snapper', 'gag', 'black_sea_bass'])) && bottomBite(['gag']) === '', 'only fish in the study are named');
}

const { chromium } = createRequire(import.meta.url)('playwright');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.webmanifest': 'application/json' };
const real = arg('--file', '');
const G = { north: 31.5, south: 23.5, west: -88.5, east: -78.5, width: 101, height: 81, step: 0.1 };
const sst = Buffer.alloc(G.width * G.height * 2);
for (let k = 0; k < G.width * G.height; k++) sst.writeUInt16LE(8300, k * 2);
const t = new Date(Date.now() - 2 * H).toISOString();
const SAT = { 'sst_latest.bin': sst, 'bottom_latest.json': real ? await readFile(real) : file(5),
  'manifest.json': JSON.stringify({ generated: t, grids: { sst: G, chl: G }, errors: [], products: { sst_latest: { items: [{ date: t.slice(0, 10), time: t, file: 'sst_latest.bin' }] } } }) };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname), name = p.split('/data/sat/')[1];
  try {
    const body = name ? SAT[name] : await readFile(join(ROOT, p === '/' ? 'index.html' : p));
    if (!body) throw 0;
    res.writeHead(200, { 'content-type': TYPES[extname(p === '/' ? '.html' : p)] || (p === '/' ? 'text/html' : 'application/octet-stream') });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } });
async function run(name, viewport) {
  const ctx = await browser.newContext({ viewport, serviceWorkers: 'block', deviceScaleFactor: SHOTS ? 2 : 1 });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.calm.v1', '1'); if (!localStorage.getItem('hotspot.sat.v1')) localStorage.setItem('hotspot.sat.v1', JSON.stringify({ v: 2, sst: { on: true } })); localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(12000);
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.locator('button:has-text("I agree")').first().click({ timeout: 15000 });
  // color layers are drawn a moment after the switch, so give them up to 5 s to show
  const vis = (id, want = false) => page.waitForFunction((l) => { const m = window.hotspot.map; return !!m.getLayer(l) && m.getLayoutProperty(l, 'visibility') !== 'none'; }, id, { timeout: want ? 5000 : 50 }).then(() => true, () => false);
  await page.waitForFunction(() => window.hotspot?.bottomTemp?.at(-80.5, 30) && window.hotspot.map.getLayer('sat-sst'), null, { timeout: 20000 });
  ok(!(await vis('bottom-temp')) && await vis('sat-sst', true), `${name}: off to start, surface temp on`);
  const unfold = async () => { for (const id of ['water', 'map']) { const h = page.locator(`.sp-section[data-sid="${id}"] .sp-head[aria-expanded="false"]`); if (await h.count()) await h.click(); } }; // these groups start folded
  const box = () => page.locator('#layers-panel .sp-item[data-id="bottomtemp"] input[type=checkbox]').first();
  const sstBox = () => page.locator('#layers-panel .sp-item[data-id="sst"] input[type=checkbox]').first();
  await pressMap(page, 'btn-layers'); await unfold();
  await box().check();
  ok(await vis('bottom-temp', true) && !(await vis('sat-sst')) && !(await sstBox().isChecked()), `${name}: on shows it and hides the surface temp`);
  await page.locator('#layers-panel .sp-item[data-id="bottomtemp"] .sp-more').click();
  ok(/estimate from NOAA/.test(await page.locator('#layers-panel .sp-item[data-id="bottomtemp"]').innerText()), `${name}: the note explains it`);
  if (SHOTS) { await page.waitForTimeout(1500); await page.screenshot({ path: `${SHOTS}/${name}-layer.png` }); }
  await page.reload();
  await page.waitForFunction(() => window.hotspot?.bottomTemp?.at(-80.5, 30), null, { timeout: 20000 });
  await page.waitForFunction(() => window.hotspot.map.getLayer('bottom-temp'), null, { timeout: 20000 });
  // with the surface temp off since the start, the tap card still has the cold water note
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-80.5, 30], zoom: 9 }));
  await page.mouse.click(viewport.width / 2 + 40, 250);
  await page.waitForSelector('#info-sheet:not([hidden]) .kv');
  if (!real) ok(/Cold water on the bottom/.test(await page.locator('#info-sheet').innerText()), `${name}: cold water note works with the surface temp off`);
  await page.click('#info-sheet .close-btn');
  await pressMap(page, 'btn-layers'); await unfold();
  await box().uncheck();
  await page.waitForFunction(() => { const m = window.hotspot.map; return m.getLayer('sat-sst') && m.getLayoutProperty('sat-sst', 'visibility') !== 'none'; }, null, { timeout: 10000 }).catch(() => {});
  ok(!(await vis('bottom-temp')) && await vis('sat-sst', true), `${name}: off puts the surface temp back, even after a restart`);
  await box().check();
  await sstBox().check();
  ok(await vis('sat-sst', true) && !(await vis('bottom-temp')) && !(await box().isChecked()), `${name}: turning the surface temp on turns it off`);
  await page.click('#layers-panel .close-btn');
  // surface temp on, a view that turns it off, bottom temp on, view off: never both color layers
  const before = await page.evaluate(() => localStorage.getItem('hotspot.views.active.v1'));
  const reefView = async () => {
    await pressMap(page, 'btn-views');
    await page.locator('.vw-card:has-text("Bottom fish the reefs"), button:has-text("Bottom fish the reefs")').first().click();
    await page.waitForFunction((b) => localStorage.getItem('hotspot.views.active.v1') !== b, before).catch(() => {});
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelectorAll('.close-btn').forEach((b) => b.offsetParent && b.click()));
  };
  await reefView();
  await pressMap(page, 'btn-layers'); await unfold(); await box().check(); await page.click('#layers-panel .close-btn');
  const wasOn = await vis('bottom-temp', true);
  await reefView();
  ok(wasOn && await vis('sat-sst', true) && !(await vis('bottom-temp')), `${name}: turning a view off never leaves both on`);
  await page.evaluate(() => window.hotspot.map.jumpTo({ center: [-80.6, 29.9], zoom: 10 }));
  await page.waitForTimeout(1500);
  const reef = await page.evaluate(() => { const m = window.hotspot.map; const f = m.queryRenderedFeatures({ layers: ['structures-circle'] }).find((x) => { const c = x.geometry.coordinates, p = m.project(c); return window.hotspot.bottomTemp.at(...c) && p.y > 150 && p.y < innerHeight * 0.6 && p.x > 150 && p.x < innerWidth - 100; }); if (!f) return null; const p = m.project(f.geometry.coordinates); return [p.x, p.y]; });
  await page.mouse.click(...(reef || [viewport.width / 2, viewport.height / 2]));
  await page.waitForSelector('#info-sheet:not([hidden]) .kv');
  const card = page.locator('#info-sheet');
  ok(/Bottom temp\s*~\d+ °F/.test(await card.innerText()), `${name}: the tap card has the bottom temp`);
  if (!real) ok(/Cold water on the bottom/.test(await card.innerText()), `${name}: and the cold bottom note`);
  await page.waitForSelector('#info-sheet .hs-reef', { timeout: 15000 }).catch(() => {});
  if (await page.locator('#info-sheet .hs-reef').count()) {
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/${name}-tap.png` });
    await page.locator('#info-sheet .hs-reef summary').click();
    ok(/Bottom water now: about \d+ °F/.test(await card.innerText()), `${name}: the reef card has it too`);
    if (SHOTS) { await page.locator('#info-sheet .hs-reef').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SHOTS}/${name}-reef.png` }); }
  } else ok(false, `${name}: no reef card opened`);
  ok(!errors.length, `${name}: no page errors ${errors.join('; ')}`);
}
await Promise.all([run('tablet', { width: 1280, height: 800 }), run('phone', { width: 390, height: 844 })].map((p) => p.catch((e) => ok(false, e.message.slice(0, 300)))));
await browser.close(); server.close();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
