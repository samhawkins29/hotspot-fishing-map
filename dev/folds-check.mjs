// Everything that opens also closes (docs/CARDS.md): node dev/folds-check.mjs   Needs Playwright.
// Every menu: its button closes it again, so do its X, Escape and a tap on the map. Every sheet: X and Escape close it.
// Every fold in every sheet opens on a tap, shuts on a second tap, and stays as you left it. Phone, upright tablet, laptop.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { createRequire } from 'node:module';

let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(`${c ? 'ok  ' : 'FAIL'} ${m}`); };
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png' };
const server = http.createServer(async (req, res) => {
  const p = decodeURIComponent(new URL(req.url, 'http://x').pathname).slice(1) || 'index.html';
  try { const b = await readFile(p); res.writeHead(200, { 'content-type': TYPES[extname(p)] || 'application/octet-stream' }).end(b); } catch { res.writeHead(404).end(); }
});
await new Promise((r) => server.listen(0, r));
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch({ proxy: { server: 'http://127.0.0.1:9', bypass: 'localhost,127.0.0.1' } }); // no outside servers
const MENUS = { 'btn-plan': 'plan-menu', 'btn-tools': 'tools-menu', 'btn-me': 'me-menu' };
const SHEETS = ['tm-trip', 'tm-today', 'tm-fishrank', 'tm-checklist', 'tm-floatplan', 'tm-rigs', 'tm-piers', 'tm-tides', 'tm-ramps', 'tm-longtrip', 'tm-offline', 'tm-guides', 'tm-trouble', 'btn-rules', 'btn-catch', 'tm-spots', 'btn-from', 'btn-layers', 'btn-views'];

async function run(name, width, height, touch) {
  const ctx = await browser.newContext({ viewport: { width, height }, hasTouch: touch, serviceWorkers: 'block', reducedMotion: 'reduce', timezoneId: 'America/New_York' });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import'), null, { timeout: 60000 });
  await page.locator('button:has-text("I agree")').first().click();
  const open = () => page.evaluate(() => [...document.querySelectorAll('.sheet, .panel, .tools-menu')].filter((e) => e.offsetHeight).map((e) => e.id).join());
  const press = (id) => page.evaluate((x) => document.getElementById(x).click(), id); // a row in a shut menu: the menus themselves are tapped for real below

  for (const [btn, menu] of Object.entries(MENUS)) {
    const bad = [];
    for (const [how, shut] of Object.entries({
      'its button': () => page.click(`#${btn}`), 'its X': () => page.click(`#${menu} [data-close-menu]`), Escape: () => page.keyboard.press('Escape'),
      'a tap on the map': async () => { // a bit of bare map, wherever this screen has one
        const at = await page.evaluate(() => { for (let y = innerHeight - 90; y > 60; y -= 20) for (let x = innerWidth - 20; x > 0; x -= 20) if (document.elementFromPoint(x, y)?.closest('.maplibregl-canvas-container')) return { x, y }; return null; });
        if (at) await page.mouse.click(at.x, at.y); else await page.click(`#${btn}`);
      } })) {
      await page.click(`#${btn}`);
      if (!(await open()).includes(menu)) { bad.push(`did not open before ${how}`); continue; }
      await shut(); await page.waitForTimeout(150);
      if ((await open()).includes(menu)) bad.push(`${how} did not close it`);
      await page.evaluate(() => document.querySelector('#info-sheet .close-btn')?.click());
    }
    ok(!bad.length, `${name}: ${menu} closes by its button, X, Escape and the map ${bad.join('; ')}`);
  }

  // tap every fold in view: open, then shut. Working from the top, so folds inside folds are reached while their parent is open
  const folds = async (what) => {
    const done = new Set(), bad = []; let n = 0;
    for (let guard = 0; guard < 80; guard++) {
      const key = await page.evaluate((seen) => {
        const root = [...document.querySelectorAll('.sheet, .panel')].find((e) => e.offsetHeight);
        for (const [i, s] of [...(root?.querySelectorAll('summary') || [])].entries()) {
          if (!s.offsetHeight || s.closest('.ra-wrap')) continue;
          const d = s.parentElement, k = `${Object.values(d.dataset)[0] || ''}|${s.textContent.trim().slice(0, 24)}`;
          if (seen.includes(k)) continue;
          document.querySelectorAll('[data-fc]').forEach((e) => e.removeAttribute('data-fc')); s.setAttribute('data-fc', i);
          return { k, was: d.open };
        }
        return null;
      }, [...done]);
      if (!key) break;
      done.add(key.k); n++;
      const at = async () => page.evaluate((k) => { // the sheet may have been drawn again
        const s = [...document.querySelectorAll('.sheet summary, .panel summary')].find((x) => x.offsetHeight && `${Object.values(x.parentElement.dataset)[0] || ''}|${x.textContent.trim().slice(0, 24)}` === k);
        if (!s) return null; s.scrollIntoView({ block: 'center' }); const c = s.getBoundingClientRect(), hit = document.elementFromPoint(c.x + c.width / 2, c.y + c.height / 2);
        return { open: s.parentElement.open, x: c.x + c.width / 2, y: c.y + c.height / 2, free: !!hit && s.contains(hit) };
      }, key.k);
      for (const want of [!key.was, key.was]) {
        const a = await at();
        if (!a) { bad.push(`${key.k} went away`); break; }
        if (!a.free) { bad.push(`${key.k} is covered`); break; }
        await page.mouse.click(a.x, a.y); await page.waitForTimeout(120);
        const b = await at();
        if (b && b.open !== want) { bad.push(`${key.k} would not ${want ? 'open' : 'shut'}`); break; }
      }
      const b = await at(); // left open, so what is inside gets its turn
      if (b && !b.open && b.free) { await page.mouse.click(b.x, b.y); await page.waitForTimeout(120); }
    }
    ok(!bad.length, `${name}: ${what}: ${n} folds open and shut ${bad.join('; ')}`);
  };
  const ready = () => page.waitForFunction(() => { const s = [...document.querySelectorAll('.sheet, .panel')].find((e) => e.offsetHeight); return s && s.innerText.length > 80 && !s.querySelector('.rp-busy'); }, null, { timeout: 40000 }).catch(() => {});

  for (const id of SHEETS) {
    if (!await page.$(`#${id}`)) continue;
    await press(id); await ready();
    const sheet = await open();
    if (!sheet) { ok(false, `${name}: ${id} did not open`); continue; }
    if (id === 'tm-trip') {
      for (const t of ['fish', 'day', 'ready']) { await page.click(`#trip-sheet .dp-tabs [data-tp-tab="${t}"]`); await ready(); await page.waitForTimeout(300); await folds(`Plan my trip, ${t}`); }
      await page.click('#trip-sheet .dp-tabs [data-tp-tab="fish"]');
      ok(await page.$eval('[data-tp-fold="add"]', (e) => e.open), `${name}: a fold you opened is still open when you come back to the step`);
    } else await folds(sheet);
    if (sheet === 'layers-panel') { // its groups are buttons (js/panel.js)
      const heads = await page.$$eval('#layers-panel .sp-head', (x) => x.length), stuck = [];
      for (let i = 0; i < heads; i++) for (let k = 0; k < 2; k++) {
        const h = page.locator('#layers-panel .sp-head').nth(i), was = await h.getAttribute('aria-expanded');
        await h.click(); if (await h.getAttribute('aria-expanded') === was) stuck.push(await h.innerText());
      }
      ok(heads > 2 && !stuck.length, `${name}: ${heads} groups in Layers open and shut ${stuck.join(', ')}`);
    }
    await page.keyboard.press('Escape'); await page.waitForTimeout(150);
    const esc = !(await open()).includes(sheet);
    await press(id); await ready();
    await page.click(`#${sheet} .close-btn >> nth=0`); await page.waitForTimeout(150);
    ok(esc && !(await open()).includes(sheet), `${name}: ${sheet} closes with Escape${esc ? '' : ' (NOT)'} and with its X`);
  }
  ok(!errors.length, `${name}: no page errors ${errors.slice(0, 2).join(' | ')}`);
  await ctx.close();
}
const SIZES = [['phone', 360, 660, true], ['upright tablet', 800, 1280, true], ['laptop', 1366, 640, false]].filter(([n]) => !process.argv[2] || n.includes(process.argv[2]));
for (const s of SIZES) await run(...s);
await browser.close(); server.close();
console.log(fails ? `${fails} FAILED` : 'All good');
process.exit(fails ? 1 : 0);
