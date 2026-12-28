// One arrangement per kind of screen (docs/UI-CHECK.md): node dev/layouts-check.mjs   Needs Playwright.
// Phone, phone on its side, tablet both ways, a Galaxy tablet with a mouse, laptop and desktop. Also with large text.
import { pressMap, openTop } from './map-button.mjs';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { createRequire } from 'node:module';

let fails = 0;
const ok = (c, m) => { console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); if (!c) fails++; };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const OPTS = { proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }; // no outside servers
const SHEETS = ['btn-search', 'btn-layers', 'btn-views', 'btn-maps', 'btn-plan', 'btn-tools', 'btn-me', 'btn-settings', 'tm-trip', 'btn-rules'];
const CARDS = ['top-card', 'route-card', 'info-sheet'];

async function run(browser, name, want, width, height, { touch = true, text = '' } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, isMobile: want.startsWith('phone'), serviceWorkers: 'block', reducedMotion: 'reduce', geolocation: { latitude: 30.38, longitude: -81.2 }, permissions: ['geolocation'] });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.setDefaultTimeout(30000);
  page.on('pageerror', (e) => errors.push(e.message)); page.on('dialog', (d) => d.dismiss());
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import') && document.querySelector('.measure-btn'), null, { timeout: 40000 });
  await page.click('.safety-ok');
  name += text;
  const got = await page.evaluate(() => document.documentElement.dataset.layout);
  ok(got === want, `${name} (${width} x ${height}): the ${want} layout ${got}`);
  const shut = () => page.evaluate(() => document.querySelectorAll('.close-btn').forEach((b) => { if (b.offsetHeight) b.click(); }));
  await shut();

  // every sheet is inside the screen, off the bar, and nothing in it is wider than it is
  const bad = [];
  for (const id of SHEETS) {
    await page.evaluate((i) => document.getElementById(i).click(), id);
    await page.waitForTimeout(300);
    bad.push(...await page.evaluate((id) => {
      const rail = document.getElementById('rail').getBoundingClientRect(), side = rail.height > rail.width, out = [];
      const open = [...document.querySelectorAll('.sheet, .panel, .tools-menu')].filter((e) => !e.hidden && e.offsetHeight);
      if (!open.length) out.push(`${id} opened nothing`);
      for (const e of open) {
        const r = e.getBoundingClientRect();
        if (r.left < (side ? rail.right : 0) - 1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > (side ? innerHeight : rail.top) + 1) out.push(`${e.id} off screen or over the bar`);
        if (e.scrollWidth > e.clientWidth + 1) out.push(`${e.id} ${e.scrollWidth - e.clientWidth} px too wide`);
      }
      return out;
    }, id));
    await shut();
  }
  ok(!bad.length, `${name}: every sheet fits and stays off the bar ${bad.join('; ')}`);

  if (want.startsWith('phone')) {
    const bar = await page.evaluate(() => [...document.querySelectorAll('#rail .rail-btn')].filter((b) => b.offsetHeight).map((b) => b.id).join());
    ok(bar === 'btn-search,btn-map,btn-plan,btn-tools,btn-me', `${name}: five buttons on the bar (${bar})`);
    await page.click('#btn-map');
    const at = [];
    for (const id of ['views-sheet', 'maps-menu', 'layers-panel']) {
      await page.click(`#map-tabs [data-map-tab="${id}"]`); await page.waitForTimeout(150);
      at.push(await page.evaluate((i) => [...document.querySelectorAll('#layers-panel, #views-sheet, #maps-menu')].filter((e) => !e.hidden).map((e) => e.id).join() === i && document.querySelector('#map-tabs [aria-pressed="true"]')?.dataset.mapTab === i, id));
    }
    ok(at.every(Boolean), `${name}: Map > Layers, Views and Maps each open alone, their tab lit ${at}`);
    await page.click('#btn-map');
    ok(await page.locator('#layers-panel').isHidden() && await page.locator('#map-tabs').isHidden(), `${name}: Map again closes it`);
  } else {
    ok(await page.locator('#btn-map').isHidden() && await page.locator('#btn-layers').isVisible(), `${name}: Maps, Layers and Views have their own buttons`);
  }

  // GPS on, a fish on, then a spot card: Man overboard is never under or over a card
  await page.evaluate(() => { window.hotspot.applyViewState({ basemap: 'chart', layers: {}, species: ['wahoo'] }); document.getElementById('btn-gps').click(); });
  await openTop(page);
  await page.waitForFunction(() => document.querySelectorAll('.ts-list button').length > 1, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const clash = () => page.evaluate((ids) => {
    const m = document.getElementById('mob-quick'); if (!m?.offsetHeight) return ['no Man overboard button'];
    const a = m.getBoundingClientRect();
    return ids.filter((i) => { const e = document.getElementById(i); if (!e?.offsetHeight || getComputedStyle(e).visibility === 'hidden') return false; const b = e.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom; });
  }, CARDS);
  const c1 = await clash();
  await page.evaluate(() => document.querySelector('.ts-list button').click());
  await page.waitForSelector('#info-sheet:not([hidden])'); await page.waitForTimeout(1500);
  const c2 = await clash();
  ok(!c1.length && !c2.length, `${name}: Man overboard is clear of every card ${[...c1, ...c2].join(', ')}`);
  if (want === 'desktop') {
    const both = await page.evaluate(() => { const l = document.querySelector('.ts-list'), i = document.getElementById('info-sheet'); return l.offsetHeight > 0 && l.getBoundingClientRect().right <= i.getBoundingClientRect().left; });
    ok(both, `${name}: the Top spots list stays open beside the spot card`);
    await pressMap(page, 'btn-layers'); await page.waitForTimeout(300);
    const free = await page.evaluate(() => { const p = document.getElementById('layers-panel').getBoundingClientRect(), i = document.getElementById('info-sheet'); return i.offsetHeight ? Math.round(i.getBoundingClientRect().left - p.right) : -1; });
    if (text) ok(free === -1 && await page.locator('#layers-panel').isVisible(), `${name}: no room for both, so Layers takes the place of the spot card`);
    else ok(free >= 300, `${name}: Layers and the spot card open together with map between them (${free} px)`);
  }
  ok(!errors.length, `${name}: no page errors ${errors.slice(0, 2)}`);
  await ctx.close();
}
// Playwright's own setting for "this computer has a mouse"; setting the text size alone would drop it
const MOUSE = 'primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4';
const a = await chromium.launch(OPTS), b = await chromium.launch({ ...OPTS, args: [`--blink-settings=${MOUSE},defaultFontSize=24`] });
const RUNS = [
  [a, 'phone', 'phone', 393, 760], [a, 'small phone', 'phone', 320, 568], [a, 'phone sideways', 'phone-side', 800, 360],
  [a, 'tablet sideways', 'tablet', 1280, 800], [a, 'tablet upright', 'tablet', 800, 1280],
  [a, 'laptop', 'desktop', 1366, 650, { touch: false }], [a, 'desktop', 'desktop', 1920, 950, { touch: false }], [a, 'narrow window', 'tablet', 900, 700, { touch: false }],
  [b, 'phone', 'phone', 393, 760, { text: ', large text' }], [b, 'phone sideways', 'phone-side', 800, 360, { text: ', large text' }], [b, 'laptop', 'desktop', 1366, 650, { touch: false, text: ', large text' }],
];
const next = async () => { for (let r; (r = RUNS.shift());) await run(...r).catch((e) => ok(false, `${r[1]}: ${e.message.slice(0, 300)}`)); };
await Promise.all([next(), next(), next()]);
await a.close(); await b.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);
