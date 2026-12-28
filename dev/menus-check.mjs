// The left bar and its menus (docs/MENUS.md): node dev/menus-check.mjs   Needs Playwright.
import { pressMap } from './map-button.mjs';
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
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }); // no outside servers
const MENUS = { 'btn-maps': 'maps-menu', 'btn-plan': 'plan-menu', 'btn-tools': 'tools-menu', 'btn-me': 'me-menu', 'btn-settings': 'settings-menu', 'btn-pin-add': 'pin-menu' };

async function run(name, width, height, { tablet, full, pins, phone }) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', geolocation: { latitude: 30.4, longitude: -81.2 }, permissions: ['geolocation'] });
  await ctx.addInitScript((p) => {
    localStorage.setItem('hotspot.tour.v1', 'done');
    if (p && !localStorage.getItem('hotspot.rail.pins.v1')) localStorage.setItem('hotspot.rail.pins.v1', JSON.stringify(p));
  }, pins);
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import') && document.querySelector('.measure-btn'), null, { timeout: 30000 });
  await page.locator('button:has-text("I agree")').first().click();
  await page.waitForTimeout(1200);
  await page.evaluate(() => document.querySelectorAll('.close-btn').forEach((b) => { if (b.offsetHeight) b.click(); }));

  // every main button is whole and can be tapped
  const BAR = phone ? ['btn-search', 'btn-map', 'btn-plan', 'btn-tools', 'btn-me'] : ['btn-search', 'btn-maps', 'btn-layers', 'btn-views', 'btn-plan', 'btn-tools', 'btn-me'];
  const cut = await page.evaluate((ids) => ids.filter((id) => {
    const r = document.getElementById(id).getBoundingClientRect();
    return r.width < 44 || r.height < 44 || [[r.left + 3, r.top + r.height / 2], [r.right - 3, r.top + r.height / 2]].some(([x, y]) => document.elementFromPoint(x, y)?.closest('button')?.id !== id);
  }), BAR);
  ok(!cut.length, `${name}: all ${BAR.length} bar buttons whole and at least 44 px ${cut.join(' ')}`);

  for (const [btn, menu] of Object.entries(MENUS)) {
    if (btn === 'btn-settings' && phone && await page.evaluate(() => document.documentElement.dataset.layout) === 'phone') { // on a phone the gear is a row in Me (js/phone-screen.js)
      await page.click('#btn-me'); await page.click('#me-settings');
      ok(await page.locator('#settings-menu').isVisible() && await page.locator('#me-menu').isHidden(), `${name}: Me > Settings opens Settings alone`);
      await page.click('#settings-menu [data-close-menu]');
      continue;
    }
    if (!(btn === 'btn-maps' && phone) && !(await page.locator(`#${btn}`).isVisible())) { ok(btn === 'btn-pin-add' && !tablet, `${name}: ${btn} hidden only for + Pin off the tablet`); continue; }
    await pressMap(page, btn);
    const m = await page.evaluate((id) => {
      const e = document.getElementById(id), r = e.getBoundingClientRect();
      return { open: [...document.querySelectorAll('.tools-menu')].filter((x) => !x.hidden).map((x) => x.id).join(), over: e.scrollHeight - e.clientHeight, side: e.scrollWidth - e.clientWidth, box: [r.left, r.top, r.right, r.bottom].map(Math.round).join(), on: r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth, emoji: [...e.querySelectorAll('.tm-ico')].filter((i) => !i.querySelector('svg')).map((i) => i.textContent) };
    }, menu);
    ok(m.open === menu && m.on && m.side <= 0, `${name}: ${menu} opens alone and on screen (${m.open}, ${m.side} px too wide, ${m.box})`);
    ok(!m.emoji.length, `${name}: ${menu} uses line icons ${m.emoji.join(' ')}`);
    if (tablet && ['plan-menu', 'tools-menu', 'me-menu', 'maps-menu'].includes(menu)) ok(m.over <= 1, `${name}: ${menu} fits without scrolling (${m.over})`);
    if (menu === 'tools-menu') {
      const first = await page.evaluate(() => { const b = document.querySelector('#tools-menu .tm-item'), r = b.getBoundingClientRect(); return b.id === 'tm-mob' && r.bottom < innerHeight && r.top > 0; });
      ok(first, `${name}: Man overboard is the first tool and in sight`);
    }
    await page.click(`#${menu} [data-close-menu]`);
    ok(await page.locator(`#${menu}`).isHidden(), `${name}: X closes ${menu}`);
  }

  if (full) {
    // #here-menu (tap the position box) is a shortcut on purpose: its Follow me presses the Tools row (docs/MENUS.md)
    const rows = await page.evaluate(() => [...document.querySelectorAll('.tools-menu:not(#pin-menu, #here-menu) .tm-item')].map((b) => (b.querySelector('.tm-txt')?.firstChild?.textContent || b.textContent).trim().toLowerCase()).filter(Boolean));
    const twice = rows.filter((r, i) => rows.indexOf(r) !== i);
    ok(rows.length > 25 && !twice.length, `every row has one home (${rows.length} rows) ${twice.join(', ')}`);
    // old pins: a row that moved keeps its pin, a row that left turns into what replaced it
    const got = await page.evaluate(() => [...document.querySelectorAll('#rail-pins .rail-pin')].map((b) => b.title));
    ok(got.join() === 'Temperature breaks,Trolling route,Best ramp for a fish', `pins made before the change still work (${got.join()})`);
    const was = await page.evaluate(() => document.querySelector('#rail-pins .rail-pin').getAttribute('aria-pressed'));
    await page.click('#rail-pins .rail-pin >> nth=0');
    ok(await page.evaluate(() => document.querySelector('#rail-pins .rail-pin').getAttribute('aria-pressed')) !== was, 'the Temperature breaks pin switches the layer');
    await page.click('#rail-pins .rail-pin >> nth=2');
    ok(await page.locator('#ramps-sheet').isVisible(), 'the Best ramp pin opens it from Plan');
    await page.click('#btn-me'); await page.click('#me-catches');
    ok(/My catches/.test(await page.locator('#catch-sheet').innerText()), 'Me > My catches opens the list');
    await page.click('#btn-search'); await page.fill('#search-input', 'float plan');
    ok(/In Plan/.test(await page.locator('#search-results').innerText()), 'Search says which menu a row is in');
    // the Measure box waits while a sheet is open
    await page.click('#btn-tools'); await page.click('.measure-btn');
    const box = page.locator('.measure-box');
    ok(await box.isVisible(), 'Measure shows its box');
    await page.evaluate(() => document.getElementById('btn-rules').click()); await page.waitForTimeout(200);
    ok(await box.isHidden(), 'the Measure box does not sit on the rules sheet');
    await page.click('#rules-sheet .close-btn'); await page.waitForTimeout(200);
    ok(await box.isVisible(), 'and comes back when the sheet closes');
  }
  ok(!errors.length, `${name}: no errors ${errors.join(' | ')}`);
  await ctx.close();
}
const pins = [['btn-breaks', 'Temperature breaks', '〰'], ['btn-savegpx', 'Save route as GPX', '⬇'], ['tm-ramps', 'Best ramp for a fish', '⚓'], ['btn-route', 'Trolling route', '➜']].map(([id, label, icon]) => ({ kind: 'tool', id, label, icon }));
await Promise.all([
  run('tablet sideways', 1280, 800, { tablet: true, full: true, pins }),
  run('tablet upright', 800, 1280, { tablet: true }),
  run('phone', 393, 660, { phone: true }),
  run('small phone', 375, 600, { phone: true }),
  run('phone sideways', 734, 343, { phone: true }),
]);
await browser.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);
