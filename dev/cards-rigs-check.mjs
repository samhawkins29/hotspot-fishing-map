// Cards never pile up, nothing hides under the Go To bar, and Plan > Rigs: node dev/cards-rigs-check.mjs [--root dir]
// Needs Playwright. Rules: docs/CARDS.md. Rigs: docs/TRIP-PREP.md.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
import { createRequire } from 'node:module';

const i = process.argv.indexOf('--root'), ROOT = i > 0 ? process.argv[i + 1] : '.';
let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const json = async (f) => JSON.parse(await readFile(join(ROOT, 'data', f), 'utf8'));
const tackle = await json('tackle.json'), book = await json('rigbook.json');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(join(ROOT, p)); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }); // no outside servers

const SHEETS = ['btn-search', 'btn-layers', 'btn-views', 'tm-today', 'tm-spots', 'tm-tides', 'tm-fishrank', 'tm-trip', 'tm-longtrip', 'tm-piers', 'tm-rigs', 'tm-guides', 'tm-checklist', 'tm-floatplan', 'tm-ramps', 'tm-offline', 'tm-anchor', 'tm-trouble', 'btn-rules'];
async function run(name, width, height, full) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', geolocation: { latitude: 30.4, longitude: -81.38 }, permissions: ['geolocation'] });
  // no 'hotspot.today.seen': the Today card would like to open by itself
  await ctx.addInitScript(() => localStorage.setItem('hotspot.tour.v1', 'done'));
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.getElementById('rigs-sheet'), null, { timeout: 30000 });
  await page.locator('button:has-text("I agree")').first().click();
  await page.waitForTimeout(1500);
  const click = async (id) => { await page.evaluate((x) => document.getElementById(x).click(), id); await page.waitForTimeout(250);
    // some sheets wait for their data file: let it open before going on, or it pops up over the next step
    if (SHEETS.includes(id)) await page.waitForFunction(() => [...document.querySelectorAll('.sheet, .panel')].some((e) => !e.hidden && e.offsetHeight), null, { timeout: 10000 }).catch(() => {}); };
  const open = () => page.evaluate(() => [...document.querySelectorAll('.sheet, .panel')].filter((e) => !e.hidden && e.offsetHeight).map((e) => e.id));
  const closeAll = async () => { await page.evaluate(() => document.querySelectorAll('.close-btn').forEach((b) => { if (b.offsetHeight) b.click(); })); await page.waitForTimeout(150); };

  let bad = [];
  for (const id of SHEETS) { await click(id); const o = await open(); if (o.length !== 1) bad.push(`${id}: ${o.join('+') || 'nothing'}`); }
  ok(!bad.length, `${name}: ${SHEETS.length} sheets, one at a time ${bad.join('; ')}`);

  if (full) {
    await click('tm-rigs');
    await page.waitForSelector('[data-rg-fish]');
    await page.selectOption('[data-rg-fish]', 'all');
    const names = await page.locator('#rigs-sheet .rg-rig').count();
    ok(names === Object.keys(tackle.rigs).length + book.rigs.length, `every rig is listed (${names})`);
    await page.selectOption('[data-rg-fish]', 'red_snapper');
    ok(await page.locator('#rigs-sheet .rg-rig[open] .ra-svg').count() === 1, 'picking a fish opens its first rig with the drawing');
    const second = page.locator('#rigs-sheet .rg-rig').nth(1);
    await second.locator('summary').first().click();
    await second.locator('.ra-svg').waitFor({ timeout: 3000 }).catch(() => {});
    ok(await second.locator('.ra-svg').count() === 1, 'opening another rig draws it');
    const size = page.locator('#rigs-sheet [data-ra-size]').first();
    const want = await size.evaluate((s) => [s.dataset.raSize.replace('|', ':'), [...s.options].at(-1).value]);
    await size.selectOption(want[1]);
    ok(await page.evaluate((w) => JSON.parse(localStorage.getItem('hotspot.tripprep.sizes.v1'))[w[0]] === w[1], want), 'a size picked here is kept for Trip prep');
    ok(await page.locator('#rigs-sheet .ra-howto').count() >= 15, 'the knots are listed with step drawings');
    await page.locator('#rigs-sheet [data-rg-trip]').click();
    ok((await open()).join() === 'trip-sheet', 'the button goes to Trip prep');
  }

  await closeAll();
  const c = await page.evaluate(() => { const m = window.hotspot.map; m.jumpTo({ center: [-80.6, 30.2], zoom: 9 }); return m.getCanvas().getBoundingClientRect().toJSON(); });
  await page.waitForTimeout(600);
  await page.mouse.click(c.x + c.width / 2 + 20, c.y + c.height * 0.4);
  await page.locator('#info-sheet button:has-text("Go to")').first().click({ timeout: 15000 });
  await page.waitForFunction(() => /\d/.test(document.querySelector('#gps-readout .ro-nav')?.textContent || ''), null, { timeout: 15000 }); // GPS on: the position box has its full height
  await page.waitForTimeout(400);
  bad = [];
  for (const id of [...SHEETS, 'btn-measure']) {
    if (id === 'btn-measure') await closeAll();
    await click(id);
    const r = await page.evaluate(() => {
      const g = document.getElementById('goto-bar').getBoundingClientRect();
      return [...document.querySelectorAll('.sheet, .panel, .measure-box')].filter((e) => !e.hidden && e.offsetHeight)
        .map((e) => [e.id || 'measure', e.getBoundingClientRect()]).filter(([, q]) => q.top < g.bottom - 1 || q.bottom > innerHeight + 1).map(([n]) => n);
    });
    bad.push(...r);
  }
  ok(!bad.length, `${name}: while Go To is on, every sheet opens clear of its bar ${bad.join(', ')}`);
  ok(!errors.length, `${name}: no page errors ${errors.join(' | ')}`);
  await ctx.close();
}
await Promise.all([run('tablet', 1280, 800, true), run('upright', 800, 1280), run('phone', 390, 844)]);

await browser.close();
server.close();
console.log(fails ? `\n${fails} FAILED` : '\nall card and rig checks passed');
process.exit(fails ? 1 : 0);
