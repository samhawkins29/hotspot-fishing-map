// Best-practice checks for the screens (docs/UI-CHECK.md): node dev/ui-check.mjs   Needs Playwright.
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

async function open(browser, width, height, { mobile = false } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: true, serviceWorkers: 'block', reducedMotion: 'reduce', geolocation: { latitude: 30.4, longitude: -81.2 }, permissions: ['geolocation'] });
  await ctx.addInitScript(() => { localStorage.setItem('hotspot.tour.v1', 'done'); localStorage.setItem('hotspot.today.seen', new Date().toLocaleDateString('en-CA')); });
  const page = await ctx.newPage();
  page.errs = []; page.on('pageerror', (e) => page.errs.push(e.message)); page.on('dialog', (d) => d.accept());
  await page.goto(`http://localhost:${server.address().port}/`);
  await page.waitForFunction(() => window.hotspot?.map && document.querySelector('#gpx-slot .gpx-import') && document.querySelector('.measure-btn'), null, { timeout: 40000 });
  return page;
}
const press = (page, id) => page.evaluate((i) => document.getElementById(i).click(), id);
// menu or sheet -> [the button that opens it, the menu button focus goes back to]
const SHEETS = { 'tools-menu': 'btn-tools', 'me-menu': 'btn-me', 'settings-menu': 'btn-settings', 'maps-menu': 'btn-maps', 'plan-menu': 'btn-plan', 'layers-panel': 'btn-layers', 'views-sheet': 'btn-views', 'rules-sheet': 'btn-rules', 'rigs-sheet': 'tm-rigs', 'guides-sheet': 'tm-guides', 'catch-sheet': 'btn-catch', 'anchor-sheet': 'tm-anchor', 'today-sheet': 'tm-today', 'ramps-sheet': 'tm-ramps', 'spots-sheet': 'tm-spots', 'install-sheet': 'me-install' };
const MINE = ['tools-menu', 'me-menu', 'settings-menu', 'rules-sheet', 'rigs-sheet', 'guides-sheet', 'catch-sheet', 'anchor-sheet'];

async function start(page, name) {
  const b = await page.locator('.safety-ok').boundingBox();
  const h = page.viewportSize().height;
  ok(b && b.y > 0 && b.y + b.height <= h, `${name}: "I agree" is in sight without scrolling`);
  await page.click('.safety-ok');
  await page.waitForTimeout(500);
}

async function sheets(browser, name, w, h) {
  const page = await open(browser, w, h);
  await start(page, name);
  const bad = [], small = [];
  for (const [id, btn] of Object.entries(SHEETS)) {
    await press(page, btn);
    await page.waitForFunction((i) => { const e = document.getElementById(i); return e && !e.hidden; }, id, { timeout: 8000 });
    await page.waitForTimeout(250);
    const r = await page.evaluate((i) => {
      const e = document.getElementById(i);
      const t = [...e.querySelectorAll('button, summary, select, input:not([type=checkbox])')].filter((b) => b.getClientRects().length && Math.min(b.offsetWidth, b.offsetHeight) < 44 && !b.closest('p, li')).map((b) => b.className || b.id || b.tagName);
      return { focus: e.contains(document.activeElement), named: !!(e.getAttribute('aria-label') || e.getAttribute('aria-labelledby')) && e.getAttribute('role') === 'dialog', small: t };
    }, id);
    if (MINE.includes(id) && r.small.length) small.push(`${id}: ${r.small.slice(0, 3).join(', ')}`);
    await page.keyboard.press('Escape');
    await page.waitForTimeout(120);
    const shut = await page.evaluate((i) => document.getElementById(i).hidden, id);
    if (!r.focus || !r.named || !shut) bad.push(`${id} (focus ${r.focus}, named ${r.named}, Escape ${shut})`);
  }
  ok(!bad.length, `${name}: all ${Object.keys(SHEETS).length} sheets and menus take focus, have a name and close with Escape ${bad.join('; ')}`);
  ok(!small.length, `${name}: buttons at least 44 px ${small.join('; ')}`);
  await page.focus('#btn-tools'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await page.focus('#tm-anchor'); await page.keyboard.press('Enter'); await page.waitForTimeout(150);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150);
  ok(await page.evaluate(() => document.activeElement.id) === 'btn-tools', `${name}: closing a sheet puts the focus back on the menu it came from`);

  // rules: pick a fish and get its rules, with the confirm line in plain sight
  await press(page, 'btn-rules'); await page.waitForSelector('#rules-fish');
  ok(await page.locator('#rules-short').isVisible(), `${name}: rules say to confirm before a fish is picked`);
  await page.selectOption('#rules-fish', 'wahoo');
  const out = await page.locator('#rules-fish-out').innerText();
  ok(/Bag/.test(out) && /Always confirm in the FWC Fish Rules app/.test(out), `${name}: picking a fish shows its rules and the confirm line`);
  await page.keyboard.press('Escape');
  await press(page, 'tm-rigs'); await page.waitForSelector('.rg-group');
  ok(await page.locator('.rg-rig:visible').count() === 0 && await page.locator('.rg-group').count() > 5, `${name}: rigs open as a short list of groups`);
  await page.click('.rg-group > summary >> nth=0');
  ok(await page.locator('.rg-rig:visible').count() > 5, `${name}: a group opens to its rigs`);
  await page.keyboard.press('Escape');

  // man overboard: one tap while GPS is on, and nothing else on screen
  ok(await page.locator('#mob-quick').isHidden(), `${name}: no man overboard button while GPS is off`);
  await press(page, 'btn-gps'); await page.waitForTimeout(400);
  const m = await page.locator('#mob-quick').boundingBox();
  ok(m && Math.min(m.width, m.height) >= 72, `${name}: big man overboard button once GPS is on (${Math.round(m?.width)} x ${Math.round(m?.height)})`);
  await page.click('#mob-quick');
  await page.waitForFunction(() => /Marked/.test(document.getElementById('anchor-banner').textContent), null, { timeout: 15000 });
  const left = await page.evaluate(() => [...document.querySelectorAll('.sheet, .panel, .tools-menu, #top-card, #route-card, #sat-badge, #mob-quick')].filter((e) => e.getClientRects().length).map((e) => e.id));
  ok(!left.length, `${name}: man overboard clears every other card ${left.join(', ')}`);
  await page.click('.onw-stop'); await page.waitForTimeout(200);
  ok(await page.locator('#mob-quick').isVisible() && !(await page.evaluate(() => document.body.classList.contains('mob-on'))), `${name}: Stop brings the map back`);
  ok(!page.errs.length, `${name}: no errors ${page.errs.join(' | ')}`);
  await page.context().close();
}

async function zoom(browser) {
  const page = await open(browser, 393, 660, { mobile: true });
  const cdp = await page.context().newCDPSession(page);
  const spread = async () => {
    const at = (type, d) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: 150, y: 350 - d, id: 0 }, { x: 150, y: 350 + d, id: 1 }] });
    await at('touchStart', 20);
    for (let d = 25; d < 100; d += 10) { await at('touchMove', d); await page.waitForTimeout(16); }
    await at('touchEnd'); await page.waitForTimeout(100);
    return page.evaluate(() => visualViewport.scale);
  };
  await page.click('.safety-ok'); await page.waitForTimeout(500);
  ok(await spread() < 1.05, 'two fingers on the map zoom the map, not the page');
  await press(page, 'btn-rules'); await page.waitForSelector('#rules-fish');
  ok(await spread() > 1.5, 'two fingers on a sheet enlarge it');
  await page.waitForTimeout(800);
  ok(await page.evaluate(() => visualViewport.scale) > 1.5, 'and it stays large while the sheet is open');
  await page.keyboard.press('Escape'); await page.waitForTimeout(900);
  const s = await page.evaluate(() => [visualViewport.scale, document.querySelector('meta[name=viewport]').content]);
  ok(s[0] < 1.05 && !/maximum-scale|user-scalable/.test(s[1]), `closing it puts the page back to normal size (${s[0].toFixed(2)})`);
  await page.context().close();
}

// "I agree" once, then only when the terms change; "Not for navigation" stays on the daily weather bar
async function agreeOnce(browser) {
  const page = await open(browser, 1280, 800);
  const again = async () => { await page.reload(); await page.waitForFunction(() => window.hotspot?.map, null, { timeout: 40000 }); await page.waitForTimeout(500); return page.locator('.safety-wrap').count(); };
  ok(await again() === 1, 'closing the app without agreeing: the note comes back');
  await page.click('.safety-ok');
  const set = (o) => page.evaluate((x) => { const k = 'hotspot.terms.accepted'; localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k)), ...x })); }, o);
  await set({ at: '2026-01-01T12:00:00Z' });
  await page.addInitScript(() => localStorage.removeItem('hotspot.today.seen'));
  ok(await again() === 0, 'agreed on an earlier day: no note');
  await page.waitForSelector('.td-bar', { timeout: 15000 });
  const bar = await page.innerText('.td-bar');
  ok(/Not for navigation/.test(bar) && /No forecast yet/.test(bar), 'the daily weather bar says "Not for navigation", with no forecast saved too');
  await page.click('.td-bar-open');
  ok(await page.locator('#today-sheet').getByText('Fishing aid only. Not for navigation.').isVisible(), 'and so does the card it opens');
  await page.keyboard.press('Escape');
  await press(page, 'btn-safety'); await page.waitForTimeout(200);
  ok(await page.locator('.safety-wrap').count() === 1, 'Settings > Safety note still opens it');
  await page.click('.safety-ok');
  await set({ version: '0' });
  ok(await again() === 1, 'new terms: the note comes back');
  ok(!page.errs.length, `no page errors ${page.errs.join(' | ')}`);
  await page.context().close();
}

async function bigText(browser, name, w, h) {
  const page = await open(browser, w, h);
  await page.click('.safety-ok'); await page.waitForTimeout(400);
  const px = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
  ok(px >= 33, `${name}: text follows a 200% text setting (${px} px)`);
  const wide = [];
  for (const id of MINE) {
    await press(page, SHEETS[id]); await page.waitForTimeout(400);
    const o = await page.evaluate((i) => { const e = document.getElementById(i), r = e.getBoundingClientRect(); return e.scrollWidth - e.clientWidth > 4 || r.left < 0 || r.right > innerWidth || r.top < 0 || r.bottom > innerHeight; }, id);
    if (o) wide.push(id);
    await page.keyboard.press('Escape'); await page.waitForTimeout(80);
  }
  ok(!wide.length, `${name}: nothing runs off the side at 200% text ${wide.join(', ')}`);
  await page.context().close();
}

const [a, b] = await Promise.all([chromium.launch(OPTS), chromium.launch({ ...OPTS, args: ['--blink-settings=defaultFontSize=32'] })]);
await Promise.all([sheets(a, 'tablet sideways', 1280, 800), sheets(a, 'phone', 393, 660)]);
await Promise.all([zoom(a), bigText(b, 'phone', 393, 660), bigText(b, 'tablet', 1280, 800)]);
await agreeOnce(a);
await a.close(); await b.close(); server.close();
console.log(fails ? `\n${fails} failed` : '\nAll good');
process.exit(fails ? 1 : 0);
