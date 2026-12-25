// Fishing piers checks: node dev/piers-check.mjs [--shots dir]
// Every line sourced, no limits typed, no broken places, the catch numbers behind a card, then the sheet, dots and search
// in a browser (Playwright).
import http from 'node:http';
import { readFileSync } from 'node:fs';
import { readFile, mkdir } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';
import { catchFor, findPiers, cardHTML, oneIn, pierDots } from '../js/piers.js';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const data = JSON.parse(readFileSync('data/piers.json', 'utf8'));
const by = Object.fromEntries(data.piers.map((p) => [p.id, p]));

// ---- the list ----
ok(data.piers.length >= 600 && new Set(data.piers.map((p) => p.id)).size === data.piers.length, `${data.piers.length} piers, no id twice`);
ok(data.piers.every((p) => p.name && p.county && p.lat > 24 && p.lat < 31.1 && p.lon > -87.7 && p.lon < -79.9), 'every pier has a name, a county and a place in Florida');
ok(data.piers.filter((p) => p.salt).every((p) => !p.region === !p.water), 'every salt water pier with an area has a kind of water');
ok(['Atlantic', 'Gulf'].every((w) => data.piers.filter((p) => new RegExp(w).test(p.on)).every((p) => p.salt)), 'nothing on the ocean or the Gulf is called fresh');
ok(!data.piers.some((p) => !p.status && /"Open"/.test(JSON.stringify(p))), "FWC's always-Open status is not passed on");
try { execFileSync('python3', ['-I', 'tools/piers/build.py', '--check'], { stdio: 'pipe' }); ok(true, 'data/piers.json matches the notes and grades'); } catch (e) { ok(false, `data/piers.json: ${e.stderr}`); }

// ---- the words ----
const used = new Set(['noaa_anglers', 'fwc_piers', 'fwc_license', 'fwc_shoreline']);
const lines = [...data.sections, ...data.rules].flatMap((s) => s.lines);
for (const p of data.piers) { lines.push(...(p.facts || [])); if (p.status) lines.push(p.status); if (p.license) used.add(p.license[1]); if (p.hours_src) used.add(p.hours_src); }
for (const f of Object.values(data.fish)) if (f.how) lines.push({ text: f.how, src: f.src });
for (const l of lines) {
  l.src.forEach((id) => used.add(id));
  if (!l.src.length && l.is !== 'call') ok(false, `no source: ${l.text}`);
  if (!l.src.every((id) => data.sources[id])) ok(false, `unknown source: ${l.text}`);
  if (l.src.some((id) => 'DF'.includes(data.sources[id].grade)) && l.is !== 'closed') ok(false, `source under C: ${l.text}`);
  if (/\b\d+\s*(inch|inches|in\.)|per person per day|bag limit|\d+ per (day|harvester)/i.test(l.text)) ok(false, `a fish limit is typed in: ${l.text}`);
}
ok(true, `${lines.length} lines read`);
const spare = Object.keys(data.sources).filter((id) => !used.has(id));
ok(!spare.length, `every source is used ${spare.join(', ')}`);

// ---- what anglers catch ----
const pcb = by.f470, jax = by.f219, keys = by.f292;
ok(data.piers.filter((p) => p.water).every((p) => [...Array(12).keys()].every((m) => catchFor(data, p, m + 1)?.n >= 60)), 'every salt water pier has numbers for every month, 60 anglers or more');
ok(Object.keys(catchFor(data, jax, 7).pct).slice(0, 3).includes('whiting'), 'whiting is near the top on the ocean piers off Jacksonville in July');
ok(catchFor(data, keys, 1).pct.yellowtail > 10 && !catchFor(data, jax, 1).pct.yellowtail, 'yellowtail on Keys bridges, not off Jacksonville');
ok(catchFor(data, pcb, 5).pct.spanish > 5 * catchFor(data, pcb, 1).pct.spanish, 'Spanish mackerel at Panama City Beach: May far ahead of January');
ok(oneIn(20.1) === '1 in 5 anglers' && oneIn(50) === 'about half of anglers', 'odds in words');
ok(findPiers(data, { from: { lat: 30.29, lon: -81.39 } })[0].p.id === 'f219', 'the nearest pier to Jacksonville Beach is Jacksonville Beach');
ok(!findPiers(data, { from: jax, water: 'all' }).some((h) => h.p.status?.is === 'private') && findPiers(data, { from: jax, text: 'macdill' }).length === 1, 'private piers only show when searched for');
ok(/no longer allowed/.test(cardHTML(data, by.f530, 12)) && /Closed/.test(cardHTML(data, by.f150, 12)), 'closed piers say so on the card');
ok(pierDots(data).features.length === data.piers.length, 'a dot for every pier');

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
async function run([name, opts]) {
  const ctx = await browser.newContext({ ...opts, serviceWorkers: 'block', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route((u) => u.hostname !== 'localhost', (r) => r.abort());
  await page.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => document.querySelector('#piers-sheet') && document.querySelector('#layer-list')?.children.length, null, { timeout: 60000 });
  await page.locator('button:has-text("I agree")').first().click();
  const shot = (n) => SHOTS && page.screenshot({ path: join(SHOTS, `${name}-${n}.png`) });
  await page.waitForTimeout(600);
  await page.evaluate(() => document.getElementById('tm-piers').click());
  await page.waitForSelector('.pr-row');
  ok(await page.locator('.pr-row').count() === 20, `${name}: the list opens with the nearest 20`);
  await shot('list');
  await page.fill('.pr-find', 'russell');
  ok(await page.locator('.pr-row').count() === 1 && await page.locator('.pr-row .pr-ok').count() === 1, `${name}: finds a pier by name, marked Open`);
  await page.click('.pr-row');
  const text = await page.locator('#piers-sheet').innerText();
  ok(/\$7 to fish/.test(text) && /We checked on/.test(text) && /1 in \d+ anglers/.test(text) && /Always confirm/.test(text), `${name}: the card has the price, the date checked, the odds and the rules line`);
  await page.waitForTimeout(200);
  await shot('card');
  await page.locator('.pr-fish > summary').first().click();
  ok(await page.locator('.pr-fish[open] [data-pr-rigs]').isVisible(), `${name}: a fish opens to its rigs`);
  await page.locator('.pr-fish').first().scrollIntoViewIfNeeded();
  await shot('fish');
  const sizes = await page.evaluate(() => [...document.querySelectorAll('#piers-sheet button, #piers-sheet summary, #piers-sheet .wide-btn')].filter((b) => b.offsetParent).map((b) => [b.textContent.trim().slice(0, 30), b.getBoundingClientRect().height]).filter(([, h]) => h < 43));
  ok(!sizes.length, `${name}: buttons are big enough to tap ${JSON.stringify(sizes)}`);
  ok(await page.evaluate(() => { const s = document.getElementById('piers-sheet'); return s.scrollWidth <= s.clientWidth + 1; }), `${name}: nothing runs off the side`);
  await page.click('[data-pr-act="tides"]');
  ok(await page.locator('#tides-sheet').isVisible() && !await page.locator('#piers-sheet').isVisible(), `${name}: Tides opens on its own`);
  await page.evaluate(() => document.getElementById('tm-piers').click());
  await page.fill('.pr-find', 'russell');
  await page.click('.pr-row');
  await page.click('[data-pr-act="map"]');
  await page.waitForTimeout(2500);
  await shot('map');
  ok(!await page.locator('#piers-sheet').isVisible(), `${name}: Show on map gets out of the way`);
  const box = await page.locator('#map').boundingBox();
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await page.waitForTimeout(500);
  ok(/Russell-Fields/.test(await page.locator('#piers-sheet').innerText()), `${name}: tapping the dot opens the same pier`);
  await page.evaluate(() => { document.querySelector('[data-pr-act="close"]').click(); document.getElementById('btn-search').click(); });
  await page.fill('#search-panel input', 'skyway');
  await page.waitForTimeout(300);
  await page.locator('#search-panel .srch-go', { hasText: 'Skyway' }).first().click();
  ok(/Skyway/.test(await page.locator('#piers-sheet').innerText()), `${name}: Search finds a pier`);
  ok(!errors.length, `${name}: no errors ${errors.join(' | ')}`);
  await ctx.close();
}
await Promise.all([['tablet', { viewport: { width: 1280, height: 800 }, deviceScaleFactor: SHOTS ? 2 : 1 }], ['upright', { viewport: { width: 800, height: 1280 } }], ['phone', pw.devices['iPhone 15']]].map(run))
  .catch((e) => ok(false, e.message));
await browser.close();
server.close();
console.log(fails ? `${fails} FAILED` : 'All pier checks pass');
process.exit(fails ? 1 : 0);
